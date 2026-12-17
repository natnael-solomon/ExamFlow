import { BadRequestException } from '@nestjs/common';
import type { SnapshotQuestion } from '@exam/contracts';
import type { QuestionRef, SnapshotSource } from './exam.dto';

/** Validates the question list of a draft exam (unique question ids and order values). */
export function assertValidQuestionRefs(questions: QuestionRef[]): void {
  if (questions.length === 0) {
    throw new BadRequestException('An exam must contain at least one question');
  }
  const ids = new Set<string>();
  const orders = new Set<number>();
  for (const question of questions) {
    if (ids.has(question.questionId)) {
      throw new BadRequestException(`Question ${question.questionId} is included more than once`);
    }
    if (orders.has(question.order)) {
      throw new BadRequestException(`Order ${question.order} is used more than once`);
    }
    if (!Number.isFinite(question.marks) || question.marks <= 0) {
      throw new BadRequestException('Question marks must be greater than 0');
    }
    ids.add(question.questionId);
    orders.add(question.order);
  }
}

export function assertValidWindow(windowStart: Date | null, windowEnd: Date): void {
  if (Number.isNaN(windowEnd.getTime())) {
    throw new BadRequestException('windowEnd must be a valid date-time');
  }
  if (windowStart && (Number.isNaN(windowStart.getTime()) || windowStart.getTime() >= windowEnd.getTime())) {
    throw new BadRequestException('windowStart must be before windowEnd');
  }
}

/** Freezes a question from the question bank into the snapshot stored with an exam. */
export function toSnapshotQuestion(question: SnapshotSource, marks: number): SnapshotQuestion {
  return {
    questionId: question.id,
    questionVersion: question.version,
    type: question.type,
    body: question.body,
    marks,
    tolerance: question.tolerance,
    options: [...question.options]
      .sort((a, b) => a.order - b.order)
      .map((option) => ({ id: option.id, text: option.text, isCorrect: option.isCorrect })),
    numericAnswer: question.numericAnswer,
  };
}
