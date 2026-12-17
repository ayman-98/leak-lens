import { query } from '../db/index.js';

export async function getAdminStats(_req, res, next) {
  try {
    const [summaryRes, perDayRes] = await Promise.all([
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS total_users,
          (SELECT COUNT(*)::int FROM login_events) AS total_logins,
          (SELECT COUNT(*)::int FROM login_events WHERE logged_in_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')) AS logins_today,
          (SELECT COUNT(*)::int FROM login_events WHERE logged_in_at >= NOW() - INTERVAL '7 days') AS logins_last_7_days,
          (SELECT COUNT(*)::int FROM users WHERE created_at >= NOW() - INTERVAL '7 days') AS signups_last_7_days
      `),
      query(`
        WITH days AS (
          SELECT generate_series(
            (NOW() AT TIME ZONE 'UTC')::date - INTERVAL '13 days',
            (NOW() AT TIME ZONE 'UTC')::date,
            INTERVAL '1 day'
          )::date AS day
        )
        SELECT
          TO_CHAR(d.day, 'YYYY-MM-DD') AS date,
          COALESCE(COUNT(le.id), 0)::int AS count
        FROM days d
        LEFT JOIN login_events le
          ON (le.logged_in_at AT TIME ZONE 'UTC')::date = d.day
        GROUP BY d.day
        ORDER BY d.day ASC
      `),
    ]);

    const summary = summaryRes.rows[0] || {};
    return res.status(200).json({
      success: true,
      data: {
        totalUsers: summary.total_users || 0,
        totalLogins: summary.total_logins || 0,
        loginsToday: summary.logins_today || 0,
        loginsLast7Days: summary.logins_last_7_days || 0,
        signupsLast7Days: summary.signups_last_7_days || 0,
        loginsByDay: perDayRes.rows || [],
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listAdminUsers(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;
    const search = String(req.query.search || '').trim();

    const whereClause = search ? 'WHERE name ILIKE $1 OR email ILIKE $1' : '';
    const countParams = search ? [`%${search}%`] : [];
    const listParams = search ? [`%${search}%`, limit, offset] : [limit, offset];
    const limitParamIdx = search ? '$2' : '$1';
    const offsetParamIdx = search ? '$3' : '$2';

    const [countRes, usersRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM users ${whereClause}`, countParams),
      query(
        `SELECT id, name, email, role, created_at, last_login_at, login_count
         FROM users
         ${whereClause}
         ORDER BY created_at DESC
         LIMIT ${limitParamIdx} OFFSET ${offsetParamIdx}`,
        listParams
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return res.status(200).json({
      success: true,
      data: {
        users: usersRes.rows.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          createdAt: u.created_at,
          lastLoginAt: u.last_login_at,
          loginCount: u.login_count,
        })),
        pagination: { page, limit, total, totalPages },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function listRecentLogins(_req, res, next) {
  try {
    const result = await query(`
      SELECT
        le.id,
        le.user_id,
        u.name,
        u.email,
        le.logged_in_at,
        le.user_agent
      FROM login_events le
      INNER JOIN users u ON u.id = le.user_id
      ORDER BY le.logged_in_at DESC
      LIMIT 50
    `);

    return res.status(200).json({
      success: true,
      data: {
        logins: result.rows.map((row) => ({
          id: row.id,
          userId: row.user_id,
          name: row.name,
          email: row.email,
          loggedInAt: row.logged_in_at,
          userAgent: row.user_agent,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}
