import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Database,
  Download,
  FileCode2,
  FolderArchive,
  Lock,
  Palette,
  Phone,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  Sliders,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DATABASE_SQL_CONTENT } from '../game/deployFiles';
import { downloadDatabaseSqlFile, downloadFullWebAppZip } from '../game/hostingerZip';
import type { GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  uiOpacity: number;
  matColor: string;
  microscopeColor: string;
  completedRepairs: number;
  totalEarned: number;
  isPro: boolean;
  studentMobile?: string;
  refreshingPro?: boolean;
  onRefreshProStatus: () => void;
  onTriggerGlbUpload: () => void;
  onToggleMute: () => void;
  onChangeGraphics: (quality: GraphicsQuality) => void;
  onChangeOpacity: (value: number) => void;
  onChangeMatColor: (hex: string) => void;
  onChangeMicroscopeColor: (hex: string) => void;
  onResetStats: () => void;
  onClose: () => void;
}

const MAT_COLOR_PRESETS = [
  { label: 'Pad Grey', hex: '#cbd2d9' },
  { label: 'Tech Slate', hex: '#192a38' },
  { label: 'Mint Green', hex: '#99d5c9' },
  { label: 'Ocean Blue', hex: '#2563eb' },
  { label: 'Charcoal', hex: '#272c35' },
];

const SCOPE_COLOR_PRESETS = [
  { label: 'Pearl White', hex: '#e8edf2' },
  { label: 'Cobalt Blue', hex: '#2563eb' },
  { label: 'Titanium', hex: '#64748b' },
  { label: 'Crimson Red', hex: '#dc2626' },
  { label: 'Matte Black', hex: '#1e293b' },
];

