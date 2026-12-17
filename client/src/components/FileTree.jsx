import { FileWarning, FolderOpen } from 'lucide-react';
import { memo, useMemo } from 'react';
import { SEVERITY_ORDER, SEVERITY_STYLES } from '../utils/format.js';

const FileTree = memo(function FileTree({ findings, selectedFile, onSelectFile }) {
  const { files, maxCount } = useMemo(() => {
    const fileMap = new Map();

    for (const f of findings) {
      if (!fileMap.has(f.file)) {
        fileMap.set(f.file, {
          file: f.file,
          count: 0,
          worstSeverity: f.severity,
          counts: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
        });
      }
      const entry = fileMap.get(f.file);
      entry.count += 1;
      entry.counts[f.severity] = (entry.counts[f.severity] || 0) + 1;
      if ((SEVERITY_ORDER[f.severity] ?? 9) < (SEVERITY_ORDER[entry.worstSeverity] ?? 9)) {
        entry.worstSeverity = f.severity;
      }
    }

    const sorted = Array.from(fileMap.values()).sort((a, b) => {
      const sDiff = (SEVERITY_ORDER[a.worstSeverity] ?? 9) - (SEVERITY_ORDER[b.worstSeverity] ?? 9);
      if (sDiff !== 0) return sDiff;
      return b.count - a.count || a.file.localeCompare(b.file);
    });

    const max = Math.max(1, ...sorted.map((f) => f.count));
    return { files: sorted, maxCount: max };
  }, [findings]);

  return (
    <aside className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          <FolderOpen className="h-3.5 w-3.5 text-emerald-500" />
          Per-File Breakdown ({files.length})
        </div>
        {selectedFile && (
          <button
            type="button"
            onClick={() => onSelectFile('')}
            className="text-xs font-medium text-emerald-500 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <ul className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
        <li>
          <button
            type="button"
            onClick={() => onSelectFile('')}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
              !selectedFile
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
            }`}
          >
            <span>All affected files</span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
              {findings.length}
            </span>
          </button>
        </li>

        {files.map((item) => {
          const isSelected = selectedFile === item.file;
          const dotColor = SEVERITY_STYLES[item.worstSeverity]?.dot || 'bg-zinc-400';
          const barPct = Math.round((item.count / maxCount) * 100);

          return (
            <li key={item.file}>
              <button
                type="button"
                onClick={() => onSelectFile(isSelected ? '' : item.file)}
                title={item.file}
                className={`w-full rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  isSelected
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                    <FileWarning className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="truncate font-mono">{item.file}</span>
                  </span>
                  <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {item.count}
                  </span>
                </div>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-900">
                  <div
                    className={`h-full rounded-full ${dotColor}`}
                    style={{ width: `${barPct}%`, opacity: 0.75 }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
});

export default FileTree;
