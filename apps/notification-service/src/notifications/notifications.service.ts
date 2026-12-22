import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { NotificationLog } from '../../generated/prisma';
import {
  type AttemptGradedPayload,
  type AuthenticatedUser,
  type ExamScheduledPayload,
  type NotificationDto,
} from '@exam/contracts';
import { AuthClient } from '../auth.client';
import { PrismaService } from '../prisma.service';
import { MailerService } from './mailer.service';
import { attemptGradedMessage, examScheduledMessage, type MessageTemplate } from './templates';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthClient,
    private readonly mailer: MailerService,
  ) {}

  /** Sends one in-app + e-mail notification per student account. */
  async onExamScheduled(eventId: string, payload: ExamScheduledPayload): Promise<void> {
    if (await this.alreadyProcessed(eventId)) {
      return;
    }
    const students = await this.auth.listStudents();
    for (const student of students) {
      const template = examScheduledMessage(payload, student.name);
      await this.deliver(eventId, 'exam.scheduled', student.id, student.email, template);
    }
    await this.markProcessed(eventId);
  }

  /** Sends the result notification to the student who owns the attempt. */
  async onAttemptGraded(eventId: string, payload: AttemptGradedPayload): Promise<void> {
    if (await this.alreadyProcessed(eventId)) {
      return;
    }
    const student = await this.auth.getUser(payload.studentId);
    if (student) {
      const template = attemptGradedMessage(payload);
      await this.deliver(eventId, 'attempt.graded', student.id, student.email, template);
    } else {
      this.logger.warn(`No account found for student ${payload.studentId}; result e-mail skipped`);
    }
    await this.markProcessed(eventId);
  }

  async list(user: AuthenticatedUser, unreadOnly: boolean): Promise<NotificationDto[]> {
    const rows = await this.prisma.notificationLog.findMany({
      where: { userId: user.id, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => this.toDto(row));
  }

  async markRead(user: AuthenticatedUser, id: string): Promise<NotificationDto> {
    const existing = await this.prisma.notificationLog.findFirst({ where: { id, userId: user.id } });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    const updated = existing.readAt
      ? existing
      : await this.prisma.notificationLog.update({ where: { id }, data: { readAt: new Date() } });
    return this.toDto(updated);
  }

  /**
   * Creates the notification row first (unique per event+recipient) and then attempts e-mail.
   * An SMTP failure is recorded on the row as FAILED; it never throws, so a broken mail sink
   * cannot stall the consumer or block grading/submission.
   */
  private async deliver(
    eventId: string,
    eventType: string,
    userId: string,
    recipientEmail: string,
    template: MessageTemplate,
  ): Promise<void> {
    let row: NotificationLog;
    try {
      row = await this.prisma.notificationLog.create({
        data: {
          eventId,
          userId,
          recipientEmail,
          eventType,
          subject: template.subject,
          body: template.body,
          status: 'FAILED',
          error: 'Delivery not attempted yet',
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        // Already notified for this event (e.g. retry after a partial failure); do not send twice.
        return;
      }
      throw error;
    }

    try {
      await this.mailer.send(recipientEmail, template.subject, template.body);
      await this.prisma.notificationLog.update({
        where: { id: row.id },
        data: { status: 'SENT', error: null },
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(`E-mail to ${recipientEmail} failed for ${eventId}: ${detail}`);
      await this.prisma.notificationLog.update({
        where: { id: row.id },
        data: { status: 'FAILED', error: detail.slice(0, 500) },
      });
    }
  }

  private async alreadyProcessed(eventId: string): Promise<boolean> {
    return Boolean(await this.prisma.processedEvent.findUnique({ where: { eventId } }));
  }

  private async markProcessed(eventId: string): Promise<void> {
    await this.prisma.processedEvent.upsert({
      where: { eventId },
      create: { eventId },
      update: {},
    });
  }

  private toDto(row: NotificationLog): NotificationDto {
    return {
      id: row.id,
      userId: row.userId,
      eventType: row.eventType,
      subject: row.subject,
      body: row.body,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
