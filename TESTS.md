# PennyPerToken — Verification & Test Documentation

## Automated Test Results (Verified)

 Automated tests use mocked external AI, email, and persistence dependencies where applicable. Playwright tests exercise a locally running production build, with external service requests mocked as required. Automated testing does not intentionally consume live AI credits or send transactional emails.

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | Passed (`0` errors) |
| ESLint | `npm run lint` | Passed (`0` errors, `0` warnings) |
| Vitest (Unit + Component) | `npm test` | Passed (**18 test files, 157 tests**) |
| Production Build | `npm run build` | Passed (**12 routes** built cleanly) |
| Playwright E2E | `npm run test:e2e` | Passed (**4 specs, 4 tests** on port `3100`) |

## Assignment Test Requirement Coverage

| Required Coverage | Test File | Verification |
|---|---|---|
| Baseline cost calculation | tests/unit/cost-engine.test.ts | Input and output token cost calculation |
| Prompt caching | tests/unit/cost-engine.test.ts | Cache-read, cache-write and ordinary-token accounting |
| Batch processing | tests/unit/cost-engine.test.ts | Application of eligible batch pricing |
| Model substitution | tests/unit/cost-engine.test.ts | Cost and model eligibility evaluation |
| Request-level routing | tests/unit/cost-engine.test.ts | Request partitioning and routed cost calculation |
| Prevention of double-counted savings | tests/unit/cost-engine.test.ts | Combined optimization scenarios and contribution reconciliation |
| LLM output validation | tests/unit/ai-intake.test.ts | Malformed JSON and structured output validation |
| LLM normalization | tests/unit/ai-intake.test.ts | Model alias resolution and provider restriction preservation |

## Running Individual Test Suites

Run the complete Vitest suite:

```bash
npm test
```

Run only the financial calculation tests:

```bash
npx vitest run tests/unit/cost-engine.test.ts
```

Run only AI extraction and validation tests:

```bash
npx vitest run tests/unit/ai-intake.test.ts
```

Run security tests:

```bash
npx vitest run tests/unit/phase5-security.test.ts
```

Run all production-build browser tests:

```bash
npm run test:e2e
```

## Automated Test Inventory

### Unit Tests (`tests/unit/` — 12 files)
1. `format.test.ts` — Currency, number, compact tokens, non-finite rejection.
2. `catalogue.test.ts` — 6 providers, 19 models, aliases, immutability, collision checks.
3. `pricing.test.ts` — OpenAI `>272k`, Anthropic `100k` Haiku, Gemini Jan 12, 2027 transition, DeepSeek off-peak, Together AI batch, date/overlap validation.
4. `quality-tiers.test.ts` — Task filtering, minimum quality tiers, capacity & capability eligibility.
5. `cost-engine.test.ts` — Baseline, caching invariants, batch, off-peak, request routing, combined scenarios, contribution reconciliation, isolated 20% commitment simulation.
6. `ai-intake.test.ts` — Extraction examples, alias/mismatch resolution, `allowedProviders` preservation, malformed JSON, timeouts, quotas, rate limiting (mocked).
7. `report-selectors.test.ts` — Waterfall aggregation, deduplicated top 3 alternatives, provider restrictions, Astra-to-Luna routing.
8. `report-export.test.ts` — RFC 4180 CSV + formula-injection neutralization, JSON export, `1200×630` SVG share card layout & scaling.
9. `phase5-security.test.ts` — Strict UUID validation, allowlist sanitization, idempotency keys, HMAC IP hashing, `$5/UTC-day` cap + fail-closed `AI_DAILY_BUDGET_USD=0` handling.
10. `phase5-email-leads.test.ts` — Conversion tiers, server-side lead validation, escaped Mailjet templates, auth/quota/timeout handling, timezone-independent `DATE` formatting.
11. `calculation-identity.test.ts` — Canonical calculation identity idempotency and collision separation.
12. `report-metadata.test.tsx` — Production HTTPS `og:image`/`twitter:image` URLs, localhost fallback, Phase 5 Privacy FAQ disclosures.

### Component Tests (`tests/components/` — 6 files)
13. `navigation.test.tsx` — `SiteHeader` and `SiteFooter` links, mobile drawer, tagline.
14. `calculator.test.tsx` — Model filtering, sliders, multi-workload editing, `localStorage` drafts, submission lifecycle recovery.
15. `ai-calculator-flow.test.tsx` — AI intake failure fallback, assumption confirmation gate, replace/append/cancel dialog.
16. `results.test.tsx` — Session-backed results rendering, partial reports, Edit workload.
17. `reports.test.tsx` — Corrupted session recovery, expandable scenario comparison / calculation traces / pricing sources, zero-savings workloads.
18. `cross-calculation-isolation.test.tsx` — High→low state isolation, stale response rejection, React `<StrictMode>` HTTP `201` handling, **Retry save** recovery.

### Playwright Production-Build E2E Specs (`tests/e2e/` — 4 files)
19. `calculator-lifecycle.spec.ts` — 3 consecutive calculation cycles (`$700`, `$1,400`, `$2,100`), Edit workload, New calculation, browser Back.
20. `report-dashboard.spec.ts` — Dashboard sections, SVG footer clearance geometry, JSON/CSV downloaded content, scenario filter/sort, `390×844` mobile layout.
21. `cross-calculation.spec.ts` — 5 consecutive `High → Low → Medium → High → Low` calculations in the same tab without sticking or state contamination.
22. `new-calculation-reset.spec.ts` — 5 Edit-workload cycles → New calculation factory-default reset → custom edit → Edit workload restore → New calculation reset.

---

## Live Manual Verification (Distinct from Automated Tests)

Recorded during live local and Render production verification:
- Deterministic financial calculations verified across low, medium, and high-savings workloads (including OpenAI-only restrictions).
- AI-assisted extraction verified live with Groq (`openai/gpt-oss-20b`).
- Supabase PostgreSQL connectivity (TLS with `DATABASE_CA_CERT`), report persistence, and independent public report URL retrieval verified live.
- Mailjet transactional email acceptance and inbox receipt verified live after correcting `MAILJET_API_KEY`.
- Consultation (`>$1,000`), save-report (`$50–$1,000`), and price-alert (`<$50`, explicit consent) flows verified live.
- Consecutive calculation isolation, Edit workload preservation, and New calculation factory-default reset verified live.

### Not Performed
- Load testing / high-concurrency stress testing against production PostgreSQL.
- Deliberate live exhaustion of the `$5.00/UTC-day` Groq spending cap.

---

## Lighthouse Mobile Audit Evidence (21 December 2026)

Target: Deployed landing page (`https://pennypertoken.onrender.com`), Mobile profile.

| Category | Score |
|---|---|
| Performance | **99 / 100** |
| Accessibility | **98 / 100** |
| Best Practices | **100 / 100** |
| SEO | **100 / 100** |
| Agentic Browsing | **2 / 2** |

**Core Web Vitals / Metrics:**
- First Contentful Paint (FCP): **1.2s**
- Largest Contentful Paint (LCP): **1.2s**
- Total Blocking Time (TBT): **90ms**
- Cumulative Layout Shift (CLS): **0**
- Speed Index: **2.6s**

**Known Lighthouse Findings (tracked, non-blocking):**
- Heading hierarchy accessibility issue.
- Render-blocking requests (estimated `70ms` savings).
- Legacy JavaScript (estimated `14 KiB` savings).
- Unused JavaScript (estimated `54 KiB` savings).
- Four long main-thread tasks.
![Lighthouse Mobile Audit](docs/screenshots/lighthouse.png)