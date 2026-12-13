import { FileWarning, FolderOpen } from 'lucide-react';
import { SEVERITY_ORDER, SEVERITY_STYLES } from '../utils/format.js';

export default function FileTree({ findings, selectedFile, onSelectFile }) {
  const fileMap = new Map();

  for (const f of findings) {
    if (!fileMap.has(f.file)) {
      fileMap.set(f.file, { file: f.file, count: 0, worstSeverity: f.severity });
    }
    const entry = fileMap.get(f.file);
    entry.count += 1;
    if ((SEVERITY_ORDER[f.severity] ?? 9) < (SEVERITY_ORDER[entry.worstSeverity] ?? 9)) {
      entry.worstSeverity = f.severity;
    }
  }

  const files = Array.from(fileMap.values()).sort((a, b) => a.file.localeCompare(b.file));

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <FolderOpen className="h-4 w-4 text-emerald-500" />
          Affected Files ({files.length})
        </div>
        {selectedFile && (
          <button
            type="button"
            onClick={() => onSelectFile('')}
            className="text-xs font-medium text-cyan-500 hover:underline"
          >
            Show all
          </button>
        )}
      </div>

      <ul className="max-h-[480px] space-y-1 overflow-y-auto pr-1">
        <li>
          <button
            type="button"
            onClick={() => onSelectFile('')}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
              !selectedFile
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70'
            }`}
          >
            <span>All affected files</span>
            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {findings.length}
            </span>
          </button>
        </li>

        {files.map((item) => {
          const isSelected = selectedFile === item.file;
          const dotColor = SEVERITY_STYLES[item.worstSeverity]?.dot || 'bg-slate-400';

          return (
            <li key={item.file}>
              <button
                type="button"
                onClick={() => onSelectFile(isSelected ? '' : item.file)}
                title={item.file}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  isSelected
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                  <FileWarning className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-mono">{item.file}</span>
                </span>
                <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {item.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
