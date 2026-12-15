import { Cpu, FileBarChart2, SlidersHorizontal } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageContainer } from "@/components/ui/page-container";

const WORKFLOW_PILLARS = [
  {
    icon: SlidersHorizontal,
    title: "Workload Profiling",
    description:
      "Capture request volume, average input/output token distributions, and task complexity for each production endpoint.",
  },
  {
    icon: Cpu,
    title: "Model Economics",
    description:
      "Compare baseline spend against alternative models using a structured catalogue and deterministic cost engine.",
  },
  {
    icon: FileBarChart2,
    title: "Shareable Cost Reports",
    description:
      "Generate reproducible optimization reports with clear savings breakdowns at dedicated, linkable report routes.",
  },
] as const;

/**
 * Three-column overview of the PennyPerToken optimization workflow.
 */
export function ArchitectureOverview() {
  return (
    <section className="py-16 sm:py-20">
      <PageContainer>
        <div className="mb-10 max-w-2xl space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            Built for transparent token economics
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            Designed with strict separation between cost calculation logic,
            model metadata, and presentation views.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {WORKFLOW_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Card
                key={pillar.title}
                className="border-border bg-card shadow-sm"
              >
                <CardHeader className="space-y-3">
                  <div className="flex size-9 items-center justify-center rounded-md border border-primary/25 bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    {pillar.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </PageContainer>
    </section>
  );
}
