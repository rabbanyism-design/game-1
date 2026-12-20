import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build as viteBuild, createServer as createViteServer } from 'vite';
import {
  buildZipUint8Array,
  getSupportDeployEntries,
  type BinaryZipEntry,
} from './src/game/deployFiles.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const SRC_DIR = path.join(ROOT_DIR, 'src');
const DATA_DIR = path.join(ROOT_DIR, '.data');
const STUDENTS_DB_FILE = path.join(DATA_DIR, 'gsm_students.json');

interface RepairLogRecord {
  ticketNumber: string;
  phoneName: string;
  faultTitle: string;
  timeSec: number;
  accuracy: number;
  earned: number;
  timestamp: number;
}

interface StudentDbRecord {
  studentKey: string;
  fullName: string;
  shopName: string;
  mobileNumber: string;
  batchNumber: string;
  isBlocked: boolean;
  isPro: boolean;
  completedRepairs: number;
  totalEarned: number;
  currentStreak: number;
  bestStreak: number;
  perfectRepairs: number;
  history: RepairLogRecord[];
  createdAt: number;
  lastSeenAt: number;
}

function readStudentsDb(): StudentDbRecord[] {
  try {
    if (!fs.existsSync(STUDENTS_DB_FILE)) return [];
    const raw = fs.readFileSync(STUDENTS_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudentDbRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStudentsDb(records: StudentDbRecord[]) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${STUDENTS_DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tmpFile, STUDENTS_DB_FILE);
}

function normalizeMobile(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^+0-9]/g, '')
    .slice(0, 24);
}

let pendingBuild: Promise<void> | null = null;

function getNewestMtime(dirPath: string): number {
  if (!fs.existsSync(dirPath)) return 0;
  let maxMtime = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      maxMtime = Math.max(maxMtime, getNewestMtime(full));
    } else {
      const stat = fs.statSync(full);
      if (stat.mtimeMs > maxMtime) maxMtime = stat.mtimeMs;
    }
  }
  return maxMtime;
}

async function ensureFreshDistBuild(): Promise<void> {
  const distIndex = path.join(DIST_DIR, 'index.html');
  const distMtime = fs.existsSync(distIndex) ? fs.statSync(distIndex).mtimeMs : 0;
  const htmlMtime = fs.existsSync(path.join(ROOT_DIR, 'index.html'))
    ? fs.statSync(path.join(ROOT_DIR, 'index.html')).mtimeMs
    : 0;
  const srcMtime = Math.max(htmlMtime, getNewestMtime(SRC_DIR));

  if (distMtime > 0 && distMtime >= srcMtime) {
    return;
  }

  if (!pendingBuild) {
    pendingBuild = (async () => {
      try {
        await viteBuild({
          root: ROOT_DIR,
          logLevel: 'silent',
        });
      } finally {
        pendingBuild = null;
      }
    })();
  }
  await pendingBuild;
}

