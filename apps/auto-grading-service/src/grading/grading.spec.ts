import type { AnswerSnapshot, ExamSnapshot, SnapshotQuestion } from '@exam/contracts';
import { describeCorrectAnswer, gradeAttempt, gradeQuestion } from './grading';

const single: SnapshotQuestion = {
  questionId: 'q-single',
  questionVersion: 1,
  type: 'MCQ_SINGLE',
  body: 'Which structure is FIFO?',
  marks: 2,
  tolerance: null,
  options: [
    { id: 's-stack', text: 'Stack', isCorrect: false },
    { id: 's-queue', text: 'Queue', isCorrect: true },
  ],
  numericAnswer: null,
};

const multi: SnapshotQuestion = {
  questionId: 'q-multi',
  questionVersion: 2,
  type: 'MCQ_MULTI',
  body: 'Select the prime numbers',
  marks: 3,
  tolerance: null,
  options: [
    { id: 'm-2', text: '2', isCorrect: true },
    { id: 'm-3', text: '3', isCorrect: true },
    { id: 'm-4', text: '4', isCorrect: false },
  ],
  numericAnswer: null,
};

const trueFalse: SnapshotQuestion = {
  questionId: 'q-tf',
  questionVersion: 1,
  type: 'TRUE_FALSE',
  body: 'A stack is LIFO.',
  marks: 1,
  tolerance: null,
  options: [
    { id: 'tf-true', text: 'True', isCorrect: true },
    { id: 'tf-false', text: 'False', isCorrect: false },
  ],
  numericAnswer: null,
};

const numeric: SnapshotQuestion = {
  questionId: 'q-numeric',
  questionVersion: 1,
  type: 'NUMERIC',
  body: 'Value of pi to two decimals',
  marks: 2,
  tolerance: 0.01,
  options: [],
  numericAnswer: 3.14,
};

const snapshot: ExamSnapshot = {
  examId: 'exam-1',
  examVersion: 1,
  title: 'Midterm',
  durationMinutes: 60,
  passPercentage: 50,
  windowStart: null,
  windowEnd: '2026-12-31T23:59:59.000Z',
  status: 'PUBLISHED',
  questions: [single, multi, trueFalse, numeric],
};

function answers(entries: Array<[string, AnswerSnapshot['response']]>): AnswerSnapshot[] {
  return entries.map(([questionId, response], index) => ({ questionId, response, savedSeq: index + 1 }));
}

describe('gradeQuestion', () => {
  it('awards full marks for the correct single-choice option and zero for a wrong one', () => {
    expect(gradeQuestion(single, 's-queue')).toEqual({ awarded: 2, correct: true, correctAnswer: 'Queue' });
    expect(gradeQuestion(single, 's-stack')).toEqual({ awarded: 0, correct: false, correctAnswer: 'Queue' });
    expect(gradeQuestion(single, null)).toEqual({ awarded: 0, correct: false, correctAnswer: 'Queue' });
    expect(gradeQuestion(single, ['s-queue'])).toEqual({ awarded: 0, correct: false, correctAnswer: 'Queue' });
  });

  it('awards full marks for true/false', () => {
    expect(gradeQuestion(trueFalse, 'tf-true')).toMatchObject({ awarded: 1, correct: true });
    expect(gradeQuestion(trueFalse, 'tf-false')).toMatchObject({ awarded: 0, correct: false });
  });

  it('gives proportional partial credit for a subset of correct multi-select options', () => {
    expect(gradeQuestion(multi, ['m-2'])).toEqual({ awarded: 1.5, correct: false, correctAnswer: '2, 3' });
    expect(gradeQuestion(multi, ['m-2', 'm-3'])).toEqual({ awarded: 3, correct: true, correctAnswer: '2, 3' });
    expect(gradeQuestion(multi, ['m-2', 'm-3', 'm-2'])).toEqual({
      awarded: 3,
      correct: true,
      correctAnswer: '2, 3',
    });
  });

  it('never awards marks (or negative marks) when a wrong multi-select option is chosen', () => {
    expect(gradeQuestion(multi, ['m-2', 'm-4'])).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(multi, ['m-2', 'm-3', 'm-4'])).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(multi, ['m-4'])).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(multi, [])).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(multi, 'm-2')).toMatchObject({ awarded: 0, correct: false });
  });

  it('rounds partial multi-select credit to two decimals', () => {
    const threeCorrect: SnapshotQuestion = {
      ...multi,
      marks: 2,
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: true },
        { id: 'c', text: 'C', isCorrect: true },
        { id: 'd', text: 'D', isCorrect: false },
      ],
    };
    expect(gradeQuestion(threeCorrect, ['a']).awarded).toBe(0.67);
    expect(gradeQuestion(threeCorrect, ['a', 'b']).awarded).toBe(1.33);
  });

  it('awards numeric answers within the inclusive tolerance and rejects those outside', () => {
    expect(gradeQuestion(numeric, 3.14)).toMatchObject({ awarded: 2, correct: true, correctAnswer: '3.14' });
    expect(gradeQuestion(numeric, 3.15)).toMatchObject({ awarded: 2, correct: true });
    expect(gradeQuestion(numeric, 3.13)).toMatchObject({ awarded: 2, correct: true });
    expect(gradeQuestion(numeric, 3.151)).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(numeric, 3.129)).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(numeric, '3.14' as unknown as number)).toMatchObject({ awarded: 0, correct: false });
    expect(gradeQuestion(numeric, Number.NaN)).toMatchObject({ awarded: 0, correct: false });
  });

  it('treats a missing tolerance as exact match', () => {
    const exact: SnapshotQuestion = { ...numeric, tolerance: null };
    expect(gradeQuestion(exact, 3.14).awarded).toBe(2);
    expect(gradeQuestion(exact, 3.1400001).awarded).toBe(0);
  });

  it('describes the correct answer for each question type', () => {
    expect(describeCorrectAnswer(multi)).toBe('2, 3');
    expect(describeCorrectAnswer(numeric)).toBe('3.14');
  });
});

