import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Pause,
  Play,
  X,
  Zap,
} from 'lucide-react';
import type { PowerFlowStage } from '../game/powerFlow';

interface PowerFlowPanelProps {
  phoneName: string;
  stages: PowerFlowStage[];
  activeIndex: number;
  faultIndex: number | null;
  playing: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectStage: (index: number) => void;
  onToggleFaultAtStage: (index: number) => void;
  onTogglePlay: () => void;
  onFocusStage: (stage: PowerFlowStage) => void;
  onClose: () => void;
}

export function PowerFlowPanel({
  phoneName,
  stages,
  activeIndex,
  faultIndex,
  playing,
  collapsed,
  onToggleCollapse,
  onSelectStage,
  onToggleFaultAtStage,
  onTogglePlay,
  onFocusStage,
  onClose,
}: PowerFlowPanelProps) {
  const stage = stages[activeIndex] ?? stages[0];
  if (!stage) return null;

  const isThisFaulted = faultIndex === activeIndex;
  const maxAmps = Math.max(0.42, ...stages.map((s) => s.expectedAmps));

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 shadow-xl"
      >
        <Eye className="h-3.5 w-3.5" />
        Power Flow ({activeIndex + 1}/{stages.length})
      </button>
    );
  }

  return (
    <div className="w-[310px] max-w-[calc(100vw-24px)] rounded-xl border border-cyan-500/45 bg-[#0e141c]/95 p-3 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
            <Zap className="h-3.5 w-3.5 shrink-0" />
            <span>Realistic Boardview Flow</span>
          </div>
          <div className="truncate text-[10px] text-slate-400">
            {phoneName} · Step {activeIndex + 1}/{stages.length}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Hide Power Flow card"
            aria-label="Hide Power Flow card"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Power Flow mode"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Clickable Boot Current Spike Bar Graph */}
      <div className="mt-2.5 flex items-end gap-1 rounded-lg border border-slate-800 bg-slate-950/75 px-2 py-2 h-14">
        {stages.map((s, idx) => {
          const pct = Math.max(14, (s.expectedAmps / maxAmps) * 100);
          const isFaulted = faultIndex === idx;
          const blocked = faultIndex !== null && idx > faultIndex;
          return (
            <button
              key={s.id}
              type="button"
              title={`${idx + 1}. ${s.title} (${s.expectedAmps.toFixed(2)}A)`}
              onClick={() => onSelectStage(idx)}
              className="flex h-full flex-1 flex-col items-center justify-end"
            >
              <div
                className="w-full rounded-t-sm transition-all"
                style={{
                  height: `${isFaulted ? 96 : blocked ? 14 : pct}%`,
                  backgroundColor: isFaulted
                    ? '#ef4444'
                    : blocked
                      ? '#334155'
                      : idx <= activeIndex
                        ? s.color
                        : '#1e293b',
                  opacity: idx === activeIndex || isFaulted ? 1 : 0.72,
                }}
              />
            </button>
          );
        })}
      </div>

      {/* Active stage technical readout */}
      <div className="mt-2 rounded-lg border border-slate-800 bg-slate-900/85 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-bold"
            style={{ color: isThisFaulted ? '#f87171' : stage.color }}
          >
            {stage.index + 1}. {stage.title}
          </span>
          <span className="font-mono text-[10px] font-semibold text-amber-300 tabular-nums whitespace-nowrap">
            {isThisFaulted ? 'FAULT!' : stage.voltage}
          </span>
        </div>

        <div className="mt-1 grid grid-cols-3 gap-1 rounded bg-slate-950/75 px-1.5 py-1 font-mono text-[9px] tabular-nums">
          <div>
            <div className="text-slate-500">DIODE</div>
            <div className="text-emerald-300">{isThisFaulted ? '0.002V' : stage.diodeDrop}</div>
          </div>
          <div>
            <div className="text-slate-500">DC AMP</div>
            <div className={isThisFaulted ? 'text-red-400' : 'text-sky-300'}>
              {isThisFaulted ? stage.faultAmps.split(' ')[0] : `${stage.expectedAmps.toFixed(2)}A`}
            </div>
          </div>
          <div>
            <div className="text-slate-500">PART</div>
            <div className="text-amber-200 truncate">{stage.partLabel}</div>
          </div>
        </div>

        <p className="mt-1.5 text-[11px] leading-snug text-slate-200">
          {stage.description}
        </p>

        <div className="mt-1.5 rounded bg-red-950/55 px-2 py-1 text-[10px] leading-snug text-red-200">
          <span className="font-semibold text-red-300">If faulty:</span> {stage.ifFailed}
        </div>
      </div>

      {/* Simulate Fault toggle */}
      <button
        type="button"
        onClick={() => onToggleFaultAtStage(activeIndex)}
        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
          isThisFaulted
            ? 'border-red-400 bg-red-600 text-white hover:bg-red-500'
            : 'border-red-500/45 bg-red-950/40 text-red-300 hover:bg-red-900/50'
        }`}
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        {isThisFaulted ? 'Clear Simulated Fault' : `Simulate Fault on ${stage.partLabel}`}
      </button>

      {/* Playback controls */}
      <div className="mt-2 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSelectStage((activeIndex - 1 + stages.length) % stages.length)}
            aria-label="Previous stage"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            className={`flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
              playing
                ? 'bg-amber-500 text-slate-950'
                : 'border border-cyan-500/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={() => onSelectStage((activeIndex + 1) % stages.length)}
            aria-label="Next stage"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onFocusStage(stage)}
          className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
        >
          <Crosshair className="h-3.5 w-3.5 text-cyan-300" />
          Focus
        </button>
      </div>
    </div>
  );
}
