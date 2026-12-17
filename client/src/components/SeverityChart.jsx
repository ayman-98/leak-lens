import { useState } from 'react';
import { SEVERITY_STYLES } from '../utils/format.js';

const ORDERED_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export default function SeverityChart({
  counts = {},
  total = 0,
  activeSeverity = 'ALL',
  onSelectSeverity,
}) {
  const [hovered, setHovered] = useState(null);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = ORDERED_SEVERITIES.map((sev) => {
    const count = counts[sev] || 0;
    const fraction = total > 0 ? count / total : 0;
    const length = fraction * circumference;
    const seg = {
      severity: sev,
      count,
      percentage: total > 0 ? Math.round(fraction * 100) : 0,
      color: SEVERITY_STYLES[sev].hex,
      dotClass: SEVERITY_STYLES[sev].dot,
      strokeDasharray: `${length} ${circumference}`,
      strokeDashoffset: -cumulativeOffset,
    };
    cumulativeOffset += length;
    return seg;
  });

  const displayCenterCount = hovered
    ? hovered.count
    : activeSeverity !== 'ALL'
      ? counts[activeSeverity] || 0
      : total;
  const displayCenterLabel = hovered
    ? hovered.severity
    : activeSeverity !== 'ALL'
      ? activeSeverity
      : 'TOTAL';

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Severity Distribution
        </h3>
        {activeSeverity !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectSeverity?.('ALL')}
            className="text-xs font-medium text-emerald-500 hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row">
        {/* Interactive Donut Chart */}
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
          <svg viewBox="0 0 116 116" className="h-32 w-32 -rotate-90 transform" role="img" aria-label="Findings by severity">
            <circle
              cx="58"
              cy="58"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-zinc-100 dark:text-zinc-900"
            />
            {segments.map((seg) => {
              if (seg.count === 0) return null;
              const isDimmed =
                (activeSeverity !== 'ALL' && activeSeverity !== seg.severity) ||
                (hovered && hovered.severity !== seg.severity);

              return (
                <circle
                  key={seg.severity}
                  cx="58"
                  cy="58"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hovered?.severity === seg.severity ? 14 : 12}
                  strokeDasharray={seg.strokeDasharray}
                  strokeDashoffset={seg.strokeDashoffset}
                  opacity={isDimmed ? 0.3 : 1}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setHovered(seg)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() =>
                    onSelectSeverity?.(
                      activeSeverity === seg.severity ? 'ALL' : seg.severity
                    )
                  }
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute flex flex-col items-center text-center">
            <span className="text-xl font-bold text-zinc-900 dark:text-white">
              {displayCenterCount}
            </span>
            <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {displayCenterLabel}
            </span>
          </div>
        </div>

        {/* Clickable Legend */}
        <div className="grid w-full flex-1 grid-cols-2 gap-2">
          {segments.map((seg) => {
            const isActive = activeSeverity === seg.severity;
            return (
              <button
                key={seg.severity}
                type="button"
                onMouseEnter={() => setHovered(seg)}
                onMouseLeave={() => setHovered(null)}
                onClick={() =>
                  onSelectSeverity?.(isActive ? 'ALL' : seg.severity)
                }
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                  isActive
                    ? 'border-emerald-500/50 bg-emerald-500/10'
                    : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700'
                }`}
              >
                <span className="flex items-center gap-2 font-medium text-zinc-700 dark:text-zinc-200">
                  <span className={`h-2 w-2 rounded-full ${seg.dotClass}`} />
                  {seg.severity}
                </span>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {seg.count}
                  <span className="ml-1 text-[10px] font-normal text-zinc-500">
                    ({seg.percentage}%)
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
