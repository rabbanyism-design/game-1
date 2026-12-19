import { useState } from 'react';
import {
  Download,
  RotateCcw,
  Server,
  Settings,
  Sliders,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { downloadHostingerPackZip } from '../game/hostingerZip';
import type { GraphicsQuality } from '../game/types';

interface SettingsModalProps {
  muted: boolean;
  graphicsQuality: GraphicsQuality;
  uiOpacity: number;
  completedRepairs: number;
  totalEarned: number;
  onToggleMute: () => void;
  onChangeGraphics: (quality: GraphicsQuality) => void;
  onChangeOpacity: (value: number) => void;
  onResetStats: () => void;
  onClose: () => void;
}

export function SettingsModal({
  muted,
  graphicsQuality,
  uiOpacity,
  completedRepairs,
  totalEarned,
  onToggleMute,
  onChangeGraphics,
  onChangeOpacity,
  onResetStats,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'deploy'>('general');
  const [confirmReset, setConfirmReset] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const handleDownloadPack = () => {
    downloadHostingerPackZip();
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3">
      <div className="w-full max-w-[540px] max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0e141c] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-sm font-bold text-white sm:text-base">
              Shop Settings & Hosting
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
            Deploy & Host (Zip)
          </button>
        </div>

        <div className="p-4 sm:p-5">
          {tab === 'general' ? (
            <div className="space-y-4">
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
                    Standard runs cooler & faster on phones and headsets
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
              {/* Download Hostinger Pack ZIP */}
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="text-xs font-bold text-emerald-300">
                      Hostinger Deploy Helper Pack (.zip)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">
                      Includes ready-to-upload <span className="font-mono">.htaccess</span> (HTTPS + caching + SPA routing), <span className="font-mono">robots.txt</span>, and the full deploy guide.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadPack}
                    className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloaded ? 'Downloaded!' : 'Download .zip'}
                  </button>
                </div>
              </div>

              {/* Note about app source bundle */}
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] leading-snug text-amber-200">
                To get the full game source files, export the project from the workspace menu (Download ZIP or sync to GitHub), then run the build step below to generate the uploadable <span className="font-mono font-semibold">dist/</span> folder.
              </div>

              {/* Step-by-step Hostinger instructions */}
              <ol className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">1. Build production files:</span> Install Node.js (v18+), open a terminal in your exported folder, and run{' '}
                  <span className="font-mono text-sky-300">npm install &amp;&amp; npm run build</span>. This creates <span className="font-mono text-sky-300">dist/</span>.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">2. Upload to Hostinger:</span> Open <span className="text-slate-100">hPanel → File Manager → public_html</span>. Zip the <em>contents</em> inside <span className="font-mono">dist/</span>, upload, and extract so <span className="font-mono">index.html</span> sits directly inside <span className="font-mono">public_html/</span>.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">3. Add the Helper Pack:</span> Extract <span className="font-mono">gsm-fix-hostinger-pack.zip</span> into <span className="font-mono">public_html/</span> (turn on <em>Show Hidden Files</em> to view <span className="font-mono">.htaccess</span>).
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">4. Enable Free SSL (HTTPS):</span> Required for <span className="text-sky-300 font-semibold">Meta Quest 2 VR</span> mode and smooth mobile loading.
                </li>
                <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <span className="font-bold text-white">5. Handle many concurrent users:</span> Turn on <span className="text-slate-100">Hostinger CDN</span> (or free Cloudflare). Since all 3D logic runs in each player’s browser, your hosting can easily serve thousands of visitors at once.
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
