import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { AppModule } from './app.module';
import { PrismaExceptionFilter } from './common/prisma-exception.filter';

// #region agent log
const DEBUG_LOG = (message: string, data: Record<string, unknown>) => {
  fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'dcbd66' },
    body: JSON.stringify({
      sessionId: 'dcbd66',
      location: 'main.ts:bootstrap',
      message,
      data,
      timestamp: Date.now(),
      hypothesisId: 'H2_H5',
    }),
  }).catch(() => {});
};
// #endregion

async function bootstrap() {
  try {
    DEBUG_LOG('bootstrap start', { hasEnv: !!process.env.DATABASE_URL });
    const app = await NestFactory.create(AppModule);
    app.useGlobalFilters(new PrismaExceptionFilter());
    app.enableCors({ origin: true, credentials: true });
    app.useWebSocketAdapter(new IoAdapter(app));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: false,
        transform: true,
      }),
    );
    const port = process.env.PORT ?? 3000;
    await app.listen(port, '0.0.0.0');
    DEBUG_LOG('listen success', { port });
    console.log(`API listening on http://0.0.0.0:${port}`);
  } catch (err) {
    const e = err as Error;
    DEBUG_LOG('bootstrap failed', {
      name: e?.name,
      message: e?.message,
      stack: e?.stack?.slice(0, 500),
    });
    console.error('Bootstrap failed:', e);
    throw err;
  }
}
bootstrap();
