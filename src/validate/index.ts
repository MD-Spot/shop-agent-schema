import { getId, getName, hasType, primaryType } from "../nodes.js";
import type {
  CheckResult,
  EntityResult,
  ExtractionResult,
  JsonLdObject,
  ValidationReport,
} from "../types.js";

import { fail, warn } from "./helpers.js";
import { validateBreadcrumbList } from "./breadcrumb.js";
import { validateFaqPage } from "./faq.js";
import { validateOrganization } from "./organization.js";
import { validateProduct } from "./product.js";
import { scoreChecks, summarizeChecks } from "../score.js";

const ORGANIZATION_TYPES = [
  "Organization",
  "OnlineStore",
  "OnlineBusiness",
  "Store",
  "Corporation",
  "LocalBusiness",
];

export function validateExtraction(
  source: string,
  extraction: ExtractionResult,
): ValidationReport {
  const entities: EntityResult[] = [];
  const pageChecks: CheckResult[] = [];
  const allChecks: CheckResult[] = [];

  extraction.issues.forEach((issue) => {
    pageChecks.push(
      fail(
        "extraction.json",
        `JSON-LD block ${issue.blockIndex + 1}: ${issue.message}`,
        10,
        "Fix the JSON syntax in the application/ld+json script so it parses as valid JSON.",
      ),
    );
  });

  if (extraction.blocks === 0) {
    pageChecks.push(
      fail(
        "extraction.missing",
        "No JSON-LD blocks were found.",
        20,
        'Add <script type="application/ld+json"> markup for Product, Organization, FAQPage, and BreadcrumbList.',
      ),
    );
  }

  extraction.entities.forEach((node, index) => {
    const entity = validateEntity(node, index);
    if (entity) {
      entities.push(entity);
      allChecks.push(...entity.checks);
    }
  });

  if (extraction.entities.length > 0 && entities.length === 0) {
    pageChecks.push(
      warn(
        "extraction.unrecognized",
        "JSON-LD was found, but none of the entities are Product, Organization/OnlineStore, FAQPage, or BreadcrumbList.",
        8,
        "Publish Product, Organization or OnlineStore, FAQPage, and BreadcrumbList JSON-LD for agent-ready storefronts.",
      ),
    );
  }

  allChecks.unshift(...pageChecks);

  return {
    source,
    score: scoreChecks(allChecks),
    summary: summarizeChecks(allChecks),
    extraction: {
      blocks: extraction.blocks,
      entities: extraction.entities.length,
      issues: extraction.issues,
    },
    pageChecks,
    entities,
  };
}

export function validateEntity(
  node: JsonLdObject,
  index: number,
): EntityResult | undefined {
  let checks: CheckResult[] | undefined;
  let type = primaryType(node);

  if (hasType(node, "Product", "ProductGroup", "IndividualProduct")) {
    checks = validateProduct(node);
    type = "Product";
  } else if (hasType(node, ...ORGANIZATION_TYPES)) {
    checks = validateOrganization(node);
    type = hasType(node, "OnlineStore") ? "OnlineStore" : "Organization";
  } else if (hasType(node, "FAQPage")) {
    checks = validateFaqPage(node);
    type = "FAQPage";
  } else if (hasType(node, "BreadcrumbList")) {
    checks = validateBreadcrumbList(node);
    type = "BreadcrumbList";
  }

  if (!checks) {
    return undefined;
  }

  const entity: EntityResult = { type, index, checks };
  const id = getId(node);
  const name = getName(node);
  if (id) {
    entity.id = id;
  }
  if (name) {
    entity.name = name;
  }
  return entity;
}
