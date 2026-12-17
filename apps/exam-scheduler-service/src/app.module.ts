import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventPublisher, JwtAuthGuard } from '@exam/service-kit';
import { HealthController } from './health.controller';
import { ExamsController } from './exams/exams.controller';
import { InternalExamsController } from './exams/internal-exams.controller';
import { ExamsService } from './exams/exams.service';
import { PrismaService } from './prisma.service';
import { QuestionBankClient } from './question-bank.client';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, ExamsController, InternalExamsController],
  providers: [
    PrismaService,
    QuestionBankClient,
    EventPublisher,
    ExamsService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
