import { MONTHS_PER_YEAR, TOKENS_PER_MILLION } from "./constants";

/**
 * Computes USD cost for a given token count and rate per 1M tokens.
 * Preserves full floating-point precision for intermediate arithmetic.
 */
export function calculateTokenCostUsd(
  tokenCount: number,
  ratePerMillionUsd: number
): number {
  if (tokenCount === 0 || ratePerMillionUsd === 0) {
    return 0;
  }
  return (tokenCount / TOKENS_PER_MILLION) * ratePerMillionUsd;
}

/**
 * Computes USD storage cost for cached token-hours.
 */
export function calculateStorageCostUsd(
  cachedTokenHours: number,
  ratePerMillionPerHourUsd: number
): number {
  if (cachedTokenHours === 0 || ratePerMillionPerHourUsd === 0) {
    return 0;
  }
  return (cachedTokenHours / TOKENS_PER_MILLION) * ratePerMillionPerHourUsd;
}

/**
 * Converts a 0..100 percentage into a normalized 0..1 fraction.
 */
export function percentToFraction(percent: number): number {
  return percent / 100;
}

/**
 * Computes savings percentage safely, avoiding division by zero when baseline is 0.
 */
export function calculateSavingsPercent(
  baselineMonthlyCostUsd: number,
  monthlySavingsUsd: number
): number {
  if (baselineMonthlyCostUsd <= 0) {
    return 0;
  }
  return (monthlySavingsUsd / baselineMonthlyCostUsd) * 100;
}

export function annualizeMonthlyUsd(monthlyUsd: number): number {
  return monthlyUsd * MONTHS_PER_YEAR;
}

/**
 * Rounds a monetary value for presentation only (never used in intermediate steps).
 */
export function roundForDisplay(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function sumNumbers(values: readonly number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}
