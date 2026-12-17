import { Search, Shield } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { extractApiError, fetchRules } from '../api/client.js';
import SeverityBadge from '../components/SeverityBadge.jsx';
import { usePageMeta } from '../utils/usePageMeta.js';

function RulesSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="ll-skeleton flex items-center justify-between gap-4 px-4 py-4">
            <div className="h-4 w-48 rounded bg-zinc-200 dark:bg-zinc-900" />
            <div className="h-5 w-16 rounded-full bg-zinc-200 dark:bg-zinc-900" />
            <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-900" />
            <div className="h-4 w-72 rounded bg-zinc-200 dark:bg-zinc-900" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Rules() {
  usePageMeta({
    title: 'Detection Rules',
    description:
      'Explore all LeakLens credential signatures, Shannon entropy rules, and false-positive filters.',
    path: '/rules',
  });

  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [severity, setSeverity] = useState('ALL');

  useEffect(() => {
    fetchRules()
      .then((data) => {
        setRules(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(extractApiError(err));
        setLoading(false);
      });
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rules.filter((r) => {
      if (severity !== 'ALL' && r.severity !== severity) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      );
    });
  }, [rules, query, severity]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-500">
            <Shield className="h-4 w-4" />
            Detection Engine
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            What LeakLens Detects
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            {rules.length} active signatures plus Shannon entropy analysis and placeholder filtering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter rules by severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <option value="ALL">All severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rules or providers..."
              className="w-64 rounded-lg border border-zinc-300 bg-white py-2 pl-9 pr-3 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <RulesSkeleton />
      ) : error ? (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3.5">Rule</th>
                  <th className="px-4 py-3.5">Severity</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.map((rule) => (
                  <tr
                    key={rule.id}
                    className="transition hover:bg-zinc-50 dark:hover:bg-zinc-900/50"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {rule.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {rule.id}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <SeverityBadge severity={rule.severity} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-zinc-600 dark:text-zinc-300">
                      {rule.category}
                    </td>
                    <td className="px-4 py-3.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {rule.description}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No rules match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
