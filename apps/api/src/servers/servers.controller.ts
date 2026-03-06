import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InvitesService } from '../invites/invites.service';
import { ChannelsService } from './channels.service';
import { CreateChannelDto } from './dto/create-channel.dto';
import { CreateServerDto } from './dto/create-server.dto';
import { UpdateServerDto } from './dto/update-server.dto';
import { ServersService } from './servers.service';

@Controller('servers')
@UseGuards(JwtAuthGuard)
export class ServersController {
  constructor(
    private readonly serversService: ServersService,
    private readonly channelsService: ChannelsService,
    private readonly invitesService: InvitesService,
  ) {}

  @Post()
  create(
    @AuthUser() user: { id: string },
    @Body() dto: CreateServerDto,
  ) {
    return this.serversService.create(user.id, {
      name: dto.name,
      imageUrl: dto.imageUrl,
    });
  }

  @Get()
  findAll(@AuthUser() user: { id: string }) {
    return this.serversService.findAllForUser(user.id);
  }

  @Post(':serverId/invites')
  createInvite(
    @Param('serverId') serverId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.invitesService.createInvite(serverId, user.id);
  }

  @Get(':serverId/members')
  getMembers(
    @Param('serverId') serverId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.serversService.getMembers(serverId, user.id);
  }

  @Get(':serverId/channels')
  getChannels(
    @Param('serverId') serverId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.channelsService.findAll(serverId, user.id);
  }

  @Post(':serverId/channels')
  createChannel(
    @Param('serverId') serverId: string,
    @AuthUser() user: { id: string },
    @Body() dto: CreateChannelDto,
  ) {
    return this.channelsService.create(serverId, user.id, {
      name: dto.name,
      type: dto.type,
    });
  }

  @Get(':id')
  findOne(
    @Param('id') serverId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.serversService.findOne(serverId, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') serverId: string,
    @AuthUser() user: { id: string },
    @Body() dto: UpdateServerDto,
  ) {
    return this.serversService.update(serverId, user.id, {
      name: dto.name,
      imageUrl: dto.imageUrl,
    });
  }

  @Delete(':id')
  remove(
    @Param('id') serverId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.serversService.remove(serverId, user.id);
  }
}
