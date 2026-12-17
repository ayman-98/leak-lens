import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '../utils/motion.js';

const INTRO_STORAGE_KEY = 'leaklens-intro-seen';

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
      // ignore storage errors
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
      const exitTimer = setTimeout(triggerExit, 1050);
      return () => clearTimeout(exitTimer);
    }

    if (phase === 'exiting') {
      const doneTimer = setTimeout(() => {
        setPhase('done');
        onFinish?.();
      }, 280);
      return () => clearTimeout(doneTimer);
    }

    return undefined;
  }, [phase, reducedMotion, onFinish]);

  if (phase === 'done') return null;

  const isExiting = phase === 'exiting';

  return (
    <div
      aria-hidden={isExiting}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black px-6 transition-opacity duration-300 ${
        isExiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <button
        type="button"
        onClick={triggerExit}
        className="absolute right-5 top-5 rounded-md border border-zinc-800 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
      >
        Skip
      </button>

      <div className="flex flex-col items-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950">
          <svg
            viewBox="0 0 64 64"
            className="h-11 w-11"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M32 6L12 14V30C12 43.2 20.5 53.9 32 58C43.5 53.9 52 43.2 52 30V14L32 6Z"
              stroke="#10b981"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="ll-intro-stroke"
            />
            <path
              d="M32 21V34M32 41.5V42"
              stroke="#fafafa"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="ll-intro-stroke-inner"
            />
          </svg>
        </div>

        <div className="mt-4 text-lg font-bold tracking-tight text-white">
          Leak<span className="text-emerald-500">Lens</span>
        </div>

        <div className="mt-5 h-0.5 w-48 overflow-hidden rounded-full bg-zinc-900">
          <div className="ll-intro-progress-fill h-full w-full bg-emerald-500" />
        </div>
      </div>
    </div>
  );
}
