import { Clock, Eye, EyeOff, UserRound, X } from 'lucide-react';
import type { Language, Translations } from '../game/i18n';
import type { WalkInCustomer } from '../game/types';

interface WalkInCardProps {
  customer: WalkInCustomer;
  lang: Language;
  t: Translations;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onSeeCustomer?: () => void;
  onAccept: (customer: WalkInCustomer) => void;
  onQueueWithTime: (customer: WalkInCustomer, minutes: number, bonus: number) => void;
  onDismiss: () => void;
}

const QUEUE_SLOTS = [
  { minutes: 15, bonus: 35 },
  { minutes: 30, bonus: 20 },
  { minutes: 60, bonus: 15 },
  { minutes: 120, bonus: 10 },
];

export function WalkInCard({
  customer,
  t,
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
        {customer.name} {t.waiting}
      </button>
    );
  }

  return (
    <div className="w-[278px] max-w-[calc(100vw-24px)] rounded-xl border border-emerald-500/45 bg-[#0e141c]/95 p-3 shadow-2xl">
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
              {customer.name} {t.walkedIn}
            </div>
            <div className="truncate text-[11px] text-emerald-400">
              {customer.ticket.board.phoneName}
              {isClassic ? ` (${t.keypad})` : ''}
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

      {/* Spoken Greeting */}
      <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-950/45 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200">
        “{t.assalamuAlaikum}”
      </div>

      <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
        “{t.faults[customer.ticket.fault.id]?.customerSymptom ?? customer.ticket.fault.customerSymptom}”
      </p>

      {/* Assignable time queue slots (minutes & hours — stores phone in table drawer) */}
      <div className="mt-2.5 border-t border-slate-800 pt-2">
        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-medium text-slate-400">
          <Clock className="h-3 w-3 shrink-0 text-amber-400" />
          <span className="leading-tight">{t.giveQueueTime}</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {QUEUE_SLOTS.map((slot) => (
            <button
              key={slot.minutes}
              type="button"
              onClick={() => onQueueWithTime(customer, slot.minutes, slot.bonus)}
              className="flex flex-col items-center justify-center rounded-lg border border-slate-700 bg-slate-800/90 px-1 py-1.5 text-[10px] font-semibold text-slate-100 transition-colors hover:border-amber-400/70 hover:bg-slate-700"
            >
              <span className="whitespace-nowrap">{t.formatQueueTime(slot.minutes)}</span>
              <span className="font-mono text-[9px] font-normal text-emerald-400 tabular-nums">
                +${slot.bonus}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-1.5">
        <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
          {t.jobLabel} +${customer.ticket.fault.reward}
        </span>
        <div className="flex items-center gap-1.5">
          {onSeeCustomer && (
            <button
              type="button"
              onClick={onSeeCustomer}
              className="flex items-center gap-1 rounded-lg border border-sky-500/45 bg-sky-500/15 px-2 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
            >
              <Eye className="h-3 w-3" />
              {t.see}
            </button>
          )}
          <button
            type="button"
            onClick={() => onAccept(customer)}
            className="rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
          >
            {t.serveNow}
          </button>
        </div>
      </div>
    </div>
  );
}
