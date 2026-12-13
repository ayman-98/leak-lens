export default function CodePreview({ line = 1, preview = '', maskedSecret = '' }) {
  const renderHighlighted = () => {
    if (!maskedSecret || !preview.includes(maskedSecret)) {
      return <span>{preview}</span>;
    }

    const parts = preview.split(maskedSecret);
    return parts.map((part, idx) => (
      <span key={idx}>
        {part}
        {idx < parts.length - 1 && (
          <mark className="rounded bg-rose-500/20 px-1 py-0.5 font-semibold text-rose-600 ring-1 ring-rose-500/40 dark:bg-rose-500/25 dark:text-rose-300">
            {maskedSecret}
          </mark>
        )}
      </span>
    ));
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs dark:border-slate-800 dark:bg-slate-950">
      <div className="flex items-stretch">
        <span className="select-none border-r border-slate-200 bg-slate-100 px-3 py-2.5 text-right text-slate-500 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-500">
          {line}
        </span>
        <pre className="flex-1 overflow-x-auto px-3.5 py-2.5 text-slate-800 dark:text-slate-200">
          <code>{renderHighlighted()}</code>
        </pre>
      </div>
    </div>
  );
}
