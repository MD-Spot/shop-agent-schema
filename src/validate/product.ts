import {
  asObjects,
  brandName,
  collectImageUrls,
  getNumber,
  getString,
  getTypes,
  hasType,
  isObject,
} from "../nodes.js";
import {
  availabilityToken,
  isGtin,
  isHttpUrl,
  isIso4217,
  isSchemaOrgUrl,
} from "../urls.js";
import type { CheckResult, JsonLdObject, JsonLdValue } from "../types.js";
import { fail, pass, warn } from "./helpers.js";

const GTIN_KEYS = ["gtin", "gtin8", "gtin12", "gtin13", "gtin14"] as const;

export function validateProduct(product: JsonLdObject): CheckResult[] {
  const checks: CheckResult[] = [];

  checks.push(checkName(product));
  checks.push(checkDescription(product));
  checks.push(checkImage(product));
  checks.push(...checkIdentifiers(product));
  checks.push(checkBrand(product));
  checks.push(...checkOffers(product));
  checks.push(checkReturnPolicy(product));
  checks.push(checkShipping(product));
  checks.push(...checkAggregateRating(product));

  return checks;
}

function checkName(product: JsonLdObject): CheckResult {
  const name = getString(product["name"]);
  if (name) {
    return pass("product.name", `Product name is present: ${name}`, 10, "name");
  }
  return fail(
    "product.name",
    "Product is missing name.",
    10,
    "Add a non-empty Product.name that matches the visible product title.",
    "name",
  );
}

function checkDescription(product: JsonLdObject): CheckResult {
  const description = getString(product["description"]);
  if (description) {
    return pass("product.description", "Product description is present.", 5, "description");
  }
  return warn(
    "product.description",
    "Product is missing description.",
    5,
    "Add Product.description with a factual summary of the item, materials, and use.",
    "description",
  );
}

function checkImage(product: JsonLdObject): CheckResult {
  const urls = collectImageUrls(product["image"]);
  if (urls.length === 0) {
    return fail(
      "product.image",
      "Product is missing image.",
      8,
      "Add Product.image as an absolute https URL or an ImageObject with url.",
      "image",
    );
  }

  const invalid = urls.filter((url) => !isHttpUrl(url));
  if (invalid.length > 0) {
    return warn(
      "product.image",
      `Product image is present but not an absolute URL: ${invalid[0]}`,
      8,
      "Use absolute https image URLs so agents and crawlers can fetch the media.",
      "image",
    );
  }

  return pass("product.image", `Product image is present (${urls.length}).`, 8, "image");
}

function checkIdentifiers(product: JsonLdObject): CheckResult[] {
  const sku = getString(product["sku"]);
  const mpn = getString(product["mpn"]);
  const gtins = GTIN_KEYS.map((key) => ({ key, value: getString(product[key]) })).filter(
    (entry) => entry.value,
  );

  const checks: CheckResult[] = [];

  if (sku || mpn || gtins.length > 0) {
    const parts = [
      sku ? `sku=${sku}` : undefined,
      mpn ? `mpn=${mpn}` : undefined,
      ...gtins.map((entry) => `${entry.key}=${entry.value}`),
    ].filter((part): part is string => Boolean(part));
    checks.push(
      pass(
        "product.identifier",
        `Product identifier is present (${parts.join(", ")}).`,
        8,
        "sku",
      ),
    );
  } else {
    checks.push(
      fail(
        "product.identifier",
        "Product is missing sku, gtin, and mpn.",
        8,
        "Add at least one stable identifier: sku, gtin/gtin13, or mpn.",
        "sku",
      ),
    );
  }

  for (const entry of gtins) {
    if (entry.value && !isGtin(entry.value)) {
      checks.push(
        warn(
          "product.gtin",
          `${entry.key} is present but is not 8, 12, 13, or 14 digits: ${entry.value}`,
          3,
          "Use a numeric GTIN with 8, 12, 13, or 14 digits and no spaces.",
          entry.key,
        ),
      );
    }
  }

  return checks;
}

