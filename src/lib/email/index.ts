import { getEmailConfig } from "./config";
import { MailjetEmailProvider } from "./mailjet-provider";
import type { EmailProvider } from "./provider";

export { getEmailConfig, isEmailConfigured } from "./config";
export type { EmailConfig } from "./config";
export { EmailError } from "./errors";
export type { EmailErrorCode } from "./errors";
export { MailjetEmailProvider } from "./mailjet-provider";
export type {
  EmailProvider,
  EmailSendResult,
  TransactionalEmailMessage,
} from "./provider";
export { buildReportEmailTemplate } from "./templates";
export type { ReportEmailTemplateInput } from "./templates";

export function createEmailProvider(): EmailProvider {
  const config = getEmailConfig();
  return new MailjetEmailProvider(config);
}
