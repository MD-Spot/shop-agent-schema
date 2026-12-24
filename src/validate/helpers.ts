import type { CheckResult, CheckStatus } from "../types.js";

export function check(
  id: string,
  status: CheckStatus,
  message: string,
  weight: number,
  extras?: { fix?: string; path?: string },
): CheckResult {
  const result: CheckResult = { id, status, message, weight };
  if (extras?.fix) {
    result.fix = extras.fix;
  }
  if (extras?.path) {
    result.path = extras.path;
  }
  return result;
}

export function pass(
  id: string,
  message: string,
  weight: number,
  path?: string,
): CheckResult {
  return check(id, "pass", message, weight, path ? { path } : undefined);
}

export function warn(
  id: string,
  message: string,
  weight: number,
  fix: string,
  path?: string,
): CheckResult {
  return check(id, "warn", message, weight, path ? { fix, path } : { fix });
}

export function fail(
  id: string,
  message: string,
  weight: number,
  fix: string,
  path?: string,
): CheckResult {
  return check(id, "fail", message, weight, path ? { fix, path } : { fix });
}
