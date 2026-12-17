import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion, useScrollReveal } from '../utils/motion.js';

export default function TiltCard({ children, className = '', revealIndex = 0 }) {
  const spotlightRef = useRef(null);
  const rafRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const { ref: revealRef, isVisible } = useScrollReveal({ threshold: 0.1 });

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e) => {
    if (reducedMotion || document.hidden || !spotlightRef.current) return;
    if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (!spotlightRef.current) return;
      spotlightRef.current.style.opacity = '1';
      spotlightRef.current.style.background = `radial-gradient(220px circle at ${x}px ${y}px, rgba(16, 185, 129, var(--ll-spotlight-opacity)), transparent 70%)`;
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={revealRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ '--reveal-index': revealIndex }}
      className={`ll-scroll-reveal ${isVisible ? 'is-visible' : ''} ll-glass-card group relative rounded-xl border border-zinc-200 bg-white p-6 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-emerald-500/45 hover:shadow-[0_0_24px_-8px_rgba(16,185,129,0.28)] dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-emerald-500/45 ${className}`}
    >
      <div
        ref={spotlightRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
