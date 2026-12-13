import { ArrowRight, Code2, Lock, Radar, ShieldCheck, UploadCloud, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TiltCard from '../components/TiltCard.jsx';
import { usePrefersReducedMotion, useScrollReveal } from '../utils/motion.js';

const STEPS = [
  {
    icon: UploadCloud,
    title: '1. Upload or Link',
    desc: 'Drop a .zip archive, paste a code snippet, or enter a public GitHub repository URL.',
  },
  {
    icon: Radar,
    title: '2. Deep In-Memory Scan',
    desc: '20+ provider regex signatures, Shannon entropy checks, and placeholder filtering run in memory.',
  },
  {
    icon: Wrench,
    title: '3. Remediate & Export',
    desc: 'Get masked previews, key-rotation steps, before/after env fixes, and PDF/JSON/MD reports.',
  },
];

const SUPPORTED_PROVIDERS = [
  'AWS IAM',
  'GitHub Tokens',
  'Stripe Keys',
  'Google / Firebase',
  'OpenAI',
  'Anthropic',
  'Slack',
  'Discord',
  'Twilio',
  'SendGrid',
  'Supabase',
  'PostgreSQL / MongoDB / Redis',
  'PEM Private Keys',
  'JWTs',
];

const TARGET_PHRASE = 'before they ship.';
const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*#$%';

export default function Home({ introActive = false }) {
  const reducedMotion = usePrefersReducedMotion();
  const [headlineAccent, setHeadlineAccent] = useState(TARGET_PHRASE);
  const { ref: providersRef, isVisible: providersVisible } = useScrollReveal({ threshold: 0.12 });

  useEffect(() => {
    if (reducedMotion || introActive) {
      setHeadlineAccent(TARGET_PHRASE);
      return undefined;
    }

    let frame = 0;
    const totalFrames = 22;
    const interval = setInterval(() => {
      frame += 1;
      const lockedCount = Math.floor((frame / totalFrames) * TARGET_PHRASE.length);
      const next = TARGET_PHRASE.split('')
        .map((ch, idx) => {
          if (ch === ' ' || ch === '.' || idx < lockedCount) return ch;
          return SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
        })
        .join('');
      setHeadlineAccent(next);

      if (frame >= totalFrames) {
        clearInterval(interval);
        setHeadlineAccent(TARGET_PHRASE);
      }
    }, 34);

    return () => clearInterval(interval);
  }, [reducedMotion, introActive]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
      {/* Hero */}
      <section className="text-center">
        <div
          style={{ '--stagger-index': 0 }}
          className="ll-hero-stagger mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-600 shadow-[0_0_20px_rgba(16,185,129,0.15)] backdrop-blur-sm dark:text-emerald-400"
        >
          <ShieldCheck className="ll-float-slow h-3.5 w-3.5" />
          Zero-storage secret leak detection
        </div>

        <h1
          style={{ '--stagger-index': 1 }}
          className="ll-hero-stagger mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white"
        >
          Catch leaked secrets{' '}
          <span className="ll-headline-glow ll-gradient-text-animated inline-block bg-clip-text text-transparent">
            {headlineAccent}
          </span>
        </h1>

        <p
          style={{ '--stagger-index': 2 }}
          className="ll-hero-stagger mx-auto mt-5 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-300"
        >
          Upload your code or paste a GitHub repo link — LeakLens tells you which secrets you&apos;re
          about to leak, and how to fix them.
        </p>

        <div
          style={{ '--stagger-index': 3 }}
          className="ll-hero-stagger mt-8 flex flex-wrap items-center justify-center gap-3.5"
        >
          <Link
            to="/scan"
            className="ll-btn-primary group inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Start scan
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          <Link
            to="/rules"
            className="ll-btn-secondary inline-flex items-center gap-2 rounded-xl border border-slate-300/90 bg-white/80 px-5 py-3 text-sm font-semibold text-slate-700 backdrop-blur-md dark:border-slate-700/90 dark:bg-slate-900/70 dark:text-slate-200"
          >
            <Code2 className="h-4 w-4 text-cyan-500" />
            What we detect
          </Link>
        </div>

        {/* Privacy note */}
        <div
          style={{ '--stagger-index': 4 }}
          className="ll-hero-stagger mx-auto mt-6 inline-flex"
        >
          <div className="ll-float-slow ll-glass-card inline-flex items-center gap-2 rounded-lg border border-slate-200/80 bg-white/75 px-4 py-2 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-300">
            <Lock className="h-3.5 w-3.5 text-emerald-500" />
            Your code is scanned in memory and never stored. Secrets are masked immediately.
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mt-16 sm:mt-20">
        <h2 className="text-center text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          How It Works
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <TiltCard key={step.title} revealIndex={idx}>
                <div className="ll-float-slow flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 ring-1 ring-emerald-500/25 transition-all duration-300 group-hover:scale-110 group-hover:rotate-6 group-hover:bg-emerald-500/25 group-hover:shadow-[0_0_18px_rgba(16,185,129,0.35)]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {step.desc}
                </p>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Supported providers strip */}
      <section
        ref={providersRef}
        style={{ '--reveal-index': 1 }}
        className={`ll-scroll-reveal ${providersVisible ? 'is-visible' : ''} ll-glass-card mt-16 rounded-2xl border border-slate-200/80 bg-white/75 p-6 text-center dark:border-slate-800/80`}
      >
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Detects Credentials &amp; Keys Across
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {SUPPORTED_PROVIDERS.map((provider) => (
            <span
              key={provider}
              className="rounded-lg border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 font-mono text-xs font-medium text-slate-700 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:text-emerald-600 hover:shadow-[0_0_14px_rgba(16,185,129,0.2)] dark:border-slate-800/90 dark:bg-slate-950/75 dark:text-slate-300 dark:hover:text-emerald-300"
            >
              {provider}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
