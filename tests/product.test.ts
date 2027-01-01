import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkContent } from "../src/check.js";
import { validateProduct } from "../src/validate/product.js";
import type { JsonLdObject } from "../src/types.js";

const fixtures = join(dirname(fileURLToPath(import.meta.url)), "fixtures");

function statusOf(checks: { id: string; status: string }[], id: string): string | undefined {
  return checks.find((check) => check.id === id)?.status;
}

describe("Product and Offer validation", () => {
  it("passes a complete Product with Offer, returns, shipping, and rating", () => {
    const html = readFileSync(join(fixtures, "product-complete.html"), "utf8");
    const report = checkContent("product-complete.html", html, "html");
    const product = report.entities.find((entity) => entity.type === "Product");
    expect(product).toBeDefined();
    expect(product?.checks.every((check) => check.status === "pass")).toBe(true);
    expect(statusOf(product?.checks ?? [], "product.name")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "offer.price")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "offer.availability")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "product.aggregateRating.ratingValue")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "product.category")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "product.category.code")).toBe("pass");
  });

  it("fails missing identifiers, price, and image, and warns on short availability", () => {
    const html = readFileSync(join(fixtures, "product-incomplete.html"), "utf8");
    const report = checkContent("product-incomplete.html", html, "html");
    const product = report.entities.find((entity) => entity.type === "Product");
    const checks = product?.checks ?? [];

    expect(statusOf(checks, "product.image")).toBe("fail");
    expect(statusOf(checks, "product.identifier")).toBe("fail");
    expect(statusOf(checks, "product.brand")).toBe("fail");
    expect(statusOf(checks, "offer.price")).toBe("fail");
    expect(statusOf(checks, "offer.priceCurrency")).toBe("fail");
    expect(statusOf(checks, "offer.availability")).toBe("warn");
    expect(statusOf(checks, "product.description")).toBe("warn");
    expect(checks.find((check) => check.id === "offer.price")?.fix).toMatch(/offers\.price/);
  });

  it("accepts AggregateOffer lowPrice and highPrice", () => {
    const html = readFileSync(join(fixtures, "graph.html"), "utf8");
    const report = checkContent("graph.html", html, "html");
    const product = report.entities.find((entity) => entity.type === "Product");
    expect(statusOf(product?.checks ?? [], "offer.price")).toBe("pass");
    expect(statusOf(product?.checks ?? [], "offer.type")).toBe("pass");
  });

  it("fails aggregateRating values outside the declared scale", () => {
    const product: JsonLdObject = {
      "@type": "Product",
      name: "Rated",
      image: "https://cdn.example.com/rated.jpg",
      sku: "R-1",
      brand: "Rated Co",
      offers: {
        "@type": "Offer",
        price: 5,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url: "https://shop.example.com/rated",
      },
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: 9,
        bestRating: 5,
        reviewCount: 3,
      },
    };

    const checks = validateProduct(product);
    expect(statusOf(checks, "product.aggregateRating.ratingValue")).toBe("fail");
  });

  it("warns when recommended category is missing", () => {
    const html = readFileSync(join(fixtures, "product-incomplete.html"), "utf8");
    const report = checkContent("product-incomplete.html", html, "html");
    const product = report.entities.find((entity) => entity.type === "Product");
    expect(statusOf(product?.checks ?? [], "product.category")).toBe("warn");
  });

  it("accepts a sale price with strikethrough priceSpecification and sale duration", () => {
    const html = readFileSync(join(fixtures, "product-sale.html"), "utf8");
    const report = checkContent("product-sale.html", html, "html");
    const product = report.entities.find((entity) => entity.type === "Product");
    const checks = product?.checks ?? [];
    expect(statusOf(checks, "offer.price")).toBe("pass");
    expect(statusOf(checks, "offer.priceSpecification")).toBe("pass");
    expect(statusOf(checks, "offer.saleDuration")).toBe("pass");
    expect(statusOf(checks, "product.category")).toBe("pass");
  });

  it("accepts an active price nested in priceSpecification", () => {
    const product: JsonLdObject = {
      "@type": "Product",
      name: "Spec Price",
      image: "https://cdn.example.com/spec.jpg",
      sku: "SP-1",
      brand: "Spec Co",
      category: "Accessories",
      offers: {
        "@type": "Offer",
        availability: "https://schema.org/InStock",
        url: "https://shop.example.com/spec",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: 12.5,
          priceCurrency: "EUR",
        },
      },
    };

    const checks = validateProduct(product);
    expect(statusOf(checks, "offer.price")).toBe("pass");
    expect(statusOf(checks, "offer.priceCurrency")).toBe("pass");
    expect(statusOf(checks, "offer.priceSpecification")).toBe("pass");
  });

  it("warns on malformed CategoryCode, reversed sale dates, and PriceSpecification priceValidUntil", () => {
    const raw = readFileSync(join(fixtures, "product-category-invalid.json"), "utf8");
    const report = checkContent("product-category-invalid.json", raw, "json");
    const product = report.entities.find((entity) => entity.type === "Product");
    const checks = product?.checks ?? [];
    expect(statusOf(checks, "product.category.code")).toBe("warn");
    expect(statusOf(checks, "offer.price")).toBe("pass");
    expect(statusOf(checks, "offer.saleDuration")).toBe("warn");
    expect(checks.some((check) => check.id === "offer.saleDuration" && check.status === "warn")).toBe(
      true,
    );
    expect(report.summary.fail).toBe(0);
  });
});
