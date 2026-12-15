import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("SiteHeader", () => {
  it("renders brand name and primary navigation links", () => {
    render(<SiteHeader />);

    expect(screen.getByText("PennyPerToken")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "href",
      "/"
    );
    expect(screen.getByRole("link", { name: "Calculator" })).toHaveAttribute(
      "href",
      "/calculator"
    );
    expect(screen.getByRole("link", { name: "Reports" })).toHaveAttribute(
      "href",
      "/reports/sample"
    );
  });
});

describe("SiteFooter", () => {
  it("renders tagline and footer links", () => {
    render(<SiteFooter />);

    expect(screen.getByText("Smarter models. Lower costs.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Workload Calculator" })
    ).toHaveAttribute("href", "/calculator");
  });
});
