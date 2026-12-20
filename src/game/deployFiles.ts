/**
 * Shared CyberPanel / Hostinger deployment file templates (PHP 8 PDO API,
 * MySQL/MariaDB SQL schema with student registration + block control,
 * OpenLiteSpeed/Apache .htaccess, robots.txt, guide) plus binary-safe ZIP builder.
 */

export interface BinaryZipEntry {
  name: string;
  data: Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(arr: number[], v: number) {
  arr.push(v & 0xff, (v >>> 8) & 0xff);
}

function writeUint32(arr: number[], v: number) {
  arr.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
}

export function buildZipUint8Array(entries: BinaryZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralEntries: number[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBytes = encoder.encode(cleanName);
    const dataBytes = entry.data;
    const crc = crc32(dataBytes);

    const localHeader: number[] = [];
    writeUint32(localHeader, 0x04034b50); // local file header sig
    writeUint16(localHeader, 20); // version needed
    writeUint16(localHeader, 0x0800); // UTF-8 filename flag
    writeUint16(localHeader, 0); // stored (no compression)
    writeUint16(localHeader, 0); // mod time
    writeUint16(localHeader, 0); // mod date
    writeUint32(localHeader, crc);
    writeUint32(localHeader, dataBytes.length);
    writeUint32(localHeader, dataBytes.length);
    writeUint16(localHeader, nameBytes.length);
    writeUint16(localHeader, 0); // extra len

    const localBytes = new Uint8Array(localHeader);
    localChunks.push(localBytes, nameBytes, dataBytes);

    writeUint32(centralEntries, 0x02014b50); // central directory sig
    writeUint16(centralEntries, 20); // version made by
    writeUint16(centralEntries, 20); // version needed
    writeUint16(centralEntries, 0x0800); // UTF-8 filename flag
    writeUint16(centralEntries, 0); // stored
    writeUint16(centralEntries, 0); // mod time
    writeUint16(centralEntries, 0); // mod date
    writeUint32(centralEntries, crc);
    writeUint32(centralEntries, dataBytes.length);
    writeUint32(centralEntries, dataBytes.length);
    writeUint16(centralEntries, nameBytes.length);
    writeUint16(centralEntries, 0); // extra len
    writeUint16(centralEntries, 0); // comment len
    writeUint16(centralEntries, 0); // disk start
    writeUint16(centralEntries, 0); // internal attr
    writeUint32(centralEntries, 0); // external attr
    writeUint32(centralEntries, offset);
    for (let i = 0; i < nameBytes.length; i++) {
      centralEntries.push(nameBytes[i]);
    }

    offset += localBytes.length + nameBytes.length + dataBytes.length;
  }

  const centralBytes = new Uint8Array(centralEntries);
  const eocd: number[] = [];
  writeUint32(eocd, 0x06054b50);
  writeUint16(eocd, 0);
  writeUint16(eocd, 0);
  writeUint16(eocd, entries.length);
  writeUint16(eocd, entries.length);
  writeUint32(eocd, centralBytes.length);
  writeUint32(eocd, offset);
  writeUint16(eocd, 0);

  const eocdBytes = new Uint8Array(eocd);
  const totalSize = offset + centralBytes.length + eocdBytes.length;
  const output = new Uint8Array(new ArrayBuffer(totalSize));
  let pos = 0;
  for (const chunk of localChunks) {
    output.set(chunk, pos);
    pos += chunk.length;
  }
  output.set(centralBytes, pos);
  pos += centralBytes.length;
  output.set(eocdBytes, pos);

  return output;
}

export const DATABASE_SQL_CONTENT = `-- =====================================================================
-- GSM Fix Mobile Shop — MySQL / MariaDB Database Schema
-- Compatible with CyberPanel (MariaDB / MySQL + phpMyAdmin) & Hostinger
-- Import this file into your created database via phpMyAdmin -> Import
--
-- HOW TO BLOCK / UNBLOCK OR UNLOCK PRO FOR A STUDENT IN DATABASE:
--   Block:      UPDATE gsm_students SET is_blocked = 1 WHERE mobile_number = '017XXXXXXXX';
--   Unblock:    UPDATE gsm_students SET is_blocked = 0 WHERE mobile_number = '017XXXXXXXX';
--   Unlock Pro: UPDATE gsm_students SET is_pro = 1 WHERE mobile_number = '017XXXXXXXX';
--   Lock Pro:   UPDATE gsm_students SET is_pro = 0 WHERE mobile_number = '017XXXXXXXX';
-- =====================================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS \`gsm_students\` (
  \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`student_key\` VARCHAR(64) NOT NULL,
  \`full_name\` VARCHAR(80) NOT NULL,
  \`shop_name\` VARCHAR(110) NOT NULL,
  \`mobile_number\` VARCHAR(32) NOT NULL,
  \`batch_number\` VARCHAR(40) NOT NULL,
  \`is_blocked\` TINYINT(1) NOT NULL DEFAULT 0,
  \`is_pro\` TINYINT(1) NOT NULL DEFAULT 0,
  \`completed_repairs\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`total_earned\` INT NOT NULL DEFAULT 0,
  \`current_streak\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`best_streak\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`perfect_repairs\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`last_seen_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`uniq_student_key\` (\`student_key\`),
  UNIQUE KEY \`uniq_mobile_number\` (\`mobile_number\`),
  KEY \`idx_batch\` (\`batch_number\`),
  KEY \`idx_blocked\` (\`is_blocked\`),
  KEY \`idx_total_earned\` (\`total_earned\` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS \`gsm_repair_logs\` (
  \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  \`student_key\` VARCHAR(64) NOT NULL,
  \`ticket_number\` VARCHAR(32) NOT NULL,
  \`phone_name\` VARCHAR(80) NOT NULL,
  \`fault_title\` VARCHAR(120) NOT NULL,
  \`time_sec\` INT UNSIGNED NOT NULL DEFAULT 0,
  \`accuracy\` TINYINT UNSIGNED NOT NULL DEFAULT 100,
  \`earned\` INT NOT NULL DEFAULT 0,
  \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (\`id\`),
  KEY \`idx_student_created\` (\`student_key\`, \`created_at\` DESC),
  CONSTRAINT \`fk_repair_student\`
    FOREIGN KEY (\`student_key\`) REFERENCES \`gsm_students\` (\`student_key\`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export const API_CONFIG_PHP = `<?php
declare(strict_types=1);

/**
 * GSM Fix Mobile Shop — Database Configuration (CyberPanel / Hostinger PHP 8+)
 * Update DB_NAME, DB_USER, and DB_PASS with the database you created in CyberPanel or hPanel.
 */

define('DB_HOST', 'localhost');
define('DB_NAME', 'gsm_fix_shop');
define('DB_USER', 'gsm_fix_user');
define('DB_PASS', 'CHANGE_THIS_PASSWORD');

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function getDbConnection(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    return $pdo;
}

function jsonOut(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
`;

export const API_STUDENT_PHP = `<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function normalizeMobile(string $raw): string
{
    return preg_replace('/[^+0-9]/', '', trim($raw)) ?? '';
}

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $studentKey = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($_GET['key'] ?? ''));
        $mobile     = normalizeMobile((string) ($_GET['mobile'] ?? ''));

