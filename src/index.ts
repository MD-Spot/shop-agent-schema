export { check, checkContent } from "./check.js";
export { extractJsonLd, flattenJsonLd, detectKind } from "./extract.js";
export { loadSource, LoadError, isHttpTarget } from "./load.js";
export { formatJsonReport, formatTextReport } from "./report.js";
export { scoreChecks, summarizeChecks } from "./score.js";
export { validateExtraction, validateEntity } from "./validate/index.js";
export { validateProduct } from "./validate/product.js";
export { validateOrganization } from "./validate/organization.js";
export { validateFaqPage } from "./validate/faq.js";
export { validateBreadcrumbList } from "./validate/breadcrumb.js";
export type {
  CheckOptions,
  CheckResult,
  CheckStatus,
  EntityResult,
  ExtractionIssue,
  ExtractionResult,
  JsonLdObject,
  JsonLdValue,
  LoadedSource,
  ReportSummary,
  ValidationReport,
} from "./types.js";
