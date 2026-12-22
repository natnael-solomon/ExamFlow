import type { AttemptGradedPayload, ExamScheduledPayload } from '@exam/contracts';

export interface MessageTemplate {
  subject: string;
  body: string;
}

export function formatUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

/** E-mail / in-app message sent to every student when an exam is published. */
export function examScheduledMessage(payload: ExamScheduledPayload, studentName?: string): MessageTemplate {
  const greeting = studentName ? `Hi ${studentName},` : 'Hello,';
  const window = payload.windowStart
    ? `The exam window opens on ${formatUtc(payload.windowStart)} and closes on ${formatUtc(payload.windowEnd)}.`
    : `The exam window closes on ${formatUtc(payload.windowEnd)}.`;
  return {
    subject: `New exam published: ${payload.title}`,
    body: [
      greeting,
      '',
      `A new exam "${payload.title}" has been published.`,
      `Duration: ${payload.durationMinutes} minutes. Questions: ${payload.questionCount}. Pass mark: ${payload.passPercentage}%.`,
      window,
      '',
      'Sign in to the exam portal to start it once the window is open.',
    ].join('\n'),
  };
}

/** E-mail / in-app message sent to the student once their attempt has been graded. */
export function attemptGradedMessage(payload: AttemptGradedPayload): MessageTemplate {
  const outcome = payload.passed ? 'Passed' : 'Not passed';
  return {
    subject: `Your exam result is ready`,
    body: [
      `Hi ${payload.studentName},`,
      '',
      'Your exam attempt has been graded.',
      `Score: ${payload.score} / ${payload.maxScore} (${payload.percentage}%).`,
      `Result: ${outcome}.`,
      '',
      'Sign in to the exam portal to see your detailed result.',
    ].join('\n'),
  };
}
