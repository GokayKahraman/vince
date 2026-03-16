import { PrismaPg } from '@prisma/adapter-pg';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(config: ConfigService) {
    const url = config.get<string>('DATABASE_URL');

    if (!url) {
      throw new Error(
        'DATABASE_URL is not set. Please configure it in your environment.',
      );
    }

    super({ adapter: new PrismaPg({ connectionString: url }) });
  }

  async onModuleInit() {
    try {
      await this.$connect();
    } catch {
      this.logger.warn(
        'Database connection failed. Check DATABASE_URL and ensure PostgreSQL is running. API will start but DB operations will fail.',
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
