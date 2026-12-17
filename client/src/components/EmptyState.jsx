import { Info, ShieldCheck } from 'lucide-react';

export default function EmptyState({ filesScanned = 0 }) {
  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.03] p-8 text-center dark:bg-zinc-950">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
        <ShieldCheck className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-lg font-bold text-zinc-900 dark:text-white">
        No secrets found
      </h3>
      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
        LeakLens scanned {filesScanned} {filesScanned === 1 ? 'file' : 'files'} in memory and detected zero leaked API keys, tokens, passwords, or private keys.
      </p>
      <div className="mx-auto mt-5 flex max-w-lg items-start gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-left text-xs text-zinc-500 dark:border-zinc-800 dark:bg-black dark:text-zinc-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        <span>
          Reminder: Automated pattern and entropy scanners significantly reduce leak risk, but custom formats can still be missed. Always pair scanning with pre-commit hooks and code review.
        </span>
      </div>
    </div>
  );
}
