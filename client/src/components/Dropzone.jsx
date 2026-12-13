import { FileArchive, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { formatBytes } from '../utils/format.js';

export default function Dropzone({ file, onFileSelect, maxMb = 20 }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList) => {
    const picked = fileList?.[0];
    if (picked) {
      onFileSelect(picked);
    }
  };

  return (
    <div>
      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
            dragging
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-slate-300 bg-slate-50 hover:border-emerald-500/60 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-emerald-500/60 dark:hover:bg-slate-900/60'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">
            Drop your <span className="font-mono text-emerald-500">.zip</span> archive here, or click to browse
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Max archive size: {maxMb} MB · Extracted safely in memory · Never written to disk
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
              <FileArchive className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                {file.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatBytes(file.size)} · Ready to scan
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFileSelect(null)}
            aria-label="Remove selected file"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
