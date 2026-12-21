# PennyPerToken — Build & Engineering Log

> This log records six days of development from December 15 to December 20, 2026. Entries are aligned with actual Git commit history, personal working hours, and development experiences.

## Day 1 — 2026-12-15
**Hours worked:** 2
**Shipped today:** Initialized Next.js App Router repository (`c158dd3`), TypeScript strict config, Tailwind CSS v4, shadcn/ui, shared navigation, route shells, and Vitest infrastructure (`460c6bc`).
**Learned:** How to structure a full-stack Next.js application, configure strict TypeScript, and establish a testing foundation before implementing business logic.
**Stuck on:** Deciding how to break down the project requirements into manageable development phases while maintaining a clean and scalable architecture.
**Tomorrow:** Build the versioned 6-provider model catalogue and pricing resolver.

## Day 2 — 2026-12-16
**Hours worked:** 4
**Shipped today:** Implemented the 19-model versioned catalogue across OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, and Together AI (`e622272`); hardened long-context tiers, service-tier resolution, catalogue immutability, eligibility contracts, and CI workflow (`1095894`).
**Learned:** LLM pricing is more complicated than a simple input/output token rate. Providers have different caching rules, batch discounts, context thresholds, and model capabilities.
**Stuck on:** Normalizing provider-specific pricing structures into a common data model without losing important pricing conditions or eligibility restrictions.
**Tomorrow:** Implement the deterministic FinOps cost engine and optimization ranking.

## Day 3 — 2026-12-17
**Hours worked:** 3.5
**Shipped today:** Built modular deterministic cost engine in `src/lib/cost-engine/` covering baseline, caching, batch, off-peak, model substitution, and aggregation (`edc702b`); added request-level routing, cache-token partition invariants, verified capacities, and `contributionBreakdown` reconciliation (`a78dff2`).
**Learned:** Optimization strategies cannot always be calculated independently. Their order matters because applying one strategy changes the cost base for subsequent strategies.
**Stuck on:** Preventing double-counted savings between model substitution, prompt caching, batching, and request-level routing.
**Tomorrow:** Build the midnight-violet-gold UI, interactive calculator, results preview, and methodology page.

## Day 4 — 2026-12-18
**Hours worked:** 4.5
**Shipped today:** Shipped full frontend design system, landing page, `/calculator`, `/results`, and `/methodology` (`fdbfd1c`); fixed retained-state submission lifecycle and added Playwright production-build E2E tests (`6e47546`, `9b00a95`); implemented Groq AI workload extraction (`POST /api/intake`) with provenance and confirmation dialog (`3e04278`).
**Learned:** AI-generated structured output still requires deterministic validation. Keeping AI extraction separate from financial calculations makes the application more reliable and auditable.
**Stuck on:** Next.js 16 retained `<CalculatorShell />` state across client navigations required explicit `try/catch/finally` cleanup and Playwright verification against a locally hosted production build.
**Tomorrow:** Build advanced reporting, scenario comparison, exports, and share cards.

## Day 5 — 2026-12-19
**Hours worked:** 4.5
**Shipped today:** Implemented Phase 4C financial dashboard (`SavingsWaterfall`, `ScenarioComparison`, deduplicated top 3 alternatives, calculation traces, pricing sources, isolated 20% Meterline simulation, formula-safe CSV/JSON exports, non-overlapping `1200×630` SVG/PNG share cards) and fixed AI `allowedProviders` preservation (`7b5deba`).
**Learned:** Presenting financial savings clearly is as important as calculating them correctly. Users need transparent assumptions, understandable comparisons, and actionable recommendations.
**Stuck on:** Share card footer columns overlapped until converted to a two-column layout; `allowedProviders` was previously omitted from the Groq extraction schema.
**Tomorrow:** Implement Supabase PostgreSQL persistence, public reports, Mailjet email, and `$5/UTC-day` AI budget protection.

## Day 6 — 2026-12-20
**Hours worked:** 5
**Shipped today:** Shipped Phase 5 (`83fd6c3`, `5c78179`): `pg` pool with strict TLS verification (`DATABASE_CA_CERT`), 7 RLS-protected tables, `POST /api/reports`, `/reports/[id]`, dynamic `opengraph-image.tsx`, `POST /api/leads`, Mailjet v3.1 HTTPS email, persistent `$5/UTC-day` AI budget, HMAC rate limiting, cross-calculation isolation & React Strict Mode persistence fixes, `New calculation` reset signal, runtime `metadataBase` OG image fix, accurate Phase 5 Privacy FAQ, and fail-closed `AI_DAILY_BUDGET_USD=0` security fix.
**Learned:** An application passing automated tests does not guarantee that production integrations will work. Certificate verification, environment variables, API authentication, timezone handling, and React lifecycle behavior require separate real-world testing.
**Stuck on:** Diagnosed Supabase `SELF_SIGNED_CERT_IN_CHAIN` (resolved via `DATABASE_CA_CERT`), Mailjet non-hex API key `401`, IST timezone `DATE` shift (resolved via `::text` + local calendar fields), and Strict Mode discarding in-flight HTTP `201` responses.
**Tomorrow:** Run Lighthouse audit, complete submission documentation, and capture final screenshots.
