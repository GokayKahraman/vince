import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import { ChannelType } from '../../generated/prisma/enums';
import { ChannelsService } from '../servers/channels.service';
import { MessagesService } from '../messages/messages.service';
import { PrismaService } from '../prisma.service';

const CHANNEL_ROOM = (channelId: string) => `channel:${channelId}`;
const USER_ROOM = (userId: string) => `user:${userId}`;

@WebSocketGateway({
  cors: { origin: true },
  namespace: '/',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(EventsGateway.name);
  private readonly voiceChannelMembers = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly channelsService: ChannelsService,
    private readonly messagesService: MessagesService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ??
        (client.handshake.headers.authorization as string)?.replace(
          /^Bearer\s+/i,
          '',
        );
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      const userId = payload.sub;
      (client.data as { userId: string }).userId = userId;
      await client.join(USER_ROOM(userId));
      this.logger.debug(`Client connected: ${client.id} user=${userId}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = (client.data as { userId?: string }).userId;
    if (userId) {
      for (const [channelId, members] of this.voiceChannelMembers.entries()) {
        if (members.has(userId)) {
          members.delete(userId);
          if (members.size === 0) this.voiceChannelMembers.delete(channelId);
          this.server
            .to(CHANNEL_ROOM(channelId))
            .emit('voice:left', { channelId, userId });
        }
      }
    }
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('channel:join')
  async handleChannelJoin(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    try {
      await this.channelsService.findOne(payload.channelId, userId);
      await client.join(CHANNEL_ROOM(payload.channelId));
    } catch {
      // ignore: not a member or invalid channel
    }
  }

  @SubscribeMessage('channel:leave')
  async handleChannelLeave(client: Socket, payload: { channelId: string }) {
    if (payload?.channelId) {
      await client.leave(CHANNEL_ROOM(payload.channelId));
    }
  }

  @SubscribeMessage('message:send')
  async handleMessageSend(
    client: Socket,
    payload: { channelId: string; content: string },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId || !payload?.content?.trim()) return;
    try {
      const message = await this.messagesService.create(
        payload.channelId,
        userId,
        payload.content.trim(),
      );
      this.server
        .to(CHANNEL_ROOM(payload.channelId))
        .emit('message:new', message);
    } catch {
      // ignore: validation or not a member
    }
  }

  @SubscribeMessage('typing:start')
  handleTypingStart(
    client: Socket,
    payload: { channelId: string },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    client
      .to(CHANNEL_ROOM(payload.channelId))
      .emit('typing:start', { channelId: payload.channelId, userId });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(
    client: Socket,
    payload: { channelId: string },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    client
      .to(CHANNEL_ROOM(payload.channelId))
      .emit('typing:stop', { channelId: payload.channelId, userId });
  }

  @SubscribeMessage('voice:join')
  async handleVoiceJoin(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    try {
      const channel = await this.channelsService.findOne(
        payload.channelId,
        userId,
      );
      if (channel.type !== ChannelType.VOICE) return;
      await client.join(CHANNEL_ROOM(payload.channelId));
      let members = this.voiceChannelMembers.get(payload.channelId);
      if (!members) {
        members = new Set();
        this.voiceChannelMembers.set(payload.channelId, members);
      }
      const username =
        (
          await this.prisma.user.findUnique({
            where: { id: userId },
            select: { username: true },
          })
        )?.username ?? 'User';
      members.add(userId);
      const memberList = await this.getVoiceMembersWithUsernames(
        payload.channelId,
        members,
      );
      client.emit('voice:members', {
        channelId: payload.channelId,
        members: memberList,
      });
      client
        .to(CHANNEL_ROOM(payload.channelId))
        .emit('voice:joined', {
          channelId: payload.channelId,
          userId,
          username,
        });
    } catch {
      // ignore: not a member or invalid channel
    }
  }

  @SubscribeMessage('voice:leave')
  handleVoiceLeave(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    const members = this.voiceChannelMembers.get(payload.channelId);
    if (members) {
      members.delete(userId);
      if (members.size === 0) this.voiceChannelMembers.delete(payload.channelId);
      this.server
        .to(CHANNEL_ROOM(payload.channelId))
        .emit('voice:left', { channelId: payload.channelId, userId });
    }
  }

  @SubscribeMessage('voice:signal')
  handleVoiceSignal(
    client: Socket,
    payload: {
      channelId: string;
      toUserId: string;
      signal: { type: string; sdp?: unknown; candidate?: unknown };
    },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId || !payload?.toUserId || !payload?.signal)
      return;
    const members = this.voiceChannelMembers.get(payload.channelId);
    if (!members || !members.has(userId) || !members.has(payload.toUserId))
      return;
    this.server.to(USER_ROOM(payload.toUserId)).emit('voice:signal', {
      channelId: payload.channelId,
      fromUserId: userId,
      signal: payload.signal,
    });
  }

  private async getVoiceMembersWithUsernames(
    channelId: string,
    members: Set<string>,
  ): Promise<{ userId: string; username: string }[]> {
    if (members.size === 0) return [];
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...members] } },
      select: { id: true, username: true },
    });
    return users.map((u) => ({ userId: u.id, username: u.username }));
  }
}
