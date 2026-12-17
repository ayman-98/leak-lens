import { ArrowRight, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useMemo } from 'react';

const PRIORITY_BADGES = {
  P0: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
  P1: 'border-orange-500/30 bg-orange-500/10 text-orange-600 dark:text-orange-400',
  P2: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
};

export default function SecurityRecommendations({ findings = [], onFilterByStatus }) {
  const recommendations = useMemo(() => {
    if (!findings.length) return [];

    const items = [];
    const criticalOrHigh = findings.filter(
      (f) => f.severity === 'CRITICAL' || f.severity === 'HIGH'
    );
    const historyOnly = findings.filter((f) => f.status === 'history-only');
    const envFiles = findings.filter((f) => f.ruleId === 'committed-env-file');
    const browserFindings = findings.filter((f) => f.remediation?.runtime === 'browser');
    const dbOrGeneric = findings.filter(
      (f) =>
        f.ruleId === 'database-url' ||
        f.ruleId === 'generic-secret-assignment' ||
        f.ruleId === 'supabase-jwt-secret'
    );

    if (criticalOrHigh.length > 0) {
      const ruleNames = Array.from(new Set(criticalOrHigh.map((f) => f.ruleName)))
        .slice(0, 3)
        .join(', ');
      items.push({
        id: 'rotate-keys',
        priority: 'P0',
        title: `Rotate ${criticalOrHigh.length} critical/high-severity credential${criticalOrHigh.length === 1 ? '' : 's'} immediately`,
        detail: `Revoke and regenerate exposed keys (${ruleNames}${criticalOrHigh.length > 3 ? ', ...' : ''}) at their provider dashboards, then audit access logs.`,
      });
    }

    if (historyOnly.length > 0) {
      items.push({
        id: 'purge-history',
        priority: 'P0',
        title: `Purge ${historyOnly.length} deleted secret${historyOnly.length === 1 ? '' : 's'} still readable in Git history`,
        detail:
          'Deleting a secret in a newer commit does not remove it from older commits. Rewrite history with git filter-repo or BFG Repo-Cleaner, force-push, and instruct collaborators to re-clone.',
        actionLabel: 'Filter history-only',
        onAction: () => onFilterByStatus?.('history-only'),
      });
    }

    if (envFiles.length > 0) {
      items.push({
        id: 'gitignore-env',
        priority: 'P1',
        title: `Untrack ${envFiles.length} committed .env file${envFiles.length === 1 ? '' : 's'} and update .gitignore`,
        detail:
          'Run `git rm --cached .env`, add `.env*` (keeping `.env.example`) to `.gitignore`, and load environment values from your deployment platform.',
      });
    }

    if (browserFindings.length > 0) {
      items.push({
        id: 'move-server-side',
        priority: 'P1',
        title: `Move ${browserFindings.length} client-side credential check${browserFindings.length === 1 ? '' : 's'} to a backend API`,
        detail:
          'Environment variables bundled into HTML or frontend JS are readable by end users. Validate passwords and call key-authenticated APIs strictly on your server.',
      });
    } else if (dbOrGeneric.length > 0 || items.length === 0) {
      items.push({
        id: 'use-env-vars',
        priority: 'P1',
        title: 'Replace hardcoded credentials with environment variables or a secrets manager',
        detail:
          'Read secrets at runtime via `process.env`, `os.environ`, or `System.getenv` backed by Render/Vercel env config, AWS Secrets Manager, or Doppler.',
      });
    }

    items.push({
      id: 'pre-commit',
      priority: 'P2',
      title: 'Enable pre-commit secret scanning to block future leaks',
      detail:
        'Add a local pre-commit hook (such as gitleaks or pre-commit) and CI secret checks on pull requests so credentials are caught before reaching git history.',
    });

    return items;
  }, [findings, onFilterByStatus]);

  if (!recommendations.length) return null;

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-emerald-500" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Security Recommendations
          </h2>
        </div>
        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          Prioritized rule-based action plan
        </span>
      </div>

      <div className="space-y-3">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 sm:flex-row sm:items-start dark:border-zinc-800 dark:bg-zinc-900/40"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${PRIORITY_BADGES[rec.priority]}`}
                >
                  {rec.priority}
                </span>
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {rec.title}
                </h3>
              </div>
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {rec.detail}
              </p>
            </div>

            {rec.onAction ? (
              <button
                type="button"
                onClick={rec.onAction}
                className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-emerald-400"
              >
                {rec.actionLabel}
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <CheckCircle2 className="hidden h-4 w-4 shrink-0 text-zinc-400 sm:block" />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
