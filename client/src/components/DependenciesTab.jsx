import {
  AlertTriangle,
  ExternalLink,
  FileSpreadsheet,
  Package,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SEVERITY_STYLES } from '../utils/format.js';

export default function DependenciesTab({ dependencyScan }) {
  const [query, setQuery] = useState('');
  const [sevFilter, setSevFilter] = useState('ALL');

  const findings = dependencyScan?.findings || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return findings.filter((item) => {
      if (sevFilter !== 'ALL' && item.severity !== sevFilter) return false;
      if (
        q &&
        !item.packageName.toLowerCase().includes(q) &&
        !item.advisoryId.toLowerCase().includes(q) &&
        !item.manifestFile.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [findings, query, sevFilter]);

  if (!dependencyScan?.enabled) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <Package className="mx-auto h-9 w-9 text-zinc-400" />
        <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-white">
          Dependency Scanning Not Enabled
        </h2>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          Enable &ldquo;Scan dependencies for known CVEs (OSV.dev)&rdquo; on the Scan page to check{' '}
          <span className="font-mono">package.json</span>,{' '}
          <span className="font-mono">package-lock.json</span>,{' '}
          <span className="font-mono">requirements.txt</span>, and{' '}
          <span className="font-mono">pom.xml</span>.
        </p>
      </div>
    );
  }

  if (dependencyScan.status === 'error') {
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-500/35 bg-red-500/10 p-5 text-sm text-red-700 dark:text-red-300"
      >
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Dependency Vulnerability Lookup Failed</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed">
          {dependencyScan.error ||
            'OSV.dev could not be reached. Your secret scan results remain available under the Secrets tab.'}
        </p>
      </div>
    );
  }

  if (dependencyScan.status === 'no-manifests') {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-950">
        <FileSpreadsheet className="mx-auto h-9 w-9 text-zinc-400" />
        <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-white">
          No Supported Dependency Manifests Found
        </h2>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          LeakLens looked for <span className="font-mono">package.json</span>,{' '}
          <span className="font-mono">package-lock.json</span>,{' '}
          <span className="font-mono">requirements.txt</span>, and{' '}
          <span className="font-mono">pom.xml</span> with pinned versions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-600 dark:text-zinc-400">
          <span>
            Packages checked:{' '}
            <strong className="text-zinc-900 dark:text-zinc-100">
              {dependencyScan.packagesChecked || 0}
            </strong>
          </span>
          <span>
            Manifests:{' '}
            <strong className="font-mono text-zinc-900 dark:text-zinc-100">
              {(dependencyScan.manifestsFound || []).join(', ') || 'None'}
            </strong>
          </span>
          <span>
            Vulnerabilities:{' '}
            <strong
              className={
                findings.length > 0 ? 'text-red-500' : 'text-emerald-500'
              }
            >
              {findings.length}
            </strong>
          </span>
        </div>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Powered by OSV.dev (metadata only)
        </span>
      </div>

      {dependencyScan.truncated && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            Package limit reached: checked {dependencyScan.packagesChecked} packages (skipped{' '}
            {dependencyScan.packagesSkipped}). Increase{' '}
            <code className="font-mono">OSV_MAX_PACKAGES</code> on the server if needed.
          </span>
        </div>
      )}

      {findings.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/25 bg-white p-8 text-center dark:bg-zinc-950">
          <ShieldCheck className="mx-auto h-9 w-9 text-emerald-500" />
          <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-white">
            No Known Vulnerable Dependencies Found
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            All {dependencyScan.packagesChecked} checked packages returned zero advisories from
            OSV.dev.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSevFilter(sev)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    sevFilter === sev
                      ? 'bg-emerald-500 font-semibold text-black'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter package or advisory ID..."
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Severity</th>
                    <th className="px-4 py-3 font-semibold">Package</th>
                    <th className="px-4 py-3 font-semibold">Installed</th>
                    <th className="px-4 py-3 font-semibold">Advisory ID</th>
                    <th className="px-4 py-3 font-semibold">Fixed / Safe Version</th>
                    <th className="px-4 py-3 font-semibold">Manifest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
                  {filtered.map((dep) => (
                    <tr
                      key={dep.id}
                      className="transition hover:bg-zinc-50 dark:hover:bg-zinc-900/40"
                    >
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${
                            SEVERITY_STYLES[dep.severity]?.badge || ''
                          }`}
                        >
                          {dep.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {dep.packageName}
                        </div>
                        <span className="mt-0.5 inline-block rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
                          {dep.ecosystem}
                        </span>
                        {dep.summary && (
                          <p className="mt-1 max-w-md text-[11px] text-zinc-500 dark:text-zinc-400">
                            {dep.summary}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top font-mono text-zinc-700 dark:text-zinc-300">
                        {dep.installedVersion}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <a
                          href={dep.advisoryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          {dep.advisoryId}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                      <td className="px-4 py-3 align-top">
                        {dep.fixedVersion ? (
                          <span className="inline-block rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                            Upgrade to {dep.fixedVersion}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            No fix listed (see advisory)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {dep.manifestFile}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                No dependency vulnerabilities match your filter.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
