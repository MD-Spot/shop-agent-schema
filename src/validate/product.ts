import {
  asArray,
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
  checks.push(...checkCategory(product));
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
  checks.push(...checkPriceSpecification(offer, prefix));
  checks.push(...checkSaleDuration(offer, prefix));

  return checks;
}

function checkOfferPrice(
  offer: JsonLdObject,
  prefix: string,
  isAggregate: boolean,
): CheckResult {
  const price = getNumber(offer["price"]);
  const specPrice = activePriceFromSpecifications(offer);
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

  if (specPrice !== undefined && specPrice >= 0) {
    return pass(
      "offer.price",
      `${prefix} active price is present on priceSpecification (${specPrice}).`,
      10,
      `${prefix}.priceSpecification.price`,
    );
  }

  return fail(
    "offer.price",
    `${prefix} is missing a valid price.`,
    10,
    "Add offers.price, or an active UnitPriceSpecification with price, as a number greater than or equal to 0.",
    `${prefix}.price`,
  );
}

function checkOfferCurrency(offer: JsonLdObject, prefix: string): CheckResult {
  const currency = getString(offer["priceCurrency"]);
  const specCurrency = activeCurrencyFromSpecifications(offer);
  const resolved = currency ?? specCurrency;
  const path = currency ? `${prefix}.priceCurrency` : `${prefix}.priceSpecification.priceCurrency`;

  if (!resolved) {
    return fail(
      "offer.priceCurrency",
      `${prefix} is missing priceCurrency.`,
      8,
      "Add offers.priceCurrency, or priceSpecification.priceCurrency, as an ISO 4217 code such as EUR or USD.",
      `${prefix}.priceCurrency`,
    );
  }
  if (!isIso4217(resolved)) {
    return fail(
      "offer.priceCurrency",
      `${prefix} priceCurrency is not a 3-letter ISO 4217 code: ${resolved}`,
      8,
      "Use an uppercase ISO 4217 currency code, for example EUR, USD, or GBP.",
      path,
    );
  }
  return pass(
    "offer.priceCurrency",
    `${prefix} priceCurrency is ${resolved}.`,
    8,
    path,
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

const GOOGLE_TAXONOMY_PREFIX = "https://www.google.com/basepages/producttype/";
const CUSTOM_CATEGORY_LIMIT = 750;

function checkCategory(product: JsonLdObject): CheckResult[] {
  const raw = product["category"];
  if (raw === undefined) {
    return [
      warn(
        "product.category",
        "Product is missing category.",
        4,
        "Add Product.category as plain text (custom product type) and/or a CategoryCode for a Google Product Category.",
        "category",
      ),
    ];
  }

  const entries = asArray(raw);
  if (entries.length === 0) {
    return [
      warn(
        "product.category",
        "Product category is present but empty.",
        4,
        "Provide at least one category string or CategoryCode object.",
        "category",
      ),
    ];
  }

  const checks: CheckResult[] = [];
  let validCount = 0;

  entries.forEach((entry, index) => {
    const path = entries.length > 1 ? `category[${index}]` : "category";
    if (typeof entry === "string" || typeof entry === "number") {
      const text = getString(entry);
      if (!text) {
        checks.push(
          warn(
            "product.category",
            `${path} is empty.`,
            4,
            "Use a non-empty custom product type string, similar to Merchant Center product_type.",
            path,
          ),
        );
        return;
      }
      if (text.length > CUSTOM_CATEGORY_LIMIT) {
        checks.push(
          warn(
            "product.category",
            `${path} custom product type is longer than ${CUSTOM_CATEGORY_LIMIT} characters.`,
            4,
            `Keep custom product types under ${CUSTOM_CATEGORY_LIMIT} characters.`,
            path,
          ),
        );
      }
      validCount += 1;
      return;
    }

    if (!isObject(entry)) {
      checks.push(
        warn(
          "product.category",
          `${path} is not text or a CategoryCode object.`,
          4,
          'Use a string or { "@type": "CategoryCode", "inCodeSet": "https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt", "codeValue": "2271" }.',
          path,
        ),
      );
      return;
    }

    checks.push(...checkCategoryCode(entry, path));
    if (getString(entry["codeValue"])) {
      validCount += 1;
    }
  });

  if (validCount === 0) {
    checks.push(
      warn(
        "product.category",
        "Product category is present but has no usable values.",
        4,
        "Add a custom product type string and/or a CategoryCode with codeValue.",
        "category",
      ),
    );
    return checks;
  }

  if (checks.every((check) => check.status === "pass")) {
    checks.unshift(
      pass(
        "product.category",
        `Product category is present (${validCount} value${validCount === 1 ? "" : "s"}).`,
        4,
        "category",
      ),
    );
  }

  return checks;
}

function checkCategoryCode(entry: JsonLdObject, path: string): CheckResult[] {
  const checks: CheckResult[] = [];
  const types = getTypes(entry);
  if (!hasType(entry, "CategoryCode")) {
    checks.push(
      warn(
        "product.category.code",
        `${path} object is missing @type CategoryCode${types.length > 0 ? ` (found ${types.join(", ")})` : ""}.`,
        3,
        'Set category.@type to "CategoryCode" when expressing a Google Product Category.',
        `${path}.@type`,
      ),
    );
  }

  const codeValue = getString(entry["codeValue"]);
  if (!codeValue) {
    checks.push(
      warn(
        "product.category.code",
        `${path} CategoryCode is missing codeValue.`,
        3,
        'Set codeValue to a Google Product Category ID such as "2271" or a full path such as "Apparel & Accessories > Clothing > Dresses".',
        `${path}.codeValue`,
      ),
    );
  } else if (codeValue.includes(">")) {
    const segments = codeValue.split(">").map((part) => part.trim());
    const invalidSegment = segments.some((segment) => segment.length === 0 || !/[A-Za-z]/.test(segment));
    if (invalidSegment) {
      checks.push(
        warn(
          "product.category.code",
          `${path} CategoryCode path is malformed: ${codeValue}`,
          3,
          "When using a Google Product Category path, separate levels with > and keep at least one letter in each segment.",
          `${path}.codeValue`,
        ),
      );
    }
  }

  const inCodeSet = getString(entry["inCodeSet"]);
  if (!inCodeSet) {
    checks.push(
      warn(
        "product.category.code",
        `${path} CategoryCode is missing inCodeSet.`,
        3,
        `Set inCodeSet to a Google Product Taxonomy URL such as ${GOOGLE_TAXONOMY_PREFIX}taxonomy-with-ids.en-US.txt.`,
        `${path}.inCodeSet`,
      ),
    );
  } else if (!inCodeSet.startsWith(GOOGLE_TAXONOMY_PREFIX) && !inCodeSet.startsWith("http://www.google.com/basepages/producttype/")) {
    checks.push(
      warn(
        "product.category.code",
        `${path} inCodeSet is not a Google Product Taxonomy URL: ${inCodeSet}`,
        3,
        `Use a Google Product Taxonomy URL such as ${GOOGLE_TAXONOMY_PREFIX}taxonomy-with-ids.en-US.txt.`,
        `${path}.inCodeSet`,
      ),
    );
  }

  if (checks.length === 0) {
    checks.push(
      pass(
        "product.category.code",
        `${path} CategoryCode is complete (${codeValue}).`,
        3,
        path,
      ),
    );
  }

  return checks;
}

function checkPriceSpecification(offer: JsonLdObject, prefix: string): CheckResult[] {
  const raw = offer["priceSpecification"];
  if (raw === undefined) {
    return [];
  }

  const specs = asObjects(raw);
  if (specs.length === 0) {
    return [
      warn(
        "offer.priceSpecification",
        `${prefix} priceSpecification is present but is not a PriceSpecification object.`,
        3,
        'Set priceSpecification to a UnitPriceSpecification, for example a strikethrough price with priceType "https://schema.org/StrikethroughPrice".',
        `${prefix}.priceSpecification`,
      ),
    ];
  }

  const checks: CheckResult[] = [];
  let hasStrikethrough = false;
  let hasActive = getNumber(offer["price"]) !== undefined;

  specs.forEach((spec, index) => {
    const path =
      specs.length > 1
        ? `${prefix}.priceSpecification[${index}]`
        : `${prefix}.priceSpecification`;
    const priceType = priceTypeToken(getString(spec["priceType"]));
    const memberTier = spec["validForMemberTier"];
    const price = getNumber(spec["price"]);
    const currency = getString(spec["priceCurrency"]);

    if (priceType && memberTier !== undefined) {
      checks.push(
        warn(
          "offer.priceSpecification",
          `${path} sets both priceType and validForMemberTier; Google ignores that combination.`,
          3,
          "Use priceType for a strikethrough price or validForMemberTier for a member price, not both.",
          path,
        ),
      );
    }

    if (priceType === "StrikethroughPrice" || priceType === "ListPrice") {
      hasStrikethrough = true;
      if (priceType === "ListPrice") {
        checks.push(
          warn(
            "offer.priceSpecification.priceType",
            `${path} uses ListPrice; Google currently prefers StrikethroughPrice.`,
            3,
            'Set priceType to "https://schema.org/StrikethroughPrice". ListPrice is only accepted during a transition period.',
            `${path}.priceType`,
          ),
        );
      }
      if (price === undefined || price < 0) {
        checks.push(
          warn(
            "offer.priceSpecification",
            `${path} strikethrough price is missing a valid price.`,
            3,
            "Add the regular (pre-sale) price on the strikethrough UnitPriceSpecification.",
            `${path}.price`,
          ),
        );
      }
      if (!currency) {
        checks.push(
          warn(
            "offer.priceSpecification",
            `${path} strikethrough price is missing priceCurrency.`,
            3,
            "Add priceCurrency on the strikethrough UnitPriceSpecification.",
            `${path}.priceCurrency`,
          ),
        );
      } else if (!isIso4217(currency)) {
        checks.push(
          warn(
            "offer.priceSpecification",
            `${path} priceCurrency is not a 3-letter ISO 4217 code: ${currency}`,
            3,
            "Use an uppercase ISO 4217 currency code on the strikethrough price.",
            `${path}.priceCurrency`,
          ),
        );
      }
    } else if (priceType) {
      checks.push(
        warn(
          "offer.priceSpecification.priceType",
          `${path} priceType is not supported: ${getString(spec["priceType"])}`,
          3,
          'Google supports priceType "https://schema.org/StrikethroughPrice" for sale pricing. Leave priceType unset on the active price.',
          `${path}.priceType`,
        ),
      );
    } else if (memberTier === undefined && price !== undefined) {
      hasActive = true;
    }

    if (spec["priceValidUntil"] !== undefined) {
      checks.push(
        warn(
          "offer.saleDuration",
          `${path} sets priceValidUntil, which Google documents as not applicable to PriceSpecification.`,
          3,
          "Put priceValidUntil on the Offer, or use validThrough on the sale-price PriceSpecification.",
          `${path}.priceValidUntil`,
        ),
      );
    }
  });

  if (hasStrikethrough && !hasActive) {
    checks.push(
      warn(
        "offer.priceSpecification",
        `${prefix} has a strikethrough price but no current sale or active price.`,
        3,
        "Keep offers.price (or an unmarked UnitPriceSpecification) as the current sale price when adding a StrikethroughPrice.",
        `${prefix}.price`,
      ),
    );
  } else if (hasStrikethrough && checks.every((check) => check.status === "pass" || !check.id.startsWith("offer.priceSpecification"))) {
    checks.push(
      pass(
        "offer.priceSpecification",
        `${prefix} sale and strikethrough prices are present.`,
        3,
        `${prefix}.priceSpecification`,
      ),
    );
  } else if (!hasStrikethrough && checks.length === 0) {
    checks.push(
      pass(
        "offer.priceSpecification",
        `${prefix} priceSpecification is present.`,
        3,
        `${prefix}.priceSpecification`,
      ),
    );
  }

  return checks;
}

function checkSaleDuration(offer: JsonLdObject, prefix: string): CheckResult[] {
  const specs = asObjects(offer["priceSpecification"]);
  const saleSpec = specs.find((spec) => {
    const token = priceTypeToken(getString(spec["priceType"]));
    return token !== "StrikethroughPrice" && token !== "ListPrice" && spec["validForMemberTier"] === undefined;
  });
  const durationNode = saleSpec && (saleSpec["validFrom"] !== undefined || saleSpec["validThrough"] !== undefined)
    ? saleSpec
    : offer;
  const durationPath =
    durationNode === offer
      ? prefix
      : specs.length > 1 && saleSpec
        ? `${prefix}.priceSpecification[${specs.indexOf(saleSpec)}]`
        : `${prefix}.priceSpecification`;

  const hasDurationFields =
    offer["validFrom"] !== undefined ||
    offer["validThrough"] !== undefined ||
    offer["priceValidUntil"] !== undefined ||
    specs.some(
      (spec) => spec["validFrom"] !== undefined || spec["validThrough"] !== undefined,
    );
  const hasStrikethrough = specs.some((spec) => {
    const token = priceTypeToken(getString(spec["priceType"]));
    return token === "StrikethroughPrice" || token === "ListPrice";
  });

  if (!hasDurationFields) {
    if (hasStrikethrough) {
      return [
        warn(
          "offer.saleDuration",
          `${prefix} has a sale/strikethrough price but no sale duration.`,
          3,
          "Add validFrom and validThrough (or priceValidUntil on the Offer) in ISO 8601 format for the sale window.",
          `${prefix}.validFrom`,
        ),
      ];
    }
    return [];
  }

  const checks: CheckResult[] = [];
  const fromRaw = getString(offer["validFrom"]) ?? (saleSpec ? getString(saleSpec["validFrom"]) : undefined);
  const throughRaw =
    getString(offer["validThrough"]) ??
    (saleSpec ? getString(saleSpec["validThrough"]) : undefined);
  const untilRaw = getString(offer["priceValidUntil"]);

  if (fromRaw) {
    checks.push(...checkIsoDate(fromRaw, `${durationPath}.validFrom`, "validFrom"));
  } else if (offer["validFrom"] !== undefined || saleSpec?.["validFrom"] !== undefined) {
    checks.push(
      warn(
        "offer.saleDuration",
        `${durationPath} validFrom is present but is not a usable date.`,
        3,
        "Use an ISO 8601 date or date-time, preferably with time and timezone.",
        `${durationPath}.validFrom`,
      ),
    );
  }

  if (throughRaw) {
    checks.push(...checkIsoDate(throughRaw, `${durationPath}.validThrough`, "validThrough"));
  }
  if (untilRaw) {
    checks.push(...checkIsoDate(untilRaw, `${prefix}.priceValidUntil`, "priceValidUntil"));
  }

  const start = fromRaw ? parseIsoDate(fromRaw) : undefined;
  const endValue = throughRaw ?? untilRaw;
  const end = endValue ? parseIsoDate(endValue) : undefined;
  if (start && end && start.getTime() > end.getTime()) {
    checks.push(
      warn(
        "offer.saleDuration",
        `${prefix} sale start is after the sale end.`,
        3,
        "Keep validFrom earlier than or equal to validThrough or priceValidUntil.",
        `${durationPath}.validFrom`,
      ),
    );
  }

  if (hasStrikethrough && (!fromRaw || !endValue)) {
    checks.push(
      warn(
        "offer.saleDuration",
        `${prefix} sale duration is incomplete.`,
        3,
        "Provide both a start (validFrom) and an end (validThrough or priceValidUntil) for the sale period.",
        `${prefix}.validFrom`,
      ),
    );
  }

  if (checks.length === 0) {
    checks.push(
      pass(
        "offer.saleDuration",
        `${prefix} sale duration dates are valid.`,
        3,
        `${durationPath}.validFrom`,
      ),
    );
  }

  return checks;
}

function checkIsoDate(value: string, path: string, label: string): CheckResult[] {
  const parsed = parseIsoDate(value);
  if (!parsed) {
    return [
      warn(
        "offer.saleDuration",
        `${path} is not a valid ISO 8601 date: ${value}`,
        3,
        `Set ${label} to an ISO 8601 value such as 2025-11-30T23:59:59+00:00.`,
        path,
      ),
    ];
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim()) || !/(Z|[+-]\d{2}:\d{2})$/.test(value.trim())) {
    return [
      warn(
        "offer.saleDuration",
        `${path} is a valid date but omits time or timezone: ${value}`,
        3,
        "Include time and timezone in ISO 8601 format so the sale window is unambiguous.",
        path,
      ),
    ];
  }

  return [];
}

function parseIsoDate(value: string): Date | undefined {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(`${trimmed}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(trimmed)) {
    return undefined;
  }
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function priceTypeToken(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (isSchemaOrgUrl(trimmed)) {
    return new URL(trimmed).pathname.replace(/^\//, "");
  }
  return trimmed;
}

function isActivePriceSpecification(spec: JsonLdObject): boolean {
  const token = priceTypeToken(getString(spec["priceType"]));
  if (token === "StrikethroughPrice" || token === "ListPrice") {
    return false;
  }
  if (spec["validForMemberTier"] !== undefined) {
    return false;
  }
  return getNumber(spec["price"]) !== undefined;
}

function activePriceFromSpecifications(offer: JsonLdObject): number | undefined {
  for (const spec of asObjects(offer["priceSpecification"])) {
    if (isActivePriceSpecification(spec)) {
      return getNumber(spec["price"]);
    }
  }
  return undefined;
}

function activeCurrencyFromSpecifications(offer: JsonLdObject): string | undefined {
  for (const spec of asObjects(offer["priceSpecification"])) {
    if (isActivePriceSpecification(spec)) {
      return getString(spec["priceCurrency"]);
    }
  }
  return undefined;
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
