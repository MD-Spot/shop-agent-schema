import { asArray, getNumber, getString, isObject } from "../nodes.js";
import { isHttpUrl } from "../urls.js";
import type { CheckResult, JsonLdObject } from "../types.js";
import { fail, pass, warn } from "./helpers.js";

export function validateBreadcrumbList(list: JsonLdObject): CheckResult[] {
  const raw = list["itemListElement"];
  if (raw === undefined) {
    return [
      fail(
        "breadcrumb.itemListElement",
        "BreadcrumbList is missing itemListElement.",
        8,
        "Add itemListElement as an ordered array of ListItem objects.",
        "itemListElement",
      ),
    ];
  }

  const items = asArray(raw).filter(isObject);
  if (items.length === 0) {
    return [
      fail(
        "breadcrumb.itemListElement",
        "BreadcrumbList itemListElement is empty.",
        8,
        "Add at least one ListItem with position, name, and item URL.",
        "itemListElement",
      ),
    ];
  }

  const checks: CheckResult[] = [
    pass(
      "breadcrumb.itemListElement",
      `BreadcrumbList has ${items.length} item(s).`,
      4,
      "itemListElement",
    ),
  ];

  const positions: number[] = [];

  items.forEach((item, index) => {
    const path = `itemListElement[${index}]`;
    const position = getNumber(item["position"]);
    if (position === undefined || !Number.isInteger(position) || position < 1) {
      checks.push(
        fail(
          "breadcrumb.position",
          `${path} is missing a positive integer position.`,
          3,
          "Set ListItem.position to 1, 2, 3, … in trail order.",
          `${path}.position`,
        ),
      );
    } else {
      positions.push(position);
      checks.push(
        pass(
          "breadcrumb.position",
          `${path} position is ${position}.`,
          2,
          `${path}.position`,
        ),
      );
    }

    const name = listItemName(item);
    if (name) {
      checks.push(pass("breadcrumb.name", `${path} name is present.`, 3, `${path}.name`));
    } else {
      checks.push(
        fail(
          "breadcrumb.name",
          `${path} is missing name.`,
          3,
          "Set ListItem.name, or item.name, to the visible breadcrumb label.",
          `${path}.name`,
        ),
      );
    }

    const url = listItemUrl(item);
    if (!url) {
      checks.push(
        fail(
          "breadcrumb.url",
          `${path} is missing an item URL.`,
          3,
          "Set ListItem.item to the absolute page URL, or item.@id.",
          `${path}.item`,
        ),
      );
    } else if (!isHttpUrl(url)) {
      checks.push(
        warn(
          "breadcrumb.url",
          `${path} item URL is not absolute: ${url}`,
          3,
          "Use absolute https URLs in breadcrumb ListItem.item.",
          `${path}.item`,
        ),
      );
    } else {
      checks.push(pass("breadcrumb.url", `${path} item URL is present.`, 3, `${path}.item`));
    }
  });

  checks.push(checkOrder(positions, items.length));
  return checks;
}

function checkOrder(positions: number[], expectedCount: number): CheckResult {
  if (positions.length !== expectedCount) {
    return fail(
      "breadcrumb.order",
      "BreadcrumbList positions are incomplete, so order cannot be confirmed.",
      4,
      "Give every ListItem a unique position starting at 1.",
      "itemListElement.position",
    );
  }

  const expected = positions.map((_, index) => index + 1);
  const matches = positions.every((position, index) => position === expected[index]);
  if (!matches) {
    return fail(
      "breadcrumb.order",
      `BreadcrumbList positions are not sequential from 1: ${positions.join(", ")}.`,
      4,
      "Order itemListElement by position 1..n with no gaps or duplicates.",
      "itemListElement.position",
    );
  }

  return pass(
    "breadcrumb.order",
    "BreadcrumbList positions are ordered from 1.",
    4,
    "itemListElement.position",
  );
}

function listItemName(item: JsonLdObject): string | undefined {
  const direct = getString(item["name"]);
  if (direct) {
    return direct;
  }
  const nested = item["item"];
  if (isObject(nested)) {
    return getString(nested["name"]);
  }
  return undefined;
}

function listItemUrl(item: JsonLdObject): string | undefined {
  const nested = item["item"];
  if (typeof nested === "string") {
    return getString(nested);
  }
  if (isObject(nested)) {
    return getString(nested["@id"]) ?? getString(nested["url"]) ?? getString(nested["id"]);
  }
  return getString(item["url"]) ?? getString(item["@id"]);
}
