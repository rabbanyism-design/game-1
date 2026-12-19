import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  Minimize2,
  Maximize2,
  X,
} from 'lucide-react';
import type { Translations } from '../game/i18n';
import {
  ASSEMBLY_LAYERS,
  type AssemblyLayerId,
} from '../game/phoneAssembly';

interface TeardownPanelProps {
  visible: boolean;
  removedLayers: Record<AssemblyLayerId, boolean>;
  autoRunning: boolean;
  collapsed: boolean;
  t?: Translations;
  onToggleCollapse: () => void;
  onToggleLayer: (id: AssemblyLayerId) => void;
  onAutoOpen: () => void;
  onAutoClose: () => void;
  onClose: () => void;
}

export function TeardownPanel({
  removedLayers,
  autoRunning,
  collapsed,
  t,
  onToggleCollapse,
  onToggleLayer,
  onAutoOpen,
  onAutoClose,
  onClose,
}: TeardownPanelProps) {
  const openCount = ASSEMBLY_LAYERS.filter((l) => removedLayers[l.id]).length;

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        className="flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 shadow-xl"
      >
        <Eye className="h-3.5 w-3.5" />
        {t ? `${t.teardown} (${openCount}/${ASSEMBLY_LAYERS.length})` : `Teardown (${openCount}/${ASSEMBLY_LAYERS.length})`}
      </button>
    );
  }

  return (
    <div className="w-[300px] max-w-[calc(100vw-24px)] rounded-xl border border-amber-500/45 bg-[#0e141c]/95 p-3 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>{t?.teardownTitle ?? 'Full Phone Teardown'}</span>
          </div>
          <div className="truncate text-[10px] text-slate-400">
            {t
              ? t.teardownLayers(openCount, ASSEMBLY_LAYERS.length)
              : `${openCount}/${ASSEMBLY_LAYERS.length} layers opened · tap any 3D part to inspect`}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Hide teardown panel"
            aria-label="Hide teardown panel"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teardown view"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Auto Open / Auto Close buttons */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onAutoOpen}
          className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-[11px] font-bold transition-colors ${
            autoRunning
              ? 'bg-amber-400 text-slate-950'
              : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          }`}
        >
          <Maximize2 className="h-3.5 w-3.5" />
          {t?.autoOpen ?? 'Auto Open'}
        </button>
        <button
          type="button"
          onClick={onAutoClose}
          className="flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          {t?.autoClose ?? 'Auto Close'}
        </button>
      </div>

      {/* Manual layer-by-layer open/close switches */}
      <div className="mt-2.5 max-h-[210px] space-y-1 overflow-y-auto pr-0.5">
        {ASSEMBLY_LAYERS.map((layer, idx) => {
          const isOpen = removedLayers[layer.id];
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => onToggleLayer(layer.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                isOpen
                  ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-100'
                  : 'border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-600'
              }`}
            >
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold">
                  {idx + 1}. {layer.shortLabel}
                </div>
                <div className="truncate text-[9px] text-slate-400">
                  {layer.parts.join(' · ')}
                </div>
              </div>
              <span
                className={`flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                  isOpen
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {isOpen ? (
                  <>
                    <ChevronDown className="h-2.5 w-2.5" /> {t?.layerOpen ?? 'OPEN'}
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-2.5 w-2.5" /> {t?.layerShut ?? 'SHUT'}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] leading-snug text-slate-400">
        {t?.teardownNote ??
          'On the logic board: Wi-Fi/BT, NFC & UWB chips are labeled beside SoC, RAM & NAND.'}
      </p>
    </div>
  );
}
