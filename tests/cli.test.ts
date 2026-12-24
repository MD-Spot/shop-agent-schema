import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseArgs, runCli } from "../src/cli.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function memoryIo() {
  let stdout = "";
  let stderr = "";
  return {
    io: {
      stdout: {
        write(chunk: string) {
          stdout += chunk;
        },
      },
      stderr: {
        write(chunk: string) {
          stderr += chunk;
        },
      },
    },
    stdout: () => stdout,
    stderr: () => stderr,
  };
}

describe("CLI", () => {
  it("parses check flags", () => {
    const parsed = parseArgs([
      "check",
      "./product.html",
      "--json",
      "--fail-below",
      "80",
      "--timeout",
      "2500",
    ]);
    expect(parsed.command).toBe("check");
    expect(parsed.target).toBe("./product.html");
    expect(parsed.json).toBe(true);
    expect(parsed.failBelow).toBe(80);
    expect(parsed.timeoutMs).toBe(2500);
  });

  it("prints a readable report for a local fixture", async () => {
    const capture = memoryIo();
    const code = await runCli(
      ["check", join(fixtures, "product-complete.html")],
      capture.io,
    );
    expect(code).toBe(0);
    expect(capture.stdout()).toContain("Score: 100/100");
    expect(capture.stdout()).toContain("Product");
    expect(capture.stdout()).toContain("PASS");
  });

  it("prints JSON when --json is set", async () => {
    const capture = memoryIo();
    const code = await runCli(
      ["check", join(fixtures, "product-incomplete.html"), "--json"],
      capture.io,
    );
    expect(code).toBe(1);
    const report = JSON.parse(capture.stdout()) as { score: number; summary: { fail: number } };
    expect(report.summary.fail).toBeGreaterThan(0);
    expect(report.score).toBeLessThan(100);
  });

  it("fails when the score is below --fail-below", async () => {
    const capture = memoryIo();
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    expect(html.length).toBeGreaterThan(0);
    const code = await runCli(
      ["check", join(fixtures, "product-complete.html"), "--fail-below", "101"],
      capture.io,
    );
    expect(code).toBe(2);
    expect(capture.stderr()).toMatch(/--fail-below/);
  });

  it("exits 1 when --fail-below is above the fixture score", async () => {
    const capture = memoryIo();
    const code = await runCli(
      ["check", join(fixtures, "product-incomplete.html"), "--fail-below", "90"],
      capture.io,
    );
    expect(code).toBe(1);
  });

  it("returns usage error for unknown flags", async () => {
    const capture = memoryIo();
    const code = await runCli(["check", "file.html", "--nope"], capture.io);
    expect(code).toBe(2);
    expect(capture.stderr()).toContain("Unknown flag");
  });
});
