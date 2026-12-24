import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkContent } from "../src/check.js";
import { scoreChecks, summarizeChecks } from "../src/score.js";
import type { CheckResult } from "../src/types.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

describe("scoring", () => {
  it("returns 100 when every weighted check passes", () => {
    const checks: CheckResult[] = [
      { id: "a", status: "pass", message: "ok", weight: 10 },
      { id: "b", status: "pass", message: "ok", weight: 5 },
    ];
    expect(scoreChecks(checks)).toBe(100);
  });

  it("counts warnings as half weight and is deterministic", () => {
    const checks: CheckResult[] = [
      { id: "a", status: "pass", message: "ok", weight: 10 },
      { id: "b", status: "warn", message: "partial", weight: 10 },
      { id: "c", status: "fail", message: "bad", weight: 10 },
    ];
    expect(scoreChecks(checks)).toBe(50);
    expect(scoreChecks(checks)).toBe(scoreChecks([...checks]));
    expect(summarizeChecks(checks)).toEqual({ pass: 1, warn: 1, fail: 1 });
  });

  it("scores a complete storefront fixture near the top of the range", () => {
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    const first = checkContent("product-complete.html", html, "html");
    const second = checkContent("product-complete.html", html, "html");
    expect(first.score).toBe(second.score);
    expect(first.score).toBe(100);
    expect(first.summary.fail).toBe(0);
  });

  it("scores empty HTML as 0", () => {
    const html = readFileSync(join(fixtures, "empty.html"), "utf8");
    const report = checkContent("empty.html", html, "html");
    expect(report.score).toBe(0);
    expect(report.summary.fail).toBeGreaterThan(0);
    expect(report.pageChecks.some((check) => check.id === "extraction.missing")).toBe(true);
  });

  it("lowers the score when a JSON-LD block is malformed", () => {
    const html = readFileSync(join(fixtures, "malformed.html"), "utf8");
    const report = checkContent("malformed.html", html, "html");
    expect(report.extraction.issues).toHaveLength(1);
    expect(report.score).toBeLessThan(100);
    expect(report.summary.fail).toBeGreaterThan(0);
  });
});
