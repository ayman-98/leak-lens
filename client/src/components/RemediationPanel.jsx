import { AlertTriangle, Check, Copy, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';

const RUNTIME_AFTER_LABEL = {
  browser: 'After (Move Validation to Backend)',
  python: 'After (Python os.environ)',
  go: 'After (Go os.Getenv)',
  ruby: 'After (Ruby ENV.fetch)',
  php: 'After (PHP getenv)',
  shell: 'After (Shell Env Var)',
  node: 'After (Environment Variable)',
  env: 'After (Use .env.example)',
};

export default function RemediationPanel({ remediation }) {
  const [copiedKey, setCopiedKey] = useState('');

  if (!remediation) return null;

  const copySnippet = async (label, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      toast.success(`Copied ${label} snippet`);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      toast.error('Unable to copy to clipboard');
    }
  };

  const afterLabel =
    RUNTIME_AFTER_LABEL[remediation.runtime] || 'After (Environment Variable)';

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4 dark:bg-emerald-950/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            How to Fix This Leak
          </h4>
          {remediation.variableName && (
            <span className="rounded bg-slate-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-cyan-300">
              {remediation.variableName}
            </span>
          )}
        </div>
        {remediation.docsUrl && (
          <a
            href={remediation.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-600 hover:underline dark:text-cyan-400"
          >
            Official Key Rotation Docs
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {remediation.browserNote && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>{remediation.browserNote}</span>
        </div>
      )}

      <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
        {remediation.steps.map((step, idx) => (
          <li key={idx} className="flex gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {idx + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      {remediation.codeFix && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-rose-500/25 bg-slate-950 p-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-400">
              Before (Unsafe)
            </div>
            <pre className="overflow-x-auto font-mono text-xs text-slate-300">
              <code>{remediation.codeFix.before}</code>
            </pre>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-slate-950 p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                {afterLabel}
              </span>
              <button
                type="button"
                onClick={() => copySnippet('fixed code', remediation.codeFix.after)}
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                {copiedKey === 'fixed code' ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                Copy
              </button>
            </div>
            <pre className="overflow-x-auto font-mono text-xs text-emerald-200">
              <code>{remediation.codeFix.after}</code>
            </pre>
          </div>
        </div>
      )}

      {remediation.codeFix?.envExample && (
        <div className="rounded-lg border border-slate-200 bg-slate-100 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Add to .env.example
            </span>
            <button
              type="button"
              onClick={() => copySnippet('.env.example', remediation.codeFix.envExample)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {copiedKey === '.env.example' ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              Copy
            </button>
          </div>
          <pre className="overflow-x-auto font-mono text-xs text-slate-700 dark:text-cyan-300">
            <code>{remediation.codeFix.envExample}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
