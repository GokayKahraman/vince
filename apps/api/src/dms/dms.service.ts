import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma.service';

const DM_MESSAGE_INCLUDE = {
  author: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
    },
  },
} as const;

@Injectable()
export class DmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getOrCreateConversation(userId: string, targetUserId: string) {
    if (userId === targetUserId) {
      throw new BadRequestException('Cannot create DM with yourself');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, avatarUrl: true },
    });
    if (!target) throw new NotFoundException('User not found');

    const existing = await this.prisma.dmConversation.findFirst({
      where: {
        participants: {
          every: {
            userId: { in: [userId, targetUserId] },
          },
        },
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: targetUserId } } },
        ],
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, avatarUrl: true } },
          },
        },
      },
    });

    if (existing && existing.participants.length === 2) {
      return this.mapConversationForUser(existing, userId);
    }

    const conversation = await this.prisma.dmConversation.create({
      data: {
        participants: {
          create: [{ userId }, { userId: targetUserId }],
        },
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, avatarUrl: true } },
          },
        },
      },
    });

    return this.mapConversationForUser(conversation, userId);
  }

  async listConversations(userId: string) {
    const conversations = await this.prisma.dmConversation.findMany({
      where: {
        participants: { some: { userId } },
      },
      include: {
        participants: {
          include: {
            user: { select: { id: true, username: true, avatarUrl: true } },
          },
        },
        messages: {
          include: DM_MESSAGE_INCLUDE,
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    return conversations.map((conversation) => {
      const base = this.mapConversationForUser(conversation, userId);
      return {
        ...base,
        lastMessage: conversation.messages[0] ?? null,
      };
    });
  }

  async listMessages(
    conversationId: string,
    userId: string,
    options: { limit?: number; cursor?: string } = {},
  ) {
    await this.ensureParticipant(conversationId, userId);

    const limit = Math.min(options.limit ?? 50, 100);
    const cursor = options.cursor ? { id: options.cursor } : undefined;

    const messages = await this.prisma.dmMessage.findMany({
      where: { conversationId },
      include: DM_MESSAGE_INCLUDE,
      take: limit + 1,
      ...(cursor ? { cursor, skip: 1 } : {}),
      orderBy: { createdAt: 'desc' },
    });

    const hasMore = messages.length > limit;
    const items = hasMore ? messages.slice(0, limit) : messages;
    const nextCursor = hasMore ? items[items.length - 1]?.id : undefined;

    return { items, hasMore, nextCursor };
  }

  async createMessage(conversationId: string, userId: string, content: string) {
    await this.ensureParticipant(conversationId, userId);
    const trimmed = content.trim();
    if (!trimmed) {
      throw new BadRequestException('Message cannot be empty');
    }

    const { message, participants } = await this.prisma.$transaction(async (tx) => {
      const message = await tx.dmMessage.create({
        data: {
          conversationId,
          authorId: userId,
          content: trimmed,
        },
        include: DM_MESSAGE_INCLUDE,
      });
      const conversation = await tx.dmConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: message.createdAt },
        include: {
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  avatarUrl: true,
                },
              },
            },
          },
        },
      });
      return { message, participants: conversation.participants };
    });

    const participantUserIds = participants.map((participant) => participant.userId);
    const notificationTargetUserIds = participantUserIds.filter((id) => id !== userId);

    this.eventEmitter.emit('dm.message.created', {
      message,
      targetUserIds: participantUserIds,
    });
    this.eventEmitter.emit('dm.conversation.updated', {
      conversationId,
      lastMessageAt: message.createdAt,
      participants: participants.map((participant) => participant.user),
      lastMessage: message,
      targetUserIds: participantUserIds,
    });
    return message;
  }

  async ensureParticipant(conversationId: string, userId: string) {
    const participant = await this.prisma.dmParticipant.findFirst({
      where: { conversationId, userId },
      select: { id: true },
    });
    if (!participant) {
      throw new ForbiddenException('Not a participant of this conversation');
    }
  }

  async isParticipant(conversationId: string, userId: string) {
    const participant = await this.prisma.dmParticipant.findFirst({
      where: { conversationId, userId },
      select: { id: true },
    });
    return Boolean(participant);
  }

  async hasParticipants(conversationId: string, userIds: string[]) {
    const participants = await this.prisma.dmParticipant.findMany({
      where: { conversationId, userId: { in: userIds } },
      select: { userId: true },
    });
    return userIds.every((id) => participants.some((p) => p.userId === id));
  }

  private mapConversationForUser(
    conversation: {
      id: string;
      lastMessageAt: Date;
      participants: { user: { id: string; username: string; avatarUrl: string | null } }[];
    },
    userId: string,
  ) {
    const peer =
      conversation.participants.find((p) => p.user.id !== userId)?.user ?? null;
    return {
      id: conversation.id,
      lastMessageAt: conversation.lastMessageAt,
      peer,
    };
  }
}
