import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { hashIp, query, withTransaction } from '../db/index.js';
import { getJwtSecret } from '../middleware/auth.js';

const BCRYPT_COST = 12;
const TOKEN_EXPIRY = '7d';

const signupSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be 80 characters or fewer.'),
  email: z
    .string({ required_error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(254, 'Email is too long.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128),
});

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    loginCount: row.login_count,
  };
}

function signAuthToken(user) {
  const secret = getJwtSecret();
  return jwt.sign({ sub: user.id, role: user.role }, secret, {
    expiresIn: TOKEN_EXPIRY,
  });
}

export async function signup(req, res, next) {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid signup input.';
      return res.status(400).json({ success: false, message: firstIssue });
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [
      normalizedEmail,
    ]);
    if (existing.rowCount > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    const inserted = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, name, email, role, created_at, last_login_at, login_count`,
      [name, normalizedEmail, passwordHash]
    );

    const user = sanitizeUser(inserted.rows[0]);
    const token = signAuthToken(user);

    return res.status(201).json({
      success: true,
      data: { token, user },
    });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const { email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const result = await query(
      `SELECT id, name, email, password_hash, role, created_at, last_login_at, login_count
       FROM users
       WHERE LOWER(email) = LOWER($1)`,
      [normalizedEmail]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const userRow = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const rawIp = req.ip || req.socket?.remoteAddress || '';
    const ipHash = hashIp(rawIp);
    const userAgent = String(req.get('user-agent') || '').slice(0, 512);

    const updatedUserRow = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE users
         SET last_login_at = NOW(), login_count = login_count + 1
         WHERE id = $1
         RETURNING id, name, email, role, created_at, last_login_at, login_count`,
        [userRow.id]
      );

      await client.query(
        `INSERT INTO login_events (user_id, ip_hash, user_agent)
         VALUES ($1, $2, $3)`,
        [userRow.id, ipHash, userAgent]
      );

      return updated.rows[0];
    });

    const user = sanitizeUser(updatedUserRow);
    const token = signAuthToken(user);

    return res.status(200).json({
      success: true,
      data: { token, user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const result = await query(
      `SELECT id, name, email, role, created_at, last_login_at, login_count
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { user: sanitizeUser(result.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  return res.status(200).json({
    success: true,
    data: { message: 'Logged out successfully.' },
  });
}
