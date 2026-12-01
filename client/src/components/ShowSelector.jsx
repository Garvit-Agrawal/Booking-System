function formatShowTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ShowSelector({ shows, selectedShowId, onSelectShow, disabled }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Upcoming Shows
        </h2>
        <span className="text-xs text-slate-500">
          Click a show to load its seat map
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {shows.map((s) => {
          const isActive = s.id === selectedShowId;
          return (
            <button
              key={s.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectShow(s.id)}
              className={`group text-left rounded-2xl border overflow-hidden transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                isActive
                  ? 'border-emerald-500 bg-slate-900 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-950/40'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-600 hover:-translate-y-0.5'
              }`}
            >
              <div className="relative h-36 w-full bg-slate-800 overflow-hidden">
                {s.poster_url ? (
                  <img
                    src={s.poster_url}
                    alt={s.event_title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-xs text-slate-500">
                    No Preview
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                <span className="absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-slate-950/80 text-slate-200 border border-slate-700/70 backdrop-blur-sm">
                  {s.category}
                </span>
                {isActive && (
                  <span className="absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-emerald-500 text-slate-950">
                    Selected
                  </span>
                )}
              </div>

              <div className="p-4 space-y-1.5">
                <p className="font-semibold text-base text-slate-100 line-clamp-1">
                  {s.event_title}
                </p>
                <p className="text-xs text-slate-400">
                  {s.venue_name} · {s.city}
                </p>
                <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-800/80">
                  <span className="text-slate-300 font-medium">
                    {formatShowTime(s.starts_at)}
                  </span>
                  <span className="text-emerald-400 font-semibold">
                    From ₹{s.base_price}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
