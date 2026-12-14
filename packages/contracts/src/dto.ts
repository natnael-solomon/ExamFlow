import type { AnswerValue } from './events';

export const QUESTION_TYPES = ['MCQ_SINGLE', 'MCQ_MULTI', 'TRUE_FALSE', 'NUMERIC'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export type ExamStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED';

export interface ErrorBody {
  statusCode: number;
  message: string;
  error: string;
}

export interface QuestionOptionInput {
  text: string;
  isCorrect: boolean;
}

export interface QuestionInput {
  type: QuestionType;
  body: string;
  marks: number;
  /** Allowed absolute error for NUMERIC questions. Defaults to 0. */
  tolerance?: number | null;
  /** Correct value for NUMERIC questions. */
  numericAnswer?: number | null;
  options?: QuestionOptionInput[];
  tags?: string[];
}

export interface QuestionOptionDto {
  id: string;
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface QuestionDto {
  id: string;
  type: QuestionType;
  body: string;
  marks: number;
  tolerance: number | null;
  numericAnswer: number | null;
  options: QuestionOptionDto[];
  tags: string[];
  version: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

/** Question as shown to a student while taking an exam: never includes `isCorrect` or the numeric answer. */
export interface ExamPaperOption {
  id: string;
  text: string;
}

export interface ExamPaperQuestion {
  questionId: string;
  type: QuestionType;
  body: string;
  marks: number;
  tolerance: number | null;
  options: ExamPaperOption[];
}

/** Student-facing exam paper stored with an attempt. Contains no answer keys. */
export interface ExamPaper {
  examId: string;
  examVersion: number;
  title: string;
  durationMinutes: number;
  passPercentage: number;
  windowStart: string | null;
  windowEnd: string;
  questions: ExamPaperQuestion[];
}

/** Internal answer-key snapshot served by exam-scheduler-service to trusted services only. */
export interface SnapshotOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface SnapshotQuestion {
  questionId: string;
  questionVersion: number;
  type: QuestionType;
  body: string;
  marks: number;
  tolerance: number | null;
  options: SnapshotOption[];
  numericAnswer: number | null;
}

export interface ExamSnapshot {
  examId: string;
  examVersion: number;
  title: string;
  durationMinutes: number;
  passPercentage: number;
  windowStart: string | null;
  windowEnd: string;
  status: 'PUBLISHED' | 'CLOSED';
  questions: SnapshotQuestion[];
}

/** One saved answer on an attempt. `savedSeq` is the client sequence number; the highest wins. */
export interface SavedAnswerDto {
  questionId: string;
  response: AnswerValue;
  savedSeq: number;
  savedAt: string;
}
