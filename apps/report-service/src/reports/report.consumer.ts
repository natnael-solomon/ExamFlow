import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma';
import { EventConsumer } from '@exam/service-kit';
import {
  EVENT_TYPES,
  QUEUES,
  type AttemptGradedEvent,
  type DomainEvent,
  type ExamScheduledEvent,
} from '@exam/contracts';
import { PrismaService } from '../prisma.service';

/** Projects `exam.scheduled` and `attempt.graded` into the report read models. */
@Injectable()
export class ReportConsumer extends EventConsumer {
  protected readonly queueName = QUEUES.report;
  protected readonly routingKeys = [EVENT_TYPES.ExamScheduled, EVENT_TYPES.AttemptGraded] as const;

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  protected async handleEvent(event: DomainEvent): Promise<void> {
    try {
      if (event.type === EVENT_TYPES.ExamScheduled) {
        await this.applyExamScheduled(event as ExamScheduledEvent);
        return;
      }
      if (event.type === EVENT_TYPES.AttemptGraded) {
        await this.applyAttemptGraded(event as AttemptGradedEvent);
      }
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        // Concurrent duplicate delivery already projected this event.
        return;
      }
      throw error;
    }
  }

  private async applyExamScheduled(event: ExamScheduledEvent): Promise<void> {
    const data = event.data;
    await this.prisma.$transaction(async (tx) => {
      if (await tx.processedEvent.findUnique({ where: { eventId: event.eventId } })) {
        return;
      }
      const fields = {
        title: data.title,
        durationMinutes: data.durationMinutes,
        passPercentage: data.passPercentage,
        windowStart: data.windowStart ? new Date(data.windowStart) : null,
        windowEnd: new Date(data.windowEnd),
        questionCount: data.questionCount,
        publishedAt: new Date(event.occurredAt),
      };
      await tx.examProjection.upsert({
        where: { examId: data.examId },
        create: { examId: data.examId, ...fields },
        update: fields,
      });
      await tx.processedEvent.create({ data: { eventId: event.eventId } });
    });
  }

  private async applyAttemptGraded(event: AttemptGradedEvent): Promise<void> {
    const data = event.data;
    await this.prisma.$transaction(async (tx) => {
      if (await tx.processedEvent.findUnique({ where: { eventId: event.eventId } })) {
        return;
      }
      const fields = {
        examId: data.examId,
        studentId: data.studentId,
        studentName: data.studentName,
        score: data.score,
        maxScore: data.maxScore,
        percentage: data.percentage,
        passed: data.passed,
        submittedAt: new Date(data.submittedAt),
        gradedAt: new Date(data.gradedAt),
        perQuestion: data.perQuestion as unknown as Prisma.InputJsonValue,
      };
      await tx.resultProjection.upsert({
        where: { attemptId: data.attemptId },
        create: { attemptId: data.attemptId, ...fields },
        update: fields,
      });
      await tx.processedEvent.create({ data: { eventId: event.eventId } });
    });
  }
}
