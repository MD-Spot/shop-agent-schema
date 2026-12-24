import type { CheckResult, ReportSummary } from "./types.js";

export function scoreChecks(checks: CheckResult[]): number {
  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0);
  if (totalWeight <= 0) {
    return 0;
  }

  const earned = checks.reduce((sum, check) => {
    if (check.status === "pass") {
      return sum + check.weight;
    }
    if (check.status === "warn") {
      return sum + check.weight * 0.5;
    }
    return sum;
  }, 0);

  return Math.round((earned / totalWeight) * 100);
}

export function summarizeChecks(checks: CheckResult[]): ReportSummary {
  return checks.reduce<ReportSummary>(
    (summary, check) => {
      summary[check.status] += 1;
      return summary;
    },
    { pass: 0, warn: 0, fail: 0 },
  );
}
