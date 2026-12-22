import { Controller, Get, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import { Roles } from '@exam/service-kit';
import type {
  ExamSummaryDto,
  QuestionAnalysisRowDto,
  StudentResultRowDto,
} from '@exam/contracts';
import {
  ExportReportQueryDto,
  ReportRangeQueryDto,
  StudentResultsQueryDto,
} from './report.dto';
import { ReportsService } from './reports.service';

interface DownloadResponse {
  setHeader(name: string, value: string): void;
  send(body: Buffer): void;
}

@Roles('instructor')
@Controller('api/reports/exams')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get(':examId/summary')
  getSummary(
    @Param('examId', new ParseUUIDPipe()) examId: string,
    @Query() query: ReportRangeQueryDto,
  ): Promise<ExamSummaryDto> {
    return this.reports.getSummary(examId, query);
  }

  @Get(':examId/students')
  getStudentRows(
    @Param('examId', new ParseUUIDPipe()) examId: string,
    @Query() query: StudentResultsQueryDto,
  ): Promise<StudentResultRowDto[]> {
    return this.reports.getStudentRows(examId, query);
  }

  @Get(':examId/questions')
  getQuestionAnalysis(
    @Param('examId', new ParseUUIDPipe()) examId: string,
    @Query() query: ReportRangeQueryDto,
  ): Promise<QuestionAnalysisRowDto[]> {
    return this.reports.getQuestionAnalysis(examId, query);
  }

  @Get(':examId/export')
  async exportReport(
    @Param('examId', new ParseUUIDPipe()) examId: string,
    @Query() query: ExportReportQueryDto,
    @Res() response: DownloadResponse,
  ): Promise<void> {
    const file = await this.reports.exportReport(examId, query);
    response.setHeader('Content-Type', file.contentType);
    response.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    response.send(file.buffer);
  }
}
