export const SEVERITY_ORDER = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export const SEVERITY_STYLES = {
  CRITICAL: {
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300',
    dot: 'bg-rose-500',
    text: 'text-rose-500 dark:text-rose-400',
  },
  HIGH: {
    badge: 'bg-orange-500/15 text-orange-500 border-orange-500/30 dark:text-orange-300',
    dot: 'bg-orange-500',
    text: 'text-orange-500 dark:text-orange-400',
  },
  MEDIUM: {
    badge: 'bg-amber-500/15 text-amber-600 border-amber-500/30 dark:text-amber-300',
    dot: 'bg-amber-500',
    text: 'text-amber-500 dark:text-amber-400',
  },
  LOW: {
    badge: 'bg-cyan-500/15 text-cyan-600 border-cyan-500/30 dark:text-cyan-300',
    dot: 'bg-cyan-500',
    text: 'text-cyan-500 dark:text-cyan-400',
  },
};

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatDuration(ms) {
  if (!Number.isFinite(ms)) return '0 ms';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatTimestamp(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString();
  } catch {
    return isoString;
  }
}
