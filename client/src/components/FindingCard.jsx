import {
  AlertCircle,
  ChevronRight,
  ExternalLink,
  FileCode2,
  FlaskConical,
  GitCommitHorizontal,
  History,
  RotateCcw,
  ShieldOff,
} from 'lucide-react';
import { memo } from 'react';
import CodePreview from './CodePreview.jsx';
import SeverityBadge from './SeverityBadge.jsx';

function formatShortDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

const FindingCard = memo(function FindingCard({
  finding,
  repoUrl = null,
  isSelected = false,
  onSelect,
  dismissal = null,
  comparisonTag = null,
  onRestore,
}) {
  const isHistoryOnly = finding.status === 'history-only';
  const displayCommit = finding.lastSeenCommit || finding.commit;
  const commitLink =
    repoUrl && displayCommit?.hash ? `${repoUrl}/commit/${displayCommit.hash}` : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect?.(finding)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(finding);
        }
      }}
      className={`group cursor-pointer rounded-xl border bg-white p-4 text-left transition duration-150 dark:bg-zinc-950 ${
        isSelected
          ? 'border-emerald-500/70 ring-1 ring-emerald-500/30'
          : isHistoryOnly
            ? 'border-red-500/35 hover:border-red-500/60'
            : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {finding.ruleName}
            </h3>
            <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              {finding.category}
            </span>

            {isHistoryOnly && (
              <span className="inline-flex items-center gap-1 rounded border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-600 dark:text-red-400">
                <History className="h-3 w-3" />
                Deleted but still in history
              </span>
            )}

            {displayCommit?.hash && (
              <span
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-300"
              >
                <GitCommitHorizontal className="h-3 w-3" />
                <span>History</span>
                {commitLink ? (
                  <a
                    href={commitLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 underline hover:text-white"
                  >
                    {displayCommit.hash}
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                ) : (
                  <span>{displayCommit.hash}</span>
                )}
                {displayCommit.date && (
                  <span className="opacity-75">· {formatShortDate(displayCommit.date)}</span>
                )}
              </span>
            )}

            {comparisonTag === 'new' && (
              <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-500">
                New vs last scan
              </span>
            )}

            {dismissal && (
              <span className="inline-flex items-center gap-1 rounded border border-zinc-300 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                <ShieldOff className="h-3 w-3" />
                {dismissal.status === 'false_positive' ? 'False Positive' : 'Accepted Risk'}
              </span>
            )}

            {finding.inTestFile && (
              <span className="inline-flex items-center gap-1 rounded border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400">
                <FlaskConical className="h-3 w-3" />
                Test file
              </span>
            )}

            {finding.likelyFalsePositive && (
              <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                <AlertCircle className="h-3 w-3" />
                Likely false positive
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            <span className="break-all">
              {finding.file}:{finding.line}
            </span>
          </div>

          {(finding.firstSeenCommit || finding.lastSeenCommit) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>
                First seen:{' '}
                <strong className="font-mono text-zinc-700 dark:text-zinc-200">
                  {finding.firstSeenCommit?.hash}
                </strong>{' '}
                ({formatShortDate(finding.firstSeenCommit?.date)})
              </span>
              <span>·</span>
              <span>
                Last seen:{' '}
                <strong className="font-mono text-zinc-700 dark:text-zinc-200">
                  {finding.lastSeenCommit?.hash}
                </strong>{' '}
                ({formatShortDate(finding.lastSeenCommit?.date)})
              </span>
              <span>·</span>
              <span>
                Occurrences:{' '}
                <strong className="text-zinc-700 dark:text-zinc-200">
                  {finding.occurrences || 1}
                </strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {dismissal && onRestore && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestore(dismissal);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:text-emerald-400"
            >
              <RotateCcw className="h-3 w-3" />
              Restore
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition group-hover:border-emerald-500/40 group-hover:text-emerald-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:group-hover:text-emerald-400">
            Inspect &amp; fix
            <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>

      <div className="mt-3">
        <CodePreview
          line={finding.line}
          preview={finding.preview}
          maskedSecret={finding.maskedSecret}
        />
      </div>
    </div>
  );
});

export default FindingCard;
