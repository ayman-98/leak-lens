import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  EyeOff,
  FileSpreadsheet,
  FileText,
  GitCommitHorizontal,
  GitCompare,
  Lock,
  Package,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useScrollReveal } from '../utils/motion.js';

const FEATURES = [
  {
    icon: Radar,
    title: 'Secret Detection Engine',
    desc: 'Detects 20+ provider key signatures plus high-entropy tokens, PEM blocks, and database URIs with inline suppression support.',
  },
  {
    icon: GitCommitHorizontal,
    title: 'Git History Scanning',
    desc: 'Optional bare-clone diff scan inspects up to 500 commits so secrets removed later are never forgotten in commit history.',
  },
  {
    icon: Package,
    title: 'OSV Dependency CVEs',
    desc: 'Parses package.json, package-lock.json, requirements.txt, and pom.xml against OSV.dev using package names and versions only.',
  },
  {
    icon: GitCompare,
    title: 'Rescan Comparison',
    desc: 'Compares non-reversible HMAC-SHA256 fingerprints across runs to spotlight New, Resolved, Unchanged findings, and Risk Score delta.',
  },
  {
    icon: Wrench,
    title: 'Language-Aware Fix Guides',
    desc: 'Generates tailored before/after environment variable examples for Node.js, Python, Java, browser HTML, and .env templates.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Audit-Ready Reports',
    desc: 'Export masked findings and dependency vulnerabilities to PDF, JSON, Markdown, or formula-injection-safe CSV spreadsheets.',
  },
];

const SUPPORTED_PROVIDERS = [
  'AWS IAM',
  'GitHub Tokens',
  'Anthropic API Keys',
  'OpenAI API Keys',
  'Stripe Keys',
  'Google / Firebase',
  'Slack Tokens & Webhooks',
  'Discord Webhooks',
  'Twilio',
  'SendGrid',
  'Supabase',
  'PostgreSQL / MongoDB / Redis',
  'PEM Private Keys',
  'JWT Secrets',
  'Generic High-Entropy Secrets',
];

const SECURITY_PILLARS = [
  {
    icon: Lock,
    title: 'Zero Code Stored',
    desc: 'Uploaded archives and fetched repositories are extracted strictly in memory and discarded immediately after scanning completes.',
  },
  {
    icon: EyeOff,
    title: 'Immediate Secret Masking',
    desc: 'Matched credentials are redacted before reaching reports, logs, or dashboards. Fingerprints use one-way HMAC-SHA256 hashes.',
  },
  {
    icon: Clock,
    title: '30-Minute Auto-Deletion',
    desc: 'In-memory full interactive reports and export buffers expire automatically after 30 minutes via background eviction.',
  },
];

const FAQS = [
  {
    q: 'Does LeakLens store my source code or raw secrets?',
    a: 'No. Files and repositories are processed strictly in memory and never written to disk or persisted in a database. Raw matched credentials are masked immediately before building results.',
  },
  {
    q: 'What happens to scan reports after 30 minutes?',
    a: 'Full interactive scan reports expire automatically from server memory after 30 minutes. Signed-in users retain scan history summaries, non-reversible HMAC-SHA256 fingerprints for rescan deltas, and masked previews only.',
  },
  {
    q: 'How does Git history scanning detect deleted keys?',
    a: 'When enabled on the GitHub tab, LeakLens performs a temporary bare clone with hooks disabled, streams git log diffs with strict commit/size caps, alerts on deleted keys still readable in commits, and deletes the temp directory in a finally block.',
  },
  {
    q: 'What data does dependency scanning send to OSV.dev?',
    a: 'Only package name, ecosystem (npm, PyPI, Maven), and version string extracted from manifests. Source files, environment variables, and secret findings are never transmitted externally.',
  },
  {
    q: 'Can I dismiss false positives or accepted risks?',
    a: 'Yes. Signed-in users can mark any finding as False Positive or Accepted Risk with an optional reason comment scoped per project, hide dismissed items from the Risk Score by default, and restore them anytime.',
  },
  {
    q: 'Can teams scan without creating an account?',
    a: 'Account requirements are configurable via REQUIRE_LOGIN in the client config. When disabled, guests can scan with per-session guest ownership tokens; when enabled, login protects scanner access while public docs remain accessible.',
  },
];

