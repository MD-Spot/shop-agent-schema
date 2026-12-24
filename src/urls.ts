const AVAILABILITY_TOKENS = new Set([
  "BackOrder",
  "Discontinued",
  "InStock",
  "InStoreOnly",
  "LimitedAvailability",
  "OnlineOnly",
  "OutOfStock",
  "PreOrder",
  "PreSale",
  "SoldOut",
]);

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function isSchemaOrgUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return false;
    }
    const host = url.hostname.toLowerCase();
    return host === "schema.org" || host === "www.schema.org";
  } catch {
    return false;
  }
}

export function availabilityToken(value: string): string | undefined {
  const trimmed = value.trim();
  if (AVAILABILITY_TOKENS.has(trimmed)) {
    return trimmed;
  }
  if (isSchemaOrgUrl(trimmed)) {
    const path = new URL(trimmed).pathname.replace(/^\//, "");
    if (AVAILABILITY_TOKENS.has(path)) {
      return path;
    }
  }
  return undefined;
}

export function isIso4217(value: string): boolean {
  return /^[A-Z]{3}$/.test(value.trim());
}

export function isGtin(value: string): boolean {
  return /^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(value.trim());
}
