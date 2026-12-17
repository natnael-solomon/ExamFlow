import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Exam as ExamRow, type ExamQuestion as ExamQuestionRow } from '../../generated/prisma';
import { randomUUID } from 'node:crypto';
import { EventPublisher } from '@exam/service-kit';
import {
  EVENT_TYPES,
  type AuthenticatedUser,
  type ExamDto,
  type ExamScheduledPayload,
  type ExamSnapshot,
  type ExamStatus,
  type SnapshotQuestion,
} from '@exam/contracts';
import { PrismaService } from '../prisma.service';
import { QuestionBankClient } from '../question-bank.client';
import {
  assertValidQuestionRefs,
  assertValidWindow,
  toSnapshotQuestion,
} from './exams.helpers';
import type { ExamInputDto, ExamQuestionInputDto, ExamUpdateDto, ListExamsQueryDto } from './exam.dto';

type ExamWithQuestions = ExamRow & { questions: ExamQuestionRow[] };

const withQuestions = { questions: { orderBy: { order: 'asc' } } } satisfies Prisma.ExamInclude;

export function toExamDto(exam: ExamWithQuestions): ExamDto {
  return {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    durationMinutes: exam.durationMinutes,
    passPercentage: exam.passPercentage,
    windowStart: exam.windowStart ? exam.windowStart.toISOString() : null,
    windowEnd: exam.windowEnd.toISOString(),
    status: exam.status as ExamStatus,
    version: exam.version,
    createdById: exam.createdById,
    createdAt: exam.createdAt.toISOString(),
    updatedAt: exam.updatedAt.toISOString(),
    questions: [...exam.questions]
      .sort((a, b) => a.order - b.order)
      .map((question) => ({ questionId: question.questionId, marks: question.marks, order: question.order })),
  };
}

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questionBank: QuestionBankClient,
    private readonly publisher: EventPublisher,
  ) {}

  async list(user: AuthenticatedUser, query: ListExamsQueryDto): Promise<ExamDto[]> {
    const where: Prisma.ExamWhereInput = {};
    if (user.role === 'student') {
      if (query.status && query.status !== 'PUBLISHED') {
        return [];
      }
      where.status = 'PUBLISHED';
    } else if (query.status) {
      where.status = query.status;
    }
    const exams = await this.prisma.exam.findMany({
      where,
      include: withQuestions,
      orderBy: { createdAt: 'desc' },
    });
    return exams.map(toExamDto);
  }

  async get(user: AuthenticatedUser, id: string): Promise<ExamDto> {
    const exam = await this.findExam(id);
    if (user.role === 'student' && exam.status !== 'PUBLISHED') {
      throw new NotFoundException('Exam not found');
    }
    return toExamDto(exam);
  }

  async create(user: AuthenticatedUser, input: ExamInputDto): Promise<ExamDto> {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (!title) {
      throw new BadRequestException('Title must not be empty');
    }
    assertValidQuestionRefs(input.questions);
    const windowStart = input.windowStart ? new Date(input.windowStart) : null;
    const windowEnd = new Date(input.windowEnd);
    assertValidWindow(windowStart, windowEnd);

    const snapshots = await this.loadSnapshots(input.questions);
    const created = await this.prisma.exam.create({
      data: {
        title,
        description: input.description?.trim() ? input.description.trim() : null,
        durationMinutes: input.durationMinutes,
        passPercentage: input.passPercentage,
        windowStart,
        windowEnd,
        status: 'DRAFT',
        version: 1,
        createdById: user.id,
        questions: {
          create: input.questions.map((question) => ({
            questionId: question.questionId,
            marks: question.marks,
            order: question.order,
            snapshot: snapshots.get(question.questionId) as unknown as Prisma.InputJsonValue,
          })),
        },
      },
      include: withQuestions,
    });
    return toExamDto(created);
  }

  async update(user: AuthenticatedUser, id: string, input: ExamUpdateDto): Promise<ExamDto> {
    const exam = await this.findExam(id);
    this.assertOwner(user, exam);
    if (exam.status !== 'DRAFT') {
      throw new ConflictException('Only DRAFT exams can be edited');
    }

    const title = input.title !== undefined ? input.title : exam.title;
    if (typeof title !== 'string' || !title.trim()) {
      throw new BadRequestException('Title must not be empty');
    }
    const durationMinutes = input.durationMinutes !== undefined ? input.durationMinutes : exam.durationMinutes;
    const passPercentage = input.passPercentage !== undefined ? input.passPercentage : exam.passPercentage;
    if (typeof durationMinutes !== 'number' || !Number.isInteger(durationMinutes) || durationMinutes < 1) {
      throw new BadRequestException('durationMinutes must be an integer of at least 1');
    }
    if (typeof passPercentage !== 'number' || passPercentage < 0 || passPercentage > 100) {
      throw new BadRequestException('passPercentage must be between 0 and 100');
    }

    const windowStart =
      input.windowStart !== undefined
        ? input.windowStart
          ? new Date(input.windowStart)
          : null
        : exam.windowStart;
    const windowEnd = input.windowEnd !== undefined ? new Date(input.windowEnd) : exam.windowEnd;
    assertValidWindow(windowStart, windowEnd);

    if (input.questions !== undefined) {
      assertValidQuestionRefs(input.questions);
    }
    const snapshots = input.questions ? await this.loadSnapshots(input.questions) : null;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.questions) {
        await tx.examQuestion.deleteMany({ where: { examId: id } });
      }
      return tx.exam.update({
        where: { id },
        data: {
          title: title.trim(),
          description:
            input.description !== undefined
              ? input.description?.trim()
                ? input.description.trim()
                : null
              : exam.description,
          durationMinutes,
          passPercentage,
          windowStart,
          windowEnd,
          version: { increment: 1 },
          ...(input.questions
            ? {
                questions: {
                  create: input.questions.map((question) => ({
                    questionId: question.questionId,
                    marks: question.marks,
                    order: question.order,
                    snapshot: snapshots?.get(question.questionId) as unknown as Prisma.InputJsonValue,
                  })),
                },
              }
            : {}),
        },
        include: withQuestions,
      });
    });
    return toExamDto(updated);
  }

  async publish(user: AuthenticatedUser, id: string): Promise<ExamDto> {
    let exam = await this.findExam(id);
    this.assertOwner(user, exam);
    if (exam.status === 'CLOSED') {
      throw new ConflictException('A closed exam cannot be published again');
    }
    if (exam.status === 'PUBLISHED' && exam.publishedEventAt) {
      throw new ConflictException('Exam is already published');
    }
    if (exam.questions.length === 0) {
      throw new ConflictException('Exam has no questions');
    }
    if (exam.windowEnd.getTime() <= Date.now()) {
      throw new ConflictException('Exam window has already ended');
    }

    if (exam.status === 'DRAFT') {
      const eventId = exam.publishedEventId ?? randomUUID();
      const claimed = await this.prisma.exam.updateMany({
        where: { id, status: 'DRAFT' },
        data: { status: 'PUBLISHED', publishedAt: exam.publishedAt ?? new Date(), publishedEventId: eventId },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Exam state changed; reload and try again');
      }
      exam = await this.findExam(id);
    } else if (!exam.publishedEventId) {
      const eventId = randomUUID();
      await this.prisma.exam.update({ where: { id }, data: { publishedEventId: eventId } });
      exam = await this.findExam(id);
    }

    const payload: ExamScheduledPayload = {
      examId: exam.id,
      title: exam.title,
      durationMinutes: exam.durationMinutes,
      passPercentage: exam.passPercentage,
      windowStart: exam.windowStart ? exam.windowStart.toISOString() : null,
      windowEnd: exam.windowEnd.toISOString(),
      questionCount: exam.questions.length,
    };
    // Republishing after a broker failure reuses publishedEventId, so consumers deduplicate.
    await this.publisher.publish(EVENT_TYPES.ExamScheduled, payload, {
      eventId: exam.publishedEventId as string,
    });
    const marked = await this.prisma.exam.update({
      where: { id },
      data: { publishedEventAt: new Date() },
      include: withQuestions,
    });
    return toExamDto(marked);
  }

  async close(user: AuthenticatedUser, id: string): Promise<ExamDto> {
    const exam = await this.findExam(id);
    this.assertOwner(user, exam);
    if (exam.status !== 'PUBLISHED') {
      throw new ConflictException('Only PUBLISHED exams can be closed');
    }
    const closed = await this.prisma.exam.update({
      where: { id },
      data: { status: 'CLOSED' },
      include: withQuestions,
    });
    return toExamDto(closed);
  }

  async getCurrentSnapshot(examId: string): Promise<ExamSnapshot> {
    const exam = await this.findExam(examId);
    if (exam.status !== 'PUBLISHED' && exam.status !== 'CLOSED') {
      throw new NotFoundException('No published snapshot exists for this exam');
    }
    return this.toExamSnapshot(exam);
  }

  async getVersionSnapshot(examId: string, version: number): Promise<ExamSnapshot> {
    const exam = await this.findExam(examId);
    if ((exam.status !== 'PUBLISHED' && exam.status !== 'CLOSED') || exam.version !== version) {
      throw new NotFoundException('Exam snapshot version not found');
    }
    return this.toExamSnapshot(exam);
  }

  private async findExam(id: string): Promise<ExamWithQuestions> {
    const exam = await this.prisma.exam.findUnique({ where: { id }, include: withQuestions });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    return exam;
  }

  private assertOwner(user: AuthenticatedUser, exam: ExamRow): void {
    if (exam.createdById !== user.id) {
      throw new ForbiddenException('Only the instructor who created this exam can modify it');
    }
  }

  private async loadSnapshots(questions: ExamQuestionInputDto[]): Promise<Map<string, SnapshotQuestion>> {
    const ids = questions.map((question) => question.questionId);
    const bankQuestions = await this.questionBank.fetchByIds(ids);
    const byId = new Map(bankQuestions.map((question) => [question.id, question]));
    const missing = ids.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(`Unknown question ids: ${missing.join(', ')}`);
    }
    const snapshots = new Map<string, SnapshotQuestion>();
    for (const question of questions) {
      const source = byId.get(question.questionId);
      if (source) {
        snapshots.set(question.questionId, toSnapshotQuestion(source, question.marks));
      }
    }
    return snapshots;
  }

  private toExamSnapshot(exam: ExamWithQuestions): ExamSnapshot {
    return {
      examId: exam.id,
      examVersion: exam.version,
      title: exam.title,
      durationMinutes: exam.durationMinutes,
      passPercentage: exam.passPercentage,
      windowStart: exam.windowStart ? exam.windowStart.toISOString() : null,
      windowEnd: exam.windowEnd.toISOString(),
      status: exam.status as 'PUBLISHED' | 'CLOSED',
      questions: [...exam.questions]
        .sort((a, b) => a.order - b.order)
        .map((question) => {
          const snapshot = question.snapshot as unknown as SnapshotQuestion;
          return { ...snapshot, marks: question.marks };
        }),
    };
  }
}
