import type { AttemptGradedPayload, ExamScheduledPayload } from '@exam/contracts';
import { attemptGradedMessage, examScheduledMessage, formatUtc } from './templates';

const scheduled: ExamScheduledPayload = {
  examId: 'exam-1',
  title: 'Data Structures Midterm',
  durationMinutes: 45,
  passPercentage: 50,
  windowStart: '2026-12-28T09:00:00.000Z',
  windowEnd: '2026-12-28T12:00:00.000Z',
  questionCount: 8,
};

const graded: AttemptGradedPayload = {
  attemptId: 'attempt-1',
  examId: 'exam-1',
  studentId: 'student-1',
  studentName: 'Amina Student',
  score: 7.5,
  maxScore: 10,
  percentage: 75,
  passed: true,
  submittedAt: '2026-12-28T09:40:00.000Z',
  gradedAt: '2026-12-28T09:40:01.000Z',
  perQuestion: [],
};

describe('notification templates', () => {
  it('formats timestamps as UTC without seconds', () => {
    expect(formatUtc('2026-12-28T09:00:00.000Z')).toBe('2026-12-28 09:00 UTC');
    expect(formatUtc('not-a-date')).toBe('not-a-date');
  });

  it('builds the exam.scheduled message with title, duration and window', () => {
    const message = examScheduledMessage(scheduled, 'Amina Student');
    expect(message.subject).toBe('New exam published: Data Structures Midterm');
    expect(message.body).toContain('Hi Amina Student,');
    expect(message.body).toContain('Duration: 45 minutes');
    expect(message.body).toContain('opens on 2026-12-28 09:00 UTC');
    expect(message.body).toContain('closes on 2026-12-28 12:00 UTC');
  });

  it('omits the opening time when the exam has no windowStart', () => {
    const message = examScheduledMessage({ ...scheduled, windowStart: null });
    expect(message.body).toContain('The exam window closes on 2026-12-28 12:00 UTC.');
    expect(message.body).not.toContain('opens on');
  });

  it('builds pass and fail result messages', () => {
    const pass = attemptGradedMessage(graded);
    expect(pass.subject).toBe('Your exam result is ready');
    expect(pass.body).toContain('7.5 / 10 (75%)');
    expect(pass.body).toContain('Result: Passed.');

    const fail = attemptGradedMessage({ ...graded, score: 2, percentage: 20, passed: false });
    expect(fail.body).toContain('Result: Not passed.');
  });
});
