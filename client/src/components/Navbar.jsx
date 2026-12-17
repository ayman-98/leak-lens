import {
  ChevronDown,
  History,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Shield,
  ShieldAlert,
  Sun,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const PRIMARY_LINKS = [
  { to: '/', label: 'Home', type: 'route' },
  { to: '/#features', hash: 'features', label: 'Features', type: 'anchor' },
  { to: '/#how-it-works', hash: 'how-it-works', label: 'How it works', type: 'anchor' },
  { to: '/#faq', hash: 'faq', label: 'FAQ', type: 'anchor' },
  { to: '/rules', label: 'Rules', type: 'route' },
  { to: '/about', label: 'About', type: 'route' },
];

export default function Navbar() {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('leaklens-theme');
    return saved ? saved === 'dark' : true;
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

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

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleAnchorClick = (e, hashId) => {
    setMobileOpen(false);
    if (location.pathname === '/') {
      e.preventDefault();
      const target = document.getElementById(hashId);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (target) {
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
      window.history.replaceState(null, '', `/#${hashId}`);
    }
  };

  const userInitial = (user?.name?.trim()?.[0] || user?.email?.trim()?.[0] || 'U').toUpperCase();

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    toast.success('Signed out.');
    navigate('/', { replace: true });
  };

  return (
    <header className="ll-glass-nav sticky top-0 z-40 border-b border-zinc-200 bg-white/90 dark:border-zinc-800/90 dark:bg-black/85">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 transition">
            <ShieldAlert className="h-4 w-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-white">
            Leak<span className="text-emerald-500">Lens</span>
          </span>
        </Link>

        {/* Desktop Links */}
        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 lg:flex">
          {PRIMARY_LINKS.map((item) =>
            item.type === 'anchor' ? (
              <Link
                key={item.to}
                to={item.to}
                onClick={(e) => handleAnchorClick(e, item.hash)}
                className="ll-nav-link rounded-lg px-2.5 py-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              >
                {item.label}
              </Link>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `ll-nav-link rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'll-nav-link-active bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            )
          )}

          {isAuthenticated && (
            <NavLink
              to="/history"
              className={({ isActive }) =>
                `ll-nav-link inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'll-nav-link-active bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`
              }
            >
              <History className="h-3.5 w-3.5 text-emerald-500" />
              History
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `ll-nav-link inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'll-nav-link-active bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`
              }
            >
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDark((prev) => !prev)}
            aria-label="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-700"
          >
            <span
              className={`inline-flex transition-transform duration-300 ease-out ${
                dark ? 'rotate-0' : 'rotate-180'
              }`}
            >
              {dark ? (
                <Sun className="h-4 w-4 text-zinc-200" />
              ) : (
                <Moon className="h-4 w-4 text-zinc-700" />
              )}
            </span>
          </button>

          <Link
            to="/scan"
            className="ll-btn-primary hidden rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-emerald-400 sm:inline-flex"
          >
            Start Scan
          </Link>

          {isAuthenticated ? (
            <div ref={dropdownRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 py-0.5 pl-0.5 pr-2 text-xs font-medium text-zinc-800 transition hover:border-emerald-500/45 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {userInitial}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-zinc-500 transition-transform duration-150 dark:text-zinc-300 ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account navigation"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                        {user?.name || 'User'}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          isAdmin
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        {isAdmin ? 'Admin' : 'Member'}
                      </span>
                    </div>
                    {user?.email && (
                      <p className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-300">
                        {user.email}
                      </p>
                    )}
                  </div>

                  <div className="p-1.5">
                    <Link
                      to="/history"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                    >
                      <History className="h-3.5 w-3.5 text-emerald-500" />
                      Scan History
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-900"
                      >
                        <Shield className="h-3.5 w-3.5 text-emerald-500" />
                        Admin Dashboard
                      </Link>
                    )}

                    <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 transition hover:bg-red-500/10 dark:text-red-400"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:border-zinc-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-400"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Sign up
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 lg:hidden dark:border-zinc-800 dark:text-zinc-200"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-3 lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {PRIMARY_LINKS.map((item) =>
              item.type === 'anchor' ? (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={(e) => handleAnchorClick(e, item.hash)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 dark:text-zinc-300"
                >
                  {item.label}
                </Link>
              ) : (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-900 dark:text-white'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              )
            )}

            <Link
              to="/scan"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-500"
            >
              Start Scan
            </Link>

            {isAuthenticated && (
              <Link
                to="/history"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200"
              >
                Scan History
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200"
              >
                Admin Dashboard
              </Link>
            )}

            <div className="mt-2 border-t border-zinc-200 pt-2 dark:border-zinc-800">
              {isAuthenticated ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 px-3 py-1.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-500">
                      {userInitial}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                        {user?.name}
                      </div>
                      <div className="text-[10px] uppercase text-zinc-500 dark:text-zinc-300">
                        {isAdmin ? 'Admin' : 'Member'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-500"
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    <LogIn className="h-4 w-4" />
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-emerald-500"
                  >
                    <UserPlus className="h-4 w-4" />
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
