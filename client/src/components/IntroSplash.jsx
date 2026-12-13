import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '../utils/motion.js';

const INTRO_STORAGE_KEY = 'leaklens-intro-seen';

const FLICKER_LINES = [
  { text: 'AKIA****7XMP', top: '18%', left: '12%', delay: '0s' },
  { text: 'sk-proj-****92aF', top: '26%', right: '14%', delay: '0.25s' },
  { text: 'ghp_****Lm4Q', top: '66%', left: '16%', delay: '0.45s' },
  { text: 'postgres://user:****@db', top: '72%', right: '12%', delay: '0.15s' },
  { text: 'AIza****8kLp', top: '42%', left: '8%', delay: '0.6s' },
  { text: '-----BEGIN **** KEY-----', top: '48%', right: '8%', delay: '0.35s' },
];

export default function IntroSplash({ onFinish }) {
  const reducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState(() => {
    if (typeof window === 'undefined') return 'done';
    if (sessionStorage.getItem(INTRO_STORAGE_KEY) === '1') return 'done';
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return 'done';
    return 'playing';
  });

  const triggerExit = () => {
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors in restricted contexts
    }
    setPhase((prev) => (prev === 'playing' ? 'exiting' : prev));
  };

  useEffect(() => {
    if (reducedMotion || phase === 'done') {
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
      if (phase !== 'done') setPhase('done');
      onFinish?.();
      return undefined;
    }

    if (phase === 'playing') {
      const exitTimer = setTimeout(triggerExit, 2350);
      return () => clearTimeout(exitTimer);
    }

    if (phase === 'exiting') {
      const doneTimer = setTimeout(() => {
        setPhase('done');
        onFinish?.();
      }, 620);
      return () => clearTimeout(doneTimer);
    }

    return undefined;
  }, [phase, reducedMotion, onFinish]);

  if (phase === 'done') return null;

  const isExiting = phase === 'exiting';

  return (
    <div
      aria-hidden={isExiting}
      className={`fixed inset-0 z-50 overflow-hidden ${isExiting ? 'pointer-events-none' : ''}`}
    >
      {/* Top Split Panel */}
      <div
        className={`absolute inset-x-0 top-0 h-1/2 bg-slate-950 transition-transform duration-600 ease-[cubic-bezier(0.77,0,0.175,1)] ${
          isExiting ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div
          className={`absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-400 to-transparent transition-opacity duration-300 ${
            isExiting ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Bottom Split Panel */}
      <div
        className={`absolute inset-x-0 bottom-0 h-1/2 bg-slate-950 transition-transform duration-600 ease-[cubic-bezier(0.77,0,0.175,1)] ${
          isExiting ? 'translate-y-full' : 'translate-y-0'
        }`}
      >
        <div
          className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent transition-opacity duration-300 ${
            isExiting ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>

      {/* Center Content Overlay */}
      <div
        className={`relative z-10 flex h-full w-full flex-col items-center justify-center px-6 transition-all duration-350 ${
          isExiting ? 'scale-105 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        {/* Subtle flickering masked snippets */}
        <div className="pointer-events-none absolute inset-0 hidden overflow-hidden sm:block">
          {FLICKER_LINES.map((item) => (
            <span
              key={item.text}
              style={{
                top: item.top,
                left: item.left,
                right: item.right,
                animationDelay: item.delay,
              }}
              className="ll-intro-flicker absolute font-mono text-xs tracking-wider text-emerald-400/50"
            >
              {item.text}
            </span>
          ))}
        </div>

        {/* Skip button */}
        <button
          type="button"
          onClick={triggerExit}
          className="absolute right-5 top-5 rounded-lg border border-slate-800 bg-slate-900/80 px-3.5 py-1.5 font-mono text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
        >
          Skip
        </button>

        {/* Self-drawing LeakLens Shield + Scan Sweep */}
        <div className="relative flex flex-col items-center">
          <div className="ll-intro-shield-wrap relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-3xl border border-emerald-500/20 bg-slate-900/50 backdrop-blur-md">
            <svg
              viewBox="0 0 64 64"
              className="h-16 w-16"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="llIntroGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>
              {/* Shield outline */}
              <path
                d="M32 6L12 14V30C12 43.2 20.5 53.9 32 58C43.5 53.9 52 43.2 52 30V14L32 6Z"
                stroke="url(#llIntroGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="ll-intro-stroke"
              />
              {/* Inner lens / alert stem */}
              <path
                d="M32 21V34M32 41.5V42"
                stroke="#22d3ee"
                strokeWidth="3.5"
                strokeLinecap="round"
                className="ll-intro-stroke-inner"
              />
            </svg>

            {/* Fast scanning sweep laser line */}
            <div className="ll-intro-sweep-bar pointer-events-none absolute inset-x-2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-cyan-300 to-transparent shadow-[0_0_16px_4px_rgba(34,211,238,0.65)]" />
          </div>

          <div className="mt-5 text-xl font-bold tracking-tight text-white">
            Leak<span className="text-emerald-400">Lens</span>
          </div>
        </div>

        {/* Bottom Scanning Progress */}
        <div className="absolute bottom-12 flex w-64 flex-col items-center gap-2.5 sm:w-72">
          <div className="font-mono text-xs tracking-widest text-emerald-300/90 uppercase">
            Scanning for secrets...
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div className="ll-intro-progress-fill h-full w-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
