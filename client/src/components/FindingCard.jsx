import { AlertCircle, ChevronDown, ChevronUp, FileCode2, FlaskConical, Wrench } from 'lucide-react';
import { useState } from 'react';
import CodePreview from './CodePreview.jsx';
import RemediationPanel from './RemediationPanel.jsx';
import SeverityBadge from './SeverityBadge.jsx';

export default function FindingCard({ finding, defaultOpen = false }) {
  const [expanded, setExpanded] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {finding.ruleName}
            </h3>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              {finding.category}
            </span>
            {finding.inTestFile && (
              <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-600 dark:text-cyan-300">
                <FlaskConical className="h-3 w-3" />
                Test file (downgraded)
              </span>
            )}
            {finding.likelyFalsePositive && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-300">
                <AlertCircle className="h-3 w-3" />
                Likely false positive
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="break-all">
              {finding.file}:{finding.line}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-500/20 dark:text-emerald-400"
        >
          <Wrench className="h-3.5 w-3.5" />
          {expanded ? 'Hide fix' : 'How to fix'}
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="mt-3">
        <CodePreview
          line={finding.line}
          preview={finding.preview}
          maskedSecret={finding.maskedSecret}
        />
      </div>

      {expanded && <RemediationPanel remediation={finding.remediation} />}
    </div>
  );
}
