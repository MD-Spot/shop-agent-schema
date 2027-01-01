# Shopify templates

Drop-in Liquid snippets that emit agent-ready JSON-LD for Shopify storefronts.

## Files

| File | Purpose |
| --- | --- |
| `product-agent-schema.liquid` | `Product` + `Offer` on product pages |
| `organization-agent-schema.liquid` | `OnlineStore` identity, logo, `sameAs`, `contactPoint` |
| `faq-agent-schema.liquid` | `FAQPage` from FAQ items or section blocks |

All string values use the Liquid `json` filter so quotes and HTML stay escaped.

## Where to include

1. Copy the `.liquid` files into your theme `snippets/` directory.
2. Product pages (`sections/main-product.liquid` or `templates/product.json` section):

   ```liquid
   {% render 'product-agent-schema', product: product %}
   ```

3. Sitewide identity (`layout/theme.liquid`, before `</head>`):

   ```liquid
   {% render 'organization-agent-schema' %}
   ```

4. FAQ sections, after you assign the items:

   ```liquid
   {% assign faq_items = section.blocks %}
   {% render 'faq-agent-schema', faq_items: faq_items %}
   ```

The product snippet writes `Product.category` from `product.type` and, when present, the Shopify taxonomy category name (`product.category.name`). Shopify taxonomy IDs are not Google Product Category IDs, so a Google Product Category is emitted as `CategoryCode` only when `product.metafields.agent.google_product_category` is set.

When `variant.compare_at_price` is higher than `variant.price`, the offer keeps the current price and adds a `UnitPriceSpecification` with `priceType` `https://schema.org/StrikethroughPrice` for the compare-at price. Optional sale window metafields: `product.metafields.agent.sale_valid_from` and `product.metafields.agent.sale_valid_through` (ISO 8601). The documented Liquid `variant` object exposes `price` and `compare_at_price`; sale dates are read from those metafields when the merchant stores them.

Optional product metafields in namespace `agent`: `return_country`, `return_days`, `shipping_country`, `shipping_rate`, `google_product_category`, `sale_valid_from`, `sale_valid_through`. Review ratings are read from `product.metafields.reviews` when present.

## Test with shop-agent-schema

Publish or preview the theme, then:

```bash
npx shop-agent-schema check https://your-store.example/products/example-handle
```

You can also save the rendered HTML and check the file:

```bash
npx shop-agent-schema check ./product.html --json
```
