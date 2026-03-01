import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventsGateway } from './events.gateway';
import { MessageCreatedListener } from './message-created.listener';
import { MessagesModule } from '../messages/messages.module';
import { PrismaModule } from '../prisma.module';
import { ServersModule } from '../servers/servers.module';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') ?? 'dev-secret-change-in-production',
        signOptions: { expiresIn: '7d' },
      }),
      inject: [ConfigService],
    }),
    PrismaModule,
    ServersModule,
    MessagesModule,
  ],
  providers: [EventsGateway, MessageCreatedListener],
})
export class EventsModule {}
