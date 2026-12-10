import { Injectable } from "@nestjs/common";
import nodemailer, { type Transporter } from "nodemailer";
import { ConfigService } from "../config/config.service.js";

@Injectable()
export class MailService {
  private readonly transporter?: Transporter;

  constructor(private readonly config: ConfigService) {
    if (config.values.emailMode === "smtp") {
      this.transporter = nodemailer.createTransport({
        host: config.values.smtpHost,
        port: config.values.smtpPort,
        secure: config.values.smtpSecure,
        auth: config.values.smtpUser
          ? { user: config.values.smtpUser, pass: config.values.smtpPassword }
          : undefined,
      });
    }
  }

  async sendVerification(email: string, token: string): Promise<void> {
    const url = `${this.config.values.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await this.deliver(email, "Verify your Honora email", `Verify your email by opening: ${url}`, url);
  }

  async sendPasswordReset(email: string, token: string): Promise<void> {
    const url = `${this.config.values.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.deliver(email, "Reset your Honora password", `Reset your password by opening: ${url}. This link expires shortly.`, url);
  }

  private async deliver(to: string, subject: string, text: string, developmentUrl: string): Promise<void> {
    if (this.config.values.emailMode === "console") {
      if (this.config.values.production) throw new Error("Console email delivery is forbidden in production.");
      console.warn(`[development email] to=${to} subject=${subject} action=${developmentUrl}`);
      return;
    }
    if (!this.transporter) throw new Error("SMTP transport is not configured.");
    await this.transporter.sendMail({ from: this.config.values.emailFrom, to, subject, text });
  }
}
