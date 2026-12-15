import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportShell } from "@/components/features/reports/report-shell";
import { PageContainer } from "@/components/ui/page-container";

interface ReportPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { id } = await params;

  return {
    title: `Report ${id}`,
    description: `Cost optimization report ${id} for PennyPerToken.`,
  };
}

async function ReportContent({ params }: ReportPageProps) {
  const { id } = await params;

  return <ReportShell reportId={id} />;
}

export default function ReportPage({ params }: ReportPageProps) {
  return (
    <Suspense
      fallback={
        <PageContainer className="py-12 sm:py-16">
          <div className="h-48 animate-pulse rounded-lg border border-border bg-card" />
        </PageContainer>
      }
    >
      <ReportContent params={params} />
    </Suspense>
  );
}
