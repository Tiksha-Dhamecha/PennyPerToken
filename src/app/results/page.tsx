import type { Metadata } from "next";
import { ResultsShell } from "@/components/features/reports/results-shell";

export const metadata: Metadata = {
  title: "Results Preview",
  description:
    "Inspect deterministic LLM cost optimization savings, lever contributions, and per-workload recommendations.",
};

export default function ResultsPage() {
  return <ResultsShell />;
}
