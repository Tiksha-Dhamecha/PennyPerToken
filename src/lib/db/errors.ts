export type DatabaseErrorCode =
  | "DATABASE_NOT_CONFIGURED"
  | "TLS_CERTIFICATE_ERROR"
  | "CONNECTION_ERROR"
  | "QUERY_TIMEOUT"
  | "UNIQUE_VIOLATION"
  | "FOREIGN_KEY_VIOLATION"
  | "QUERY_ERROR";

const TLS_ERROR_CODES = new Set([
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "CERT_HAS_EXPIRED",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

export class DatabaseError extends Error {
  readonly code: DatabaseErrorCode;
  readonly rawCode?: string;
  readonly causeError?: unknown;

  constructor(
    code: DatabaseErrorCode,
    message: string,
    causeError?: unknown,
    rawCode?: string
  ) {
    super(message);
    this.name = "DatabaseError";
    this.code = code;
    this.rawCode = rawCode;
    this.causeError = causeError;
  }
}

export function extractSafePgCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_]{2,40}$/i.test(code)) {
      return code;
    }
  }
  return "";
}

/**
 * Logs only safe, non-sensitive error metadata (never credentials, URLs,
 * SQL parameters, or personal data).
 */
export function logSafeDatabaseError(
  context: string,
  mapped: DatabaseError
): void {
  console.error("[db]", {
    context,
    code: mapped.code,
    ...(mapped.rawCode ? { rawCode: mapped.rawCode } : {}),
  });
}

export function mapPgError(error: unknown): DatabaseError {
  if (error instanceof DatabaseError) {
    return error;
  }
  const pgCode = extractSafePgCode(error);
  const message =
    error instanceof Error ? error.message : "Unknown database error";

  if (TLS_ERROR_CODES.has(pgCode)) {
    return new DatabaseError(
      "TLS_CERTIFICATE_ERROR",
      "Database TLS certificate verification failed. Configure DATABASE_CA_CERT with your provider's trusted CA certificate.",
      error,
      pgCode
    );
  }
  if (pgCode === "23505") {
    return new DatabaseError(
      "UNIQUE_VIOLATION",
      "A record with these unique fields already exists.",
      error,
      pgCode
    );
  }
  if (pgCode === "23503") {
    return new DatabaseError(
      "FOREIGN_KEY_VIOLATION",
      "Referenced database record does not exist.",
      error,
      pgCode
    );
  }
  if (pgCode === "57014" || /timeout/i.test(message)) {
    return new DatabaseError(
      "QUERY_TIMEOUT",
      "Database query timed out.",
      error,
      pgCode || undefined
    );
  }
  if (
    pgCode === "ECONNREFUSED" ||
    pgCode === "ENOTFOUND" ||
    pgCode === "08006" ||
    pgCode === "08001"
  ) {
    return new DatabaseError(
      "CONNECTION_ERROR",
      "Unable to establish a database connection.",
      error,
      pgCode
    );
  }
  return new DatabaseError(
    "QUERY_ERROR",
    "Database operation failed.",
    error,
    pgCode || undefined
  );
}
