import { CheckCircle2, RotateCcw, Smartphone, TriangleAlert, Wrench } from 'lucide-react';
import type { ActiveTicket, VerificationResult } from '../game/types';

interface CompletionModalProps {
  ticket: ActiveTicket;
  result: VerificationResult;
  onContinueWorking: () => void;
  onNextTicket: () => void;
}

export function CompletionModal({
  ticket,
  result,
  onContinueWorking,
  onNextTicket,
}: CompletionModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#10161e] p-6 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          {/* Animated mini smartphone boot preview */}
          <div
            className={`relative flex h-28 w-16 flex-col items-center justify-center rounded-xl border-2 transition-colors ${
              result.passed
                ? 'border-emerald-400 bg-gradient-to-b from-emerald-950 via-slate-900 to-emerald-950'
                : 'border-red-500/70 bg-slate-950'
            }`}
          >
            <div className="absolute top-1.5 h-1 w-5 rounded-full bg-slate-700" />
            {result.passed ? (
              <>
                <Smartphone className="h-6 w-6 text-emerald-300" />
                <span className="mt-1 font-mono text-[9px] font-semibold text-emerald-300">
                  BOOT OK
                </span>
              </>
            ) : (
              <>
                <TriangleAlert className="h-6 w-6 text-red-400" />
                <span className="mt-1 font-mono text-[9px] font-semibold text-red-400">
                  NO BOOT
                </span>
              </>
            )}
          </div>

          <div className="mt-4 flex items-center gap-2">
            {result.passed ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            ) : (
              <TriangleAlert className="h-5 w-5 text-red-400" />
            )}
            <h2 className="font-display text-xl font-bold text-white">{result.title}</h2>
          </div>

          <p className="mt-1 text-xs text-slate-400">
            {ticket.board.phoneName} · {ticket.fault.title}
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{result.summary}</p>
        </div>

        {result.issues.length > 0 && (
          <ul className="mt-4 space-y-1.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
            {result.issues.map((issue, idx) => (
              <li key={idx} className="leading-snug">
                • {issue}
              </li>
            ))}
          </ul>
        )}

        {result.passed && (
          <div className="mt-5 grid grid-cols-3 gap-2 border-y border-slate-800 py-3.5 text-center font-mono tabular-nums">
            <div>
              <div className="text-[11px] text-slate-400">Earned</div>
              <div className="mt-0.5 text-base font-bold text-emerald-400">
                ${result.earned}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Accuracy</div>
              <div className="mt-0.5 text-base font-bold text-white">{result.accuracy}%</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Time</div>
              <div className="mt-0.5 text-base font-bold text-white">
                {Math.floor(result.timeSec / 60)}:{String(result.timeSec % 60).padStart(2, '0')}
              </div>
            </div>
          </div>
        )}

        {result.passed && (
          <p className="mt-2.5 text-center text-[11px] text-slate-400">
            Parts used: ${result.partsCost} · Thermal safety: {result.heatScore}% · Shield{' '}
            {result.shieldReplaced ? 'reinstalled' : 'left off (-$10)'}
            {result.onTimeBonus && result.onTimeBonus > 0 ? (
              <span className="text-emerald-400 font-semibold">
                {' '}· On-time bonus +${result.onTimeBonus}
              </span>
            ) : null}
          </p>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          {!result.passed ? (
            <button
              type="button"
              onClick={onContinueWorking}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Wrench className="h-4 w-4" />
              Back to Workbench
            </button>
          ) : (
            <button
              type="button"
              onClick={onNextTicket}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              Next Broken Phone
            </button>
          )}
          <button
            type="button"
            onClick={onNextTicket}
            title="Skip to a new randomized ticket"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
