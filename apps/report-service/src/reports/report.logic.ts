import type {
  ExamSummaryDto,
  QuestionAnalysisRowDto,
  QuestionResultSnapshot,
  StudentResultRowDto,
} from '@exam/contracts';

/** Projection row shape used by the pure report calculations. */
export interface ResultRecord {
  attemptId: string;
  examId: string;
  studentId: string;
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  submittedAt: Date;
  gradedAt: Date;
  perQuestion: QuestionResultSnapshot[];
}

export interface RangeFilter {
  from?: Date;
  to?: Date;
}

export interface StudentFilter extends RangeFilter {
  status?: 'pass' | 'fail';
  search?: string;
}

export function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function inRange(date: Date, filter: RangeFilter): boolean {
  const time = date.getTime();
  if (filter.from && time < filter.from.getTime()) {
    return false;
  }
  if (filter.to && time > filter.to.getTime()) {
    return false;
  }
  return true;
}

/** Filters graded results by gradedAt (inclusive), pass/fail status and student name/id search. */
export function filterResults(results: ResultRecord[], filter: StudentFilter): ResultRecord[] {
  const needle = filter.search?.trim().toLowerCase();
  return results.filter((result) => {
    if (!inRange(result.gradedAt, filter)) {
      return false;
    }
    if (filter.status === 'pass' && !result.passed) {
      return false;
    }
    if (filter.status === 'fail' && result.passed) {
      return false;
    }
    if (needle) {
      const haystack = `${result.studentName} ${result.studentId}`.toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }
    return true;
  });
}

/** Aggregates summary statistics over the given graded results. */
export function summarize(examId: string, title: string, results: ResultRecord[]): ExamSummaryDto {
  const graded = results.length;
  const percentages = results.map((result) => result.percentage);
  const passed = results.filter((result) => result.passed).length;
  return {
    examId,
    title,
    graded,
    passed,
    failed: graded - passed,
    averagePercentage: graded ? round(percentages.reduce((sum, value) => sum + value, 0) / graded, 2) : null,
    passRate: graded ? round((passed / graded) * 100, 2) : null,
    highestPercentage: graded ? round(Math.max(...percentages), 2) : null,
    lowestPercentage: graded ? round(Math.min(...percentages), 2) : null,
  };
}

/** Converts graded results into the student rows shown in the table and XLSX export. */
export function toStudentRows(results: ResultRecord[]): StudentResultRowDto[] {
  return [...results]
    .sort((a, b) => b.percentage - a.percentage || a.studentName.localeCompare(b.studentName))
    .map((result) => ({
      attemptId: result.attemptId,
      studentId: result.studentId,
      studentName: result.studentName,
      score: result.score,
      maxScore: result.maxScore,
      percentage: result.percentage,
      passed: result.passed,
      submittedAt: result.submittedAt.toISOString(),
      gradedAt: result.gradedAt.toISOString(),
    }));
}

/**
 * Per-question analysis. The difficulty index is p = (# fully correct answers) / (# graded attempts);
 * average awarded marks are reported alongside the average maximum so partial credit is visible.
 */
export function questionAnalysis(results: ResultRecord[]): QuestionAnalysisRowDto[] {
  interface Accumulator {
    questionId: string;
    order: number;
    attempts: number;
    correct: number;
    awarded: number;
    max: number;
  }
  const byQuestion = new Map<string, Accumulator>();
  for (const result of results) {
    result.perQuestion.forEach((question, index) => {
      let entry = byQuestion.get(question.questionId);
      if (!entry) {
        entry = { questionId: question.questionId, order: index, attempts: 0, correct: 0, awarded: 0, max: 0 };
        byQuestion.set(question.questionId, entry);
      }
      entry.attempts += 1;
      entry.correct += question.correct ? 1 : 0;
      entry.awarded += question.awarded;
      entry.max += question.max;
    });
  }
  return [...byQuestion.values()]
    .sort((a, b) => a.order - b.order)
    .map((entry) => ({
      questionId: entry.questionId,
      order: entry.order,
      attempts: entry.attempts,
      correct: entry.correct,
      correctRate: entry.attempts ? round(entry.correct / entry.attempts, 4) : 0,
      averageAwarded: entry.attempts ? round(entry.awarded / entry.attempts, 2) : 0,
      averageMax: entry.attempts ? round(entry.max / entry.attempts, 2) : 0,
    }));
}
