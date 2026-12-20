export interface TransactionalEmailMessage {
  to: string;
  subject: string;
  textBody: string;
  htmlBody: string;
  customId?: string;
}

export interface EmailSendResult {
  provider: string;
  messageId: string | null;
  accepted: true;
}

export interface EmailProvider {
  readonly providerName: string;
  send(message: TransactionalEmailMessage): Promise<EmailSendResult>;
}
