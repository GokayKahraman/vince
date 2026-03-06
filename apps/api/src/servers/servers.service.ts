import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ServerMemberRole } from '../../generated/prisma/enums';
import { PresenceService } from '../presence/presence.service';
import { PrismaService } from '../prisma.service.js';

@Injectable()
export class ServersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenceService: PresenceService,
  ) {}

  async create(
    userId: string,
    data: { name: string; imageUrl?: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const server = await tx.server.create({
        data: {
          name: data.name,
          imageUrl: data.imageUrl,
          ownerId: userId,
        },
      });
      await tx.serverMember.create({
        data: {
          serverId: server.id,
          userId,
          role: ServerMemberRole.OWNER,
        },
      });
      await tx.channel.create({
        data: {
          serverId: server.id,
          name: 'general',
          type: 'TEXT',
        },
      });
      const withChannels = await tx.server.findUnique({
        where: { id: server.id },
        include: { channels: true },
      });
      return withChannels!;
    });
  }

  async findAllForUser(userId: string) {
    const members = await this.prisma.serverMember.findMany({
      where: { userId },
      include: {
        server: {
          include: {
            channels: true,
            _count: { select: { members: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
    return members.map((m) => ({
      ...m.server,
      role: m.role,
      memberCount: m.server._count.members,
    }));
  }

  async findOne(serverId: string, userId: string) {
    await this.ensureMember(serverId, userId);
    const server = await this.prisma.server.findUnique({
      where: { id: serverId },
      include: {
        channels: true,
        _count: { select: { members: true } },
      },
    });
    if (!server) throw new NotFoundException('Server not found');
    return server;
  }

  async update(
    serverId: string,
    userId: string,
    data: { name?: string; imageUrl?: string },
  ) {
    const member = await this.ensureMemberRole(serverId, userId, [
      ServerMemberRole.OWNER,
      ServerMemberRole.ADMIN,
    ]);
    await this.prisma.server.update({
      where: { id: serverId },
      data: {
        ...(data.name != null && { name: data.name }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
      },
    });
    return this.findOne(serverId, userId);
  }

  async remove(serverId: string, userId: string) {
    await this.ensureMemberRole(serverId, userId, [ServerMemberRole.OWNER]);
    await this.prisma.server.delete({ where: { id: serverId } });
    return { success: true };
  }

  async getMembers(serverId: string, userId: string) {
    await this.ensureMember(serverId, userId);
    const members = await this.prisma.serverMember.findMany({
      where: { serverId },
      include: {
        user: { select: { id: true, username: true, avatarUrl: true } },
      },
      orderBy: { joinedAt: 'asc' },
    });
    return members.map((m) => ({
      id: m.user.id,
      username: m.user.username,
      avatarUrl: m.user.avatarUrl,
      role: m.role,
      online: this.presenceService.isOnline(m.user.id),
    }));
  }

  async ensureMember(serverId: string, userId: string) {
    const member = await this.prisma.serverMember.findUnique({
      where: { serverId_userId: { serverId, userId } },
    });
    if (!member) throw new ForbiddenException('Not a member of this server');
    return member;
  }

  async ensureMemberRole(
    serverId: string,
    userId: string,
    roles: ServerMemberRole[],
  ) {
    const member = await this.ensureMember(serverId, userId);
    if (!roles.includes(member.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return member;
  }
}
