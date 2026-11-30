import { Router } from 'express';
import { listShows, getShowSeats } from '../controllers/shows.controller.js';
import { holdSeats } from '../controllers/bookings.controller.js';

const router = Router();

router.get('/', listShows);
router.get('/:showId/seats', getShowSeats);
router.post('/:showId/hold', holdSeats);

export default router;
