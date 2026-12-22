import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '@exam/service-kit';
import { HealthController } from './health.controller';
import { PrismaService } from './prisma.service';
import { ReportConsumer } from './reports/report.consumer';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, ReportsController],
  providers: [PrismaService, ReportsService, ReportConsumer, { provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
