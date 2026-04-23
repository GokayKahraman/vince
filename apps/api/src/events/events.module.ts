import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DmConversationUpdatedListener } from './dm-conversation-updated.listener';
import { DmMessageCreatedListener } from './dm-message-created.listener';
import { EventsGateway } from './events.gateway';
import { FriendRequestCreatedListener } from './friend-request-created.listener';
import { FriendRequestResolvedListener } from './friend-request-resolved.listener';
import { MessageCreatedListener } from './message-created.listener';
import { DmsModule } from '../dms/dms.module';
import { FriendsModule } from '../friends/friends.module';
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
    DmsModule,
    FriendsModule,
  ],
  providers: [
    EventsGateway,
    MessageCreatedListener,
    FriendRequestCreatedListener,
    FriendRequestResolvedListener,
    DmMessageCreatedListener,
    DmConversationUpdatedListener,
  ],
})
export class EventsModule {}
