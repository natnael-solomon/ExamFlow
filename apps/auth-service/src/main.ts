import 'reflect-metadata';
import express from 'express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { toNodeHandler } from 'better-auth/node';
import { configureApp } from '@exam/service-kit';
import { AppModule } from './app.module';
import { AUTH_INSTANCE, type Auth } from './auth';
import { SERVICE_NAME } from './health.controller';

async function bootstrap(): Promise<void> {
  // Body parsing is disabled here so Better Auth receives the raw request stream on /api/auth/*.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  const auth = app.get<Auth>(AUTH_INSTANCE);
  const authHandler = toNodeHandler(auth);

  app.use(
    (
      req: IncomingMessage & { path?: string },
      res: ServerResponse,
      next: (error?: unknown) => void,
    ) => {
      const path = req.path ?? (req.url ? new URL(req.url, 'http://localhost').pathname : '');
      if (path === '/api/auth' || path.startsWith('/api/auth/')) {
        void Promise.resolve(authHandler(req, res)).catch(next);
        return;
      }
      next();
    },
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  configureApp(app);

  const config = app.get(ConfigService);
  const port = Number(config.get<string>('PORT', '3000'));
  await app.listen(port, '0.0.0.0');
  console.log(`[${SERVICE_NAME}] listening on :${port}`);
}

void bootstrap();
