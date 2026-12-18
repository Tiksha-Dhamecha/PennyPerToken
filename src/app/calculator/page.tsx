import type { Metadata } from "next";
import { CalculatorShell } from "@/components/features/calculator/calculator-shell";

export const metadata: Metadata = {
  title: "Workload Calculator",
  description:
    "Configure LLM workloads, token distributions, caching, batching, and request routing to compute deterministic savings.",
};

export default function CalculatorPage() {
  return <CalculatorShell />;
}
