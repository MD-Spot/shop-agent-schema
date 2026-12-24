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

- **Product** and **Offer** / **AggregateOffer**: `name`, `description`, `image`, `sku` / `gtin` / `mpn`, `brand`, `offers.price`, `offers.priceCurrency`, `offers.availability` (Schema.org URL), `offers.url`, `hasMerchantReturnPolicy`, `shippingDetails`, and `aggregateRating` when present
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

Maintained by [mdspot](https://www.md-spot.com) — GEO & Agent-Readiness for E-Commerce
