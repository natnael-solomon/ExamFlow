import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Question as QuestionRow } from '../../generated/prisma';
import type { QuestionDto, QuestionInput, QuestionType } from '@exam/contracts';
import { PrismaService } from '../prisma.service';
import { assertValidQuestion } from './question-rules';
import type { ListQuestionsQueryDto, QuestionInputDto } from './question.dto';

type QuestionWithOptions = QuestionRow & {
  options: Array<{ id: string; questionId: string; text: string; isCorrect: boolean; order: number }>;
};

const withOptions = { options: { orderBy: { order: 'asc' } } } satisfies Prisma.QuestionInclude;

export function toQuestionDto(question: QuestionWithOptions): QuestionDto {
  return {
    id: question.id,
    type: question.type as QuestionType,
    body: question.body,
    marks: question.marks,
    tolerance: question.tolerance,
    numericAnswer: question.numericAnswer,
    options: [...question.options]
      .sort((a, b) => a.order - b.order)
      .map((option) => ({
        id: option.id,
        text: option.text,
        isCorrect: option.isCorrect,
        order: option.order,
      })),
    tags: question.tags,
    version: question.version,
    createdById: question.createdById,
    createdAt: question.createdAt.toISOString(),
    updatedAt: question.updatedAt.toISOString(),
  };
}

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListQuestionsQueryDto): Promise<QuestionDto[]> {
    const where: Prisma.QuestionWhereInput = {};
    if (query.type) {
      where.type = query.type;
    }
    if (query.search?.trim()) {
      where.body = { contains: query.search.trim(), mode: 'insensitive' };
    }
    if (query.tag?.trim()) {
      where.tags = { has: query.tag.trim() };
    }
    const questions = await this.prisma.question.findMany({
      where,
      include: withOptions,
      orderBy: { createdAt: 'desc' },
    });
    return questions.map(toQuestionDto);
  }

  async get(id: string): Promise<QuestionDto> {
    const question = await this.prisma.question.findUnique({ where: { id }, include: withOptions });
    if (!question) {
      throw new NotFoundException('Question not found');
    }
    return toQuestionDto(question);
  }

  async create(userId: string, input: QuestionInputDto): Promise<QuestionDto> {
    const payload: QuestionInput = input;
    assertValidQuestion(payload);
    const created = await this.prisma.question.create({
      data: {
        ...this.scalarFields(payload),
        createdById: userId,
        options: { create: this.optionRows(payload) },
      },
      include: withOptions,
    });
    return toQuestionDto(created);
  }

  async update(id: string, input: QuestionInputDto): Promise<QuestionDto> {
    const existing = await this.prisma.question.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Question not found');
    }
    const payload: QuestionInput = input;
    assertValidQuestion(payload);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.questionOption.deleteMany({ where: { questionId: id } });
      return tx.question.update({
        where: { id },
        data: {
          ...this.scalarFields(payload),
          version: { increment: 1 },
          options: { create: this.optionRows(payload) },
        },
        include: withOptions,
      });
    });
    return toQuestionDto(updated);
  }

  async remove(id: string): Promise<void> {
    const existing = await this.prisma.question.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Question not found');
    }
    // Published exams keep their own frozen snapshot, so deleting from the bank never breaks them.
    await this.prisma.question.delete({ where: { id } });
  }

  async findByIds(ids: string[]): Promise<QuestionDto[]> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) {
      return [];
    }
    const questions = await this.prisma.question.findMany({
      where: { id: { in: uniqueIds } },
      include: withOptions,
    });
    return questions.map(toQuestionDto);
  }

  private scalarFields(input: QuestionInput) {
    const numeric = input.type === 'NUMERIC';
    const tags = (input.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
    return {
      type: input.type as QuestionRow['type'],
      body: input.body.trim(),
      marks: input.marks,
      tolerance: numeric ? (input.tolerance ?? 0) : null,
      numericAnswer: numeric ? (input.numericAnswer ?? null) : null,
      tags: [...new Set(tags)],
    };
  }

  private optionRows(input: QuestionInput): Array<{ text: string; isCorrect: boolean; order: number }> {
    if (input.type === 'NUMERIC') {
      return [];
    }
    return (input.options ?? []).map((option, index) => ({
      text: option.text.trim(),
      isCorrect: option.isCorrect,
      order: index,
    }));
  }
}
