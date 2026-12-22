import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '@exam/service-kit';
import { AuthClient } from './auth.client';
import { HealthController } from './health.controller';
import { MailerService } from './notifications/mailer.service';
import { NotificationsConsumer } from './notifications/notifications.consumer';
import { NotificationsController } from './notifications/notifications.controller';
import { NotificationsService } from './notifications/notifications.service';
import { PrismaService } from './prisma.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, NotificationsController],
  providers: [
    PrismaService,
    AuthClient,
    MailerService,
    NotificationsService,
    NotificationsConsumer,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
