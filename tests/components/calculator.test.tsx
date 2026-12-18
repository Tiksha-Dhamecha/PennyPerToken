import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CalculatorShell } from "@/components/features/calculator/calculator-shell";
import * as storage from "@/lib/calculator/storage";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("CalculatorShell integration", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    pushMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("filters models by provider and syncs percentage controls", () => {
    render(<CalculatorShell />);

    const providerSelect = screen.getByLabelText("Provider") as HTMLSelectElement;
    fireEvent.change(providerSelect, { target: { value: "anthropic" } });

    const modelSelect = screen.getByLabelText("Model") as HTMLSelectElement;
    expect(modelSelect.value).toBe("claude-fable-5-2");

    const prefixSlider = screen.getByLabelText("Repeated input prefix slider");
    const prefixInput = screen.getByLabelText(
      "Repeated input prefix percentage"
    ) as HTMLInputElement;

    fireEvent.change(prefixSlider, { target: { value: "65" } });
    expect(prefixInput.value).toBe("65");
  });

  it("supports adding, duplicating, and removing workloads", () => {
    render(<CalculatorShell />);

    expect(screen.getAllByRole("article")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Add another workload/i })
    );
    expect(screen.getAllByRole("article")).toHaveLength(2);

    fireEvent.click(
      screen.getAllByRole("button", { name: /Duplicate New workload/i })[0]
    );
    expect(screen.getAllByRole("article")).toHaveLength(3);

    const removeButtons = screen.getAllByRole("button", { name: /Remove/i });
    fireEvent.click(removeButtons[0]);
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("saves and restores drafts in localStorage and handles malformed stored drafts safely", async () => {
    // Corrupted draft should be ignored without crashing
    window.localStorage.setItem(
      "pennypertoken:calculator-draft:v1",
      "{not-valid-json"
    );
    const { unmount } = render(<CalculatorShell />);
    await waitFor(() => {
      expect(screen.getAllByRole("article")).toHaveLength(1);
    });

    const reqsInput = screen.getByLabelText(
      "Monthly requests"
    ) as HTMLInputElement;
    fireEvent.change(reqsInput, { target: { value: "125000" } });
    await waitFor(() => {
      const raw = window.localStorage.getItem("pennypertoken:calculator-draft:v1");
      expect(raw).toContain("125000");
    });
    unmount();

    render(<CalculatorShell />);
    await waitFor(() => {
      const restoredReqs = screen.getByLabelText(
        "Monthly requests"
      ) as HTMLInputElement;
      expect(restoredReqs.value).toBe("125000");
    });
  });

  it("shows inline validation errors on invalid inputs and blocks submission", () => {
    render(<CalculatorShell />);

    const reqsInput = screen.getByLabelText("Monthly requests");
    fireEvent.change(reqsInput, { target: { value: "-50" } });

    fireEvent.click(screen.getByRole("button", { name: /Analyze costs/i }));

    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("runs the deterministic cost engine on valid submission and navigates to /results", () => {
    render(<CalculatorShell />);

    fireEvent.click(screen.getByRole("button", { name: /^Load example$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Analyze costs/i }));

    expect(pushMock).toHaveBeenCalledWith("/results");

    const stored = storage.loadLatestReport();
    expect(stored).not.toBeNull();
    expect(stored?.report.completenessStatus).toBe("complete");
    expect(stored?.report.totals.totalMonthlyRequests).toBe(240_000);
    expect(stored?.report.totals.totalMonthlySavingsUsd).toBeGreaterThan(0);
  });

  it("recovers from sessionStorage failure without leaving Analyze costs stuck and allows retry", () => {
    const saveSpy = vi
      .spyOn(storage, "saveLatestReport")
      .mockReturnValueOnce(false);

    render(<CalculatorShell />);
    fireEvent.click(screen.getByRole("button", { name: /^Load example$/i }));

    const analyzeBtn = screen.getByRole("button", {
      name: /Analyze costs/i,
    }) as HTMLButtonElement;
    fireEvent.click(analyzeBtn);

    expect(pushMock).not.toHaveBeenCalled();
    expect(analyzeBtn.disabled).toBe(false);
    expect(analyzeBtn).toHaveTextContent("Analyze costs");
    expect(screen.getByRole("alert")).toHaveTextContent(/session storage/i);
    // Inputs remain intact
    expect(screen.getAllByRole("article")).toHaveLength(2);

    // Retry succeeds once storage works
    saveSpy.mockRestore();
    fireEvent.click(analyzeBtn);
    expect(pushMock).toHaveBeenCalledWith("/results");
  });

  it("recovers when router.push throws an error and preserves inputs for retry", () => {
    pushMock.mockImplementationOnce(() => {
      throw new Error("Navigation aborted");
    });

    render(<CalculatorShell />);
    fireEvent.click(screen.getByRole("button", { name: /^Load example$/i }));

    const analyzeBtn = screen.getByRole("button", {
      name: /Analyze costs/i,
    }) as HTMLButtonElement;
    fireEvent.click(analyzeBtn);

    expect(analyzeBtn.disabled).toBe(false);
    expect(analyzeBtn).toHaveTextContent("Analyze costs");
    expect(screen.getByRole("alert")).toHaveTextContent(/Navigation aborted/i);
    expect(screen.getAllByRole("article")).toHaveLength(2);

    // Retry succeeds
    fireEvent.click(analyzeBtn);
    expect(pushMock).toHaveBeenCalledTimes(2);
  });

  it("resets Analyzing state if client navigation stalls past timeout", () => {
    vi.useFakeTimers();
    render(<CalculatorShell />);

    fireEvent.click(screen.getByRole("button", { name: /^Load example$/i }));
    const analyzeBtn = screen.getByRole("button", {
      name: /Analyze costs/i,
    }) as HTMLButtonElement;
    fireEvent.click(analyzeBtn);

    expect(analyzeBtn.disabled).toBe(true);
    expect(analyzeBtn).toHaveTextContent("Analyzing...");

    act(() => {
      vi.advanceTimersByTime(8100);
    });

    expect(analyzeBtn.disabled).toBe(false);
    expect(analyzeBtn).toHaveTextContent("Analyze costs");
    expect(screen.getByRole("alert")).toHaveTextContent(/timed out/i);
  });

  it("resets submission state cleanly across three consecutive navigation cycles without false timeout errors", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });

    for (let cycle = 1; cycle <= 3; cycle++) {
      const { unmount } = render(<CalculatorShell />);

      // Wait for localStorage draft hydration on return cycles
      await waitFor(() => {
        expect(
          (screen.getByRole("button", { name: /Analyze costs/i }) as HTMLButtonElement)
            .disabled
        ).toBe(false);
      });

      const reqsInput = screen.getByLabelText(
        "Monthly requests"
      ) as HTMLInputElement;
      const expectedReqs = cycle * 100_000;
      fireEvent.change(reqsInput, { target: { value: String(expectedReqs) } });

      // Wait for draft save
      await waitFor(() => {
        expect(
          window.localStorage.getItem("pennypertoken:calculator-draft:v1")
        ).toContain(String(expectedReqs));
      });

      const analyzeBtn = screen.getByRole("button", {
        name: /Analyze costs/i,
      }) as HTMLButtonElement;
      fireEvent.click(analyzeBtn);

      expect(pushMock).toHaveBeenCalledWith("/results");
      const stored = storage.loadLatestReport();
      expect(stored?.report.totals.totalMonthlyRequests).toBe(expectedReqs);

      // Simulate Next.js route transition unmounting CalculatorShell
      unmount();

      // Advance past the 8s navigation timeout while on /results to ensure cleanup prevented false timeout
      act(() => {
        vi.advanceTimersByTime(9000);
      });
    }

    // Return one more time (e.g. browser Back / Edit workload) and verify clean state
    render(<CalculatorShell />);
    const finalBtn = screen.getByRole("button", {
      name: /Analyze costs/i,
    }) as HTMLButtonElement;
    expect(finalBtn.disabled).toBe(false);
    expect(finalBtn).toHaveTextContent("Analyze costs");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
