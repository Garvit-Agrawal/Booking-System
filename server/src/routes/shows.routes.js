import { Router } from 'express';
import { listShows, getShowSeats } from '../controllers/shows.controller.js';
import { holdSeats } from '../controllers/bookings.controller.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.get('/', listShows);
router.get('/:showId/seats', getShowSeats);
router.post('/:showId/hold', requireAuth, holdSeats);

export default router;
