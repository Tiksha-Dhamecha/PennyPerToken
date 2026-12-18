import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("SiteHeader", () => {
  it("renders brand name, primary navigation links, and mobile menu", () => {
    render(<SiteHeader />);

    expect(screen.getByText("PennyPerToken")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How it works" })).toHaveAttribute(
      "href",
      "/#how-it-works"
    );
    expect(screen.getByRole("link", { name: "Model prices" })).toHaveAttribute(
      "href",
      "/methodology"
    );
    expect(
      screen.getByRole("link", { name: /Calculate savings/i })
    ).toHaveAttribute("href", "/calculator");

    const toggle = screen.getByRole("button", {
      name: "Open navigation menu",
    });
    fireEvent.click(toggle);
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" })
    ).toBeInTheDocument();
  });
});

describe("SiteFooter", () => {
  it("renders tagline and footer links", () => {
    render(<SiteFooter />);

    expect(screen.getByText("Every token counts.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Model prices & methodology" })
    ).toHaveAttribute("href", "/methodology");
    expect(
      screen.getByRole("link", { name: "Calculate savings" })
    ).toHaveAttribute("href", "/calculator");
  });
});