export function SettingsModal({
  muted,
  graphicsQuality,
  uiOpacity,
  matColor,
  microscopeColor,
  completedRepairs,
  totalEarned,
  isPro,
  studentMobile,
  refreshingPro = false,
  onRefreshProStatus,
  onTriggerGlbUpload,
  onToggleMute,
  onChangeGraphics,
  onChangeOpacity,
  onChangeMatColor,
  onChangeMicroscopeColor,
  onResetStats,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'deploy'>('general');
  const [confirmReset, setConfirmReset] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [downloadedMode, setDownloadedMode] = useState<'full' | 'support_only' | null>(null);
  const [showSql, setShowSql] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);

  const handleDownloadFullZip = async () => {
    if (zipBusy) return;
    setZipBusy(true);
    try {
      const mode = await downloadFullWebAppZip();
      setDownloadedMode(mode);
      window.setTimeout(() => setDownloadedMode(null), 3500);
    } finally {
      setZipBusy(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(DATABASE_SQL_CONTENT);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2200);
    } catch {
      downloadDatabaseSqlFile();
    }
  };

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText('01998888122');
      setPhoneCopied(true);
      window.setTimeout(() => setPhoneCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0e141c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-bold text-white sm:text-base">
              Shop Settings &amp; Deploy Files
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-slate-800 px-4 pt-3 sm:px-5">
          <button
            type="button"
            onClick={() => setTab('general')}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'general'
                ? 'bg-slate-800 text-amber-300 border border-b-0 border-slate-700'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Preferences
          </button>
          <button
            type="button"
            onClick={() => setTab('deploy')}
            className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'deploy'
                ? 'bg-slate-800 text-emerald-300 border border-b-0 border-slate-700'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            Full Web App &amp; SQL (.zip)
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {tab === 'general' ? (
            <div className="space-y-4">
              {/* Unlock Pro Version Card (Database-Controlled) */}
              <div
                className={`rounded-xl border p-3.5 ${
                  isPro
                    ? 'border-emerald-500/45 bg-emerald-950/25'
                    : 'border-amber-500/45 bg-amber-950/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown
                      className={`h-4 w-4 ${isPro ? 'text-emerald-400' : 'text-amber-400'}`}
                    />
                    <span className="text-xs font-bold text-white">
                      Pro Version — .GLB / .GLTF 3D Microscope Lab
                    </span>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      isPro
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {isPro ? 'PRO UNLOCKED' : 'LOCKED'}
                  </span>
                </div>

                {isPro ? (
                  <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      Database Pro access is active for{' '}
                      <span className="font-mono text-emerald-300">
                        {studentMobile || 'your account'}
                      </span>
                      . Upload any <span className="font-mono text-white">.glb</span> or{' '}
                      <span className="font-mono text-white">.gltf</span> 3D model under the
                      microscope to rotate, zoom, inspect, and repair it.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onTriggerGlbUpload();
                      }}
                      className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload .GLB / .GLTF
                    </button>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-2.5">
                    <p className="text-[11px] leading-relaxed text-slate-300">
                      Unlock Pro to upload <span className="font-mono text-white">.glb</span> &amp;{' '}
                      <span className="font-mono text-white">.gltf</span> 3D phone/PCB models,
                      auto-center them under the microscope, rotate, zoom, inspect sub-parts, and
                      repair faults.
                    </p>

                    <div className="flex flex-col gap-2 rounded-lg border border-amber-500/30 bg-slate-950/75 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                          <Lock className="h-3 w-3" />
                          Contact Admin to Unlock in Database
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-300">
                          Call / WhatsApp:{' '}
                          <a
                            href="tel:01998888122"
                            className="font-mono font-bold text-white underline decoration-amber-400/60 hover:text-amber-300"
                          >
                            01998888122
                          </a>
                          {studentMobile && (
                            <span className="ml-1.5 text-slate-400">
                              (Your Mobile: <span className="font-mono text-slate-200">{studentMobile}</span>)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <a
                          href="tel:01998888122"
                          className="flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                        >
                          <Phone className="h-3 w-3" />
                          01998888122
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyPhone}
                          className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                        >
                          {phoneCopied ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {phoneCopied ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400">
                        Once admin sets <span className="font-mono text-sky-300">is_pro = 1</span> in
                        database, tap refresh:
                      </span>
                      <button
                        type="button"
                        disabled={refreshingPro}
                        onClick={onRefreshProStatus}
                        className="flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${refreshingPro ? 'animate-spin' : ''}`}
                        />
                        {refreshingPro ? 'Checking DB...' : 'Check Unlock Status'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Table Mat & Microscope Color Select Wheels */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Palette className="h-3.5 w-3.5 text-sky-400" />
                  Table Mat &amp; Microscope Colors
                </div>

                {/* Table Mat Color Wheel */}
                <div className="flex flex-col gap-2 rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="mat-color-wheel"
                      className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-slate-500 shadow"
                      title="Pick any table mat color"
                    >
                      <input
                        id="mat-color-wheel"
                        type="color"
                        value={matColor}
                        onChange={(e) => onChangeMatColor(e.target.value)}
                        className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-100">
                        Table Mat Color
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 uppercase">
                        {matColor}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {MAT_COLOR_PRESETS.map((p) => (
                      <button
                        key={p.hex}
                        type="button"
                        title={p.label}
                        onClick={() => onChangeMatColor(p.hex)}
                        className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                          matColor.toLowerCase() === p.hex.toLowerCase()
                            ? 'border-amber-400 ring-2 ring-amber-400/40'
                            : 'border-white/30'
                        }`}
                        style={{ backgroundColor: p.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Microscope Color Wheel */}
                <div className="flex flex-col gap-2 rounded-lg border border-slate-800/80 bg-slate-950/50 p-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="scope-color-wheel"
                      className="relative h-8 w-8 shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-slate-500 shadow"
                      title="Pick any microscope color"
                    >
                      <input
                        id="scope-color-wheel"
                        type="color"
                        value={microscopeColor}
                        onChange={(e) => onChangeMicroscopeColor(e.target.value)}
                        className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                    <div>
                      <div className="text-[11px] font-semibold text-slate-100">
                        Microscope Color
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 uppercase">
                        {microscopeColor}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SCOPE_COLOR_PRESETS.map((p) => (
                      <button
                        key={p.hex}
                        type="button"
                        title={p.label}
                        onClick={() => onChangeMicroscopeColor(p.hex)}
                        className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                          microscopeColor.toLowerCase() === p.hex.toLowerCase()
                            ? 'border-amber-400 ring-2 ring-amber-400/40'
                            : 'border-white/30'
                        }`}
                        style={{ backgroundColor: p.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Audio */}
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <div className="text-xs font-semibold text-white">Sound Effects</div>
                  <div className="text-[11px] text-slate-400">
                    Hot air blower, meter beep, customer bell, boot chime
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    muted
                      ? 'bg-slate-700 text-slate-300'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {muted ? 'Muted' : 'On'}
                </button>
              </div>

              {/* Graphics Quality */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <div className="text-xs font-semibold text-white">3D Graphics Quality</div>
                  <div className="text-[11px] text-slate-400">
                    Standard runs cooler &amp; faster on phones and headsets
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 p-0.5">
                  {(['standard', 'high'] as GraphicsQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => onChangeGraphics(q)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                        graphicsQuality === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tools & Menus Opacity */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Tools &amp; Menus Opacity
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Lower this to see the 3D table &amp; shop clearly behind menus
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-amber-400 tabular-nums shrink-0">
                    {uiOpacity}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={uiOpacity}
                  onChange={(e) => onChangeOpacity(Number(e.target.value))}
                  className="bench-slider mt-2.5 w-full"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>Transparent (30%)</span>
                  <span>Solid (100%)</span>
                </div>
              </div>

              {/* Reset Stats */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div>
                  <div className="text-xs font-semibold text-white">Shop Progress</div>
                  <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {completedRepairs} repairs · ${totalEarned} earned
                  </div>
                </div>
                {confirmReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetStats();
                        setConfirmReset(false);
                      }}
                      className="rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-500"
                    >
                      Confirm Reset
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Full Web App ZIP Card */}
              <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/30 p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <FolderArchive className="h-4 w-4 shrink-0" />
                      Full CyberPanel / Hostinger Web App (.zip)
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      Includes built <span className="font-mono text-white">index.html</span>,{' '}
                      <span className="font-mono text-white">assets/</span>,{' '}
                      <span className="font-mono text-sky-300">api/</span> (PHP 8 PDO),{' '}
                      <span className="font-mono text-amber-300">database.sql</span>, and{' '}
                      <span className="font-mono text-white">.htaccess</span>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={zipBusy}
                    onClick={handleDownloadFullZip}
                    className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {zipBusy
                      ? 'Building ZIP...'
                      : downloadedMode === 'full'
                        ? 'Full App Downloaded!'
                        : downloadedMode === 'support_only'
                          ? 'API + SQL Pack Saved!'
                          : 'Download Full App .zip'}
                  </button>
                </div>

                {/* Bundle Tree Summary */}
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-emerald-500/20 pt-2.5 text-[10px] font-mono text-slate-300 sm:grid-cols-3">
                  <div className="rounded bg-slate-900/75 px-2 py-1">index.html</div>
                  <div className="rounded bg-slate-900/75 px-2 py-1">assets/ (JS, CSS, IMG)</div>
                  <div className="rounded bg-slate-900/75 px-2 py-1 text-sky-300">api/config.php</div>
                  <div className="rounded bg-slate-900/75 px-2 py-1 text-sky-300">api/student.php</div>
                  <div className="rounded bg-slate-900/75 px-2 py-1 text-sky-300">api/stats.php</div>
                  <div className="rounded bg-slate-900/75 px-2 py-1 text-amber-300">database.sql</div>
                </div>
              </div>

              {/* Direct SQL Actions */}
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Database className="h-3.5 w-3.5" />
                    MySQL / MariaDB Schema (database.sql)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSql((s) => !s)}
                      className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
                    >
                      <FileCode2 className="h-3 w-3" />
                      {showSql ? 'Hide SQL' : 'View SQL'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySql}
                      className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
                    >
                      {sqlCopied ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {sqlCopied ? 'Copied' : 'Copy SQL'}
                    </button>
                    <button
                      type="button"
                      onClick={downloadDatabaseSqlFile}
                      className="flex items-center gap-1 rounded-md bg-amber-500 px-2 py-1 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                    >
                      <Download className="h-3 w-3" />
                      database.sql
                    </button>
                  </div>
                </div>

                {showSql && (
                  <pre className="mt-2.5 max-h-44 overflow-auto rounded-lg border border-slate-800 bg-[#070b10] p-2.5 font-mono text-[10px] leading-relaxed text-slate-300">
                    {DATABASE_SQL_CONTENT}
                  </pre>
                )}
              </div>

              {/* CyberPanel / Hostinger Step-by-step instructions */}
              <ol className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">1. Upload to CyberPanel / Hostinger:</span> Create your site (PHP 8.1+ &amp; SSL), open <span className="font-mono text-sky-300">File Manager → public_html</span>, upload <span className="font-mono">gsm-fix-webapp-full.zip</span>, and click <span className="font-semibold text-white">Extract</span> so <span className="font-mono">index.html</span>, <span className="font-mono">assets/</span>, and <span className="font-mono">api/</span> sit directly inside <span className="font-mono">public_html/</span>.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">2. Import MySQL SQL, Block &amp; Pro Controls:</span> Create a database in <span className="text-slate-100">CyberPanel → Databases</span>, open <span className="text-slate-100">phpMyAdmin</span>, and import <span className="font-mono text-amber-300">database.sql</span>. All visitor names, mobile numbers, batches, and shop names appear in <span className="font-mono text-sky-300">gsm_students</span> — set <span className="font-mono text-red-300">is_blocked = 1</span> to lock a visitor out, or set <span className="font-mono text-emerald-300">is_pro = 1</span> to unlock Pro 3D (.GLB/.GLTF) mode.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">3. Connect <span className="font-mono text-sky-300">api/config.php</span>:</span> Edit <span className="font-mono">public_html/api/config.php</span> with your <span className="font-mono">DB_NAME</span>, <span className="font-mono">DB_USER</span>, and <span className="font-mono">DB_PASS</span>.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">4. Multi-User Scale:</span> Enable SSL (required for <span className="text-sky-300 font-semibold">Meta Quest 2 VR</span>) and OpenLiteSpeed cache or Cloudflare CDN.
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
