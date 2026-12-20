"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import {
  generateMultiWorkloadReport,
  validateWorkloadInput,
  validateWorkloadList,
} from "@/lib/cost-engine";
import {
  createBlankWorkload,
  DEFAULT_REPORT_PRICING_DATE,
  EXAMPLE_INTAKE_TEXT,
  EXAMPLE_WORKLOADS,
} from "@/lib/calculator/presets";
import {
  clearCalculatorDraft,
  consumeFreshCalculatorRequest,
  consumeIntakeTransfer,
  FRESH_CALCULATOR_EVENT,
  loadCalculatorDraft,
  saveCalculatorDraft,
  saveLatestReport,
} from "@/lib/calculator/storage";
import type {
  CostEngineWorkloadInput,
  ExtractedWorkloadDraft,
  IntakeExtractionResponse,
} from "@/types";
import { ExtractionDecisionDialog } from "./extraction-decision-dialog";
import { IntakePanel } from "./intake-panel";
import { WorkloadCard } from "./workload-card";
import { WorkloadSummary } from "./workload-summary";

type InputMode = "split" | "manual";

function isDefaultBlankState(list: readonly CostEngineWorkloadInput[]): boolean {
  if (list.length !== 1) return false;
  const first = list[0];
  return (
    first.id === "workload-1" &&
    first.name === "New workload" &&
    first.monthlyRequests === 50_000 &&
    first.avgInputTokens === 1_500 &&
    first.avgOutputTokens === 400
  );
}

/**
 * Interactive Phase 4B workload calculator combining AI-assisted extraction,
 * provenance review, localStorage draft persistence, and deterministic cost
 * calculation with independent loading states.
 */
