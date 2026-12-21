# PennyPerToken — Product & Funnel Metrics

## North Star Metric

**Qualified Monthly Reports with Identified Savings ≥ $50** *(distinct `report_id` snapshots completed in a calendar month with `completeness_status = 'complete'` and `monthly_savings_usd >= 50`).*

**Why not DAU?** Engineering teams audit LLM bills a few times per year — not daily. Daily Active Users would misread a healthy episodic FinOps tool as failing. Qualified reports directly measure whether PennyPerToken delivers concrete financial value that drives Meterline consultation requests and organic sharing.

## Three Input Metrics

| Input Metric | Definition |
|---|---|
| Calculator Completion Rate | Distinct calculator journeys resulting in a completed report / distinct calculator starts. |
| Share / Save Engagement Rate | Distinct completed reports with at least one share, save, consultation, or alert event / distinct completed reports. |
| High-Savings Consultation Conversion | Distinct reports with a consultation request / distinct reports with monthly savings above $1,000. |

## First Events & Funnel Steps

1. `landing_cta_clicked` *(future)*
2. `ai_extraction_completed` / `ai_extraction_failed` *(future)*
3. `report_generated` (**implemented** in `public.product_events`)
4. `public_report_opened` (**implemented** in `public.product_events`)
5. `email_requested` (**implemented** in `public.product_events`)
6. `consultation_requested` (**implemented** in `public.product_events`)
7. `price_alert_registered` (**implemented** in `public.product_events`)

## Week-One Targets (Hypothetical)

- 25 unique calculator starters.
- 15 completed reports (60% completion rate).
- 1–2 saved-report or price-alert registrations.
- 0–1 high-savings consultation request.
- **≥ 3** external public-report opens, with session-level deduplication planned once privacy-friendly client analytics are implemented. (`public_report_opened`)

## Pivot / Change-of-Strategy Threshold

If **50 completed reports** are generated and **zero** users submit a lead form (`save_report`, `consultation_request`, or `price_alert`) — **0% conversion** — pause new feature work and investigate whether the report output lacks trust, the lead prompt feels premature, or target traffic lacks real API spend.

## Implemented vs. Future Instrumentation

- **Implemented today:** Lightweight, PII-free server-side inserts into `public.product_events` (`report_generated`, `public_report_opened`, `email_requested`, `consultation_requested`, `price_alert_registered`) plus private `leads` / `email_deliveries` tables.
- **Future instrumentation:** Client-side funnel events (`landing_cta_clicked`, `calculator_started`, `copy_report_link`, `export_csv/json/png`, `ai_extraction_succeeded/failed`) and a privacy-friendly cohort dashboard without paid third-party trackers.
