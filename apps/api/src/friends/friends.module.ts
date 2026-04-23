import { Module } from '@nestjs/common';
import { PresenceModule } from '../presence/presence.module';
import { PrismaModule } from '../prisma.module';
import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';

@Module({
  imports: [PrismaModule, PresenceModule],
  controllers: [FriendsController],
  providers: [FriendsService],
  exports: [FriendsService],
})
export class FriendsModule {}
