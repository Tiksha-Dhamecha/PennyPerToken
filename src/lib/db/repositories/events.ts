import { randomUUID } from "node:crypto";
import { dbQuery } from "../client";

export type ProductEventType =
  | "report_generated"
  | "public_report_opened"
  | "email_requested"
  | "consultation_requested"
  | "price_alert_registered";

/**
 * Records a lightweight, non-sensitive product funnel event. Fails silently
 * so analytics never breaks core financial or reporting workflows.
 */
export async function recordProductEvent(
  eventType: ProductEventType,
  reportId: string | null
): Promise<void> {
  try {
    await dbQuery(
      `INSERT INTO public.product_events (id, event_type, report_id)
       VALUES ($1, $2, $3)`,
      [randomUUID(), eventType, reportId]
    );
  } catch {
    // Non-critical telemetry; never interrupt user requests.
  }
}
