import {
  BadRequestException,
  Injectable,
  NotFoundException,
  NotImplementedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ResultProjection } from '../../generated/prisma';
import type {
  ExamSummaryDto,
  QuestionAnalysisRowDto,
  QuestionResultSnapshot,
  StudentResultRowDto,
} from '@exam/contracts';
import { PrismaService } from '../prisma.service';
import type { ExportReportQueryDto, ReportRangeQueryDto, StudentResultsQueryDto } from './report.dto';
import { buildPdfHtml, buildXlsxReport } from './report.export';
import {
  filterResults,
  questionAnalysis,
  summarize,
  toStudentRows,
  type RangeFilter,
  type ResultRecord,
  type StudentFilter,
} from './report.logic';

export interface ReportDownload {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

function parseDateRange(query: ReportRangeQueryDto): RangeFilter {
  const parse = (value: string | undefined, name: string): Date | undefined => {
    if (!value) {
      return undefined;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(`${name} must be a valid ISO-8601 date-time`);
    }
    return date;
  };
  const from = parse(query.from, 'from');
  const to = parse(query.to, 'to');
  if (from && to && from.getTime() > to.getTime()) {
    throw new BadRequestException('from must not be after to');
  }
  return { from, to };
}

function toResultRecord(row: ResultProjection): ResultRecord {
  const perQuestion = Array.isArray(row.perQuestion) ? (row.perQuestion as unknown as QuestionResultSnapshot[]) : [];
  return {
    attemptId: row.attemptId,
    examId: row.examId,
    studentId: row.studentId,
    studentName: row.studentName,
    score: row.score,
    maxScore: row.maxScore,
    percentage: row.percentage,
    passed: row.passed,
    submittedAt: row.submittedAt,
    gradedAt: row.gradedAt,
    perQuestion,
  };
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getSummary(examId: string, query: ReportRangeQueryDto): Promise<ExamSummaryDto> {
    const exam = await this.findExam(examId);
    const results = filterResults(await this.loadResults(examId), parseDateRange(query));
    return summarize(exam.examId, exam.title, results);
  }

  async getStudentRows(examId: string, query: StudentResultsQueryDto): Promise<StudentResultRowDto[]> {
    await this.findExam(examId);
    const filter: StudentFilter = {
      ...parseDateRange(query),
      status: query.status,
      search: query.search,
    };
    const results = filterResults(await this.loadResults(examId), filter);
    return toStudentRows(results);
  }

  async getQuestionAnalysis(examId: string, query: ReportRangeQueryDto): Promise<QuestionAnalysisRowDto[]> {
    await this.findExam(examId);
    const results = filterResults(await this.loadResults(examId), parseDateRange(query));
    return questionAnalysis(results);
  }

  async exportReport(examId: string, query: ExportReportQueryDto): Promise<ReportDownload> {
    const exam = await this.findExam(examId);
    const format = query.format ?? 'xlsx';
    if (format === 'pdf' && this.config.get<string>('REPORT_PDF_ENABLED', 'false') !== 'true') {
      throw new NotImplementedException(
        'PDF export is disabled. Set REPORT_PDF_ENABLED=true and start the optional pdf profile (Gotenberg).',
      );
    }

    const range = parseDateRange(query);
    const results = await this.loadResults(examId);
    const rangeFiltered = filterResults(results, range);
    const studentFiltered = filterResults(results, {
      ...range,
      status: query.status,
      search: query.search,
    });
    const data = {
      summary: summarize(exam.examId, exam.title, rangeFiltered),
      rows: toStudentRows(studentFiltered),
      questions: questionAnalysis(rangeFiltered),
    };
    const safeId = examId.replace(/[^a-zA-Z0-9-]/g, '');

    if (format === 'pdf') {
      return {
        buffer: await this.renderPdf(buildPdfHtml(data)),
        contentType: 'application/pdf',
        filename: `exam-${safeId}-report.pdf`,
      };
    }
    return {
      buffer: await buildXlsxReport(data),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `exam-${safeId}-report.xlsx`,
    };
  }

  private async renderPdf(html: string): Promise<Buffer> {
    const baseUrl = this.config.get<string>('GOTENBERG_URL', 'http://gotenberg:3000');
    const form = new FormData();
    form.append('files', new Blob([html], { type: 'text/html' }), 'index.html');
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/forms/chromium/convert/html`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new ServiceUnavailableException('PDF rendering service is unavailable');
    }
    if (!response.ok) {
      throw new ServiceUnavailableException('PDF rendering service returned an error');
    }
    return Buffer.from(await response.arrayBuffer());
  }

  private async findExam(examId: string) {
    const exam = await this.prisma.examProjection.findUnique({ where: { examId } });
    if (!exam) {
      throw new NotFoundException('Exam report not found');
    }
    return exam;
  }

  private async loadResults(examId: string): Promise<ResultRecord[]> {
    const rows = await this.prisma.resultProjection.findMany({
      where: { examId },
      orderBy: { gradedAt: 'asc' },
    });
    return rows.map(toResultRecord);
  }
}
