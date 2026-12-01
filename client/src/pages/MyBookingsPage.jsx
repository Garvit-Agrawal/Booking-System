import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchBookings } from '../api/bookingApi';

const STATUS_STYLES = {
  CONFIRMED: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  PENDING: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  EXPIRED: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  CANCELLED: 'bg-slate-700/40 text-slate-300 border-slate-600',
  REFUNDED: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
};

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchBookings()
      .then((data) => setBookings(data.bookings || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-24 text-center text-sm text-slate-400">
        Loading your bookings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">My Bookings</h1>
          <p className="text-sm text-slate-400">
            All your held, confirmed, and past ticket bookings
          </p>
        </div>
        <Link
          to="/"
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
        >
          Browse Shows
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 py-16 text-center space-y-2">
          <p className="text-sm font-medium text-slate-300">No bookings yet</p>
          <p className="text-xs text-slate-500">
            Pick a show and book your first seat!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                      STATUS_STYLES[b.status] || STATUS_STYLES.CANCELLED
                    }`}
                  >
                    {b.status}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    {b.id.slice(0, 8)}...
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white">
                  {b.event_title}
                </h2>
                <p className="text-xs text-slate-400">
                  {b.venue_name}, {b.city} ·{' '}
                  {new Date(b.starts_at).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {b.seats?.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-xs font-medium"
                    >
                      {s.seat_label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <span className="text-lg font-bold text-emerald-400">
                  ₹{b.total_amount}
                </span>
                {b.status === 'PENDING' && (
                  <Link
                    to={`/bookings/${b.id}/pay`}
                    className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold transition"
                  >
                    Complete Payment →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
