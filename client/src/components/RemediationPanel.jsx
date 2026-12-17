import { AlertTriangle, Check, Copy, ExternalLink, History, ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

const LANGUAGE_TABS = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
];

function resolveInitialLanguage(runtime) {
  if (runtime === 'python') return 'python';
  if (runtime === 'java') return 'java';
  return 'javascript';
}

export default function RemediationPanel({ remediation }) {
  const [copiedKey, setCopiedKey] = useState('');
  const [selectedLang, setSelectedLang] = useState(() =>
    resolveInitialLanguage(remediation?.runtime)
  );

  useEffect(() => {
    setSelectedLang(resolveInitialLanguage(remediation?.runtime));
  }, [remediation?.runtime, remediation?.variableName]);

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

  const activeExample =
    remediation.languageExamples?.[selectedLang] || remediation.codeFix;

  return (
    <div className="space-y-4">
      {remediation.whyDangerous && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <ShieldAlert className="h-3.5 w-3.5 text-red-500" />
            Why It&apos;s Dangerous
          </div>
          <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
            {remediation.whyDangerous}
          </p>
        </div>
      )}

      {remediation.historyWarning && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed text-red-700 dark:text-red-200">
          <History className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <span>{remediation.historyWarning}</span>
        </div>
      )}

      {remediation.browserNote && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>{remediation.browserNote}</span>
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Recommended Fix
            </h4>
            {remediation.variableName && (
              <span className="rounded border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                {remediation.variableName}
              </span>
            )}
          </div>
          {remediation.docsUrl && (
            <a
              href={remediation.docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Provider Docs
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <ol className="space-y-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          {remediation.steps.map((step, idx) => (
            <li key={idx} className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                {idx + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {remediation.historyCommands && (
        <div className="space-y-2.5">
          {[
            {
              key: 'git filter-repo',
              label: 'Purge with git filter-repo',
              cmd: remediation.historyCommands.filterRepo,
            },
            {
              key: 'BFG Repo-Cleaner',
              label: 'Purge with BFG Repo-Cleaner',
              cmd: remediation.historyCommands.bfg,
            },
            {
              key: 'Force-push',
              label: 'Force-push & notify collaborators',
              cmd: remediation.historyCommands.forcePush,
            },
          ].map((item) => (
            <div
              key={item.key}
              className="rounded-lg border border-zinc-800 bg-black p-3"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-red-400">
                  {item.label}
                </span>
                <button
                  type="button"
                  onClick={() => copySnippet(item.key, item.cmd)}
                  className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-900 hover:text-white"
                >
                  {copiedKey === item.key ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
              </div>
              <pre className="overflow-x-auto font-mono text-xs text-zinc-200">
                <code>{item.cmd}</code>
              </pre>
            </div>
          ))}
        </div>
      )}

      {activeExample && (
        <div className="space-y-3">
          {remediation.languageExamples && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Before / After Code Example
              </span>
              <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                {LANGUAGE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedLang(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                      selectedLang === tab.id
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-emerald-400'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-red-500/25 bg-black p-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-400">
                Before (Unsafe)
              </div>
              <pre className="overflow-x-auto font-mono text-xs text-zinc-300">
                <code>{activeExample.before}</code>
              </pre>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-black p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  After (Secure)
                </span>
                <button
                  type="button"
                  onClick={() => copySnippet('fixed code', activeExample.after)}
                  className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-900 hover:text-white"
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
                <code>{activeExample.after}</code>
              </pre>
            </div>
          </div>
        </div>
      )}

      {remediation.codeFix?.envExample && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-black">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Add to .env.example
            </span>
            <button
              type="button"
              onClick={() => copySnippet('.env.example', remediation.codeFix.envExample)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
            >
              {copiedKey === '.env.example' ? (
                <Check className="h-3 w-3 text-emerald-500" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              Copy
            </button>
          </div>
          <pre className="overflow-x-auto font-mono text-xs text-zinc-700 dark:text-emerald-300">
            <code>{remediation.codeFix.envExample}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
