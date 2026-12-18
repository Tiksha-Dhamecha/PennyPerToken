import { NextResponse } from "next/server";
import {
  AiIntakeError,
  extractWorkloadsFromDescription,
  getAiIntakeConfig,
  toSafeApiErrorPayload,
} from "@/lib/ai";
import { checkRateLimit, getClientIdentity } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    const config = getAiIntakeConfig();
    const clientIp = getClientIdentity(request.headers);
    const rateCheck = checkRateLimit(
      clientIp,
      config.rateLimitMax,
      config.rateLimitWindowMs
    );

    if (!rateCheck.allowed) {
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

    const result = await extractWorkloadsFromDescription(
      (body as { description: string }).description,
      { config }
    );

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const { status, body } = toSafeApiErrorPayload(err);
    return NextResponse.json(body, {
      status,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  }
}
