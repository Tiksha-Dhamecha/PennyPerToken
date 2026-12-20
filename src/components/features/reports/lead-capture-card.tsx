"use client";

import { useState, type FormEvent } from "react";
import { Bell, CalendarClock, CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils/format";

import {
  classifyLeadTierBySavings,
  LEAD_CONFIRMATION_MESSAGES,
  type LeadType,
} from "@/lib/leads/classification";

export type { LeadType };

interface LeadCaptureCardProps {
  reportId: string | null;
  reportUrl: string | null;
  monthlySavingsUsd: number | null;
  persistenceStatus: "idle" | "saving" | "saved" | "failed";
  onRetrySave?: () => void;
}

const SPEND_BAND_OPTIONS = [
  { value: "", label: "Select spend band (optional)" },
  { value: "under_100", label: "Under $100 / mo" },
  { value: "100_500", label: "$100 – $500 / mo" },
  { value: "500_1000", label: "$500 – $1,000 / mo" },
  { value: "1000_5000", label: "$1,000 – $5,000 / mo" },
  { value: "5000_25000", label: "$5,000 – $25,000 / mo" },
  { value: "above_25000", label: "Above $25,000 / mo" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export function getConversionTier(monthlySavingsUsd: number | null): {
  leadType: LeadType;
  badge: string;
  heading: string;
  description: string;
  submitLabel: string;
} {
  const tierType = classifyLeadTierBySavings(monthlySavingsUsd);
  if (tierType === "consultation_request") {
    return {
      leadType: "consultation_request",
      badge: "Meterline · High-Impact Savings",
      heading: "Request a 15-minute call",
      description: `Your estimate shows ${formatCurrency(monthlySavingsUsd!)}/mo in potential savings. Explore committed API capacity and intelligent routing options with Meterline. Note: Meterline is a fictional company for this internship project — this stores a consultation request, not a booked calendar meeting.`,
      submitLabel: "Request a 15-minute call",
    };
  }
  if (tierType === "save_report") {
    return {
      leadType: "save_report",
      badge: "Save & Share Report",
      heading: "Email yourself this report",
      description:
        "Save a permanent snapshot and receive the shareable link by email so your team can review assumptions and calculations anytime.",
      submitLabel: "Email me this report",
    };
  }
  return {
    leadType: "price_alert",
    badge: "Price Drop Interest",
    heading: "Notify me when prices drop",
    description:
      "Limited or no additional savings were identified under your current assumptions. Register interest for future pricing changes (note: automated price-alert emails are not currently active).",
    submitLabel: "Notify me when prices drop",
  };
}

export function LeadCaptureCard({
  reportId,
  reportUrl,
  monthlySavingsUsd,
  persistenceStatus,
  onRetrySave,
}: LeadCaptureCardProps) {
  const tier = getConversionTier(monthlySavingsUsd);
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [priceAlertOptIn, setPriceAlertOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    message: string;
    emailStatus: string;
    reportUrl: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!reportId) {
      setError("Save the public report first before submitting your email.");
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (tier.leadType === "price_alert" && !priceAlertOptIn) {
      setError("Please check the consent box to register price-alert interest.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId,
          email: trimmedEmail,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          spendBand: spendBand || undefined,
          leadType: tier.leadType,
          priceAlertOptIn: tier.leadType === "price_alert" ? true : priceAlertOptIn,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data?.error?.message ?? "Unable to save your request right now.");
        return;
      }

      setResult({
        message: data.message ?? LEAD_CONFIRMATION_MESSAGES[tier.leadType],
        emailStatus: data.emailStatus,
        reportUrl: data.reportUrl ?? reportUrl ?? "",
      });
    } catch {
      setError("Network error while saving your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const Icon =
    tier.leadType === "consultation_request"
      ? CalendarClock
      : tier.leadType === "price_alert"
        ? Bell
        : Mail;

  const disabled = !reportId || persistenceStatus === "saving" || submitting;

  return (
    <section
      aria-label={tier.heading}
      className={cn(
        "rounded-2xl border p-6 shadow-md shadow-black/25 print:hidden",
        tier.leadType === "consultation_request"
          ? "border-gold/50 bg-gradient-to-br from-surface-elevated via-card to-card"
          : "border-border bg-card"
      )}
    >
      <div className="space-y-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider",
            tier.leadType === "consultation_request"
              ? "border-gold/40 bg-gold/10 text-gold"
              : "border-primary/40 bg-primary/10 text-primary"
          )}
        >
          <Icon className="size-3" aria-hidden="true" />
          {tier.badge}
        </span>
        <h2 className="text-lg font-semibold text-foreground">{tier.heading}</h2>
        <p className="max-w-2xl text-xs leading-relaxed text-text-secondary">
          {tier.description}
        </p>
      </div>

      {!reportId && persistenceStatus === "failed" && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-gold/10 p-3.5 text-xs text-gold"
        >
          <span>
            Unable to save a shareable report link right now. You can still export
            JSON, CSV, or PNG above.
          </span>
          {onRetrySave && (
            <button
              type="button"
              onClick={onRetrySave}
              className="cursor-pointer rounded-full border border-gold/50 bg-background px-3 py-1 font-medium text-gold hover:bg-surface-elevated"
            >
              Retry save
            </button>
          )}
        </div>
      )}

      {result ? (
        <div
          role="status"
          className="mt-5 space-y-2 rounded-xl border border-success/40 bg-success/10 p-4 text-xs"
        >
          <p className="flex items-center gap-2 font-semibold text-success">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            {result.emailStatus === "provider_accepted"
              ? "Recorded · Email accepted by provider"
              : "Recorded"}
          </p>
          <p className="text-foreground">{result.message}</p>
          {result.reportUrl && (
            <p className="break-all font-mono text-[11px] text-primary">
              Public link: {result.reportUrl}
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-foreground">
                Email address <span className="text-gold">*</span>
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-text-secondary">
                Company name (optional)
              </span>
              <input
                type="text"
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Inc."
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-text-secondary">
                Role (optional)
              </span>
              <input
                type="text"
                maxLength={120}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Engineering Lead"
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-text-secondary">
                Monthly LLM spend (optional)
              </span>
              <select
                value={spendBand}
                onChange={(e) => setSpendBand(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
              >
                {SPEND_BAND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {tier.leadType === "price_alert" && (
            <label className="flex items-start gap-2.5 text-xs text-text-secondary">
              <input
                type="checkbox"
                checked={priceAlertOptIn}
                onChange={(e) => setPriceAlertOptIn(e.target.checked)}
                className="mt-0.5 size-4 rounded border-border accent-primary"
              />
              <span>
                I explicitly consent to registering my email for future LLM
                price-drop alert interest (no automated marketing emails are sent
                today).
              </span>
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
              Contact details stay private and never appear on public report links.
            </p>

            <button
              type="submit"
              disabled={disabled}
              className={cn(
                buttonVariants({ size: "sm" }),
                tier.leadType === "consultation_request"
                  ? "h-10 cursor-pointer rounded-full bg-gold px-5 font-semibold text-background hover:bg-gold/90 disabled:opacity-50"
                  : "h-10 cursor-pointer rounded-full bg-primary px-5 font-semibold text-primary-foreground hover:bg-[#C4B5FD] disabled:opacity-50"
              )}
            >
              {submitting
                ? "Submitting..."
                : persistenceStatus === "saving"
                  ? "Saving report..."
                  : tier.submitLabel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
