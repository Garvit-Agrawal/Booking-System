import pool from '../config/db.js';
import { emitShowSeatsUpdated } from '../config/socket.js';

const EXPIRY_INTERVAL_MS = 30_000;

export async function runExpireHolds() {
  const client = await pool.connect();
  let affectedShowIds = [];

  try {
    await client.query('BEGIN');

    const { rows: expiredBookings } = await client.query(
      `UPDATE bookings
       SET status = 'EXPIRED',
           updated_at = NOW()
       WHERE status = 'PENDING'
         AND expires_at < NOW()
       RETURNING id, show_id`
    );

    if (expiredBookings.length > 0) {
      const bookingIds = expiredBookings.map((b) => b.id);
      await client.query(
        `UPDATE show_seats
         SET status = 'AVAILABLE',
             held_by_booking_id = NULL,
             hold_expires_at = NULL,
             updated_at = NOW()
         WHERE held_by_booking_id = ANY($1::uuid[])
           AND status = 'HELD'`,
        [bookingIds]
      );

      affectedShowIds = [...new Set(expiredBookings.map((b) => b.show_id))];
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Expiry cron error:', err);
  } finally {
    client.release();
  }

  for (const showId of affectedShowIds) {
    emitShowSeatsUpdated(showId);
  }

  return affectedShowIds.length;
}

export function startExpireHoldsJob() {
  let isRunning = false;

  const timer = setInterval(async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await runExpireHolds();
    } finally {
      isRunning = false;
    }
  }, EXPIRY_INTERVAL_MS);

  return () => clearInterval(timer);
}
