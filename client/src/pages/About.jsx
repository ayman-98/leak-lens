import { AlertTriangle, Cpu, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../utils/usePageMeta.js';

export default function About() {
  usePageMeta({
    title: 'About & Methodology',
    description:
      'How LeakLens detects exposed API keys, Git history leaks, and vulnerable packages with zero code storage.',
    path: '/about',
  });
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-500">
          Security &amp; Methodology
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
          About LeakLens
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Understanding secret leaks, how LeakLens detects them without storing your code, and how
          to prevent credential exposure in modern workflows.
        </p>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2.5 text-red-500">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
            Why Secret Leaks Are Dangerous
          </h2>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          Automated bots continuously scrape public repositories, CI logs, and client bundles for
          exposed API keys, database URLs, and private keys. Even if you delete a committed secret
          in a follow-up commit, it remains permanently accessible in Git history until the key is
          revoked and history is rewritten.
        </p>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-2.5 text-emerald-500">
          <Cpu className="h-5 w-5" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-white">How LeakLens Works</h2>
        </div>
        <ul className="mt-4 space-y-3 text-sm text-zinc-600 dark:text-zinc-300">
          <li>
            <strong className="text-zinc-900 dark:text-zinc-100">1. Signature Rules:</strong> High-precision
            regex patterns match known credential formats across cloud providers, payment gateways, AI
            APIs, messaging webhooks, databases, and cryptographic PEM blocks.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-zinc-100">2. Shannon Entropy Analysis:</strong>{' '}
            Quoted strings and assigned values (20+ chars) not caught by a named rule are evaluated
            for randomness (base64 &gt; 4.5 bits/char, hex &gt; 3.5 bits/char) to surface custom
            secrets while skipping sequential character sets.
          </li>
          <li>
            <strong className="text-zinc-900 dark:text-zinc-100">3. False-Positive Filtering:</strong>{' '}
            Skips <code className="text-emerald-500">node_modules</code>, lockfiles, binaries, placeholder
            tokens (<code className="text-emerald-500">example</code>,{' '}
            <code className="text-emerald-500">your_</code>,{' '}
            <code className="text-emerald-500">process.env</code>), and lines tagged with{' '}
            <code className="text-emerald-500">leaklens:ignore</code>. Findings inside test directories
            are flagged and downgraded by one severity level.
          </li>
        </ul>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5 text-emerald-500">
            <Lock className="h-5 w-5" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Security &amp; Privacy Guarantees
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            <li>• Archives are extracted strictly in memory (zero disk writes) and never saved in the database.</li>
            <li>• Account data (name, email, login timestamps, and salted SHA-256 IP hashes) is stored securely for registered users; scanned code is not.</li>
            <li>• Zip-Slip protection rejects path traversal and absolute entry paths.</li>
            <li>• Zip-Bomb protection caps uncompressed size, file count, and compression ratio (&gt;100:1).</li>
            <li>• GitHub fetches enforce strict HTTPS host validation (<code className="text-emerald-500">github.com</code> / <code className="text-emerald-500">codeload.github.com</code>) to block SSRF.</li>
            <li>• Raw secrets are masked immediately and never stored or logged.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5 text-emerald-500">
            <KeyRound className="h-5 w-5" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
              Secrets Management Best Practices
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            <li>• Load runtime secrets from environment variables (<code className="text-emerald-500">process.env</code>) and keep <code className="text-emerald-500">.env</code> in <code className="text-emerald-500">.gitignore</code>.</li>
            <li>• Use a secrets manager (AWS Secrets Manager, GCP Secret Manager, HashiCorp Vault, Doppler).</li>
            <li>• Install pre-commit hooks (gitleaks / pre-commit) to block secrets before commits leave your laptop.</li>
            <li>• Rotate keys periodically and scope tokens to minimum required permissions.</li>
          </ul>
        </div>
      </section>

      <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-emerald-500" />
          <div>
            <div className="text-sm font-semibold text-zinc-900 dark:text-white">
              Ready to check your project?
            </div>
            <div className="text-xs text-zinc-600 dark:text-zinc-300">
              Scan a ZIP archive, public GitHub repository, or pasted snippet in seconds.
            </div>
          </div>
        </div>
        <Link
          to="/scan"
          className="ll-btn-primary rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
        >
          Start scan
        </Link>
      </div>
    </div>
  );
}
