import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Cpu,
  DatabaseZap,
  GitBranch,
  ShieldCheck,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

const CAPABILITIES = [
  {
    icon: Cpu,
    title: "Quality-aware model substitution",
    description:
      "Separates commercial branding from task-specific quality tiers across chat, classification, summarization, coding, RAG, and agents.",
  },
  {
    icon: DatabaseZap,
    title: "Prompt caching",
    description:
      "Models OpenAI 128-token blocks, Anthropic 5m/1h TTLs, Gemini 4,096-token thresholds, and shared vs. separate cache storage.",
  },
  {
    icon: Clock,
    title: "Batch processing",
    description:
      "Routes latency-tolerant traffic to verified batch discounts without double-counting existing batch usage or unsupported providers.",
  },
  {
    icon: GitBranch,
    title: "Intelligent request routing",
    description:
      "Splits easy, routine requests onto cost-efficient models while keeping complex requests on your current frontier model.",
  },
] as const;

const TRUST_PILLARS = [
  "Official provider pricing verified December 15, 2026",
  "100% deterministic financial arithmetic — never LLM-guessed",
  "Task-specific quality gates and capacity validation",
  "Explicit assumptions, missing-data states, and trade-offs",
] as const;

export function OptimizationFeatures() {
  return (
    <section className="border-b border-border/80 py-16 sm:py-20">
      <PageContainer>
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Optimization levers
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Every lever accounted for, nothing double-counted
          </h2>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
              >
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-2xl border border-border bg-surface-elevated/60 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-gold">
                <ShieldCheck className="size-4" aria-hidden="true" />
                Trust &amp; methodology
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Built for FinOps audits, not black-box estimates
              </h3>
              <ul className="grid gap-2 text-sm text-text-secondary sm:grid-cols-2 sm:gap-x-8">
                {TRUST_PILLARS.map((pillar) => (
                  <li key={pillar} className="flex items-start gap-2">
                    <span
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-gold"
                      aria-hidden="true"
                    />
                    <span>{pillar}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/methodology"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "shrink-0 gap-2 rounded-full border-border bg-card px-5 text-foreground hover:bg-surface-elevated"
              )}
            >
              View model prices &amp; methodology
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