describe('gradeAttempt', () => {
  it('totals the score and passes when the percentage reaches passPercentage', () => {
    const outcome = gradeAttempt(
      snapshot,
      answers([
        ['q-single', 's-queue'],
        ['q-multi', ['m-2', 'm-3']],
        ['q-tf', 'tf-true'],
        ['q-numeric', 3.14],
      ]),
    );
    expect(outcome.score).toBe(8);
    expect(outcome.maxScore).toBe(8);
    expect(outcome.percentage).toBe(100);
    expect(outcome.passed).toBe(true);
    expect(outcome.perQuestion.map((question) => question.questionId)).toEqual([
      'q-single',
      'q-multi',
      'q-tf',
      'q-numeric',
    ]);
    expect(outcome.perQuestion.every((question) => question.correct)).toBe(true);
  });

  it('passes on the exact boundary (50%) and fails below it', () => {
    const half = gradeAttempt(snapshot, answers([['q-single', 's-queue'], ['q-tf', 'tf-true'], ['q-numeric', 9]]));
    // 2 + 0 + 1 + 0 = 3 of 8 = 37.5 -> fail
    expect(half.score).toBe(3);
    expect(half.percentage).toBe(37.5);
    expect(half.passed).toBe(false);

    const boundary = gradeAttempt(
      { ...snapshot, passPercentage: 37.5 },
      answers([['q-single', 's-queue'], ['q-tf', 'tf-true']]),
    );
    expect(boundary.percentage).toBe(37.5);
    expect(boundary.passed).toBe(true);
  });

  it('scores an empty submission as zero and still returns every question with its answer key', () => {
    const outcome = gradeAttempt(snapshot, []);
    expect(outcome.score).toBe(0);
    expect(outcome.maxScore).toBe(8);
    expect(outcome.percentage).toBe(0);
    expect(outcome.passed).toBe(false);
    expect(outcome.perQuestion).toHaveLength(4);
    expect(outcome.perQuestion.map((question) => question.correctAnswer)).toEqual(['Queue', '2, 3', 'True', '3.14']);
  });

  it('uses the answer with the highest savedSeq when duplicates arrive', () => {
    const outcome = gradeAttempt(snapshot, [
      { questionId: 'q-single', response: 's-stack', savedSeq: 1 },
      { questionId: 'q-single', response: 's-queue', savedSeq: 3 },
      { questionId: 'q-single', response: 's-stack', savedSeq: 2 },
    ]);
    expect(outcome.perQuestion[0]).toMatchObject({ awarded: 2, correct: true });
  });

  it('ignores answers for questions that are not in the snapshot', () => {
    const outcome = gradeAttempt(snapshot, answers([['unknown', 'x'], ['q-single', 's-queue']]));
    expect(outcome.score).toBe(2);
    expect(outcome.perQuestion).toHaveLength(4);
  });

  it('combines partial multi-select credit with other questions', () => {
    const outcome = gradeAttempt(
      snapshot,
      answers([['q-multi', ['m-2']], ['q-numeric', 3.149]]),
    );
    // 1.5 + 2 = 3.5 of 8 = 43.75%
    expect(outcome.score).toBe(3.5);
    expect(outcome.percentage).toBe(43.75);
    expect(outcome.passed).toBe(false);
  });

  it('is deterministic', () => {
    const input = answers([['q-single', 's-queue'], ['q-multi', ['m-2']]]);
    expect(gradeAttempt(snapshot, input)).toEqual(gradeAttempt(snapshot, input));
  });
});
