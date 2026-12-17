import {
  AlertTriangle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileCode,
  FileSpreadsheet,
  FileText,
  FileWarning,
  Filter,
  Flame,
  FolderOpen,
  GitCommitHorizontal,
  GitCompare,
  KeyRound,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  createDismissal,
  deleteDismissal,
  downloadCsvReport,
  downloadJsonReport,
  downloadMarkdownReport,
  extractApiError,
  fetchDismissals,
  fetchScanResult,
  scanGithubRepo,
} from '../api/client.js';
import EmptyState from '../components/EmptyState.jsx';
import FileTree from '../components/FileTree.jsx';
import FindingCard from '../components/FindingCard.jsx';
import RiskGauge from '../components/RiskGauge.jsx';
import SecurityRecommendations from '../components/SecurityRecommendations.jsx';
import StatCard from '../components/StatCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  calculateRiskScore,
  formatDuration,
  formatTimestamp,
  SEVERITY_ORDER,
  SEVERITY_STYLES,
} from '../utils/format.js';
import { usePageMeta } from '../utils/usePageMeta.js';

const DependenciesTab = lazy(() => import('../components/DependenciesTab.jsx'));
const FindingDrawer = lazy(() => import('../components/FindingDrawer.jsx'));
const SeverityChart = lazy(() => import('../components/SeverityChart.jsx'));

const FINDINGS_PAGE_SIZE = 25;

const SEVERITIES = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const STATUS_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'current', label: 'Current files' },
  { id: 'history-only', label: 'History only' },
];

function ResultsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="ll-skeleton h-32 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="ll-skeleton h-24 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
          />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="ll-skeleton h-52 rounded-xl border border-zinc-200 bg-white lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-950" />
        <div className="ll-skeleton h-52 rounded-xl border border-zinc-200 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-950" />
      </div>
    </div>
  );
}

