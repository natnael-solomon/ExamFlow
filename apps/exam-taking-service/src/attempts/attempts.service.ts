import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Prisma,
  type Attempt as AttemptRow,
  type AttemptAnswer as AttemptAnswerRow,
} from '../../generated/prisma';
import { randomUUID } from 'node:crypto';
import { EventPublisher } from '@exam/service-kit';
import {
  EVENT_TYPES,
  type AnswerSnapshot,
  type AnswerValue,
  type AttemptDetailDto,
  type AttemptStatus,
  type AttemptSubmittedPayload,
  type AttemptSummaryDto,
  type AuthenticatedUser,
  type ExamPaper,
} from '@exam/contracts';
import { PrismaService } from '../prisma.service';
import { SchedulerClient } from '../scheduler.client';
import {
  computeDeadline,
  isPastGrace,
  normalizeAnswer,
  stripSnapshotToPaper,
} from './attempt.helpers';
import type { SaveAnswerDto, StartAttemptDto, SubmitAttemptDto } from './attempt.dto';

type AttemptWithAnswers = AttemptRow & { answers: AttemptAnswerRow[] };

function toJsonInput(value: AnswerValue): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  return value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue);
}

@Injectable()
export class AttemptsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AttemptsService.name);
  private readonly sweepIntervalMs: number;
  private readonly sweeperEnabled: boolean;
  private timer?: NodeJS.Timeout;
  private sweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: SchedulerClient,
    private readonly publisher: EventPublisher,
    config: ConfigService,
  ) {
    this.sweepIntervalMs = Number(config.get<string>('SWEEP_INTERVAL_MS', '5000'));
    this.sweeperEnabled = config.get<string>('DISABLE_SWEEPER', 'false') !== 'true';
  }

  onModuleInit(): void {
    if (!this.sweeperEnabled) {
      return;
    }
    this.timer = setInterval(() => {
      void this.sweep();
    }, this.sweepIntervalMs);
    this.timer.unref?.();
    void this.sweep();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  async start(user: AuthenticatedUser, dto: StartAttemptDto): Promise<AttemptDetailDto> {
    const existing = await this.prisma.attempt.findUnique({
      where: { examId_studentId: { examId: dto.examId, studentId: user.id } },
      include: { answers: true },
    });
    if (existing) {
      return this.resumeOrReject(existing);
    }

    const snapshot = await this.scheduler.getCurrentSnapshot(dto.examId);
    if (snapshot.status !== 'PUBLISHED') {
      throw new ConflictException('This exam is closed and no longer accepts attempts');
    }
    const now = new Date();
    if (snapshot.windowStart && now.getTime() < new Date(snapshot.windowStart).getTime()) {
      throw new ConflictException('The exam window has not opened yet');
    }
    if (now.getTime() >= new Date(snapshot.windowEnd).getTime()) {
      throw new ConflictException('The exam window has closed');
    }

    const paper = stripSnapshotToPaper(snapshot);
    const deadlineAt = computeDeadline(now, snapshot.durationMinutes, new Date(snapshot.windowEnd));
    try {
      const created = await this.prisma.attempt.create({
        data: {
          examId: snapshot.examId,
          examVersion: snapshot.examVersion,
          studentId: user.id,
          studentName: user.name,
          paper: paper as unknown as Prisma.InputJsonValue,
          startedAt: now,
          deadlineAt,
          status: 'IN_PROGRESS',
        },
        include: { answers: true },
      });
      return this.toDetail(created);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        const raced = await this.prisma.attempt.findUnique({
          where: { examId_studentId: { examId: dto.examId, studentId: user.id } },
          include: { answers: true },
        });
        if (raced) {
          return this.resumeOrReject(raced);
        }
      }
      throw error;
    }
  }

  async listMine(user: AuthenticatedUser): Promise<AttemptSummaryDto[]> {
    const attempts = await this.prisma.attempt.findMany({
      where: { studentId: user.id },
      orderBy: { createdAt: 'desc' },
    });
    return attempts.map((attempt) => this.toSummary(attempt));
  }

  async get(user: AuthenticatedUser, id: string): Promise<AttemptDetailDto> {
    let attempt = await this.findAttempt(id);
    if (user.role === 'student' && attempt.studentId !== user.id) {
      throw new ForbiddenException('You can only view your own attempts');
    }
    if (attempt.status === 'IN_PROGRESS' && isPastGrace(attempt.deadlineAt)) {
      await this.submitAttempt(attempt.id, true);
      attempt = await this.findAttempt(id);
    }
    return this.toDetail(attempt);
  }

  async saveAnswer(
    user: AuthenticatedUser,
    id: string,
    questionId: string,
    dto: SaveAnswerDto,
  ): Promise<{ questionId: string; savedSeq: number; savedAt: string }> {
    const attempt = await this.prisma.attempt.findUnique({ where: { id } });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    this.assertOwner(user, attempt);
    if (attempt.status !== 'IN_PROGRESS') {
      throw new ConflictException('Attempt is not in progress');
    }
    if (isPastGrace(attempt.deadlineAt)) {
      await this.submitAttempt(attempt.id, true);
      throw new ConflictException('The deadline has passed; the attempt was submitted automatically');
    }

    const paper = attempt.paper as unknown as ExamPaper;
    const question = paper.questions.find((item) => item.questionId === questionId);
    if (!question) {
      throw new NotFoundException('Question is not part of this attempt');
    }
    const response = normalizeAnswer(question, dto.response);

    const saved = await this.prisma.$transaction(async (tx) => {
      const current = await tx.attempt.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current || current.status !== 'IN_PROGRESS') {
        throw new ConflictException('Attempt is not in progress');
      }
      const existing = await tx.attemptAnswer.findUnique({
        where: { attemptId_questionId: { attemptId: id, questionId } },
      });
      if (existing && existing.savedSeq >= dto.savedSeq) {
        return existing;
      }
      const now = new Date();
      return tx.attemptAnswer.upsert({
        where: { attemptId_questionId: { attemptId: id, questionId } },
        create: {
          attemptId: id,
          questionId,
          response: toJsonInput(response),
          savedSeq: dto.savedSeq,
          savedAt: now,
        },
        update: {
          response: toJsonInput(response),
          savedSeq: dto.savedSeq,
          savedAt: now,
        },
      });
    });

    return {
      questionId: saved.questionId,
      savedSeq: saved.savedSeq,
      savedAt: saved.savedAt.toISOString(),
    };
  }

  async submit(
    user: AuthenticatedUser,
    id: string,
    dto: SubmitAttemptDto,
  ): Promise<{ attemptId: string; status: AttemptStatus; submittedAt: string }> {
    let attempt = await this.prisma.attempt.findUnique({ where: { id } });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    this.assertOwner(user, attempt);

    if (attempt.status === 'IN_PROGRESS') {
      const auto = dto.autoSubmitted === true || Date.now() > attempt.deadlineAt.getTime();
      await this.submitAttempt(id, auto);
      attempt = await this.findAttempt(id);
    } else {
      // Retry the event if a previous publish failed after the attempt was marked SUBMITTED.
      await this.publishPendingSubmission(id);
      attempt = await this.findAttempt(id);
    }

    return {
      attemptId: attempt.id,
      status: attempt.status as AttemptStatus,
      submittedAt: (attempt.submittedAt ?? new Date()).toISOString(),
    };
  }

  /** Background reconciler: auto-submits due attempts and republishes pending submission events. */
  async sweep(): Promise<void> {
    if (this.sweeping) {
      return;
    }
    this.sweeping = true;
    try {
      const cutoff = new Date(Date.now() - 10_000);
      const due = await this.prisma.attempt.findMany({
        where: { status: 'IN_PROGRESS', deadlineAt: { lte: cutoff } },
        select: { id: true },
      });
      for (const attempt of due) {
        try {
          await this.submitAttempt(attempt.id, true);
          this.logger.log(`Auto-submitted attempt ${attempt.id}`);
        } catch (error) {
          this.logger.error(`Failed to auto-submit attempt ${attempt.id}: ${String(error)}`);
        }
      }

      const pending = await this.prisma.attempt.findMany({
        where: { status: 'SUBMITTED', submissionPublishedAt: null },
        select: { id: true },
      });
      for (const attempt of pending) {
        try {
          await this.publishPendingSubmission(attempt.id);
        } catch (error) {
          this.logger.warn(`Could not publish pending submission for attempt ${attempt.id}: ${String(error)}`);
        }
      }
    } catch (error) {
      this.logger.error(`Attempt sweep failed: ${String(error)}`);
    } finally {
      this.sweeping = false;
    }
  }

  private async resumeOrReject(existing: AttemptWithAnswers): Promise<AttemptDetailDto> {
    if (existing.status === 'SUBMITTED') {
      await this.publishPendingSubmission(existing.id).catch(() => undefined);
      throw new ConflictException('You have already submitted this exam');
    }
    if (isPastGrace(existing.deadlineAt)) {
      await this.submitAttempt(existing.id, true);
      throw new ConflictException('The exam time has expired; your attempt was submitted automatically');
    }
    return this.toDetail(existing);
  }

  private async submitAttempt(id: string, auto: boolean): Promise<void> {
    const now = new Date();
    const submitted = await this.prisma.$transaction(async (tx) => {
      const attempt = await tx.attempt.findUnique({ where: { id } });
      if (!attempt) {
        throw new NotFoundException('Attempt not found');
      }
      if (attempt.status === 'SUBMITTED') {
        return attempt;
      }
      return tx.attempt.update({
        where: { id },
        data: {
          status: 'SUBMITTED',
          submittedAt: now,
          autoSubmitted: auto,
          submissionEventId: attempt.submissionEventId ?? randomUUID(),
        },
      });
    });
    await this.publishPendingSubmission(submitted.id);
  }

  private async publishPendingSubmission(id: string): Promise<void> {
    const attempt = await this.prisma.attempt.findUnique({
      where: { id },
      include: { answers: true },
    });
    if (
      !attempt ||
      attempt.status !== 'SUBMITTED' ||
      !attempt.submissionEventId ||
      attempt.submissionPublishedAt
    ) {
      return;
    }
    const answers: AnswerSnapshot[] = [...attempt.answers]
      .sort((a, b) => a.questionId.localeCompare(b.questionId))
      .map((answer) => ({
        questionId: answer.questionId,
        response: answer.response as unknown as AnswerValue,
        savedSeq: answer.savedSeq,
      }));
    const payload: AttemptSubmittedPayload = {
      attemptId: attempt.id,
      examId: attempt.examId,
      examVersion: attempt.examVersion,
      studentId: attempt.studentId,
      studentName: attempt.studentName,
      submittedAt: (attempt.submittedAt ?? new Date()).toISOString(),
      autoSubmitted: attempt.autoSubmitted,
      answers,
    };
    await this.publisher.publish(EVENT_TYPES.AttemptSubmitted, payload, {
      eventId: attempt.submissionEventId,
    });
    await this.prisma.attempt.updateMany({
      where: { id, submissionPublishedAt: null },
      data: { submissionPublishedAt: new Date() },
    });
  }

  private async findAttempt(id: string): Promise<AttemptWithAnswers> {
    const attempt = await this.prisma.attempt.findUnique({ where: { id }, include: { answers: true } });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    return attempt;
  }

  private assertOwner(user: AuthenticatedUser, attempt: AttemptRow): void {
    if (attempt.studentId !== user.id) {
      throw new ForbiddenException('You can only work on your own attempt');
    }
  }

  private toSummary(attempt: AttemptRow): AttemptSummaryDto {
    return {
      id: attempt.id,
      examId: attempt.examId,
      examVersion: attempt.examVersion,
      status: attempt.status as AttemptStatus,
      startedAt: attempt.startedAt.toISOString(),
      deadlineAt: attempt.deadlineAt.toISOString(),
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
    };
  }

  private toDetail(attempt: AttemptWithAnswers): AttemptDetailDto {
    const paper = attempt.paper as unknown as ExamPaper;
    return {
      ...this.toSummary(attempt),
      studentId: attempt.studentId,
      questions: paper.questions,
      answers: attempt.answers.map((answer) => ({
        questionId: answer.questionId,
        response: answer.response as unknown as AnswerValue,
        savedSeq: answer.savedSeq,
        savedAt: answer.savedAt.toISOString(),
      })),
    };
  }
}
