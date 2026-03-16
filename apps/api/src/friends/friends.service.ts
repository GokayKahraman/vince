import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PresenceService } from '../presence/presence.service';
import { PrismaService } from '../prisma.service';

function sortUserPair(a: string, b: string) {
  return a < b ? [a, b] as const : [b, a] as const;
}

@Injectable()
export class FriendsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly presenceService: PresenceService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listFriends(userId: string) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        OR: [{ userOneId: userId }, { userTwoId: userId }],
      },
      include: {
        userOne: { select: { id: true, username: true, avatarUrl: true } },
        userTwo: { select: { id: true, username: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return friendships.map((friendship) => {
      const friend =
        friendship.userOneId === userId ? friendship.userTwo : friendship.userOne;
      return {
        id: friend.id,
        username: friend.username,
        avatarUrl: friend.avatarUrl,
        online: this.presenceService.isOnline(friend.id),
        friendshipId: friendship.id,
        friendsSince: friendship.createdAt,
      };
    });
  }

  async listRequests(userId: string) {
    const [incoming, outgoing] = await Promise.all([
      this.prisma.friendRequest.findMany({
        where: { receiverId: userId, status: 'PENDING' },
        include: {
          sender: {
            select: { id: true, username: true, avatarUrl: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.friendRequest.findMany({
        where: { senderId: userId, status: 'PENDING' },
        include: {
          receiver: {
            select: { id: true, username: true, avatarUrl: true, email: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      incoming: incoming.map((request) => ({
        id: request.id,
        createdAt: request.createdAt,
        user: request.sender,
      })),
      outgoing: outgoing.map((request) => ({
        id: request.id,
        createdAt: request.createdAt,
        user: request.receiver,
      })),
    };
  }

  async sendRequest(userId: string, targetUserId: string) {
    if (userId === targetUserId) {
      throw new BadRequestException('You cannot add yourself');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, username: true, avatarUrl: true, email: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    const [userOneId, userTwoId] = sortUserPair(userId, targetUserId);
    const existingFriendship = await this.prisma.friendship.findUnique({
      where: { userOneId_userTwoId: { userOneId, userTwoId } },
    });
    if (existingFriendship) {
      throw new BadRequestException('Already friends');
    }

    const reverseRequest = await this.prisma.friendRequest.findUnique({
      where: {
        senderId_receiverId: { senderId: targetUserId, receiverId: userId },
      },
    });

    if (reverseRequest && reverseRequest.status === 'PENDING') {
      await this.acceptRequest(userId, reverseRequest.id);
      return { accepted: true, autoAccepted: true };
    }

    const current = await this.prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: userId, receiverId: targetUserId } },
    });
    if (current?.status === 'PENDING') {
      return { accepted: false, requestId: current.id, alreadyPending: true };
    }

    const request = current
      ? await this.prisma.friendRequest.update({
          where: { id: current.id },
          data: {
            status: 'PENDING',
            respondedAt: null,
          },
        })
      : await this.prisma.friendRequest.create({
          data: {
            senderId: userId,
            receiverId: targetUserId,
            status: 'PENDING',
          },
        });

    const sender = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, avatarUrl: true },
    });

    this.eventEmitter.emit('friend.request.created', {
      requestId: request.id,
      senderId: userId,
      receiverId: targetUserId,
      createdAt: request.createdAt,
      sender: sender ?? { id: userId, username: 'Unknown', avatarUrl: null },
    });

    return {
      accepted: false,
      requestId: request.id,
      alreadyPending: false,
      target,
    };
  }

  async acceptRequest(userId: string, requestId: string) {
    const request = await this.prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: { select: { id: true, username: true, avatarUrl: true } },
        receiver: { select: { id: true, username: true, avatarUrl: true } },
      },
    });
    if (!request || request.receiverId !== userId) {
      throw new NotFoundException('Friend request not found');
    }
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Friend request is not pending');
    }

    const [userOneId, userTwoId] = sortUserPair(request.senderId, request.receiverId);

    await this.prisma.$transaction(async (tx) => {
      await tx.friendRequest.update({
        where: { id: request.id },
        data: {
          status: 'ACCEPTED',
          respondedAt: new Date(),
        },
      });
      await tx.friendship.upsert({
        where: { userOneId_userTwoId: { userOneId, userTwoId } },
        create: { userOneId, userTwoId },
        update: {},
      });
    });

    this.eventEmitter.emit('friend.request.resolved', {
      requestId: request.id,
      status: 'ACCEPTED',
      senderId: request.senderId,
      receiverId: request.receiverId,
      sender: request.sender,
      receiver: request.receiver,
    });

    return { success: true };
  }

  async rejectRequest(userId: string, requestId: string) {
    const request = await this.prisma.friendRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: { select: { id: true, username: true, avatarUrl: true } },
        receiver: { select: { id: true, username: true, avatarUrl: true } },
      },
    });
    if (!request || request.receiverId !== userId) {
      throw new NotFoundException('Friend request not found');
    }
    if (request.status !== 'PENDING') {
      throw new BadRequestException('Friend request is not pending');
    }

    await this.prisma.friendRequest.update({
      where: { id: request.id },
      data: {
        status: 'REJECTED',
        respondedAt: new Date(),
      },
    });
    this.eventEmitter.emit('friend.request.resolved', {
      requestId: request.id,
      status: 'REJECTED',
      senderId: request.senderId,
      receiverId: request.receiverId,
      sender: request.sender,
      receiver: request.receiver,
    });
    return { success: true };
  }

  async areFriends(userA: string, userB: string) {
    const [userOneId, userTwoId] = sortUserPair(userA, userB);
    const friendship = await this.prisma.friendship.findUnique({
      where: { userOneId_userTwoId: { userOneId, userTwoId } },
      select: { id: true },
    });
    return Boolean(friendship);
  }
}
