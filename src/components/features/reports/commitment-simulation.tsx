import { formatCurrency } from "@/lib/utils/format";
import type { CommitmentDiscountSimulation } from "@/types";

interface CommitmentSimulationProps {
  simulation: CommitmentDiscountSimulation | null;
}

/**
 * Visually isolated hypothetical 20% committed-capacity simulation.
 * Never added to primary estimated savings totals.
 */
export function CommitmentSimulation({
  simulation,
}: CommitmentSimulationProps) {
  if (!simulation) {
    return null;
  }

  return (
    <section
      aria-label="Hypothetical commitment discount simulation"
      className="rounded-2xl border border-gold/40 bg-gradient-to-br from-surface-elevated/90 via-card to-card p-6 shadow-md shadow-black/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <span className="inline-flex rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold">
            Hypothetical Simulation &middot; Not Included in Totals
          </span>
          <h2 className="text-base font-semibold text-foreground">
            {simulation.label}
          </h2>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-border/80 bg-background/60 p-4">
          <p className="text-[11px] text-text-secondary">
            Current optimized cost
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
            {formatCurrency(simulation.baseMonthlyCostUsd)}/mo
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-background/60 p-4">
          <p className="text-[11px] text-text-secondary">
            With hypothetical {simulation.discountPercent}% discount
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-primary tabular-nums">
            {formatCurrency(simulation.discountedMonthlyCostUsd)}/mo
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-background/60 p-4">
          <p className="text-[11px] text-text-secondary">
            Additional monthly savings
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-gold tabular-nums">
            {formatCurrency(simulation.hypotheticalMonthlySavingsUsd)}/mo
          </p>
        </div>

        <div className="rounded-xl border border-border/80 bg-background/60 p-4">
          <p className="text-[11px] text-text-secondary">
            Additional annual savings
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-gold tabular-nums">
            {formatCurrency(simulation.hypotheticalAnnualizedSavingsUsd, 0)}/yr
          </p>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {simulation.disclaimer}
      </p>
    </section>
  );
}
