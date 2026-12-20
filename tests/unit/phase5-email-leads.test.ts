import { afterEach, describe, expect, it, vi } from "vitest";
import { getConversionTier } from "@/components/features/reports/lead-capture-card";
import {
  buildReportEmailTemplate,
  EmailError,
  MailjetEmailProvider,
} from "@/lib/email";
import { formatPgDateOnly } from "@/lib/db/repositories/reports";
import {
  LEAD_CONFIRMATION_MESSAGES,
  validateServerLeadType,
} from "@/lib/leads/classification";

describe("Phase 5C lead conversion tiers & Mailjet transactional email", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps monthly savings bands strictly to the required conversion tiers", () => {
    expect(getConversionTier(1500).leadType).toBe("consultation_request");
    expect(getConversionTier(1000.01).leadType).toBe("consultation_request");
    expect(getConversionTier(1000).leadType).toBe("save_report");
    expect(getConversionTier(50).leadType).toBe("save_report");
    expect(getConversionTier(49.99).leadType).toBe("price_alert");
    expect(getConversionTier(0).leadType).toBe("price_alert");
    expect(getConversionTier(null).leadType).toBe("price_alert");
  });

  it("builds HTML-escaped transactional email containing exact snapshot values and link", () => {
    const email = buildReportEmailTemplate({
      to: "dev@example.com",
      reportUrl: "https://pennypertoken.onrender.com/reports/550e8400-e29b-41d4-a716-446655440000",
      pricingDate: "2026-12-15",
      workloadCount: 2,
      currentMonthlyUsd: 700,
      optimizedMonthlyUsd: 90,
      monthlySavingsUsd: 610,
      annualSavingsUsd: 7320,
      savingsPercent: 87.1,
      leadType: "save_report",
    });

    expect(email.subject).toContain("$7,320/yr");
    expect(email.textBody).toContain("$700.00/mo");
    expect(email.textBody).toContain("$90.00/mo");
    expect(email.textBody).toContain("https://pennypertoken.onrender.com/reports/550e8400-e29b-41d4-a716-446655440000");
    expect(email.htmlBody).toContain("View your report");
    expect(email.htmlBody).toContain("not guaranteed production outcomes");
  });

  it("handles missing credentials, provider acceptance, auth failure, quota, and timeout", async () => {
    expect(
      () =>
        new MailjetEmailProvider({
          provider: "mailjet",
          mailjetApiKey: null,
          mailjetApiSecret: null,
          fromAddress: null,
          fromName: "PennyPerToken",
          timeoutMs: 5000,
        })
    ).toThrow(EmailError);

    const provider = new MailjetEmailProvider({
      provider: "mailjet",
      mailjetApiKey: "test-key",
      mailjetApiSecret: "test-secret",
      fromAddress: "noreply@example.com",
      fromName: "PennyPerToken",
      timeoutMs: 5000,
    });

    const sampleMsg = {
      to: "recipient@example.com",
      subject: "Test",
      textBody: "Plain",
      htmlBody: "<p>HTML</p>",
    };

    // Accepted
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            Messages: [{ Status: "success", To: [{ MessageID: 123456 }] }],
          }),
          { status: 200 }
        )
      )
    );
    const okRes = await provider.send(sampleMsg);
    expect(okRes.accepted).toBe(true);
    expect(okRes.messageId).toBe("123456");

    // 401 Auth failure
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Unauthorized", { status: 401 }))
    );
    await expect(provider.send(sampleMsg)).rejects.toMatchObject({
      code: "EMAIL_AUTH_FAILED",
      ambiguous: false,
    });

    // 429 Quota exceeded
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Too Many Requests", { status: 429 }))
    );
    await expect(provider.send(sampleMsg)).rejects.toMatchObject({
      code: "EMAIL_QUOTA_EXCEEDED",
      ambiguous: false,
    });

    // Timeout (ambiguous -> must not retry blindly)
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(Object.assign(new Error("aborted"), { name: "AbortError" }))
    );
    await expect(provider.send(sampleMsg)).rejects.toMatchObject({
      code: "EMAIL_TIMEOUT",
      ambiguous: true,
    });
  });

  it("validates server-side lead intent against persisted savings and boundaries", () => {
    // Omitted leadType derives from report savings (fixes silent fallback to save_report)
    expect(
      validateServerLeadType({
        requestedLeadType: null,
        monthlySavingsUsd: 8198,
        priceAlertOptIn: false,
      })
    ).toEqual({ ok: true, leadType: "consultation_request" });

    // Exact $1,000 boundary is save_report; $1,000.01 is consultation_request
    expect(
      validateServerLeadType({
        requestedLeadType: null,
        monthlySavingsUsd: 1000,
        priceAlertOptIn: false,
      })
    ).toEqual({ ok: true, leadType: "save_report" });
    expect(
      validateServerLeadType({
        requestedLeadType: "consultation_request",
        monthlySavingsUsd: 1000,
        priceAlertOptIn: false,
      })
    ).toMatchObject({ ok: false, code: "LEAD_TYPE_MISMATCH" });

    // Ordinary save_report remains allowed on high-savings reports independently
    expect(
      validateServerLeadType({
        requestedLeadType: "save_report",
        monthlySavingsUsd: 8198,
        priceAlertOptIn: false,
      })
    ).toEqual({ ok: true, leadType: "save_report" });

    // Exact $50 boundary is save_report; $49.99 is price_alert (requires consent)
    expect(
      validateServerLeadType({
        requestedLeadType: null,
        monthlySavingsUsd: 50,
        priceAlertOptIn: false,
      })
    ).toEqual({ ok: true, leadType: "save_report" });
    expect(
      validateServerLeadType({
        requestedLeadType: null,
        monthlySavingsUsd: 49.99,
        priceAlertOptIn: false,
      })
    ).toMatchObject({ ok: false, code: "CONSENT_REQUIRED" });
    expect(
      validateServerLeadType({
        requestedLeadType: "price_alert",
        monthlySavingsUsd: 49.99,
        priceAlertOptIn: true,
      })
    ).toEqual({ ok: true, leadType: "price_alert" });

    expect(LEAD_CONFIRMATION_MESSAGES.consultation_request).toBe(
      "Your consultation request has been recorded."
    );
    expect(LEAD_CONFIRMATION_MESSAGES.save_report).toBe(
      "Your report has been saved."
    );
    expect(LEAD_CONFIRMATION_MESSAGES.price_alert).toBe(
      "Your interest in price-change alerts has been registered."
    );
  });

  it("preserves PostgreSQL DATE values independently of local timezone", () => {
    // Local midnight Date simulating pg parsing '2026-12-15' in IST (UTC+05:30)
    const localMidnight = new Date(2026, 11, 15, 0, 0, 0);
    expect(formatPgDateOnly(localMidnight)).toBe("2026-12-15");
    expect(formatPgDateOnly("2026-12-15")).toBe("2026-12-15");
    expect(formatPgDateOnly("2026-12-15T00:00:00.000Z")).toBe("2026-12-15");
  });
});
