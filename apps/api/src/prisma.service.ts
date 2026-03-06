import { PrismaPg } from '@prisma/adapter-pg';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '../generated/prisma/client';

const DEFAULT_DATABASE_URL =
  'postgresql://postgres:postgres@localhost:5432/vince';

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
    try {
      await this.$connect();
    } catch {
      this.logger.warn(
        'Database connection failed. Set DATABASE_URL in .env and ensure PostgreSQL is running. API will start but DB operations will fail.',
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
