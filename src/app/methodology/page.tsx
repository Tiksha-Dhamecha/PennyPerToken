import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import {
  getAllModels,
  getAllProviders,
  getApplicablePricing,
} from "@/lib/models";
import { DEFAULT_REPORT_PRICING_DATE } from "@/lib/calculator/presets";
import { formatCurrency, formatTokenCount } from "@/lib/utils/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Model Prices & Methodology",
  description:
    "Verified LLM pricing table, task-specific quality tiers, optimization rules, and official provider references.",
};

export default function MethodologyPage() {
  const providers = getAllProviders();
  const models = getAllModels();

  return (
    <PageContainer className="space-y-12 py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-4 border-b border-border/80 pb-8 sm:flex-row sm:items-end">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Pricing &amp; FinOps Methodology
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Model prices &amp; methodology
          </h1>
          <p className="text-sm leading-relaxed text-text-secondary sm:text-base">
            Every rate below comes directly from our versioned TypeScript
            catalogue (verified{" "}
            <span className="font-mono text-foreground">
              {DEFAULT_REPORT_PRICING_DATE}
            </span>
            ). Unknown rates remain explicitly unverified—never coerced to zero.
          </p>
        </div>

        <Link
          href="/calculator"
          className={cn(
            buttonVariants({ size: "default" }),
            "h-10 shrink-0 gap-2 rounded-full bg-primary px-5 font-semibold text-primary-foreground hover:bg-[#C4B5FD]"
          )}
        >
          Calculate savings
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground">
          Verified Model Catalogue ({models.length} models across{" "}
          {providers.length} providers)
        </h2>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-md shadow-black/25">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-border bg-surface-elevated/70 text-text-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Model</th>
                <th className="px-4 py-3 font-semibold">Provider</th>
                <th className="px-4 py-3 font-semibold">Tier</th>
                <th className="px-4 py-3 font-semibold text-right">Input / 1M</th>
                <th className="px-4 py-3 font-semibold text-right">Output / 1M</th>
                <th className="px-4 py-3 font-semibold text-right">Cache Read</th>
                <th className="px-4 py-3 font-semibold text-right">Batch</th>
                <th className="px-4 py-3 font-semibold text-right">Context</th>
                <th className="px-4 py-3 font-semibold text-right">Max Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {models.map((model) => {
                const pricingRes = getApplicablePricing(
                  model.id,
                  DEFAULT_REPORT_PRICING_DATE,
                  0,
                  "standard"
                );
                const p = pricingRes.ok ? pricingRes.value : null;
                const cacheRead = p?.cachePricing.cacheReadPerMillion ?? null;
                const batchIn = p?.batchPricing.inputPerMillion ?? null;
                const batchDiscount = p?.batchPricing.discountAvailable ?? false;

                return (
                  <tr key={model.id} className="hover:bg-surface-elevated/30">
                    <td className="px-4 py-3 font-medium text-foreground">
                      <div>{model.displayName}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {model.apiModelId}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">
                      {model.hostingProvider}
                    </td>
                    <td className="px-4 py-3 capitalize text-text-secondary">
                      {model.commercialTier}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-foreground tabular-nums">
                      {p ? formatCurrency(p.effectivePricing.inputPerMillion) : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-foreground tabular-nums">
                      {p ? formatCurrency(p.effectivePricing.outputPerMillion) : "N/A"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-text-secondary tabular-nums">
                      {cacheRead !== null ? formatCurrency(cacheRead, 3) : "Unverified"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-text-secondary tabular-nums">
                      {batchIn !== null
                        ? batchDiscount
                          ? `${formatCurrency(batchIn, 3)} (disc.)`
                          : `${formatCurrency(batchIn, 3)} (std)`
                        : "Unsupported"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-text-secondary tabular-nums">
                      {formatTokenCount(model.contextWindow)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-text-secondary tabular-nums">
                      {model.maxOutputTokens !== null
                        ? formatTokenCount(model.maxOutputTokens)
                        : "Unverified"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold text-foreground">
            Deterministic Engine Rules
          </h2>
          <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-text-secondary">
            <li>
              <strong className="text-foreground">Mutually exclusive tokens:</strong>{" "}
              <code className="font-mono text-primary">
                ordinaryInput + cacheRead + cacheWrite = totalInput
              </code>
              . Cache-write replacement prices are never added on top of
              ordinary input rates.
            </li>
            <li>
              <strong className="text-foreground">Long-context cliffs:</strong>{" "}
              OpenAI GPT-6 models scale above 272,000 input tokens; Claude
              Haiku 5.5 scales above 100,000 total input tokens.
            </li>
            <li>
              <strong className="text-foreground">Versioned transitions:</strong>{" "}
              Google Gemini 4 implicit caching transitions on January 12, 2027
              to 1.25x cache-write pricing (Batch API exempt initially).
            </li>
            <li>
              <strong className="text-foreground">No double-counting:</strong>{" "}
              Existing caching, batch, and off-peak usage are subtracted from
              baseline before evaluating new optimization levers.
            </li>
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <h2 className="text-base font-semibold text-foreground">
            Facts vs. Analytical Judgments
          </h2>
          <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-text-secondary">
            <li>
              <strong className="text-foreground">Source-backed facts:</strong>{" "}
              Token rates, cache minimums (OpenAI 1,024 / 128-block, Anthropic
              512, Gemini 4,096, Mistral 64-block), batch discounts, DeepSeek
              UTC off-peak windows, and verified context/output limits.
            </li>
            <li>
              <strong className="text-foreground">Analytical judgments:</strong>{" "}
              Task-specific quality tiers (Tier 3 Frontier, Tier 2 Balanced,
              Tier 1 Economy) and conservative exclusions (e.g., excluding
              economy models from complex coding and agents).
            </li>
            <li>
              <strong className="text-foreground">Known limitations:</strong>{" "}
              DeepSeek direct API lists 2 active models; unverified cache or
              output limits remain <code className="font-mono">null</code> and
              produce conditional or incomplete states rather than guesses.
            </li>
          </ul>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">
          Official Provider Pricing Sources
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {providers.map((p) => (
            <a
              key={p.id}
              href={p.pricingUrl}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">
                    {p.displayName}
                  </span>
                  <ExternalLink
                    className="size-3.5 text-text-secondary group-hover:text-primary"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-text-secondary">
                  {p.notes}
                </p>
              </div>
              <span className="mt-4 font-mono text-[11px] text-primary">
                {p.pricingUrl}
              </span>
            </a>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
