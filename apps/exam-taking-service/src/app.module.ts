import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventPublisher, JwtAuthGuard } from '@exam/service-kit';
import { HealthController } from './health.controller';
import { AttemptsController } from './attempts/attempts.controller';
import { AttemptsService } from './attempts/attempts.service';
import { PrismaService } from './prisma.service';
import { SchedulerClient } from './scheduler.client';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, AttemptsController],
  providers: [
    PrismaService,
    SchedulerClient,
    EventPublisher,
    AttemptsService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
