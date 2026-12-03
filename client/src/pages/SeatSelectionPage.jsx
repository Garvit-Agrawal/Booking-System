import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { fetchShowSeats, holdSeats } from '../api/bookingApi';
import SeatGrid from '../components/SeatGrid';
import { useAuth } from '../context/AuthContext';

export default function SeatSelectionPage() {
  const { showId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [show, setShow] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Idempotency-Key lives in useRef: regenerated only when selection changes
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  async function loadSeats() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchShowSeats(showId);
      setShow(data.show);
      setSeats(data.seats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSeats();

    const socket = io();
    socket.emit('join:show', showId);
    socket.on('seats:updated', () => {
      loadSeats();
    });

    return () => {
      socket.emit('leave:show', showId);
      socket.disconnect();
    };
  }, [showId]);

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedIds.includes(s.id)),
    [seats, selectedIds]
  );

  const selectedTotal = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + Number(s.price), 0),
    [selectedSeats]
  );

  function handleToggleSeat(seat) {
    if (seat.status !== 'AVAILABLE') return;
    setError('');
    idempotencyKeyRef.current = crypto.randomUUID();
    setSelectedIds((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : [...prev, seat.id]
    );
  }

  async function handleHoldAndProceed() {
    if (selectedIds.length === 0) return;
    if (!user) {
      navigate('/login', { state: { from: `/shows/${showId}` } });
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      const data = await holdSeats(
        showId,
        selectedIds,
        idempotencyKeyRef.current
      );
      idempotencyKeyRef.current = crypto.randomUUID();
      navigate(`/bookings/${data.booking.id}/pay`);
    } catch (err) {
      if (err.status === 409) {
        setSelectedIds([]);
        idempotencyKeyRef.current = crypto.randomUUID();
        await loadSeats();
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/"
            className="inline-flex items-center text-xs font-medium text-slate-400 hover:text-emerald-400 transition"
          >
            ← Back to Shows
          </Link>
          <h1 className="text-2xl font-bold text-white">
            {show?.event_title || 'Select Seats'}
          </h1>
          {show && (
            <p className="text-sm text-slate-400">
              {show.venue_name}, {show.city} ·{' '}
              {new Date(show.starts_at).toLocaleString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={loadSeats}
          className="px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-700 hover:bg-slate-800 transition cursor-pointer"
        >
          Refresh Seats
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <SeatGrid
          seats={seats}
          selectedIds={selectedIds}
          onToggleSeat={handleToggleSeat}
          isLocked={submitting}
          loading={loading}
        />

        <aside className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-5 lg:sticky lg:top-24">
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">Your Selection</h2>
            {selectedSeats.length === 0 ? (
              <p className="text-sm text-slate-400">
                Tap available seats on the map to select them.
              </p>
            ) : (
              <div className="space-y-2.5 text-sm">
                <div className="flex flex-wrap gap-1.5">
                  {selectedSeats.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium"
                    >
                      {s.seat_label} ({s.tier})
                    </span>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-800 flex justify-between">
                  <span className="text-slate-400">
                    {selectedSeats.length} Seat{selectedSeats.length > 1 ? 's' : ''}
                  </span>
                  <span className="font-semibold text-emerald-400 text-base">
                    ₹{selectedTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedSeats.length === 0 || submitting}
            onClick={handleHoldAndProceed}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            {submitting ? 'Locking Seats...' : 'Proceed to Payment →'}
          </button>
        </aside>
      </div>
    </div>
  );
}
