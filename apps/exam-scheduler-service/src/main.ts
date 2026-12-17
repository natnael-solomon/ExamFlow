import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { configureApp } from '@exam/service-kit';
import { AppModule } from './app.module';
import { SERVICE_NAME } from './health.controller';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const config = app.get(ConfigService);
  const port = Number(config.get<string>('PORT', '3000'));
  await app.listen(port, '0.0.0.0');
  console.log(`[${SERVICE_NAME}] listening on :${port}`);
}

void bootstrap();
