import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="relative bg-white/80 dark:bg-black/80">
      <div className="ll-footer-gradient-line" />
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-zinc-600 sm:flex-row sm:px-6 dark:text-zinc-300">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-emerald-500" />
          <span>Account details (name, email, login times) are stored; scanned code is never stored.</span>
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
