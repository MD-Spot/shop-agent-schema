import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("loads a remote page through mocked fetch", async () => {
    const html = `<!DOCTYPE html><html><head><script type="application/ld+json">${JSON.stringify({
      "@type": "Product",
      name: "Remote Mug",
      image: "https://cdn.example.com/remote.jpg",
      sku: "RM-1",
      brand: "Remote",
      category: "Drinkware",
      offers: {
        "@type": "Offer",
        price: 9,
        priceCurrency: "EUR",
        availability: "https://schema.org/InStock",
        url: "https://shop.example.com/remote",
      },
    })}</script></head><body></body></html>`;

    const fetchMock = vi.fn(async () => {
      const response = new Response(html, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      Object.defineProperty(response, "url", {
        value: "https://shop.example.com/products/remote-mug",
      });
      return response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const report = await check("https://shop.example.com/products/remote-mug");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(report.entities[0]?.type).toBe("Product");
    expect(report.source).toBe("https://shop.example.com/products/remote-mug");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
