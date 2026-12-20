import { randomUUID } from "node:crypto";
import { dbQuery } from "../client";

export type EmailDeliveryStatus =
  | "pending"
  | "provider_accepted"
  | "failed"
  | "unknown";

export interface EmailDeliveryRecord {
  id: string;
  leadId: string;
  purpose: string;
  provider: string;
  providerMessageId: string | null;
  status: EmailDeliveryStatus;
  attemptCount: number;
  errorCategory: string | null;
  createdAt: string;
  updatedAt: string;
}

interface EmailDeliveryRow {
  id: string;
  lead_id: string;
  purpose: string;
  provider: string;
  provider_message_id: string | null;
  status: EmailDeliveryStatus;
  attempt_count: number;
  error_category: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

function mapRow(row: EmailDeliveryRow): EmailDeliveryRecord {
  return {
    id: row.id,
    leadId: row.lead_id,
    purpose: row.purpose,
    provider: row.provider,
    providerMessageId: row.provider_message_id,
    status: row.status,
    attemptCount: row.attempt_count,
    errorCategory: row.error_category,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

/**
 * Atomically claims an email delivery slot to prevent duplicate or concurrent
 * sends for the same (lead_id, purpose). Only retries if the previous attempt
 * explicitly failed (never retries pending, provider_accepted, or unknown).
 */
export async function claimEmailDelivery(params: {
  leadId: string;
  purpose: string;
  provider: string;
}): Promise<{ claimed: boolean; record: EmailDeliveryRecord }> {
  const id = randomUUID();
  const inserted = await dbQuery<EmailDeliveryRow>(
    `INSERT INTO public.email_deliveries (
      id, lead_id, purpose, provider, status, attempt_count
    ) VALUES ($1, $2, $3, $4, 'pending', 1)
    ON CONFLICT (lead_id, purpose) DO NOTHING
    RETURNING *`,
    [id, params.leadId, params.purpose, params.provider]
  );

  if (inserted.rows[0]) {
    return { claimed: true, record: mapRow(inserted.rows[0]) };
  }

  const existing = await dbQuery<EmailDeliveryRow>(
    `SELECT * FROM public.email_deliveries
     WHERE lead_id = $1 AND purpose = $2
     LIMIT 1`,
    [params.leadId, params.purpose]
  );

  if (!existing.rows[0]) {
    throw new Error("Unable to claim email delivery record.");
  }

  const row = existing.rows[0];
  if (row.status === "failed" && row.attempt_count < 3) {
    const retried = await dbQuery<EmailDeliveryRow>(
      `UPDATE public.email_deliveries
       SET status = 'pending', attempt_count = attempt_count + 1, updated_at = NOW(), error_category = NULL
       WHERE id = $1 AND status = 'failed'
       RETURNING *`,
      [row.id]
    );
    if (retried.rows[0]) {
      return { claimed: true, record: mapRow(retried.rows[0]) };
    }
  }

  return { claimed: false, record: mapRow(row) };
}

export async function updateEmailDeliveryStatus(params: {
  id: string;
  status: EmailDeliveryStatus;
  providerMessageId?: string | null;
  errorCategory?: string | null;
}): Promise<void> {
  await dbQuery(
    `UPDATE public.email_deliveries
     SET status = $2,
         provider_message_id = COALESCE($3, provider_message_id),
         error_category = $4,
         updated_at = NOW()
     WHERE id = $1`,
    [
      params.id,
      params.status,
      params.providerMessageId ?? null,
      params.errorCategory ?? null,
    ]
  );
}
