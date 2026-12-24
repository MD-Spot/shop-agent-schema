import { extractJsonLd } from "./extract.js";
import { loadSource } from "./load.js";
import type { CheckOptions, ValidationReport } from "./types.js";
import { validateExtraction } from "./validate/index.js";

const DEFAULT_TIMEOUT_MS = 15_000;

export async function check(
  target: string,
  options: CheckOptions = {},
): Promise<ValidationReport> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const loaded = await loadSource(target, timeoutMs);
  return checkContent(loaded.source, loaded.content, loaded.kind);
}

export function checkContent(
  source: string,
  content: string,
  kind?: "html" | "json",
): ValidationReport {
  const extraction = extractJsonLd(content, kind);
  return validateExtraction(source, extraction);
}
