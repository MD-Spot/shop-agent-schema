export type CheckStatus = "pass" | "warn" | "fail";

export type JsonLdPrimitive = string | number | boolean | null;

export type JsonLdValue =
  | JsonLdPrimitive
  | JsonLdValue[]
  | { [key: string]: JsonLdValue };

export type JsonLdObject = { [key: string]: JsonLdValue };

export interface CheckResult {
  id: string;
  status: CheckStatus;
  message: string;
  weight: number;
  fix?: string;
  path?: string;
}

export interface EntityResult {
  type: string;
  index: number;
  checks: CheckResult[];
  id?: string;
  name?: string;
}

export interface ExtractionIssue {
  blockIndex: number;
  message: string;
}

export interface ExtractionResult {
  blocks: number;
  entities: JsonLdObject[];
  issues: ExtractionIssue[];
}

export interface ReportSummary {
  pass: number;
  warn: number;
  fail: number;
}

export interface ValidationReport {
  source: string;
  score: number;
  summary: ReportSummary;
  extraction: {
    blocks: number;
    entities: number;
    issues: ExtractionIssue[];
  };
  pageChecks: CheckResult[];
  entities: EntityResult[];
}

export interface CheckOptions {
  timeoutMs?: number;
}

export interface LoadedSource {
  source: string;
  content: string;
  kind: "html" | "json";
}
