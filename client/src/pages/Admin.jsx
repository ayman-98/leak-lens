import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  LogIn,
  RefreshCw,
  Search,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  extractApiError,
  fetchAdminLogins,
  fetchAdminStats,
  fetchAdminUsers,
} from '../api/client.js';
import StatCard from '../components/StatCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatTimestamp } from '../utils/format.js';
import { usePageMeta } from '../utils/usePageMeta.js';

function LoginsBarChart({ data = [] }) {
  const [hovered, setHovered] = useState(null);

  if (!data.length) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
        No login activity recorded in the last 14 days.
      </div>
    );
  }

  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const width = 680;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / data.length;
  const barW = Math.min(28, slotW * 0.62);

  return (
    <div className="relative">
      {hovered && (
        <div className="pointer-events-none absolute right-2 top-0 z-10 rounded-md border border-zinc-700 bg-black px-2.5 py-1 text-xs font-medium text-emerald-400 shadow">
          <span className="font-mono">{hovered.date}</span>: {hovered.count}{' '}
          {hovered.count === 1 ? 'login' : 'logins'}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full overflow-visible"
        role="img"
        aria-label="Logins over the last 14 days"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padTop + plotH * (1 - ratio);
          const tickVal = Math.round(maxCount * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-zinc-400 text-[10px] font-mono"
              >
                {tickVal}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const barH = Math.max(item.count > 0 ? 4 : 1, (item.count / maxCount) * plotH);
          const x = padLeft + idx * slotW + (slotW - barW) / 2;
          const y = padTop + plotH - barH;
          const isHovered = hovered?.date === item.date;
          const shortLabel = item.date.slice(5);

          return (
            <g
              key={item.date}
              onMouseEnter={() => setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill="#10b981"
                opacity={isHovered ? 1 : 0.75}
                className="transition-opacity duration-150"
              />
              {(idx % 2 === 0 || idx === data.length - 1) && (
                <text
                  x={x + barW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[10px] font-mono dark:fill-zinc-400"
                >
                  {shortLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function AdminSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="ll-skeleton h-24 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
          />
        ))}
      </div>
      <div className="ll-skeleton h-64 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
    </div>
  );
}

export default function Admin() {
  usePageMeta({
    title: 'Admin Dashboard',
    description: 'LeakLens user and login analytics.',
    path: '/admin',
    noIndex: true,
  });

  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth();
  const [stats, setStats] = useState(null);
  const [logins, setLogins] = useState([]);
  const [usersData, setUsersData] = useState({
    users: [],
    pagination: { page: 1, limit: 15, total: 0, totalPages: 1 },
  });

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, loginsRes] = await Promise.all([
        fetchAdminStats(),
        fetchAdminLogins(),
      ]);
      setStats(statsRes);
      setLogins(loginsRes);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async (targetPage, targetSearch) => {
    setUsersLoading(true);
    try {
      const data = await fetchAdminUsers({
        page: targetPage,
        limit: 15,
        search: targetSearch,
      });
      setUsersData(data);
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return undefined;
    loadOverview();
    return undefined;
  }, [authLoading, isAuthenticated, isAdmin, loadOverview]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return undefined;
    const timer = setTimeout(() => {
      loadUsers(page, search);
    }, 200);
    return () => clearTimeout(timer);
  }, [authLoading, isAuthenticated, isAdmin, page, search, loadUsers]);

  if (authLoading || !isAuthenticated || !isAdmin) {
    return null;
  }

  const handleRefresh = () => {
    loadOverview();
    loadUsers(page, search);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-500">
            <Shield className="h-4 w-4" />
            Admin Console
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            User &amp; Login Analytics
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            Account metadata and hashed-IP login events only. Scanned code is never persisted.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stat Cards + Chart */}
      {loading && !stats ? (
        <AdminSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              icon={Users}
              label="Total Users"
              value={stats?.totalUsers ?? 0}
              accent="emerald"
            />
            <StatCard
              icon={LogIn}
              label="Total Logins"
              value={stats?.totalLogins ?? 0}
            />
            <StatCard
              icon={Activity}
              label="Logins Today"
              value={stats?.loginsToday ?? 0}
              accent="emerald"
            />
            <StatCard
              icon={UserPlus}
              label="New Signups (7d)"
              value={stats?.signupsLast7Days ?? 0}
            />
          </div>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Logins Over Last 14 Days
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {stats?.loginsLast7Days ?? 0} logins recorded in the past 7 days (UTC)
                </p>
              </div>
            </div>
            <LoginsBarChart data={stats?.loginsByDay || []} />
          </section>
        </>
      )}

      {/* Searchable All Users Table */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 p-4 sm:flex-row sm:items-center dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Registered Users ({usersData.pagination.total})
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Search by name or email
            </p>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search users..."
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-900 outline-none focus:border-emerald-500 sm:w-64 dark:border-zinc-800 dark:bg-black dark:text-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Logins</th>
                <th className="px-4 py-3">Last Login</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {usersLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-emerald-500" />
                  </td>
                </tr>
              ) : usersData.users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">
                    No users found.
                  </td>
                </tr>
              ) : (
                usersData.users.map((u) => (
                  <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-zinc-900 dark:text-white">{u.name}</div>
                      <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.role === 'admin'
                            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-zinc-700 dark:text-zinc-200">
                      {u.loginCount}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      {u.lastLoginAt ? formatTimestamp(u.lastLoginAt) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      {formatTimestamp(u.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {usersData.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <span>
              Page {usersData.pagination.page} of {usersData.pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= usersData.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2.5 py-1 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:hover:bg-zinc-900"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Recent Logins Table */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center justify-between border-b border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Recent Logins (Latest 50)
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Logged In At</th>
                <th className="px-4 py-3">Client / User Agent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-emerald-500" />
                  </td>
                </tr>
              ) : logins.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-zinc-500 dark:text-zinc-400">
                    No login events recorded yet.
                  </td>
                </tr>
              ) : (
                logins.map((evt) => (
                  <tr key={evt.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                    <td className="px-4 py-3 font-semibold text-zinc-900 dark:text-white">
                      {evt.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                      {evt.email}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-zinc-600 dark:text-zinc-400">
                      {formatTimestamp(evt.loggedInAt)}
                    </td>
                    <td
                      className="max-w-xs truncate px-4 py-3 font-mono text-[11px] text-zinc-500 dark:text-zinc-400"
                      title={evt.userAgent}
                    >
                      {evt.userAgent || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
