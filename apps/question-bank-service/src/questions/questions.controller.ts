import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '@exam/service-kit';
import type { AuthenticatedUser, QuestionDto } from '@exam/contracts';
import { QuestionsService } from './questions.service';
import { ListQuestionsQueryDto, QuestionInputDto } from './question.dto';

@Roles('instructor')
@Controller('api/questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  list(@Query() query: ListQuestionsQueryDto): Promise<QuestionDto[]> {
    return this.questions.list(query);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() body: QuestionInputDto): Promise<QuestionDto> {
    return this.questions.create(user.id, body);
  }

  @Get(':id')
  get(@Param('id', new ParseUUIDPipe()) id: string): Promise<QuestionDto> {
    return this.questions.get(id);
  }

  @Put(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: QuestionInputDto,
  ): Promise<QuestionDto> {
    return this.questions.update(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    await this.questions.remove(id);
  }
}
