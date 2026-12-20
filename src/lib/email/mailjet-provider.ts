import type { EmailConfig } from "./config";
import { EmailError } from "./errors";
import type {
  EmailProvider,
  EmailSendResult,
  TransactionalEmailMessage,
} from "./provider";

interface MailjetSendResponse {
  Messages?: {
    Status?: string;
    To?: { MessageID?: number | string }[];
  }[];
}

/**
 * Mailjet Send API v3.1 client using native HTTPS fetch (Render Free plan compatible).
 * Docs: https://dev.mailjet.com/email/guides/send-api-v31/
 */
export class MailjetEmailProvider implements EmailProvider {
  readonly providerName = "mailjet";
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly fromAddress: string;
  private readonly fromName: string;
  private readonly timeoutMs: number;

  constructor(config: EmailConfig) {
    if (config.provider === "disabled") {
      throw new EmailError(
        "EMAIL_DISABLED",
        "Transactional email delivery is disabled on this server."
      );
    }
    if (!config.mailjetApiKey || !config.mailjetApiSecret || !config.fromAddress) {
      throw new EmailError(
        "EMAIL_NOT_CONFIGURED",
        "Email delivery credentials are not configured on this server."
      );
    }
    this.apiKey = config.mailjetApiKey;
    this.apiSecret = config.mailjetApiSecret;
    this.fromAddress = config.fromAddress;
    this.fromName = config.fromName;
    this.timeoutMs = config.timeoutMs;
  }

  async send(message: TransactionalEmailMessage): Promise<EmailSendResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const authHeader = Buffer.from(
      `${this.apiKey}:${this.apiSecret}`,
      "utf8"
    ).toString("base64");

    try {
      const response = await fetch("https://api.mailjet.com/v3.1/send", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          Messages: [
            {
              From: {
                Email: this.fromAddress,
                Name: this.fromName,
              },
              To: [{ Email: message.to }],
              Subject: message.subject,
              TextPart: message.textBody,
              HTMLPart: message.htmlBody,
              ...(message.customId ? { CustomID: message.customId } : {}),
            },
          ],
        }),
      });

      if (!response.ok) {
        const mappedCode =
          response.status === 401 || response.status === 403
            ? "EMAIL_AUTH_FAILED"
            : response.status === 429
              ? "EMAIL_QUOTA_EXCEEDED"
              : response.status >= 400 && response.status < 500
                ? "EMAIL_REJECTED"
                : "EMAIL_PROVIDER_UNAVAILABLE";

        // Log only safe metadata (never Authorization headers, keys, emails, or bodies)
        console.error("[email]", {
          provider: this.providerName,
          status: response.status,
          code: mappedCode,
        });

        if (mappedCode === "EMAIL_AUTH_FAILED") {
          throw new EmailError(
            "EMAIL_AUTH_FAILED",
            "Email provider authentication failed."
          );
        }
        if (mappedCode === "EMAIL_QUOTA_EXCEEDED") {
          throw new EmailError(
            "EMAIL_QUOTA_EXCEEDED",
            "Email provider rate limit or quota reached."
          );
        }
        if (mappedCode === "EMAIL_REJECTED") {
          throw new EmailError(
            "EMAIL_REJECTED",
            "Email provider rejected the delivery request."
          );
        }
        throw new EmailError(
          "EMAIL_PROVIDER_UNAVAILABLE",
          "Email provider returned an unexpected server error.",
          true
        );
      }

      const data = (await response.json()) as MailjetSendResponse;
      const firstMsg = data.Messages?.[0];
      if (!firstMsg || firstMsg.Status !== "success") {
        throw new EmailError(
          "EMAIL_REJECTED",
          "Email provider did not accept the message."
        );
      }

      const messageIdRaw = firstMsg.To?.[0]?.MessageID;
      return {
        provider: this.providerName,
        messageId: messageIdRaw !== undefined ? String(messageIdRaw) : null,
        accepted: true,
      };
    } catch (error) {
      if (error instanceof EmailError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new EmailError(
          "EMAIL_TIMEOUT",
          "Email delivery request timed out before confirmation.",
          true
        );
      }
      throw new EmailError(
        "EMAIL_PROVIDER_UNAVAILABLE",
        "Unable to reach transactional email provider.",
        true
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
