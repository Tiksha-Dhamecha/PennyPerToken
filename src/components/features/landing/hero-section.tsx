import { PageContainer } from "@/components/ui/page-container";
import { ExampleReportPreview } from "./example-report-preview";
import { HeroIntake } from "./hero-intake";

/**
 * Two-column landing hero pairing plain-English workload intake with a live
 * deterministic cost-engine optimization preview.
 */
export function HeroSection() {
  return (
    <section className="border-b border-border/80 py-14 sm:py-20 lg:py-24">
      <PageContainer>
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center rounded-full border border-gold/30 bg-gold/10 px-3.5 py-1 text-xs font-medium text-gold">
              LLM FinOps for real workloads
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
                Your LLM bill, trimmed.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-text-secondary sm:text-lg">
                Describe your workload in plain English. See what you spend,
                which cheaper models fit, and what you&apos;re leaving on the
                table.
              </p>
            </div>

            <div className="max-w-xl pt-1">
              <HeroIntake />
            </div>
          </div>

          <div className="lg:col-span-5">
            <ExampleReportPreview />
          </div>
        </div>
      </PageContainer>
    </section>
  );
}