        if ($studentKey === '' && $mobile === '') {
            jsonOut(['ok' => false, 'error' => 'Missing student identifier'], 400);
        }

        $stmt = $pdo->prepare(
            'SELECT student_key, full_name, shop_name, mobile_number, batch_number, is_blocked, is_pro
             FROM gsm_students
             WHERE student_key = ? OR mobile_number = ?
             LIMIT 1'
        );
        $stmt->execute([$studentKey, $mobile]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonOut(['ok' => false, 'found' => false], 404);
        }

        if ((int) $row['is_blocked'] === 1) {
            jsonOut([
                'ok'      => false,
                'blocked' => true,
                'error'   => 'Your account has been blocked in the database by the admin.',
            ], 403);
        }

        $touch = $pdo->prepare('UPDATE gsm_students SET last_seen_at = NOW() WHERE student_key = ?');
        $touch->execute([$row['student_key']]);

        jsonOut([
            'ok'      => true,
            'blocked' => false,
            'student' => [
                'studentKey'   => (string) $row['student_key'],
                'fullName'     => (string) $row['full_name'],
                'shopName'     => (string) $row['shop_name'],
                'mobileNumber' => (string) $row['mobile_number'],
                'batchNumber'  => (string) $row['batch_number'],
                'isPro'        => ((int) ($row['is_pro'] ?? 0)) === 1,
            ],
        ]);
    }

    if ($method === 'POST') {
        $body = json_decode((string) file_get_contents('php://input'), true);
        if (!is_array($body)) {
            jsonOut(['ok' => false, 'error' => 'Invalid JSON payload'], 400);
        }

        $fullName = trim((string) ($body['fullName'] ?? ''));
        $mobile   = normalizeMobile((string) ($body['mobileNumber'] ?? ''));
        $batch    = trim((string) ($body['batchNumber'] ?? ''));
        $shopName = trim((string) ($body['shopName'] ?? ''));

        if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 80) {
            jsonOut(['ok' => false, 'error' => 'Please provide a valid name (2-80 chars).'], 400);
        }
        if (strlen($mobile) < 6 || strlen($mobile) > 24) {
            jsonOut(['ok' => false, 'error' => 'Please provide a valid mobile number.'], 400);
        }
        if (mb_strlen($batch) < 1 || mb_strlen($batch) > 40) {
            jsonOut(['ok' => false, 'error' => 'Please provide your batch number.'], 400);
        }
        if ($shopName === '') {
            $shopName = $fullName . ' Mobile Shop';
        }
        $shopName = mb_substr($shopName, 0, 110);

        $check = $pdo->prepare(
            'SELECT student_key, is_blocked, is_pro FROM gsm_students WHERE mobile_number = ? LIMIT 1'
        );
        $check->execute([$mobile]);
        $existing = $check->fetch();

        $isPro = false;
        if ($existing) {
            if ((int) $existing['is_blocked'] === 1) {
                jsonOut([
                    'ok'      => false,
                    'blocked' => true,
                    'error'   => 'This mobile number is blocked in the database by the admin.',
                ], 403);
            }

            $upd = $pdo->prepare(
                'UPDATE gsm_students
                 SET full_name = ?, shop_name = ?, batch_number = ?, last_seen_at = NOW()
                 WHERE student_key = ?'
            );
            $upd->execute([$fullName, $shopName, $batch, $existing['student_key']]);
            $studentKey = (string) $existing['student_key'];
            $isPro = ((int) ($existing['is_pro'] ?? 0)) === 1;
        } else {
            $studentKey = 'stu_' . bin2hex(random_bytes(8));
            $ins = $pdo->prepare(
                'INSERT INTO gsm_students (student_key, full_name, shop_name, mobile_number, batch_number, is_pro)
                 VALUES (?, ?, ?, ?, ?, 0)'
            );
            $ins->execute([$studentKey, $fullName, $shopName, $mobile, $batch]);
        }

        jsonOut([
            'ok'      => true,
            'blocked' => false,
            'student' => [
                'studentKey'   => $studentKey,
                'fullName'     => $fullName,
                'shopName'     => $shopName,
                'mobileNumber' => $mobile,
                'batchNumber'  => $batch,
                'isPro'        => $isPro,
            ],
        ]);
    }

    jsonOut(['ok' => false, 'error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    jsonOut(['ok' => false, 'error' => 'Database connection or query error'], 500);
}
`;

export const API_STATS_PHP = `<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function cleanStudentKey(?string $raw): string
{
    $key = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $raw);
    if (strlen($key) < 6 || strlen($key) > 64) {
        jsonOut(['ok' => false, 'error' => 'Invalid student key'], 400);
    }
    return $key;
}

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $studentKey = cleanStudentKey($_GET['player'] ?? '');

        $stmt = $pdo->prepare(
            'SELECT is_blocked, completed_repairs, total_earned, current_streak, best_streak, perfect_repairs
             FROM gsm_students WHERE student_key = ? LIMIT 1'
        );
        $stmt->execute([$studentKey]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonOut(['ok' => true, 'found' => false]);
        }
        if ((int) $row['is_blocked'] === 1) {
            jsonOut(['ok' => false, 'blocked' => true, 'error' => 'Account blocked'], 403);
        }

        $logStmt = $pdo->prepare(
            'SELECT ticket_number, phone_name, fault_title, time_sec, accuracy, earned,
                    UNIX_TIMESTAMP(created_at) * 1000 AS ts
             FROM gsm_repair_logs
             WHERE student_key = ?
             ORDER BY id DESC
             LIMIT 20'
        );
        $logStmt->execute([$studentKey]);
        $history = array_map(static function (array $r): array {
            return [
                'ticketNumber' => (string) $r['ticket_number'],
                'phoneName'    => (string) $r['phone_name'],
                'faultTitle'   => (string) $r['fault_title'],
                'timeSec'      => (int) $r['time_sec'],
                'accuracy'     => (int) $r['accuracy'],
                'earned'       => (int) $r['earned'],
                'timestamp'    => (int) $r['ts'],
            ];
        }, $logStmt->fetchAll());

        jsonOut([
            'ok'    => true,
            'found' => true,
            'stats' => [
                'completedRepairs' => (int) $row['completed_repairs'],
                'totalEarned'      => (int) $row['total_earned'],
                'currentStreak'    => (int) $row['current_streak'],
                'bestStreak'       => (int) $row['best_streak'],
                'perfectRepairs'   => (int) $row['perfect_repairs'],
                'history'          => $history,
            ],
        ]);
    }

    if ($method === 'POST') {
        $body = json_decode((string) file_get_contents('php://input'), true);
        if (!is_array($body)) {
            jsonOut(['ok' => false, 'error' => 'Invalid JSON body'], 400);
        }

        $studentKey = cleanStudentKey($body['playerKey'] ?? '');
        $check = $pdo->prepare('SELECT is_blocked FROM gsm_students WHERE student_key = ? LIMIT 1');
        $check->execute([$studentKey]);
        $row = $check->fetch();
        if (!$row) {
            jsonOut(['ok' => false, 'error' => 'Unregistered student'], 403);
        }
        if ((int) $row['is_blocked'] === 1) {
            jsonOut(['ok' => false, 'blocked' => true, 'error' => 'Account blocked'], 403);
        }

        $completed = max(0, (int) ($body['completedRepairs'] ?? 0));
        $earned    = (int) ($body['totalEarned'] ?? 0);
        $streak    = max(0, (int) ($body['currentStreak'] ?? 0));
        $best      = max(0, (int) ($body['bestStreak'] ?? 0));
        $perfect   = max(0, (int) ($body['perfectRepairs'] ?? 0));

        $upd = $pdo->prepare(
            'UPDATE gsm_students
             SET completed_repairs = ?, total_earned = ?, current_streak = ?, best_streak = ?, perfect_repairs = ?
             WHERE student_key = ?'
        );
        $upd->execute([$completed, $earned, $streak, $best, $perfect, $studentKey]);

        if (!empty($body['latestRepair']) && is_array($body['latestRepair'])) {
            $lr = $body['latestRepair'];
            $ins = $pdo->prepare(
                'INSERT INTO gsm_repair_logs (student_key, ticket_number, phone_name, fault_title, time_sec, accuracy, earned)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $ins->execute([
                $studentKey,
                substr((string) ($lr['ticketNumber'] ?? ''), 0, 32),
                substr((string) ($lr['phoneName'] ?? ''), 0, 80),
                substr((string) ($lr['faultTitle'] ?? ''), 0, 120),
                max(0, (int) ($lr['timeSec'] ?? 0)),
                min(100, max(0, (int) ($lr['accuracy'] ?? 100))),
                (int) ($lr['earned'] ?? 0),
            ]);
        }

        jsonOut(['ok' => true]);
    }

    if ($method === 'DELETE') {
        $studentKey = cleanStudentKey($_GET['player'] ?? '');
        $reset = $pdo->prepare(
            'UPDATE gsm_students
             SET completed_repairs = 0, total_earned = 0, current_streak = 0, best_streak = 0, perfect_repairs = 0
             WHERE student_key = ? AND is_blocked = 0'
        );
        $reset->execute([$studentKey]);
        $delLogs = $pdo->prepare('DELETE FROM gsm_repair_logs WHERE student_key = ?');
        $delLogs->execute([$studentKey]);
        jsonOut(['ok' => true]);
    }

    jsonOut(['ok' => false, 'error' => 'Method not allowed'], 405);
} catch (Throwable $e) {
    jsonOut(['ok' => false, 'error' => 'Database connection or query error'], 500);
}
`;

export const API_LEADERBOARD_PHP = `<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

