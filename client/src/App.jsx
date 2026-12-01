import { useEffect, useMemo, useRef, useState } from 'react';
import {
  confirmBooking,
  fetchShows,
  fetchShowSeats,
  holdSeats,
} from './api/bookingApi';
import BookingPanel from './components/BookingPanel';
import SeatGrid from './components/SeatGrid';
import ShowSelector from './components/ShowSelector';
import { useCountdown } from './hooks/useCountdown';

export default function App() {
  const [shows, setShows] = useState([]);
  const [selectedShowId, setSelectedShowId] = useState(null);
  const [show, setShow] = useState(null);
  const [seats, setSeats] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [booking, setBooking] = useState(null);
  const [confirmedSeats, setConfirmedSeats] = useState([]);
  const [loadingShows, setLoadingShows] = useState(true);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Idempotency-Key lives in useRef: regenerated only when selection changes or booking completes
  const idempotencyKeyRef = useRef(crypto.randomUUID());

  const { remainingMs, formatted: countdown } = useCountdown(
    booking?.expires_at,
    booking?.status === 'PENDING'
  );

  async function loadSeats(showId) {
    setLoadingSeats(true);
    setError('');
    try {
      const data = await fetchShowSeats(showId);
      setShow(data.show);
      setSeats(data.seats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSeats(false);
    }
  }

  useEffect(() => {
    async function init() {
      try {
        const data = await fetchShows();
        setShows(data.shows || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingShows(false);
      }
    }
    init();
  }, []);

  function handleSelectShow(showId) {
    if (showId === selectedShowId || booking?.status === 'PENDING') return;
    setSelectedShowId(showId);
    setSelectedIds([]);
    setBooking(null);
    setConfirmedSeats([]);
    setNotice('');
    setError('');
    idempotencyKeyRef.current = crypto.randomUUID();
    loadSeats(showId);
  }

  const selectedSeats = useMemo(
    () => seats.filter((s) => selectedIds.includes(s.id)),
    [seats, selectedIds]
  );

  const selectedTotal = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + Number(s.price), 0),
    [selectedSeats]
  );

  function handleToggleSeat(seat) {
    if (seat.status !== 'AVAILABLE' || booking?.status === 'PENDING') return;
    setError('');
    setNotice('');
    setConfirmedSeats([]);
    idempotencyKeyRef.current = crypto.randomUUID();

    setSelectedIds((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : [...prev, seat.id]
    );
  }

  async function handleHoldSeats() {
    if (!selectedShowId || selectedIds.length === 0) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const data = await holdSeats(
        selectedShowId,
        selectedIds,
        idempotencyKeyRef.current
      );
      setBooking(data.booking);
      setNotice('Seats held for 10 minutes. Complete payment before the timer expires.');
      await loadSeats(selectedShowId);
    } catch (err) {
      if (err.status === 409) {
        setSelectedIds([]);
        idempotencyKeyRef.current = crypto.randomUUID();
        await loadSeats(selectedShowId);
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmPayment() {
    if (!booking) return;
    setSubmitting(true);
    setError('');
    setNotice('');

    try {
      const data = await confirmBooking(booking.id, `mock_${booking.id}`);
      setBooking(data.booking);
      setConfirmedSeats(data.seats || []);
      setSelectedIds([]);
      idempotencyKeyRef.current = crypto.randomUUID();
      setNotice('Booking confirmed! Seats are now permanently booked.');
      await loadSeats(selectedShowId);
    } catch (err) {
      if (err.status === 410) {
        setBooking(null);
        setSelectedIds([]);
        idempotencyKeyRef.current = crypto.randomUUID();
        await loadSeats(selectedShowId);
      }
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetBooking() {
    setBooking(null);
    setConfirmedSeats([]);
    setSelectedIds([]);
    setError('');
    setNotice('');
    idempotencyKeyRef.current = crypto.randomUUID();
  }

  if (loadingShows) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-300">
        Loading shows...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950 font-bold text-sm">
                TH
              </span>
              <h1 className="text-2xl font-bold tracking-tight">TicketHub</h1>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              {show
                ? `${show.event_title} · ${show.venue_name}, ${show.city}`
                : 'Live Event & Concurrent Seat Booking'}
            </p>
          </div>
          {selectedShowId && (
            <button
              type="button"
              onClick={() => loadSeats(selectedShowId)}
              className="px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-700 hover:bg-slate-800 transition cursor-pointer"
            >
              Refresh Seats
            </button>
          )}
        </header>

        <ShowSelector
          shows={shows}
          selectedShowId={selectedShowId}
          onSelectShow={handleSelectShow}
          disabled={booking?.status === 'PENDING'}
        />

        {error && (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-200">
            {notice}
          </div>
        )}

        {!selectedShowId ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 py-14 text-center space-y-1">
            <p className="text-sm font-medium text-slate-300">
              No show selected yet
            </p>
            <p className="text-xs text-slate-500">
              Choose any show card above to load its live 10×10 seat map.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <SeatGrid
              seats={seats}
              selectedIds={selectedIds}
              onToggleSeat={handleToggleSeat}
              isLocked={booking?.status === 'PENDING'}
              loading={loadingSeats}
            />

            <BookingPanel
              booking={booking}
              selectedSeats={selectedSeats}
              selectedTotal={selectedTotal}
              confirmedSeats={confirmedSeats}
              countdown={countdown}
              remainingMs={remainingMs}
              submitting={submitting}
              onHoldSeats={handleHoldSeats}
              onConfirmPayment={handleConfirmPayment}
              onReset={handleResetBooking}
            />
          </div>
        )}
      </div>
    </div>
  );
}