export default function Results() {
  const { scanId } = useParams();
  usePageMeta({
    title: 'Scan Results',
    description: 'Interactive LeakLens secret, history, and dependency vulnerability report.',
    path: `/results/${scanId || ''}`,
    noIndex: true,
  });
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const currentUserId = user?.id || null;

  const hasOwnedState =
    location.state?.scanResult?.scanId === scanId &&
    (location.state?.ownerUserId ?? null) === currentUserId;

  const [scanResult, setScanResult] = useState(hasOwnedState ? location.state.scanResult : null);
  const [loading, setLoading] = useState(!hasOwnedState);
  const [loadError, setLoadError] = useState('');
  const [downloadingFormat, setDownloadingFormat] = useState('');
  const [rescanning, setRescanning] = useState(false);

  const [dismissals, setDismissals] = useState(() =>
    hasOwnedState ? location.state.scanResult?.dismissals || [] : []
  );
  const [dismissPending, setDismissPending] = useState(false);
  const [mainTab, setMainTab] = useState('secrets'); // 'secrets' | 'dependencies'
  const [viewTab, setViewTab] = useState('active'); // 'active' | 'dismissed'
  const [showDismissed, setShowDismissed] = useState(false);
  const [comparisonTab, setComparisonTab] = useState('new'); // 'new' | 'resolved' | 'unchanged'

  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ruleFilter, setRuleFilter] = useState('ALL');
  const [hideTestFiles, setHideTestFiles] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState('');
  const [sortBy, setSortBy] = useState('severity-desc');
  const [findingsPage, setFindingsPage] = useState(1);
  const [activeFinding, setActiveFinding] = useState(null);

  useEffect(() => {
    const stateMatches =
      location.state?.scanResult?.scanId === scanId &&
      (location.state?.ownerUserId ?? null) === currentUserId;

    if (stateMatches) {
      setScanResult(location.state.scanResult);
      setDismissals(location.state.scanResult?.dismissals || []);
      setLoadError('');
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setScanResult(null);
    setDismissals([]);
    setActiveFinding(null);
    setLoading(true);
    setLoadError('');

    fetchScanResult(scanId)
      .then((data) => {
        if (!cancelled) {
          setScanResult(data);
          setDismissals(data?.dismissals || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const status = err?.response?.status;
          if (status === 404 || status === 403) {
            setLoadError("This scan isn't available.");
          } else {
            setLoadError(extractApiError(err));
          }
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [scanId, location.state, currentUserId]);

  const projectName = scanResult?.projectName || scanResult?.source?.name || '';

  useEffect(() => {
    if (!currentUserId || !projectName) return undefined;
    let cancelled = false;
    fetchDismissals(projectName)
      .then((rows) => {
        if (!cancelled) setDismissals(rows || []);
      })
      .catch(() => {
        // Ignore if dismissals endpoint fails silently (e.g., offline DB)
      });
    return () => {
      cancelled = true;
    };
  }, [currentUserId, projectName]);

  const dismissalByFp = useMemo(() => {
    const map = new Map();
    for (const d of dismissals) {
      if (d?.fingerprint) map.set(d.fingerprint, d);
    }
    return map;
  }, [dismissals]);

  const newFingerprintSet = useMemo(
    () => new Set(scanResult?.comparison?.newFingerprints || []),
    [scanResult]
  );

  const { activeFindings, dismissedFindings, scoredFindings, scoredCounts, scoredRisk } = useMemo(() => {
    const all = scanResult?.findings || [];
    const active = [];
    const dismissed = [];

    for (const f of all) {
      if (f.fingerprint && dismissalByFp.has(f.fingerprint)) {
        dismissed.push(f);
      } else {
        active.push(f);
      }
    }

    const base = showDismissed ? all : active;
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const f of base) {
      counts[f.severity] = (counts[f.severity] || 0) + 1;
    }
    const depCounts = scanResult?.dependencyScan?.countsBySeverity || {};
    const risk = calculateRiskScore({
      CRITICAL: counts.CRITICAL + (depCounts.CRITICAL || 0),
      HIGH: counts.HIGH + (depCounts.HIGH || 0),
      MEDIUM: counts.MEDIUM + (depCounts.MEDIUM || 0),
      LOW: counts.LOW + (depCounts.LOW || 0),
    });

    return {
      activeFindings: active,
      dismissedFindings: dismissed,
      scoredFindings: base,
      scoredCounts: counts,
      scoredRisk: risk,
    };
  }, [scanResult, dismissalByFp, showDismissed]);

  const tabBaseFindings = useMemo(() => {
    if (viewTab === 'dismissed') return dismissedFindings;
    return showDismissed ? scanResult?.findings || [] : activeFindings;
  }, [viewTab, dismissedFindings, activeFindings, showDismissed, scanResult]);

  const uniqueRules = useMemo(() => {
    if (!scanResult?.findings) return [];
    const map = new Map();
    for (const f of scanResult.findings) {
      if (!map.has(f.ruleId)) map.set(f.ruleId, f.ruleName);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [scanResult]);

  const uniqueFiles = useMemo(() => {
    if (!scanResult?.findings) return [];
    return Array.from(new Set(scanResult.findings.map((f) => f.file))).sort();
  }, [scanResult]);

  const filteredFindings = useMemo(() => {
    if (!scanResult?.findings) return [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = tabBaseFindings.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      const itemStatus = f.status || 'current';
      if (statusFilter !== 'ALL' && itemStatus !== statusFilter) return false;
      if (ruleFilter !== 'ALL' && f.ruleId !== ruleFilter) return false;
      if (hideTestFiles && f.inTestFile) return false;
      if (selectedFile && f.file !== selectedFile) return false;
      if (
        q &&
        !f.file.toLowerCase().includes(q) &&
        !f.ruleName.toLowerCase().includes(q) &&
        !f.maskedSecret.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'severity-asc') {
        const sDiff = (SEVERITY_ORDER[b.severity] ?? 9) - (SEVERITY_ORDER[a.severity] ?? 9);
        return sDiff !== 0 ? sDiff : a.file.localeCompare(b.file) || a.line - b.line;
      }
      if (sortBy === 'file-asc') {
        return a.file.localeCompare(b.file) || a.line - b.line;
      }
      if (sortBy === 'line-asc') {
        return a.line - b.line || a.file.localeCompare(b.file);
      }
      // Default: severity-desc (Critical -> Low)
      const sDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
      return sDiff !== 0 ? sDiff : a.file.localeCompare(b.file) || a.line - b.line;
    });
  }, [
    scanResult,
    tabBaseFindings,
    severityFilter,
    statusFilter,
    ruleFilter,
    hideTestFiles,
    selectedFile,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    setFindingsPage(1);
  }, [
    scanId,
    viewTab,
    showDismissed,
    severityFilter,
    statusFilter,
    ruleFilter,
    hideTestFiles,
    selectedFile,
    searchQuery,
    sortBy,
  ]);

  const totalFindingsPages = Math.max(1, Math.ceil(filteredFindings.length / FINDINGS_PAGE_SIZE));
  const pagedFindings = useMemo(() => {
    const start = (findingsPage - 1) * FINDINGS_PAGE_SIZE;
    return filteredFindings.slice(start, start + FINDINGS_PAGE_SIZE);
  }, [filteredFindings, findingsPage]);

  const activeIndex = useMemo(() => {
    if (!activeFinding) return -1;
    return filteredFindings.findIndex((f) => f.id === activeFinding.id);
  }, [activeFinding, filteredFindings]);

  const handleExportPdf = async () => {
    if (!scanResult) return;
    setDownloadingFormat('pdf');
    try {
      const { exportScanToPdf } = await import('../utils/exportPdf.js');
      exportScanToPdf(scanResult);
      toast.success('PDF report downloaded!');
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF report.');
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleDownloadJson = async () => {
    if (!scanResult) return;
    setDownloadingFormat('json');
    try {
      await downloadJsonReport(scanResult.scanId);
      toast.success('JSON report downloaded!');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleDownloadMarkdown = async () => {
    if (!scanResult) return;
    setDownloadingFormat('md');
    try {
      await downloadMarkdownReport(scanResult.scanId);
      toast.success('Markdown report downloaded!');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleDownloadCsv = async () => {
    if (!scanResult) return;
    setDownloadingFormat('csv');
    try {
      await downloadCsvReport(scanResult.scanId);
      toast.success('CSV report downloaded!');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDownloadingFormat('');
    }
  };

  const handleRescan = async () => {
    if (!scanResult) return;
    const { source: src } = scanResult;
    if (src.type === 'github') {
      setRescanning(true);
      const toastId = toast.loading(`Rescanning ${projectName}...`);
      try {
        const nextScan = await scanGithubRepo(
          scanResult.projectName || scanResult.repoUrl || src.name,
          Boolean(scanResult.scanHistory),
          Boolean(scanResult.dependencyScan?.enabled)
        );
        toast.success('Rescan complete!', { id: toastId });
        navigate(`/results/${nextScan.scanId}`, {
          state: { scanResult: nextScan, ownerUserId: currentUserId },
        });
      } catch (err) {
        toast.error(extractApiError(err), { id: toastId });
      } finally {
        setRescanning(false);
      }
      return;
    }

    if (src.type === 'zip') {
      navigate('/scan', {
        state: {
          prefillTab: 'zip',
          rescanProjectName: scanResult.projectName || src.name,
        },
      });
      return;
    }

    navigate('/scan', { state: { prefillTab: 'text' } });
  };

  const handleDismissFinding = async (finding, status, reason) => {
    if (!currentUserId || !projectName || !finding?.fingerprint) return;
    setDismissPending(true);
    try {
      const saved = await createDismissal({
        projectName,
        fingerprint: finding.fingerprint,
        status,
        reason,
      });
      setDismissals((prev) => [
        saved,
        ...prev.filter((d) => d.fingerprint !== saved.fingerprint),
      ]);
      toast.success(
        status === 'false_positive' ? 'Marked as false positive.' : 'Marked as accepted risk.'
      );
      if (!showDismissed && viewTab === 'active') {
        setActiveFinding(null);
      }
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDismissPending(false);
    }
  };

  const handleRestoreDismissal = useCallback(async (dismissal) => {
    if (!dismissal?.id) return;
    setDismissPending(true);
    try {
      await deleteDismissal(dismissal.id);
      setDismissals((prev) => prev.filter((d) => d.id !== dismissal.id));
      toast.success('Finding restored.');
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setDismissPending(false);
    }
  }, []);

  if (loading) {
    return <ResultsSkeleton />;
  }

  if (loadError || !scanResult) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-4 text-xl font-bold text-zinc-900 dark:text-white">
            This scan isn&apos;t available
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            This scan doesn&apos;t exist, belongs to another account, or has expired from memory.
          </p>
          <Link
            to="/scan"
            className="ll-btn-primary mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400"
          >
            <RotateCcw className="h-4 w-4" />
            Back to Scan
          </Link>
        </div>
      </div>
    );
  }

  const { source, createdAt, stats, findings } = scanResult;
  const displayedRiskScore = currentUserId ? scoredRisk.riskScore : scanResult.riskScore;
  const displayedGrade = currentUserId ? scoredRisk.grade : scanResult.grade;
  const displayedCounts = currentUserId ? scoredCounts : stats.countsBySeverity;
  const displayedFindingsCount = currentUserId ? scoredFindings.length : findings.length;
  const currentExposedCount = scoredFindings.filter(
    (f) => (f.status || 'current') === 'current'
  ).length;
  const historyOnlyCount = scoredFindings.filter((f) => f.status === 'history-only').length;
  const affectedFilesCount = uniqueFiles.length;
  const comparison = scanResult.comparison;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-5 lg:flex-row lg:items-center dark:border-zinc-800 dark:bg-zinc-950">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              {source.type}
            </span>
            <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-white">
              {source.name}
            </h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Scanned {formatTimestamp(createdAt)} · Scan ID{' '}
            <span className="font-mono">{scanResult.scanId.slice(0, 8)}</span> ·{' '}
            <span>{formatDuration(stats.durationMs)}</span>
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={downloadingFormat === 'json'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
            >
              <FileCode className="h-3.5 w-3.5" />
              {downloadingFormat === 'json' ? 'Downloading...' : 'JSON'}
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              disabled={downloadingFormat === 'md'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
            >
              <FileText className="h-3.5 w-3.5" />
              {downloadingFormat === 'md' ? 'Downloading...' : 'Markdown'}
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={downloadingFormat === 'csv'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-zinc-300 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {downloadingFormat === 'csv' ? 'Downloading...' : 'CSV'}
            </button>

            <button
              type="button"
              onClick={handleRescan}
              disabled={rescanning}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/10 disabled:opacity-60 dark:bg-zinc-900 dark:text-emerald-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${rescanning ? 'animate-spin' : ''}`} />
              {source.type === 'zip' ? 'Rescan (Re-upload ZIP)' : rescanning ? 'Rescanning...' : 'Rescan'}
            </button>

            <Link
              to="/scan"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-800 dark:hover:bg-zinc-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New scan
            </Link>
          </div>
        </div>

        <RiskGauge score={displayedRiskScore} grade={displayedGrade} />
      </div>

      {/* Primary KPI Cards */}
      <div
        className={`grid grid-cols-2 gap-4 ${
          scanResult.scanHistory ? 'sm:grid-cols-3 lg:grid-cols-6' : 'sm:grid-cols-5'
        }`}
      >
        <StatCard
          icon={FileCode}
          label="Files Scanned"
          value={stats.filesScanned}
          subtitle={stats.filesSkipped ? `${stats.filesSkipped} skipped` : undefined}
        />
        {scanResult.scanHistory && (
          <StatCard
            icon={GitCommitHorizontal}
            label="Commits Scanned"
            value={scanResult.commitsScanned ?? 0}
            subtitle={scanResult.historyTruncated ? 'Truncated' : 'All reachable'}
          />
        )}
        <StatCard
          icon={ShieldAlert}
          label={dismissedFindings.length > 0 && !showDismissed ? 'Active Issues' : 'Total Issues'}
          value={displayedFindingsCount}
          subtitle={
            dismissedFindings.length > 0 && !showDismissed
              ? `${dismissedFindings.length} dismissed`
              : undefined
          }
          accent="emerald"
        />
        <StatCard
          icon={KeyRound}
          label="Exposed Secrets"
          value={currentExposedCount}
          subtitle={historyOnlyCount > 0 ? `+${historyOnlyCount} in history` : 'Active in code'}
          accent={currentExposedCount > 0 ? 'critical' : 'emerald'}
        />
        <StatCard
          icon={FolderOpen}
          label="Affected Files"
          value={affectedFilesCount}
        />
        <StatCard
          icon={Clock}
          label="Duration"
          value={formatDuration(stats.durationMs)}
        />
      </div>

      {/* Severity Counts Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { sev: 'CRITICAL', accent: 'critical', icon: Flame },
          { sev: 'HIGH', accent: 'high', icon: AlertTriangle },
          { sev: 'MEDIUM', accent: 'medium', icon: FileWarning },
          { sev: 'LOW', accent: 'low', icon: ShieldAlert },
        ].map((item) => (
          <StatCard
            key={item.sev}
            icon={item.icon}
            label={item.sev}
            value={displayedCounts?.[item.sev] || 0}
            accent={item.accent}
          />
        ))}
      </div>

      {/* Rescan Comparison Panel */}
      {comparison?.hasPreviousScan && (
        <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
                <GitCompare className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Comparison with Previous Scan
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Compared against scan from{' '}
                  {comparison.previousCreatedAt
                    ? formatTimestamp(comparison.previousCreatedAt)
                    : 'previous run'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {comparison.riskScoreDelta < 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
                  <TrendingDown className="h-3.5 w-3.5" />
                  Risk improved by {Math.abs(comparison.riskScoreDelta)} pts (
                  {comparison.previousRiskScore} → {comparison.currentRiskScore})
                </span>
              ) : comparison.riskScoreDelta > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-500">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Risk increased by +{comparison.riskScoreDelta} pts (
                  {comparison.previousRiskScore} → {comparison.currentRiskScore})
                </span>
              ) : (
                <span className="rounded-full border border-zinc-300 bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                  Risk score unchanged ({comparison.currentRiskScore})
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            {[
              { id: 'new', label: `New (${comparison.counts?.new || 0})` },
              { id: 'resolved', label: `Resolved (${comparison.counts?.resolved || 0})` },
              { id: 'unchanged', label: `Unchanged (${comparison.counts?.unchanged || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setComparisonTab(tab.id)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  comparisonTab === tab.id
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(() => {
            const list =
              comparisonTab === 'new'
                ? comparison.newFindings || []
                : comparisonTab === 'resolved'
                  ? comparison.resolvedFindings || []
                  : comparison.unchangedFindings || [];

            if (list.length === 0) {
              return (
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                  No {comparisonTab} findings since your previous scan.
                </p>
              );
            }

            return (
              <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {list.map((item) => (
                  <div
                    key={`${comparisonTab}-${item.fingerprint}-${item.file}-${item.line}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          SEVERITY_STYLES[item.severity]?.badge || ''
                        }`}
                      >
                        {item.severity}
                      </span>
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.ruleName || item.ruleId}
                      </span>
                      <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.file}:{item.line}
                      </span>
                    </div>
                    {item.maskedSecret && (
                      <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                        {item.maskedSecret}
                      </code>
                    )}
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {(scanResult.historyTruncated || scanResult.historyWarning) && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            {scanResult.historyWarning ||
              'Git history scan was truncated after reaching configured limits; partial results are shown.'}
          </span>
        </div>
      )}

      {/* Main Results Section Switcher: Secrets vs Dependencies */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setMainTab('secrets')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            mainTab === 'secrets'
              ? 'bg-emerald-500 text-black'
              : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Secrets ({findings.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('dependencies')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            mainTab === 'dependencies'
              ? 'bg-emerald-500 text-black'
              : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>
            Dependencies (
            {scanResult.dependencyScan?.enabled
              ? scanResult.dependencyScan?.status === 'error'
                ? 'Error'
                : scanResult.dependencyScan?.findings?.length || 0
              : 'Off'}
            )
          </span>
        </button>
      </div>

      {mainTab === 'dependencies' ? (
        <Suspense
          fallback={
            <div className="ll-skeleton h-52 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
          }
        >
          <DependenciesTab dependencyScan={scanResult.dependencyScan} />
        </Suspense>
      ) : findings.length === 0 ? (
        <EmptyState filesScanned={stats.filesScanned} />
      ) : (
        <>
          {/* Interactive Chart + Prioritized Recommendations */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Suspense
                fallback={
                  <div className="ll-skeleton h-52 rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />
                }
              >
                <SeverityChart
                  counts={displayedCounts}
                  total={displayedFindingsCount}
                  activeSeverity={severityFilter}
                  onSelectSeverity={setSeverityFilter}
                />
              </Suspense>
            </div>
            <div className="lg:col-span-7">
              <SecurityRecommendations
                findings={scoredFindings}
                onFilterByStatus={(st) => setStatusFilter(st)}
              />
            </div>
          </div>

          {/* Search, Filters & Sorting */}
          <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            {currentUserId && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewTab('active')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                      viewTab === 'active'
                        ? 'bg-emerald-500 text-black'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    Active Findings ({activeFindings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewTab('dismissed')}
                    className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                      viewTab === 'dismissed'
                        ? 'bg-emerald-500 text-black'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    Dismissed ({dismissedFindings.length})
                  </button>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={showDismissed}
                    onChange={(e) => setShowDismissed(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-emerald-500 focus:ring-emerald-500"
                  />
                  Show dismissed (include in risk score)
                </label>
              </div>
            )}

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <Filter className="mr-1 h-3.5 w-3.5 text-zinc-400" />
                {SEVERITIES.map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      severityFilter === sev
                        ? 'bg-emerald-500 font-semibold text-black'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>

              {(scanResult.scanHistory || historyOnlyCount > 0) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {STATUS_FILTERS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setStatusFilter(st.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        statusFilter === st.id
                          ? 'bg-emerald-500 font-semibold text-black'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search file, rule, or masked value..."
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-1.5 pl-8 pr-3 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-100"
                />
              </div>

              <select
                aria-label="Filter by rule"
                value={ruleFilter}
                onChange={(e) => setRuleFilter(e.target.value)}
                className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 outline-none dark:border-zinc-800 dark:bg-black dark:text-zinc-200"
              >
                <option value="ALL">All rules</option>
                {uniqueRules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by file"
                value={selectedFile}
                onChange={(e) => setSelectedFile(e.target.value)}
                className="max-w-[210px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 outline-none dark:border-zinc-800 dark:bg-black dark:text-zinc-200"
              >
                <option value="">All files</option>
                {uniqueFiles.map((file) => (
                  <option key={file} value={file}>
                    {file}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-1.5">
                <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
                <select
                  aria-label="Sort findings"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-800 outline-none dark:border-zinc-800 dark:bg-black dark:text-zinc-200"
                >
                  <option value="severity-desc">Severity (High → Low)</option>
                  <option value="severity-asc">Severity (Low → High)</option>
                  <option value="file-asc">File (A → Z)</option>
                  <option value="line-asc">Line number</option>
                </select>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={hideTestFiles}
                  onChange={(e) => setHideTestFiles(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-emerald-500 focus:ring-emerald-500"
                />
                Hide test files
              </label>
            </div>
          </div>

          {/* Two-column Per-File Breakdown + Findings List */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <FileTree
                findings={findings}
                selectedFile={selectedFile}
                onSelectFile={setSelectedFile}
              />
            </div>

            <div className="space-y-3 lg:col-span-8">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  Showing <strong className="text-zinc-900 dark:text-zinc-100">{filteredFindings.length}</strong>{' '}
                  of {tabBaseFindings.length} {tabBaseFindings.length === 1 ? 'finding' : 'findings'}
                </span>
                <span>Click any finding to open detail &amp; remediation drawer</span>
              </div>

              {filteredFindings.length === 0 ? (
                <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  No findings match your current filters.
                </div>
              ) : (
                <>
                  {pagedFindings.map((finding) => (
                    <FindingCard
                      key={finding.id}
                      finding={finding}
                      repoUrl={scanResult.repoUrl}
                      isSelected={activeFinding?.id === finding.id}
                      onSelect={setActiveFinding}
                      dismissal={finding.fingerprint ? dismissalByFp.get(finding.fingerprint) : null}
                      comparisonTag={
                        comparison?.hasPreviousScan &&
                        finding.fingerprint &&
                        newFingerprintSet.has(finding.fingerprint)
                          ? 'new'
                          : null
                      }
                      onRestore={currentUserId ? handleRestoreDismissal : undefined}
                    />
                  ))}

                  {totalFindingsPages > 1 && (
                    <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        Page {findingsPage} of {totalFindingsPages} ({filteredFindings.length}{' '}
                        findings)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={findingsPage <= 1}
                          onClick={() => setFindingsPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 font-medium text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={findingsPage >= totalFindingsPages}
                          onClick={() =>
                            setFindingsPage((p) => Math.min(totalFindingsPages, p + 1))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 font-medium text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                        >
                          Next
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Finding Detail Drawer */}
      <Suspense fallback={null}>
        <FindingDrawer
          finding={activeFinding}
          repoUrl={scanResult.repoUrl}
          onClose={() => setActiveFinding(null)}
          hasPrev={activeIndex > 0}
          hasNext={activeIndex >= 0 && activeIndex < filteredFindings.length - 1}
          onPrev={() => activeIndex > 0 && setActiveFinding(filteredFindings[activeIndex - 1])}
          onNext={() =>
            activeIndex >= 0 &&
            activeIndex < filteredFindings.length - 1 &&
            setActiveFinding(filteredFindings[activeIndex + 1])
          }
          positionLabel={
            activeIndex >= 0 ? `${activeIndex + 1} / ${filteredFindings.length}` : ''
          }
          dismissal={
            activeFinding?.fingerprint ? dismissalByFp.get(activeFinding.fingerprint) : null
          }
          canDismiss={Boolean(currentUserId && projectName && activeFinding?.fingerprint)}
          onDismiss={handleDismissFinding}
          onRestore={handleRestoreDismissal}
          dismissPending={dismissPending}
        />
      </Suspense>
    </div>
  );
}
