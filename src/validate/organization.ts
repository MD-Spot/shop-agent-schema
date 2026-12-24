import { asArray, collectImageUrls, getString, isObject } from "../nodes.js";
import { isHttpUrl } from "../urls.js";
import type { CheckResult, JsonLdObject } from "../types.js";
import { fail, pass, warn } from "./helpers.js";

export function validateOrganization(org: JsonLdObject): CheckResult[] {
  return [
    checkName(org),
    checkUrl(org),
    checkLogo(org),
    checkSameAs(org),
    checkContactPoint(org),
  ];
}

function checkName(org: JsonLdObject): CheckResult {
  const name = getString(org["name"]);
  if (name) {
    return pass("organization.name", `Organization name is present: ${name}`, 10, "name");
  }
  return fail(
    "organization.name",
    "Organization is missing name.",
    10,
    "Add Organization.name with the public store or brand name.",
    "name",
  );
}

function checkUrl(org: JsonLdObject): CheckResult {
  const url = getString(org["url"]);
  if (!url) {
    return fail(
      "organization.url",
      "Organization is missing url.",
      8,
      "Add Organization.url with the canonical storefront homepage.",
      "url",
    );
  }
  if (!isHttpUrl(url)) {
    return fail(
      "organization.url",
      `Organization url is not an absolute http(s) URL: ${url}`,
      8,
      "Use an absolute https URL for Organization.url.",
      "url",
    );
  }
  return pass("organization.url", `Organization url is ${url}.`, 8, "url");
}

function checkLogo(org: JsonLdObject): CheckResult {
  const urls = collectImageUrls(org["logo"]);
  if (urls.length === 0) {
    return fail(
      "organization.logo",
      "Organization is missing logo.",
      6,
      "Add Organization.logo as an absolute https URL or ImageObject.",
      "logo",
    );
  }
  const invalid = urls.filter((url) => !isHttpUrl(url));
  if (invalid.length > 0) {
    return warn(
      "organization.logo",
      `Organization logo is present but not an absolute URL: ${invalid[0]}`,
      6,
      "Use an absolute https URL for the logo.",
      "logo",
    );
  }
  return pass("organization.logo", "Organization logo is present.", 6, "logo");
}

function checkSameAs(org: JsonLdObject): CheckResult {
  const values = asArray(org["sameAs"])
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.length > 0);

  if (org["sameAs"] === undefined || values.length === 0) {
    return warn(
      "organization.sameAs",
      "Organization is missing sameAs profile URLs.",
      6,
      "Add sameAs with official profile URLs (for example LinkedIn, Instagram, or Wikidata).",
      "sameAs",
    );
  }

  const invalid = values.filter((url) => !isHttpUrl(url));
  if (invalid.length > 0) {
    return fail(
      "organization.sameAs",
      `Organization sameAs contains invalid URL(s): ${invalid.join(", ")}`,
      6,
      "Every sameAs entry must be an absolute http(s) URL.",
      "sameAs",
    );
  }

  return pass(
    "organization.sameAs",
    `Organization sameAs lists ${values.length} valid URL(s).`,
    6,
    "sameAs",
  );
}

function checkContactPoint(org: JsonLdObject): CheckResult {
  const points = asArray(org["contactPoint"]).filter(isObject);
  if (points.length === 0) {
    return warn(
      "organization.contactPoint",
      "Organization is missing contactPoint.",
      5,
      "Add a ContactPoint with contactType and telephone or email.",
      "contactPoint",
    );
  }

  const usable = points.find((point) => {
    const telephone = getString(point["telephone"]);
    const email = getString(point["email"]);
    return Boolean(telephone || email);
  });

  if (!usable) {
    return fail(
      "organization.contactPoint",
      "contactPoint is present but has neither telephone nor email.",
      5,
      "Add contactPoint.telephone or contactPoint.email, plus contactType such as customer support.",
      "contactPoint",
    );
  }

  const contactType = getString(usable["contactType"]);
  if (!contactType) {
    return warn(
      "organization.contactPoint",
      "contactPoint is present but missing contactType.",
      5,
      'Add contactPoint.contactType, for example "customer support".',
      "contactPoint.contactType",
    );
  }

  return pass(
    "organization.contactPoint",
    `Organization contactPoint is present (${contactType}).`,
    5,
    "contactPoint",
  );
}
