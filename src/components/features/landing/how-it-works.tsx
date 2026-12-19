import { PageContainer } from "@/components/ui/page-container";

const STEPS = [
  {
    number: "01",
    title: "Describe your workload",
    description:
      "Enter monthly request volume, average input and output token lengths, task category, and quality tolerance.",
  },
  {
    number: "02",
    title: "Analyze costs and optimization opportunities",
    description:
      "Our deterministic engine evaluates official pricing versions, context cliffs, caching rules, batch windows, and eligible alternatives.",
  },
  {
    number: "03",
    title: "Discover potential savings",
    description:
      "Review ranked recommendations with exact monthly and annualized USD savings, trade-offs, and step-by-step calculation traces.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-b border-border/80 py-16 sm:py-20">
      <PageContainer>
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            How it works
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Transparent token economics in three steps
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-border bg-card p-6 shadow-sm"
            >
              <span className="font-mono text-xs font-semibold text-gold">
                {step.number}
              </span>
              <h3 className="mt-3 text-base font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
