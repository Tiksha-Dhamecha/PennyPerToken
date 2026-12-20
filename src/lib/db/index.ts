export { getDatabaseConfig, isDatabaseConfigured } from "./config";
export type { DatabaseConfig } from "./config";
export { DatabaseError, mapPgError } from "./errors";
export type { DatabaseErrorCode } from "./errors";
export { closeDbPool, dbQuery, getDbPool, withTransaction } from "./client";
export {
  findPublicReportById,
  findReportByIdempotencyKey,
  insertReport,
} from "./repositories/reports";
export type { StoredReportRecord } from "./repositories/reports";
export { insertOrFindLead } from "./repositories/leads";
export type { LeadType, StoredLeadRecord } from "./repositories/leads";
export {
  claimEmailDelivery,
  updateEmailDeliveryStatus,
} from "./repositories/email-deliveries";
export type {
  EmailDeliveryRecord,
  EmailDeliveryStatus,
} from "./repositories/email-deliveries";
export { checkPersistentRateLimit } from "./repositories/rate-limits";
export type { PersistentRateLimitResult } from "./repositories/rate-limits";
export {
  getUtcBudgetDay,
  reconcileAiBudgetReservation,
  reserveDailyAiBudget,
  retainAiBudgetReservation,
} from "./repositories/ai-usage";
export type { BudgetReservationResult } from "./repositories/ai-usage";
export { recordProductEvent } from "./repositories/events";
export type { ProductEventType } from "./repositories/events";
