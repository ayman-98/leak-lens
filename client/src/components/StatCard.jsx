export default function StatCard({ icon: Icon, label, value, subtitle = '', accent = 'default' }) {
  const accentStyles = {
    default: 'text-zinc-500 bg-zinc-100 dark:text-zinc-400 dark:bg-zinc-900',
    critical: 'text-red-600 bg-red-500/10 dark:text-red-400',
    high: 'text-orange-600 bg-orange-500/10 dark:text-orange-400',
    medium: 'text-amber-600 bg-amber-500/10 dark:text-amber-400',
    low: 'text-blue-600 bg-blue-500/10 dark:text-blue-400',
    emerald: 'text-emerald-600 bg-emerald-500/10 dark:text-emerald-400',
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label}
        </span>
        {Icon && (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${accentStyles[accent] || accentStyles.default}`}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
        {value}
      </div>
      {subtitle && (
        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{subtitle}</div>
      )}
    </div>
  );
}
