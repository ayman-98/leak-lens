import { usePrefersReducedMotion } from '../utils/motion.js';

export default function AnimatedBackground() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Architectural grid slightly stronger near top, fading out smoothly down the page */}
      <div
        className="ll-bg-grid absolute inset-0"
        style={{
          maskImage:
            'radial-gradient(ellipse 90% 65% at 50% 0%, #000 18%, rgba(0,0,0,0.45) 52%, transparent 92%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 90% 65% at 50% 0%, #000 18%, rgba(0,0,0,0.45) 52%, transparent 92%)',
        }}
      />

      {/* Lightweight radial-gradient emerald horizon wash (avoids CSS blur filter readbacks) */}
      {!reducedMotion && (
        <div
          className="ll-glow-breathe absolute inset-x-0 top-0 h-[360px]"
          style={{
            background:
              'radial-gradient(ellipse 65% 75% at 50% -10%, rgba(16, 185, 129, var(--ll-glow-intensity)) 0%, rgba(6, 182, 212, 0.04) 45%, transparent 76%)',
          }}
        />
      )}
    </div>
  );
}
