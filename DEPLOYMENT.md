# PennyPerToken — Render Deployment Guide (Phase 5)

## Build & Start Configuration

- **Platform:** Render Web Service (standard Node.js runtime, no Vercel-specific dependencies)
- **Node.js Version:** `24.x` (`.nvmrc`)
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`

The production build succeeds cleanly without live `DATABASE_URL`, `GROQ_API_KEY`, or Mailjet credentials.

## Required Environment Variables on Render

Set these in **Render Dashboard → Service → Environment** (never commit secrets or prefix secrets with `NEXT_PUBLIC_`):

| Variable | Required | Description |
|---|---|---|
| `APP_BASE_URL` | Yes | `https://pennypertoken.onrender.com` |
| `DATABASE_URL` | For persistence & AI budget | Supabase Session pooler PostgreSQL URI |
| `DATABASE_CA_CERT` | Optional | Trusted CA cert PEM (single-line `\n`-escaped) if needed |
| `DATABASE_POOL_MAX` | Optional | Default `5` (safe for Supabase Free plan) |
| `RATE_LIMIT_SECRET` | Recommended | Random 32+ byte hex secret for HMAC IP hashing |
| `AI_INTAKE_ENABLED` | Optional | `true` or `false` |
| `GROQ_API_KEY` | For AI extraction | Dedicated Groq API key |
| `GROQ_MODEL` | Optional | Default `openai/gpt-oss-20b` |
| `AI_DAILY_BUDGET_USD` | Optional | Max `5.00` (hard-capped at `$5.00` USD/UTC day) |
| `EMAIL_PROVIDER` | Optional | `mailjet` or `disabled` |
| `MAILJET_API_KEY` | For email | Mailjet API key |
| `MAILJET_API_SECRET` | For email | Mailjet API secret |
| `EMAIL_FROM_ADDRESS` | For email | Verified Mailjet sender email address |
| `EMAIL_FROM_NAME` | Optional | Default `PennyPerToken` |

## Mailjet Sender Verification (No Custom Domain)

1. Create a free Mailjet account and copy API Key & Secret.
2. In **Mailjet → Account Settings → Sender domains & addresses**, add and verify your sender email address via the confirmation link.
3. Note: Personal Gmail/Outlook sender addresses may have lower deliverability/DMARC alignment than a custom domain; verify delivery to an independent recipient inbox before declaring email delivery live.

## Cold Starts & Free Plan Caveats

- Render Free web services sleep after inactivity and may take ~30–60s on first request.
- Supabase Free databases pause after inactivity and limit concurrent connections.
- Mailjet Free plan caps daily/monthly sends and requires verified sender addresses.
