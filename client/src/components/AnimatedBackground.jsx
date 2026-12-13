import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../utils/motion.js';

function buildCircuits(width, height, isMobile) {
  const lineCount = isMobile ? 7 : 14;
  const circuits = [];

  for (let i = 0; i < lineCount; i += 1) {
    const horizontal = i % 2 === 0;
    const isCyan = i % 3 === 0;
    const points = [];

    if (horizontal) {
      const yBase = ((i + 1) / (lineCount + 1)) * height;
      const midX1 = width * (0.25 + ((i * 17) % 20) / 100);
      const midX2 = width * (0.6 + ((i * 13) % 20) / 100);
      const jog = (i % 2 === 0 ? 1 : -1) * (isMobile ? 28 : 48);

      points.push(
        { x: -40, y: yBase },
        { x: midX1, y: yBase },
        { x: midX1 + Math.abs(jog), y: yBase + jog },
        { x: midX2, y: yBase + jog },
        { x: midX2 + Math.abs(jog), y: yBase },
        { x: width + 40, y: yBase }
      );
    } else {
      const xBase = ((i + 0.5) / lineCount) * width;
      const midY1 = height * (0.22 + ((i * 19) % 25) / 100);
      const midY2 = height * (0.62 + ((i * 11) % 22) / 100);
      const jog = (i % 4 === 1 ? 1 : -1) * (isMobile ? 24 : 44);

      points.push(
        { x: xBase, y: -40 },
        { x: xBase, y: midY1 },
        { x: xBase + jog, y: midY1 + Math.abs(jog) },
        { x: xBase + jog, y: midY2 },
        { x: xBase, y: midY2 + Math.abs(jog) },
        { x: xBase, y: height + 40 }
      );
    }

    // Compute segment lengths for smooth constant-speed packet movement
    const segments = [];
    let totalLen = 0;
    for (let p = 0; p < points.length - 1; p += 1) {
      const dx = points[p + 1].x - points[p].x;
      const dy = points[p + 1].y - points[p].y;
      const len = Math.hypot(dx, dy);
      segments.push({ a: points[p], b: points[p + 1], len, start: totalLen });
      totalLen += len;
    }

    circuits.push({
      points,
      segments,
      totalLen,
      color: isCyan ? '#22d3ee' : '#10b981',
      depth: 0.35 + (i % 4) * 0.2,
      packetProgress: (i * 0.23) % 1,
      speed: (isMobile ? 0.045 : 0.065) + (i % 5) * 0.014,
    });
  }

  return circuits;
}

function pointAlongCircuit(circuit, progress) {
  const target = progress * circuit.totalLen;
  for (const seg of circuit.segments) {
    if (target <= seg.start + seg.len) {
      const localT = seg.len > 0 ? (target - seg.start) / seg.len : 0;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * localT,
        y: seg.a.y + (seg.b.y - seg.a.y) * localT,
      };
    }
  }
  return circuit.points[circuit.points.length - 1];
}

export default function AnimatedBackground() {
  const canvasRef = useRef(null);
  const orbARef = useRef(null);
  const orbBRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 768;
    let circuits = buildCircuits(width, height, isMobile);

    const mouse = { targetX: 0, targetY: 0, currentX: 0, currentY: 0 };
    let rafId = null;
    let lastTime = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      circuits = buildCircuits(width, height, isMobile);
    };

    const handleMouseMove = (e) => {
      if (isMobile || reducedMotion) return;
      mouse.targetX = (e.clientX / width - 0.5) * 2;
      mouse.targetY = (e.clientY / height - 0.5) * 2;
    };

    const drawFrame = (dt) => {
      const rootStyles = getComputedStyle(document.documentElement);
      const circuitOpacity = parseFloat(rootStyles.getPropertyValue('--ll-circuit-opacity')) || 0.4;
      const isDark = document.documentElement.classList.contains('dark');

      // Smoothly ease mouse parallax
      mouse.currentX += (mouse.targetX - mouse.currentX) * 0.06;
      mouse.currentY += (mouse.targetY - mouse.currentY) * 0.06;

      if (orbARef.current && !reducedMotion) {
        orbARef.current.style.transform = `translate3d(${mouse.currentX * -18}px, ${mouse.currentY * -14}px, 0)`;
      }
      if (orbBRef.current && !reducedMotion) {
        orbBRef.current.style.transform = `translate3d(${mouse.currentX * 22}px, ${mouse.currentY * 18}px, 0)`;
      }

      ctx.clearRect(0, 0, width, height);

      for (const circuit of circuits) {
        const offsetX = reducedMotion ? 0 : mouse.currentX * 14 * circuit.depth;
        const offsetY = reducedMotion ? 0 : mouse.currentY * 14 * circuit.depth;

        ctx.save();
        ctx.translate(offsetX, offsetY);

        // Circuit path
        ctx.beginPath();
        ctx.moveTo(circuit.points[0].x, circuit.points[0].y);
        for (let i = 1; i < circuit.points.length; i += 1) {
          ctx.lineTo(circuit.points[i].x, circuit.points[i].y);
        }
        ctx.strokeStyle = circuit.color;
        ctx.globalAlpha = circuitOpacity * (isDark ? 0.22 : 0.2);
        ctx.lineWidth = 1;
        ctx.stroke();

        // Circuit node joints
        ctx.fillStyle = circuit.color;
        ctx.globalAlpha = circuitOpacity * (isDark ? 0.35 : 0.25);
        for (let i = 1; i < circuit.points.length - 1; i += 1) {
          ctx.beginPath();
          ctx.arc(circuit.points[i].x, circuit.points[i].y, 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Data packet dot travelling along the line
        if (!reducedMotion) {
          circuit.packetProgress = (circuit.packetProgress + circuit.speed * dt) % 1;
          const pos = pointAlongCircuit(circuit, circuit.packetProgress);

          ctx.globalAlpha = circuitOpacity * (isDark ? 0.95 : 0.65);
          ctx.shadowColor = circuit.color;
          ctx.shadowBlur = isDark ? 12 : 6;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? '#ecfeff' : circuit.color;
          ctx.fill();
        }

        ctx.restore();
      }
    };

    const tick = (now) => {
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      drawFrame(dt);
      rafId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!reducedMotion) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    if (reducedMotion) {
      drawFrame(0);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Subtle perspective/coordinate grid overlay */}
      <div className="ll-bg-grid absolute inset-0" />

      {/* Drifting soft glow orbs with mouse parallax wrapper */}
      <div ref={orbARef} className="absolute -left-24 -top-24 transition-transform duration-300 ease-out">
        <div className="ll-orb-a h-[440px] w-[440px] rounded-full bg-emerald-500/40 blur-[120px]" />
      </div>

      <div ref={orbBRef} className="absolute -bottom-28 -right-24 transition-transform duration-300 ease-out">
        <div className="ll-orb-b h-[480px] w-[480px] rounded-full bg-cyan-500/35 blur-[130px]" />
      </div>

      {/* Circuit lines & data packets canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Subtle SVG noise overlay for depth */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.025] dark:opacity-[0.04]">
        <filter id="llNoiseFilter">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#llNoiseFilter)" />
      </svg>
    </div>
  );
}
