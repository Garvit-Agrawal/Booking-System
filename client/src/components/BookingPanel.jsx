export default function BookingPanel({
  booking,
  selectedSeats,
  selectedTotal,
  confirmedSeats,
  countdown,
  remainingMs,
  submitting,
  onHoldSeats,
  onConfirmPayment,
  onReset,
}) {
  return (
    <aside className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between space-y-5">
      {!booking && (
        <>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Booking Summary</h2>
            {selectedSeats.length === 0 ? (
              <p className="text-sm text-slate-400">
                Select one or more available seats from the grid.
              </p>
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-400">Seats</span>
                  <span className="font-medium">
                    {selectedSeats.map((s) => s.seat_label).join(', ')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total</span>
                  <span className="font-semibold text-emerald-400">
                    ₹{selectedTotal.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedSeats.length === 0 || submitting}
            onClick={onHoldSeats}
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-sm transition cursor-pointer"
          >
            {submitting ? 'Holding...' : 'Hold Seats (10 min)'}
          </button>
        </>
      )}

      {booking?.status === 'PENDING' && (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Complete Payment</h2>
              <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 font-mono text-sm font-semibold">
                {countdown}
              </span>
            </div>
            <p className="text-xs text-slate-400 break-all">
              Booking ID: {booking.id}
            </p>
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Amount Due</span>
              <span className="font-semibold text-emerald-400">
                ₹{booking.total_amount}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || remainingMs <= 0}
            onClick={onConfirmPayment}
            className="w-full py-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-white font-semibold text-sm transition cursor-pointer"
          >
            {submitting ? 'Confirming...' : 'Confirm Payment (Mock)'}
          </button>
        </>
      )}

      {booking?.status === 'CONFIRMED' && (
        <>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-emerald-400">
              Booking Confirmed
            </h2>
            <p className="text-xs text-slate-400 break-all">
              Booking ID: {booking.id}
            </p>
            {confirmedSeats.length > 0 && (
              <p className="text-sm">
                Seats:{' '}
                <span className="font-semibold">
                  {confirmedSeats.map((s) => s.seat_label).join(', ')}
                </span>
              </p>
            )}
            <p className="text-sm">
              Paid:{' '}
              <span className="font-semibold text-emerald-400">
                ₹{booking.total_amount}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="w-full py-2.5 rounded-lg border border-slate-700 hover:bg-slate-800 text-sm font-medium transition cursor-pointer"
          >
            Book More Seats
          </button>
        </>
      )}
    </aside>
  );
}
