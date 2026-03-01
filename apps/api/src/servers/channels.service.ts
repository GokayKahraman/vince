import { Injectable, NotFoundException } from '@nestjs/common';
import { ChannelType, ServerMemberRole } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma.service';
import { ServersService } from './servers.service';

@Injectable()
export class ChannelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly serversService: ServersService,
  ) {}

  async findAll(serverId: string, userId: string) {
    await this.serversService.ensureMember(serverId, userId);
    return this.prisma.channel.findMany({
      where: { serverId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(
    serverId: string,
    userId: string,
    data: { name: string; type?: ChannelType },
  ) {
    await this.serversService.ensureMemberRole(serverId, userId, [
      ServerMemberRole.OWNER,
      ServerMemberRole.ADMIN,
    ]);
    return this.prisma.channel.create({
      data: {
        serverId,
        name: data.name,
        type: data.type ?? 'TEXT',
      },
    });
  }

  async findOne(channelId: string, userId: string) {
    const channel = await this.prisma.channel.findUnique({
      where: { id: channelId },
      include: { server: true },
    });
    if (!channel) throw new NotFoundException('Channel not found');
    await this.serversService.ensureMember(channel.serverId, userId);
    return channel;
  }

  async update(
    channelId: string,
    userId: string,
    data: { name?: string; type?: ChannelType },
  ) {
    const channel = await this.findOne(channelId, userId);
    await this.serversService.ensureMemberRole(channel.serverId, userId, [
      ServerMemberRole.OWNER,
      ServerMemberRole.ADMIN,
    ]);
    return this.prisma.channel.update({
      where: { id: channelId },
      data: {
        ...(data.name != null && { name: data.name }),
        ...(data.type != null && { type: data.type }),
      },
    });
  }

  async remove(channelId: string, userId: string) {
    const channel = await this.findOne(channelId, userId);
    await this.serversService.ensureMemberRole(channel.serverId, userId, [
      ServerMemberRole.OWNER,
      ServerMemberRole.ADMIN,
    ]);
    await this.prisma.channel.delete({ where: { id: channelId } });
    return { success: true };
  }

  async getServerIdByChannelId(channelId: string): Promise<string> {
    const ch = await this.prisma.channel.findUnique({
      where: { id: channelId },
      select: { serverId: true },
    });
    if (!ch) throw new NotFoundException('Channel not found');
    return ch.serverId;
  }
}
