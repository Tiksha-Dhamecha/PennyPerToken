export type EmailErrorCode =
  | "EMAIL_NOT_CONFIGURED"
  | "EMAIL_DISABLED"
  | "EMAIL_AUTH_FAILED"
  | "EMAIL_QUOTA_EXCEEDED"
  | "EMAIL_TIMEOUT"
  | "EMAIL_REJECTED"
  | "EMAIL_PROVIDER_UNAVAILABLE";

export class EmailError extends Error {
  readonly code: EmailErrorCode;
  /** True when the failure is ambiguous (e.g. timeout) and must not be retried blindly. */
  readonly ambiguous: boolean;

  constructor(code: EmailErrorCode, message: string, ambiguous = false) {
    super(message);
    this.name = "EmailError";
    this.code = code;
    this.ambiguous = ambiguous;
  }
}
