import { useMemo } from 'react';

const TIER_STYLES = {
  VIP: 'border-purple-500/60 bg-purple-950/50 hover:bg-purple-900/70 text-purple-100',
  GOLD: 'border-amber-500/60 bg-amber-950/40 hover:bg-amber-900/60 text-amber-100',
  SILVER: 'border-slate-600 bg-slate-800/70 hover:bg-slate-700 text-slate-100',
};

export default function SeatGrid({
  seats,
  selectedIds,
  onToggleSeat,
  isLocked,
  loading,
}) {
  const rows = useMemo(() => {
    const grouped = new Map();
    for (const seat of seats) {
      if (!grouped.has(seat.row_label)) {
        grouped.set(seat.row_label, []);
      }
      grouped.get(seat.row_label).push(seat);
    }
    return Array.from(grouped.entries());
  }, [seats]);

  return (
    <section className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-4 text-center text-xs uppercase tracking-widest text-slate-400 border-b border-slate-800 pb-2">
        Stage This Way
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-400">
          Loading seats...
        </div>
      ) : (
        <div className="space-y-2 overflow-x-auto">
          {rows.map(([rowLabel, rowSeats]) => (
            <div key={rowLabel} className="flex items-center gap-2">
              <span className="w-6 text-xs font-semibold text-slate-400">
                {rowLabel}
              </span>
              <div className="grid grid-cols-10 gap-1.5 flex-1">
                {rowSeats.map((seat) => {
                  const isSelected = selectedIds.includes(seat.id);
                  let style = TIER_STYLES[seat.tier] || TIER_STYLES.SILVER;
                  if (seat.status === 'BOOKED') {
                    style =
                      'border-slate-700 bg-slate-800/40 text-slate-600 cursor-not-allowed';
                  } else if (seat.status === 'HELD') {
                    style =
                      'border-amber-500/40 bg-amber-500/20 text-amber-300 cursor-not-allowed';
                  } else if (isSelected) {
                    style =
                      'border-emerald-400 bg-emerald-500 text-slate-950 font-semibold';
                  }

                  return (
                    <button
                      key={seat.id}
                      type="button"
                      disabled={seat.status !== 'AVAILABLE' || isLocked}
                      onClick={() => onToggleSeat(seat)}
                      title={`${seat.seat_label} · ${seat.tier} · ₹${seat.price} · ${seat.status}`}
                      className={`h-9 rounded border text-xs transition ${style}`}
                    >
                      {seat.seat_label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-400 border-t border-slate-800 pt-3">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-purple-900 border border-purple-500" />
          VIP (₹1500)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-900 border border-amber-500" />
          GOLD (₹900)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-800 border border-slate-600" />
          SILVER (₹500)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-emerald-500" />
          Selected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-amber-500/30 border border-amber-500/50" />
          Held
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-slate-800/40 border border-slate-700" />
          Booked
        </span>
      </div>
    </section>
  );
}