function checkBrand(product: JsonLdObject): CheckResult {
  const name = brandName(product["brand"]);
  if (name) {
    return pass("product.brand", `Product brand is present: ${name}`, 6, "brand");
  }
  if (product["brand"] !== undefined) {
    return fail(
      "product.brand",
      "Product brand is present but has no name.",
      6,
      'Set brand to a string or a Brand object with name, e.g. { "@type": "Brand", "name": "Acme" }.',
      "brand",
    );
  }
  return fail(
    "product.brand",
    "Product is missing brand.",
    6,
    'Add Product.brand as a string or Brand object with name.',
    "brand",
  );
}

function checkOffers(product: JsonLdObject): CheckResult[] {
  const offers = asObjects(product["offers"]);
  if (offers.length === 0) {
    return [
      fail(
        "product.offers",
        "Product is missing offers.",
        10,
        "Add an Offer or AggregateOffer with price, priceCurrency, availability, and url.",
        "offers",
      ),
    ];
  }

  return offers.flatMap((offer, index) => validateOffer(offer, index, offers.length));
}

function validateOffer(
  offer: JsonLdObject,
  index: number,
  total: number,
): CheckResult[] {
  const prefix = total > 1 ? `offers[${index}]` : "offers";
  const types = getTypes(offer);
  const isAggregate = hasType(offer, "AggregateOffer");
  const checks: CheckResult[] = [];

  if (types.length === 0) {
    checks.push(
      warn(
        "offer.type",
        `${prefix} is missing @type.`,
        2,
        'Set offers.@type to "Offer" or "AggregateOffer".',
        `${prefix}.@type`,
      ),
    );
  } else if (!hasType(offer, "Offer", "AggregateOffer")) {
    checks.push(
      warn(
        "offer.type",
        `${prefix} has unexpected @type: ${types.join(", ")}.`,
        2,
        'Use @type "Offer" or "AggregateOffer".',
        `${prefix}.@type`,
      ),
    );
  } else {
    checks.push(
      pass("offer.type", `${prefix} type is ${types.join(", ")}.`, 2, `${prefix}.@type`),
    );
  }

  checks.push(checkOfferPrice(offer, prefix, isAggregate));
  checks.push(checkOfferCurrency(offer, prefix));
  checks.push(checkOfferAvailability(offer, prefix));
  checks.push(checkOfferUrl(offer, prefix));

  return checks;
}

function checkOfferPrice(
  offer: JsonLdObject,
  prefix: string,
  isAggregate: boolean,
): CheckResult {
  const price = getNumber(offer["price"]);
  const lowPrice = getNumber(offer["lowPrice"]);
  const highPrice = getNumber(offer["highPrice"]);

  if (isAggregate) {
    if (lowPrice !== undefined && lowPrice >= 0) {
      const range =
        highPrice !== undefined ? `${lowPrice}–${highPrice}` : String(lowPrice);
      return pass(
        "offer.price",
        `${prefix} AggregateOffer price range is present (${range}).`,
        10,
        `${prefix}.lowPrice`,
      );
    }
    if (price !== undefined && price >= 0) {
      return pass(
        "offer.price",
        `${prefix} price is present (${price}).`,
        10,
        `${prefix}.price`,
      );
    }
    return fail(
      "offer.price",
      `${prefix} AggregateOffer is missing lowPrice.`,
      10,
      "Add AggregateOffer.lowPrice (and highPrice when the catalog has a range).",
      `${prefix}.lowPrice`,
    );
  }

  if (price !== undefined && price >= 0) {
    return pass("offer.price", `${prefix} price is present (${price}).`, 10, `${prefix}.price`);
  }

  return fail(
    "offer.price",
    `${prefix} is missing a valid price.`,
    10,
    "Add offers.price as a number or numeric string greater than or equal to 0.",
    `${prefix}.price`,
  );
}

