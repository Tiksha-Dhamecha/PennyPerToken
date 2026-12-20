import { NextResponse } from "next/server";
import {
  AiIntakeError,
  extractWorkloadsFromDescription,
  getAiIntakeConfig,
  toSafeApiErrorPayload,
} from "@/lib/ai";
import {
  computeActualCostMicroUsd,
  estimateConservativeMaxCostMicroUsd,
  getEffectiveDailyBudgetMicroUsd,
  getVerifiedInternalModelPricing,
} from "@/lib/ai/budget";
import { GroqExtractionProvider } from "@/lib/ai/groq-provider";
import {
  buildExtractionSystemPrompt,
  buildExtractionUserPrompt,
} from "@/lib/ai/prompts";
import { GROQ_EXTRACTION_JSON_SCHEMA } from "@/lib/ai/schema";
import {
  getUtcBudgetDay,
  isDatabaseConfigured,
  reconcileAiBudgetReservation,
  reserveDailyAiBudget,
  retainAiBudgetReservation,
} from "@/lib/db";
import { enforceRateLimit } from "@/lib/security/rate-limit-server";

const MAX_BODY_BYTES = 64 * 1024;
const SCHEMA_BYTE_LENGTH = Buffer.byteLength(
  JSON.stringify(GROQ_EXTRACTION_JSON_SCHEMA),
  "utf8"
);

export async function POST(request: Request) {
  let reservationId: string | null = null;
  let retryAfterSeconds: number | null = null;

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      throw new AiIntakeError(
        "INPUT_TOO_LONG",
        "Request payload exceeds the maximum allowed size."
      );
    }

    const config = getAiIntakeConfig();
    if (!config.enabled) {
      throw new AiIntakeError(
        "AI_DISABLED",
        "AI workload extraction is currently disabled. Please configure workloads manually."
      );
    }

    const rateCheck = await enforceRateLimit({
      headers: request.headers,
      endpoint: "api_intake",
      maxRequests: config.rateLimitMax,
      windowMs: config.rateLimitWindowMs,
      failClosedOnDbError: false,
    });

    if (!rateCheck.allowed) {
      retryAfterSeconds = rateCheck.retryAfterSeconds;
      throw new AiIntakeError(
        "RATE_LIMIT_EXCEEDED",
        `Too many extraction requests. Please wait ${rateCheck.retryAfterSeconds}s or use the manual calculator.`
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AiIntakeError(
        "INVALID_REQUEST_BODY",
        "Request body must be valid JSON."
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      typeof (body as Record<string, unknown>).description !== "string"
    ) {
      throw new AiIntakeError(
        "INVALID_REQUEST_BODY",
        'Request body must be a JSON object containing a string "description" field.'
      );
    }

    const description = (body as { description: string }).description.trim();
    if (!description) {
      throw new AiIntakeError(
        "EMPTY_DESCRIPTION",
        "Please enter a description of your LLM workloads before extracting."
      );
    }
    if (description.length > config.maxInputChars) {
      throw new AiIntakeError(
        "INPUT_TOO_LONG",
        `Workload description exceeds the ${config.maxInputChars.toLocaleString("en-US")}-character limit.`
      );
    }

    // Fail closed if API key or verified model billing pricing or budget DB is missing.
    if (!config.groqApiKey) {
      throw new AiIntakeError(
        "MISSING_API_KEY",
        "AI extraction is not configured on this server. You can enter workloads manually."
      );
    }

    const internalPricing = getVerifiedInternalModelPricing(config.groqModel);
    if (!internalPricing) {
      throw new AiIntakeError(
        "BUDGET_UNAVAILABLE",
        "AI extraction model lacks verified billing limits. Please use the manual calculator."
      );
    }

    // Enforce persistent global $5/UTC-day budget whenever DATABASE_URL is configured;
    // in production, fail closed if the budget database is unavailable.
    const enforcePersistentBudget =
      isDatabaseConfigured() || process.env.NODE_ENV === "production";

    if (enforcePersistentBudget) {
      if (!isDatabaseConfigured()) {
        throw new AiIntakeError(
          "BUDGET_UNAVAILABLE",
          "AI spending budget database is not configured. Please use the manual calculator."
        );
      }

      const systemPrompt = buildExtractionSystemPrompt(config.maxWorkloads);
      const userPrompt = buildExtractionUserPrompt(description);
      const maxCostMicroUsd = estimateConservativeMaxCostMicroUsd({
        pricing: internalPricing,
        systemPrompt,
        userPrompt,
        schemaByteLength: SCHEMA_BYTE_LENGTH,
        maxOutputTokens: 4096,
      });

      const budgetDayUtc = getUtcBudgetDay();
      let reservation;
      try {
        reservation = await reserveDailyAiBudget({
          budgetDayUtc,
          modelId: config.groqModel,
          maxCostMicroUsd,
          dailyLimitMicroUsd: getEffectiveDailyBudgetMicroUsd(),
        });
      } catch {
        throw new AiIntakeError(
          "BUDGET_UNAVAILABLE",
          "Unable to verify daily AI spending budget right now. Please use the manual calculator."
        );
      }

      if (!reservation.allowed || !reservation.reservationId) {
        throw new AiIntakeError(
          "BUDGET_EXCEEDED",
          "Daily AI extraction budget has been reached. Please use the manual calculator or try again after UTC midnight."
        );
      }
      reservationId = reservation.reservationId;
    }

    const provider = new GroqExtractionProvider(config);
    const result = await extractWorkloadsFromDescription(description, {
      config,
      provider,
    });

    if (reservationId) {
      try {
        if (provider.lastUsage) {
          const actualCostMicroUsd = computeActualCostMicroUsd({
            pricing: internalPricing,
            inputTokens: provider.lastUsage.inputTokens,
            outputTokens: provider.lastUsage.outputTokens,
          });
          await reconcileAiBudgetReservation({
            reservationId,
            actualCostMicroUsd,
            inputTokens: provider.lastUsage.inputTokens,
            outputTokens: provider.lastUsage.outputTokens,
          });
        } else {
          await retainAiBudgetReservation(reservationId);
        }
      } catch {
        // Conservative charge remains reserved in daily_ai_usage.
      }
      reservationId = null;
    }

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (reservationId) {
      try {
        await retainAiBudgetReservation(reservationId);
      } catch {
        // Leave conservative reservation locked in daily_ai_usage.
      }
    }

    const { status, body } = toSafeApiErrorPayload(err);
    const headers: Record<string, string> = {
      "Cache-Control": "no-store",
    };
    if (retryAfterSeconds !== null) {
      headers["Retry-After"] = String(retryAfterSeconds);
    }
    return NextResponse.json(body, { status, headers });
  }
}
