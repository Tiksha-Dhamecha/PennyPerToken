# PennyPerToken — Test Suite Overview

## Running Tests

```bash
npm test
```

## Test Suites

1. `tests/unit/format.test.ts` — Currency, number, and compact token formatting, including non-finite (`NaN`, `Infinity`) rejection.
2. `tests/components/navigation.test.tsx` — `SiteHeader` and `SiteFooter` rendering, route links, and tagline (`Every token counts.`).
3. `tests/unit/catalogue.test.ts` — Provider counts, model lookups, alias resolution, immutability enforcement, duplicate/collision validation, and legacy `rag-qa` mapping.
4. `tests/unit/pricing.test.ts` — Versioned pricing resolution, OpenAI 272k long-context tiers, Anthropic 100k Haiku boundaries, Gemini Jan 12, 2027 transition, DeepSeek off-peak vs. unsupported batch, Together AI non-discounted batch, invalid calendar dates, and overlap detection.
5. `tests/unit/quality-tiers.test.ts` — Task filtering, minimum quality tiers, unverified/unsuitable exclusions, capacity/capability eligibility checks (including combined context & `maxInputTokens`), and cache-savings reliability checks.
6. `tests/unit/cost-engine.test.ts` — Deterministic cost-engine regression suite covering standard baseline, caching, batch, off-peak, request-level routing, combined scenarios with contribution reconciliation, and isolated hypothetical commitment simulation.
7. `tests/unit/ai-intake.test.ts` — Unit & `POST /api/intake` route tests covering all 5 mandatory extraction examples (A–E), alias/mismatch/ambiguity resolution, malformed response rejection, missing API key, disabled flag, timeouts, quota errors, and rate limiting (mocked provider).
8. `tests/components/calculator.test.tsx` & `tests/components/ai-calculator-flow.test.tsx` — Calculator state, `localStorage` draft persistence, submission-lifecycle error recovery, assumption confirmation, and duplicate-extraction prevention.
9. `tests/components/results.test.tsx` — Session-backed results rendering, partial report handling, and Edit workload flow.
10. `tests/e2e/calculator-lifecycle.spec.ts` — Playwright production-build browser E2E test verifying 3 consecutive calculation cycles (`$700`, `$1,400`, `$2,100`), Edit workload, New calculation, and browser Back navigation.
11. `tests/unit/report-selectors.test.ts` — Phase 4C selector & financial regression tests covering aggregated waterfall contribution reconciliation, deduplicated top alternative models, `allowedProviders` restrictions, Astra-to-Luna 70% routing, pricing snapshot deduplication, and isolated 20% commitment simulation.
12. `tests/unit/report-export.test.ts` — CSV RFC 4180 escaping & spreadsheet formula-injection neutralization, structured JSON export, filename sanitization, and non-sensitive 1200×630 share-card SVG rendering/scaling.
13. `tests/components/reports.test.tsx` — Phase 4C dashboard component tests covering corrupted session recovery, expandable scenario comparison / calculation details / pricing sources accordions, and zero-savings frontier workloads.
14. `tests/e2e/report-dashboard.spec.ts` — Playwright production-build E2E test verifying `/results` dashboard sections, explainability accordions, share card preview, and responsive mobile viewport (`390×844`) with zero horizontal overflow.
15. `tests/unit/phase5-security.test.ts` — Strict UUID validation, public snapshot sanitization (stripping PII & forged totals), deterministic idempotency keys, HMAC IP hashing, and conservative $5/UTC-day AI budget math.
16. `tests/unit/phase5-email-leads.test.ts` — Savings-dependent conversion tiers (`>$1,000`, `$50–$1,000`, `<$50`), server-side lead intent validation, HTML-escaped Mailjet email templates, missing credentials, provider acceptance, auth/quota failures, ambiguous timeout handling, and timezone-independent `DATE` formatting.
17. `tests/unit/calculation-identity.test.ts` — Canonical calculation identity idempotency and collision separation.
18. `tests/components/cross-calculation-isolation.test.tsx` — Same-tree high→low calculation isolation, delayed stale response rejection, React `<StrictMode>` HTTP `201` handling, and **Retry save** recovery.
19. `tests/unit/report-metadata.test.tsx` — Production HTTPS OG/Twitter image URLs, localhost dev fallback, and accurate Phase 5 Privacy FAQ disclosures.
20. `tests/e2e/cross-calculation.spec.ts` & `tests/e2e/new-calculation-reset.spec.ts` — Playwright production-build E2E tests verifying 5 consecutive `High → Low → Medium → High → Low` calculations and 8-step **New calculation** factory-default reset.

> **Verification scope:** All automated Vitest and Playwright tests use mocked AI/email/API calls (zero real credits or emails). Live Supabase TLS connectivity, Mailjet authentication, and Render deployment checks were performed separately during live verification phases.
