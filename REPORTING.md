# PennyPerToken — Financial Reporting Architecture (Phase 4C)

This document describes the Phase 4C reporting dashboard on `/results`, including presentation selectors, explainability traces, exports, and the shareable savings card.

## Core principles

1. **Zero duplicated financial formulas:** All UI components consume deterministic outputs from `src/lib/cost-engine/` (`MultiWorkloadCostReport`, `WorkloadOptimizationReport`, `OptimizationScenarioResult`, `CalculationTrace`, and `CommitmentDiscountSimulation`).
2. **Estimated savings wording:** Financial results are presented as *estimated savings* grounded in official provider pricing snapshots, never as guaranteed or promised reductions.
3. **Snapshot immutability:** Reports remain pinned to their original `reportPricingDate` and `pricingVersionId`. Missing or unverified pricing is never silently converted to `$0.00`.
4. **Privacy-preserving sharing:** Social-sharing cards and concise clipboard summaries exclude private workload names, raw natural-language prompts, and proprietary model identifiers.

## Module structure

- `src/lib/reports/presentation.ts` — Human-readable labels for providers, task types, quality requirements, commercial tiers, evidence statuses, strategies, and service tiers.
- `src/lib/reports/selectors.ts` — Pure selectors for aggregated waterfall steps, deduplicated top 3 alternative models (with task-specific quality tiers when `taskType` is known), pricing snapshot metadata, contextual risk notes, isolated 20% hypothetical commitment simulation, and concise clipboard summary text.
- `src/lib/reports/export-json.ts` — Versioned JSON export (`schemaVersion: "1.0"`) with sanitized snapshot filenames.
- `src/lib/reports/export-csv.ts` — RFC 4180 CSV export with spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
- `src/lib/reports/share-card.ts` — Deterministic 1200×630 midnight-violet-gold SVG share-card generator and client-side HTMLCanvas PNG rasterizer.

## Dashboard components (`src/components/features/reports/`)

- `report-header.tsx` — Pricing snapshot metadata, workload count, `Edit workload` / `New calculation` actions, and export toolbar.
- `report-export-actions.tsx` — Download JSON, Download CSV, Copy summary, and Download share card controls with independent error/loading states.
- `cost-summary.tsx` — Four-card financial overview distinguishing current actual spend from an undiscounted standard-rate baseline when existing discounts apply.
- `savings-waterfall.tsx` — Accessible sequential waterfall chart using exact `contributionBreakdown` order and values, with an `sr-only` textual summary.
- `cost-comparison.tsx` — Before-vs-after spend bar comparison and incremental lever contribution chart.
- `workload-result-card.tsx` — Per-workload recommendation card integrating alternative models, risk notes, and expandable explainability sections.
- `scenario-comparison.tsx` — Expandable scenario matrix with status filtering (`all`, `eligible`, `conditional`, `ineligible`, `unavailable`) and non-mutating sort modes.
- `alternative-models.tsx` — Up to 3 deduplicated eligible alternative models with verified capacity and capability metadata.
- `calculation-details.tsx` — Expandable *How we calculated this* trace view showing token partitions, input partition reconciliation, rates, component costs, and assumptions.
- `pricing-sources.tsx` — Expandable *Pricing and sources* view listing version IDs, effective dates, applicable rates, official provider URLs, and a link to `/methodology`.
- `recommendation-risks.tsx` — Strategy-specific operational, latency, tokenization, and quality validation notes.
- `commitment-simulation.tsx` — Visually isolated hypothetical 20% committed-capacity simulation (excluded from primary totals).
- `share-card-preview.tsx` — Live 1200×630 SVG preview with PNG download button.
- `results-shell.tsx` — Client shell backed by `sessionStorage` with explicit empty and corrupted-session recovery views.

## Scope boundaries

Database persistence, permanent `/reports/[id]` shareable URLs, email delivery, authentication, and payment flows are intentionally out of scope for Phase 4C.
