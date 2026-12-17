import {
  ArrowRight,
  CheckCircle2,
  Code2,
  FileText,
  GitCommitHorizontal,
  Lock,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UploadCloud,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import TiltCard from '../components/TiltCard.jsx';
import { useScrollReveal } from '../utils/motion.js';

const HERO_STATS = [
  { label: '20+ detection rules' },
  { label: 'Zero code stored' },
  { label: 'PDF, JSON and CSV reports' },
  { label: 'Git history scanning' },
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

export default function Home() {
  const { ref: previewRef, isVisible: previewVisible } = useScrollReveal({ threshold: 0.08 });
  const { ref: providersRef, isVisible: providersVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
      {/* Hero */}
      <section className="relative text-center">
        {/* Subtle static/opacity radial emerald glow behind headline */}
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

        {/* Capabilities / Stats strip */}
        <div
          style={{ '--stagger-index': 4 }}
          className="ll-hero-stagger mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-2.5"
        >
          {HERO_STATS.map((item) => (
            <span
              key={item.label}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {item.label}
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

      {/* Product Preview Section */}
      <section
        ref={previewRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${previewVisible ? 'is-visible' : ''} mt-16 sm:mt-20`}
      >
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Live Output Preview
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Actionable Findings, Masked by Default
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-300">
            Every alert includes severity scoring, commit history context, masked secret previews,
            and language-aware remediation guides.
          </p>
        </div>

        {/* Browser-style Frame (Static mock data only) */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_0_50px_-18px_rgba(16,185,129,0.22)] dark:border-zinc-800 dark:bg-zinc-950">
          {/* Browser chrome bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500/75" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500/75" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/75" />
            </div>
            <div className="rounded-md border border-zinc-200 bg-white px-3 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-black dark:text-zinc-300">
              leaklens.app/results/sample-report
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <Lock className="h-3 w-3" />
              Masked preview
            </span>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {/* Mock Risk Gauge + Severity Summary Bar */}
            <div className="grid gap-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:grid-cols-12 sm:items-center dark:border-zinc-800 dark:bg-black/70">
              <div className="flex items-center gap-4 sm:col-span-5">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 border-red-500/80 bg-red-500/10">
                  <span className="text-lg font-extrabold leading-none text-red-500">68</span>
                  <span className="text-[9px] font-semibold uppercase text-zinc-500 dark:text-zinc-300">
                    / 100
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-zinc-900 dark:text-white">
                      High Risk
                    </span>
                    <span className="rounded bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-500">
                      Sample Report
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                    acme/checkout-api · 42 files scanned
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:col-span-7">
                {[
                  { label: 'CRITICAL', count: 1, cls: 'text-red-500 border-red-500/30 bg-red-500/10' },
                  {
                    label: 'HIGH',
                    count: 2,
                    cls: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
                  },
                  {
                    label: 'MEDIUM',
                    count: 1,
                    cls: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
                  },
                  { label: 'LOW', count: 0, cls: 'text-blue-400 border-blue-500/30 bg-blue-500/10' },
                ].map((sev) => (
                  <div
                    key={sev.label}
                    className={`rounded-lg border px-2.5 py-2 text-center ${sev.cls}`}
                  >
                    <div className="text-base font-bold tabular-nums">{sev.count}</div>
                    <div className="text-[10px] font-semibold tracking-wider">{sev.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mock Finding Card + How to Fix Panel */}
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Masked Finding */}
              <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 lg:col-span-6 dark:border-zinc-800 dark:bg-black/70">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-red-500">
                      CRITICAL
                    </span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      AWS Access Key ID
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-600 dark:text-amber-300">
                    <GitCommitHorizontal className="h-3 w-3" />
                    7d3c1a9
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono text-xs text-zinc-600 dark:text-zinc-300">
                  <FileText className="h-3.5 w-3.5 text-zinc-400" />
                  <span>server/config/aws.js:14</span>
                </div>

                <div className="rounded-lg border border-zinc-200 bg-white p-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-zinc-500 dark:text-zinc-400">
                    13 | export const s3ClientConfig = &#123;
                  </div>
                  <div className="text-red-600 dark:text-red-400">
                    14 | &nbsp;&nbsp;accessKeyId: &quot;AKIA****MPLE&quot;,
                  </div>
                  <div className="text-zinc-500 dark:text-zinc-400">
                    15 | &nbsp;&nbsp;region: &quot;us-east-1&quot;,
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>Value masked immediately in memory; raw credential discarded.</span>
                </div>
              </div>

              {/* How to Fix Preview */}
              <div className="space-y-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.03] p-4 lg:col-span-6">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                    <Terminal className="h-4 w-4 text-emerald-500" />
                    <span>How to Fix</span>
                  </div>
                  <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Node.js / Env Var
                  </span>
                </div>

                <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="text-red-500">- accessKeyId: &quot;AKIA****MPLE&quot;</div>
                  <div className="text-emerald-500">
                    + accessKeyId: process.env.AWS_ACCESS_KEY_ID
                  </div>
                </div>

                <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>Revoke the exposed IAM key in AWS Console immediately.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>
                      Add <code className="font-mono text-emerald-500">AWS_ACCESS_KEY_ID</code> to{' '}
                      <code className="font-mono">.env.example</code> and keep{' '}
                      <code className="font-mono">.env</code> gitignored.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>Audit CloudTrail logs and purge commit history if pushed.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mt-16 sm:mt-20">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            How It Works
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Scan, Isolate, and Fix in Minutes
          </h2>
        </div>

        <div className="relative mt-8">
          {/* Desktop step connector hairline */}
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

      {/* Supported providers strip */}
      <section
        ref={providersRef}
        style={{ '--reveal-index': 1 }}
        className={`ll-scroll-reveal ${providersVisible ? 'is-visible' : ''} mt-16 rounded-xl border border-zinc-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-950`}
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-zinc-600 dark:text-zinc-300">
          Detects Credentials &amp; Keys Across
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {SUPPORTED_PROVIDERS.map((provider) => (
            <span
              key={provider}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-black dark:text-zinc-200 dark:hover:border-zinc-700"
            >
              {provider}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
