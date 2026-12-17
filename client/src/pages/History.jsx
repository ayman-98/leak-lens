import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  FileArchive,
  FolderClock,
  Github,
  Info,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import {
  deleteDismissal,
  extractApiError,
  fetchScanHistory,
  fetchScanHistoryDetail,
  scanGithubRepo,
} from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SEVERITY_STYLES } from '../utils/format.js';
import { usePageMeta } from '../utils/usePageMeta.js';

function SourceIcon({ type }) {
  if (type === 'github') return <Github className="h-4 w-4 text-zinc-400" />;
  if (type === 'zip') return <FileArchive className="h-4 w-4 text-zinc-400" />;
  return <Code2 className="h-4 w-4 text-zinc-400" />;
}

function getRiskColorClass(score) {
  if (score >= 70) return 'text-red-500';
  if (score >= 40) return 'text-orange-400';
  if (score >= 15) return 'text-amber-400';
  return 'text-emerald-500';
}

const SCANS_PAGE_SIZE = 10;
const DETAIL_FINDINGS_PAGE_SIZE = 25;

export default function History() {
  usePageMeta({
    title: 'Scan History',
    description: 'Review your previous LeakLens scan summaries, risk deltas, and dismissals.',
    path: '/history',
    noIndex: true,
  });

  const { user } = useAuth();
  const navigate = useNavigate();

  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [scansPage, setScansPage] = useState(1);

  const [selectedScanId, setSelectedScanId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailPage, setDetailPage] = useState(1);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [rescanningId, setRescanningId] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const loadHistory = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const rows = await fetchScanHistory(50);
      setScans(rows);
      if (rows.length > 0 && !selectedScanId) {
        handleSelectScan(rows[0].id);
      }
    } catch (err) {
      setErrorMsg(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectScan = async (scanId) => {
    setSelectedScanId(scanId);
    setDetailPage(1);
    setDetailLoading(true);
    setDetailError('');
    try {
      const data = await fetchScanHistoryDetail(scanId);
      setDetail(data);
    } catch (err) {
      setDetailError(extractApiError(err));
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const totalScanPages = Math.max(1, Math.ceil(scans.length / SCANS_PAGE_SIZE));
  const pagedScans = useMemo(() => {
    const start = (scansPage - 1) * SCANS_PAGE_SIZE;
    return scans.slice(start, start + SCANS_PAGE_SIZE);
  }, [scans, scansPage]);

  const detailFindings = detail?.findings || [];
  const totalDetailPages = Math.max(1, Math.ceil(detailFindings.length / DETAIL_FINDINGS_PAGE_SIZE));
  const pagedDetailFindings = useMemo(() => {
    const start = (detailPage - 1) * DETAIL_FINDINGS_PAGE_SIZE;
    return detailFindings.slice(start, start + DETAIL_FINDINGS_PAGE_SIZE);
  }, [detailFindings, detailPage]);

  const handleRescan = async (scan) => {
    if (scan.sourceType === 'github') {
      setRescanningId(scan.id);
      const toastId = toast.loading(`Rescanning ${scan.projectName}...`);
      try {
        const result = await scanGithubRepo(scan.projectName, Boolean(scan.scanHistory));
        toast.success('Rescan complete!', { id: toastId });
        navigate(`/results/${result.scanId}`, {
          state: { scanResult: result, ownerUserId: user?.id || null },
        });
      } catch (err) {
        toast.error(extractApiError(err), { id: toastId });
      } finally {
        setRescanningId(null);
      }
      return;
    }

    if (scan.sourceType === 'zip') {
      navigate('/scan', {
        state: {
          prefillTab: 'zip',
          rescanProjectName: scan.projectName,
        },
      });
      return;
    }

    navigate('/scan', {
      state: { prefillTab: 'text' },
    });
  };

  const handleRestoreDismissal = async (dismissalId) => {
    setRestoringId(dismissalId);
    try {
      await deleteDismissal(dismissalId);
      toast.success('Finding restored.');
      if (selectedScanId) {
        await handleSelectScan(selectedScanId);
      }
    } catch (err) {
      toast.error(extractApiError(err));
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
            Audit Trail
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Scan History
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            Review past scan summaries, masked finding metadata, and rescan projects for deltas.
          </p>
        </div>
        <Link
          to="/scan"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
        >
          New Scan
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Zero-storage retention notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        <span>
          <strong className="font-semibold text-zinc-900 dark:text-zinc-200">
            30-Minute Full Report Retention:
          </strong>{' '}
          Full interactive scan reports with line snippets and export buffers automatically expire
          after 30 minutes. LeakLens never stores source code or raw secrets — only scan counts,
          non-reversible secret fingerprints, and masked previews are retained here.
        </span>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
              />
            ))}
          </div>
          <div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-950" />
        </div>
      )}

      {/* Error */}
      {!loading && errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Failed to load scan history</span>
          </div>
          <p className="mt-1 text-xs">{errorMsg}</p>
          <button
            type="button"
            onClick={loadHistory}
            className="mt-3 rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty */}
      {!loading && !errorMsg && scans.length === 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-950">
          <FolderClock className="mx-auto h-9 w-9 text-zinc-400" />
          <h2 className="mt-3 text-base font-semibold text-zinc-900 dark:text-white">
            No scans recorded yet
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Run a ZIP archive scan or GitHub repository scan while signed in to track progress over
            time.
          </p>
          <Link
            to="/scan"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Start Your First Scan
          </Link>
        </div>
      )}

      {/* Main layout */}
      {!loading && !errorMsg && scans.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Scan list */}
          <div className="space-y-2.5 lg:col-span-5">
            {pagedScans.map((scan) => {
              const selected = scan.id === selectedScanId;
              const counts = scan.countsBySeverity || {};
              return (
                <div
                  key={scan.id}
                  onClick={() => handleSelectScan(scan.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectScan(scan.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    selected
                      ? 'border-emerald-500/60 bg-zinc-50 dark:bg-zinc-900/70'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <SourceIcon type={scan.sourceType} />
                      <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {scan.projectName}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-bold tabular-nums ${getRiskColorClass(
                        scan.riskScore
                      )}`}
                    >
                      {scan.riskScore}/100
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(scan.createdAt).toLocaleString()}
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium uppercase dark:bg-zinc-900">
                      {scan.sourceType}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-medium ${
                        scan.status === 'truncated'
                          ? 'bg-amber-500/10 text-amber-500'
                          : 'bg-emerald-500/10 text-emerald-500'
                      }`}
                    >
                      {scan.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {scan.totalFindings} issue{scan.totalFindings === 1 ? '' : 's'}
                      </span>
                      {counts.CRITICAL > 0 && (
                        <span className="rounded bg-red-500/10 px-1.5 py-0.5 font-semibold text-red-500">
                          {counts.CRITICAL}C
                        </span>
                      )}
                      {counts.HIGH > 0 && (
                        <span className="rounded bg-orange-500/10 px-1.5 py-0.5 font-semibold text-orange-400">
                          {counts.HIGH}H
                        </span>
                      )}
                      {counts.MEDIUM > 0 && (
                        <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-semibold text-amber-400">
                          {counts.MEDIUM}M
                        </span>
                      )}
                      {counts.LOW > 0 && (
                        <span className="rounded bg-sky-500/10 px-1.5 py-0.5 font-semibold text-sky-400">
                          {counts.LOW}L
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={rescanningId === scan.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRescan(scan);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-emerald-400"
                    >
                      <RefreshCw
                        className={`h-3 w-3 ${rescanningId === scan.id ? 'animate-spin' : ''}`}
                      />
                      {scan.sourceType === 'zip' ? 'Re-upload ZIP' : 'Rescan'}
                    </button>
                  </div>
                </div>
              );
            })}

            {totalScanPages > 1 && (
              <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                <span className="text-zinc-500 dark:text-zinc-400">
                  Page {scansPage} / {totalScanPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={scansPage <= 1}
                    onClick={() => setScansPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={scansPage >= totalScanPages}
                    onClick={() => setScansPage((p) => Math.min(totalScanPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded border border-zinc-200 px-2 py-1 text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Selected scan detail */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-950">
              {detailLoading && (
                <div className="space-y-4">
                  <div className="h-6 w-1/2 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                  <div className="grid grid-cols-3 gap-3">
                    <div className="h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
                    <div className="h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
                    <div className="h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
                  </div>
                  <div className="h-40 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-900" />
                </div>
              )}

              {!detailLoading && detailError && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400">
                  {detailError}
                </div>
              )}

              {!detailLoading && !detailError && detail && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <SourceIcon type={detail.scan.sourceType} />
                        <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                          {detail.scan.projectName}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Scanned {new Date(detail.scan.createdAt).toLocaleString()} ·{' '}
                        {detail.scan.filesScanned} files
                        {detail.scan.scanHistory
                          ? ` · ${detail.scan.commitsScanned} commits`
                          : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {detail.fullReportAvailable ? (
                        <Link
                          to={`/results/${detail.scan.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Open Full Report
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-100 px-2.5 py-1.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                          <Clock className="h-3 w-3" />
                          Full report expired (30m TTL)
                        </span>
                      )}

                      <button
                        type="button"
                        disabled={rescanningId === detail.scan.id}
                        onClick={() => handleRescan(detail.scan)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-emerald-500/40 hover:text-emerald-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            rescanningId === detail.scan.id ? 'animate-spin' : ''
                          }`}
                        />
                        {detail.scan.sourceType === 'zip' ? 'Re-upload ZIP' : 'Rescan Now'}
                      </button>
                    </div>
                  </div>

                  {/* Summary metrics */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <p className="text-[11px] text-zinc-500">Recorded Risk Score</p>
                      <p
                        className={`mt-1 text-xl font-bold tabular-nums ${getRiskColorClass(
                          detail.scan.riskScore
                        )}`}
                      >
                        {detail.scan.riskScore}/100
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <p className="text-[11px] text-zinc-500">Active Risk (excl. dismissed)</p>
                      <p
                        className={`mt-1 text-xl font-bold tabular-nums ${getRiskColorClass(
                          detail.scan.activeRiskScore
                        )}`}
                      >
                        {detail.scan.activeRiskScore}/100
                      </p>
                    </div>
                    <div className="col-span-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 sm:col-span-1 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <p className="text-[11px] text-zinc-500">Total Findings</p>
                      <p className="mt-1 text-xl font-bold tabular-nums text-zinc-900 dark:text-white">
                        {detail.scan.totalFindings}
                      </p>
                    </div>
                  </div>

                  {/* Masked Finding Metadata */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Masked Finding Metadata ({detail.findings.length})
                    </h3>

                    {detail.findings.length === 0 ? (
                      <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-500">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        No secret leaks were recorded in this scan.
                      </div>
                    ) : (
                      <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                        {pagedDetailFindings.map((f) => (
                          <div
                            key={f.id}
                            className={`rounded-lg border p-3 text-xs ${
                              f.dismissal
                                ? 'border-zinc-200/70 bg-zinc-50/70 opacity-75 dark:border-zinc-800/70 dark:bg-zinc-900/40'
                                : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    SEVERITY_STYLES[f.severity]?.badge || ''
                                  }`}
                                >
                                  {f.severity}
                                </span>
                                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {f.ruleName}
                                </span>
                                {f.dismissal && (
                                  <span className="inline-flex items-center gap-1 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                    <ShieldOff className="h-3 w-3" />
                                    {f.dismissal.status === 'false_positive'
                                      ? 'False Positive'
                                      : 'Accepted Risk'}
                                  </span>
                                )}
                              </div>
                              {f.dismissal && (
                                <button
                                  type="button"
                                  disabled={restoringId === f.dismissal.id}
                                  onClick={() => handleRestoreDismissal(f.dismissal.id)}
                                  className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-0.5 text-[11px] font-medium text-zinc-700 hover:border-emerald-500/40 hover:text-emerald-500 dark:border-zinc-700 dark:text-zinc-300"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Restore
                                </button>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                              <span className="truncate">
                                {f.file}:{f.line}
                              </span>
                              {f.maskedSecret && (
                                <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300">
                                  {f.maskedSecret}
                                </span>
                              )}
                            </div>

                            {f.dismissal?.reason && (
                              <p className="mt-1.5 text-[11px] italic text-zinc-500 dark:text-zinc-400">
                                Reason: {f.dismissal.reason}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {totalDetailPages > 1 && (
                      <div className="mt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                        <span>
                          Page {detailPage} of {totalDetailPages}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={detailPage <= 1}
                            onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                            className="rounded border border-zinc-200 px-2 py-1 text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={detailPage >= totalDetailPages}
                            onClick={() =>
                              setDetailPage((p) => Math.min(totalDetailPages, p + 1))
                            }
                            className="rounded border border-zinc-200 px-2 py-1 text-zinc-700 disabled:opacity-40 dark:border-zinc-800 dark:text-zinc-200"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
