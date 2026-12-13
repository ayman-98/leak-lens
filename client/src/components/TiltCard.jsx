import { useRef } from 'react';
import { usePrefersReducedMotion, useScrollReveal } from '../utils/motion.js';

export default function TiltCard({ children, className = '', revealIndex = 0 }) {
  const cardRef = useRef(null);
  const spotlightRef = useRef(null);
  const borderGlowRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const { ref: revealRef, isVisible } = useScrollReveal({ threshold: 0.12 });

  const setRefs = (node) => {
    cardRef.current = node;
    revealRef.current = node;
  };

  const handleMouseMove = (e) => {
    if (reducedMotion || !cardRef.current) return;
    if (window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;

    const rect = cardRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = x / rect.width;
    const py = y / rect.height;

    const maxTilt = 7;
    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);

    cardRef.current.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -4px, 0)`;

    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '1';
      spotlightRef.current.style.background = `radial-gradient(280px circle at ${x}px ${y}px, rgba(16, 185, 129, var(--ll-spotlight-opacity)), rgba(34, 211, 238, calc(var(--ll-spotlight-opacity) * 0.45)) 45%, transparent 75%)`;
    }

    if (borderGlowRef.current) {
      borderGlowRef.current.style.opacity = '1';
      borderGlowRef.current.style.background = `radial-gradient(220px circle at ${x}px ${y}px, rgba(34, 211, 238, 0.75), rgba(16, 185, 129, 0.45) 45%, transparent 75%)`;
    }
  };

  const handleMouseLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = '';
    }
    if (spotlightRef.current) {
      spotlightRef.current.style.opacity = '0';
    }
    if (borderGlowRef.current) {
      borderGlowRef.current.style.opacity = '0';
    }
  };

  return (
    <div
      ref={setRefs}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ '--reveal-index': revealIndex }}
      className={`ll-scroll-reveal ${isVisible ? 'is-visible' : ''} ll-glass-card group relative rounded-xl border border-slate-200/90 bg-white/80 p-6 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:border-emerald-500/40 hover:shadow-xl hover:shadow-emerald-500/10 dark:border-slate-800/90 dark:hover:shadow-emerald-500/15 ${className}`}
    >
      {/* Mouse-following glowing border ring */}
      <div
        ref={borderGlowRef}
        aria-hidden="true"
        style={{
          opacity: 0,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          padding: '1px',
        }}
        className="pointer-events-none absolute -inset-px rounded-xl transition-opacity duration-300"
      />

      {/* Mouse-following soft surface spotlight */}
      <div
        ref={spotlightRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-300"
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
}
