import { Controller, Get, Param, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { Public } from '@exam/service-kit';
import type { ExamSnapshot } from '@exam/contracts';
import { ExamsService } from './exams.service';

/**
 * Internal answer-key snapshots. Never routed through the nginx gateway; only trusted
 * services on the compose network (exam-taking and auto-grading) call these endpoints.
 */
@Public()
@Controller('internal/exams')
export class InternalExamsController {
  constructor(private readonly exams: ExamsService) {}

  @Get(':examId/current-snapshot')
  getCurrent(@Param('examId', new ParseUUIDPipe()) examId: string): Promise<ExamSnapshot> {
    return this.exams.getCurrentSnapshot(examId);
  }

  @Get(':examId/versions/:version/snapshot')
  getVersion(
    @Param('examId', new ParseUUIDPipe()) examId: string,
    @Param('version', ParseIntPipe) version: number,
  ): Promise<ExamSnapshot> {
    return this.exams.getVersionSnapshot(examId, version);
  }
}
