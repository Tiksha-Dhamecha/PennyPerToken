import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatNumber,
  formatTokenCount,
} from "@/lib/utils/format";

describe("format utilities", () => {
  it("formats USD currency with default and custom decimals and rejects non-finite values", () => {
    expect(formatCurrency(1234.5)).toBe("$1,234.50");
    expect(formatCurrency(0.0042, 4)).toBe("$0.0042");
    expect(formatCurrency(Number.NaN)).toBe("N/A");
    expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe("N/A");
    expect(formatCurrency(Number.NEGATIVE_INFINITY)).toBe("N/A");
  });

  it("formats whole numbers with grouping separators", () => {
    expect(formatNumber(2500000)).toBe("2,500,000");
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("0");
  });

  it("formats token counts into compact readable units", () => {
    expect(formatTokenCount(0)).toBe("0");
    expect(formatTokenCount(-10)).toBe("0");
    expect(formatTokenCount(850)).toBe("850");
    expect(formatTokenCount(12_500)).toBe("12.5K");
    expect(formatTokenCount(2_000_000)).toBe("2M");
    expect(formatTokenCount(1_500_000_000)).toBe("1.5B");
  });
});
