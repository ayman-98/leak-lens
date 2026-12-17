import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  users: [],
  loginEvents: [],
}));

vi.mock('../src/db/index.js', () => {
  const handleQuery = async (sql, params = []) => {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    // SELECT id FROM users WHERE LOWER(email) = LOWER($1)
    if (normalized.startsWith('SELECT id FROM users WHERE LOWER(email)')) {
      const email = String(params[0] || '').toLowerCase();
      const rows = state.users
        .filter((u) => u.email.toLowerCase() === email)
        .map((u) => ({ id: u.id }));
      return { rowCount: rows.length, rows };
    }

    // INSERT INTO users (name, email, password_hash, role)
    if (normalized.startsWith('INSERT INTO users')) {
      const [name, email, passwordHash] = params;
      const role = normalized.includes("'admin'") ? 'admin' : 'user';
      const user = {
        id: crypto.randomUUID(),
        name,
        email: email.toLowerCase(),
        password_hash: passwordHash,
        role,
        created_at: new Date().toISOString(),
        last_login_at: null,
        login_count: 0,
      };
      state.users.push(user);
      return { rowCount: 1, rows: [{ ...user }] };
    }

    // SELECT ... FROM users WHERE LOWER(email) = LOWER($1)
    if (normalized.includes('FROM users WHERE LOWER(email) = LOWER($1)')) {
      const email = String(params[0] || '').toLowerCase();
      const rows = state.users.filter((u) => u.email.toLowerCase() === email).map((u) => ({ ...u }));
      return { rowCount: rows.length, rows };
    }

    // UPDATE users SET last_login_at = NOW(), login_count = login_count + 1 WHERE id = $1
    if (normalized.startsWith('UPDATE users SET last_login_at')) {
      const user = state.users.find((u) => u.id === params[0]);
      if (!user) return { rowCount: 0, rows: [] };
      user.last_login_at = new Date().toISOString();
      user.login_count += 1;
      return { rowCount: 1, rows: [{ ...user }] };
    }

    // UPDATE users SET email = $1, role = 'admin', password_hash = $2 WHERE id = $3
    if (normalized.startsWith("UPDATE users SET email = $1, role = 'admin'")) {
      const [email, passwordHash, id] = params;
      const user = state.users.find((u) => u.id === id);
      if (!user) return { rowCount: 0, rows: [] };
      user.email = email.toLowerCase();
      user.role = 'admin';
      user.password_hash = passwordHash;
      return { rowCount: 1, rows: [{ ...user }] };
    }

    // INSERT INTO login_events (user_id, ip_hash, user_agent)
    if (normalized.startsWith('INSERT INTO login_events')) {
      const [userId, ipHash, userAgent] = params;
      const evt = {
        id: crypto.randomUUID(),
        user_id: userId,
        logged_in_at: new Date().toISOString(),
        ip_hash: ipHash,
        user_agent: userAgent,
      };
      state.loginEvents.push(evt);
      return { rowCount: 1, rows: [evt] };
    }

    // SELECT ... FROM users WHERE id = $1
    if (normalized.includes('FROM users WHERE id = $1')) {
      const rows = state.users.filter((u) => u.id === params[0]).map((u) => ({ ...u }));
      return { rowCount: rows.length, rows };
    }

    // Admin stats summary
    if (normalized.includes('AS total_users')) {
      const now = Date.now();
      const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
      const todayPrefix = new Date().toISOString().slice(0, 10);
      return {
        rowCount: 1,
        rows: [
          {
            total_users: state.users.length,
            total_logins: state.loginEvents.length,
            logins_today: state.loginEvents.filter((e) =>
              e.logged_in_at.startsWith(todayPrefix)
            ).length,
            logins_last_7_days: state.loginEvents.filter(
              (e) => new Date(e.logged_in_at).getTime() >= sevenDaysAgo
            ).length,
            signups_last_7_days: state.users.filter(
              (u) => new Date(u.created_at).getTime() >= sevenDaysAgo
            ).length,
          },
        ],
      };
    }

    // Admin 14-day series
    if (normalized.includes('WITH days AS')) {
      const rows = [];
      for (let i = 13; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        const count = state.loginEvents.filter((e) => e.logged_in_at.startsWith(d)).length;
        rows.push({ date: d, count });
      }
      return { rowCount: rows.length, rows };
    }

    // Admin users count
    if (normalized.startsWith('SELECT COUNT(*)::int AS total FROM users')) {
      const search = params[0] ? String(params[0]).replace(/%/g, '').toLowerCase() : '';
      const filtered = search
        ? state.users.filter(
            (u) => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
          )
        : state.users;
      return { rowCount: 1, rows: [{ total: filtered.length }] };
    }

    // Admin users list
    if (normalized.includes('SELECT id, name, email, role, created_at')) {
      const hasSearch = normalized.includes('ILIKE');
      const search = hasSearch ? String(params[0]).replace(/%/g, '').toLowerCase() : '';
      const limit = hasSearch ? params[1] : params[0];
      const offset = hasSearch ? params[2] : params[1];
      const filtered = (
        search
          ? state.users.filter(
              (u) => u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search)
            )
          : [...state.users]
      ).slice(offset, offset + limit);
      return { rowCount: filtered.length, rows: filtered };
    }

    // Admin recent logins
    if (normalized.includes('FROM login_events le')) {
      const joined = [...state.loginEvents]
        .reverse()
        .slice(0, 50)
        .map((le) => {
          const u = state.users.find((usr) => usr.id === le.user_id) || {};
          return {
            id: le.id,
            user_id: le.user_id,
            name: u.name || 'Unknown',
            email: u.email || '',
            logged_in_at: le.logged_in_at,
            user_agent: le.user_agent,
          };
        });
      return { rowCount: joined.length, rows: joined };
    }

    return { rowCount: 0, rows: [] };
  };

  return {
    query: handleQuery,
    withTransaction: async (cb) => cb({ query: handleQuery }),
    closePool: async () => {},
    hashIp: (rawIp = '') =>
      crypto.createHash('sha256').update(`test-salt:${rawIp}`).digest('hex'),
  };
});

