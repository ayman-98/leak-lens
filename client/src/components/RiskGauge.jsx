export default function RiskGauge({ score = 0, grade = 'Clean' }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#10b981';
  let badgeClass =
    'bg-emerald-500/10 text-emerald-600 border-emerald-500/30 dark:text-emerald-400';

  if (clamped >= 51) {
    strokeColor = '#ef4444';
    badgeClass = 'bg-red-500/10 text-red-600 border-red-500/30 dark:text-red-400';
  } else if (clamped >= 21) {
    strokeColor = '#f97316';
    badgeClass = 'bg-orange-500/10 text-orange-600 border-orange-500/30 dark:text-orange-400';
  } else if (clamped >= 1) {
    strokeColor = '#f59e0b';
    badgeClass = 'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:text-amber-400';
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="relative flex h-20 w-20 items-center justify-center">
        <svg className="h-20 w-20 -rotate-90 transform" viewBox="0 0 92 92">
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="7"
            className="text-zinc-200 dark:text-zinc-800"
          />
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-xl font-bold text-zinc-900 dark:text-white">{clamped}</span>
          <span className="text-[10px] font-medium text-zinc-400">/100</span>
        </div>
      </div>

      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Risk Score
        </div>
        <div
          className={`mt-1.5 inline-flex rounded-md border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
        >
          {grade}
        </div>
      </div>
    </div>
  );
}
