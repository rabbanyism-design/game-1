import { Armchair, Clock, Footprints, Inbox, Wrench, X } from 'lucide-react';
import type { Translations } from '../game/i18n';
import type { WalkInCustomer } from '../game/types';

interface DrawerPanelProps {
  customers: WalkInCustomer[];
  nowMs: number;
  t: Translations;
  onServeFromDrawer: (customer: WalkInCustomer) => void;
  onClose: () => void;
}

export function DrawerPanel({
  customers,
  nowMs,
  t,
  onServeFromDrawer,
  onClose,
}: DrawerPanelProps) {
  return (
    <div className="w-[300px] max-w-[calc(100vw-24px)] rounded-xl border border-sky-500/45 bg-[#0e141c]/95 p-3 shadow-2xl">
      <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Inbox className="h-4 w-4 shrink-0 text-sky-400" />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-sky-200">
              {t.drawerTitle} ({customers.length})
            </div>
            <div className="truncate text-[10px] text-slate-400">{t.drawerSubtitle}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drawer view"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {customers.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-slate-400">{t.drawerEmpty}</p>
      ) : (
        <div className="mt-2.5 max-h-[240px] space-y-1.5 overflow-y-auto pr-0.5 dock-scroll">
          {customers.map((c) => {
            const msLeft = c.deadlineAt ? c.deadlineAt - nowMs : 0;
            const minsLeft = Math.max(0, Math.floor(msLeft / 60000));
            const secsLeft = Math.max(0, Math.floor((msLeft % 60000) / 1000));
            const timeText =
              c.deadlineAt && msLeft <= 0
                ? t.promisedTimePassed
                : `${minsLeft}:${String(secsLeft).padStart(2, '0')}`;
            const sittingInShop = (c.promisedMinutes ?? 30) <= 30;
            const faultTitle = t.faults[c.ticket.fault.id]?.title ?? c.ticket.fault.title;

            return (
              <div
                key={c.id}
                className="rounded-lg border border-slate-700/80 bg-slate-900/80 p-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm border border-white/20"
                      style={{ backgroundColor: c.shirtColor }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-white">
                        {c.name} · {c.ticket.board.phoneName}
                      </div>
                      <div className="truncate text-[10px] text-amber-300">{faultTitle}</div>
                    </div>
                  </div>
                  <span
                    className={`flex shrink-0 items-center gap-0.5 font-mono text-[10px] tabular-nums ${
                      c.deadlineAt && msLeft <= 0 ? 'text-red-400' : 'text-emerald-300'
                    }`}
                  >
                    <Clock className="h-2.5 w-2.5" />
                    {timeText}
                  </span>
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 text-[10px] text-slate-400">
                    {sittingInShop ? (
                      <>
                        <Armchair className="h-3 w-3 text-teal-400" />
                        {t.customerSitting}
                      </>
                    ) : (
                      <>
                        <Footprints className="h-3 w-3 text-amber-400" />
                        {t.customerLeftReturns}
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => onServeFromDrawer(c)}
                    className="flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-1 text-[10px] font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                  >
                    <Wrench className="h-2.5 w-2.5" />
                    {t.takeAndRepair}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
