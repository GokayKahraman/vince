import { join } from 'path';
import type { Response } from 'express';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ServeStaticModule } from '@nestjs/serve-static';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { DmsModule } from './dms/dms.module';
import { EventsModule } from './events/events.module';
import { FriendsModule } from './friends/friends.module';
import { InvitesModule } from './invites/invites.module';
import { MessagesModule } from './messages/messages.module';
import { PresenceModule } from './presence/presence.module';
import { PrismaModule } from './prisma.module';
import { ServersModule } from './servers/servers.module';
import { UsersModule } from './users/users.module';

// Media types the web client renders inline; everything else is downloaded.
const INLINE_UPLOAD_EXT =
  /\.(png|jpe?g|gif|webp|avif|mp4|webm|mov|ogv|mp3|ogg|wav|weba|m4a)$/i;

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', '..', 'uploads'),
      serveRoot: '/uploads',
      serveStaticOptions: {
        index: false,
        setHeaders: (res: Response, filePath: string) => {
          // User uploads must never execute in the API origin.
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; sandbox",
          );
          if (!INLINE_UPLOAD_EXT.test(filePath)) {
            res.setHeader('Content-Disposition', 'attachment');
          }
        },
      },
    }),
    PresenceModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    FriendsModule,
    DmsModule,
    InvitesModule,
    ServersModule,
    MessagesModule,
    EventsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