function collectDistZipEntries(dir: string, prefix = ''): BinaryZipEntry[] {
  const results: BinaryZipEntry[] = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relName = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectDistZipEntries(fullPath, relName));
    } else {
      const buf = fs.readFileSync(fullPath);
      results.push({
        name: relName,
        data: new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      });
    }
  }
  return results;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  app.use(express.json({ limit: '256kb' }));

  // Student / Visitor Registration & Block Enforcement (matches CyberPanel api/student.php)
  app.get(['/api/student.php', '/api/student'], (req, res) => {
    const studentKey = String(req.query.key ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const mobile = normalizeMobile(req.query.mobile);
    if (!studentKey && !mobile) {
      res.status(400).json({ ok: false, error: 'Missing student identifier' });
      return;
    }

    const db = readStudentsDb();
    const row = db.find(
      (r) =>
        (studentKey && r.studentKey === studentKey) ||
        (mobile && r.mobileNumber === mobile),
    );
    if (!row) {
      res.status(404).json({ ok: false, found: false });
      return;
    }
    if (row.isBlocked) {
      res.status(403).json({
        ok: false,
        blocked: true,
        error: 'Your account has been blocked in the database by the admin.',
      });
      return;
    }

    row.lastSeenAt = Date.now();
    writeStudentsDb(db);
    res.json({
      ok: true,
      blocked: false,
      student: {
        studentKey: row.studentKey,
        fullName: row.fullName,
        shopName: row.shopName,
        mobileNumber: row.mobileNumber,
        batchNumber: row.batchNumber,
        isPro: Boolean(row.isPro),
      },
    });
  });

  app.post(['/api/student.php', '/api/student'], (req, res) => {
    const fullName = String(req.body?.fullName ?? '').trim().slice(0, 80);
    const mobile = normalizeMobile(req.body?.mobileNumber);
    const batch = String(req.body?.batchNumber ?? '').trim().slice(0, 40);
    const requestedShop = String(req.body?.shopName ?? '').trim().slice(0, 110);

    if (fullName.length < 2) {
      res.status(400).json({ ok: false, error: 'Please provide a valid name (2-80 chars).' });
      return;
    }
    if (mobile.length < 6) {
      res.status(400).json({ ok: false, error: 'Please provide a valid mobile number.' });
      return;
    }
    if (batch.length < 1) {
      res.status(400).json({ ok: false, error: 'Please provide your batch number.' });
      return;
    }

    const shopName = requestedShop || `${fullName} Mobile Shop`;
    const db = readStudentsDb();
    let row = db.find((r) => r.mobileNumber === mobile);

    if (row) {
      if (row.isBlocked) {
        res.status(403).json({
          ok: false,
          blocked: true,
          error: 'This mobile number is blocked in the database by the admin.',
        });
        return;
      }
      row.fullName = fullName;
      row.shopName = shopName;
      row.batchNumber = batch;
      row.lastSeenAt = Date.now();
    } else {
      row = {
        studentKey: `stu_${crypto.randomBytes(8).toString('hex')}`,
        fullName,
        shopName,
        mobileNumber: mobile,
        batchNumber: batch,
        isBlocked: false,
        isPro: false,
        completedRepairs: 0,
        totalEarned: 0,
        currentStreak: 0,
        bestStreak: 0,
        perfectRepairs: 0,
        history: [],
        createdAt: Date.now(),
        lastSeenAt: Date.now(),
      };
      db.push(row);
    }

    writeStudentsDb(db);
    res.json({
      ok: true,
      blocked: false,
      student: {
        studentKey: row.studentKey,
        fullName: row.fullName,
        shopName: row.shopName,
        mobileNumber: row.mobileNumber,
        batchNumber: row.batchNumber,
        isPro: Boolean(row.isPro),
      },
    });
  });

  // Repair progress sync (matches CyberPanel api/stats.php)
  app.get(['/api/stats.php', '/api/stats'], (req, res) => {
    const key = String(req.query.player ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (key.length < 6) {
      res.status(400).json({ ok: false, error: 'Invalid student key' });
      return;
    }
    const db = readStudentsDb();
    const row = db.find((r) => r.studentKey === key);
    if (!row) {
      res.json({ ok: true, found: false });
      return;
    }
    if (row.isBlocked) {
      res.status(403).json({ ok: false, blocked: true, error: 'Account blocked' });
      return;
    }
    res.json({
      ok: true,
      found: true,
      stats: {
        completedRepairs: row.completedRepairs,
        totalEarned: row.totalEarned,
        currentStreak: row.currentStreak,
        bestStreak: row.bestStreak,
        perfectRepairs: row.perfectRepairs,
        history: row.history.slice(0, 20),
      },
    });
  });

  app.post(['/api/stats.php', '/api/stats'], (req, res) => {
    const key = String(req.body?.playerKey ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (key.length < 6) {
      res.status(400).json({ ok: false, error: 'Invalid student key' });
      return;
    }
    const db = readStudentsDb();
    const row = db.find((r) => r.studentKey === key);
    if (!row) {
      res.status(403).json({ ok: false, error: 'Unregistered student' });
      return;
    }
    if (row.isBlocked) {
      res.status(403).json({ ok: false, blocked: true, error: 'Account blocked' });
      return;
    }

    row.completedRepairs = Math.max(0, Number(req.body.completedRepairs) || 0);
    row.totalEarned = Number(req.body.totalEarned) || 0;
    row.currentStreak = Math.max(0, Number(req.body.currentStreak) || 0);
    row.bestStreak = Math.max(0, Number(req.body.bestStreak) || 0);
    row.perfectRepairs = Math.max(0, Number(req.body.perfectRepairs) || 0);
    row.lastSeenAt = Date.now();

    if (req.body.latestRepair && typeof req.body.latestRepair === 'object') {
      const lr = req.body.latestRepair as Record<string, unknown>;
      row.history = [
        {
          ticketNumber: String(lr.ticketNumber ?? '').slice(0, 32),
          phoneName: String(lr.phoneName ?? '').slice(0, 80),
          faultTitle: String(lr.faultTitle ?? '').slice(0, 120),
          timeSec: Math.max(0, Number(lr.timeSec) || 0),
          accuracy: Math.min(100, Math.max(0, Number(lr.accuracy) || 100)),
          earned: Number(lr.earned) || 0,
          timestamp: Date.now(),
        },
        ...row.history.slice(0, 19),
      ];
    }

    writeStudentsDb(db);
    res.json({ ok: true });
  });

  app.delete(['/api/stats.php', '/api/stats'], (req, res) => {
    const key = String(req.query.player ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
    const db = readStudentsDb();
    const row = db.find((r) => r.studentKey === key);
    if (row && !row.isBlocked) {
      row.completedRepairs = 0;
      row.totalEarned = 0;
      row.currentStreak = 0;
      row.bestStreak = 0;
      row.perfectRepairs = 0;
      row.history = [];
      writeStudentsDb(db);
    }
    res.json({ ok: true });
  });

  app.get('/api/export-deploy-zip', async (_req, res) => {
    try {
      await ensureFreshDistBuild();

      const distEntries = collectDistZipEntries(DIST_DIR);
      const encoder = new TextEncoder();
      const supportEntries: BinaryZipEntry[] = getSupportDeployEntries().map((e) => ({
        name: e.name,
        data: encoder.encode(e.content),
      }));

      const seen = new Set(distEntries.map((e) => e.name));
      const allEntries: BinaryZipEntry[] = [...distEntries];
      for (const sup of supportEntries) {
        if (!seen.has(sup.name)) {
          allEntries.push(sup);
        }
      }

      const zipBytes = buildZipUint8Array(allEntries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="gsm-fix-webapp-full.zip"',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength));
    } catch (err) {
      console.error('Failed to build export deploy ZIP:', err);
      res.status(500).json({ ok: false, error: 'Failed to generate deploy ZIP' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
