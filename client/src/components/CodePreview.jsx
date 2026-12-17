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
          <mark className="rounded bg-red-500/15 px-1 py-0.5 font-semibold text-red-600 ring-1 ring-red-500/35 dark:bg-red-500/20 dark:text-red-300">
            {maskedSecret}
          </mark>
        )}
      </span>
    ));
  };

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-50 font-mono text-xs dark:border-zinc-800 dark:bg-black">
      <div className="flex items-stretch">
        <span className="select-none border-r border-zinc-200 bg-zinc-100 px-3 py-2 text-right text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500">
          {line}
        </span>
        <pre className="flex-1 overflow-x-auto px-3.5 py-2 text-zinc-800 dark:text-zinc-200">
          <code>{renderHighlighted()}</code>
        </pre>
      </div>
    </div>
  );
}
