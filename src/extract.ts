import { isObject } from "./nodes.js";
import type {
  ExtractionIssue,
  ExtractionResult,
  JsonLdObject,
  JsonLdValue,
} from "./types.js";

const SCRIPT_TAG_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const TYPE_ATTR_RE = /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;

export function extractJsonLd(
  content: string,
  kind: "html" | "json" = detectKind(content),
): ExtractionResult {
  if (kind === "json") {
    return extractFromJsonDocument(content);
  }
  return extractFromHtml(content);
}

export function detectKind(content: string, filename?: string): "html" | "json" {
  if (filename) {
    const lower = filename.toLowerCase();
    if (lower.endsWith(".json") || lower.endsWith(".jsonld")) {
      return "json";
    }
    if (lower.endsWith(".html") || lower.endsWith(".htm")) {
      return "html";
    }
  }

  const trimmed = content.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return "json";
  }
  return "html";
}

function extractFromJsonDocument(content: string): ExtractionResult {
  const issues: ExtractionIssue[] = [];
  const parsed = parseJsonLd(content, 0, issues);
  if (parsed === undefined) {
    return { blocks: 1, entities: [], issues };
  }
  return {
    blocks: 1,
    entities: flattenJsonLd(parsed),
    issues,
  };
}

function extractFromHtml(html: string): ExtractionResult {
  const issues: ExtractionIssue[] = [];
  const entities: JsonLdObject[] = [];
  let blocks = 0;
  let match: RegExpExecArray | null;

  SCRIPT_TAG_RE.lastIndex = 0;
  while ((match = SCRIPT_TAG_RE.exec(html)) !== null) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    if (!isLdJsonScript(attrs)) {
      continue;
    }

    const blockIndex = blocks;
    blocks += 1;
    const parsed = parseJsonLd(stripCdata(body), blockIndex, issues);
    if (parsed !== undefined) {
      entities.push(...flattenJsonLd(parsed));
    }
  }

  return { blocks, entities, issues };
}

function isLdJsonScript(attrs: string): boolean {
  const typeMatch = attrs.match(TYPE_ATTR_RE);
  if (!typeMatch) {
    return false;
  }
  const type = (typeMatch[1] ?? typeMatch[2] ?? typeMatch[3] ?? "")
    .trim()
    .toLowerCase();
  return type === "application/ld+json";
}

function stripCdata(body: string): string {
  return body
    .replace(/^\s*<!\[CDATA\[/i, "")
    .replace(/\]\]>\s*$/i, "")
    .trim();
}

function parseJsonLd(
  raw: string,
  blockIndex: number,
  issues: ExtractionIssue[],
): JsonLdValue | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    issues.push({
      blockIndex,
      message: "JSON-LD block is empty.",
    });
    return undefined;
  }

  try {
    return JSON.parse(trimmed) as JsonLdValue;
  } catch (firstError) {
    const decoded = decodeBasicHtmlEntities(trimmed);
    if (decoded !== trimmed) {
      try {
        return JSON.parse(decoded) as JsonLdValue;
      } catch {
        // Fall through to the original parse error.
      }
    }

    const detail =
      firstError instanceof Error ? firstError.message : "Invalid JSON";
    issues.push({
      blockIndex,
      message: `Malformed JSON-LD: ${detail}`,
    });
    return undefined;
  }
}

function decodeBasicHtmlEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function flattenJsonLd(value: JsonLdValue): JsonLdObject[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenJsonLd(entry));
  }

  if (!isObject(value)) {
    return [];
  }

  const graph = value["@graph"];
  if (Array.isArray(graph)) {
    const nested = graph.flatMap((entry) => flattenJsonLd(entry));
    if (value["@type"] !== undefined) {
      const { ["@graph"]: _graph, ...rest } = value;
      return [rest, ...nested];
    }
    return nested;
  }

  return [value];
}
