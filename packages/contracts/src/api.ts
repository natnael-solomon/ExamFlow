import type { AnswerValue, QuestionResultSnapshot } from './events';
import type {
  AttemptStatus,
  ExamPaperQuestion,
  ExamStatus,
  QuestionType,
  SavedAnswerDto,
} from './dto';
import type { Role } from './auth';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt?: string;
}

export interface DirectoryUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface ExamQuestionDto {
  questionId: string;
  marks: number;
  order: number;
}

export interface ExamDto {
  id: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  passPercentage: number;
  windowStart: string | null;
  windowEnd: string;
  status: ExamStatus;
  version: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  questions: ExamQuestionDto[];
}

export interface ExamQuestionInputPayload {
  questionId: string;
  marks: number;
  order: number;
}

export interface ExamInputPayload {
  title: string;
  description?: string | null;
  durationMinutes: number;
  passPercentage: number;
  windowStart?: string | null;
  windowEnd: string;
  questions: ExamQuestionInputPayload[];
}

export interface AttemptSummaryDto {
  id: string;
  examId: string;
  examVersion: number;
  status: AttemptStatus;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
}

export interface AttemptDetailDto extends AttemptSummaryDto {
  studentId: string;
  questions: ExamPaperQuestion[];
  answers: SavedAnswerDto[];
}

export interface StartAttemptPayload {
  examId: string;
}

export interface SaveAnswerPayload {
  response: AnswerValue;
  savedSeq: number;
}

export interface SaveAnswerAckDto {
  questionId: string;
  savedSeq: number;
  savedAt: string;
}

export interface SubmitAckDto {
  attemptId: string;
  status: AttemptStatus;
  submittedAt: string;
}

export interface ResultQuestionDto extends QuestionResultSnapshot {
  /** Human-readable correct answer, shown to the student only after grading. */
  correctAnswer: string;
}

export interface ResultDto {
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
  perQuestion: ResultQuestionDto[];
}

export interface NotificationDto {
  id: string;
  userId: string;
  eventType: string;
  subject: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface ExamSummaryDto {
  examId: string;
  title: string;
  graded: number;
  passed: number;
  failed: number;
  averagePercentage: number | null;
  /** Passed divided by graded, as a percentage. */
  passRate: number | null;
  highestPercentage: number | null;
  lowestPercentage: number | null;
}

export interface StudentResultRowDto {
  attemptId: string;
  studentId: string;
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
  gradedAt: string;
}

export interface QuestionAnalysisRowDto {
  questionId: string;
  order: number;
  attempts: number;
  correct: number;
  /** Difficulty index p = correct / attempts (0..1). */
  correctRate: number;
  averageAwarded: number;
  averageMax: number;
}

export interface QuestionAnalysisSnapshot {
  questionId: string;
  order: number;
  type: QuestionType;
  awarded: number;
  max: number;
  correct: boolean;
}

export type { QuestionResultSnapshot };
