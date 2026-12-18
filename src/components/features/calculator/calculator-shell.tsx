"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, RotateCcw, Sparkles, SlidersHorizontal } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import {
  generateMultiWorkloadReport,
  validateWorkloadInput,
  validateWorkloadList,
} from "@/lib/cost-engine";
import {
  createBlankWorkload,
  EXAMPLE_INTAKE_TEXT,
  EXAMPLE_WORKLOADS,
} from "@/lib/calculator/presets";
import {
  clearCalculatorDraft,
  consumeIntakeTransfer,
  loadCalculatorDraft,
  saveCalculatorDraft,
  saveLatestReport,
} from "@/lib/calculator/storage";
import type { CostEngineWorkloadInput } from "@/types";
import { IntakePanel } from "./intake-panel";
import { WorkloadCard } from "./workload-card";
import { WorkloadSummary } from "./workload-summary";

type InputMode = "split" | "manual";

/**
 * Interactive Phase 4A workload calculator with localStorage draft persistence,
 * runtime Phase 3.1 validation, and deterministic cost-engine submission.
 */
export function CalculatorShell() {
  const router = useRouter();
  const idCounterRef = useRef(2);
  const navTimeoutRef = useRef<number | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<InputMode>("split");
  const [intakeText, setIntakeText] = useState("");
  const [workloads, setWorkloads] = useState<CostEngineWorkloadInput[]>(() => [
    createBlankWorkload("1"),
  ]);
  const [draftStatus, setDraftStatus] = useState<string>(
    "Drafts are saved locally on this device."
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [workloadErrors, setWorkloadErrors] = useState<Record<string, string[]>>(
    {}
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Hydrate draft & transferred hero intake asynchronously on client mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const transferred = consumeIntakeTransfer();
      const draft = loadCalculatorDraft();

      if (draft && draft.workloads.length > 0) {
        setWorkloads(draft.workloads);
        setIntakeText(transferred ?? draft.intakeText);
        setDraftStatus("Restored saved draft from this device.");
      } else if (transferred) {
        setIntakeText(transferred);
      }

      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Auto-save draft after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveCalculatorDraft(workloads, intakeText);
  }, [hydrated, workloads, intakeText]);

  // Cleanup pending navigation timeout and recover from bfcache restores
  useEffect(() => {
    const handlePageShow = () => {
      setIsSubmitting(false);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      if (navTimeoutRef.current !== null) {
        window.clearTimeout(navTimeoutRef.current);
        navTimeoutRef.current = null;
      }
    };
  }, []);

  const nextIdSuffix = () => {
    const next = idCounterRef.current;
    idCounterRef.current += 1;
    return `${next}`;
  };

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
    setWorkloadErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleLoadExample = () => {
    setGlobalError(null);
    setWorkloadErrors({});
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
    setIntakeText("");
    setWorkloads([createBlankWorkload("1")]);
    setConfirmReset(false);
    setDraftStatus("Draft reset.");
  };

  const handleAnalyze = () => {
    if (isSubmitting) return;
    setGlobalError(null);

    if (navTimeoutRef.current !== null) {
      window.clearTimeout(navTimeoutRef.current);
      navTimeoutRef.current = null;
    }

    try {
      const perCardErrors: Record<string, string[]> = {};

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
      setIsSubmitting(true);

      const reportRes = generateMultiWorkloadReport(workloads, {
        reportId: `ppt-${Date.now().toString(36)}`,
        generatedAt: new Date().toISOString(),
      });

      if (!reportRes.ok) {
        setIsSubmitting(false);
        setGlobalError(reportRes.error.message);
        return;
      }

      const saved = saveLatestReport(reportRes.value, workloads);
      if (!saved) {
        setIsSubmitting(false);
        setGlobalError(
          "Unable to save the generated report in browser session storage. Please check storage permissions or free space and try again."
        );
        return;
      }

      router.push("/results");

      // Guard against stalled client-side navigation so the button never stays stuck
      navTimeoutRef.current = window.setTimeout(() => {
        navTimeoutRef.current = null;
        setIsSubmitting(false);
        setGlobalError(
          "Navigation to the results page timed out. Your workload inputs are preserved — please click Analyze costs to retry."
        );
      }, 8000);
    } catch (error) {
      setIsSubmitting(false);
      setGlobalError(
        error instanceof Error && error.message
          ? `Unable to complete cost analysis: ${error.message}`
          : "An unexpected error occurred while analyzing costs. Your inputs are preserved — please try again."
      );
    }
  };

  return (
    <PageContainer className="py-10 sm:py-14">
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
              onChangeText={setIntakeText}
              onSwitchToManual={() => setMode("manual")}
              onLoadExample={handleLoadExample}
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

          <div className="space-y-6">
            {workloads.map((workload, index) => (
              <WorkloadCard
                key={workload.id}
                workload={workload}
                index={index}
                canRemove={workloads.length > 1}
                errors={workloadErrors[workload.id] ?? []}
                onChange={(patch) => updateWorkload(workload.id, patch)}
                onDuplicate={() => duplicateWorkload(workload)}
                onRemove={() => removeWorkload(workload.id)}
              />
            ))}
          </div>

          <WorkloadSummary
            workloads={workloads}
            isSubmitting={isSubmitting}
            onAnalyze={handleAnalyze}
          />
        </div>
      </div>
    </PageContainer>
  );
}
