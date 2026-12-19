import { Clock, Trophy, Users, X } from 'lucide-react';
import { BOARD_MODELS, getTechnicianRank } from '../game/boards';
import type { BoardModelId, RepairProgressStats, WalkInCustomer } from '../game/types';

interface BoardSelectorProps {
  stats: RepairProgressStats;
  waitingCustomers: WalkInCustomer[];
  nowMs: number;
  onAcceptCustomer: (customer: WalkInCustomer) => void;
  onStartTicket: (boardId: BoardModelId | 'random') => void;
  onClose: () => void;
}

function formatCountdown(deadlineAt: number | undefined, nowMs: number): { text: string; late: boolean } {
  if (!deadlineAt) return { text: 'No timer', late: false };
  const diffSec = Math.floor((deadlineAt - nowMs) / 1000);
  if (diffSec <= 0) return { text: 'Late', late: true };
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  return { text: `${m}:${String(s).padStart(2, '0')} left`, late: false };
}

export function BoardSelector({
  stats,
  waitingCustomers,
  nowMs,
  onAcceptCustomer,
  onStartTicket,
  onClose,
}: BoardSelectorProps) {
  const rank = getTechnicianRank(stats.completedRepairs);
  const smartphones = BOARD_MODELS.filter((b) => b.category === 'smartphone');
  const buttonPhones = BOARD_MODELS.filter((b) => b.category === 'button_phone');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#10161e] p-5 shadow-2xl dock-scroll">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Shop Desk &amp; Queue</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {rank} · {stats.completedRepairs} repaired · ${stats.totalEarned} earned
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {waitingCustomers.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Users className="h-3.5 w-3.5" />
              Waiting Inside Shop ({waitingCustomers.length})
            </div>
            <div className="mt-2 space-y-1.5">
              {waitingCustomers.map((cust) => {
                const cd = formatCountdown(cust.deadlineAt, nowMs);
                return (
                  <div
                    key={cust.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate font-semibold text-white">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cust.shirtColor }}
                        />
                        <span className="truncate">
                          {cust.name} · {cust.ticket.board.phoneName}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-300">
                        <span className="truncate">{cust.ticket.fault.title}</span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-0.5 font-mono tabular-nums ${
                            cd.late ? 'text-red-400 font-semibold' : 'text-amber-300'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {cd.text}
                        </span>
                        {!cd.late && cust.timeBonus ? (
                          <span className="shrink-0 font-mono text-emerald-400">
                            +${cust.timeBonus}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcceptCustomer(cust)}
                      className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      Serve
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => onStartTicket('random')}
          className="mt-4 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
        >
          Random Phone &amp; Randomized Fault
        </button>

        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-slate-300">
            Modern Smartphones ({smartphones.length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {smartphones.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onStartTicket(b.id)}
                className="flex flex-col items-start rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 text-left transition-colors hover:border-amber-500/60 hover:bg-slate-800/80"
              >
                <span
                  className="mb-2 h-2.5 w-8 rounded-sm"
                  style={{ backgroundColor: b.pcbColor, border: `1px solid ${b.traceColor}` }}
                />
                <span className="text-sm font-semibold text-white">{b.phoneName}</span>
                <span className="mt-0.5 font-mono text-[11px] text-slate-400">
                  {b.boardCode} · {b.year}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-slate-300">
            Classic Button Phones ({buttonPhones.length})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {buttonPhones.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onStartTicket(b.id)}
                className="flex flex-col items-start rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 text-left transition-colors hover:border-emerald-400/60 hover:bg-slate-800/80"
              >
                <span
                  className="mb-2 h-2.5 w-8 rounded-sm"
                  style={{ backgroundColor: b.pcbColor, border: `1px solid ${b.traceColor}` }}
                />
                <span className="text-sm font-semibold text-white">{b.phoneName}</span>
                <span className="mt-0.5 font-mono text-[11px] text-slate-400">
                  Keypad · {b.year}
                </span>
              </button>
            ))}
          </div>
        </div>

        {stats.history.length > 0 && (
          <div className="mt-5 border-t border-slate-800 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              Recent Completed Jobs
            </div>
            <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto dock-scroll">
              {stats.history.slice(0, 5).map((item, idx) => (
                <div
                  key={`${item.ticketNumber}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-900/60 px-3 py-1.5 text-xs"
                >
                  <div className="min-w-0 truncate text-slate-200">
                    {item.phoneName} · <span className="text-slate-400">{item.faultTitle}</span>
                  </div>
                  <div className="shrink-0 font-mono tabular-nums text-emerald-400">
                    +${item.earned}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
