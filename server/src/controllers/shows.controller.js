import pool from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

export async function listShows(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT
         s.id,
         s.starts_at,
         s.ends_at,
         s.base_price,
         s.status,
         e.id AS event_id,
         e.title AS event_title,
         e.category,
         e.poster_url,
         v.id AS venue_id,
         v.name AS venue_name,
         v.city
       FROM shows s
       JOIN events e ON e.id = s.event_id
       JOIN venues v ON v.id = s.venue_id
       ORDER BY s.starts_at ASC`
    );

    res.json({ shows: rows });
  } catch (err) {
    next(err);
  }
}

export async function getShowSeats(req, res, next) {
  try {
    const { showId } = req.params;

    const showResult = await pool.query(
      `SELECT
         s.id,
         s.starts_at,
         s.ends_at,
         s.base_price,
         s.status,
         e.title AS event_title,
         e.poster_url,
         v.name AS venue_name,
         v.city
       FROM shows s
       JOIN events e ON e.id = s.event_id
       JOIN venues v ON v.id = s.venue_id
       WHERE s.id = $1`,
      [showId]
    );

    if (showResult.rows.length === 0) {
      throw new AppError(404, 'Show not found');
    }

    // Read-time expiry: fetch raw state + DB expiry flag, then normalize in JS
    const seatsResult = await pool.query(
      `SELECT
         id,
         row_label,
         seat_number,
         seat_label,
         tier,
         price,
         status,
         hold_expires_at,
         (status = 'HELD' AND hold_expires_at < NOW()) AS is_expired
       FROM show_seats
       WHERE show_id = $1
       ORDER BY row_label ASC, seat_number ASC`,
      [showId]
    );

    const seats = seatsResult.rows.map(({ is_expired, ...seat }) => ({
      ...seat,
      status: is_expired ? 'AVAILABLE' : seat.status,
      hold_expires_at: is_expired ? null : seat.hold_expires_at,
    }));

    res.json({
      show: showResult.rows[0],
      seats,
    });
  } catch (err) {
    next(err);
  }
}
