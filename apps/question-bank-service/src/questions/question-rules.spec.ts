import { BadRequestException } from '@nestjs/common';
import type { QuestionInput } from '@exam/contracts';
import { assertValidQuestion } from './question-rules';

const single: QuestionInput = {
  type: 'MCQ_SINGLE',
  body: 'Which data structure is FIFO?',
  marks: 2,
  options: [
    { text: 'Stack', isCorrect: false },
    { text: 'Queue', isCorrect: true },
  ],
};

describe('assertValidQuestion', () => {
  it('accepts a valid single-answer question', () => {
    expect(() => assertValidQuestion(single)).not.toThrow();
  });

  it('rejects an empty body and non-positive marks', () => {
    expect(() => assertValidQuestion({ ...single, body: '   ' })).toThrow(BadRequestException);
    expect(() => assertValidQuestion({ ...single, marks: 0 })).toThrow(BadRequestException);
  });

  it('requires exactly one correct option for MCQ_SINGLE', () => {
    expect(() =>
      assertValidQuestion({
        ...single,
        options: [
          { text: 'A', isCorrect: true },
          { text: 'B', isCorrect: true },
        ],
      }),
    ).toThrow('MCQ_SINGLE requires exactly one correct option');
  });

  it('allows partial-credit multi-select questions with several correct options', () => {
    expect(() =>
      assertValidQuestion({
        type: 'MCQ_MULTI',
        body: 'Select the linear data structures',
        marks: 3,
        options: [
          { text: 'Array', isCorrect: true },
          { text: 'Linked list', isCorrect: true },
          { text: 'Tree', isCorrect: false },
        ],
      }),
    ).not.toThrow();
    expect(() =>
      assertValidQuestion({
        type: 'MCQ_MULTI',
        body: 'No correct answers',
        marks: 3,
        options: [
          { text: 'A', isCorrect: false },
          { text: 'B', isCorrect: false },
        ],
      }),
    ).toThrow('MCQ_MULTI requires at least one correct option');
  });

  it('requires two options and one correct option for TRUE_FALSE', () => {
    expect(() =>
      assertValidQuestion({
        type: 'TRUE_FALSE',
        body: 'A stack is LIFO.',
        marks: 1,
        options: [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ],
      }),
    ).not.toThrow();
  });

  it('requires a numeric answer and a non-negative tolerance for NUMERIC', () => {
    expect(() =>
      assertValidQuestion({ type: 'NUMERIC', body: '2 + 2 = ?', marks: 1, numericAnswer: 4, tolerance: 0.01 }),
    ).not.toThrow();
    expect(() => assertValidQuestion({ type: 'NUMERIC', body: '2 + 2 = ?', marks: 1 })).toThrow(
      'NUMERIC questions require a finite numericAnswer',
    );
    expect(() =>
      assertValidQuestion({ type: 'NUMERIC', body: '2 + 2 = ?', marks: 1, numericAnswer: 4, tolerance: -1 }),
    ).toThrow('Tolerance must be zero or greater');
  });
});
