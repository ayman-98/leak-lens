import { ArrowLeft, Code2, Radar, ShieldQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../utils/usePageMeta.js';

export default function NotFound() {
  usePageMeta({
    title: 'Page Not Found',
    description: 'The requested LeakLens page could not be found.',
    path: '/404',
    noIndex: true,
  });

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
        <ShieldQuestion className="h-7 w-7" />
      </div>
      <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-emerald-500">
        Error 404
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
        Page Not Found
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
        The route you requested doesn&apos;t exist or may have been moved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="ll-btn-primary inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          to="/scan"
          className="ll-btn-secondary inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
        >
          <Radar className="h-4 w-4 text-emerald-500" />
          Open Scanner
        </Link>
        <Link
          to="/rules"
          className="ll-btn-secondary inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
        >
          <Code2 className="h-4 w-4 text-emerald-500" />
          Rules
        </Link>
      </div>
    </div>
  );
}
