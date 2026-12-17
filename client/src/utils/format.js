export const SEVERITY_ORDER = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

export const SEVERITY_STYLES = {
  CRITICAL: {
    badge: 'bg-red-500/10 text-red-600 border-red-500/30 dark:bg-red-500/15 dark:text-red-400',
    dot: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
    hex: '#ef4444',
  },
  HIGH: {
    badge: 'bg-orange-500/10 text-orange-600 border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-400',
    dot: 'bg-orange-500',
    text: 'text-orange-600 dark:text-orange-400',
    hex: '#f97316',
  },
  MEDIUM: {
    badge: 'bg-amber-500/10 text-amber-700 border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400',
    dot: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
    hex: '#f59e0b',
  },
  LOW: {
    badge: 'bg-blue-500/10 text-blue-600 border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-400',
    dot: 'bg-blue-500',
    text: 'text-blue-600 dark:text-blue-400',
    hex: '#3b82f6',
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

export function calculateRiskScore(countsBySeverity = {}) {
  const critical = countsBySeverity.CRITICAL || 0;
  const high = countsBySeverity.HIGH || 0;
  const medium = countsBySeverity.MEDIUM || 0;
  const low = countsBySeverity.LOW || 0;

  const rawScore = critical * 25 + high * 10 + medium * 4 + low * 1;
  const riskScore = Math.min(100, rawScore);

  let grade = 'Clean';
  if (riskScore >= 51) {
    grade = 'High risk';
  } else if (riskScore >= 21) {
    grade = 'Medium risk';
  } else if (riskScore >= 1) {
    grade = 'Low risk';
  }

  return { riskScore, grade };
}
