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

    const checkDesktopFinePointer = () => {
      const canHover = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
      const isTouch = (navigator.maxTouchPoints || 0) > 0 && !canHover;
      setEnabled(Boolean(canHover && !isTouch && window.innerWidth >= 768));
    };

    checkDesktopFinePointer();
    window.addEventListener('resize', checkDesktopFinePointer, { passive: true });
    return () => window.removeEventListener('resize', checkDesktopFinePointer);
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled || !glowRef.current) return undefined;

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { x: target.x, y: target.y };
    let rafId = null;
    let visible = false;

    const tick = () => {
      rafId = null;
      if (document.hidden || !glowRef.current) return;

      const dx = target.x - current.x;
      const dy = target.y - current.y;
      if (Math.abs(dx) < 0.35 && Math.abs(dy) < 0.35) {
        current.x = target.x;
        current.y = target.y;
        glowRef.current.style.transform = `translate3d(${current.x - 160}px, ${current.y - 160}px, 0)`;
        return; // Stop rAF loop cleanly once pointer settles
      }

      current.x += dx * 0.22;
      current.y += dy * 0.22;
      glowRef.current.style.transform = `translate3d(${current.x - 160}px, ${current.y - 160}px, 0)`;
      rafId = requestAnimationFrame(tick);
    };

    const scheduleTick = () => {
      if (!rafId && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      if (!visible && glowRef.current) {
        visible = true;
        current.x = target.x;
        current.y = target.y;
        glowRef.current.style.opacity = '1';
      }
      scheduleTick();
    };

    const onLeave = () => {
      visible = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (glowRef.current) glowRef.current.style.opacity = '0';
    };

    const onVisibility = () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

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
          'radial-gradient(circle, rgba(16,185,129,var(--ll-cursor-glow-opacity)) 0%, transparent 65%)',
      }}
      className="pointer-events-none fixed left-0 top-0 -z-10 h-[320px] w-[320px] rounded-full transition-opacity duration-200"
    />
  );
}
