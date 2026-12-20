import { Check, ChevronRight, X } from 'lucide-react';
import type { Translations } from '../game/i18n';
import type { HelpStep, ToolId } from '../game/types';

interface HelpGuideProps {
  steps: HelpStep[];
  symptomClue: string;
  t?: Translations;
  onSelectTool: (tool: ToolId) => void;
  onFocusTarget: () => void;
  onClose: () => void;
}

const DEFAULT_TOOL_NAMES: Record<ToolId, string> = {
  inspect: 'Inspect',
  spudger: 'Spudger',
  dc_power: 'DC Power',
  multimeter: 'Multimeter',
  flux: 'Flux',
  hot_air: 'Hot Air',
  soldering_iron: 'Soldering',
  tweezers: 'Tweezers',
};

export function HelpGuide({
  steps,
  symptomClue,
  t,
  onSelectTool,
  onFocusTarget,
  onClose,
}: HelpGuideProps) {
  const activeStep = steps.find((s) => !s.completed);
  const completedCount = steps.filter((s) => s.completed).length;
  const toolLabel = (id: ToolId) => (t ? t.tools[id] : DEFAULT_TOOL_NAMES[id]);

  return (
    <aside className="w-[268px] max-w-[calc(100vw-24px)] rounded-xl border border-amber-500/35 bg-[#0e141c]/95 p-3.5 shadow-2xl">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
        <div>
          <h2 className="text-xs font-semibold text-amber-400">
            {t?.helpGuideTitle ?? 'Step-by-Step Guide'}
          </h2>
          <p className="text-[11px] text-slate-400 tabular-nums">
            {t
              ? t.helpGuideProgress(completedCount, steps.length)
              : `${completedCount} of ${steps.length} done · Perform each step yourself`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help guide"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">{symptomClue}</p>

      <ol className="mt-3 max-h-[210px] space-y-1.5 overflow-y-auto pr-1 dock-scroll">
        {steps.map((step, idx) => {
          const isCurrent = activeStep?.id === step.id;
          return (
            <li
              key={step.id}
              className={`rounded-lg px-2.5 py-2 text-[11px] transition-colors ${
                step.completed
                  ? 'bg-emerald-500/10 text-emerald-300/80'
                  : isCurrent
                    ? 'bg-amber-500/15 text-slate-100 border border-amber-500/40'
                    : 'bg-slate-900/60 text-slate-400'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-mono tabular-nums">
                  {step.completed ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-tight">{step.title}</div>
                  {isCurrent && (
                    <div className="mt-1 leading-snug text-slate-300">{step.instruction}</div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {activeStep && (
        <div className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => onSelectTool(activeStep.recommendedTool)}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
          >
            {t
              ? t.helpUseTool(toolLabel(activeStep.recommendedTool))
              : `Use ${toolLabel(activeStep.recommendedTool)}`}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onFocusTarget}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
          >
            {t?.helpZoom ?? 'Zoom'}
          </button>
        </div>
      )}
    </aside>
  );
}
