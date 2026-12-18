import type { CostEngineWorkloadInput, MultiWorkloadCostReport } from "@/types";

const DRAFT_STORAGE_KEY = "pennypertoken:calculator-draft:v1";
const REPORT_STORAGE_KEY = "pennypertoken:latest-report:v1";
const INTAKE_TRANSFER_KEY = "pennypertoken:intake-transfer:v1";

export interface StoredCalculatorDraft {
  version: 1;
  savedAt: string;
  intakeText: string;
  workloads: CostEngineWorkloadInput[];
}

export interface StoredReportSession {
  version: 1;
  savedAt: string;
  workloads: CostEngineWorkloadInput[];
  report: MultiWorkloadCostReport;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidWorkloadShape(item: unknown): item is CostEngineWorkloadInput {
  if (!isRecord(item)) return false;
  return (
    typeof item.id === "string" &&
    item.id.trim().length > 0 &&
    typeof item.name === "string" &&
    typeof item.taskType === "string" &&
    typeof item.currentModelId === "string" &&
    typeof item.monthlyRequests === "number" &&
    Number.isFinite(item.monthlyRequests) &&
    typeof item.avgInputTokens === "number" &&
    Number.isFinite(item.avgInputTokens) &&
    typeof item.avgOutputTokens === "number" &&
    Number.isFinite(item.avgOutputTokens) &&
    typeof item.qualityRequirement === "string" &&
    typeof item.reportPricingDate === "string"
  );
}

export function saveCalculatorDraft(
  workloads: CostEngineWorkloadInput[],
  intakeText: string
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const payload: StoredCalculatorDraft = {
      version: 1,
      savedAt: new Date().toISOString(),
      intakeText: intakeText.slice(0, 4000),
      workloads,
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadCalculatorDraft(): StoredCalculatorDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.workloads) ||
      parsed.workloads.length === 0 ||
      !parsed.workloads.every(isValidWorkloadShape)
    ) {
      return null;
    }
    return {
      version: 1,
      savedAt:
        typeof parsed.savedAt === "string"
          ? parsed.savedAt
          : new Date().toISOString(),
      intakeText: typeof parsed.intakeText === "string" ? parsed.intakeText : "",
      workloads: parsed.workloads,
    };
  } catch {
    return null;
  }
}

export function clearCalculatorDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function saveLatestReport(
  report: MultiWorkloadCostReport,
  workloads: CostEngineWorkloadInput[]
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const payload: StoredReportSession = {
      version: 1,
      savedAt: new Date().toISOString(),
      workloads,
      report,
    };
    window.sessionStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadLatestReport(): StoredReportSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !isRecord(parsed) ||
      parsed.version !== 1 ||
      !isRecord(parsed.report) ||
      !Array.isArray(parsed.workloads) ||
      !parsed.workloads.every(isValidWorkloadShape)
    ) {
      return null;
    }
    return parsed as unknown as StoredReportSession;
  } catch {
    return null;
  }
}

export function clearLatestReport(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(REPORT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function saveIntakeTransfer(text: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(INTAKE_TRANSFER_KEY, text.slice(0, 4000));
  } catch {
    // Ignore storage access errors
  }
}

export function consumeIntakeTransfer(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const text = window.sessionStorage.getItem(INTAKE_TRANSFER_KEY);
    if (text !== null) {
      window.sessionStorage.removeItem(INTAKE_TRANSFER_KEY);
    }
    return text;
  } catch {
    return null;
  }
}
