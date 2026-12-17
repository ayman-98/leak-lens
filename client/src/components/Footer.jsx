import { ExternalLink, Github, Lock, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="relative bg-white/85 dark:bg-black/85">
      <div className="ll-footer-gradient-line" />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3 lg:col-span-2">
            <Link to="/" className="inline-flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                <ShieldAlert className="h-4 w-4" />
              </span>
              <span className="text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
                Leak<span className="text-emerald-500">Lens</span>
              </span>
            </Link>
            <p className="max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              Zero-storage secret leak detection, Git commit history scanning, and OSV.dev
              dependency CVE analysis — processed strictly in memory.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>Scanned code and raw secrets are never stored.</span>
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white">
              Product
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
              <li>
                <Link to="/" className="transition hover:text-emerald-500">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/scan" className="transition hover:text-emerald-500">
                  Start Scan
                </Link>
              </li>
              <li>
                <Link to="/rules" className="transition hover:text-emerald-500">
                  Detection Rules
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition hover:text-emerald-500">
                  About &amp; Methodology
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-white">
              Legal &amp; Project
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
              <li>
                <Link to="/privacy" className="transition hover:text-emerald-500">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="transition hover:text-emerald-500">
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-emerald-500">
                  Contact
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/ayman-98/leak-lens"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 transition hover:text-emerald-500"
                >
                  <Github className="h-3.5 w-3.5" />
                  GitHub Repo
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-6 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
          <span>&copy; {new Date().getFullYear()} LeakLens. All rights reserved.</span>
          <span>
            Built by <strong className="font-semibold text-zinc-900 dark:text-white">Ayman</strong>
          </span>
        </div>
      </div>
    </footer>
  );
}