export function CalculatorShell() {
  const router = useRouter();
  const pathname = usePathname();
  const idCounterRef = useRef(2);
  const extractInFlightRef = useRef(false);
  const [isPending, startTransition] = useTransition();
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<InputMode>("split");
  const [intakeText, setIntakeText] = useState("");
  const [workloads, setWorkloads] = useState<CostEngineWorkloadInput[]>(() => [
    createBlankWorkload("1"),
  ]);
  const [extractionDrafts, setExtractionDrafts] = useState<
    Record<string, ExtractedWorkloadDraft>
  >({});
  const [pendingExtracted, setPendingExtracted] = useState<
    ExtractedWorkloadDraft[] | null
  >(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [extractionSuccessMessage, setExtractionSuccessMessage] = useState<
    string | null
  >(null);
  const [draftStatus, setDraftStatus] = useState<string>(
    "Drafts are saved locally on this device."
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [workloadErrors, setWorkloadErrors] = useState<
    Record<string, string[]>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nextIdSuffix = () => {
    const next = idCounterRef.current;
    idCounterRef.current += 1;
    return `${next}`;
  };

  const applyExtractedDrafts = useCallback(
    (drafts: ExtractedWorkloadDraft[], strategy: "replace" | "append") => {
      const mappedWorkloads: CostEngineWorkloadInput[] = [];
      const metaMap: Record<string, ExtractedWorkloadDraft> = {};

      for (const d of drafts) {
        const id = `workload-${nextIdSuffix()}`;
        metaMap[id] = d;
        mappedWorkloads.push({
          id,
          name: d.name,
          taskType: d.taskType ?? "chat",
          currentModelId: d.modelResolution.resolvedModelId ?? "gpt-6.2-sol",
          monthlyRequests: d.monthlyRequests ?? 0,
          avgInputTokens: d.avgInputTokens ?? 0,
          avgOutputTokens: d.avgOutputTokens ?? 0,
          qualityRequirement: d.qualityRequirement ?? "good_enough",
          reportPricingDate: DEFAULT_REPORT_PRICING_DATE,
          repeatedInputPrefixPercent: d.repeatedInputPrefixPercent ?? 0,
          batchEligibleRequestPercent: d.batchEligibleRequestPercent ?? 0,
          easyRequestPercent: d.easyRequestPercent ?? 0,
          existingCacheUsagePercent: d.existingCacheUsagePercent ?? 0,
          existingBatchUsagePercent: d.existingBatchUsagePercent ?? 0,
          existingOffPeakUsagePercent: d.existingOffPeakUsagePercent ?? 0,
          cacheHitRatePercent: d.cacheHitRatePercent ?? undefined,
          cacheWriteRatePercent: d.cacheWriteRatePercent ?? undefined,
          cacheRefreshesPerMonth: d.cacheRefreshesPerMonth ?? undefined,
          cacheTtl: d.cacheTtl ?? undefined,
          cacheStorageHoursPerMonth: d.cacheStorageHoursPerMonth ?? undefined,
          requireToolCalling: d.requireToolCalling ?? undefined,
          requireStructuredOutputs: d.requireStructuredOutputs ?? undefined,
          latencySensitive: d.latencySensitive ?? undefined,
          allowedProviders: d.allowedProviders ?? undefined,
          acknowledgeConstantTokens: true,
        });
      }

      if (strategy === "replace") {
        setWorkloads(mappedWorkloads);
        setExtractionDrafts(metaMap);
      } else {
        setWorkloads((prev) => [...prev, ...mappedWorkloads]);
        setExtractionDrafts((prev) => ({ ...prev, ...metaMap }));
      }
      setPendingExtracted(null);
      setGlobalError(null);
      setExtractionError(null);
      setWorkloadErrors({});
      setExtractionSuccessMessage(
        `Applied ${mappedWorkloads.length} extracted ${
          mappedWorkloads.length === 1 ? "workload" : "workloads"
        }. Review highlighted assumptions and missing fields before analyzing.`
      );
      setDraftStatus("Extracted workloads loaded for review.");
    },
    []
  );

  const runExtraction = useCallback(
    async (descriptionText: string, hasExistingNonDefaultWorkloads: boolean) => {
      if (extractInFlightRef.current) return;
      const trimmed = descriptionText.trim();
      if (!trimmed) {
        setExtractionError("Please enter a workload description first.");
        return;
      }

      extractInFlightRef.current = true;
      setIsExtracting(true);
      setExtractionError(null);
      setExtractionSuccessMessage(null);

      try {
        const response = await fetch("/api/intake", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ description: trimmed }),
        });

        const payload = (await response.json()) as
          | IntakeExtractionResponse
          | { error?: { code?: string; message?: string } };

        if (!response.ok) {
          const msg =
            "error" in payload && payload.error?.message
              ? payload.error.message
              : "Unable to extract workloads right now. You can enter them manually.";
          setExtractionError(msg);
          return;
        }

        const data = payload as IntakeExtractionResponse;
        if (
          data.outcome === "insufficient_or_irrelevant" ||
          data.workloads.length === 0
        ) {
          setExtractionError(
            data.insufficientReason ??
              "Could not identify extractable LLM workloads from that description. Please add request volume, model, or task details."
          );
          return;
        }

        if (hasExistingNonDefaultWorkloads) {
          setPendingExtracted(data.workloads);
        } else {
          applyExtractedDrafts(data.workloads, "replace");
        }
      } catch {
        setExtractionError(
          "Network error while contacting AI extraction service. Your existing workloads are preserved."
        );
      } finally {
        extractInFlightRef.current = false;
        setIsExtracting(false);
      }
    },
    [applyExtractedDrafts]
  );

  const resetToFactoryDefaults = useCallback(() => {
    idCounterRef.current = 2;
    clearCalculatorDraft();
    setWorkloads([createBlankWorkload("1")]);
    setIntakeText("");
    setExtractionDrafts({});
    setPendingExtracted(null);
    setExtractionError(null);
    setExtractionSuccessMessage(null);
    setGlobalError(null);
    setWorkloadErrors({});
    setConfirmReset(false);
    setDraftStatus("Started a new blank calculation.");
  }, []);

  // Listen for explicit "New calculation" signals even if Next.js retains this component tree
  useEffect(() => {
    const handleFreshSignal = () => {
      if (consumeFreshCalculatorRequest()) {
        resetToFactoryDefaults();
      }
    };
    window.addEventListener(FRESH_CALCULATOR_EVENT, handleFreshSignal);
    return () => {
      window.removeEventListener(FRESH_CALCULATOR_EVENT, handleFreshSignal);
    };
  }, [resetToFactoryDefaults]);

  // Also check fresh-session signal whenever /calculator becomes active
  useEffect(() => {
    if (pathname === "/calculator" && consumeFreshCalculatorRequest()) {
      const timer = window.setTimeout(() => {
        resetToFactoryDefaults();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [pathname, resetToFactoryDefaults]);

  // Hydrate draft & transferred hero intake asynchronously on client mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (consumeFreshCalculatorRequest()) {
        resetToFactoryDefaults();
        setHydrated(true);
        return;
      }

      const transferred = consumeIntakeTransfer();
      const draft = loadCalculatorDraft();

      let currentWorkloads: CostEngineWorkloadInput[] = [
        createBlankWorkload("1"),
      ];
      if (draft && draft.workloads.length > 0) {
        currentWorkloads = draft.workloads;
        setWorkloads(draft.workloads);
        setIntakeText(transferred?.text ?? draft.intakeText);
        setDraftStatus("Restored saved draft from this device.");
      } else if (transferred?.text) {
        setIntakeText(transferred.text);
      }

      setHydrated(true);

      if (transferred?.autoExtract && transferred.text.trim()) {
        void runExtraction(
          transferred.text,
          !isDefaultBlankState(currentWorkloads)
        );
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [runExtraction, resetToFactoryDefaults]);

  // Auto-save draft after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveCalculatorDraft(workloads, intakeText);
  }, [hydrated, workloads, intakeText]);

  const updateWorkload = (
    id: string,
    patch: Partial<CostEngineWorkloadInput>
  ) => {
    setGlobalError(null);
    setDraftStatus("Draft saved locally on this device.");
    setWorkloads((prev) =>
      prev.map((w) => (w.id === id ? { ...w, ...patch } : w))
    );
    setWorkloadErrors((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

    // Clear missing/unconfirmed flags for fields the user explicitly edits
    setExtractionDrafts((prev) => {
      const draft = prev[id];
      if (!draft) return prev;
      const nextDraft: ExtractedWorkloadDraft = {
        ...draft,
        provenance: { ...draft.provenance },
        modelResolution: { ...draft.modelResolution },
      };

      if (patch.currentModelId !== undefined) {
        nextDraft.modelResolution.resolutionStatus = "resolved";
        nextDraft.modelResolution.resolvedModelId = patch.currentModelId;
        nextDraft.modelResolution.warning = null;
        nextDraft.provenance.model = {
          status: "explicit",
          explanation: "Confirmed by user.",
          confirmed: true,
        };
      }
      if (patch.monthlyRequests !== undefined) {
        nextDraft.monthlyRequests = patch.monthlyRequests;
        nextDraft.provenance.monthlyRequests = {
          status: "explicit",
          explanation: "Edited by user.",
          confirmed: true,
        };
      }
      if (patch.avgInputTokens !== undefined) {
        nextDraft.avgInputTokens = patch.avgInputTokens;
        nextDraft.provenance.avgInputTokens = {
          status: "explicit",
          explanation: "Edited by user.",
          confirmed: true,
        };
      }
      if (patch.avgOutputTokens !== undefined) {
        nextDraft.avgOutputTokens = patch.avgOutputTokens;
        nextDraft.provenance.avgOutputTokens = {
          status: "explicit",
          explanation: "Edited by user.",
          confirmed: true,
        };
      }
      if (patch.taskType !== undefined) {
        nextDraft.taskType = patch.taskType;
        nextDraft.provenance.taskType = {
          status: "explicit",
          explanation: "Confirmed by user.",
          confirmed: true,
        };
      }
      if (patch.qualityRequirement !== undefined) {
        nextDraft.qualityRequirement = patch.qualityRequirement;
        nextDraft.provenance.qualityRequirement = {
          status: "explicit",
          explanation: "Confirmed by user.",
          confirmed: true,
        };
      }
      return { ...prev, [id]: nextDraft };
    });
  };

  const confirmWorkloadAssumptions = (id: string) => {
    setGlobalError(null);
    setExtractionDrafts((prev) => {
      const draft = prev[id];
      if (!draft) return prev;
      const updatedProvenance: ExtractedWorkloadDraft["provenance"] = {};
      for (const [k, v] of Object.entries(draft.provenance)) {
        updatedProvenance[k] = { ...v, confirmed: true };
      }
      return {
        ...prev,
        [id]: {
          ...draft,
          provenance: updatedProvenance,
        },
      };
    });
  };

  const addWorkload = () => {
    setDraftStatus("Draft saved locally on this device.");
    setWorkloads((prev) => [...prev, createBlankWorkload(nextIdSuffix())]);
  };

  const duplicateWorkload = (source: CostEngineWorkloadInput) => {
    setDraftStatus("Draft saved locally on this device.");
    setWorkloads((prev) => [
      ...prev,
      {
        ...source,
        id: `workload-${nextIdSuffix()}`,
        name: `${source.name} (Copy)`,
      },
    ]);
  };

  const removeWorkload = (id: string) => {
    if (workloads.length <= 1) return;
    setDraftStatus("Draft saved locally on this device.");
    setWorkloads((prev) => prev.filter((w) => w.id !== id));
    setExtractionDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setWorkloadErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleLoadExample = () => {
    setGlobalError(null);
    setExtractionError(null);
    setExtractionSuccessMessage(null);
    setWorkloadErrors({});
    setExtractionDrafts({});
    setPendingExtracted(null);
    setDraftStatus("Loaded example workloads (saved locally).");
    setWorkloads(EXAMPLE_WORKLOADS.map((w) => ({ ...w })));
    if (!intakeText.trim()) {
      setIntakeText(EXAMPLE_INTAKE_TEXT);
    }
  };

  const handleReset = () => {
    clearCalculatorDraft();
    setGlobalError(null);
    setWorkloadErrors({});
    setExtractionDrafts({});
    setPendingExtracted(null);
    setExtractionError(null);
    setExtractionSuccessMessage(null);
    setIntakeText("");
    setWorkloads([createBlankWorkload("1")]);
    setConfirmReset(false);
    setDraftStatus("Draft reset.");
  };

  const handleCancelPendingExtraction = () => {
    setPendingExtracted(null);
    setExtractionSuccessMessage(null);
    setExtractionError(null);
    setDraftStatus("Kept your existing draft.");
  };

  const handleAnalyze = () => {
    if (isSubmitting || isPending || pendingExtracted !== null) return;
    setGlobalError(null);
    setIsSubmitting(true);

    try {
      const perCardErrors: Record<string, string[]> = {};

      // Check AI extraction review gates before running the deterministic engine
      for (const w of workloads) {
        const draft = extractionDrafts[w.id];
        if (draft) {
          const cardIssues: string[] = [];
          if (draft.modelResolution.resolutionStatus !== "resolved") {
            cardIssues.push(
              draft.modelResolution.warning ??
                "Please select a supported model from the catalogue."
            );
          }
          if (draft.avgInputTokens === null || w.avgInputTokens <= 0) {
            cardIssues.push(
              "Average input tokens per request must be confirmed (> 0) before analysis."
            );
          }
          if (draft.avgOutputTokens === null) {
            cardIssues.push(
              "Average output tokens per request must be confirmed before analysis."
            );
          }
          if (draft.monthlyRequests === null || w.monthlyRequests <= 0) {
            cardIssues.push(
              "Monthly request volume must be confirmed (> 0) before analysis."
            );
          }
          const unconfirmed = Object.entries(draft.provenance)
            .filter(
              ([, entry]) =>
                (entry.status === "inferred" || entry.status === "suggested") &&
                !entry.confirmed
            )
            .map(([field]) => field);
          if (unconfirmed.length > 0) {
            cardIssues.push(
              `Confirm inferred/suggested assumptions (${unconfirmed.join(", ")}) before calculating.`
            );
          }
          if (cardIssues.length > 0) {
            perCardErrors[w.id] = cardIssues;
          }
        }
      }

      if (Object.keys(perCardErrors).length > 0) {
        setWorkloadErrors(perCardErrors);
        setGlobalError(
          "Please resolve missing fields and confirm AI-suggested assumptions before analyzing costs."
        );
        return;
      }

      for (const w of workloads) {
        const res = validateWorkloadInput(w);
        if (!res.ok) {
          perCardErrors[w.id] = res.error.details?.length
            ? res.error.details
            : [res.error.message];
        }
      }

      const listCheck = validateWorkloadList(workloads);
      if (!listCheck.ok) {
        if (
          listCheck.error.workloadId &&
          !perCardErrors[listCheck.error.workloadId]
        ) {
          perCardErrors[listCheck.error.workloadId] = [listCheck.error.message];
        }
        setWorkloadErrors(perCardErrors);
        setGlobalError(listCheck.error.message);
        return;
      }

      setWorkloadErrors({});

      const reportRes = generateMultiWorkloadReport(workloads, {
        reportId: `ppt-${Date.now().toString(36)}`,
        generatedAt: new Date().toISOString(),
      });

      if (!reportRes.ok) {
        setGlobalError(reportRes.error.message);
        return;
      }

      const saved = saveLatestReport(reportRes.value, workloads);
      if (!saved) {
        setGlobalError(
          "Unable to save the generated report in browser session storage. Please check storage permissions or free space and try again."
        );
        return;
      }

      startTransition(() => {
        try {
          router.push("/results");
        } catch (navError) {
          setGlobalError(
            navError instanceof Error && navError.message
              ? `Unable to navigate to results: ${navError.message}`
              : "Unable to navigate to results. Your inputs are preserved — please try again."
          );
        }
      });
    } catch (error) {
      setGlobalError(
        error instanceof Error && error.message
          ? `Unable to complete cost analysis: ${error.message}`
          : "An unexpected error occurred while analyzing costs. Your inputs are preserved — please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PageContainer className="py-10 pb-16 sm:py-14 sm:pb-28">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">
            Deterministic Cost Calculator
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Tell us about your workload
          </h1>
          <p className="text-xs text-text-secondary" aria-live="polite">
            {draftStatus}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Calculator layout mode"
            className="inline-flex rounded-full border border-border bg-card p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => setMode("split")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "split"
                  ? "bg-primary text-primary-foreground"
                  : "text-text-secondary hover:text-foreground"
              }`}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              AI-assisted + Form
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "manual"
                  ? "bg-primary text-primary-foreground"
                  : "text-text-secondary hover:text-foreground"
              }`}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Manual editor
            </button>
          </div>

          <button
            type="button"
            onClick={handleLoadExample}
            className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer"
          >
            Load example
          </button>

          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 items-center rounded-full border border-destructive/50 bg-destructive/15 px-3.5 text-xs font-medium text-destructive cursor-pointer"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3 text-xs text-text-secondary cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium text-text-secondary transition-colors hover:text-foreground cursor-pointer"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {pendingExtracted && (
        <ExtractionDecisionDialog
          pendingWorkloads={pendingExtracted}
          existingCount={workloads.length}
          onReplace={() => applyExtractedDrafts(pendingExtracted, "replace")}
          onAppend={() => applyExtractedDrafts(pendingExtracted, "append")}
          onCancel={handleCancelPendingExtraction}
        />
      )}

      {globalError && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {globalError}
        </div>
      )}

      <div
        className={
          mode === "split"
            ? "grid items-start gap-8 lg:grid-cols-12"
            : "space-y-6"
        }
      >
        {mode === "split" && (
          <div className="lg:col-span-4">
            <IntakePanel
              intakeText={intakeText}
              isExtracting={isExtracting}
              extractionError={extractionError}
              extractionSuccessMessage={extractionSuccessMessage}
              onChangeText={setIntakeText}
              onExtract={() =>
                void runExtraction(intakeText, !isDefaultBlankState(workloads))
              }
              onSwitchToManual={() => setMode("manual")}
              onLoadExampleDescription={() => setIntakeText(EXAMPLE_INTAKE_TEXT)}
            />
          </div>
        )}

        <div
          className={
            mode === "split" ? "space-y-6 lg:col-span-8" : "space-y-6"
          }
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              {mode === "split"
                ? "2. Review and edit workload lines"
                : "Workload configurations"}
            </h2>
            <button
              type="button"
              onClick={addWorkload}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-surface-elevated cursor-pointer"
            >
              <Plus className="size-3.5 text-primary" aria-hidden="true" />
              Add another workload
            </button>
          </div>

          <div className="space-y-6 pb-6">
            {workloads.map((workload, index) => (
              <WorkloadCard
                key={workload.id}
                workload={workload}
                index={index}
                canRemove={workloads.length > 1}
                errors={workloadErrors[workload.id] ?? []}
                extractionDraft={extractionDrafts[workload.id]}
                onConfirmAssumptions={() =>
                  confirmWorkloadAssumptions(workload.id)
                }
                onChange={(patch) => updateWorkload(workload.id, patch)}
                onDuplicate={() => duplicateWorkload(workload)}
                onRemove={() => removeWorkload(workload.id)}
              />
            ))}
          </div>

          <WorkloadSummary
            workloads={workloads}
            isSubmitting={isSubmitting || isPending}
            disabled={pendingExtracted !== null}
            onAnalyze={handleAnalyze}
          />
        </div>
      </div>
    </PageContainer>
  );
}
