import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser, Roles } from '@exam/service-kit';
import type {
  AttemptDetailDto,
  AttemptSummaryDto,
  AuthenticatedUser,
} from '@exam/contracts';
import { AttemptsService } from './attempts.service';
import { SaveAnswerDto, StartAttemptDto, SubmitAttemptDto } from './attempt.dto';

@Controller('api/attempts')
export class AttemptsController {
  constructor(private readonly attempts: AttemptsService) {}

  @Roles('student')
  @Post()
  start(@CurrentUser() user: AuthenticatedUser, @Body() body: StartAttemptDto): Promise<AttemptDetailDto> {
    return this.attempts.start(user, body);
  }

  @Roles('student')
  @Get('mine')
  listMine(@CurrentUser() user: AuthenticatedUser): Promise<AttemptSummaryDto[]> {
    return this.attempts.listMine(user);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<AttemptDetailDto> {
    return this.attempts.get(user, id);
  }

  @Roles('student')
  @Put(':id/answers/:questionId')
  saveAnswer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('questionId', new ParseUUIDPipe()) questionId: string,
    @Body() body: SaveAnswerDto,
  ): Promise<{ questionId: string; savedSeq: number; savedAt: string }> {
    return this.attempts.saveAnswer(user, id, questionId, body);
  }

  @Roles('student')
  @Post(':id/submit')
  @HttpCode(HttpStatus.OK)
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: SubmitAttemptDto,
  ): Promise<{ attemptId: string; status: 'IN_PROGRESS' | 'SUBMITTED'; submittedAt: string }> {
    return this.attempts.submit(user, id, body ?? {});
  }
}
