import { ArrowRight, Eye, EyeOff, Info, Loader2, Lock, Mail, User, UserPlus } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { extractApiError } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getSafeNextPath } from '../utils/safeRedirect.js';
import { usePageMeta } from '../utils/usePageMeta.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Signup({ introActive = false }) {
  usePageMeta({
    title: 'Create Account',
    description: 'Create a LeakLens account to track scan history, rescans, and dismissals.',
    path: '/signup',
    noIndex: true,
  });

  const { isAuthenticated, signup } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeNext = getSafeNextPath(searchParams.get('next'));
  const loginLink = safeNext !== '/' ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={safeNext} replace />;
  }

  const validate = () => {
    const next = {};
    if (name.trim().length < 2) {
      next.name = 'Name must be at least 2 characters.';
    }
    if (!EMAIL_RE.test(email.trim())) {
      next.email = 'Please enter a valid email address.';
    }
    if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await signup({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      toast.success(`Account created! Welcome, ${user.name}.`);
      navigate(safeNext, { replace: true });
    } catch (err) {
      const msg = extractApiError(err);
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      key={introActive ? 'intro-wait' : 'signup-ready'}
      className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6"
    >
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="text-center">
          <div
            style={{ '--stagger-index': 0 }}
            className="ll-hero-stagger mx-auto inline-flex h-11 w-11 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
          >
            <UserPlus className="h-5 w-5" />
          </div>

          <h1
            style={{ '--stagger-index': 1 }}
            className="ll-hero-stagger mt-4 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white"
          >
            Create Leak<span className="text-emerald-500">Lens</span> Account
          </h1>

          <p
            style={{ '--stagger-index': 2 }}
            className="ll-hero-stagger mt-1.5 text-xs text-zinc-600 dark:text-zinc-300"
          >
            Only your profile details are stored — scanned code is never saved.
          </p>
        </div>

        {safeNext === '/scan' && (
          <div
            role="status"
            className="mt-5 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            <Info className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>Create an account to run a scan.</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{ '--stagger-index': 3 }}
          className="ll-hero-stagger mt-6 space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="signup-name"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Full Name
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((prev) => ({ ...prev, name: '' }));
                  setServerError('');
                }}
                placeholder="Jane Developer"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-4 text-sm text-zinc-900 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-white"
              />
            </div>
            {errors.name && (
              <p className="mt-1 text-xs font-medium text-red-500">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, email: '' }));
                  setServerError('');
                }}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-4 text-sm text-zinc-900 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-white"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-red-500">{errors.email}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Password (min 8 chars)
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors((prev) => ({ ...prev, password: '' }));
                  setServerError('');
                }}
                placeholder="At least 8 characters"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2.5 pl-10 pr-10 text-sm text-zinc-900 outline-none transition focus:border-emerald-500 dark:border-zinc-800 dark:bg-black dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-2.5 rounded p-1 text-zinc-400 transition hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password ? (
              <p className="mt-1 text-xs font-medium text-red-500">{errors.password}</p>
            ) : (
              <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {password.length >= 8 ? 'Length requirement met.' : `${password.length}/8 characters minimum`}
              </p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-300"
            >
              {serverError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="ll-btn-primary group flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </form>

        <div
          style={{ '--stagger-index': 4 }}
          className="ll-hero-stagger mt-6 border-t border-zinc-200 pt-5 text-center text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
        >
          <p>
            Already have an account?{' '}
            <Link to={loginLink} className="font-semibold text-emerald-500 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
