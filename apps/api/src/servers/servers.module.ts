import { Module } from '@nestjs/common';
import { InvitesModule } from '../invites/invites.module';
import { ChannelsController } from './channels.controller';
import { ChannelsService } from './channels.service';
import { ServersController } from './servers.controller';
import { ServersService } from './servers.service';

@Module({
  imports: [InvitesModule],
  controllers: [ServersController, ChannelsController],
  providers: [ServersService, ChannelsService],
  exports: [ServersService, ChannelsService],
})
export class ServersModule {}
