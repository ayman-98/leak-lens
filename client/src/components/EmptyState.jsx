import { Info, ShieldCheck } from 'lucide-react';

export default function EmptyState({ filesScanned = 0 }) {
  return (
    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] p-8 text-center dark:bg-emerald-950/20">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
        <ShieldCheck className="h-8 w-8" />
      </div>
      <h3 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
        No secrets found!
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
        LeakLens scanned {filesScanned} {filesScanned === 1 ? 'file' : 'files'} in memory and detected zero leaked API keys, tokens, passwords, or private keys.
      </p>
      <div className="mx-auto mt-5 flex max-w-lg items-start gap-2 rounded-lg border border-slate-200 bg-white/80 p-3 text-left text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-500" />
        <span>
          Reminder: Automated regex and entropy scanners significantly reduce leak risk, but custom or non-standard secret formats can still be missed. Always pair scanning with pre-commit hooks and code review.
        </span>
      </div>
    </div>
  );
}
