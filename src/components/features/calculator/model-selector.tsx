"use client";

import { useId, useMemo } from "react";
import {
  getAllProviders,
  getApplicablePricing,
  getModelsByProvider,
  resolveModelAlias,
} from "@/lib/models";
import { DEFAULT_REPORT_PRICING_DATE } from "@/lib/calculator/presets";
import { formatCurrency, formatTokenCount } from "@/lib/utils/format";
import type { ProviderId } from "@/types";

interface ModelSelectorProps {
  modelId: string;
  reportPricingDate?: string;
  avgInputTokens?: number;
  onSelectModel: (modelId: string) => void;
}

/**
 * Provider and model selector populated directly from the verified catalogue.
 * Displays live per-1M pricing, context window, and maxOutputTokens.
 */
export function ModelSelector({
  modelId,
  reportPricingDate = DEFAULT_REPORT_PRICING_DATE,
  avgInputTokens = 0,
  onSelectModel,
}: ModelSelectorProps) {
  const id = useId();
  const providers = useMemo(() => getAllProviders(), []);
  const currentModel = useMemo(() => resolveModelAlias(modelId), [modelId]);
  const selectedProvider: ProviderId = currentModel?.provider ?? "openai";

  const providerModels = useMemo(
    () => getModelsByProvider(selectedProvider),
    [selectedProvider]
  );

  const pricingPreview = useMemo(() => {
    if (!currentModel) return null;
    const res = getApplicablePricing(
      currentModel.id,
      reportPricingDate,
      Math.min(
        currentModel.contextWindow,
        Math.max(0, Math.ceil(avgInputTokens || 0))
      ),
      "standard"
    );
    return res.ok ? res.value : null;
  }, [currentModel, reportPricingDate, avgInputTokens]);

  const handleProviderChange = (newProvider: ProviderId) => {
    const models = getModelsByProvider(newProvider);
    if (models.length > 0) {
      onSelectModel(models[0].id);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-provider`}
            className="text-xs font-medium text-foreground"
          >
            Provider
          </label>
          <select
            id={`${id}-provider`}
            value={selectedProvider}
            onChange={(e) => handleProviderChange(e.target.value as ProviderId)}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${id}-model`}
            className="text-xs font-medium text-foreground"
          >
            Model
          </label>
          <select
            id={`${id}-model`}
            value={currentModel?.id ?? ""}
            onChange={(e) => onSelectModel(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40"
          >
            {providerModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} ({m.commercialTier})
              </option>
            ))}
          </select>
        </div>
      </div>

      {currentModel && pricingPreview && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border/80 bg-background/60 px-3 py-2 font-mono text-[11px] text-text-secondary tabular-nums">
          <span>
            In:{" "}
            <strong className="text-foreground">
              {formatCurrency(pricingPreview.effectivePricing.inputPerMillion)}
            </strong>
            /1M
          </span>
          <span>
            Out:{" "}
            <strong className="text-foreground">
              {formatCurrency(pricingPreview.effectivePricing.outputPerMillion)}
            </strong>
            /1M
          </span>
          <span>
            Ctx:{" "}
            <strong className="text-foreground">
              {formatTokenCount(currentModel.contextWindow)}
            </strong>
          </span>
          <span>
            Max out:{" "}
            <strong className="text-foreground">
              {currentModel.maxOutputTokens !== null
                ? formatTokenCount(currentModel.maxOutputTokens)
                : "Unverified"}
            </strong>
          </span>
          <span>
            Status:{" "}
            <strong className="text-success capitalize">
              {currentModel.availabilityStatus.replace(/_/g, " ")}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
}
