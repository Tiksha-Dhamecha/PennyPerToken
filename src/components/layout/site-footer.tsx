import Link from "next/link";
import { BrandMark } from "@/components/brand/brand-mark";
import { PageContainer } from "@/components/ui/page-container";

const FOOTER_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/methodology", label: "Model prices & methodology" },
  { href: "/calculator", label: "Calculate savings" },
  { href: "/results", label: "Results preview" },
] as const;

/**
 * Shared application footer with product tagline and primary route links.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-background-secondary/80">
      <PageContainer className="py-10">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-foreground">
              <BrandMark className="size-6" />
              <span className="text-sm font-semibold tracking-tight">
                PennyPerToken
              </span>
            </div>
            <p className="text-sm text-text-secondary">Every token counts.</p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-6">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col justify-between gap-2 border-t border-border/80 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            Deterministic LLM FinOps &mdash; Official provider rates verified
            December 15, 2026
          </p>
          <p>&copy; 2026 PennyPerToken</p>
        </div>
      </PageContainer>
    </footer>
  );
}
