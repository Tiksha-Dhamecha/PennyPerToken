import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResultsShell } from "@/components/features/reports/results-shell";
import { saveLatestReport } from "@/lib/calculator/storage";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import type { CostEngineWorkloadInput } from "@/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/results",
}));

function makeWorkload(monthlyRequests: number): CostEngineWorkloadInput {
  return {
    id: "w-1",
    name: "Support Bot",
    taskType: "chat",
    currentModelId: "gpt-6.2-sol",
    monthlyRequests,
    avgInputTokens: 1_000,
    avgOutputTokens: 500,
    qualityRequirement: "good_enough",
    reportPricingDate: "2026-12-15",
    acknowledgeConstantTokens: true,
  };
}

function saveComputed(monthlyRequests: number) {
  const workload = makeWorkload(monthlyRequests);
  const res = generateMultiWorkloadReport([workload], {
    includeHypotheticalCommitmentDiscount: false,
  });
  if (!res.ok) throw new Error(res.error.message);
  saveLatestReport(res.value, [workload]);
  return res.value;
}

describe("Cross-calculation state isolation in ResultsShell", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resets report UUID, public URL, lead confirmation, email, and consent when switching from high savings to low savings", async () => {
    const seenKeys: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (url === "/api/reports") {
          const body = JSON.parse(String(init?.body ?? "{}"));
          seenKeys.push(body.idempotencyKey);
          const reqs = body.workloads[0].monthlyRequests;
          const id =
            reqs === 1_200_000
              ? "42e01e19-c052-4235-ba05-f32711810b83"
              : "11111111-2222-4333-8444-555555555555";
          return new Response(
            JSON.stringify({
              reportId: id,
              publicUrl: `http://localhost:3000/reports/${id}`,
              created: true,
            }),
            { status: 201 }
          );
        }
        if (url === "/api/leads") {
          return new Response(
            JSON.stringify({
              saved: true,
              leadType: "consultation_request",
              reportId: "42e01e19-c052-4235-ba05-f32711810b83",
              reportUrl:
                "http://localhost:3000/reports/42e01e19-c052-4235-ba05-f32711810b83",
              emailStatus: "provider_accepted",
              message: "Your consultation request has been recorded.",
            }),
            { status: 201 }
          );
        }
        return new Response("Not found", { status: 404 });
      })
    );

    // Test 4: High savings (1,200,000 reqs)
    saveComputed(1_200_000);
    const { rerender } = render(<ResultsShell />);

    await waitFor(() => {
      expect(
        screen.getByText(/42e01e19-c052-4235-ba05-f32711810b83/)
      ).toBeInTheDocument();
    });

    // Submit consultation lead
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "lead@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Request a 15-minute call/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Your consultation request has been recorded/i)
      ).toBeInTheDocument();
    });

    // Test 5: Low savings (5,000 reqs) in the SAME mounted tree
    saveComputed(5_000);
    rerender(<ResultsShell />);

    // Must NOT show previous report UUID or previous consultation confirmation
    await waitFor(() => {
      expect(
        screen.getByText(/11111111-2222-4333-8444-555555555555/)
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/42e01e19-c052-4235-ba05-f32711810b83/)
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Your consultation request has been recorded/i)
    ).not.toBeInTheDocument();

    // Fresh empty price-alert form with unchecked consent checkbox
    const emailInput = screen.getByLabelText(/Email address/i) as HTMLInputElement;
    expect(emailInput.value).toBe("");
    const consentBox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(consentBox.checked).toBe(false);

    // Must have sent TWO distinct idempotency keys
    expect(seenKeys.length).toBe(2);
    expect(seenKeys[0]).not.toBe(seenKeys[1]);
  });

  it("ignores delayed stale /api/reports responses from an earlier calculation", async () => {
    let resolveFirst!: (res: Response) => void;
    const firstPromise = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body ?? "{}"));
        const reqs = body.workloads[0].monthlyRequests;
        if (reqs === 1_200_000) {
          return firstPromise;
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              reportId: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
              publicUrl:
                "http://localhost:3000/reports/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
              created: true,
            }),
            { status: 201 }
          )
        );
      })
    );

    saveComputed(1_200_000);
    const { rerender } = render(<ResultsShell />);

    // Quickly switch to second calculation before first API call resolves
    saveComputed(50_000);
    rerender(<ResultsShell />);

    await waitFor(() => {
      expect(
        screen.getByText(/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/)
      ).toBeInTheDocument();
    });

    // Now resolve the delayed first response — must NOT overwrite the active report!
    resolveFirst(
      new Response(
        JSON.stringify({
          reportId: "99999999-9999-4999-8999-999999999999",
          publicUrl:
            "http://localhost:3000/reports/99999999-9999-4999-8999-999999999999",
          created: true,
        }),
        { status: 201 }
      )
    );

    await waitFor(() => {
      expect(
        screen.getByText(/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/)
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByText(/99999999-9999-4999-8999-999999999999/)
    ).not.toBeInTheDocument();
  });

  it("does not discard HTTP 201 responses under React Strict Mode double-effects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            setTimeout(() => {
              resolve(
                new Response(
                  JSON.stringify({
                    reportId: "55555555-6666-4777-8888-999999999999",
                    publicUrl:
                      "http://localhost:3000/reports/55555555-6666-4777-8888-999999999999",
                    created: true,
                  }),
                  { status: 201 }
                )
              );
            }, 30);
          })
      )
    );

    saveComputed(5_000);
    render(
      <StrictMode>
        <ResultsShell />
      </StrictMode>
    );

    // Must transition out of "Saving report..." even after Strict Mode cleanup
    await waitFor(() => {
      expect(
        screen.getByText(/55555555-6666-4777-8888-999999999999/)
      ).toBeInTheDocument();
    });
    const submitBtn = screen.getByRole("button", {
      name: /Notify me when prices drop/i,
    });
    expect(submitBtn).toBeEnabled();
  });

  it("exposes Retry save after persistence failure and recovers cleanly", async () => {
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({ error: { message: "Temporary DB error." } }),
            { status: 503 }
          );
        }
        return new Response(
          JSON.stringify({
            reportId: "77777777-8888-4999-8000-111111111111",
            publicUrl:
              "http://localhost:3000/reports/77777777-8888-4999-8000-111111111111",
            created: true,
          }),
          { status: 201 }
        );
      })
    );

    saveComputed(50_000);
    render(<ResultsShell />);

    await waitFor(() => {
      expect(screen.getAllByRole("button", { name: /Retry save/i }).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Retry save/i })[0]);

    await waitFor(() => {
      expect(
        screen.getByText(/77777777-8888-4999-8000-111111111111/)
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Email me this report/i })
    ).toBeEnabled();
  });
});
