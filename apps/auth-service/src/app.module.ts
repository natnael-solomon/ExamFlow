import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from '@exam/service-kit';
import { HealthController } from './health.controller';
import { InternalUsersController } from './internal-users.controller';
import { UsersController } from './users.controller';
import { AUTH_INSTANCE, createAuth } from './auth';
import { PrismaService } from './prisma.service';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, UsersController, InternalUsersController],
  providers: [
    PrismaService,
    {
      provide: AUTH_INSTANCE,
      inject: [PrismaService, ConfigService],
      useFactory: (prisma: PrismaService, config: ConfigService) => {
        const baseUrl = config.get<string>('BETTER_AUTH_URL', 'http://localhost:8080');
        const secret = config.get<string>('BETTER_AUTH_SECRET');
        if (!secret) {
          throw new Error('BETTER_AUTH_SECRET must be set');
        }
        const trustedOrigins = config
          .get<string>('TRUSTED_ORIGINS', 'http://localhost:8080,http://localhost:5173')
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean);
        return createAuth(prisma, {
          baseUrl,
          issuer: config.get<string>('AUTH_ISSUER', baseUrl),
          trustedOrigins,
          secret,
        });
      },
    },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
  exports: [AUTH_INSTANCE],
})
export class AppModule {}
