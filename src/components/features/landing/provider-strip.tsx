import { PageContainer } from "@/components/ui/page-container";

const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral AI",
  "DeepSeek",
  "Together AI",
] as const;

export function ProviderStrip() {
  return (
    <section className="border-b border-border/80 bg-background-secondary/50 py-8">
      <PageContainer>
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            19 verified models across 6 providers
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-x-7 gap-y-2">
            {PROVIDERS.map((name) => (
              <li
                key={name}
                className="text-sm font-medium tracking-tight text-text-secondary"
              >
                {name}
              </li>
            ))}
          </ul>
        </div>
      </PageContainer>
    </section>
  );
}
