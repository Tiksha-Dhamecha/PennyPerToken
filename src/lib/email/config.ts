export interface EmailConfig {
  provider: "mailjet" | "disabled";
  mailjetApiKey: string | null;
  mailjetApiSecret: string | null;
  fromAddress: string | null;
  fromName: string;
  timeoutMs: number;
}

export function getEmailConfig(): EmailConfig {
  const rawProvider = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  const provider: "mailjet" | "disabled" =
    rawProvider === "disabled" || rawProvider === "none" ? "disabled" : "mailjet";

  const timeoutRaw = Number.parseInt(process.env.EMAIL_TIMEOUT_MS ?? "10000", 10);
  const timeoutMs =
    Number.isFinite(timeoutRaw) && timeoutRaw >= 1000 && timeoutRaw <= 30000
      ? timeoutRaw
      : 10_000;

  return {
    provider,
    mailjetApiKey: process.env.MAILJET_API_KEY?.trim() || null,
    mailjetApiSecret: process.env.MAILJET_API_SECRET?.trim() || null,
    fromAddress: process.env.EMAIL_FROM_ADDRESS?.trim() || null,
    fromName: process.env.EMAIL_FROM_NAME?.trim() || "PennyPerToken",
    timeoutMs,
  };
}

export function isEmailConfigured(): boolean {
  const cfg = getEmailConfig();
  return (
    cfg.provider === "mailjet" &&
    Boolean(cfg.mailjetApiKey && cfg.mailjetApiSecret && cfg.fromAddress)
  );
}
