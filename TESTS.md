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
5. `tests/unit/quality-tiers.test.ts` — Task filtering, minimum quality tiers, unverified/unsuitable exclusions, capacity/capability eligibility checks, and cache-savings reliability checks.
6. `tests/unit/cost-engine.test.ts` — 28+ deterministic cost-engine scenarios using hand-calculated fixtures across baseline, caching, batch, off-peak, model substitution, combined optimizations, multi-workload aggregation, partial report handling, and isolated hypothetical commitment discount simulation.
