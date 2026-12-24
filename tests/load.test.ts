import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { check } from "../src/check.js";
import { loadSource, LoadError } from "../src/load.js";

describe("loadSource", () => {
  it("reads a local HTML fixture without network access", async () => {
    const loaded = await loadSource(
      join(process.cwd(), "tests/fixtures/product-complete.html"),
    );
    expect(loaded.kind).toBe("html");
    expect(loaded.content).toContain("Trail Mug");
  });

  it("throws LoadError for a missing file", async () => {
    await expect(loadSource("./tests/fixtures/does-not-exist.html")).rejects.toBeInstanceOf(
      LoadError,
    );
  });

  it("checks a temporary JSON-LD file through the public API", async () => {
    const dir = await mkdtemp(join(tmpdir(), "shop-agent-schema-"));
    const file = join(dir, "product.json");
    await writeFile(
      file,
      JSON.stringify({
        "@type": "Product",
        name: "Temp Product",
        image: "https://cdn.example.com/temp.jpg",
        sku: "TMP-1",
        brand: "Temp",
        offers: {
          "@type": "Offer",
          price: 3,
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
          url: "https://shop.example.com/temp",
        },
      }),
      "utf8",
    );

    const report = await check(file);
    expect(report.entities[0]?.type).toBe("Product");
    expect(report.summary.fail).toBe(0);
  });
});
