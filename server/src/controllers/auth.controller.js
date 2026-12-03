import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import { AppError } from '../middlewares/errorHandler.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export async function register(req, res, next) {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!name || !email || password.length < 6) {
      throw new AppError(
        400,
        'name, valid email, and password (min 6 chars) are required'
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, updated_at)
       VALUES ($1, $2, $3, 'USER', NOW())
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    );

    const user = rows[0];
    const token = signToken(user);

    return res.status(201).json({ token, user });
  } catch (err) {
    if (err?.code === '23505' && err?.constraint === 'users_email_key') {
      return next(new AppError(409, 'Email is already registered'));
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      throw new AppError(400, 'email and password are required');
    }

    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash, role
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      throw new AppError(401, 'Invalid email or password');
    }

    const userRow = rows[0];
    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password');
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
    };
    const token = signToken(user);

    return res.status(200).json({ token, user });
  } catch (err) {
    return next(err);
  }
}

export function me(req, res) {
  res.json({ user: req.user });
}