import { seedAdminUser } from '../src/db/seedAdmin.js';
import { app } from '../src/index.js';

const TEST_PASS = 'StrongPass' + '1234!';
const WRONG_PASS = 'WrongPass' + '9999!';
const ADMIN_PASS = 'AdminPass' + '5678!';

describe('Authentication & Admin API', () => {
  const originalAdminEmail = process.env.ADMIN_EMAIL;
  const originalAdminPassword = process.env.ADMIN_PASSWORD;

  beforeAll(() => {
    process.env.JWT_SECRET = 'vitest-' + 'jwt-secret-' + 'for-leaklens-tests';
  });

  afterAll(() => {
    if (originalAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = originalAdminEmail;
    if (originalAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = originalAdminPassword;
  });

  beforeEach(() => {
    state.users = [];
    state.loginEvents = [];
  });

  it('signs up a new user with bcrypt cost-12 hash and returns a JWT', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Alice Dev', email: 'Alice@Example.com', password: TEST_PASS });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('user');
    expect(res.body.data.user.password_hash).toBeUndefined();

    // Stored hash uses bcrypt cost 12 and matches password
    expect(state.users).toHaveLength(1);
    expect(state.users[0].password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await bcrypt.compare(TEST_PASS, state.users[0].password_hash)).toBe(true);
  });

  it('validates signup input and prevents duplicate emails', async () => {
    const shortPass = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Bob', email: 'bob@example.com', password: 'short' });
    expect(shortPass.status).toBe(400);

    const badEmail = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Bob', email: 'not-an-email', password: TEST_PASS });
    expect(badEmail.status).toBe(400);

    await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Bob', email: 'bob@example.com', password: TEST_PASS });

    const duplicate = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Bob Two', email: 'bob@example.com', password: TEST_PASS });
    expect(duplicate.status).toBe(409);
  });

  it('logs in user, updates login_count & last_login_at, and records hashed-IP login event', async () => {
    await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Charlie', email: 'charlie@example.com', password: TEST_PASS });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .set('User-Agent', 'Vitest-Browser/1.0')
      .send({ email: 'charlie@example.com', password: TEST_PASS });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.token).toBeTruthy();
    expect(loginRes.body.data.user.loginCount).toBe(1);
    expect(loginRes.body.data.user.lastLoginAt).toBeTruthy();

    expect(state.loginEvents).toHaveLength(1);
    expect(state.loginEvents[0].ip_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(state.loginEvents[0].ip_hash).not.toContain('127.0.0.1');
    expect(state.loginEvents[0].user_agent).toBe('Vitest-Browser/1.0');
  });

  it('returns generic 401 message for wrong password or unknown email', async () => {
    await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Dana', email: 'dana@example.com', password: TEST_PASS });

    const wrongPwdRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dana@example.com', password: WRONG_PASS });
    expect(wrongPwdRes.status).toBe(401);
    expect(wrongPwdRes.body.message).toBe('Invalid email or password.');

    const unknownEmailRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: TEST_PASS });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.body.message).toBe('Invalid email or password.');
  });

  it('protects /api/auth/me and returns user profile for valid Bearer token', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const invalidToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidToken.status).toBe(401);

    const signupRes = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Eve', email: 'eve@example.com', password: TEST_PASS });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${signupRes.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('eve@example.com');
    expect(meRes.body.data.user.password_hash).toBeUndefined();

    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
  });

  it('enforces admin-only access (401 unauthenticated, 403 normal user, 200 admin)', async () => {
    // Normal user signup
    const userSignup = await request(app)
      .post('/api/auth/signup')
      .send({ name: 'Regular User', email: 'user@example.com', password: TEST_PASS });
    const userToken = userSignup.body.data.token;

    // Seed an admin user directly in mocked store & log in
    const adminHash = await bcrypt.hash(ADMIN_PASS, 12);
    state.users.push({
      id: crypto.randomUUID(),
      name: 'Site Admin',
      email: 'admin@example.com',
      password_hash: adminHash,
      role: 'admin',
      created_at: new Date().toISOString(),
      last_login_at: null,
      login_count: 0,
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: ADMIN_PASS });
    const adminToken = adminLogin.body.data.token;

    for (const endpoint of ['/api/admin/stats', '/api/admin/users', '/api/admin/logins']) {
      const noAuth = await request(app).get(endpoint);
      expect(noAuth.status).toBe(401);

      const invalidAuth = await request(app)
        .get(endpoint)
        .set('Authorization', 'Bearer tampered.jwt.token');
      expect(invalidAuth.status).toBe(401);

      const normalUser = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${userToken}`);
      expect(normalUser.status).toBe(403);

      const adminOk = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminOk.status).toBe(200);
      expect(adminOk.body.success).toBe(true);
    }

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.body.data.totalUsers).toBe(2);
    expect(statsRes.body.data.totalLogins).toBe(1);
    expect(statsRes.body.data.loginsByDay).toHaveLength(14);

    const usersRes = await request(app)
      .get('/api/admin/users?search=regular')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.body.data.users).toHaveLength(1);
    expect(usersRes.body.data.users[0].email).toBe('user@example.com');
    expect(usersRes.body.data.users[0].password_hash).toBeUndefined();

    const loginsRes = await request(app)
      .get('/api/admin/logins')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(loginsRes.body.data.logins).toHaveLength(1);
    expect(loginsRes.body.data.logins[0].email).toBe('admin@example.com');
  });

  it('syncs ADMIN_EMAIL & ADMIN_PASSWORD on startup (creating or fixing existing row) and allows admin login + /api/admin/stats', async () => {
    const syncEmail = '  AdminSync@Example.com  ';
    const syncPass = '  ' + ADMIN_PASS + '  ';
    process.env.ADMIN_EMAIL = syncEmail;
    process.env.ADMIN_PASSWORD = syncPass;

    // Pre-existing row with wrong password hash and wrong role ('user')
    const staleHash = await bcrypt.hash(WRONG_PASS, 12);
    state.users.push({
      id: crypto.randomUUID(),
      name: 'Existing User',
      email: 'adminsync@example.com',
      password_hash: staleHash,
      role: 'user',
      created_at: new Date().toISOString(),
      last_login_at: null,
      login_count: 0,
    });

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    await seedAdminUser();
    expect(logSpy).toHaveBeenCalledWith('Admin account synced');
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain(ADMIN_PASS);
    logSpy.mockRestore();

    // Verify existing row was promoted to admin and password hash updated
    expect(state.users[0].role).toBe('admin');
    expect(await bcrypt.compare(ADMIN_PASS, state.users[0].password_hash)).toBe(true);

    // Login using mixed-case/padded email and trimmed password
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: '  ADMINSYNC@example.com ', password: ADMIN_PASS });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.role).toBe('admin');

    const statsRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.success).toBe(true);
    expect(statsRes.body.data.totalUsers).toBe(1);
    expect(statsRes.body.data.totalLogins).toBe(1);
  });

  it('returns 401 for unauthenticated guests on scan, history, and admin routes while keeping health & rules public', async () => {
    const scanRes = await request(app)
      .post('/api/scan/text')
      .send({ content: `const k = "${'AKIA' + 'FAKE111122223333'}";`, filename: 'guest.js' });
    expect(scanRes.status).toBe(401);

    const histRes = await request(app).get('/api/history');
    expect(histRes.status).toBe(401);

    const adminRes = await request(app).get('/api/admin/stats');
    expect(adminRes.status).toBe(401);

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);

    const rulesRes = await request(app).get('/api/rules');
    expect(rulesRes.status).toBe(200);
  });
});
