import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "How accurate are the estimates?",
    a: "All token and dollar calculations use deterministic TypeScript formulas and official provider rate tables verified on December 15, 2026. Actual savings depend on your real cache-hit rate, prefix stability, and batch tolerance.",
  },
  {
    q: "Is my data stored?",
    a: "Unfinished calculator drafts stay in your browser's localStorage and active results state uses sessionStorage. When a calculation completes, a sanitized report snapshot (using neutral labels like Workload 1, without private workload names or raw descriptions) is saved in PostgreSQL so shareable public links work for anyone with the URL. Natural-language descriptions submitted for AI extraction are sent to Groq for structured parsing. Email and optional contact details are stored privately only when you submit a lead form, transactional emails are processed via Mailjet, and price-alert interest requires explicit consent (automated price-change alerts are not currently active).",
  },
  {
    q: "Do I need an API key?",
    a: "No. PennyPerToken runs all pricing lookups and optimization math locally against its verified model catalogue without requiring any provider API keys.",
  },
  {
    q: "Will switching models affect quality?",
    a: "Every model is classified per task type (not just by commercial tier). However, same-tier models do not guarantee identical output quality—you should always validate candidates against a representative evaluation set.",
  },
  {
    q: "How are prices maintained?",
    a: "Prices are stored as versioned records with explicit effectiveFrom and effectiveUntil dates (such as Google Gemini 4's January 12, 2027 cache-write change) and traced directly to official provider pricing docs.",
  },
] as const;

export function FaqSection() {
  return (
    <section className="py-16 sm:py-20">
      <PageContainer>
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            FAQ
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Common questions
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {FAQS.map((item) => (
            <div
              key={item.q}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h3 className="text-base font-semibold text-foreground">
                {item.q}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                {item.a}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-6 rounded-2xl border border-border bg-gradient-to-r from-violet-deep/80 via-surface-elevated to-surface p-8 text-center sm:flex-row sm:text-left">
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-foreground sm:text-2xl">
              Ready to audit your token spend?
            </h2>
            <p className="text-sm text-text-secondary">
              Configure your workloads in under 60 seconds and inspect exact
              lever-by-lever savings.
            </p>
          </div>
          <Link
            href="/calculator"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-11 shrink-0 gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
            )}
          >
            Calculate savings
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </PageContainer>
    </section>
  );
}
