import crypto from 'node:crypto';
import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

let pool = null;

function shouldUseSsl(connectionString) {
  if (!connectionString) return false;
  if (connectionString.includes('sslmode=disable')) return false;
  return !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');
}

export function createPool(connectionString = config.databaseUrl) {
  if (!connectionString) {
    const err = new Error('DATABASE_URL is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  return new Pool({
    connectionString,
    ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
}

export function getPool() {
  if (!pool) {
    pool = createPool(config.databaseUrl);
    pool.on('error', (err) => {
      if (!process.env.VITEST) {
        console.error('[LeakLens DB] Unexpected pool error:', err.message);
      }
    });
  }
  return pool;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (pool) {
    const active = pool;
    pool = null;
    await active.end();
  }
}

/**
 * Computes a salted SHA-256 hash of a client IP address so raw IPs are never stored.
 */
export function hashIp(rawIp = '') {
  const normalizedIp = String(rawIp || 'unknown').trim();
  const salt = config.ipHashSalt || config.jwtSecret || 'leaklens-default-ip-salt';
  return crypto.createHash('sha256').update(`${salt}:${normalizedIp}`).digest('hex');
}
