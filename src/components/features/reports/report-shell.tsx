import Link from "next/link";
import { ArrowLeft, FileBarChart2, Hash } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageContainer } from "@/components/ui/page-container";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface ReportShellProps {
  reportId: string;
}

/**
 * Phase 1 structural shell for dynamic cost optimization report pages.
 */
export function ReportShell({ reportId }: ReportShellProps) {
  return (
    <PageContainer className="py-12 sm:py-16">
      <div className="mb-8 space-y-3">
        <Badge
          variant="outline"
          className="border-primary/30 bg-primary/10 text-primary"
        >
          Dynamic Report Route
        </Badge>
        <div className="flex items-center gap-3">
          <FileBarChart2 className="size-6 text-primary" aria-hidden="true" />
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Cost Optimization Report
          </h1>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Hash className="size-4 text-primary" aria-hidden="true" />
          <span>Report ID:</span>
          <code className="rounded border border-border bg-card px-2 py-0.5 font-mono text-xs text-foreground">
            {reportId}
          </code>
        </div>
      </div>

      <Card className="border-border bg-card shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">
            Report Persistence Pending
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Dynamic report routing is active. Database retrieval, baseline cost
            breakdowns, and model recommendations will be connected in later
            phases.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-md border border-border bg-background/60 p-4 text-sm text-muted-foreground">
            No report data is loaded yet for{" "}
            <span className="font-mono text-foreground">{reportId}</span>.
          </div>

          <Separator />

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/calculator"
              className={cn(buttonVariants({ size: "sm" }), "font-medium")}
            >
              Go to Calculator
            </Link>
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "gap-1.5 border-border bg-background hover:bg-secondary"
              )}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to Overview
            </Link>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
