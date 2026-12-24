import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { detectKind } from "./extract.js";
import type { LoadedSource } from "./types.js";

const DEFAULT_TIMEOUT_MS = 15_000;

export class LoadError extends Error {
  override readonly name = "LoadError";
}

export async function loadSource(
  target: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<LoadedSource> {
  if (isHttpTarget(target)) {
    return loadUrl(target, timeoutMs);
  }
  return loadFile(target);
}

export function isHttpTarget(target: string): boolean {
  return /^https?:\/\//i.test(target);
}

async function loadUrl(url: string, timeoutMs: number): Promise<LoadedSource> {
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        accept: "text/html,application/ld+json,application/json;q=0.9,*/*;q=0.8",
        "user-agent": "shop-agent-schema/0.1.0 (+https://github.com/MD-Spot/shop-agent-schema)",
      },
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new LoadError(`Request timed out after ${timeoutMs}ms: ${url}`);
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Failed to fetch ${url}: ${detail}`);
  }

  if (!response.ok) {
    throw new LoadError(`Failed to fetch ${url}: HTTP ${response.status} ${response.statusText}`);
  }

  const content = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const kind = contentType.includes("json")
    ? "json"
    : detectKind(content, new URL(response.url).pathname);

  return { source: url, content, kind };
}

async function loadFile(target: string): Promise<LoadedSource> {
  const filePath = target.startsWith("file:")
    ? fileURLToPath(target)
    : resolve(target);

  let content: string;
  try {
    content = await readFile(filePath, "utf8");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Failed to read file ${filePath}: ${detail}`);
  }

  return {
    source: filePath,
    content,
    kind: detectKind(content, filePath),
  };
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof Error && error.name === "TimeoutError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}
