import {
  buildZipUint8Array,
  DATABASE_SQL_CONTENT,
  getSupportDeployEntries,
  type BinaryZipEntry,
} from './deployFiles';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Downloads the FULL production web app ZIP (index.html + assets/* + api/*.php +
 * database.sql + .htaccess + robots.txt + CyberPanel/Hostinger guide) from
 * the backend build exporter, falling back to the PHP/SQL support pack on static hosts.
 */
export async function downloadFullWebAppZip(): Promise<'full' | 'support_only'> {
  try {
    const res = await fetch('./api/export-deploy-zip');
    const ctype = res.headers.get('content-type') || '';
    if (res.ok && ctype.includes('application/zip')) {
      const blob = await res.blob();
      triggerBlobDownload(blob, 'gsm-fix-webapp-full.zip');
      return 'full';
    }
  } catch {
    // Fall back to client-side PHP/SQL/htaccess pack below
  }

  const encoder = new TextEncoder();
  const entries: BinaryZipEntry[] = getSupportDeployEntries().map((e) => ({
    name: e.name,
    data: encoder.encode(e.content),
  }));
  const zipBytes = buildZipUint8Array(entries);
  triggerBlobDownload(
    new Blob([zipBytes.buffer as ArrayBuffer], { type: 'application/zip' }),
    'gsm-fix-cyberpanel-api-sql.zip',
  );
  return 'support_only';
}

export function downloadDatabaseSqlFile() {
  const blob = new Blob([DATABASE_SQL_CONTENT], { type: 'application/sql;charset=utf-8' });
  triggerBlobDownload(blob, 'database.sql');
}
