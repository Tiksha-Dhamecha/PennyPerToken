import Link from "next/link";
import { Coins } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";

const FOOTER_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/calculator", label: "Workload Calculator" },
  { href: "/reports/sample", label: "Dynamic Reports" },
] as const;

/**
 * Shared application footer with product tagline and primary route links.
 */
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-card/60">
      <PageContainer className="py-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-foreground">
              <Coins className="size-4 text-primary" aria-hidden="true" />
              <span className="text-sm font-semibold tracking-tight">
                PennyPerToken
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Smarter models. Lower costs.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-5">
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 border-t border-border/80 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>LLM Cost Optimizer &mdash; Foundation Architecture (Phase 1)</p>
          <p>&copy; 2026 PennyPerToken</p>
        </div>
      </PageContainer>
    </footer>
  );
}
