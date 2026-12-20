export type LeadType = "save_report" | "consultation_request" | "price_alert";

export const HIGH_SAVINGS_THRESHOLD_USD = 1_000;
export const MEDIUM_SAVINGS_THRESHOLD_USD = 50;

export const LEAD_CONFIRMATION_MESSAGES: Record<LeadType, string> = {
  consultation_request: "Your consultation request has been recorded.",
  save_report: "Your report has been saved.",
  price_alert: "Your interest in price-change alerts has been registered.",
};

/**
 * Classifies the default lead conversion tier from monthly estimated savings.
 * - > $1,000/mo  -> consultation_request
 * - $50-$1,000/mo -> save_report
 * - < $50/mo or unavailable -> price_alert
 */
export function classifyLeadTierBySavings(
  monthlySavingsUsd: number | null
): LeadType {
  if (
    monthlySavingsUsd !== null &&
    Number.isFinite(monthlySavingsUsd) &&
    monthlySavingsUsd > HIGH_SAVINGS_THRESHOLD_USD
  ) {
    return "consultation_request";
  }
  if (
    monthlySavingsUsd !== null &&
    Number.isFinite(monthlySavingsUsd) &&
    monthlySavingsUsd >= MEDIUM_SAVINGS_THRESHOLD_USD
  ) {
    return "save_report";
  }
  return "price_alert";
}

/**
 * Server-side validation of requested lead intent against the persisted report.
 * - If no leadType is supplied, derives it from the persisted report's savings.
 * - `save_report` is always allowed independently for any valid report.
 * - `consultation_request` requires monthly savings strictly > $1,000.
 * - `price_alert` requires explicit opt-in consent.
 */
export function validateServerLeadType(params: {
  requestedLeadType: LeadType | null;
  monthlySavingsUsd: number | null;
  priceAlertOptIn: boolean;
}): { ok: true; leadType: LeadType } | { ok: false; code: string; message: string } {
  const leadType =
    params.requestedLeadType ?? classifyLeadTierBySavings(params.monthlySavingsUsd);

  if (leadType === "consultation_request") {
    if (
      params.monthlySavingsUsd === null ||
      !Number.isFinite(params.monthlySavingsUsd) ||
      params.monthlySavingsUsd <= HIGH_SAVINGS_THRESHOLD_USD
    ) {
      return {
        ok: false,
        code: "LEAD_TYPE_MISMATCH",
        message:
          "Consultation requests are only available for reports with estimated monthly savings above $1,000.",
      };
    }
  }

  if (leadType === "price_alert" && !params.priceAlertOptIn) {
    return {
      ok: false,
      code: "CONSENT_REQUIRED",
      message:
        "Please confirm explicit consent before registering for future price-alert interest.",
    };
  }

  return { ok: true, leadType };
}
