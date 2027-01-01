# Shopware 6 templates

Drop-in Twig snippets that emit agent-ready JSON-LD for Shopware 6 storefronts.

## Files

| File | Purpose |
| --- | --- |
| `product-agent-schema.html.twig` | `Product` + `Offer` on product detail pages |
| `organization-agent-schema.html.twig` | `OnlineStore` identity, logo, `sameAs`, `contactPoint` |
| `faq-agent-schema.html.twig` | `FAQPage` from an `faqItems` list |

JSON is encoded with Twig `json_encode`, then marked `raw` inside the script tag.

## Where to include

1. Copy the templates into your theme, for example:

   `src/Resources/views/storefront/component/`

2. Product detail (`storefront/page/product-detail/index.html.twig`):

   ```twig
   {% sw_include '@Storefront/storefront/component/product-agent-schema.html.twig' %}
   ```

3. Base layout (`storefront/layout/meta.html.twig` or `base.html.twig`):

   ```twig
   {% sw_include '@Storefront/storefront/component/organization-agent-schema.html.twig' %}
   ```

4. FAQ CMS pages or category layouts, after you set `faqItems`:

   ```twig
   {% sw_include '@Storefront/storefront/component/faq-agent-schema.html.twig' with { faqItems: faqItems } %}
   ```

The organization snippet reads `context.salesChannel`, `theme_config('sw-logo-desktop')`, and `core.basicInformation` contact settings. Add social profile URLs to the `sameAs` list if your theme stores them under different config keys.

The product snippet writes `Product.category` from `product.seoCategory.breadcrumb` when that property exists, otherwise from the first assigned category path. A Google Product Category is emitted as `CategoryCode` when `product.customFields.google_product_category` is set.

When `product.calculatedPrice.listPrice.price` is higher than `calculatedPrice.unitPrice`, the offer keeps the current price and adds a strikethrough `UnitPriceSpecification`. Optional sale window custom fields: `sale_valid_from` and `sale_valid_through` (ISO 8601).

## Test with shop-agent-schema

```bash
npx shop-agent-schema check https://your-shop.example/detail/example-product-id
```

Or check a saved HTML response:

```bash
npx shop-agent-schema check ./product-detail.html --fail-below 80
```
