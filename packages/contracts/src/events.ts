
import type { EventType } from './topology';

/**
 * Every event published on `exam.events` carries this envelope.
 * Delivery is at-least-once: consumers MUST deduplicate by eventId.
 */
export interface EventEnvelope<TType extends EventType = EventType, TData = unknown> {
  eventId: string;
  type: TType;
  version: 1;
  occurredAt: string; // ISO-8601 UTC
  data: TData;
}

export type AnswerValue = string | string[] | number | boolean | null;

export interface AnswerSnapshot {
  questionId: string;
  response: AnswerValue;
  savedSeq: number;
}

export interface ExamScheduledPayload {
  examId: string;
  title: string;
  durationMinutes: number;
  passPercentage: number;
  windowStart: string | null;
  windowEnd: string;
  questionCount: number;
}

export interface AttemptSubmittedPayload {
  attemptId: string;
  examId: string;
  examVersion: number;
  studentId: string;
  studentName: string;
  submittedAt: string;
  autoSubmitted: boolean;
  answers: AnswerSnapshot[];
}

export interface QuestionResultSnapshot {
  questionId: string;
  awarded: number;
  max: number;
  correct: boolean;
}

export interface AttemptGradedPayload {
  attemptId: string;
  examId: string;
  studentId: string;
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
  gradedAt: string;
  /** In exam question order. */
  perQuestion: QuestionResultSnapshot[];
}

export interface ExamScheduledEvent extends EventEnvelope<'exam.scheduled', ExamScheduledPayload> {}
export interface AttemptSubmittedEvent extends EventEnvelope<'attempt.submitted', AttemptSubmittedPayload> {}
export interface AttemptGradedEvent extends EventEnvelope<'attempt.graded', AttemptGradedPayload> {}

export type DomainEvent = ExamScheduledEvent | AttemptSubmittedEvent | AttemptGradedEvent;
