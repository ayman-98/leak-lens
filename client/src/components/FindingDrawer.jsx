import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCode2,
  GitCommitHorizontal,
  History,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import CodePreview from './CodePreview.jsx';
import RemediationPanel from './RemediationPanel.jsx';
import SeverityBadge from './SeverityBadge.jsx';

export default function FindingDrawer({
  finding,
  repoUrl = null,
  onClose,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  positionLabel = '',
  dismissal = null,
  canDismiss = false,
  onDismiss,
  onRestore,
  dismissPending = false,
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    setReason('');
  }, [finding?.id]);
  useEffect(() => {
    if (!finding) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev?.();
      if (e.key === 'ArrowRight' && hasNext) onNext?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finding, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!finding) return null;

  const isHistoryOnly = finding.status === 'history-only';
  const displayCommit = finding.lastSeenCommit || finding.commit;
  const commitLink =
    repoUrl && displayCommit?.hash ? `${repoUrl}/commit/${displayCommit.hash}` : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Finding details: ${finding.ruleName}`}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-950">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {finding.category}
            </span>
            {isHistoryOnly && (
              <span className="inline-flex items-center gap-1 rounded border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
                <History className="h-3 w-3" />
                Deleted but still in history
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {positionLabel && (
              <span className="mr-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {positionLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              aria-label="Previous finding"
              className="rounded-md border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              aria-label="Next finding"
              className="rounded-md border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail drawer"
              className="ml-1 rounded-md border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
              {finding.ruleName}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-xs text-zinc-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5 break-all">
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                {finding.file}:{finding.line}
              </span>

              {displayCommit?.hash && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <GitCommitHorizontal className="h-3.5 w-3.5" />
                  {commitLink ? (
                    <a
                      href={commitLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline"
                    >
                      {displayCommit.hash}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    displayCommit.hash
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Masked Secret + Line Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Masked Match
              </span>
              <code className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 font-mono text-xs text-red-600 dark:border-zinc-800 dark:bg-black dark:text-red-400">
                {finding.maskedSecret}
              </code>
            </div>

            <CodePreview
              line={finding.line}
              preview={finding.preview}
              maskedSecret={finding.maskedSecret}
            />
          </div>

          {(finding.firstSeenCommit || finding.lastSeenCommit) && (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  First seen:{' '}
                  <strong className="font-mono">{finding.firstSeenCommit?.hash}</strong>
                </span>
                <span>
                  Last seen:{' '}
                  <strong className="font-mono">{finding.lastSeenCommit?.hash}</strong>
                </span>
                <span>
                  Occurrences: <strong>{finding.occurrences || 1}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Dismissal / False Positive / Accepted Risk Controls */}
          {canDismiss && (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
              {dismissal ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      <ShieldOff className="h-3.5 w-3.5 text-amber-500" />
                      <span>
                        Marked as{' '}
                        {dismissal.status === 'false_positive'
                          ? 'False Positive'
                          : 'Accepted Risk'}
                      </span>
                    </div>
                    {dismissal.reason && (
                      <p className="text-zinc-600 dark:text-zinc-400">Reason: {dismissal.reason}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={dismissPending}
                    onClick={() => onRestore?.(dismissal)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:text-emerald-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore Finding
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Triage &amp; Dismiss (Scoped to Project)
                    </span>
                  </div>
                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason comment (e.g. intentional test fixture or already rotated)..."
                    maxLength={500}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-emerald-500 dark:border-zinc-700 dark:bg-black dark:text-zinc-100"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={dismissPending}
                      onClick={() => onDismiss?.(finding, 'false_positive', reason)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-amber-500/50 hover:text-amber-600 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:text-amber-400"
                    >
                      <ShieldOff className="h-3.5 w-3.5" />
                      Mark False Positive
                    </button>
                    <button
                      type="button"
                      disabled={dismissPending}
                      onClick={() => onDismiss?.(finding, 'accepted_risk', reason)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-emerald-500/50 hover:text-emerald-600 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:text-emerald-400"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Accept Risk
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Remediation Details */}
          <RemediationPanel remediation={finding.remediation} />
        </div>
      </aside>
    </div>
  );
}
