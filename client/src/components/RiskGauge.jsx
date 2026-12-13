export default function RiskGauge({ score = 0, grade = 'Clean' }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  let strokeColor = '#10b981'; // emerald
  let badgeClass = 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';

  if (clamped >= 51) {
    strokeColor = '#f43f5e'; // rose
    badgeClass = 'bg-rose-500/15 text-rose-400 border-rose-500/30';
  } else if (clamped >= 21) {
    strokeColor = '#f97316'; // orange
    badgeClass = 'bg-orange-500/15 text-orange-400 border-orange-500/30';
  } else if (clamped >= 1) {
    strokeColor = '#f59e0b'; // amber
    badgeClass = 'bg-amber-500/15 text-amber-400 border-amber-500/30';
  }

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90 transform" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{clamped}</span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">/ 100</span>
        </div>
      </div>

      <div>
        <div className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Risk Score
        </div>
        <div className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
          {grade}
        </div>
      </div>
    </div>
  );
}
