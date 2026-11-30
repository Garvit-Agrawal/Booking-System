import crypto from 'node:crypto';
import pool from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

const DEFAULT_CUSTOMER_EMAIL = 'rahul@tickethub.local';

function parseSeatIds(rawSeatIds) {
  if (!Array.isArray(rawSeatIds) || rawSeatIds.length === 0) {
    throw new AppError(400, 'seatIds must be a non-empty array');
  }

  const parsed = rawSeatIds.map((id) => Number(id));
  if (parsed.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new AppError(400, 'seatIds must contain positive integers');
  }

  // Sort ascending to enforce a consistent lock acquisition order and prevent deadlocks
  const uniqueSorted = [...new Set(parsed)].sort((a, b) => a - b);
  if (uniqueSorted.length !== parsed.length) {
    throw new AppError(400, 'seatIds must not contain duplicates');
  }

  return uniqueSorted;
}

async function resolveUserId(userId) {
  if (userId) {
    return userId;
  }

  // Milestone 1 fallback before JWT auth (Milestone 3) is added
  const { rows } = await pool.query(
    'SELECT id FROM users WHERE email = $1 LIMIT 1',
    [DEFAULT_CUSTOMER_EMAIL]
  );

  if (rows.length === 0) {
    throw new AppError(400, 'userId is required');
  }

  return rows[0].id;
}

export async function holdSeats(req, res, next) {
  const { showId } = req.params;
  const idempotencyKey = req.get('Idempotency-Key')?.trim();

  if (!idempotencyKey || idempotencyKey.length > 128) {
    return next(
      new AppError(400, 'Idempotency-Key header is required (max 128 chars)')
    );
  }

  let sortedSeatIds;
  try {
    sortedSeatIds = parseSeatIds(req.body?.seatIds);
  } catch (err) {
    return next(err);
  }

  let client;
  try {
    // 1. Idempotency check before opening a write transaction
    const existing = await pool.query(
      `SELECT id, user_id, show_id, status, total_amount, idempotency_key, expires_at, confirmed_at, created_at
       FROM bookings
       WHERE idempotency_key = $1`,
      [idempotencyKey]
    );

    if (existing.rows.length > 0) {
      return res.status(200).json({
        booking: existing.rows[0],
        idempotentReplay: true,
      });
    }

    const userId = await resolveUserId(req.body?.userId);

    client = await pool.connect();
    await client.query('BEGIN');

    // 2. Lock only AVAILABLE or expired HELD seats in ascending ID order, skipping already-locked rows
    const { rows: lockedSeats } = await client.query(
      `SELECT id, price
       FROM show_seats
       WHERE show_id = $1
         AND id = ANY($2::bigint[])
         AND (status = 'AVAILABLE' OR (status = 'HELD' AND hold_expires_at < NOW()))
       ORDER BY id ASC
       FOR UPDATE SKIP LOCKED`,
      [showId, sortedSeatIds]
    );

    if (lockedSeats.length < sortedSeatIds.length) {
      await client.query('ROLLBACK');
      throw new AppError(
        409,
        'One or more selected seats are already held or booked'
      );
    }

    const totalAmount = lockedSeats
      .reduce((sum, seat) => sum + Number(seat.price), 0)
      .toFixed(2);

    // 3. Create PENDING booking with DB-computed 10-minute expiry
    const { rows: bookingRows } = await client.query(
      `INSERT INTO bookings (user_id, show_id, status, total_amount, idempotency_key, expires_at, updated_at)
       VALUES ($1, $2, 'PENDING', $3, $4, NOW() + INTERVAL '10 minutes', NOW())
       RETURNING id, user_id, show_id, status, total_amount, idempotency_key, expires_at, created_at`,
      [userId, showId, totalAmount, idempotencyKey]
    );
    const booking = bookingRows[0];

    // 4. Snapshot seat prices into booking_seats in a single batch insert
    const seatIdsToInsert = lockedSeats.map((s) => s.id);
    const pricesToInsert = lockedSeats.map((s) => s.price);

    await client.query(
      `INSERT INTO booking_seats (booking_id, show_seat_id, price_at_booking)
       SELECT $1, seat_id, price
       FROM UNNEST($2::bigint[], $3::numeric[]) AS t(seat_id, price)`,
      [booking.id, seatIdsToInsert, pricesToInsert]
    );

    // 5. Mark seats HELD using the exact booking.expires_at timestamp
    await client.query(
      `UPDATE show_seats
       SET status = 'HELD',
           held_by_booking_id = $1,
           hold_expires_at = $2,
           updated_at = NOW()
       WHERE show_id = $3
         AND id = ANY($4::bigint[])`,
      [booking.id, booking.expires_at, showId, seatIdsToInsert]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      booking,
      seatIds: seatIdsToInsert,
    });
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    // Handle concurrent duplicate Idempotency-Key race (unique_violation on bookings_idempotency_key_key)
    if (err?.code === '23505' && err?.constraint === 'bookings_idempotency_key_key') {
      const replay = await pool.query(
        `SELECT id, user_id, show_id, status, total_amount, idempotency_key, expires_at, confirmed_at, created_at
         FROM bookings
         WHERE idempotency_key = $1`,
        [idempotencyKey]
      );
      if (replay.rows.length > 0) {
        return res.status(200).json({
          booking: replay.rows[0],
          idempotentReplay: true,
        });
      }
    }

    return next(err);
  } finally {
    if (client) {
      client.release();
    }
  }
}

