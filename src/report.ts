import type { CheckResult, ValidationReport } from "./types.js";

const STATUS_LABEL: Record<CheckResult["status"], string> = {
  pass: "PASS",
  warn: "WARN",
  fail: "FAIL",
};

export function formatJsonReport(report: ValidationReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function formatTextReport(report: ValidationReport): string {
  const lines: string[] = [];
  lines.push("shop-agent-schema");
  lines.push(`Source: ${report.source}`);
  lines.push(
    `JSON-LD blocks: ${report.extraction.blocks}  entities: ${report.extraction.entities}  parse issues: ${report.extraction.issues.length}`,
  );
  lines.push("");

  if (report.pageChecks.length > 0) {
    lines.push("Page");
    for (const check of report.pageChecks) {
      lines.push(`  ${STATUS_LABEL[check.status]}  ${check.id}`);
      lines.push(`        ${check.message}`);
      if (check.fix && check.status !== "pass") {
        lines.push(`        Fix: ${check.fix}`);
      }
    }
    lines.push("");
  }

  for (const entity of report.entities) {
    const title = entity.name ? `${entity.type}  ${entity.name}` : entity.type;
    lines.push(title);
    for (const check of entity.checks) {
      const path = check.path ? `  ${check.path}` : "";
      lines.push(`  ${STATUS_LABEL[check.status]}  ${check.id}${path}`);
      lines.push(`        ${check.message}`);
      if (check.fix && check.status !== "pass") {
        lines.push(`        Fix: ${check.fix}`);
      }
    }
    lines.push("");
  }

  lines.push(`Score: ${report.score}/100`);
  lines.push(
    `Summary: ${report.summary.pass} pass, ${report.summary.warn} warn, ${report.summary.fail} fail`,
  );
  lines.push("");
  return lines.join("\n");
}
