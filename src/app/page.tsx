import { FaqSection } from "@/components/features/landing/faq-section";
import { HeroSection } from "@/components/features/landing/hero-section";
import { HowItWorks } from "@/components/features/landing/how-it-works";
import { OptimizationFeatures } from "@/components/features/landing/optimization-features";
import { ProviderStrip } from "@/components/features/landing/provider-strip";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ProviderStrip />
      <HowItWorks />
      <OptimizationFeatures />
      <FaqSection />
    </>
  );
}
