import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { detectKind, extractJsonLd, flattenJsonLd } from "../src/extract.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function readFixture(name: string): string {
  return readFileSync(join(fixtures, name), "utf8");
}

describe("extractJsonLd", () => {
  it("extracts multiple JSON-LD script blocks from HTML", () => {
    const result = extractJsonLd(readFixture("product-complete.html"), "html");
    expect(result.blocks).toBe(4);
    expect(result.issues).toEqual([]);
    expect(result.entities.map((entity) => entity["@type"])).toEqual([
      "Product",
      "OnlineStore",
      "FAQPage",
      "BreadcrumbList",
    ]);
  });

  it("flattens @graph documents", () => {
    const result = extractJsonLd(readFixture("graph.html"), "html");
    expect(result.blocks).toBe(1);
    expect(result.entities).toHaveLength(2);
    expect(result.entities[0]?.["@type"]).toBe("Organization");
    expect(result.entities[1]?.name).toBe("Graph Lamp");
  });

  it("flattens arrays of entities", () => {
    const result = extractJsonLd(readFixture("array-script.html"), "html");
    expect(result.entities).toHaveLength(1);
    expect(result.entities[0]?.name).toBe("Array Product");
  });

  it("records malformed JSON and continues with later blocks", () => {
    const result = extractJsonLd(readFixture("malformed.html"), "html");
    expect(result.blocks).toBe(2);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]?.message).toMatch(/Malformed JSON-LD/);
    expect(result.entities).toHaveLength(1);
    expect(result.entities[0]?.name).toBe("Recovered Product");
  });

  it("parses a JSON-LD file that is a top-level array", () => {
    const result = extractJsonLd(readFixture("entities.json"), "json");
    expect(result.blocks).toBe(1);
    expect(result.entities).toHaveLength(2);
    expect(result.issues).toEqual([]);
  });

  it("returns no blocks for HTML without JSON-LD", () => {
    const result = extractJsonLd(readFixture("empty.html"), "html");
    expect(result).toEqual({ blocks: 0, entities: [], issues: [] });
  });

  it("detects JSON vs HTML from content and filename", () => {
    expect(detectKind('{"@type":"Product"}')).toBe("json");
    expect(detectKind("<html></html>")).toBe("html");
    expect(detectKind("{}", "data.jsonld")).toBe("json");
    expect(detectKind("{}", "page.html")).toBe("html");
  });

  it("keeps a typed node that also contains @graph", () => {
    const flattened = flattenJsonLd({
      "@type": "WebPage",
      name: "Combined",
      "@graph": [{ "@type": "Product", name: "Nested" }],
    });
    expect(flattened).toHaveLength(2);
    expect(flattened[0]?.["@type"]).toBe("WebPage");
    expect(flattened[1]?.name).toBe("Nested");
  });
});
