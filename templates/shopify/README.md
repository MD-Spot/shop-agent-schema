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

Optional product metafields in namespace `agent`: `return_country`, `return_days`, `shipping_country`, `shipping_rate`. Review ratings are read from `product.metafields.reviews` when present.

## Test with shop-agent-schema

Publish or preview the theme, then:

```bash
npx shop-agent-schema check https://your-store.example/products/example-handle
```

You can also save the rendered HTML and check the file:

```bash
npx shop-agent-schema check ./product.html --json
```
