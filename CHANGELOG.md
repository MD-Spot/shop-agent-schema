# Changelog

## 0.2.0 - 2027-01-01

### Added

- Product validator checks for Google merchant listing `category` as plain text or `CategoryCode`, including mixed arrays.
- Warn-level checks for sale pricing: `priceSpecification` / `UnitPriceSpecification` with `priceType` `StrikethroughPrice`, and sale duration via `validFrom`, `validThrough`, and `priceValidUntil`.
- Active offer price and currency may be supplied on `priceSpecification` when they are omitted at the `Offer` level.
- Shopify and Shopware 6 product templates emit category values and strikethrough sale prices when the platform data is available.
- README how-to sections for Shopify, Shopware 6, and CI validation.
- `repository`, `homepage`, and `bugs` fields in `package.json`.

### Notes

- Recommended merchant-listing fields warn instead of failing, so existing markup stays compatible.
