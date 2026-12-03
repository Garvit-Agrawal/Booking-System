import express from 'express';
import cors from 'cors';
import pool from './config/db.js';
import showsRouter from './routes/shows.routes.js';
import bookingsRouter from './routes/bookings.routes.js';
import authRouter from './routes/auth.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT NOW() AS db_time');
    res.status(200).json({
      status: 'ok',
      dbTime: rows[0].db_time,
    });
  } catch (err) {
    console.error('Health check failed:', err);
    res.status(503).json({
      status: 'error',
      message: 'Database connection failed',
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/shows', showsRouter);
app.use('/api/bookings', bookingsRouter);

app.use(errorHandler);

export default app;
