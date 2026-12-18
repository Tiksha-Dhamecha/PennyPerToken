import Link from "next/link";
import { ArrowLeft, Calculator } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

export default function NotFoundPage() {
  return (
    <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-gold">
        404 &mdash; Route Not Found
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        This page could not be found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
        The route you requested does not exist or has moved. Return to the
        overview or open the workload calculator.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "gap-2 rounded-full border-border bg-card px-5 text-foreground hover:bg-surface-elevated"
          )}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to overview
        </Link>
        <Link
          href="/calculator"
          className={cn(
            buttonVariants(),
            "gap-2 rounded-full bg-primary px-5 text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          <Calculator className="size-4" aria-hidden="true" />
          Calculate savings
        </Link>
      </div>
    </PageContainer>
  );
}
