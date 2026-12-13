import { SEVERITY_STYLES } from '../utils/format.js';

export default function SeverityBadge({ severity = 'LOW', size = 'sm' }) {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES.LOW;
  const sizeClass = size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${sizeClass} ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {severity}
    </span>
  );
}
