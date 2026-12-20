import type { CostEngineWorkloadInput, MultiWorkloadCostReport } from "@/types";
import { dbQuery } from "../client";

export interface StoredReportRecord {
  id: string;
  createdAt: string;
  schemaVersion: string;
  pricingSnapshotDate: string;
  idempotencyKey: string | null;
  workloadsSnapshot: CostEngineWorkloadInput[];
  reportSnapshot: MultiWorkloadCostReport;
  currentMonthlySpendUsd: number | null;
  optimizedMonthlySpendUsd: number | null;
  monthlySavingsUsd: number | null;
  annualSavingsUsd: number | null;
  savingsPercent: number | null;
  completenessStatus: "complete" | "partial" | "unavailable";
  isPublic: boolean;
}

interface ReportRow {
  id: string;
  created_at: Date | string;
  schema_version: string;
  pricing_snapshot_date: Date | string;
  idempotency_key: string | null;
  workloads_snapshot: CostEngineWorkloadInput[];
  report_snapshot: MultiWorkloadCostReport;
  current_monthly_spend_usd: string | number | null;
  optimized_monthly_spend_usd: string | number | null;
  monthly_savings_usd: string | number | null;
  annual_savings_usd: string | number | null;
  savings_percent: string | number | null;
  completeness_status: "complete" | "partial" | "unavailable";
  is_public: boolean;
}

function toNullableNumber(value: string | number | null): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatPgDateOnly(value: Date | string): string {
  if (typeof value === "string") {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
    if (match) return match[1];
    return value.slice(0, 10);
  }
  // pg parses PostgreSQL DATE as local midnight; use local calendar fields,
  // never toISOString() (which shifts the date back 1 day in UTC+ timezones).
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mapReportRow(row: ReportRow): StoredReportRecord {
  return {
    id: row.id,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    schemaVersion: row.schema_version,
    pricingSnapshotDate: formatPgDateOnly(row.pricing_snapshot_date),
    idempotencyKey: row.idempotency_key,
    workloadsSnapshot: row.workloads_snapshot,
    reportSnapshot: row.report_snapshot,
    currentMonthlySpendUsd: toNullableNumber(row.current_monthly_spend_usd),
    optimizedMonthlySpendUsd: toNullableNumber(row.optimized_monthly_spend_usd),
    monthlySavingsUsd: toNullableNumber(row.monthly_savings_usd),
    annualSavingsUsd: toNullableNumber(row.annual_savings_usd),
    savingsPercent: toNullableNumber(row.savings_percent),
    completenessStatus: row.completeness_status,
    isPublic: row.is_public,
  };
}

const REPORT_SELECT_COLUMNS = `
  id, created_at, schema_version,
  pricing_snapshot_date::text AS pricing_snapshot_date,
  idempotency_key, workloads_snapshot, report_snapshot,
  current_monthly_spend_usd, optimized_monthly_spend_usd,
  monthly_savings_usd, annual_savings_usd, savings_percent,
  completeness_status, is_public
`;

export async function findReportByIdempotencyKey(
  idempotencyKey: string
): Promise<StoredReportRecord | null> {
  const result = await dbQuery<ReportRow>(
    `SELECT ${REPORT_SELECT_COLUMNS} FROM public.reports WHERE idempotency_key = $1 LIMIT 1`,
    [idempotencyKey]
  );
  return result.rows[0] ? mapReportRow(result.rows[0]) : null;
}

export async function findPublicReportById(
  id: string
): Promise<StoredReportRecord | null> {
  const result = await dbQuery<ReportRow>(
    `SELECT ${REPORT_SELECT_COLUMNS} FROM public.reports WHERE id = $1 AND is_public = TRUE LIMIT 1`,
    [id]
  );
  return result.rows[0] ? mapReportRow(result.rows[0]) : null;
}

export async function insertReport(params: {
  id: string;
  schemaVersion: string;
  pricingSnapshotDate: string;
  idempotencyKey: string | null;
  workloadsSnapshot: CostEngineWorkloadInput[];
  reportSnapshot: MultiWorkloadCostReport;
}): Promise<{ record: StoredReportRecord; created: boolean }> {
  const { reportSnapshot } = params;
  const totals = reportSnapshot.totals;

  const insertResult = await dbQuery<ReportRow>(
    `INSERT INTO public.reports (
      id,
      schema_version,
      pricing_snapshot_date,
      idempotency_key,
      workloads_snapshot,
      report_snapshot,
      current_monthly_spend_usd,
      optimized_monthly_spend_usd,
      monthly_savings_usd,
      annual_savings_usd,
      savings_percent,
      completeness_status,
      is_public
    ) VALUES (
      $1, $2, $3, $4, $5::jsonb, $6::jsonb,
      $7, $8, $9, $10, $11, $12, TRUE
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING ${REPORT_SELECT_COLUMNS}`,
    [
      params.id,
      params.schemaVersion,
      params.pricingSnapshotDate,
      params.idempotencyKey,
      JSON.stringify(params.workloadsSnapshot),
      JSON.stringify(reportSnapshot),
      totals.existingTotalMonthlyCostUsd,
      totals.recommendedTotalMonthlyCostUsd,
      totals.totalMonthlySavingsUsd,
      totals.totalAnnualizedSavingsUsd,
      totals.overallSavingsPercent,
      reportSnapshot.completenessStatus,
    ]
  );

  if (insertResult.rows[0]) {
    return { record: mapReportRow(insertResult.rows[0]), created: true };
  }

  if (params.idempotencyKey) {
    const existing = await findReportByIdempotencyKey(params.idempotencyKey);
    if (existing) {
      return { record: existing, created: false };
    }
  }

  throw new Error("Report insertion returned no row.");
}
