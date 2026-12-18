"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { buttonVariants } from "@/components/ui/button";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/methodology", label: "Model prices" },
] as const;

/**
 * Persistent top navigation bar with champagne-gold brand mark, desktop links,
 * primary lavender CTA, and responsive mobile drawer.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href.startsWith("/#")) {
      return pathname === "/";
    }
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <PageContainer>
        <div className="flex h-16 items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md text-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
            <span className="text-base font-semibold tracking-tight text-foreground">
              PennyPerToken
            </span>
          </Link>

          <div className="hidden items-center gap-6 md:flex">
            <nav aria-label="Main navigation" className="flex items-center gap-1">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive(item.href)
                      ? "text-foreground"
                      : "text-text-secondary hover:bg-surface-elevated/70 hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <Link
              href="/calculator"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-9 gap-1.5 rounded-full bg-primary px-4 font-medium text-primary-foreground shadow-sm hover:bg-[#C4B5FD]"
              )}
            >
              Calculate savings
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card text-text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="size-4" aria-hidden="true" />
            ) : (
              <Menu className="size-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="flex flex-col gap-1.5 border-t border-border py-4 md:hidden"
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-surface-elevated text-foreground"
                    : "text-text-secondary hover:bg-surface-elevated/60 hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2">
              <Link
                href="/calculator"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  buttonVariants({ size: "default" }),
                  "h-10 w-full justify-center gap-1.5 rounded-full bg-primary font-medium text-primary-foreground hover:bg-[#C4B5FD]"
                )}
              >
                Calculate savings
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </nav>
        )}
      </PageContainer>
    </header>
  );
}