try {
    $pdo = getDbConnection();
    $rows = $pdo->query(
        'SELECT full_name, shop_name, batch_number, completed_repairs, total_earned, best_streak, perfect_repairs
         FROM gsm_students
         WHERE is_blocked = 0
         ORDER BY total_earned DESC
         LIMIT 20'
    )->fetchAll();

    jsonOut(['ok' => true, 'leaderboard' => $rows]);
} catch (Throwable $e) {
    jsonOut(['ok' => false, 'error' => 'Database error'], 500);
}
`;

export const HTACCESS_CONTENT = `# GSM Fix Mobile Shop — CyberPanel (OpenLiteSpeed) & Hostinger (Apache) Config
<IfModule mod_rewrite.c>
  RewriteEngine On

  # Force HTTPS (required for Meta Quest 2 WebXR VR mode)
  RewriteCond %{HTTPS} !=on
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

  # Keep PHP API routes untouched
  RewriteCond %{REQUEST_URI} ^/api/ [NC]
  RewriteRule ^ - [L]

  # SPA routing fallback — send unknown routes to index.html
  RewriteBase /
  RewriteRule ^index\\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>

# Fast Gzip compression for JS, CSS, and HTML
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml
</IfModule>

# Long-term caching for hashed Vite assets (fast load for many concurrent users)
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType application/javascript "access plus 1 year"
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType image/png "access plus 1 month"
  ExpiresByType image/svg+xml "access plus 1 month"
  ExpiresByType text/html "access plus 0 seconds"
