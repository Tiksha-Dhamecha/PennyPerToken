import { randomUUID } from "node:crypto";
import { dbQuery } from "../client";

export type LeadType = "save_report" | "consultation_request" | "price_alert";

export interface StoredLeadRecord {
  id: string;
  reportId: string;
  email: string;
  companyName: string | null;
  role: string | null;
  spendBand: string | null;
  leadType: LeadType;
  priceAlertOptIn: boolean;
  createdAt: string;
}

interface LeadRow {
  id: string;
  report_id: string;
  email: string;
  company_name: string | null;
  role: string | null;
  spend_band: string | null;
  lead_type: LeadType;
  price_alert_opt_in: boolean;
  created_at: Date | string;
}

function mapLeadRow(row: LeadRow): StoredLeadRecord {
  return {
    id: row.id,
    reportId: row.report_id,
    email: row.email,
    companyName: row.company_name,
    role: row.role,
    spendBand: row.spend_band,
    leadType: row.lead_type,
    priceAlertOptIn: row.price_alert_opt_in,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function insertOrFindLead(params: {
  reportId: string;
  email: string;
  companyName: string | null;
  role: string | null;
  spendBand: string | null;
  leadType: LeadType;
  priceAlertOptIn: boolean;
}): Promise<{ record: StoredLeadRecord; created: boolean }> {
  const id = randomUUID();
  const inserted = await dbQuery<LeadRow>(
    `INSERT INTO public.leads (
      id, report_id, email, company_name, role, spend_band, lead_type, price_alert_opt_in
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (report_id, email, lead_type) DO NOTHING
    RETURNING *`,
    [
      id,
      params.reportId,
      params.email,
      params.companyName,
      params.role,
      params.spendBand,
      params.leadType,
      params.priceAlertOptIn,
    ]
  );

  if (inserted.rows[0]) {
    return { record: mapLeadRow(inserted.rows[0]), created: true };
  }

  const existing = await dbQuery<LeadRow>(
    `SELECT * FROM public.leads
     WHERE report_id = $1 AND email = $2 AND lead_type = $3
     LIMIT 1`,
    [params.reportId, params.email, params.leadType]
  );

  if (existing.rows[0]) {
    return { record: mapLeadRow(existing.rows[0]), created: false };
  }

  throw new Error("Lead insertion returned no row.");
}
