import { ArrowRight, Code2, Lock, Radar, ShieldCheck, UploadCloud, Wrench } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import TiltCard from '../components/TiltCard.jsx';
import { usePageMeta } from '../utils/usePageMeta.js';

const LandingSections = lazy(() => import('../components/LandingSections.jsx'));

const HERO_STATS = [
  '20+ detection rules',
  'Zero code stored',
  'Git history scanning',
  'PDF, JSON and CSV reports',
];

const STEPS = [
  {
    num: '01',
    icon: UploadCloud,
    title: 'Upload or Link',
    desc: 'Drop a .zip archive, paste a code snippet, or enter a public GitHub repository URL.',
  },
  {
    num: '02',
    icon: Radar,
    title: 'Deep In-Memory Scan',
    desc: '20+ provider regex signatures, Shannon entropy checks, and OSV dependency lookups run in memory.',
  },
  {
    num: '03',
    icon: Wrench,
    title: 'Remediate & Export',
    desc: 'Get masked previews, key-rotation steps, env fixes, and PDF/JSON/CSV/Markdown reports.',
  },
];

const SOFTWARE_SCHEMA = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'LeakLens',
  applicationCategory: 'SecurityApplication',
  operatingSystem: 'Web',
  description:
    'Zero-storage secret leak detection and OSV.dev dependency vulnerability scanner for source code, ZIP archives, and GitHub repositories.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
  featureList: [
    '20+ secret detection rules and Shannon entropy analysis',
    'Git commit history scanning for deleted secrets',
    'OSV.dev dependency vulnerability lookup',
    'Rescan comparison and false-positive management',
    'PDF, JSON, Markdown, and formula-safe CSV reports',
  ],
});

export default function Home() {
  const location = useLocation();

  usePageMeta({
    title: 'LeakLens — Zero-Storage Secret Leak & Dependency Scanner',
    description:
      'Catch leaked API keys, credentials, Git commit history secrets, and vulnerable packages before they ship without storing source code.',
    path: '/',
  });

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace(/^#/, '');
    const el = document.getElementById(id);
    if (el) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }, [location.hash]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
      <script type="application/ld+json">{SOFTWARE_SCHEMA}</script>

      {/* Hero */}
      <section className="relative text-center">
        <div
          aria-hidden="true"
          className="ll-glow-breathe pointer-events-none absolute -top-12 left-1/2 -z-10 h-64 w-full max-w-2xl -translate-x-1/2"
          style={{
            background:
              'radial-gradient(ellipse 65% 58% at 50% 48%, rgba(16, 185, 129, 0.16) 0%, rgba(6, 182, 212, 0.06) 45%, transparent 74%)',
          }}
        />

        <div
          style={{ '--stagger-index': 0 }}
          className="ll-hero-stagger mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Zero-storage secret leak detection
        </div>

        <h1
          style={{ '--stagger-index': 1 }}
          className="ll-hero-stagger mx-auto mt-6 max-w-3xl text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl dark:text-white"
        >
          Catch leaked secrets{' '}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            before they ship.
          </span>
        </h1>

        <p
          style={{ '--stagger-index': 2 }}
          className="ll-hero-stagger mx-auto mt-5 max-w-2xl text-base text-zinc-600 sm:text-lg dark:text-zinc-300"
        >
          Upload your code or paste a GitHub repo link — LeakLens tells you which secrets you&apos;re
          about to leak, and how to fix them.
        </p>

        <div
          style={{ '--stagger-index': 3 }}
          className="ll-hero-stagger mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            to="/scan"
            className="ll-btn-primary group inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-black hover:bg-emerald-400"
          >
            Start scan
            <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>

          <Link
            to="/rules"
            className="ll-btn-secondary inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-3 text-sm font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Code2 className="h-4 w-4 text-emerald-500" />
            What we detect
          </Link>
        </div>

        {/* Stats strip */}
        <div
          style={{ '--stagger-index': 4 }}
          className="ll-hero-stagger mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-2.5"
        >
          {HERO_STATS.map((label) => (
            <span
              key={label}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {label}
            </span>
          ))}
        </div>

        {/* Privacy note */}
        <div
          style={{ '--stagger-index': 5 }}
          className="ll-hero-stagger mx-auto mt-5 inline-flex"
        >
          <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>
              Account data (name, email, login times) is stored securely; scanned code and secrets are
              never stored.
            </span>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 mt-16 sm:mt-20">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            How It Works
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Scan, Isolate, and Fix in Minutes
          </h2>
        </div>

        <div className="relative mt-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[16%] right-[16%] top-11 hidden h-px bg-gradient-to-r from-emerald-500/20 via-emerald-500/50 to-cyan-500/25 md:block"
          />

          <div className="relative z-10 grid gap-5 md:grid-cols-3">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <TiltCard key={step.title} revealIndex={idx}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-emerald-500/30 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-600 dark:bg-black dark:text-emerald-400">
                      STEP {step.num}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {step.desc}
                  </p>
                </TiltCard>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lazy-loaded below-the-fold sections */}
      <Suspense fallback={null}>
        <LandingSections targetHash={location.hash} />
      </Suspense>
    </div>
  );
}