</IfModule>

# Security headers
<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
`;

export const ROBOTS_CONTENT = `User-agent: *
Allow: /
`;

export const DEPLOY_GUIDE_CONTENT = `=====================================================================
GSM FIX MOBILE SHOP — CYBERPANEL & HOSTINGER DEPLOYMENT GUIDE
=====================================================================

Your downloaded ZIP already includes ALL production web app files:
  - index.html               (Main app entry point)
  - assets/                  (Compiled JS, CSS, 3D textures & images)
  - api/                     (PHP 8 MySQL endpoints: config.php, student.php, stats.php, leaderboard.php)
  - database.sql             (MySQL / MariaDB SQL tables: gsm_students + gsm_repair_logs)
  - .htaccess                (HTTPS redirect, Gzip, caching, /api passthrough, SPA fallback)
  - robots.txt

---------------------------------------------------------------------
OPTION A — DEPLOY ON CYBERPANEL (OpenLiteSpeed + PHP + MariaDB/MySQL)
---------------------------------------------------------------------
1. Create Website in CyberPanel:
   - Log into CyberPanel -> Websites -> Create Website.
   - Select your domain, PHP 8.1 or 8.2, and check "SSL".

2. Create MySQL Database & Import SQL:
   - Go to CyberPanel -> Databases -> Create Database.
   - Note your Database Name, Username, and Password.
   - Open CyberPanel -> Databases -> phpMyAdmin -> select your database.
   - Click "Import", choose "database.sql" from this ZIP, and click Go.