function checkOfferCurrency(offer: JsonLdObject, prefix: string): CheckResult {
  const currency = getString(offer["priceCurrency"]);
  if (!currency) {
    return fail(
      "offer.priceCurrency",
      `${prefix} is missing priceCurrency.`,
      8,
      "Add offers.priceCurrency as an ISO 4217 code such as EUR or USD.",
      `${prefix}.priceCurrency`,
    );
  }
  if (!isIso4217(currency)) {
    return fail(
      "offer.priceCurrency",
      `${prefix} priceCurrency is not a 3-letter ISO 4217 code: ${currency}`,
      8,
      "Use an uppercase ISO 4217 currency code, for example EUR, USD, or GBP.",
      `${prefix}.priceCurrency`,
    );
  }
  return pass(
    "offer.priceCurrency",
    `${prefix} priceCurrency is ${currency}.`,
    8,
    `${prefix}.priceCurrency`,
  );
}

function checkOfferAvailability(offer: JsonLdObject, prefix: string): CheckResult {
  const availability = getString(offer["availability"]);
  if (!availability) {
    return fail(
      "offer.availability",
      `${prefix} is missing availability.`,
      8,
      "Add offers.availability as a Schema.org URL, e.g. https://schema.org/InStock.",
      `${prefix}.availability`,
    );
  }

  const token = availabilityToken(availability);
  if (token && isSchemaOrgUrl(availability)) {
    return pass(
      "offer.availability",
      `${prefix} availability is ${availability}.`,
      8,
      `${prefix}.availability`,
    );
  }

  if (token) {
    return warn(
      "offer.availability",
      `${prefix} availability uses a short token (${availability}) instead of a Schema.org URL.`,
      8,
      `Use the full URL https://schema.org/${token}.`,
      `${prefix}.availability`,
    );
  }

  return fail(
    "offer.availability",
    `${prefix} availability is not a valid Schema.org ItemAvailability value: ${availability}`,
    8,
    "Use a Schema.org URL such as https://schema.org/InStock or https://schema.org/OutOfStock.",
    `${prefix}.availability`,
  );
}

function checkOfferUrl(offer: JsonLdObject, prefix: string): CheckResult {
  const url = getString(offer["url"]);
  if (!url) {
    return warn(
      "offer.url",
      `${prefix} is missing url.`,
      4,
      "Add offers.url with the canonical product or offer page URL.",
      `${prefix}.url`,
    );
  }
  if (!isHttpUrl(url)) {
    return fail(
      "offer.url",
      `${prefix} url is not an absolute http(s) URL: ${url}`,
      4,
      "Set offers.url to the absolute product page URL.",
      `${prefix}.url`,
    );
  }
  return pass("offer.url", `${prefix} url is present.`, 4, `${prefix}.url`);
}

function checkReturnPolicy(product: JsonLdObject): CheckResult {
  const policy = firstObject(product["hasMerchantReturnPolicy"]) ?? firstNestedOfferPolicy(product);
  if (!policy) {
    return warn(
      "product.hasMerchantReturnPolicy",
      "Product is missing hasMerchantReturnPolicy.",
      4,
      "Add MerchantReturnPolicy with applicableCountry and returnPolicyCategory so agents can quote returns.",
      "hasMerchantReturnPolicy",
    );
  }

  const category = getString(policy["returnPolicyCategory"]);
  const country = policy["applicableCountry"];
  if (!category || country === undefined) {
    return warn(
      "product.hasMerchantReturnPolicy",
      "hasMerchantReturnPolicy is present but incomplete.",
      4,
      "Include returnPolicyCategory (Schema.org URL) and applicableCountry.",
      "hasMerchantReturnPolicy",
    );
  }

  return pass(
    "product.hasMerchantReturnPolicy",
    "Merchant return policy is present.",
    4,
    "hasMerchantReturnPolicy",
  );
}

