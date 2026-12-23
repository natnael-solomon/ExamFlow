import type { ExamPaperQuestion, ExamSnapshot } from '@exam/contracts';
import {
  GRACE_PERIOD_MS,
  computeDeadline,
  isPastGrace,
  normalizeAnswer,
  stripSnapshotToPaper,
} from './attempt.helpers';

const snapshot: ExamSnapshot = {
  examId: 'exam-1',
  examVersion: 2,
  title: 'Midterm',
  durationMinutes: 30,
  passPercentage: 50,
  windowStart: '2026-12-27T08:00:00.000Z',
  windowEnd: '2026-12-27T10:00:00.000Z',
  status: 'PUBLISHED',
  questions: [
    {
      questionId: 'q1',
      questionVersion: 1,
      type: 'MCQ_SINGLE',
      body: 'FIFO?',
      marks: 2,
      tolerance: null,
      options: [
        { id: 'o1', text: 'Queue', isCorrect: true },
        { id: 'o2', text: 'Stack', isCorrect: false },
      ],
      numericAnswer: null,
    },
    {
      questionId: 'q2',
      questionVersion: 1,
      type: 'NUMERIC',
      body: '2+2',
      marks: 1,
      tolerance: 0,
      options: [],
      numericAnswer: 4,
    },
  ],
};

describe('attempt helpers', () => {
  it('computes deadline as the earlier of duration end and exam window end', () => {
    const start = new Date('2026-12-27T09:45:00.000Z');
    expect(computeDeadline(start, 30, new Date(snapshot.windowEnd)).toISOString()).toBe(
      '2026-12-27T10:00:00.000Z',
    );
    const earlyStart = new Date('2026-12-27T08:00:00.000Z');
    expect(computeDeadline(earlyStart, 30, new Date(snapshot.windowEnd)).toISOString()).toBe(
      '2026-12-27T08:30:00.000Z',
    );
  });

  it('allows saves during the 10 second grace period and rejects them afterwards', () => {
    const deadline = new Date('2026-12-27T08:30:00.000Z');
    expect(isPastGrace(deadline, deadline.getTime() + GRACE_PERIOD_MS)).toBe(false);
    expect(isPastGrace(deadline, deadline.getTime() + GRACE_PERIOD_MS + 1)).toBe(true);
  });

  it('strips answer keys from the student paper', () => {
    const paper = stripSnapshotToPaper(snapshot);
    expect(paper).not.toHaveProperty('questions.0.numericAnswer');
    expect(paper.questions[0].options).toEqual([
      { id: 'o1', text: 'Queue' },
      { id: 'o2', text: 'Stack' },
    ]);
    expect(JSON.stringify(paper)).not.toContain('isCorrect');
    expect(JSON.stringify(paper)).not.toContain('numericAnswer');
  });

  it('validates answers per question type', () => {
    const single = snapshot.questions[0] as ExamPaperQuestion;
    const numeric = snapshot.questions[1] as ExamPaperQuestion;
    const multi: ExamPaperQuestion = {
      ...single,
      type: 'MCQ_MULTI',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
    };

    expect(normalizeAnswer(single, 'o1')).toBe('o1');
    expect(normalizeAnswer(single, null)).toBeNull();
    expect(() => normalizeAnswer(single, 'nope')).toThrow('Response must be the id of one of the question options');
    expect(normalizeAnswer(multi, ['a', 'b', 'a'])).toEqual(['a', 'b']);
    expect(() => normalizeAnswer(multi, ['a', 'z'])).toThrow('Response must be an array of option ids');
    expect(() => normalizeAnswer(multi, 'a')).toThrow('Response must be an array of option ids');
    expect(normalizeAnswer(numeric, 4.5)).toBe(4.5);
    expect(() => normalizeAnswer(numeric, '4')).toThrow('Response must be a finite number');
  });
});
