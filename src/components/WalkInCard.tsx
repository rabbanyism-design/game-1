import { Clock, Eye, EyeOff, UserRound, X } from 'lucide-react';
import type { WalkInCustomer } from '../game/types';

interface WalkInCardProps {
  customer: WalkInCustomer;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onSeeCustomer?: () => void;
  onAccept: (customer: WalkInCustomer) => void;
  onQueueWithTime: (customer: WalkInCustomer, minutes: number, bonus: number) => void;
  onDismiss: () => void;
}

const QUEUE_SLOTS = [
  { minutes: 15, label: '15m', bonus: 35 },
  { minutes: 30, label: '30m', bonus: 20 },
  { minutes: 60, label: '1h', bonus: 10 },
];

export function WalkInCard({
  customer,
  collapsed = false,
  onToggleCollapse,
  onSeeCustomer,
  onAccept,
  onQueueWithTime,
  onDismiss,
}: WalkInCardProps) {
  const isClassic = customer.ticket.board.category === 'button_phone';

  if (collapsed && onToggleCollapse) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        className="flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-[#0e141c]/95 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 shadow-xl"
      >
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: customer.shirtColor }}
        />
        {customer.name} waiting
      </button>
    );
  }

  return (
    <div className="w-[274px] max-w-[calc(100vw-24px)] rounded-xl border border-emerald-500/45 bg-[#0e141c]/95 p-3 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: customer.shirtColor }}
          >
            <UserRound className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-white">
              {customer.name} walked in
            </div>
            <div className="truncate text-[11px] text-emerald-400">
              {customer.ticket.board.phoneName}
              {isClassic ? ' (Keypad)' : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Hide customer card"
              aria-label="Hide customer card"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Turn away customer"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
        “{customer.ticket.fault.customerSymptom}”
      </p>

      {/* Assignable time queue slots */}
      <div className="mt-2.5 border-t border-slate-800 pt-2">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-medium text-slate-400">
          <Clock className="h-3 w-3 text-amber-400" />
          Give queue time (on-time bonus):
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {QUEUE_SLOTS.map((slot) => (
            <button
              key={slot.minutes}
              type="button"
              onClick={() => onQueueWithTime(customer, slot.minutes, slot.bonus)}
              className="flex flex-col items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 py-1.5 text-[11px] font-semibold text-slate-100 transition-colors hover:border-amber-400/70 hover:bg-slate-700"
            >
              <span>{slot.label}</span>
              <span className="font-mono text-[9px] font-normal text-emerald-400 tabular-nums">
                +${slot.bonus}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-1.5">
        <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
          Job +${customer.ticket.fault.reward}
        </span>
        <div className="flex items-center gap-1.5">
          {onSeeCustomer && (
            <button
              type="button"
              onClick={onSeeCustomer}
              className="flex items-center gap-1 rounded-lg border border-sky-500/45 bg-sky-500/15 px-2 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
            >
              <Eye className="h-3 w-3" />
              See
            </button>
          )}
          <button
            type="button"
            onClick={() => onAccept(customer)}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
          >
            Serve Now
          </button>
        </div>
      </div>
    </div>
  );
}
