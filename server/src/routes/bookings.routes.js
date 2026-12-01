import { Router } from 'express';
import {
  confirmBooking,
  getBookingById,
  listBookings,
} from '../controllers/bookings.controller.js';

const router = Router();

router.get('/', listBookings);
router.get('/:bookingId', getBookingById);
router.post('/:bookingId/confirm', confirmBooking);

export default router;
