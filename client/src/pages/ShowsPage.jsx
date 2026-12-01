import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchShows } from '../api/bookingApi';

function formatShowTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ShowsPage() {
  const navigate = useNavigate();
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchShows()
      .then((data) => setShows(data.shows || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 text-center text-sm text-slate-400">
        Loading upcoming shows...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 p-7 sm:p-9">
        <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
          Live Events · Instant Seat Lock
        </span>
        <h1 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-white">
          Book Live Experiences
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Select a show below to view the live seat map, lock your preferred seats
          for 10 minutes, and complete checkout.
        </p>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {shows.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => navigate(`/shows/${s.id}`)}
            className="group text-left rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden hover:border-emerald-500/60 hover:-translate-y-1 transition-all duration-200 cursor-pointer shadow-lg shadow-black/20"
          >
            <div className="relative h-44 w-full bg-slate-800 overflow-hidden">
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
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />
              <span className="absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-slate-950/80 text-slate-200 border border-slate-700/70 backdrop-blur-sm">
                {s.category}
              </span>
            </div>

            <div className="p-5 space-y-2">
              <h2 className="font-semibold text-lg text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
                {s.event_title}
              </h2>
              <p className="text-xs text-slate-400">
                {s.venue_name} · {s.city}
              </p>
              <div className="pt-3 flex items-center justify-between text-xs border-t border-slate-800">
                <span className="text-slate-300 font-medium">
                  {formatShowTime(s.starts_at)}
                </span>
                <span className="text-emerald-400 font-semibold">
                  From ₹{s.base_price} →
                </span>
              </div>
            </div>
          </button>
        ))}
      </section>
    </div>
  );
}
