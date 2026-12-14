import { BadRequestException } from '@nestjs/common';
import { QUESTION_TYPES, type QuestionInput } from '@exam/contracts';

/**
 * Domain validation for a question and its answer key.
 * Kept as a pure function so it can be unit-tested without Nest or Prisma.
 */
export function assertValidQuestion(input: QuestionInput): void {
  if (!(QUESTION_TYPES as readonly string[]).includes(input.type)) {
    throw new BadRequestException('Unsupported question type');
  }
  if (!input.body || !input.body.trim()) {
    throw new BadRequestException('Question body must not be empty');
  }
  if (!Number.isFinite(input.marks) || input.marks <= 0) {
    throw new BadRequestException('Marks must be greater than 0');
  }

  const options = input.options ?? [];
  for (const option of options) {
    if (!option.text || !option.text.trim()) {
      throw new BadRequestException('Option text must not be empty');
    }
  }
  const correctCount = options.filter((option) => option.isCorrect).length;

  switch (input.type) {
    case 'MCQ_SINGLE':
      if (options.length < 2) {
        throw new BadRequestException('MCQ_SINGLE requires at least two options');
      }
      if (correctCount !== 1) {
        throw new BadRequestException('MCQ_SINGLE requires exactly one correct option');
      }
      break;
    case 'MCQ_MULTI':
      if (options.length < 2) {
        throw new BadRequestException('MCQ_MULTI requires at least two options');
      }
      if (correctCount < 1) {
        throw new BadRequestException('MCQ_MULTI requires at least one correct option');
      }
      break;
    case 'TRUE_FALSE':
      if (options.length !== 2) {
        throw new BadRequestException('TRUE_FALSE requires exactly two options (True and False)');
      }
      if (correctCount !== 1) {
        throw new BadRequestException('TRUE_FALSE requires exactly one correct option');
      }
      break;
    case 'NUMERIC': {
      if (input.numericAnswer === null || input.numericAnswer === undefined || !Number.isFinite(input.numericAnswer)) {
        throw new BadRequestException('NUMERIC questions require a finite numericAnswer');
      }
      const tolerance = input.tolerance ?? 0;
      if (!Number.isFinite(tolerance) || tolerance < 0) {
        throw new BadRequestException('Tolerance must be zero or greater');
      }
      break;
    }
    default:
      throw new BadRequestException('Unsupported question type');
  }
}