3. Upload Web App Files:
   - Open CyberPanel -> Websites -> List Websites -> Manage -> File Manager.
   - Open "public_html" (remove any default index.html if present).
   - Upload this ZIP into public_html and click Extract.
   - Make sure "index.html", "assets/", "api/", and ".htaccess" sit directly
     inside public_html/ (not inside a nested subfolder).

4. Connect PHP API to Your Database:
   - Inside public_html/api/config.php -> Edit.
   - Replace DB_NAME, DB_USER, and DB_PASS with your CyberPanel DB info.
   - Test in browser: https://yourdomain.com/api/leaderboard.php
     (should return {"ok":true,"leaderboard":[]}).

5. Managing Students & Blocking Access:
   - Every visitor who enters their Name, Mobile Number, and Batch (e.g. Batch 98)
     is stored in table \`gsm_students\` with their Shop Name.
   - To block someone from entering:
     Open phpMyAdmin -> table \`gsm_students\` -> set \`is_blocked\` to \`1\`, OR run:
       UPDATE gsm_students SET is_blocked = 1 WHERE mobile_number = '017XXXXXXXX';
   - To unlock Pro Version (.GLB / .GLTF upload & inspection) for a student:
     Open phpMyAdmin -> table \`gsm_students\` -> set \`is_pro\` to \`1\`, OR run:
       UPDATE gsm_students SET is_pro = 1 WHERE mobile_number = '017XXXXXXXX';
   - To unblock:
       UPDATE gsm_students SET is_blocked = 0 WHERE mobile_number = '017XXXXXXXX';
`;

export function getSupportDeployEntries(): Array<{ name: string; content: string }> {
  return [
    { name: 'database.sql', content: DATABASE_SQL_CONTENT },
    { name: 'api/config.php', content: API_CONFIG_PHP },
    { name: 'api/student.php', content: API_STUDENT_PHP },
    { name: 'api/stats.php', content: API_STATS_PHP },
    { name: 'api/leaderboard.php', content: API_LEADERBOARD_PHP },
    { name: '.htaccess', content: HTACCESS_CONTENT },
    { name: 'robots.txt', content: ROBOTS_CONTENT },
    { name: 'DEPLOY_CYBERPANEL_HOSTINGER.txt', content: DEPLOY_GUIDE_CONTENT },
  ];
}
