/**
 * Formats a USD amount with consistent precision for developer cost views.
 * Invalid financial values (NaN, Infinity) never render as zero-cost ($0.00).
 */
export function formatCurrency(amountUsd: number, decimals = 2): string {
  if (!Number.isFinite(amountUsd)) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amountUsd);
}

/**
 * Formats integer or decimal counts with locale-aware grouping separators.
 */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }

  return new Intl.NumberFormat("en-US").format(value);
}

/**
 * Formats large token counts into compact, readable units (e.g. 1.5M, 250K).
 */
export function formatTokenCount(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) {
    return "0";
  }

  if (tokens >= 1_000_000_000) {
    return `${(tokens / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B`;
  }

  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }

  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }

  return formatNumber(Math.round(tokens));
}
