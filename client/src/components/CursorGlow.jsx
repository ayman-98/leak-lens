import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../utils/motion.js';

export default function CursorGlow() {
  const glowRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (reducedMotion || typeof window === 'undefined') {
      setEnabled(false);
      return undefined;
    }

    const checkDesktop = () => {
      const hasFinePointer = window.matchMedia?.('(pointer: fine)').matches;
      setEnabled(Boolean(hasFinePointer && window.innerWidth >= 768));
    };

    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled || !glowRef.current) return undefined;

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { x: target.x, y: target.y };
    let rafId = null;
    let visible = false;

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible && glowRef.current) {
        visible = true;
        glowRef.current.style.opacity = '1';
      }
    };

    const onLeave = () => {
      visible = false;
      if (glowRef.current) glowRef.current.style.opacity = '0';
    };

    const tick = () => {
      if (document.hidden) return;
      current.x += (target.x - current.x) * 0.14;
      current.y += (target.y - current.y) * 0.14;
      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${current.x - 210}px, ${current.y - 210}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      style={{
        opacity: 0,
        background:
          'radial-gradient(circle, rgba(16,185,129,var(--ll-cursor-glow-opacity)) 0%, rgba(34,211,238,calc(var(--ll-cursor-glow-opacity) * 0.6)) 35%, transparent 70%)',
      }}
      className="pointer-events-none fixed left-0 top-0 -z-10 h-[420px] w-[420px] rounded-full transition-opacity duration-300"
    />
  );
}
