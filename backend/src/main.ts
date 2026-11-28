import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { PgExceptionFilter } from './common/pg-exception.filter';

async function bootstrap() {
  // rawBody: true is needed to verify the Stripe webhook signature
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const frontend = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/$/, '');
  app.enableCors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173', frontend] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new PgExceptionFilter());
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();