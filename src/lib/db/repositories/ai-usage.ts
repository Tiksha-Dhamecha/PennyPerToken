import { randomUUID } from "node:crypto";
import { withTransaction } from "../client";

export interface BudgetReservationResult {
  allowed: boolean;
  reservationId: string | null;
  budgetDayUtc: string;
  projectedTotalMicroUsd: number;
  dailyLimitMicroUsd: number;
}

export function getUtcBudgetDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Atomically reserves the conservative maximum request cost in PostgreSQL using
 * row-level locking (`SELECT ... FOR UPDATE`) on the UTC day's ledger row.
 * Rejects the request if committed + reserved + requestedCost > dailyLimitMicroUsd.
 */
export async function reserveDailyAiBudget(params: {
  budgetDayUtc: string;
  modelId: string;
  maxCostMicroUsd: number;
  dailyLimitMicroUsd: number;
}): Promise<BudgetReservationResult> {
  return withTransaction(async (client) => {
    await client.query(
      `INSERT INTO public.daily_ai_usage (budget_day_utc)
       VALUES ($1)
       ON CONFLICT (budget_day_utc) DO NOTHING`,
      [params.budgetDayUtc]
    );

    const rowResult = await client.query<{
      committed_cost_micro_usd: string | number;
      reserved_cost_micro_usd: string | number;
    }>(
      `SELECT committed_cost_micro_usd, reserved_cost_micro_usd
       FROM public.daily_ai_usage
       WHERE budget_day_utc = $1
       FOR UPDATE`,
      [params.budgetDayUtc]
    );

    const row = rowResult.rows[0];
    const committed = Number(row?.committed_cost_micro_usd ?? 0);
    const reserved = Number(row?.reserved_cost_micro_usd ?? 0);
    const projected = committed + reserved + params.maxCostMicroUsd;

    if (projected > params.dailyLimitMicroUsd) {
      return {
        allowed: false,
        reservationId: null,
        budgetDayUtc: params.budgetDayUtc,
        projectedTotalMicroUsd: committed + reserved,
        dailyLimitMicroUsd: params.dailyLimitMicroUsd,
      };
    }

    const reservationId = randomUUID();
    await client.query(
      `UPDATE public.daily_ai_usage
       SET reserved_cost_micro_usd = reserved_cost_micro_usd + $2,
           request_count = request_count + 1,
           updated_at = NOW()
       WHERE budget_day_utc = $1`,
      [params.budgetDayUtc, params.maxCostMicroUsd]
    );

    await client.query(
      `INSERT INTO public.ai_usage_reservations (
        id, budget_day_utc, model_id, reserved_cost_micro_usd, status
      ) VALUES ($1, $2, $3, $4, 'reserved')`,
      [reservationId, params.budgetDayUtc, params.modelId, params.maxCostMicroUsd]
    );

    return {
      allowed: true,
      reservationId,
      budgetDayUtc: params.budgetDayUtc,
      projectedTotalMicroUsd: projected,
      dailyLimitMicroUsd: params.dailyLimitMicroUsd,
    };
  });
}

/**
 * Reconciles a previously reserved charge against verified provider-reported
 * usage. Never reduces committed cost below zero.
 */
export async function reconcileAiBudgetReservation(params: {
  reservationId: string;
  actualCostMicroUsd: number;
  inputTokens: number;
  outputTokens: number;
}): Promise<void> {
  await withTransaction(async (client) => {
    const resRow = await client.query<{
      budget_day_utc: Date | string;
      reserved_cost_micro_usd: string | number;
      status: string;
    }>(
      `SELECT budget_day_utc, reserved_cost_micro_usd, status
       FROM public.ai_usage_reservations
       WHERE id = $1
       FOR UPDATE`,
      [params.reservationId]
    );

    const row = resRow.rows[0];
    if (!row || row.status !== "reserved") return;

    const reservedMicro = Number(row.reserved_cost_micro_usd);
    const day =
      row.budget_day_utc instanceof Date
        ? row.budget_day_utc.toISOString().slice(0, 10)
        : String(row.budget_day_utc).slice(0, 10);

    await client.query(
      `UPDATE public.ai_usage_reservations
       SET status = 'reconciled',
           actual_cost_micro_usd = $2,
           input_tokens = $3,
           output_tokens = $4,
           updated_at = NOW()
       WHERE id = $1`,
      [
        params.reservationId,
        Math.max(0, Math.round(params.actualCostMicroUsd)),
        Math.max(0, Math.round(params.inputTokens)),
        Math.max(0, Math.round(params.outputTokens)),
      ]
    );

    await client.query(
      `UPDATE public.daily_ai_usage
       SET reserved_cost_micro_usd = GREATEST(0, reserved_cost_micro_usd - $2),
           committed_cost_micro_usd = committed_cost_micro_usd + $3,
           input_tokens = input_tokens + $4,
           output_tokens = output_tokens + $5,
           updated_at = NOW()
       WHERE budget_day_utc = $1`,
      [
        day,
        reservedMicro,
        Math.max(0, Math.round(params.actualCostMicroUsd)),
        Math.max(0, Math.round(params.inputTokens)),
        Math.max(0, Math.round(params.outputTokens)),
      ]
    );
  });
}

/**
 * Retains the conservative reserved charge when provider usage is missing or
 * a request times out ambiguously so spending can never be under-counted.
 */
export async function retainAiBudgetReservation(
  reservationId: string
): Promise<void> {
  await withTransaction(async (client) => {
    const resRow = await client.query<{
      budget_day_utc: Date | string;
      reserved_cost_micro_usd: string | number;
      status: string;
    }>(
      `SELECT budget_day_utc, reserved_cost_micro_usd, status
       FROM public.ai_usage_reservations
       WHERE id = $1
       FOR UPDATE`,
      [reservationId]
    );

    const row = resRow.rows[0];
    if (!row || row.status !== "reserved") return;

    const reservedMicro = Number(row.reserved_cost_micro_usd);
    const day =
      row.budget_day_utc instanceof Date
        ? row.budget_day_utc.toISOString().slice(0, 10)
        : String(row.budget_day_utc).slice(0, 10);

    await client.query(
      `UPDATE public.ai_usage_reservations
       SET status = 'retained_unknown',
           actual_cost_micro_usd = reserved_cost_micro_usd,
           updated_at = NOW()
       WHERE id = $1`,
      [reservationId]
    );

    await client.query(
      `UPDATE public.daily_ai_usage
       SET reserved_cost_micro_usd = GREATEST(0, reserved_cost_micro_usd - $2),
           committed_cost_micro_usd = committed_cost_micro_usd + $2,
           updated_at = NOW()
       WHERE budget_day_utc = $1`,
      [day, reservedMicro]
    );
  });
}
