import { Body, Controller, Post } from '@nestjs/common';
import { Public } from '@exam/service-kit';
import type { QuestionDto } from '@exam/contracts';
import { QuestionsService } from './questions.service';
import { QuestionBatchDto } from './question.dto';

/** Internal batch lookup used by exam-scheduler-service to freeze question snapshots. */
@Public()
@Controller('internal/questions')
export class InternalQuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Post('batch')
  findBatch(@Body() body: QuestionBatchDto): Promise<QuestionDto[]> {
    return this.questions.findByIds(body.ids);
  }
}
