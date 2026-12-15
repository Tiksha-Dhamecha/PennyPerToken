import Link from "next/link";
import { ArrowRight, FileBarChart2, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

/**
 * Primary landing hero introducing PennyPerToken and its core navigation paths.
 */
export function HeroSection() {
  return (
    <section className="border-b border-border py-20 sm:py-28">
      <PageContainer>
        <div className="max-w-3xl space-y-6">
          <Badge
            variant="outline"
            className="gap-1.5 border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary"
          >
            <Terminal className="size-3.5" aria-hidden="true" />
            LLM Cost Optimizer
          </Badge>

          <div className="space-y-4">
            <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
              Smarter models.{" "}
              <span className="text-primary">Lower costs.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              PennyPerToken helps engineering teams analyze LLM API spend,
              evaluate token economics across workloads, and identify practical
              cost-optimization opportunities without sacrificing output quality.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/calculator"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-10 gap-2 px-5 font-medium"
              )}
            >
              Workload Calculator
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>

            <Link
              href="/reports/sample"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-10 gap-2 border-border bg-card px-5 font-medium text-foreground hover:bg-secondary"
              )}
            >
              <FileBarChart2 className="size-4 text-muted-foreground" aria-hidden="true" />
              View Report Route
            </Link>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
