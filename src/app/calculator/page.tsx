import type { Metadata } from "next";
import { CalculatorShell } from "@/components/features/calculator/calculator-shell";

export const metadata: Metadata = {
  title: "Workload Calculator",
  description:
    "Configure LLM workload parameters and analyze model cost efficiency.",
};

export default function CalculatorPage() {
  return <CalculatorShell />;
}
