/**
 * Computes overall risk score (0-100) and human-readable grade from severity counts.
 * Formula: min(100, CRITICAL*25 + HIGH*10 + MEDIUM*4 + LOW*1)
 */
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
