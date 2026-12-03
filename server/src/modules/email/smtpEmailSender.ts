import nodemailer, { type Transporter } from "nodemailer";
import type { Config } from "../../config.js";
import type { EmailMessage, EmailSender } from "./emailSender.js";

type SmtpConfig = Pick<
  Config,
  "SALES_INBOX" | "SMTP_HOST" | "SMTP_PORT" | "SMTP_SECURE" | "SMTP_USER" | "SMTP_PASSWORD"
>;

export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;

  constructor(private readonly config: SmtpConfig) {
    this.transporter = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      ...(config.SMTP_USER !== "" && config.SMTP_PASSWORD !== ""
        ? {
            auth: {
              user: config.SMTP_USER,
              pass: config.SMTP_PASSWORD,
            },
          }
        : {}),
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.config.SALES_INBOX,
      ...message,
    });
  }
}
