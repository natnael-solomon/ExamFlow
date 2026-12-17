import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '@exam/service-kit';
import type { AuthenticatedUser, ExamDto } from '@exam/contracts';
import { ListExamsQueryDto, ExamInputDto, ExamUpdateDto } from './exam.dto';
import { ExamsService } from './exams.service';

@Controller('api/exams')
export class ExamsController {
  constructor(private readonly exams: ExamsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ListExamsQueryDto): Promise<ExamDto[]> {
    return this.exams.list(user, query);
  }

  @Roles('instructor')
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: ExamInputDto): Promise<ExamDto> {
    return this.exams.create(user, body);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string): Promise<ExamDto> {
    return this.exams.get(user, id);
  }

  @Roles('instructor')
  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ExamUpdateDto,
  ): Promise<ExamDto> {
    return this.exams.update(user, id, body);
  }

  @Roles('instructor')
  @Post(':id/publish')
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ExamDto> {
    return this.exams.publish(user, id);
  }

  @Roles('instructor')
  @Post(':id/close')
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ExamDto> {
    return this.exams.close(user, id);
  }
}
