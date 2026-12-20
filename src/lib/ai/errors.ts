export type AiIntakeErrorCode =
  | "INVALID_REQUEST_BODY"
  | "EMPTY_DESCRIPTION"
  | "INPUT_TOO_LONG"
  | "AI_DISABLED"
  | "MISSING_API_KEY"
  | "RATE_LIMIT_EXCEEDED"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_AUTH_FAILED"
  | "PROVIDER_QUOTA_EXCEEDED"
  | "PROVIDER_UNAVAILABLE"
  | "INVALID_STRUCTURED_RESPONSE"
  | "INSUFFICIENT_INPUT"
  | "BUDGET_EXCEEDED"
  | "BUDGET_UNAVAILABLE";

export class AiIntakeError extends Error {
  readonly code: AiIntakeErrorCode;
  readonly httpStatus: number;

  constructor(code: AiIntakeErrorCode, message: string, httpStatus?: number) {
    super(message);
    this.name = "AiIntakeError";
    this.code = code;
    this.httpStatus = httpStatus ?? mapAiErrorToHttpStatus(code);
  }
}

export function mapAiErrorToHttpStatus(code: AiIntakeErrorCode): number {
  switch (code) {
    case "INVALID_REQUEST_BODY":
    case "EMPTY_DESCRIPTION":
    case "INSUFFICIENT_INPUT":
      return 400;
    case "INPUT_TOO_LONG":
      return 413;
    case "RATE_LIMIT_EXCEEDED":
    case "BUDGET_EXCEEDED":
      return 429;
    case "PROVIDER_TIMEOUT":
      return 504;
    case "AI_DISABLED":
    case "MISSING_API_KEY":
    case "BUDGET_UNAVAILABLE":
    case "PROVIDER_AUTH_FAILED":
    case "PROVIDER_QUOTA_EXCEEDED":
    case "PROVIDER_UNAVAILABLE":
      return 503;
    case "INVALID_STRUCTURED_RESPONSE":
      return 502;
  }
}

export function toSafeApiErrorPayload(err: unknown): {
  status: number;
  body: { error: { code: AiIntakeErrorCode; message: string } };
} {
  if (err instanceof AiIntakeError) {
    return {
      status: err.httpStatus,
      body: {
        error: {
          code: err.code,
          message: err.message,
        },
      },
    };
  }

  return {
    status: 503,
    body: {
      error: {
        code: "PROVIDER_UNAVAILABLE",
        message:
          "AI workload extraction is temporarily unavailable. You can configure workloads manually below.",
      },
    },
  };
}
