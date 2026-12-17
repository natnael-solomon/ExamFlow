import { assertValidQuestionRefs, assertValidWindow, toSnapshotQuestion } from './exams.helpers';

describe('exam helpers', () => {
  it('rejects duplicate question ids and duplicate order values', () => {
    expect(() =>
      assertValidQuestionRefs([
        { questionId: 'q1', marks: 1, order: 0 },
        { questionId: 'q1', marks: 2, order: 1 },
      ]),
    ).toThrow('included more than once');
    expect(() =>
      assertValidQuestionRefs([
        { questionId: 'q1', marks: 1, order: 0 },
        { questionId: 'q2', marks: 2, order: 0 },
      ]),
    ).toThrow('used more than once');
  });

  it('requires windowStart to be before windowEnd', () => {
    const end = new Date('2026-12-27T12:00:00.000Z');
    expect(() => assertValidWindow(new Date('2026-12-27T11:00:00.000Z'), end)).not.toThrow();
    expect(() => assertValidWindow(end, end)).toThrow('windowStart must be before windowEnd');
    expect(() => assertValidWindow(null, end)).not.toThrow();
  });

  it('freezes a question snapshot with options in order and the exam-specific marks', () => {
    const snapshot = toSnapshotQuestion(
      {
        id: 'q1',
        type: 'MCQ_MULTI',
        body: 'Pick the primes',
        tolerance: null,
        numericAnswer: null,
        version: 3,
        options: [
          { id: 'o2', text: '4', isCorrect: false, order: 1 },
          { id: 'o1', text: '2', isCorrect: true, order: 0 },
        ],
      },
      4,
    );
    expect(snapshot).toMatchObject({ questionId: 'q1', questionVersion: 3, marks: 4 });
    expect(snapshot.options.map((option) => option.id)).toEqual(['o1', 'o2']);
    expect(snapshot.options[0].isCorrect).toBe(true);
  });
});
