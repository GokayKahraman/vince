import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ServerMemberRole } from '../../generated/prisma/enums';
import { PrismaService } from '../prisma.service';
import { ChannelsService } from '../servers/channels.service';

const AUTHOR_SELECT = {
  id: true,
  username: true,
  avatarUrl: true,
} as const;

const MESSAGE_INCLUDE = {
  author: { select: AUTHOR_SELECT },
  attachments: {
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      mimeType: true,
      url: true,
    },
  },
} as const;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly channelsService: ChannelsService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async create(
    channelId: string,
    userId: string,
    content: string,
    files?: Express.Multer.File[],
  ) {
    await this.channelsService.findOne(channelId, userId);

    const attachmentData =
      files?.map((f) => ({
        fileName: f.originalname,
        fileSize: f.size,
        mimeType: f.mimetype,
        url: `/uploads/${f.filename}`,
      })) ?? [];

    const message = await this.prisma.message.create({
      data: {
        channelId,
        authorId: userId,
        content,
        ...(attachmentData.length > 0 && {
          attachments: { create: attachmentData },
        }),
      },
      include: MESSAGE_INCLUDE,
    });
    this.eventEmitter.emit('message.created', message);
    return message;
  }

  async findAll(
    channelId: string,
    userId: string,
    options: { limit?: number; cursor?: string } = {},
  ) {
    await this.channelsService.findOne(channelId, userId);
    const limit = Math.min(options.limit ?? 50, 100);
    const cursor = options.cursor ? { id: options.cursor } : undefined;
    const messages = await this.prisma.message.findMany({
      where: { channelId },
      take: limit + 1,
      ...(cursor && { cursor, skip: 1 }),
      orderBy: { createdAt: 'desc' },
      include: MESSAGE_INCLUDE,
    });
    const hasMore = messages.length > limit;
    const items = hasMore ? messages.slice(0, limit) : messages;
    const nextCursor = hasMore ? items[items.length - 1]!.id : undefined;
    return { items, nextCursor, hasMore };
  }

  async findOne(messageId: string, userId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: {
        ...MESSAGE_INCLUDE,
        channel: { select: { serverId: true } },
      },
    });
    if (!message) throw new NotFoundException('Message not found');
    await this.channelsService.findOne(message.channelId, userId);
    return message;
  }

  async update(messageId: string, userId: string, content: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    await this.channelsService.findOne(message.channelId, userId);
    if (message.authorId !== userId) {
      const member = await this.prisma.serverMember.findUnique({
        where: {
          serverId_userId: {
            serverId: message.channel.serverId,
            userId,
          },
        },
      });
      const canEdit =
        member?.role === ServerMemberRole.OWNER ||
        member?.role === ServerMemberRole.ADMIN;
      if (!canEdit) throw new ForbiddenException('Cannot edit this message');
    }
    return this.prisma.message.update({
      where: { id: messageId },
      data: { content },
      include: MESSAGE_INCLUDE,
    });
  }

  async remove(messageId: string, userId: string) {
    const message = await this.prisma.message.findUnique({
      where: { id: messageId },
      include: { channel: true },
    });
    if (!message) throw new NotFoundException('Message not found');
    await this.channelsService.findOne(message.channelId, userId);
    if (message.authorId !== userId) {
      const member = await this.prisma.serverMember.findUnique({
        where: {
          serverId_userId: {
            serverId: message.channel.serverId,
            userId,
          },
        },
      });
      const canDelete =
        member?.role === ServerMemberRole.OWNER ||
        member?.role === ServerMemberRole.ADMIN;
      if (!canDelete)
        throw new ForbiddenException('Cannot delete this message');
    }
    await this.prisma.message.delete({ where: { id: messageId } });
    return { success: true };
  }
}
