import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  generateMultiWorkloadReport,
  validateWorkloadList,
} from "@/lib/cost-engine";
import {
  DatabaseError,
  insertReport,
  isDatabaseConfigured,
  recordProductEvent,
} from "@/lib/db";
import {
  computeReportIdempotencyKey,
  sanitizeReportForPublic,
  sanitizeWorkloadsForPublic,
} from "@/lib/reports/public-snapshot";
import { buildPublicReportUrl } from "@/lib/security/app-url";
import { enforceRateLimit } from "@/lib/security/rate-limit-server";
import type { CostEngineWorkloadInput } from "@/types";

const MAX_BODY_BYTES = 128 * 1024;
const MAX_WORKLOADS = 15;
const REPORT_SCHEMA_VERSION = "1.0";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Report request payload exceeds maximum allowed size.",
          },
        },
        { status: 413, headers: { "Cache-Control": "no-store" } }
      );
    }

    const rateCheck = await enforceRateLimit({
      headers: request.headers,
      endpoint: "api_reports",
      maxRequests: 20,
      windowMs: 60_000,
    });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMIT_EXCEEDED",
            message: `Too many report submissions. Please wait ${rateCheck.retryAfterSeconds}s.`,
          },
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store",
            "Retry-After": String(rateCheck.retryAfterSeconds),
          },
        }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        {
          error: {
            code: "DATABASE_NOT_CONFIGURED",
            message:
              "Report persistence is not configured on this server. Local exports remain available.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST_BODY",
            message: "Request body must be valid JSON.",
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!isRecord(body) || !Array.isArray(body.workloads)) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_REQUEST_BODY",
            message: 'Request body must include a "workloads" array.',
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (body.workloads.length === 0 || body.workloads.length > MAX_WORKLOADS) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_WORKLOAD_COUNT",
            message: `Reports must contain between 1 and ${MAX_WORKLOADS} workloads.`,
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const clientIdempotencyToken =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey : null;

    // Sanitize first with explicit allowlist so unknown/tampered client fields
    // (including forged totals or private names) are completely discarded.
    const sanitizedWorkloads = sanitizeWorkloadsForPublic(
      body.workloads as CostEngineWorkloadInput[]
    );

    const listValidation = validateWorkloadList(sanitizedWorkloads);
    if (!listValidation.ok) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: listValidation.error.message,
            details: listValidation.error.details ?? [],
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Recalculate deterministically on the server (never trust client totals).
    const engineResult = generateMultiWorkloadReport(sanitizedWorkloads, {
      includeHypotheticalCommitmentDiscount: false,
    });
    if (!engineResult.ok) {
      return NextResponse.json(
        {
          error: {
            code: engineResult.error.code,
            message: engineResult.error.message,
            details: engineResult.error.details ?? [],
          },
        },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const reportId = randomUUID();
    const sanitizedReport = sanitizeReportForPublic(
      engineResult.value,
      reportId
    );
    const idempotencyKey = computeReportIdempotencyKey(
      sanitizedWorkloads,
      clientIdempotencyToken
    );

    const { record, created } = await insertReport({
      id: reportId,
      schemaVersion: REPORT_SCHEMA_VERSION,
      pricingSnapshotDate: sanitizedReport.reportPricingDate,
      idempotencyKey,
      workloadsSnapshot: sanitizedWorkloads,
      reportSnapshot: sanitizedReport,
    });

    if (created) {
      // Non-blocking best-effort funnel telemetry (fails silently inside helper)
      void recordProductEvent("report_generated", record.id);
    }

    const publicUrl = buildPublicReportUrl(record.id);

    return NextResponse.json(
      {
        reportId: record.id,
        publicUrl,
        created,
        pricingSnapshotDate: record.pricingSnapshotDate,
        report: record.reportSnapshot,
        workloads: record.workloadsSnapshot,
      },
      { status: created ? 201 : 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    if (err instanceof DatabaseError) {
      return NextResponse.json(
        {
          error: {
            code: err.code,
            message:
              err.code === "DATABASE_NOT_CONFIGURED"
                ? "Report persistence is not configured on this server."
                : "Temporarily unable to save report. Please retry shortly.",
          },
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to persist report. Local exports remain available.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
