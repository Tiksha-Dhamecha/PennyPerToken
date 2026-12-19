import { ShieldAlert } from "lucide-react";
import { selectRelevantRisks } from "@/lib/reports/selectors";
import type { WorkloadOptimizationReport } from "@/types";

interface RecommendationRisksProps {
  workloadReport: WorkloadOptimizationReport;
}

export function RecommendationRisks({
  workloadReport,
}: RecommendationRisksProps) {
  const risks = selectRelevantRisks(workloadReport);

  if (risks.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border/80 bg-background/40 p-3.5 text-xs text-text-secondary">
      <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
        <ShieldAlert className="size-3.5 text-gold" aria-hidden="true" />
        Validation &amp; implementation notes
      </p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
        {risks.map((risk) => (
          <li key={risk}>{risk}</li>
        ))}
      </ul>
    </div>
  );
}
