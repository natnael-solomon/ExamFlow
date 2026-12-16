import type { ExamDto, ExamStatus, QuestionType } from '@exam/contracts';
import { formatMinutes, questionTypeLabel } from '../lib/format';
import { Badge, type BadgeTone } from './ui';

export const EXAM_STATUS_META: Record<ExamStatus, { label: string; tone: BadgeTone; hint: string }> = {
  DRAFT: { label: 'Draft', tone: 'neutral', hint: 'Only you can see it' },
  PUBLISHED: { label: 'Published', tone: 'green', hint: 'Students can start it in the window' },
  CLOSED: { label: 'Closed', tone: 'gold', hint: 'No new attempts are accepted' },
};

export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  const meta = EXAM_STATUS_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export type WindowPhase = 'upcoming' | 'open' | 'ended';

export const WINDOW_PHASE_META: Record<WindowPhase, { label: string; tone: BadgeTone }> = {
  upcoming: { label: 'Opens later', tone: 'gold' },
  open: { label: 'Window open', tone: 'green' },
  ended: { label: 'Window ended', tone: 'neutral' },
};

/** Where the exam's availability window stands relative to now (independent of lifecycle status). */
export function getWindowPhase(
  exam: Pick<ExamDto, 'windowStart' | 'windowEnd' | 'status'>,
  nowMs: number = Date.now(),
): WindowPhase {
  if (nowMs >= new Date(exam.windowEnd).getTime()) {
    return 'ended';
  }
  if (exam.windowStart && nowMs < new Date(exam.windowStart).getTime()) {
    return 'upcoming';
  }
  return 'open';
}

export function WindowPhaseBadge({ phase }: { phase: WindowPhase }) {
  const meta = WINDOW_PHASE_META[phase];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export const QUESTION_TYPE_META: Record<QuestionType, { label: string; tone: BadgeTone }> = {
  MCQ_SINGLE: { label: questionTypeLabel('MCQ_SINGLE'), tone: 'green' },
  MCQ_MULTI: { label: questionTypeLabel('MCQ_MULTI'), tone: 'gold' },
  TRUE_FALSE: { label: questionTypeLabel('TRUE_FALSE'), tone: 'neutral' },
  NUMERIC: { label: questionTypeLabel('NUMERIC'), tone: 'ink' },
};

export function QuestionTypeBadge({ type }: { type: QuestionType }) {
  const meta = QUESTION_TYPE_META[type];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** Convenience copy for an exam card: duration + pass mark. */
export function examMetaLine(exam: Pick<ExamDto, 'durationMinutes' | 'passPercentage' | 'questions'>): string {
  const count = exam.questions.length;
  return `${formatMinutes(exam.durationMinutes)} · ${count} question${count === 1 ? '' : 's'} · pass at ${exam.passPercentage}%`;
}
