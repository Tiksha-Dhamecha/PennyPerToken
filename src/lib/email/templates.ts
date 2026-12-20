import { formatCurrency } from "@/lib/utils/format";

export interface ReportEmailTemplateInput {
  to: string;
  reportUrl: string;
  pricingDate: string;
  workloadCount: number;
  currentMonthlyUsd: number | null;
  optimizedMonthlyUsd: number | null;
  monthlySavingsUsd: number | null;
  annualSavingsUsd: number | null;
  savingsPercent: number | null;
  leadType: "save_report" | "consultation_request" | "price_alert";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return "#";
  } catch {
    return "#";
  }
}

export function buildReportEmailTemplate(input: ReportEmailTemplateInput): {
  subject: string;
  textBody: string;
  htmlBody: string;
} {
  const safeUrl = sanitizeHref(input.reportUrl);
  const word = input.workloadCount === 1 ? "workload" : "workloads";

  const currentStr =
    input.currentMonthlyUsd !== null
      ? `${formatCurrency(input.currentMonthlyUsd)}/mo`
      : "Incomplete";
  const optimizedStr =
    input.optimizedMonthlyUsd !== null
      ? `${formatCurrency(input.optimizedMonthlyUsd)}/mo`
      : "Incomplete";
  const monthlySavingsStr =
    input.monthlySavingsUsd !== null
      ? `${formatCurrency(input.monthlySavingsUsd)}/mo`
      : "Pending pricing";
  const annualSavingsStr =
    input.annualSavingsUsd !== null
      ? `${formatCurrency(input.annualSavingsUsd, 0)}/yr`
      : "Pending pricing";
  const reductionStr =
    input.savingsPercent !== null ? `${input.savingsPercent.toFixed(1)}%` : "—";

  const introLine =
    input.leadType === "consultation_request"
      ? "We received your Meterline consultation request. Please note that Meterline is a fictional company for this internship project and this is a saved request record, not a booked meeting."
      : input.leadType === "price_alert"
        ? "We recorded your interest in future LLM price alerts alongside your saved report. Automated price-alert emails are not currently running."
        : "Your deterministic PennyPerToken LLM cost optimization report is saved and ready to share.";

  const subject =
    input.leadType === "consultation_request"
      ? "Your PennyPerToken report & Meterline consultation request"
      : input.leadType === "price_alert"
        ? "Your PennyPerToken report & price-alert registration"
        : `Your PennyPerToken report — Est. ${annualSavingsStr} savings`;

  const textBody = [
    "PennyPerToken — Every token counts.",
    "",
    introLine,
    "",
    `Pricing snapshot: ${input.pricingDate} (${input.workloadCount} ${word})`,
    `Current monthly spend: ${currentStr}`,
    `Estimated optimized spend: ${optimizedStr}`,
    `Estimated monthly savings: ${monthlySavingsStr} (${reductionStr})`,
    `Estimated annual savings: ${annualSavingsStr}`,
    "",
    `View your report: ${safeUrl}`,
    "",
    "Disclaimer: These figures are deterministic financial estimates based on official provider pricing snapshots at the time of calculation. Validate recommendations on representative workloads before production migration.",
    "Your email address is kept private and never appears on public report pages.",
  ].join("\n");

  const htmlBody = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#080A13;color:#F1EEF9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background-color:#101426;border:1px solid #29243D;border-radius:16px;padding:28px;">
      <tr>
        <td>
          <p style="margin:0;font-size:18px;font-weight:700;color:#F1EEF9;">PennyPerToken</p>
          <p style="margin:2px 0 20px;font-size:12px;color:#A09DB4;">Every token counts.</p>

          <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#F1EEF9;">${escapeHtml(introLine)}</p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background-color:#0E1120;border:1px solid #29243D;border-radius:12px;margin-bottom:20px;font-size:13px;">
            <tr>
              <td style="color:#A09DB4;">Pricing snapshot</td>
              <td align="right" style="color:#F1EEF9;font-family:monospace;">${escapeHtml(input.pricingDate)} (${input.workloadCount} ${word})</td>
            </tr>
            <tr>
              <td style="color:#A09DB4;">Current monthly spend</td>
              <td align="right" style="color:#F1EEF9;font-family:monospace;">${escapeHtml(currentStr)}</td>
            </tr>
            <tr>
              <td style="color:#A09DB4;">Estimated optimized spend</td>
              <td align="right" style="color:#A78BFA;font-family:monospace;">${escapeHtml(optimizedStr)}</td>
            </tr>
            <tr>
              <td style="color:#A09DB4;">Estimated monthly savings</td>
              <td align="right" style="color:#34D399;font-family:monospace;font-weight:600;">${escapeHtml(monthlySavingsStr)} (${escapeHtml(reductionStr)})</td>
            </tr>
            <tr>
              <td style="color:#DFC38A;font-weight:600;">Estimated annual savings</td>
              <td align="right" style="color:#DFC38A;font-family:monospace;font-weight:700;font-size:15px;">${escapeHtml(annualSavingsStr)}</td>
            </tr>
          </table>

          <p style="margin:0 0 22px;">
            <a href="${escapeHtml(safeUrl)}" style="display:inline-block;background-color:#A78BFA;color:#080A13;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:999px;">
              View your report
            </a>
          </p>

          <p style="margin:0;font-size:11px;line-height:1.5;color:#9693AC;">
            Disclaimer: Figures above are deterministic estimates calculated from official provider pricing snapshots (${escapeHtml(input.pricingDate)}), not guaranteed production outcomes. Your email address is private and never appears on public report pages.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, textBody, htmlBody };
}
