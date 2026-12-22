import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

/** Sends notification e-mails through the configured SMTP sink (Mailpit in compose). */
@Injectable()
export class MailerService implements OnModuleInit {
  private readonly logger = new Logger(MailerService.name);
  private transporter?: Transporter;
  private from = 'no-reply@exam.local';

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const host = this.config.get<string>('SMTP_HOST', 'localhost');
    const port = Number(this.config.get<string>('SMTP_PORT', '1025'));
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    this.from = this.config.get<string>('MAIL_FROM', 'no-reply@exam.local');
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      ...(user ? { auth: { user, pass: pass ?? '' } } : {}),
      // Mailpit speaks plain SMTP without TLS; never fail on a self-signed local certificate.
      tls: { rejectUnauthorized: false },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
    });
    this.logger.log(`SMTP sink configured at ${host}:${port}`);
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    if (!this.transporter) {
      throw new Error('Mailer is not initialised');
    }
    await this.transporter.sendMail({ from: this.from, to, subject, text });
  }
}
