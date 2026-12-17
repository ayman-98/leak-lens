import { FileCheck2 } from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta.js';

export default function Terms() {
  usePageMeta({
    title: 'Terms of Use',
    description:
      'Terms of use governing LeakLens repository scanning, acceptable use, rate limits, and warranty disclaimers.',
    path: '/terms',
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">Legal</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          Terms of Use
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Effective date: December 2026
        </p>
      </div>

      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 text-sm leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
        <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
          <FileCheck2 className="h-4 w-4 text-emerald-500" />
          <h2>1. Authorized Use Only</h2>
        </div>
        <p>
          You may use LeakLens only to audit source code, archives, and repositories that you own or
          have explicit permission to test. Do not use LeakLens to automate unauthorized credential
          harvesting against third-party repositories.
        </p>

        <h2 className="pt-2 font-semibold text-zinc-900 dark:text-white">
          2. Rate Limits &amp; Fair Resource Usage
        </h2>
        <p>
          Upload sizes, uncompressed archive budgets, commit history depth, and OSV package lookups
          are capped to maintain service stability for all users. Automated abuse or attempts to
          circumvent rate limiting are prohibited.
        </p>

        <h2 className="pt-2 font-semibold text-zinc-900 dark:text-white">
          3. No Guarantee / As-Is Disclaimer
        </h2>
        <p>
          Automated pattern, entropy, and advisory scanners significantly reduce risk but cannot
          guarantee 100% detection of every credential or vulnerability. LeakLens is provided
          &ldquo;as is&rdquo; without warranty of any kind. Always rotate confirmed exposed keys
          immediately.
        </p>
      </section>
    </div>
  );
}
