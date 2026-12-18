"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { EXAMPLE_INTAKE_TEXT } from "@/lib/calculator/presets";
import { saveIntakeTransfer } from "@/lib/calculator/storage";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Client-side natural-language intake box in the landing hero.
 * Transfers entered text to /calculator with explicit auto-extraction intent.
 */
export function HeroIntake() {
  const router = useRouter();
  const [text, setText] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim()) {
      saveIntakeTransfer(text.trim(), true);
    }
    router.push("/calculator");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-xl border border-border bg-surface/90 p-1.5 shadow-lg shadow-black/30 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring/30">
        <label htmlFor="hero-workload-intake" className="sr-only">
          Describe your LLM workload in plain English
        </label>
        <textarea
          id="hero-workload-intake"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE_INTAKE_TEXT}
          className="w-full resize-none rounded-lg bg-transparent px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/calculator"
          className="text-sm text-text-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        >
          Prefer the form? Fill it in manually.
        </Link>

        <button
          type="submit"
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-11 gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/15 hover:bg-[#C4B5FD] cursor-pointer"
          )}
        >
          Calculate savings
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs text-muted-foreground">
        Descriptions are processed by an external AI extractor (Groq). Do not
        include API keys, credentials, or sensitive customer data.
      </p>
    </form>
  );
}
