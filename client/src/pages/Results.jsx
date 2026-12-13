import {
  AlertTriangle,
  Clock,
  Download,
  FileCode,
  FileText,
  Filter,
  Flame,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  extractApiError,
  fetchScanResult,
  getJsonReportUrl,
  getMarkdownReportUrl,
} from '../api/client.js';
import EmptyState from '../components/EmptyState.jsx';
import FileTree from '../components/FileTree.jsx';
import FindingCard from '../components/FindingCard.jsx';
import RiskGauge from '../components/RiskGauge.jsx';
import StatCard from '../components/StatCard.jsx';
import { exportScanToPdf } from '../utils/exportPdf.js';
import { formatDuration, formatTimestamp, SEVERITY_ORDER } from '../utils/format.js';

const SEVERITIES = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export default function Results() {
  const { scanId } = useParams();
  const location = useLocation();

  const [scanResult, setScanResult] = useState(location.state?.scanResult || null);
  const [loading, setLoading] = useState(!location.state?.scanResult);
  const [loadError, setLoadError] = useState('');

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [hideTestFiles, setHideTestFiles] = useState(false);
  const [fileSearch, setFileSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState('');

  useEffect(() => {
    if (location.state?.scanResult?.scanId === scanId) {
      setScanResult(location.state.scanResult);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError('');

    fetchScanResult(scanId)
      .then((data) => {
        if (!cancelled) {
          setScanResult(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(extractApiError(err));
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [scanId, location.state]);

  const categories = useMemo(() => {
    if (!scanResult?.findings) return [];
    return Array.from(new Set(scanResult.findings.map((f) => f.category))).sort();
  }, [scanResult]);

  const filteredFindings = useMemo(() => {
    if (!scanResult?.findings) return [];
    const searchLower = fileSearch.trim().toLowerCase();

    return scanResult.findings.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (categoryFilter !== 'ALL' && f.category !== categoryFilter) return false;
      if (hideTestFiles && f.inTestFile) return false;
      if (selectedFile && f.file !== selectedFile) return false;
      if (searchLower && !f.file.toLowerCase().includes(searchLower)) return false;
      return true;
    });
  }, [scanResult, severityFilter, categoryFilter, hideTestFiles, selectedFile, fileSearch]);

  const groupedByFile = useMemo(() => {
    const groups = new Map();
    for (const f of filteredFindings) {
      if (!groups.has(f.file)) {
        groups.set(f.file, []);
      }
      groups.get(f.file).push(f);
    }

    const list = Array.from(groups.entries()).map(([file, items]) => {
      const sortedItems = [...items].sort((a, b) => {
        const sDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
        return sDiff !== 0 ? sDiff : a.line - b.line;
      });
      const worstSeverityOrder = SEVERITY_ORDER[sortedItems[0]?.severity] ?? 9;
      return { file, items: sortedItems, worstSeverityOrder };
    });

    return list.sort((a, b) => {
      if (a.worstSeverityOrder !== b.worstSeverityOrder) {
        return a.worstSeverityOrder - b.worstSeverityOrder;
      }
      return a.file.localeCompare(b.file);
    });
  }, [filteredFindings]);

  const handleExportPdf = () => {
    if (!scanResult) return;
    try {
      exportScanToPdf(scanResult);
      toast.success('PDF report downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF report.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-center px-4 py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          Loading scan report...
        </p>
      </div>
    );
  }

  if (loadError || !scanResult) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900/70">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            Report Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {loadError || 'This scan result has expired or does not exist. Reports are retained in memory for 30 minutes.'}
          </p>
          <Link
            to="/scan"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <RotateCcw className="h-4 w-4" />
            Run a new scan
          </Link>
        </div>
      </div>
    );
  }

  const { source, createdAt, riskScore, grade, stats, findings } = scanResult;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900/70">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-xs font-semibold uppercase text-cyan-600 dark:text-cyan-300">
              {source.type}
            </span>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {source.name}
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Scanned on {formatTimestamp(createdAt)} · Scan ID:{' '}
            <span className="font-mono">{scanResult.scanId.slice(0, 8)}</span>
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>

            <a
              href={getJsonReportUrl(scanResult.scanId)}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <FileCode className="h-3.5 w-3.5" />
              JSON
            </a>

            <a
              href={getMarkdownReportUrl(scanResult.scanId)}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <FileText className="h-3.5 w-3.5" />
              Markdown
            </a>

            <Link
              to="/scan"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Scan again
            </Link>
          </div>
        </div>

        <RiskGauge score={riskScore} grade={grade} />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <StatCard icon={FileCode} label="Files Scanned" value={stats.filesScanned} accent="default" />
        <StatCard icon={ShieldAlert} label="Total Findings" value={findings.length} accent="emerald" />
        <StatCard
          icon={Flame}
          label="Critical"
          value={stats.countsBySeverity?.CRITICAL || 0}
          accent="critical"
        />
        <StatCard
          icon={AlertTriangle}
          label="High"
          value={stats.countsBySeverity?.HIGH || 0}
          accent="high"
        />
        <StatCard
          icon={Clock}
          label="Duration"
          value={formatDuration(stats.durationMs)}
          accent="default"
        />
      </div>

      {findings.length === 0 ? (
        <EmptyState filesScanned={stats.filesScanned} />
      ) : (
        <>
          {/* Filter Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="mr-1 h-4 w-4 text-slate-400" />
              {SEVERITIES.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    severityFilter === sev
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="ALL">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={hideTestFiles}
                  onChange={(e) => setHideTestFiles(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-500 focus:ring-emerald-500"
                />
                Hide test files
              </label>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Search file name..."
                  className="rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Two-column FileTree + Findings */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <FileTree
                findings={findings}
                selectedFile={selectedFile}
                onSelectFile={setSelectedFile}
              />
            </div>

            <div className="space-y-6 lg:col-span-8">
              {groupedByFile.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                  No findings match your current filters.
                </div>
              ) : (
                groupedByFile.map((group) => (
                  <section key={group.file} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                      <h2 className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                        {group.file}
                      </h2>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                        {group.items.length} {group.items.length === 1 ? 'finding' : 'findings'}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {group.items.map((finding, idx) => (
                        <FindingCard
                          key={finding.id}
                          finding={finding}
                          defaultOpen={idx === 0 && groupedByFile[0].file === group.file}
                        />
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
