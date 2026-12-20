import { NextResponse } from "next/server";
import {
  claimEmailDelivery,
  DatabaseError,
  findPublicReportById,
  insertOrFindLead,
  isDatabaseConfigured,
  recordProductEvent,
  updateEmailDeliveryStatus,
  type LeadType,
} from "@/lib/db";
import {
  buildReportEmailTemplate,
  createEmailProvider,
  EmailError,
  isEmailConfigured,
} from "@/lib/email";
import {
  LEAD_CONFIRMATION_MESSAGES,
  validateServerLeadType,
} from "@/lib/leads/classification";
import { isValidUuid } from "@/lib/reports/public-snapshot";
import { buildPublicReportUrl } from "@/lib/security/app-url";
import { enforceRateLimit } from "@/lib/security/rate-limit-server";

const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const VALID_LEAD_TYPES = new Set<LeadType>([
  "save_report",
  "consultation_request",
  "price_alert",
]);

const VALID_SPEND_BANDS = new Set<string>([
  "under_100",
  "100_500",
  "500_1000",
  "1000_5000",
  "5000_25000",
  "above_25000",
  "prefer_not_to_say",
]);

function cleanOptionalText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Request payload exceeds the allowed size.",
          },
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rateCheck = await enforceRateLimit({
      headers: request.headers,
      endpoint: "api_leads",
      maxRequests: 10,
      windowMs: 60_000,
    });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many requests. Please wait ${rateCheck.retryAfterSeconds}s.`,
          },
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(rateCheck.retryAfterSeconds),
          },
        }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error: {
            code: "DATABASE_NOT_CONFIGURED",
            message: "Lead capture is temporarily unavailable on this server.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST_BODY",
            message: "Request body must be valid JSON.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST_BODY",
            message: "Request body must be a JSON object.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const reportId =
      typeof body.reportId === "string" ? body.reportId.trim() : "";
    if (!isValidUuid(reportId)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REPORT_ID",
            message: "A valid saved report ID is required.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rawEmail =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!rawEmail || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_EMAIL",
            message: "Please enter a valid email address.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const hasExplicitLeadType =
      typeof body.leadType === "string" && body.leadType.trim().length > 0;
    const requestedLeadType = hasExplicitLeadType
      ? (body.leadType as string).trim()
      : null;

    if (
      requestedLeadType !== null &&
      !VALID_LEAD_TYPES.has(requestedLeadType as LeadType)
    ) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_LEAD_TYPE",
            message: "Unsupported submission type.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const companyName = cleanOptionalText(body.companyName, 120);
    const role = cleanOptionalText(body.role, 120);
    const rawSpendBand =
      typeof body.spendBand === "string" ? body.spendBand.trim() : "";
    const spendBand =
      rawSpendBand && VALID_SPEND_BANDS.has(rawSpendBand) ? rawSpendBand : null;

    const priceAlertOptIn = body.priceAlertOptIn === true;

    const report = await findPublicReportById(reportId);
    if (!report) {
      return NextResponse.json(
        {
          error: {
            code: "REPORT_NOT_FOUND",
            message: "The specified report could not be found.",
          },
        },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Validate (or derive if omitted) lead intent server-side against the persisted report
    const leadCheck = validateServerLeadType({
      requestedLeadType: requestedLeadType as LeadType | null,
      monthlySavingsUsd: report.monthlySavingsUsd,
      priceAlertOptIn,
    });
    if (!leadCheck.ok) {
      return NextResponse.json(
        {
          error: {
            code: leadCheck.code,
            message: leadCheck.message,
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    const leadType = leadCheck.leadType;

    const { record: lead, created } = await insertOrFindLead({
      reportId: report.id,
      email: rawEmail,
      companyName,
      role,
      spendBand,
      leadType,
      priceAlertOptIn,
    });

    if (created) {
      const eventType =
        leadType === "consultation_request"
          ? "consultation_requested"
          : leadType === "price_alert"
            ? "price_alert_registered"
            : "email_requested";
      await recordProductEvent(eventType, report.id);
    }

    const reportUrl = buildPublicReportUrl(report.id);

    // Transactional email delivery (separate from marketing/price-alert consent)
    let emailStatus:
      | "provider_accepted"
      | "failed"
      | "unknown"
      | "already_requested"
      | "not_configured" = "not_configured";
    const actionConfirmation = LEAD_CONFIRMATION_MESSAGES[leadType];
    let emailMessage =
      `${actionConfirmation} Transactional email is not configured on this server, so you can copy your public report link directly.`;

    if (isEmailConfigured()) {
      const deliveryClaim = await claimEmailDelivery({
        leadId: lead.id,
        purpose: leadType,
        provider: "mailjet",
      });

      if (!deliveryClaim.claimed) {
        if (deliveryClaim.record.status === "provider_accepted") {
          emailStatus = "already_requested";
          emailMessage =
            `${actionConfirmation} A previous email request for this action was already accepted by our email provider (inbox receipt is not independently confirmed).`;
        } else if (deliveryClaim.record.status === "pending") {
          emailStatus = "already_requested";
          emailMessage =
            `${actionConfirmation} An email delivery request for this action is already in progress.`;
        } else {
          emailStatus = deliveryClaim.record.status;
          emailMessage =
            `${actionConfirmation} Email delivery could not be confirmed earlier. Use your public report link directly.`;
        }
      } else {
        try {
          const emailProvider = createEmailProvider();
          const template = buildReportEmailTemplate({
            to: rawEmail,
            reportUrl,
            pricingDate: report.pricingSnapshotDate,
            workloadCount: report.workloadsSnapshot.length,
            currentMonthlyUsd: report.currentMonthlySpendUsd,
            optimizedMonthlyUsd: report.optimizedMonthlySpendUsd,
            monthlySavingsUsd: report.monthlySavingsUsd,
            annualSavingsUsd: report.annualSavingsUsd,
            savingsPercent: report.savingsPercent,
            leadType,
          });

          const sendResult = await emailProvider.send({
            to: rawEmail,
            subject: template.subject,
            textBody: template.textBody,
            htmlBody: template.htmlBody,
            customId: deliveryClaim.record.id,
          });

          await updateEmailDeliveryStatus({
            id: deliveryClaim.record.id,
            status: "provider_accepted",
            providerMessageId: sendResult.messageId,
          });
          emailStatus = "provider_accepted";
          emailMessage =
            `${actionConfirmation} Our email provider accepted the message for delivery (inbox receipt is not independently confirmed).`;
        } catch (emailErr) {
          const isAmbiguous =
            emailErr instanceof EmailError ? emailErr.ambiguous : true;
          const errorCategory =
            emailErr instanceof EmailError ? emailErr.code : "UNKNOWN_ERROR";
          const nextStatus = isAmbiguous ? "unknown" : "failed";

          await updateEmailDeliveryStatus({
            id: deliveryClaim.record.id,
            status: nextStatus,
            errorCategory,
          });

          emailStatus = nextStatus;
          emailMessage =
            `${actionConfirmation} Email delivery could not be completed. Use your public report link directly.`;
        }
      }
    }

    return NextResponse.json(
      {
        saved: true,
        duplicate: !created,
        leadType,
        reportId: report.id,
        reportUrl,
        emailStatus,
        message: emailMessage,
      },
      { status: created ? 201 : 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof DatabaseError) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message:
              "Temporarily unable to save your request. Your public report link remains available.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to process your request right now.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
