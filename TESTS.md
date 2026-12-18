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
