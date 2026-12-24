import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkContent } from "../src/check.js";
import { validateOrganization } from "../src/validate/organization.js";
import type { JsonLdObject } from "../src/types.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function statusOf(checks: { id: string; status: string }[], id: string): string | undefined {
  return checks.find((check) => check.id === id)?.status;
}

describe("Organization and sameAs validation", () => {
  it("passes a complete OnlineStore", () => {
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    const report = checkContent("product-complete.html", html, "html");
    const org = report.entities.find((entity) => entity.type === "OnlineStore");
    expect(org).toBeDefined();
    expect(statusOf(org?.checks ?? [], "organization.name")).toBe("pass");
    expect(statusOf(org?.checks ?? [], "organization.url")).toBe("pass");
    expect(statusOf(org?.checks ?? [], "organization.logo")).toBe("pass");
    expect(statusOf(org?.checks ?? [], "organization.sameAs")).toBe("pass");
    expect(statusOf(org?.checks ?? [], "organization.contactPoint")).toBe("pass");
  });

  it("fails invalid sameAs URLs", () => {
    const json = readFileSync(join(fixtures, "organization-invalid-sameas.json"), "utf8");
    const report = checkContent("organization-invalid-sameas.json", json, "json");
    const org = report.entities.find((entity) => entity.type === "Organization");
    expect(statusOf(org?.checks ?? [], "organization.sameAs")).toBe("fail");
    expect(org?.checks.find((check) => check.id === "organization.sameAs")?.fix).toMatch(
      /absolute http/,
    );
  });

  it("warns when sameAs and contactPoint are missing", () => {
    const org: JsonLdObject = {
      "@type": "Organization",
      name: "Bare Store",
      url: "https://shop.example.com",
      logo: "https://shop.example.com/logo.png",
    };
    const checks = validateOrganization(org);
    expect(statusOf(checks, "organization.sameAs")).toBe("warn");
    expect(statusOf(checks, "organization.contactPoint")).toBe("warn");
  });

  it("fails contactPoint without telephone or email", () => {
    const org: JsonLdObject = {
      "@type": "Organization",
      name: "No Channel",
      url: "https://shop.example.com",
      logo: "https://shop.example.com/logo.png",
      sameAs: ["https://example.com/profile"],
      contactPoint: { "@type": "ContactPoint", contactType: "customer support" },
    };
    const checks = validateOrganization(org);
    expect(statusOf(checks, "organization.contactPoint")).toBe("fail");
  });
});
