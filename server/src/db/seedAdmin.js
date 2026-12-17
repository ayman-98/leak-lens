import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { query } from './index.js';

const BCRYPT_COST = 12;

/**
 * Syncs the admin account from ADMIN_EMAIL and ADMIN_PASSWORD on server startup.
 * - Creates the user with role 'admin' if missing.
 * - If the user already exists, ensures role = 'admin' and updates password_hash
 *   whenever the current hash does not match ADMIN_PASSWORD.
 * Never logs passwords or hashes.
 */
export async function seedAdminUser() {
  const rawEmail = process.env.ADMIN_EMAIL ?? config.adminEmail;
  const rawPassword = process.env.ADMIN_PASSWORD ?? config.adminPassword;
  const email = String(rawEmail || '').trim().toLowerCase();
  const password = String(rawPassword || '').trim();

  if (!email || !password) return;
  if (!process.env.VITEST && !config.databaseUrl) return;

  try {
    const existing = await query(
      'SELECT id, email, role, password_hash FROM users WHERE LOWER(email) = LOWER($1)',
      [email]
    );

    if (existing.rowCount === 0) {
      const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
      await query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'admin')
         ON CONFLICT (email) DO NOTHING`,
        ['Admin', email, passwordHash]
      );
      console.log('Admin account synced');
      return;
    }

    const row = existing.rows[0];
    const passwordMatches = row.password_hash
      ? await bcrypt.compare(password, row.password_hash)
      : false;

    if (!passwordMatches || row.role !== 'admin' || row.email !== email) {
      const nextHash = passwordMatches ? row.password_hash : await bcrypt.hash(password, BCRYPT_COST);
      await query(
        `UPDATE users
         SET email = $1, role = 'admin', password_hash = $2
         WHERE id = $3`,
        [email, nextHash, row.id]
      );
    }

    console.log('Admin account synced');
  } catch (err) {
    // Do not crash server if tables have not been migrated yet
    console.warn('[LeakLens] Admin sync skipped:', err.message);
  }
}
