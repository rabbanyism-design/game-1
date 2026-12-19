/**
 * Tiny zero-dependency stored-ZIP generator so visitors can download a real
 * Hostinger deployment helper pack (.htaccess, robots.txt, and step-by-step guide).
 */

interface ZipEntry {
  name: string;
  content: string;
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

function buildZipBlob(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralEntries: number[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const localHeader: number[] = [];
    writeUint32(localHeader, 0x04034b50); // signature
    writeUint16(localHeader, 20); // version needed
    writeUint16(localHeader, 0); // flags
    writeUint16(localHeader, 0); // compression (0 = stored)
    writeUint16(localHeader, 0); // mod time
    writeUint16(localHeader, 0); // mod date
    writeUint32(localHeader, crc);
    writeUint32(localHeader, dataBytes.length);
    writeUint32(localHeader, dataBytes.length);
    writeUint16(localHeader, nameBytes.length);
    writeUint16(localHeader, 0); // extra length

    const localBytes = new Uint8Array(localHeader);
    localChunks.push(localBytes, nameBytes, dataBytes);

    writeUint32(centralEntries, 0x02014b50); // central dir signature
    writeUint16(centralEntries, 20); // version made by
    writeUint16(centralEntries, 20); // version needed
    writeUint16(centralEntries, 0); // flags
    writeUint16(centralEntries, 0); // compression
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

  return new Blob([output], { type: 'application/zip' });
}

const HTACCESS_CONTENT = `# GSM Fix Mobile Shop — Hostinger Apache Config
<IfModule mod_rewrite.c>
  RewriteEngine On

  # Force HTTPS (required for Meta Quest 2 WebXR VR mode)
  RewriteCond %{HTTPS} !=on
  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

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

# Long-term caching for hashed Vite assets (faster load for many concurrent users)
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

const ROBOTS_CONTENT = `User-agent: *
Allow: /
`;

const GUIDE_CONTENT = `===========================================================
GSM FIX MOBILE SHOP — HOSTINGER DEPLOY & SCALING GUIDE
===========================================================

Because this 3D repair game runs 100% inside each visitor's
browser (React + Three.js static build), Hostinger can serve
thousands of simultaneous players with zero database load.

STEP 1 — Export Your App Files
  Download your project ZIP from AI Studio (or push it to
  GitHub and clone it onto your computer).

STEP 2 — Build Production Files (dist/)
  Make sure Node.js (v18 or newer) is installed.
  Open a terminal inside the project folder and run:
    npm install
    npm run build

  When complete, a folder named "dist" appears.
  Inside "dist/" you will see index.html and an "assets/" folder.

STEP 3 — Upload to Hostinger public_html
  1. Log into Hostinger hPanel -> Websites -> Manage -> File Manager.
  2. Open the "public_html" folder (delete default.php if present).
  3. Select ALL files INSIDE "dist/" (NOT the dist folder itself),
     zip them into site.zip, and upload site.zip to public_html.
  4. Right-click site.zip -> Extract directly into public_html.
  5. Upload ".htaccess" and "robots.txt" from this pack into
     public_html (enable "Show Hidden Files" in File Manager to
     see dotfiles like .htaccess).

STEP 4 — Turn On Free SSL (HTTPS)
  In Hostinger hPanel -> Security -> SSL:
  Activate Free SSL for your domain.
  HTTPS is REQUIRED for Meta Quest 2 WebXR live VR mode.

STEP 5 — Scale Fast for Many Users
  1. Turn on Hostinger CDN (hPanel -> Performance -> CDN), OR
     connect a free Cloudflare account for global edge caching.
  2. Keep the included .htaccess caching rules so repeat
     visitors load the 3D workbench almost instantaneously.
  3. Test on Android/iOS mobile, desktop, and Meta Quest 2 browser.

TROUBLESHOOTING
  - Blank white page? Confirm index.html is directly inside
    public_html/ (not public_html/dist/index.html).
  - VR button says unsupported? Verify the URL starts with https://
    and open it in the Meta Quest 2 Browser.
  - Updates not showing? Clear CDN cache + browser hard refresh.
`;

export function downloadHostingerPackZip() {
  const blob = buildZipBlob([
    { name: '.htaccess', content: HTACCESS_CONTENT },
    { name: 'robots.txt', content: ROBOTS_CONTENT },
    { name: 'HOSTINGER_DEPLOY_GUIDE.txt', content: GUIDE_CONTENT },
  ]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'gsm-fix-hostinger-pack.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
