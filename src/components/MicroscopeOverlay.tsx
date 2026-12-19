import { ZoomOut } from 'lucide-react';

interface MicroscopeOverlayProps {
  active: boolean;
  diving: boolean;
  magnification: number;
  scopeLabel?: string;
  exitLabel?: string;
  onExit: () => void;
}

/**
 * Optical stereo-microscope eyepiece vignette shown when the camera dives
 * through the trinocular microscope barrel onto the PCB workbench.
 * Strictly pointer-events-none across the optical aperture so micro-soldering
 * clicks, probing, and hot-air holding work unimpeded inside the lens.
 */
export function MicroscopeOverlay({
  active,
  diving,
  magnification,
  scopeLabel = 'SCOPE',
  exitLabel = 'Exit',
  onExit,
}: MicroscopeOverlayProps) {
  return (
    <>
      {/* Optical dive pulse when passing through the microscope barrel */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-10 bg-[#03060a] transition-opacity duration-200 ${
          diving ? 'opacity-65' : 'opacity-0'
        }`}
      />

      {/* Binocular eyepiece mask + subtle reticle */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-10 transition-opacity duration-300 ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Outer circular optical vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(5, 9, 15, 0.72) 56%, rgba(3, 5, 10, 0.96) 72%)',
          }}
        />

        {/* Subtle circular optical rim + micro-reticle crosshair */}
        <div className="absolute left-1/2 top-1/2 h-[min(78vw,78vh)] w-[min(78vw,78vh)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-200/20 shadow-[inset_0_0_48px_rgba(14,165,233,0.08)]">
          <div className="absolute left-1/2 top-1/2 h-px w-12 -translate-x-1/2 -translate-y-1/2 bg-sky-200/25" />
          <div className="absolute left-1/2 top-1/2 h-12 w-px -translate-x-1/2 -translate-y-1/2 bg-sky-200/25" />
          <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-200/40" />
        </div>
      </div>

      {/* Minimal magnification readout & one-tap Exit Scope button */}
      {active && (
        <div className="hud-opacity pointer-events-none fixed left-1/2 top-12 z-20 -translate-x-1/2 sm:top-13">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-sky-500/40 bg-[#0a1019]/92 px-3 py-1 text-[11px] font-mono text-sky-200 shadow-lg whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            <span className="tabular-nums tracking-wider">
              {scopeLabel} · {magnification}×
            </span>
            <button
              type="button"
              onClick={onExit}
              className="ml-1 flex items-center gap-1 rounded-full border border-slate-600/80 bg-slate-800/90 px-2 py-0.5 text-[10px] font-sans font-semibold text-slate-100 transition-colors hover:bg-slate-700"
            >
              <ZoomOut className="h-3 w-3" />
              {exitLabel}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
