import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ServerMemberRole } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma.service';

function generateInviteCode(): string {
  return randomBytes(6).toString('base64url');
}

@Injectable()
export class InvitesService {
  constructor(private readonly prisma: PrismaService) {}

  async createInvite(serverId: string, userId: string) {
    const member = await this.prisma.serverMember.findUnique({
      where: { serverId_userId: { serverId, userId } },
    });
    if (!member) throw new ForbiddenException('Not a member of this server');

    const code = generateInviteCode();
    await this.prisma.serverInvite.create({
      data: { code, serverId, createdById: userId },
    });
    return { code };
  }

  async findInviteByCode(code: string) {
    const invite = await this.prisma.serverInvite.findUnique({
      where: { code },
      include: { server: { select: { id: true, name: true, imageUrl: true } } },
    });
    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.expiresAt && invite.expiresAt < new Date()) {
      throw new BadRequestException('Invite has expired');
    }
    return {
      serverId: invite.server.id,
      serverName: invite.server.name,
      imageUrl: invite.server.imageUrl ?? undefined,
    };
  }

  async joinByCode(code: string, userId: string) {
    const invite = await this.prisma.serverInvite.findUnique({
      where: { code },
      include: { server: true },
    });
    if (!invite) throw new NotFoundException('Invite not found');
    if (invite.expiresAt && invite.expiresAt < new Date()) {
      throw new BadRequestException('Invite has expired');
    }

    const existing = await this.prisma.serverMember.findUnique({
      where: { serverId_userId: { serverId: invite.serverId, userId } },
    });
    if (existing) {
      return this.prisma.server.findUnique({
        where: { id: invite.serverId },
        include: { channels: true },
      });
    }

    await this.prisma.serverMember.create({
      data: {
        serverId: invite.serverId,
        userId,
        role: ServerMemberRole.MEMBER,
      },
    });
    return this.prisma.server.findUnique({
      where: { id: invite.serverId },
      include: { channels: true },
    });
  }
}
