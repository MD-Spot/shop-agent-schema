#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check } from "./check.js";
import { LoadError } from "./load.js";
import { formatJsonReport, formatTextReport } from "./report.js";

export interface CliIo {
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
}

interface ParsedArgs {
  command?: string;
  target?: string;
  json: boolean;
  failBelow?: number;
  timeoutMs: number;
  help: boolean;
  version: boolean;
}

const DEFAULT_TIMEOUT_MS = 15_000;

export async function runCli(
  argv: string[],
  io: CliIo = { stdout: process.stdout, stderr: process.stderr },
): Promise<number> {
  let parsed: ParsedArgs;
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.stderr.write(`${message}\n\n${helpText()}`);
    return 2;
  }

  if (parsed.help || argv.length === 0) {
    io.stdout.write(helpText());
    return 0;
  }

  if (parsed.version) {
    io.stdout.write(`${readVersion()}\n`);
    return 0;
  }

  if (parsed.command !== "check") {
    io.stderr.write(`Unknown command: ${parsed.command ?? "(none)"}\n\n${helpText()}`);
    return 2;
  }

  if (!parsed.target) {
    io.stderr.write(`Missing <url-or-file> for check.\n\n${helpText()}`);
    return 2;
  }

  try {
    const report = await check(parsed.target, { timeoutMs: parsed.timeoutMs });
    io.stdout.write(parsed.json ? formatJsonReport(report) : formatTextReport(report));

    const belowThreshold =
      parsed.failBelow !== undefined && report.score < parsed.failBelow;
    if (report.summary.fail > 0 || belowThreshold) {
      return 1;
    }
    return 0;
  } catch (error) {
    const message =
      error instanceof LoadError
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
    io.stderr.write(`${message}\n`);
    return 2;
  }
}

export function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    json: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    help: false,
    version: false,
  };

  const positionals: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === undefined) {
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      parsed.help = true;
      continue;
    }
    if (arg === "--version" || arg === "-v") {
      parsed.version = true;
      continue;
    }
    if (arg === "--json") {
      parsed.json = true;
      continue;
    }
    if (arg === "--fail-below") {
      parsed.failBelow = parseFailBelow(requireValue(argv, i, "--fail-below"));
      i += 1;
      continue;
    }
    if (arg.startsWith("--fail-below=")) {
      parsed.failBelow = parseFailBelow(arg.slice("--fail-below=".length));
      continue;
    }
    if (arg === "--timeout") {
      parsed.timeoutMs = parseTimeout(requireValue(argv, i, "--timeout"));
      i += 1;
      continue;
    }
    if (arg.startsWith("--timeout=")) {
      parsed.timeoutMs = parseTimeout(arg.slice("--timeout=".length));
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown flag: ${arg}`);
    }
    positionals.push(arg);
  }

  if (positionals[0]) {
    parsed.command = positionals[0];
  }
  if (positionals[1]) {
    parsed.target = positionals[1];
  }
  if (positionals.length > 2) {
    throw new Error(`Unexpected argument: ${positionals[2]}`);
  }

  return parsed;
}

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) {
    throw new Error(`Missing value for ${flag}`);
  }
  return value;
}

function parseFailBelow(raw: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw new Error("--fail-below must be an integer from 0 to 100");
  }
  return value;
}

function parseTimeout(raw: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error("--timeout must be a positive integer number of milliseconds");
  }
  return value;
}

function helpText(): string {
  return `shop-agent-schema — validate AI-agent-ready JSON-LD on e-commerce stores

Usage:
  shop-agent-schema check <url-or-file> [options]
  shop-agent-schema --help
  shop-agent-schema --version

Options:
  --json                 Print the structured report as JSON
  --fail-below <0-100>   Exit with code 1 if the score is below this value
  --timeout <ms>         Fetch timeout in milliseconds (default: 15000)
  -h, --help             Show this help
  -v, --version          Show the package version

Exit codes:
  0  Check completed with no failing checks
  1  One or more failing checks, or score below --fail-below
  2  Usage or runtime error
`;
}

function readVersion(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const packagePath = join(here, "..", "package.json");
  const raw = readFileSync(packagePath, "utf8");
  const parsed = JSON.parse(raw) as { version?: string };
  return parsed.version ?? "0.0.0";
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const code = await runCli(process.argv.slice(2));
  process.exitCode = code;
}
