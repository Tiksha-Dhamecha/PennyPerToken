import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaqSection } from "@/components/features/landing/faq-section";
import {
  buildPublicReportOgImageUrl,
  buildPublicReportUrl,
  getAppBaseUrl,
} from "@/lib/security/app-url";

describe("Production social sharing metadata & Privacy FAQ", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses validated production APP_BASE_URL for canonical and OG/Twitter image URLs", () => {
    vi.stubEnv("APP_BASE_URL", "https://pennypertoken.onrender.com");
    const id = "42e01e19-c052-4235-ba05-f32711810b83";

    expect(getAppBaseUrl()).toBe("https://pennypertoken.onrender.com");
    expect(buildPublicReportUrl(id)).toBe(
      `https://pennypertoken.onrender.com/reports/${id}`
    );
    expect(buildPublicReportOgImageUrl(id)).toBe(
      `https://pennypertoken.onrender.com/reports/${id}/opengraph-image`
    );
    expect(buildPublicReportOgImageUrl(id)).not.toContain("localhost");
  });

  it("preserves localhost origin for local development when APP_BASE_URL is unset", () => {
    vi.stubEnv("APP_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    const id = "11111111-2222-4333-8444-555555555555";

    expect(getAppBaseUrl()).toBe("http://localhost:3000");
    expect(buildPublicReportOgImageUrl(id)).toBe(
      `http://localhost:3000/reports/${id}/opengraph-image`
    );
  });

  it("renders accurate Phase 5 privacy disclosures without outdated claims", () => {
    render(<FaqSection />);

    expect(
      screen.queryByText(/No workload data is sent to a remote database/i)
    ).not.toBeInTheDocument();

    const answer = screen.getByText(/Unfinished calculator drafts stay in/i);
    expect(answer).toHaveTextContent(/localStorage/i);
    expect(answer).toHaveTextContent(/sessionStorage/i);
    expect(answer).toHaveTextContent(/sanitized report snapshot/i);
    expect(answer).toHaveTextContent(/PostgreSQL/i);
    expect(answer).toHaveTextContent(/Groq/i);
    expect(answer).toHaveTextContent(/Mailjet/i);
    expect(answer).toHaveTextContent(/explicit consent/i);
    expect(answer).toHaveTextContent(/not currently active/i);
  });
});
