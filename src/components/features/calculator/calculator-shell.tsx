import Link from "next/link";
import { ArrowLeft, Calculator, Layers } from "lucide-react";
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

const PLANNED_INPUTS = [
  "Task category (chat, summarization, extraction, code generation, classification, reasoning)",
  "Monthly request volume",
  "Average input and output tokens per request",
  "Current baseline model selection",
] as const;

/**
 * Phase 1 structural shell for the workload calculator route.
 */
export function CalculatorShell() {
  return (
    <PageContainer className="py-12 sm:py-16">
      <div className="mb-8 space-y-3">
        <Badge
          variant="outline"
          className="border-primary/30 bg-primary/10 text-primary"
        >
          Phase 1 Route Scaffold
        </Badge>
        <div className="flex items-center gap-3">
          <Calculator className="size-6 text-primary" aria-hidden="true" />
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Workload Calculator
          </h1>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          This route will host the interactive workload profiler and cost
          comparison engine in the next implementation phase.
        </p>
      </div>

      <Card className="border-border bg-card shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2 text-foreground">
            <Layers className="size-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-base font-semibold">
              Planned Workload Parameters
            </CardTitle>
          </div>
          <CardDescription className="text-sm text-muted-foreground">
            Interactive controls and deterministic pricing calculations are
            intentionally deferred until the cost engine and model catalogue are
            implemented.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ul className="space-y-2.5 text-sm text-muted-foreground">
            {PLANNED_INPUTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span
                  className="mt-2 size-1.5 shrink-0 rounded-full bg-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <Separator />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              Domain contracts are defined in{" "}
              <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-foreground">
                src/types/index.ts
              </code>
              .
            </p>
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
