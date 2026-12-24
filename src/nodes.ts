import type { JsonLdObject, JsonLdValue } from "./types.js";

const SCHEMA_ORG_PREFIXES = [
  "https://schema.org/",
  "http://schema.org/",
  "https://www.schema.org/",
  "http://www.schema.org/",
];

export function isObject(value: unknown): value is JsonLdObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value === undefined || value === null) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function asObjects(value: JsonLdValue | undefined): JsonLdObject[] {
  return asArray(value).filter(isObject);
}

export function getString(value: JsonLdValue | undefined): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

export function getNumber(value: JsonLdValue | undefined): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

export function normalizeTypeName(raw: string): string {
  const trimmed = raw.trim();
  for (const prefix of SCHEMA_ORG_PREFIXES) {
    if (trimmed.toLowerCase().startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return trimmed;
}

export function getTypes(node: JsonLdObject): string[] {
  const raw = node["@type"];
  return asArray(raw)
    .map((entry) => (typeof entry === "string" ? normalizeTypeName(entry) : undefined))
    .filter((entry): entry is string => Boolean(entry));
}

export function hasType(node: JsonLdObject, ...types: string[]): boolean {
  const nodeTypes = getTypes(node).map((type) => type.toLowerCase());
  return types.some((type) => nodeTypes.includes(type.toLowerCase()));
}

export function primaryType(node: JsonLdObject): string {
  return getTypes(node)[0] ?? "Thing";
}

export function getId(node: JsonLdObject): string | undefined {
  return getString(node["@id"]);
}

export function getName(node: JsonLdObject): string | undefined {
  return getString(node["name"]);
}

export function collectImageUrls(value: JsonLdValue | undefined): string[] {
  const urls: string[] = [];
  for (const entry of asArray(value)) {
    if (typeof entry === "string") {
      const trimmed = entry.trim();
      if (trimmed) {
        urls.push(trimmed);
      }
      continue;
    }
    if (isObject(entry)) {
      const url = getString(entry["url"]) ?? getString(entry["contentUrl"]);
      if (url) {
        urls.push(url);
      }
    }
  }
  return urls;
}

export function brandName(value: JsonLdValue | undefined): string | undefined {
  if (typeof value === "string") {
    return getString(value);
  }
  if (isObject(value)) {
    return getString(value["name"]);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      const name = brandName(entry);
      if (name) {
        return name;
      }
    }
  }
  return undefined;
}
