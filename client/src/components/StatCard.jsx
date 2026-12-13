export default function StatCard({ icon: Icon, label, value, accent = 'default' }) {
  const accentStyles = {
    default: 'text-cyan-500 bg-cyan-500/10',
    critical: 'text-rose-500 bg-rose-500/10',
    high: 'text-orange-500 bg-orange-500/10',
    emerald: 'text-emerald-500 bg-emerald-500/10',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {Icon && (
          <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${accentStyles[accent] || accentStyles.default}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{value}</div>
    </div>
  );
}
