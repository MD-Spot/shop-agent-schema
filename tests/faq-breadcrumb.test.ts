import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkContent } from "../src/check.js";
import { validateFaqPage } from "../src/validate/faq.js";
import { validateBreadcrumbList } from "../src/validate/breadcrumb.js";
import type { JsonLdObject } from "../src/types.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function statusOf(checks: { id: string; status: string }[], id: string): string | undefined {
  return checks.find((check) => check.id === id)?.status;
}

describe("FAQPage validation", () => {
  it("passes complete Question and AcceptedAnswer entries", () => {
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    const report = checkContent("product-complete.html", html, "html");
    const faq = report.entities.find((entity) => entity.type === "FAQPage");
    expect(faq?.checks.every((check) => check.status === "pass")).toBe(true);
  });

  it("fails a Question that has no acceptedAnswer", () => {
    const json = readFileSync(join(fixtures, "entities.json"), "utf8");
    const report = checkContent("entities.json", json, "json");
    const faq = report.entities.find((entity) => entity.type === "FAQPage");
    const answerChecks = faq?.checks.filter((check) => check.id === "faq.question.acceptedAnswer");
    expect(answerChecks?.some((check) => check.status === "fail")).toBe(true);
  });

  it("fails FAQPage without mainEntity", () => {
    const page: JsonLdObject = { "@type": "FAQPage" };
    const checks = validateFaqPage(page);
    expect(statusOf(checks, "faq.mainEntity")).toBe("fail");
  });
});

describe("BreadcrumbList validation", () => {
  it("passes ordered positions, names, and URLs", () => {
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    const report = checkContent("product-complete.html", html, "html");
    const crumbs = report.entities.find((entity) => entity.type === "BreadcrumbList");
    expect(statusOf(crumbs?.checks ?? [], "breadcrumb.order")).toBe("pass");
    expect(crumbs?.checks.every((check) => check.status === "pass")).toBe(true);
  });

  it("fails when positions are not sequential from 1", () => {
    const json = readFileSync(join(fixtures, "entities.json"), "utf8");
    const report = checkContent("entities.json", json, "json");
    const crumbs = report.entities.find((entity) => entity.type === "BreadcrumbList");
    expect(statusOf(crumbs?.checks ?? [], "breadcrumb.order")).toBe("fail");
  });

  it("fails missing item URLs", () => {
    const list: JsonLdObject = {
      "@type": "BreadcrumbList",
      itemListElement: [{ "@type": "ListItem", position: 1, name: "Home" }],
    };
    const checks = validateBreadcrumbList(list);
    expect(statusOf(checks, "breadcrumb.url")).toBe("fail");
  });
});
