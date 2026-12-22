import ExcelJS from 'exceljs';
import type { ExamSummaryDto, QuestionAnalysisRowDto, StudentResultRowDto } from '@exam/contracts';

export interface ReportExportData {
  summary: ExamSummaryDto;
  rows: StudentResultRowDto[];
  questions: QuestionAnalysisRowDto[];
}

function styleHeader(row: ExcelJS.Row): void {
  row.font = { bold: true };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EDF5' } };
}

/** Builds the XLSX workbook with the two sheets required by the report contract. */
export async function buildXlsxReport(data: ReportExportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Exam Platform';
  workbook.created = new Date();

  const resultsSheet = workbook.addWorksheet('Results');
  resultsSheet.columns = [
    { width: 28 },
    { width: 38 },
    { width: 38 },
    { width: 10 },
    { width: 10 },
    { width: 12 },
    { width: 10 },
    { width: 24 },
    { width: 24 },
  ];

  resultsSheet.addRow(['Exam', data.summary.title]);
  resultsSheet.addRow(['Graded attempts', data.summary.graded]);
  resultsSheet.addRow(['Passed', data.summary.passed]);
  resultsSheet.addRow(['Failed', data.summary.failed]);
  resultsSheet.addRow(['Average percentage', data.summary.averagePercentage ?? 'n/a']);
  resultsSheet.addRow(['Pass rate (%)', data.summary.passRate ?? 'n/a']);
  resultsSheet.addRow(['Highest percentage', data.summary.highestPercentage ?? 'n/a']);
  resultsSheet.addRow(['Lowest percentage', data.summary.lowestPercentage ?? 'n/a']);
  resultsSheet.addRow([]);

  const resultsHeader = resultsSheet.addRow([
    'Student',
    'Student ID',
    'Attempt ID',
    'Score',
    'Max score',
    'Percentage',
    'Passed',
    'Submitted at',
    'Graded at',
  ]);
  styleHeader(resultsHeader);
  for (const row of data.rows) {
    resultsSheet.addRow([
      row.studentName,
      row.studentId,
      row.attemptId,
      row.score,
      row.maxScore,
      row.percentage,
      row.passed ? 'Yes' : 'No',
      row.submittedAt,
      row.gradedAt,
    ]);
  }

  const questionSheet = workbook.addWorksheet('Question analysis');
  questionSheet.columns = [
    { width: 38 },
    { width: 8 },
    { width: 10 },
    { width: 10 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
  ];
  const questionHeader = questionSheet.addRow([
    'Question ID',
    'Order',
    'Attempts',
    'Correct',
    'Correct rate',
    'Average awarded',
    'Average max',
  ]);
  styleHeader(questionHeader);
  for (const row of data.questions) {
    questionSheet.addRow([
      row.questionId,
      row.order + 1,
      row.attempts,
      row.correct,
      row.correctRate,
      row.averageAwarded,
      row.averageMax,
    ]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Self-contained HTML handed to Gotenberg for the optional PDF export. */
export function buildPdfHtml(data: ReportExportData): string {
  const summaryRows = [
    ['Graded attempts', data.summary.graded],
    ['Passed', data.summary.passed],
    ['Failed', data.summary.failed],
    ['Average percentage', data.summary.averagePercentage ?? 'n/a'],
    ['Pass rate (%)', data.summary.passRate ?? 'n/a'],
    ['Highest percentage', data.summary.highestPercentage ?? 'n/a'],
    ['Lowest percentage', data.summary.lowestPercentage ?? 'n/a'],
  ]
    .map(([label, value]) => `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`)
    .join('');

  const studentRows = data.rows
    .map(
      (row) => `<tr>
        <td>${escapeHtml(row.studentName)}</td>
        <td>${escapeHtml(row.score)} / ${escapeHtml(row.maxScore)}</td>
        <td>${escapeHtml(row.percentage)}%</td>
        <td>${row.passed ? 'Pass' : 'Fail'}</td>
        <td>${escapeHtml(row.gradedAt)}</td>
      </tr>`,
    )
    .join('');

  const questionRows = data.questions
    .map(
      (row) => `<tr>
        <td>${row.order + 1}</td>
        <td>${escapeHtml(row.questionId)}</td>
        <td>${row.attempts}</td>
        <td>${row.correct}</td>
        <td>${escapeHtml(row.correctRate)}</td>
        <td>${escapeHtml(row.averageAwarded)} / ${escapeHtml(row.averageMax)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #1f2937; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  h2 { font-size: 15px; margin-top: 24px; }
  table { border-collapse: collapse; width: 100%; margin-top: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; }
  th { background: #eef2f7; }
</style>
</head>
<body>
  <h1>Exam report: ${escapeHtml(data.summary.title)}</h1>
  <p>Generated ${escapeHtml(new Date().toISOString())}</p>
  <h2>Summary</h2>
  <table><tbody>${summaryRows}</tbody></table>
  <h2>Student results</h2>
  <table>
    <thead><tr><th>Student</th><th>Score</th><th>Percentage</th><th>Result</th><th>Graded at</th></tr></thead>
    <tbody>${studentRows || '<tr><td colspan="5">No graded attempts match the filters.</td></tr>'}</tbody>
  </table>
  <h2>Question analysis</h2>
  <table>
    <thead><tr><th>Order</th><th>Question ID</th><th>Attempts</th><th>Correct</th><th>Correct rate</th><th>Average awarded</th></tr></thead>
    <tbody>${questionRows || '<tr><td colspan="6">No question data available.</td></tr>'}</tbody>
  </table>
</body>
</html>`;
}
