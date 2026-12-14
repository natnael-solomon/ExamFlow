import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '@exam/service-kit';
import { HealthController } from './health.controller';
import { InternalQuestionsController } from './questions/internal-questions.controller';
import { QuestionsController } from './questions/questions.controller';
import { QuestionsService } from './questions/questions.service';
import { PrismaService } from './prisma.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, QuestionsController, InternalQuestionsController],
  providers: [PrismaService, QuestionsService, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
