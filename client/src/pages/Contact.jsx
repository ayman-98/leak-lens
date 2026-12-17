import { ExternalLink, Github, Mail } from 'lucide-react';
import { usePageMeta } from '../utils/usePageMeta.js';

export default function Contact() {
  usePageMeta({
    title: 'Contact & Support',
    description:
      'Get in touch regarding LeakLens security questions, bug reports, or open-source contributions.',
    path: '/contact',
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
          Support &amp; Feedback
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          Contact LeakLens
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Have a question, security concern, or feature suggestion? Reach out through GitHub or
          email.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
            <Mail className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
            Direct Email
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            For general inquiries or responsible security disclosures:
          </p>
          <a
            href="mailto:contact@leaklens.example"
            className="mt-3 inline-block font-mono text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            contact@leaklens.example
          </a>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
            <Github className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
            GitHub Repository
          </h2>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-300">
            Open an issue, review the architecture, or inspect detection rules on GitHub:
          </p>
          <a
            href="https://github.com/ayman-98/leak-lens"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            ayman-98/leak-lens
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}
