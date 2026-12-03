import { Router } from 'express';
import {
  confirmBooking,
  getBookingById,
  listBookings,
} from '../controllers/bookings.controller.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listBookings);
router.get('/:bookingId', getBookingById);
router.post('/:bookingId/confirm', confirmBooking);

export default router;
