# PennyPerToken — Landing Page Copy

**Brand:** PennyPerToken  
**Tagline:** *Every token counts.*

---

## Hero

**Headline** *(4 words)*:  
**Your LLM bill, trimmed.**

**Subheadline** *(21 words)*:  
Describe your workload in plain English. See what you spend, which cheaper models fit, and what you're leaving on the table.

**Primary CTA:**  
`Calculate savings →`

**Secondary link:**  
*Prefer the form? Fill it in manually.*

---

## Social Proof — Illustrative Example

> Demonstration scenario, not an actual customer testimonial
> or verified customer savings.

An illustrative two-workload calculation demonstrates:

- Current monthly spend: $2,888
- Estimated optimized monthly spend: $70
- Estimated monthly savings: $2,818
- Estimated cost reduction: 98%

Calculated using PennyPerToken's deterministic cost engine and its versioned provider pricing catalogue.

**Supported pricing references:** OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, and Together AI.

Provider names identify supported pricing sources and do not imply partnerships or endorsements.
---

## Five FAQ Questions & Answers

### 1. How accurate is this?
All token and dollar calculations use deterministic TypeScript formulas and official provider rate tables verified on December 15, 2026. Actual production savings depend on your real cache-hit rate, prefix stability, batch tolerance, and tokenization differences across providers. Always validate recommendations on representative workloads before migrating.

### 2. Is my data stored?
Unfinished calculator drafts stay in your browser's `localStorage` and active results state uses `sessionStorage`. When report persistence succeeds, a sanitized report snapshot (using neutral labels like `Workload 1`, without private workload names or raw descriptions) is saved in PostgreSQL so shareable public links work for anyone with the URL. Natural-language descriptions submitted for AI extraction are sent to Groq for structured parsing. Email and optional contact details are stored privately only when you submit a lead form, transactional emails are processed via Mailjet, and price-alert interest requires explicit consent (automated price-change alerts are not currently active).
Do not submit API keys, credentials, or sensitive customer data in natural-language workload descriptions.

### 3. Do I need an API key?
No. PennyPerToken performs all pricing lookups and optimization math against its versioned model catalogue without requiring any provider API keys.

### 4. Will switching models affect quality?
Every model is classified per task type rather than solely by commercial tier. However, two models in the same quality tier do not guarantee identical output quality — test shortlisted candidates against a representative evaluation set before switching production traffic.

### 5. How are prices maintained?
Prices are stored as versioned records with explicit `effectiveFrom` and `effectiveUntil` dates (such as Google Gemini 4's January 12, 2027 cache-write change) and linked directly to official provider pricing documentation.
