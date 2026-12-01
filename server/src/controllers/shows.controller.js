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

    // Read-time expiry: treat expired HELD seats as AVAILABLE without mutating rows on a GET
    const seatsResult = await pool.query(
      `SELECT
         id,
         row_label,
         seat_number,
         seat_label,
         tier,
         price,
         CASE
           WHEN status = 'HELD' AND hold_expires_at < NOW() THEN 'AVAILABLE'::seat_status
           ELSE status
         END AS status,
         CASE
           WHEN status = 'HELD' AND hold_expires_at < NOW() THEN NULL
           ELSE hold_expires_at
         END AS hold_expires_at
       FROM show_seats
       WHERE show_id = $1
       ORDER BY row_label ASC, seat_number ASC`,
      [showId]
    );

    res.json({
      show: showResult.rows[0],
      seats: seatsResult.rows,
    });
  } catch (err) {
    next(err);
  }
}
