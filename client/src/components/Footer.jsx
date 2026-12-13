import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="relative bg-white/60 backdrop-blur-md dark:bg-slate-950/60">
      <div className="ll-footer-gradient-line" />
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-emerald-500" />
          <span>Your code is scanned in memory and never stored. Reports expire after 30 minutes.</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/scan" className="transition hover:text-emerald-500">
            Scanner
          </Link>
          <Link to="/rules" className="transition hover:text-emerald-500">
            Detection Rules
          </Link>
          <Link to="/about" className="transition hover:text-emerald-500">
            Security &amp; Methodology
          </Link>
        </div>
      </div>
    </footer>
  );
}
