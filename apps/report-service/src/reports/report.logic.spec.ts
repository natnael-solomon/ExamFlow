import ExcelJS from 'exceljs';
import type { QuestionResultSnapshot } from '@exam/contracts';
import { buildPdfHtml, buildXlsxReport } from './report.export';
import {
  filterResults,
  questionAnalysis,
  summarize,
  toStudentRows,
  type ResultRecord,
} from './report.logic';

function questions(partial: Partial<QuestionResultSnapshot>[]): QuestionResultSnapshot[] {
  return partial.map((item, index) => ({
    questionId: `q${index + 1}`,
    awarded: 1,
    max: 2,
    correct: false,
    ...item,
  }));
}

function result(overrides: Partial<ResultRecord>): ResultRecord {
  return {
    attemptId: 'attempt-1',
    examId: 'exam-1',
    studentId: 'student-1',
    studentName: 'Amina Student',
    score: 6,
    maxScore: 10,
    percentage: 60,
    passed: true,
    submittedAt: new Date('2026-12-28T09:30:00.000Z'),
    gradedAt: new Date('2026-12-28T09:30:05.000Z'),
    perQuestion: questions([
      { awarded: 2, max: 2, correct: true },
      { awarded: 0.5, max: 2, correct: false },
    ]),
    ...overrides,
  };
}

const results: ResultRecord[] = [
  result({ attemptId: 'a1', studentId: 's1', studentName: 'Amina Student', percentage: 80, score: 8, passed: true }),
  result({
    attemptId: 'a2',
    studentId: 's2',
    studentName: 'Bilal Student',
    percentage: 40,
    score: 4,
    passed: false,
    gradedAt: new Date('2026-12-29T10:00:00.000Z'),
    perQuestion: questions([
      { awarded: 0, max: 2, correct: false },
      { awarded: 2, max: 2, correct: true },
    ]),
  }),
  result({
    attemptId: 'a3',
    studentId: 's3',
    studentName: 'Chidi Student',
    percentage: 100,
    score: 10,
    passed: true,
    gradedAt: new Date('2026-12-30T10:00:00.000Z'),
    perQuestion: questions([
      { awarded: 2, max: 2, correct: true },
      { awarded: 2, max: 2, correct: true },
    ]),
  }),
];

describe('report logic', () => {
  it('summarizes graded attempts, pass rate and percentage extremes', () => {
    const summary = summarize('exam-1', 'Midterm', results);
    expect(summary).toEqual({
      examId: 'exam-1',
      title: 'Midterm',
      graded: 3,
      passed: 2,
      failed: 1,
      averagePercentage: 73.33,
      passRate: 66.67,
      highestPercentage: 100,
      lowestPercentage: 40,
    });
  });

  it('returns null statistics for an exam with no graded attempts', () => {
    expect(summarize('exam-1', 'Midterm', [])).toMatchObject({
      graded: 0,
      passed: 0,
      failed: 0,
      averagePercentage: null,
      passRate: null,
      highestPercentage: null,
      lowestPercentage: null,
    });
  });

  it('filters by gradedAt range (inclusive), status and student search', () => {
    const from = new Date('2026-12-29T10:00:00.000Z');
    const to = new Date('2026-12-30T10:00:00.000Z');
    expect(filterResults(results, { from, to }).map((r) => r.attemptId)).toEqual(['a2', 'a3']);
    expect(filterResults(results, { status: 'fail' }).map((r) => r.attemptId)).toEqual(['a2']);
    expect(filterResults(results, { status: 'pass' }).map((r) => r.attemptId)).toEqual(['a1', 'a3']);
    expect(filterResults(results, { search: '  amina ' }).map((r) => r.attemptId)).toEqual(['a1']);
    expect(filterResults(results, { search: 's2' }).map((r) => r.attemptId)).toEqual(['a2']);
    expect(filterResults(results, { search: 'nobody' })).toEqual([]);
  });

  it('orders student rows by percentage descending, then name', () => {
    const rows = toStudentRows(results);
    expect(rows.map((row) => row.studentName)).toEqual(['Chidi Student', 'Amina Student', 'Bilal Student']);
    expect(rows[0]).toMatchObject({ attemptId: 'a3', passed: true, percentage: 100 });
  });

  it('computes per-question correct rate (difficulty index) and average awarded marks', () => {
    const analysis = questionAnalysis(results);
    expect(analysis).toHaveLength(2);
    expect(analysis[0]).toMatchObject({
      questionId: 'q1',
      order: 0,
      attempts: 3,
      correct: 2,
      correctRate: 0.6667,
      averageAwarded: 1.33,
      averageMax: 2,
    });
    expect(analysis[1]).toMatchObject({
      questionId: 'q2',
      order: 1,
      attempts: 3,
      correct: 2,
      correctRate: 0.6667,
      averageAwarded: 1.5,
      averageMax: 2,
    });
  });

  it('produces an XLSX workbook with the Results and Question analysis sheets', async () => {
    const data = {
      summary: summarize('exam-1', 'Midterm', results),
      rows: toStudentRows(results),
      questions: questionAnalysis(results),
    };
    const buffer = await buildXlsxReport(data);
    expect(buffer.length).toBeGreaterThan(0);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Results', 'Question analysis']);
    const resultsSheet = workbook.getWorksheet('Results');
    const questionSheet = workbook.getWorksheet('Question analysis');
    const resultsText = JSON.stringify(resultsSheet?.getSheetValues() ?? []);
    expect(resultsText).toContain('Midterm');
    expect(resultsText).toContain('Amina Student');
    const questionText = JSON.stringify(questionSheet?.getSheetValues() ?? []);
    expect(questionText).toContain('q1');
    expect(questionText).toContain('Correct rate');
  });

  it('escapes HTML in the PDF template', () => {
    const html = buildPdfHtml({
      summary: summarize('exam-1', '<script>alert(1)</script>', results),
      rows: toStudentRows(results),
      questions: questionAnalysis(results),
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Amina Student');
  });
});
