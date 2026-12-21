# PennyPerToken — Go-To-Market Plan (Hypothetical)

> **Note:** Meterline is a fictional company created for this internship assignment. All targets, conversion rates, and partnership ideas below are **hypothetical** launch plans, not existing traction or signed relationships.

## Initial Target Persona

- **Role:** Engineering Lead or Senior AI Engineer (technical decision-maker on LLM vendor spend).
- **Company stage & team size:** Seed to Series A B2B SaaS startup, 10–40 employees (2–6 engineers building AI features).
- **Typical workload:** Customer-support RAG chatbot, document summarization, or nightly ticket classification spending **$2,000–$20,000/month** on OpenAI, Anthropic, or Gemini APIs.

## Trigger Event & Search Intent

**Trigger:** A monthly API invoice spikes unexpectedly after shipping an agentic loop or long system prompt, or a founder asks engineering to cut inference burn before a board review without breaking output quality.

**Search queries they actually type:**
- *"reduce OpenAI API bill without losing quality"*
- *"prompt caching cost calculator Anthropic vs OpenAI"*
- *"LLM API cost calculator batch pricing"*
- *"compare GPT vs Claude vs Gemini pricing per million tokens"*

## Organic Channels (Zero Paid Budget)

- **Communities:** Hacker News (*Show HN*), Reddit (`r/LocalLLaMA`, `r/LLMDevs`, `r/SaaS`, `r/OpenAI`), Indie Hackers.
- **Newsletters:** *Ben's Bites*, *TLDR AI*, *Latent Space* (submission pitches — **proposed**, no existing relationship).
- **Discord servers:** Latent Space, OpenAI Developer Forum/Discord, LangChain, and Hugging Face communities (helpful benchmark/cost-breakdown answers with zero spam).
- **X (Twitter) accounts/lists:** AI engineering & FinOps builders following `@swyx`, `@simonw`, `@ArtificialAnlys`, and the LLM Engineering list (value-first threads showing real caching/routing math).

## 30-Day Plan to First 100 Users ($0 Ad Spend)

| Week | Focus & Channels | Target Users |
|---|---|---:|
| **Week 1** | Publish *Show HN* technical breakdown on prompt-caching & batch accounting traps + share calculator in `r/LLMDevs` and `r/SaaS`. | **25** |
If fewer than 30% of acquired users complete a report, I would prioritize reducing calculator friction and improving AI intake.
If users complete reports but do not submit requests, I would investigate whether the recommendations and savings estimates provide sufficient trust and business value.

| **Week 2** | Post 3 X threads comparing real 6-provider pricing cliffs (e.g., Haiku 100k, OpenAI 272k) linking directly to `/methodology` and `/calculator`. | **25** |
| **Week 3** | Answer high-intent questions in Latent Space / OpenAI / LangChain Discords with transparent, reproducible PennyPerToken links; pitch *TLDR AI* and *Ben's Bites*. | **30** |
| **Week 4** | Direct founder-to-founder outreach to 40 Seed/Series A startups using LLM features + repost top anonymized savings cards on X and Indie Hackers. | **20** |

An acquired user is a unique visitor who starts a workload calculation, rather than merely viewing a social media post. Campaign-specific UTM links will be used to attribute acquisition to each channel once analytics are configured.

Weekly targets represent launch hypotheses, not forecasted or guaranteed acquisition results.

**Week 1 realistic targets:** 25 unique users → 15 completed reports (`60%`) → 1–2 saved-report/price-alert emails (`~10%`) → 0–1 high-savings consultation request (`>$1,000/mo`).

## Meterline's Unfair Distribution Advantage *(Proposed)*

As a **hypothetical** committed-use API capacity and routing provider, Meterline can embed PennyPerToken inside its outbound capacity-quote workflow and existing customer quarterly business reviews (QBRs). Every prospect considering a committed-use contract runs their workloads through PennyPerToken first, giving Meterline a free, self-serve diagnostic wedge that standalone calculators cannot match.

## Built-In Sharing Loop

When report persistence succeeds, each completed calculation generates a sanitized, immutable public report with neutral workload labels and a dynamic Open Graph preview. A downloadable PNG savings card provides another way to share estimated savings.

Engineers can share these reports through Slack, pull requests, community discussions, or board presentations, introducing PennyPerToken to potential users. Personal contact information is excluded from public snapshots, and users are informed that report links are publicly accessible.
