import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, Calculator } from "lucide-react";
import { PublicReportView } from "@/components/features/reports/public-report-view";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  DatabaseError,
  findPublicReportById,
  isDatabaseConfigured,
  recordProductEvent,
} from "@/lib/db";
import { isValidUuid } from "@/lib/reports/public-snapshot";
import {
  buildPublicReportOgImageUrl,
  buildPublicReportUrl,
} from "@/lib/security/app-url";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils/format";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id) || !isDatabaseConfigured()) {
    return {
      title: "Public Report",
      description: "Deterministic LLM cost optimization report.",
    };
  }

  try {
    const record = await findPublicReportById(id);
    if (!record) {
      return {
        title: "Report Not Found",
        description: "The requested cost optimization report does not exist.",
      };
    }

    const annual =
      record.annualSavingsUsd !== null
        ? formatCurrency(Math.max(0, record.annualSavingsUsd), 0)
        : null;
    const pct =
      record.savingsPercent !== null
        ? `${Math.max(0, record.savingsPercent).toFixed(1)}%`
        : null;
    // Root layout template appends " | PennyPerToken" automatically
    const title = annual
      ? `Est. ${annual}/yr LLM Savings`
      : `LLM Cost Report (${record.pricingSnapshotDate})`;
    const description =
      annual && pct
        ? `Estimated ${pct} LLM cost reduction (${annual}/yr) based on official provider pricing snapshot ${record.pricingSnapshotDate}.`
        : `Deterministic LLM cost optimization snapshot from ${record.pricingSnapshotDate}.`;
    const canonicalUrl = buildPublicReportUrl(record.id);
    const ogImageUrl = buildPublicReportOgImageUrl(record.id);
    const ogTitle = `${title} | PennyPerToken`;

    return {
      title,
      description,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        title: ogTitle,
        description,
        url: canonicalUrl,
        siteName: "PennyPerToken",
        type: "website",
        images: [
          {
            url: ogImageUrl,
            width: 1200,
            height: 630,
            type: "image/png",
            alt: "PennyPerToken — Estimated LLM Cost Savings",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: ogTitle,
        description,
        images: [ogImageUrl],
      },
    };
  } catch {
    return {
      title: "Report Unavailable",
      description: "Temporarily unable to load report snapshot.",
    };
  }
}

async function ReportContent({ params }: ReportPageProps) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  if (!isDatabaseConfigured()) {
    return (
      <PageContainer className="flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
        <AlertTriangle className="size-8 text-gold" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-semibold text-foreground">
          Report storage unavailable
        </h1>
        <p className="mt-2 max-w-md text-sm text-text-secondary">
          Database persistence is not configured on this server. You can still run
          deterministic calculations locally in the calculator.
        </p>
        <Link
          href="/calculator"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          <Calculator className="size-4" aria-hidden="true" />
          Open calculator
        </Link>
      </PageContainer>
    );
  }

  let record;
  try {
    record = await findPublicReportById(id);
  } catch (err) {
    const isDbError = err instanceof DatabaseError;
    return (
      <PageContainer className="flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
        <AlertTriangle className="size-8 text-gold" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-semibold text-foreground">
          Temporarily unable to load report
        </h1>
        <p className="mt-2 max-w-md text-sm text-text-secondary">
          {isDbError
            ? "The report database is temporarily unavailable. Please refresh in a few moments."
            : "An unexpected error occurred while reading this snapshot."}
        </p>
        <Link
          href="/calculator"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          <Calculator className="size-4" aria-hidden="true" />
          Go to calculator
        </Link>
      </PageContainer>
    );
  }

  if (!record) {
    notFound();
  }

  await recordProductEvent("public_report_opened", record.id);
  const publicUrl = buildPublicReportUrl(record.id);

  return (
    <PublicReportView
      reportId={record.id}
      publicUrl={publicUrl}
      report={record.reportSnapshot}
      workloads={record.workloadsSnapshot}
    />
  );
}

export default function ReportPage({ params }: ReportPageProps) {
  return (
    <Suspense
      fallback={
        <PageContainer className="py-12 sm:py-16">
          <div className="space-y-4">
            <div className="h-10 w-64 animate-pulse rounded-lg bg-surface-elevated" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="h-32 animate-pulse rounded-2xl bg-card" />
              <div className="h-32 animate-pulse rounded-2xl bg-card" />
              <div className="h-32 animate-pulse rounded-2xl bg-card" />
              <div className="h-32 animate-pulse rounded-2xl bg-card" />
            </div>
          </div>
        </PageContainer>
      }
    >
      <ReportContent params={params} />
    </Suspense>
  );
}
