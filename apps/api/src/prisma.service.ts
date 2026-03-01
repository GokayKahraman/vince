import { PrismaPg } from '@prisma/adapter-pg';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client';

const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/vince';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const url = config.get<string>('DATABASE_URL') ?? DEFAULT_DATABASE_URL;
    super({ adapter: new PrismaPg({ connectionString: url }) });
  }

  async onModuleInit() {
    // #region agent log
    try {
      await this.$connect();
      fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'dcbd66' },
        body: JSON.stringify({
          sessionId: 'dcbd66',
          location: 'prisma.service.ts:onModuleInit',
          message: 'DB connect ok',
          data: { connected: true },
          timestamp: Date.now(),
          hypothesisId: 'H3_H5',
        }),
      }).catch(() => {});
    } catch (err) {
      const e = err as Error;
      fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'dcbd66' },
        body: JSON.stringify({
          sessionId: 'dcbd66',
          location: 'prisma.service.ts:onModuleInit',
          message: 'DB connect failed',
          data: { name: e?.name, message: e?.message },
          timestamp: Date.now(),
          hypothesisId: 'H5',
        }),
      }).catch(() => {});
      this.logger.warn(
        'Database connection failed. Set DATABASE_URL in .env and ensure PostgreSQL is running. API will start but DB operations will fail.',
      );
    }
    // #endregion
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
