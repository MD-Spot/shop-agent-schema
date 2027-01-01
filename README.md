# shop-agent-schema

Validate and generate AI-agent-ready JSON-LD structured data for e-commerce stores.

`shop-agent-schema` extracts Schema.org JSON-LD from a URL or local file, checks the fields shopping agents and generative engines rely on, and prints a deterministic 0–100 score with pass / warn / fail findings and fixes. The package also ships drop-in Shopify Liquid and Shopware 6 Twig templates.

## Quickstart

```bash
npx shop-agent-schema check https://shop.example.com/products/trail-mug
```

Check a local HTML or JSON-LD file:

```bash
npx shop-agent-schema check ./product.html
npx shop-agent-schema check ./product.jsonld --json
```

## How to add Product JSON-LD to a Shopify theme

1. Copy [`templates/shopify/product-agent-schema.liquid`](templates/shopify/product-agent-schema.liquid) into the theme `snippets/` directory.
2. Render it on the product template, for example in `sections/main-product.liquid`:

   ```liquid
   {% render 'product-agent-schema', product: product %}
   ```

3. Preview the product page and confirm a `<script type="application/ld+json">` block is present.
4. Run `npx shop-agent-schema check https://your-store.example/products/example-handle`.

The snippet uses the selected variant price, `compare_at_price` as a strikethrough `priceSpecification` when the variant is on sale, `product.type` and the Shopify taxonomy category name as `Product.category`, and optional `agent` metafields for a Google Product Category and sale dates. Details are in the [Shopify template README](templates/shopify/README.md).

## How to add structured data in Shopware 6

1. Copy the Twig files from [`templates/shopware6/`](templates/shopware6/) into your storefront theme, for example `src/Resources/views/storefront/component/`.
2. Include the product snippet on the product detail page:

   ```twig
   {% sw_include '@Storefront/storefront/component/product-agent-schema.html.twig' %}
   ```

3. Include the organization snippet in the base layout, and the FAQ snippet on pages that expose FAQ items.
4. Run `npx shop-agent-schema check https://your-shop.example/detail/example-product-id`.

The product snippet uses `calculatedPrice.unitPrice`, the list price as a strikethrough `priceSpecification` when set, and the SEO or assigned category path as `Product.category`. Details are in the [Shopware 6 template README](templates/shopware6/README.md).

## How to validate product schema for AI shopping agents in CI

Install the package in the project that builds or snapshots storefront HTML, then fail the job when required Product or Offer fields are missing:

```bash
npx shop-agent-schema check ./product.html --fail-below 80
npx shop-agent-schema check https://your-store.example/products/example-handle --json
```

`--fail-below` exits with code 1 when the score is below the given value. `--json` prints the machine-readable report. GitHub Actions can run the same command after `npm ci`. Live URL checks need network access in CI; local HTML or JSON-LD fixtures do not.

## CLI

```text
shop-agent-schema check <url-or-file> [options]
```

| Flag | Description |
| --- | --- |
| `--json` | Print the structured report as JSON |
| `--fail-below <0-100>` | Exit with code 1 if the score is below this value |
| `--timeout <ms>` | Fetch timeout in milliseconds (default: `15000`) |
| `-h`, `--help` | Show help |
| `-v`, `--version` | Show the package version |

Exit codes: `0` no failing checks, `1` failing checks or score below `--fail-below`, `2` usage or runtime error.

### What is checked

- **Product** and **Offer** / **AggregateOffer**: `name`, `description`, `image`, `sku` / `gtin` / `mpn`, `brand`, `category` (text or `CategoryCode`), `offers.price` or `priceSpecification.price`, `offers.priceCurrency`, `offers.availability` (Schema.org URL), `offers.url`, sale `priceSpecification` (`StrikethroughPrice`), sale duration (`validFrom`, `validThrough`, `priceValidUntil`), `hasMerchantReturnPolicy`, `shippingDetails`, and `aggregateRating` when present
- **Organization** / **OnlineStore**: `name`, `url`, `logo`, `sameAs` (presence and valid URLs), `contactPoint`
- **FAQPage**: `mainEntity` Question / AcceptedAnswer completeness
- **BreadcrumbList**: ordered `ListItem` positions, names, and URLs

JSON-LD may be a single object, an array, or an `@graph`. Malformed blocks are reported without aborting the rest of the page.

## Library

```ts
import { check, checkContent } from "shop-agent-schema";

const report = await check("https://shop.example.com/products/trail-mug", {
  timeoutMs: 10_000,
});

console.log(report.score, report.summary, report.pageChecks);

const local = checkContent("inline.html", htmlString, "html");
```

`check()` loads a URL or file with native `fetch` / `fs`. `checkContent()` validates a string you already have.

## Shopify templates

Copy the snippets from [`templates/shopify/`](templates/shopify/) into your theme `snippets/` directory:

- `product-agent-schema.liquid`
- `organization-agent-schema.liquid`
- `faq-agent-schema.liquid`

Include them with `{% render %}` as shown in the [Shopify template README](templates/shopify/README.md). Strings are escaped with the Liquid `json` filter.

## Shopware 6 templates

Copy the snippets from [`templates/shopware6/`](templates/shopware6/) into your storefront theme:

- `product-agent-schema.html.twig`
- `organization-agent-schema.html.twig`
- `faq-agent-schema.html.twig`

Include them with `{% sw_include %}` as shown in the [Shopware 6 template README](templates/shopware6/README.md). Values are encoded with `json_encode`.

After publishing, re-run:

```bash
npx shop-agent-schema check https://your-store.example/products/example
```

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
```

Requires Node.js 20 or later.

## License

MIT

Maintained by [mdspot](https://www.md-spot.com). Full GEO and agent-readiness support is available from [mdspot](https://www.md-spot.com).
