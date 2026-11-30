import { Router } from 'express';
import { confirmBooking } from '../controllers/bookings.controller.js';

const router = Router();

router.post('/:bookingId/confirm', confirmBooking);

export default router;
