import { Menu, Moon, ShieldAlert, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/scan', label: 'Scan' },
  { to: '/rules', label: 'Rules' },
  { to: '/about', label: 'About' },
];

export default function Navbar() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('leaklens-theme');
    return saved ? saved === 'dark' : true;
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
      localStorage.setItem('leaklens-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('leaklens-theme', 'light');
    }
  }, [dark]);

  return (
    <header className="ll-glass-nav sticky top-0 z-40 border-b border-slate-200/70 bg-white/75 dark:border-slate-800/70 dark:bg-slate-950/75">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/30 transition duration-300 group-hover:scale-105 group-hover:bg-emerald-500/25 group-hover:shadow-[0_0_16px_rgba(16,185,129,0.4)]">
            <ShieldAlert className="h-5 w-5 transition-transform duration-300 group-hover:rotate-6" />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Leak<span className="text-emerald-500">Lens</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `ll-nav-link rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'll-nav-link-active border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDark((prev) => !prev)}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-100/80 text-slate-700 transition hover:border-emerald-500/40 hover:bg-slate-200/80 dark:border-slate-800/80 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span
              className={`inline-flex transition-transform duration-500 ease-out ${
                dark ? 'rotate-0' : 'rotate-180'
              }`}
            >
              {dark ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-cyan-600" />}
            </span>
          </button>

          <Link
            to="/scan"
            className="ll-btn-primary hidden rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 sm:inline-flex"
          >
            Start Scan
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden dark:border-slate-800 dark:text-slate-300"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Subtle gradient accent hairline along navbar bottom */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-emerald-500/25 to-transparent" />

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-950/95">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