async function findPaymentReplay(providerEventId) {
  const { rows } = await pool.query(
    `SELECT pe.id, pe.booking_id, pe.provider, pe.provider_event_id, pe.amount, pe.status, pe.created_at,
            b.user_id, b.show_id, b.status AS booking_status, b.total_amount, b.confirmed_at
     FROM payment_events pe
     JOIN bookings b ON b.id = pe.booking_id
     WHERE pe.provider_event_id = $1`,
    [providerEventId]
  );

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];
  return {
    booking: {
      id: row.booking_id,
      user_id: row.user_id,
      show_id: row.show_id,
      status: row.booking_status,
      total_amount: row.total_amount,
      confirmed_at: row.confirmed_at,
    },
    paymentEvent: {
      id: row.id,
      provider: row.provider,
      provider_event_id: row.provider_event_id,
      amount: row.amount,
      status: row.status,
      created_at: row.created_at,
    },
    idempotentReplay: true,
  };
}

export async function confirmBooking(req, res, next) {
  const { bookingId } = req.params;
  const provider = String(req.body?.provider || 'MOCK').slice(0, 40);
  const providerEventId = String(
    req.body?.providerEventId ||
      req.get('Idempotency-Key') ||
      `mock_${crypto.randomUUID()}`
  ).trim();

  if (!providerEventId || providerEventId.length > 255) {
    return next(
      new AppError(400, 'providerEventId must be between 1 and 255 characters')
    );
  }

  let client;
  try {
    // 1. Deduplicate payment webhook/confirm retries via payment_events.provider_event_id
    const existingReplay = await findPaymentReplay(providerEventId);
    if (existingReplay) {
      return res.status(200).json(existingReplay);
    }

    client = await pool.connect();
    await client.query('BEGIN');

    // 2. Lock the booking row and evaluate expiry in PostgreSQL (never JS new Date())
    const { rows: bookingRows } = await client.query(
      `SELECT id, user_id, show_id, status, total_amount, expires_at, confirmed_at,
              (expires_at IS NOT NULL AND expires_at < NOW()) AS is_expired
       FROM bookings
       WHERE id = $1
       FOR UPDATE`,
      [bookingId]
    );

    if (bookingRows.length === 0) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Booking not found');
    }

    const booking = bookingRows[0];

    if (booking.status === 'EXPIRED' || (booking.status === 'PENDING' && booking.is_expired)) {
      if (booking.status === 'PENDING') {
        await client.query(
          `UPDATE bookings
           SET status = 'EXPIRED', updated_at = NOW()
           WHERE id = $1`,
          [bookingId]
        );
        await client.query(
          `UPDATE show_seats
           SET status = 'AVAILABLE',
               held_by_booking_id = NULL,
               hold_expires_at = NULL,
               updated_at = NOW()
           WHERE held_by_booking_id = $1
             AND status = 'HELD'`,
          [bookingId]
        );
      }
      await client.query('COMMIT');
      throw new AppError(410, 'Booking hold has expired');
    }

    if (booking.status !== 'PENDING') {
      await client.query('ROLLBACK');
      throw new AppError(409, `Booking is already ${booking.status}`);
    }

    // 3. Confirm booking and transition held seats to BOOKED
    const { rows: confirmedRows } = await client.query(
      `UPDATE bookings
       SET status = 'CONFIRMED',
           confirmed_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, user_id, show_id, status, total_amount, idempotency_key, expires_at, confirmed_at, created_at, updated_at`,
      [bookingId]
    );

    const { rows: bookedSeats } = await client.query(
      `UPDATE show_seats
       SET status = 'BOOKED',
           hold_expires_at = NULL,
           updated_at = NOW()
       WHERE held_by_booking_id = $1
         AND status = 'HELD'
       RETURNING id, seat_label, status`,
      [bookingId]
    );

    if (bookedSeats.length === 0) {
      await client.query('ROLLBACK');
      throw new AppError(409, 'No held seats found for this booking');
    }

    // 4. Record payment event for audit and deduplication
    const { rows: paymentRows } = await client.query(
      `INSERT INTO payment_events (booking_id, provider, provider_event_id, amount, status, raw_payload)
       VALUES ($1, $2, $3, $4, 'SUCCEEDED', $5::jsonb)
       RETURNING id, booking_id, provider, provider_event_id, amount, status, created_at`,
      [
        bookingId,
        provider,
        providerEventId,
        booking.total_amount,
        JSON.stringify(req.body || {}),
      ]
    );

    await client.query('COMMIT');

    return res.status(200).json({
      booking: confirmedRows[0],
      seats: bookedSeats,
      paymentEvent: paymentRows[0],
    });
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    // Handle concurrent duplicate provider_event_id race
    if (err?.code === '23505' && err?.constraint === 'payment_events_provider_event_id_key') {
      const replay = await findPaymentReplay(providerEventId);
      if (replay) {
        return res.status(200).json(replay);
      }
    }

    return next(err);
  } finally {
    if (client) {
      client.release();
    }
  }
}