function checkShipping(product: JsonLdObject): CheckResult {
  const shipping = firstObject(product["shippingDetails"]) ?? firstNestedOfferShipping(product);
  if (!shipping) {
    return warn(
      "product.shippingDetails",
      "Product is missing shippingDetails.",
      4,
      "Add OfferShippingDetails with shippingRate and shippingDestination.",
      "shippingDetails",
    );
  }

  const rate = shipping["shippingRate"];
  const destination = shipping["shippingDestination"];
  if (rate === undefined || destination === undefined) {
    return warn(
      "product.shippingDetails",
      "shippingDetails is present but incomplete.",
      4,
      "Include shippingRate and shippingDestination on OfferShippingDetails.",
      "shippingDetails",
    );
  }

  return pass("product.shippingDetails", "Shipping details are present.", 4, "shippingDetails");
}

function checkAggregateRating(product: JsonLdObject): CheckResult[] {
  const ratingValue = product["aggregateRating"];
  if (ratingValue === undefined) {
    return [];
  }

  if (!isObject(ratingValue)) {
    return [
      fail(
        "product.aggregateRating",
        "aggregateRating is present but is not an AggregateRating object.",
        4,
        'Set aggregateRating to { "@type": "AggregateRating", "ratingValue": 4.6, "reviewCount": 12 }.',
        "aggregateRating",
      ),
    ];
  }

  const checks: CheckResult[] = [];
  const value = getNumber(ratingValue["ratingValue"]);
  const best = getNumber(ratingValue["bestRating"]) ?? 5;
  const worst = getNumber(ratingValue["worstRating"]) ?? 1;
  const count =
    getNumber(ratingValue["reviewCount"]) ?? getNumber(ratingValue["ratingCount"]);

  if (value === undefined) {
    checks.push(
      fail(
        "product.aggregateRating.ratingValue",
        "aggregateRating is missing a numeric ratingValue.",
        3,
        "Add aggregateRating.ratingValue as a number.",
        "aggregateRating.ratingValue",
      ),
    );
  } else if (value < worst || value > best) {
    checks.push(
      fail(
        "product.aggregateRating.ratingValue",
        `aggregateRating.ratingValue ${value} is outside ${worst}–${best}.`,
        3,
        "Keep ratingValue between worstRating and bestRating.",
        "aggregateRating.ratingValue",
      ),
    );
  } else {
    checks.push(
      pass(
        "product.aggregateRating.ratingValue",
        `aggregateRating.ratingValue is ${value}.`,
        3,
        "aggregateRating.ratingValue",
      ),
    );
  }

  if (count === undefined || count < 0) {
    checks.push(
      fail(
        "product.aggregateRating.reviewCount",
        "aggregateRating is missing reviewCount or ratingCount.",
        2,
        "Add aggregateRating.reviewCount or ratingCount as a non-negative integer.",
        "aggregateRating.reviewCount",
      ),
    );
  } else {
    checks.push(
      pass(
        "product.aggregateRating.reviewCount",
        `aggregateRating count is ${count}.`,
        2,
        "aggregateRating.reviewCount",
      ),
    );
  }

  return checks;
}

function firstObject(value: JsonLdValue | undefined): JsonLdObject | undefined {
  return asObjects(value)[0];
}

function firstNestedOfferPolicy(product: JsonLdObject): JsonLdObject | undefined {
  for (const offer of asObjects(product["offers"])) {
    const policy = firstObject(offer["hasMerchantReturnPolicy"]);
    if (policy) {
      return policy;
    }
  }
  return undefined;
}

function firstNestedOfferShipping(product: JsonLdObject): JsonLdObject | undefined {
  for (const offer of asObjects(product["offers"])) {
    const shipping = firstObject(offer["shippingDetails"]);
    if (shipping) {
      return shipping;
    }
  }
  return undefined;
}
