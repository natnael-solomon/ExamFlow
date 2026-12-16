import { BadRequestException } from '@nestjs/common';
import type {
  AnswerValue,
  ExamPaper,
  ExamPaperQuestion,
  ExamSnapshot,
} from '@exam/contracts';

/** In-flight saves are accepted for 10 seconds after the server deadline; then the attempt is auto-submitted. */
export const GRACE_PERIOD_MS = 10_000;

/** Server-authoritative deadline: min(startedAt + duration, exam.windowEnd). */
export function computeDeadline(startedAt: Date, durationMinutes: number, windowEnd: Date): Date {
  const byDuration = startedAt.getTime() + durationMinutes * 60_000;
  return new Date(Math.min(byDuration, windowEnd.getTime()));
}

export function isPastGrace(deadlineAt: Date, nowMs: number = Date.now()): boolean {
  return nowMs > deadlineAt.getTime() + GRACE_PERIOD_MS;
}

/** Removes every answer key from a scheduler snapshot before storing/serving the student paper. */
export function stripSnapshotToPaper(snapshot: ExamSnapshot): ExamPaper {
  return {
    examId: snapshot.examId,
    examVersion: snapshot.examVersion,
    title: snapshot.title,
    durationMinutes: snapshot.durationMinutes,
    passPercentage: snapshot.passPercentage,
    windowStart: snapshot.windowStart,
    windowEnd: snapshot.windowEnd,
    questions: snapshot.questions.map((question) => ({
      questionId: question.questionId,
      type: question.type,
      body: question.body,
      marks: question.marks,
      tolerance: question.tolerance,
      options: question.options.map((option) => ({ id: option.id, text: option.text })),
    })),
  };
}

/**
 * Validates and normalizes an answer against the question type.
 * Throws BadRequestException when the shape/option ids/number are invalid.
 */
export function normalizeAnswer(question: ExamPaperQuestion, response: unknown): AnswerValue {
  if (response === null) {
    return null;
  }
  const optionIds = new Set(question.options.map((option) => option.id));

  switch (question.type) {
    case 'MCQ_SINGLE':
    case 'TRUE_FALSE':
      if (typeof response !== 'string' || !optionIds.has(response)) {
        throw new BadRequestException('Response must be the id of one of the question options');
      }
      return response;
    case 'MCQ_MULTI':
      if (
        !Array.isArray(response) ||
        response.some((item) => typeof item !== 'string' || !optionIds.has(item))
      ) {
        throw new BadRequestException('Response must be an array of option ids');
      }
      return [...new Set(response as string[])];
    case 'NUMERIC':
      if (typeof response !== 'number' || !Number.isFinite(response)) {
        throw new BadRequestException('Response must be a finite number');
      }
      return response;
    default:
      throw new BadRequestException('Unsupported question type');
  }
}
