import { Lock } from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta.js';

export default function Privacy() {
  usePageMeta({
    title: 'Privacy Policy',
    description:
      'Learn how LeakLens processes code in memory, masks secret findings, and stores minimal account and fingerprint metadata only.',
    path: '/privacy',
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">Legal</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Effective date: December 2026 · Built around strict zero-storage scanning.
        </p>
      </div>

      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6 text-sm leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
        <div className="flex items-center gap-2 font-semibold text-zinc-900 dark:text-white">
          <Lock className="h-4 w-4 text-emerald-500" />
          <h2>1. Scanned Code &amp; Secrets Are Never Stored</h2>
        </div>
        <p>
          Uploaded ZIP archives, pasted snippets, and fetched public GitHub repositories are
          analyzed strictly in ephemeral server memory (or short-lived isolated bare clones that are
          deleted immediately in a <code className="font-mono text-emerald-500">finally</code>{' '}
          block for Git history scanning). LeakLens never persists raw source code or unmasked
          secrets to disk, logs, or databases.
        </p>

        <h2 className="pt-2 font-semibold text-zinc-900 dark:text-white">
          2. Ephemeral Interactive Reports (30-Minute TTL)
        </h2>
        <p>
          Sanitized full scan reports (containing masked secret previews, file paths, line numbers,
          and remediation steps) remain in server memory for up to 30 minutes before automatic
          eviction.
        </p>

        <h2 className="pt-2 font-semibold text-zinc-900 dark:text-white">
          3. Account, History &amp; Dismissal Metadata
        </h2>
        <p>
          When you register an account, LeakLens stores your name, lowercase email address,
          bcrypt-hashed password, role, salted SHA-256 IP login hashes, scan summary counts, and
          one-way HMAC-SHA256 finding fingerprints so rescan deltas and dismissals persist across
          sessions. Raw secrets cannot be reconstructed from fingerprints.
        </p>

        <h2 className="pt-2 font-semibold text-zinc-900 dark:text-white">
          4. External OSV.dev Dependency Lookups
        </h2>
        <p>
          When you opt into Dependency Vulnerability Scanning, LeakLens queries{' '}
          <span className="font-mono">api.osv.dev</span> using only parsed package names, ecosystems,
          and version numbers. No source code, repository filenames, or secret strings are ever
          sent to OSV.dev.
        </p>
      </section>
    </div>
  );
}
