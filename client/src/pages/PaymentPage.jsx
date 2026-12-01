import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { confirmBooking, fetchBookingById } from '../api/bookingApi';
import { useCountdown } from '../hooks/useCountdown';

export default function PaymentPage() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { remainingMs, formatted: countdown } = useCountdown(
    booking?.expires_at,
    booking?.status === 'PENDING'
  );

  useEffect(() => {
    fetchBookingById(bookingId)
      .then((data) => setBooking(data.booking))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [bookingId]);

  async function handleConfirmPayment() {
    if (!booking) return;
    setSubmitting(true);
    setError('');
    try {
      await confirmBooking(booking.id, `mock_${booking.id}`);
      const refreshed = await fetchBookingById(booking.id);
      setBooking(refreshed.booking);
    } catch (err) {
      setError(err.message);
      if (err.status === 410) {
        const refreshed = await fetchBookingById(booking.id).catch(() => null);
        if (refreshed?.booking) setBooking(refreshed.booking);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-24 text-center text-sm text-slate-400">
        Loading booking details...
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <p className="text-rose-300 text-sm">{error || 'Booking not found'}</p>
        <Link
          to="/"
          className="inline-block px-4 py-2 rounded-lg bg-slate-800 text-sm hover:bg-slate-700"
        >
          Back to Shows
        </Link>
      </div>
    );
  }

  const isPending = booking.status === 'PENDING' && remainingMs > 0;
  const isConfirmed = booking.status === 'CONFIRMED';
  const isExpired = booking.status === 'EXPIRED' || (booking.status === 'PENDING' && remainingMs <= 0);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to={`/shows/${booking.show_id}`}
          className="text-xs font-medium text-slate-400 hover:text-emerald-400 transition"
        >
          ← Back to Seat Map
        </Link>
        {isPending && (
          <span className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-sm font-semibold">
            Hold expires in {countdown}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden shadow-xl">
        <div className="p-6 border-b border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold mb-2 ${
                isConfirmed
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : isExpired
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {isExpired && booking.status === 'PENDING' ? 'EXPIRED' : booking.status}
            </span>
            <h1 className="text-2xl font-bold text-white">
              {booking.event_title}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {booking.venue_name}, {booking.city} ·{' '}
              {new Date(booking.starts_at).toLocaleString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Booking ID</p>
            <p className="text-xs font-mono text-slate-300 mt-0.5">{booking.id}</p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Selected Seats
          </h2>
          <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-slate-950/50">
            {booking.seats?.map((s) => (
              <div
                key={s.id}
                className="px-4 py-3 flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold text-white">{s.seat_label}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {s.tier}
                  </span>
                </div>
                <span className="font-medium text-slate-200">₹{s.price}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-between text-base font-semibold">
            <span className="text-slate-300">Total Amount</span>
            <span className="text-xl text-emerald-400">
              ₹{booking.total_amount}
            </span>
          </div>
        </div>

        <div className="p-6 bg-slate-950/60 border-t border-slate-800 flex flex-wrap gap-3 justify-end">
          {isPending && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmPayment}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer"
            >
              {submitting ? 'Processing Payment...' : 'Confirm & Pay (Mock)'}
            </button>
          )}

          {isConfirmed && (
            <Link
              to="/bookings"
              className="w-full sm:w-auto text-center px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition"
            >
              View My Bookings →
            </Link>
          )}

          {isExpired && (
            <Link
              to={`/shows/${booking.show_id}`}
              className="w-full sm:w-auto text-center px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition"
            >
              Select Seats Again
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
