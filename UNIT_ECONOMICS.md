# PennyPerToken — Unit Economics (Hypothetical Model)

> **Disclaimer:** Meterline is a fictional company created for this internship assignment. Every revenue, margin, retention, and conversion figure below is **hypothetical** modeling — not actual business revenue, traction, or verified vendor contracts.

We strictly separate **Meterline ARR**, **gross profit**, **customer LLM savings**, and **application operating expenses**.

## Contract & LTV Assumptions *(Hypothetical)*

| Parameter | Base Assumption | Notes |
|---|---:|---|
| Avg converted customer LLM spend (post-optimization) | $15,000 / mo | After caching/routing/model switch |
| Meterline committed-capacity / routing fee (ARR) | **$24,000 / yr** ($2,000/mo) | 12-month contract |
| Gross margin on platform & routing fee | **70%** | After support & routing infra |
| Annual gross profit per customer | **$16,800 / yr** | `$24,000 × 0.70` |
| Average contract lifetime | **18 months** (1.5 yrs) | Conservative early-stage SaaS |
| **Customer LTV (gross profit)** | **$25,200** | `$16,800 × 1.5` |

At $15,000/month of optimized LLM spend, a hypothetical 20% committed-use discount saves $3,000/month. After a $2,000 Meterline fee, the customer retains $1,000/month in additional savings, assuming the discount and fee are commercially feasible.

## Customer Acquisition Cost (CAC) by Channel *(Hypothetical)*

Founder time is valued at **$75/hour** (`$0` paid ad spend):

| Channel | Monthly Effort | Implied Monthly Cost | Est. New Customers / mo | Est. CAC |
|---|---:|---:|---:|---:|
| Organic communities, Discord and newsletter outreach | 20 hrs | $1,500 | 1.5 | **$1,000** |
| X threads & direct founder outreach | 15 hrs | $1,125 | 1.0 | **$1,125** |
| Partner / QBR warm intros *(proposed)* | 5 hrs | $375 | 1.0 | **$375** |

**Break-even acquisition economics:**
- Break-even CAC (12-month gross profit) = **`$16,800`** per customer.
- Break-even CAC (18-month LTV gross profit) = **`$25,200`** per customer.
Total monthly founder-time cost = $3,000.

Expected monthly customers = 3.5.

Blended CAC = $3,000 / 3.5 = approximately $857.

Gross-profit LTV:CAC = $25,200 / $857 = approximately 29.4:1.

These are hypothetical mature-channel estimates, not observed customer acquisition results, and exclude additional sales costs.

## Path to $1,000,000 ARR in 18 Months *(Hypothetical)*

Formula: `Customers = ceil($1,000,000 / ACV)` · `Reports = ceil(Customers / (Report→Call × Call→Paid))`

| Scenario | ACV | Customers | Report → Call | Call → Paid | Effective Rate | Reports (18 mo) | Reports / mo |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Conservative** | $18,000 | **56** | 3.0% | 12.0% | 0.36% | 15,556 | ~864 |
| **Base** | $24,000 | **42** | 4.0% | 18.0% | 0.72% | 5,834 | ~324 |
| **Optimistic** | $36,000 | **28** | 6.0% | 25.0% | 1.50% | 1,867 | ~104 |

In the **Base** scenario, hitting `$1M ARR` requires **42 active customers**, **~324 completed reports/month**, and sustaining `4%` report-to-call × `18%` call-to-paid conversion over 18 months.

The ARR model assumes no customer churn before month 18, consistent conversion rates, and sufficient acquisition volume. Customer churn or a gradual launch ramp would increase the required report volume.

### Conversion Break-Even

Assuming 324 completed reports/month, 4% report-to-call conversion,
and 18% call-to-paid conversion:

Expected new customers = 324 × 0.04 × 0.18 = 2.33/month.

At $3,000/month of acquisition effort, effective CAC is approximately $1,286 per customer.

To recover acquisition costs through first-year gross profit, the minimum report-to-paid conversion is:

$3,000 / (324 × $16,800) = approximately 0.055%.

At an 18% call-to-paid rate, this requires approximately 0.31% report-to-call conversion.

These estimates exclude fixed business overhead and assume the stated contract value and gross margin are achieved.

The $857 CAC represents the mature-channel scenario, while $1,286 reflects the more conservative base conversion funnel. Both are hypothetical estimates.

## Application Operating Costs (PennyPerToken Infrastructure)

Separate from customer spend and Meterline revenue:

| Service | MVP Monthly Cost | Notes |
|---|---:|---|
| Render Web Service | $0 (Free) / $7 (Starter) | Always-on Starter avoids cold starts |
| Supabase PostgreSQL | $0 | Free plan (500 MB DB, Session pooler) |
| Mailjet Transactional Email | $0 | Free tier (up to 6,000 emails/mo, 200/day) |
| Groq AI Extraction (`openai/gpt-oss-20b`) | **$0–$155/mo** | Hard-capped at $5 per UTC day |
| **Total Operating Cost** | **$0–$162/mo** | Depends on hosting plan, AI usage, and remaining within free-tier allowances |