export default function LandingSections({ targetHash = '' }) {
  const { ref: featuresRef, isVisible: featuresVisible } = useScrollReveal({ threshold: 0.06 });
  const { ref: previewRef, isVisible: previewVisible } = useScrollReveal({ threshold: 0.06 });
  const { ref: providersRef, isVisible: providersVisible } = useScrollReveal({ threshold: 0.08 });
  const { ref: securityRef, isVisible: securityVisible } = useScrollReveal({ threshold: 0.08 });
  const { ref: faqRef, isVisible: faqVisible } = useScrollReveal({ threshold: 0.08 });
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  useEffect(() => {
    if (!targetHash) return;
    const id = targetHash.replace(/^#/, '');
    if (!id) return;
    const el = document.getElementById(id);
    if (el) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }, [targetHash]);

  return (
    <>
      {/* Features Grid */}
      <section
        id="features"
        ref={featuresRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${featuresVisible ? 'is-visible' : ''} scroll-mt-20 mt-20 sm:mt-24`}
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Capabilities
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Built for Complete Pre-Ship Verification
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-300">
            Combine signature matching, historical diff inspection, dependency CVE checks, and
            structured exports in a single workflow.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <article
                key={feat.title}
                className="rounded-xl border border-zinc-200 bg-white p-6 transition duration-150 hover:border-emerald-500/40 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {feat.desc}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Product Preview Section */}
      <section
        id="preview"
        ref={previewRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${previewVisible ? 'is-visible' : ''} scroll-mt-20 mt-20 sm:mt-24`}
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

        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_0_50px_-18px_rgba(16,185,129,0.22)] dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex items-center gap-2" aria-hidden="true">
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

            <div className="grid gap-4 lg:grid-cols-12">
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

      {/* What we detect */}
      <section
        id="what-we-detect"
        ref={providersRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${providersVisible ? 'is-visible' : ''} scroll-mt-20 mt-20 rounded-xl border border-zinc-200 bg-white p-6 text-center sm:p-8 dark:border-zinc-800 dark:bg-zinc-950`}
      >
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
          What We Detect
        </p>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-white">
          Credentials, Private Keys &amp; Package Vulnerabilities
        </h2>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {SUPPORTED_PROVIDERS.map((provider) => (
            <span
              key={provider}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-black dark:text-zinc-200 dark:hover:border-zinc-700"
            >
              {provider}
            </span>
          ))}
        </div>
        <div className="mt-5">
          <Link
            to="/rules"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Browse full signature catalog
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* Privacy & Security */}
      <section
        id="security"
        ref={securityRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${securityVisible ? 'is-visible' : ''} scroll-mt-20 mt-20 sm:mt-24`}
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Privacy &amp; Security Architecture
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Designed Around Zero Code Storage
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-300">
            Security tools should never become a second place where your secrets live.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {SECURITY_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {pillar.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section
        id="faq"
        ref={faqRef}
        style={{ '--reveal-index': 0 }}
        className={`ll-scroll-reveal ${faqVisible ? 'is-visible' : ''} scroll-mt-20 mt-20 sm:mt-24`}
      >
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            FAQ
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mx-auto mt-8 max-w-3xl space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-zinc-900 transition hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 dark:text-zinc-300 ${
                      isOpen ? 'rotate-180 text-emerald-500' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div
                    id={panelId}
                    className="border-t border-zinc-200 px-5 py-3.5 text-sm leading-relaxed text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
                  >
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mt-20 rounded-2xl border border-emerald-500/30 bg-white p-8 text-center shadow-[0_0_50px_-20px_rgba(16,185,129,0.22)] sm:p-12 dark:bg-zinc-950">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          Ready in seconds
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          Catch Exposed Credentials Before Your Next Push
        </h2>
        <p className="mx-auto mt-2.5 max-w-xl text-sm text-zinc-600 dark:text-zinc-300">
          Upload a ZIP archive, scan a public GitHub repository with optional commit history, or
          check dependencies right from your browser.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/scan"
            className="ll-btn-primary inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-black hover:bg-emerald-400"
          >
            Start scanning now
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/about"
            className="ll-btn-secondary inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-zinc-50 px-5 py-3 text-sm font-semibold text-zinc-800 dark:border-zinc-800 dark:bg-black dark:text-zinc-200"
          >
            Read security methodology
          </Link>
        </div>
      </section>
    </>
  );
}
