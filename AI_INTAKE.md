# PennyPerToken — AI-Powered Workload Intake (Phase 4B)

## 1. Architecture

The Phase 4B AI intake pipeline converts plain-English workload descriptions into structured, reviewable `ExtractedWorkloadDraft` objects without ever bypassing the deterministic Phase 3.1 cost engine:

- `src/types/ai-intake.ts` — Provenance, model resolution, draft, and API response contracts.
- `src/lib/ai/config.ts` — Server-side environment variable parsing with safe defaults.
- `src/lib/ai/provider.ts` — Provider-independent `AiExtractionProvider` interface.
- `src/lib/ai/groq-provider.ts` — Server-side Groq Chat Completions client using native `fetch` and `response_format: { type: "json_schema", json_schema: { ..., strict: true } }`.
- `src/lib/ai/schema.ts` — Groq strict JSON Schema (`additionalProperties: false`, all fields required) plus runtime `validateRawAiExtractionPayload()`.
- `src/lib/ai/prompts.ts` — Versioned system prompt (`2026-12-18.v1`) with prompt-injection boundaries and a compact non-financial catalogue reference.
- `src/lib/ai/normalization.ts` — Catalogue-backed model/alias resolution, provider mismatch and ambiguity detection, and deterministic cadence conversion (`daily * 30`, `weekly * 4.33`).
- `src/lib/ai/assumptions.ts` — Readiness checks (`checkDraftReadiness`) and conversion to `CostEngineWorkloadInput` (`draftToCostEngineWorkload`).
- `src/lib/ai/errors.ts` — Typed `AiIntakeError` codes mapped to safe HTTP statuses and client messages.
- `src/lib/security/rate-limit.ts` — Bounded in-memory fixed-window rate limiter with proxy-aware client IP extraction.
- `src/app/api/intake/route.ts` — `POST /api/intake` Node.js API route (`Cache-Control: no-store`).

---

## 2. AI Provider & Model Configuration

- **Provider:** Groq (`https://api.groq.com/openai/v1/chat/completions`)
- **Default Model:** `openai/gpt-oss-20b`
- **Structured Outputs:** `json_schema` with `strict: true`
- **Key Separation:** Groq is used strictly for natural-language extraction and is **not** added to PennyPerToken's 6-provider pricing catalogue.

---

## 3. Environment Configuration & Render Deployment

```env
AI_INTAKE_ENABLED=true
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
AI_INTAKE_TIMEOUT_MS=30000
AI_INTAKE_MAX_INPUT_CHARS=8000
AI_INTAKE_MAX_WORKLOADS=10
AI_INTAKE_RATE_LIMIT_MAX=5
AI_INTAKE_RATE_LIMIT_WINDOW_MS=60000
```

- **Render Setup:** Set `GROQ_API_KEY` as a secret environment variable in Render's service settings (never prefixed with `NEXT_PUBLIC_`). Build (`npm ci && npm run build`) and manual calculator operation succeed even if `GROQ_API_KEY` is unset.
- **Provider Spending Controls:** Configure monthly/daily spending caps and usage limits directly in the Groq Console (`console.groq.com`) for production deployments.

---

## 4. Field Provenance & Model Resolution

- **Statuses:** `explicit`, `derived`, `inferred`, `suggested`, `missing`.
- **Missing vs. Zero:** Missing numeric fields remain `null` and block calculation until confirmed by the user.
- **Model Resolution:** Extracted model names resolve strictly through `resolveModelAlias()` and catalogue display names. Unknown models (e.g., `CompanyBot-Pro`), ambiguous names, and provider/model mismatches are flagged with warnings and require manual selection.

---

## 5. Security & Known Limitations

- **Prompt Injection:** User input is wrapped in `<user_workload_description>` tags and treated as untrusted data; responses are re-validated at runtime before reaching the UI.
- **No Secret Exposure:** `GROQ_API_KEY`, raw Groq error bodies, and system prompts are never returned to the client.
- **Rate Limiter Limitation:** The in-memory rate limiter (`MAX_TRACKED_KEYS = 1000`) resets on Render container restarts and does not coordinate across multiple horizontal instances; multi-instance production scaling requires Redis or an API gateway.
- **Testing:** Automated Vitest tests (`tests/unit/ai-intake.test.ts`, `tests/components/ai-calculator-flow.test.tsx`) use mocked provider responses and require zero live API keys.
