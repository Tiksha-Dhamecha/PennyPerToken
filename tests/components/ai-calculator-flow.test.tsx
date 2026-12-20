import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalculatorShell } from "@/components/features/calculator/calculator-shell";
import * as storage from "@/lib/calculator/storage";
import type { IntakeExtractionResponse } from "@/types";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
  usePathname: () => "/calculator",
}));

const MOCK_EXTRACTION_WITH_INFERRED: IntakeExtractionResponse = {
  outcome: "extracted",
  provider: "groq",
  model: "openai/gpt-oss-20b",
  warnings: [],
  clarificationQuestions: [],
  insufficientReason: null,
  workloads: [
    {
      draftId: "ai-draft-1",
      name: "Nightly ticket classifier",
      description: "Classifies 200,000 tickets nightly",
      modelResolution: {
        rawProviderName: "OpenAI",
        rawModelName: "GPT-6.2 Sol",
        resolvedModelId: "gpt-6.2-sol",
        resolvedProvider: "openai",
        resolutionStatus: "resolved",
        warning: null,
      },
      taskType: "classification_extraction",
      monthlyRequests: 200_000,
      requestCadence: "monthly",
      rawRequestCount: 200_000,
      avgInputTokens: 1200,
      avgOutputTokens: 300,
      qualityRequirement: "good_enough",
      repeatedInputPrefixPercent: 0,
      batchEligibleRequestPercent: 100,
      easyRequestPercent: 0,
      existingCacheUsagePercent: null,
      existingBatchUsagePercent: null,
      existingOffPeakUsagePercent: null,
      cacheHitRatePercent: null,
      cacheWriteRatePercent: null,
      cacheRefreshesPerMonth: null,
      cacheTtl: null,
      cacheStorageHoursPerMonth: null,
      requireToolCalling: null,
      requireStructuredOutputs: null,
      latencySensitive: null,
      allowedProviders: null,
      provenance: {
        monthlyRequests: {
          status: "explicit",
          explanation: "200,000/mo",
          confirmed: true,
        },
        batchEligibleRequestPercent: {
          status: "inferred",
          explanation: "Nightly job inferred as 100% batch-eligible.",
          confirmed: false,
        },
      },
      missingFields: [],
      clarificationQuestions: [],
      assumptions: ["Nightly job inferred as 100% batch-eligible."],
      warnings: [],
    },
  ],
};

describe("Phase 4B AI Calculator Intake Integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    pushMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("preserves existing workloads on extraction failure and keeps manual mode working without an API key", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            error: {
              code: "MISSING_API_KEY",
              message: "AI extraction is not configured on this server.",
            },
          }),
          { status: 503 }
        )
      )
    );

    render(<CalculatorShell />);

    // Modify manual workload first
    const reqsInput = screen.getByLabelText("Monthly requests");
    fireEvent.change(reqsInput, { target: { value: "88000" } });

    const notes = screen.getByLabelText("Workload description notes");
    fireEvent.change(notes, {
      target: { target: undefined, value: "Support bot with 40k requests" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Extract workloads/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(/not configured/i);
    });

    // Existing manual workload is preserved and Analyze costs still works manually!
    expect((screen.getByLabelText("Monthly requests") as HTMLInputElement).value).toBe(
      "88000"
    );
    fireEvent.click(screen.getByRole("button", { name: /Analyze costs/i }));
    expect(pushMock).toHaveBeenCalledWith("/results");
  });

  it("requires confirmation of inferred assumptions before allowing Analyze costs and then generates a report", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(MOCK_EXTRACTION_WITH_INFERRED), {
          status: 200,
        })
      )
    );

    render(<CalculatorShell />);

    const notes = screen.getByLabelText("Workload description notes");
    fireEvent.change(notes, {
      target: { value: "Nightly job classifying 200,000 tickets on GPT-6.2 Sol" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Extract workloads/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/AI-extracted workload review/i)
      ).toBeInTheDocument();
    });

    // Human-readable provenance label and actual inferred value/explanation shown before confirmation
    expect(screen.getByText(/Batch eligibility: Inferred/i)).toBeInTheDocument();
    expect(screen.getByText(/\(100%\)/)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Nightly job inferred as 100% batch-eligible/i).length
    ).toBeGreaterThanOrEqual(2);

    // Attempting to analyze before confirming inferred batchEligibleRequestPercent is blocked
    fireEvent.click(screen.getByRole("button", { name: /Analyze costs/i }));
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);

    // Confirm assumptions
    fireEvent.click(
      screen.getByRole("button", { name: /Confirm assumptions/i })
    );

    // Now Analyze costs succeeds and navigates to /results
    fireEvent.click(screen.getByRole("button", { name: /Analyze costs/i }));
    expect(pushMock).toHaveBeenCalledWith("/results");

    const stored = storage.loadLatestReport();
    expect(stored?.report.totals.totalMonthlyRequests).toBe(200_000);
  });

  it("prevents duplicate extraction on page reload after consuming hero transfer", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify(MOCK_EXTRACTION_WITH_INFERRED), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    storage.saveIntakeTransfer(
      "Nightly job classifying 200,000 tickets on GPT-6.2 Sol",
      true
    );

    const { unmount } = render(<CalculatorShell />);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    unmount();

    // Reloading / remounting CalculatorShell must NOT re-trigger extraction
    render(<CalculatorShell />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Analyze costs/i })).toBeEnabled();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows confirmation dialog when existing workloads are present and supports replace, append, and cancel", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(MOCK_EXTRACTION_WITH_INFERRED), {
          status: 200,
        })
      )
    );

    render(<CalculatorShell />);

    // Modify existing workload so it's meaningful (non-default)
    fireEvent.change(screen.getByLabelText("Monthly requests"), {
      target: { value: "90000" },
    });

    const notes = screen.getByLabelText("Workload description notes");
    fireEvent.change(notes, {
      target: { value: "Nightly job classifying 200,000 tickets" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Extract workloads/i }));

    // Dialog opens; Analyze costs is disabled while pending; no success message yet
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Analyze costs/i })).toBeDisabled();
    expect(screen.queryByRole("status")).toBeNull();

    // 1. Cancel and keep current draft
    fireEvent.click(
      screen.getByRole("button", { name: /Cancel and keep current draft/i })
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(
      (screen.getByLabelText("Monthly requests") as HTMLInputElement).value
    ).toBe("90000");

    // Extract again and choose Add to existing workloads (append)
    fireEvent.click(screen.getByRole("button", { name: /Extract workloads/i }));
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Add to existing workloads/i })
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent(/Applied 1 extracted/i);

    // Extract again and choose Start with the new workload (replace)
    fireEvent.click(screen.getByRole("button", { name: /Extract workloads/i }));
    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Start with the new workload/i })
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(
      (screen.getByLabelText("Monthly requests") as HTMLInputElement).value
    ).toBe("200000");
  });
});
