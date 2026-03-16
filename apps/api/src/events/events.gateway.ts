import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import { ChannelType } from '../../generated/prisma/enums';
import { DmsService } from '../dms/dms.service';
import { FriendsService } from '../friends/friends.service';
import { PresenceService } from '../presence/presence.service';
import { ChannelsService } from '../servers/channels.service';
import { MessagesService } from '../messages/messages.service';
import { PrismaService } from '../prisma.service';

const CHANNEL_ROOM = (channelId: string) => `channel:${channelId}`;
const USER_ROOM = (userId: string) => `user:${userId}`;
const SERVER_ROOM = (serverId: string) => `server:${serverId}`;
const DM_ROOM = (conversationId: string) => `dm:${conversationId}`;

type CallMode = 'audio' | 'video';

@WebSocketGateway({
  cors: { origin: true },
  namespace: '/',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(EventsGateway.name);
  private readonly voiceChannelMembers = new Map<
    string,
    Map<
      string,
      {
        isMuted: boolean;
        isDeafened: boolean;
        isSpeaking: boolean;
        isScreenSharing: boolean;
        isCameraOn: boolean;
      }
    >
  >();
  private readonly activeCalls = new Map<
    string,
    {
      callId: string;
      conversationId: string;
      callerId: string;
      calleeId: string;
      mode: CallMode;
      status: 'ringing' | 'active';
      createdAt: number;
    }
  >();

  constructor(
    private readonly jwtService: JwtService,
    private readonly presenceService: PresenceService,
    private readonly channelsService: ChannelsService,
    private readonly messagesService: MessagesService,
    private readonly dmsService: DmsService,
    private readonly friendsService: FriendsService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const handshake = client.handshake as {
        auth?: { token?: string };
        headers: { authorization?: string | string[] };
      };
      const tokenFromAuth = handshake.auth?.token;
      const authHeader = handshake.headers.authorization;
      const tokenFromHeader =
        typeof authHeader === 'string'
          ? authHeader.replace(/^Bearer\s+/i, '')
          : undefined;
      const token = tokenFromAuth ?? tokenFromHeader;
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = await this.jwtService.verifyAsync<{ sub: string }>(token);
      const userId = payload.sub;
      (client.data as { userId: string }).userId = userId;
      await client.join(USER_ROOM(userId));
      const wasOffline = !this.presenceService.isOnline(userId);
      this.presenceService.addUser(userId);
      if (wasOffline) {
        this.broadcastPresence(userId, true);
      }
      this.logger.debug(`Client connected: ${client.id} user=${userId}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = (client.data as { userId?: string }).userId;
    if (userId) {
      const otherSockets = this.server?.sockets?.sockets;
      let stillConnected = false;
      if (otherSockets) {
        for (const [, s] of otherSockets) {
          if (
            s.id !== client.id &&
            (s.data as { userId?: string }).userId === userId
          ) {
            stillConnected = true;
            break;
          }
        }
      }
      if (!stillConnected) {
        this.presenceService.removeUser(userId);
        this.broadcastPresence(userId, false);
      }
      for (const [channelId, members] of this.voiceChannelMembers.entries()) {
        if (members.has(userId)) {
          members.delete(userId);
          if (members.size === 0) this.voiceChannelMembers.delete(channelId);
          this.server
            .to(CHANNEL_ROOM(channelId))
            .emit('voice:left', { channelId, userId });
          this.channelsService
            .getServerIdByChannelId(channelId)
            .then((serverId) => {
              this.server
                .to(SERVER_ROOM(serverId))
                .emit('voice:left', { channelId, userId });
            })
            .catch(() => {});
        }
      }
      for (const [callId, call] of this.activeCalls.entries()) {
        if (call.callerId !== userId && call.calleeId !== userId) continue;
        const otherUserId =
          call.callerId === userId ? call.calleeId : call.callerId;
        this.server.to(USER_ROOM(otherUserId)).emit('call:ended', {
          callId,
          reason: 'peer_disconnected',
        });
        this.activeCalls.delete(callId);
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

  @SubscribeMessage('dm:join')
  async handleDmJoin(client: Socket, payload: { conversationId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.conversationId) return;
    const allowed = await this.dmsService.isParticipant(
      payload.conversationId,
      userId,
    );
    if (!allowed) return;
    await client.join(DM_ROOM(payload.conversationId));
  }

  @SubscribeMessage('dm:leave')
  async handleDmLeave(client: Socket, payload: { conversationId: string }) {
    if (!payload?.conversationId) return;
    await client.leave(DM_ROOM(payload.conversationId));
  }

  @SubscribeMessage('dm:message:send')
  async handleDmMessageSend(
    client: Socket,
    payload: { conversationId: string; content: string },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.conversationId || !payload?.content?.trim())
      return;
    try {
      await this.dmsService.createMessage(
        payload.conversationId,
        userId,
        payload.content.trim(),
      );
    } catch {
      // ignore validation or permission errors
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
  handleTypingStart(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    client
      .to(CHANNEL_ROOM(payload.channelId))
      .emit('typing:start', { channelId: payload.channelId, userId });
  }

  @SubscribeMessage('typing:stop')
  handleTypingStop(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    client
      .to(CHANNEL_ROOM(payload.channelId))
      .emit('typing:stop', { channelId: payload.channelId, userId });
  }

  @SubscribeMessage('server:subscribe')
  async handleServerSubscribe(client: Socket, payload: { serverId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.serverId) return;
    try {
      await this.channelsService.findAll(payload.serverId, userId);
      await client.join(SERVER_ROOM(payload.serverId));
      const channels = await this.channelsService.findAll(
        payload.serverId,
        userId,
      );
      const voiceChannelIds = channels
        .filter((c) => c.type === ChannelType.VOICE)
        .map((c) => c.id);
      const snapshot: Record<
        string,
        {
          userId: string;
          username: string;
          avatarUrl: string | null;
          isMuted: boolean;
          isDeafened: boolean;
          isSpeaking: boolean;
          isCameraOn: boolean;
        }[]
      > = {};
      for (const chId of voiceChannelIds) {
        const members = this.voiceChannelMembers.get(chId);
        if (members && members.size > 0) {
          snapshot[chId] = await this.getVoiceMembersWithProfile(members);
        }
      }
      client.emit('voice:state:snapshot', { channels: snapshot });
    } catch {
      // ignore: not a member or invalid server
    }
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
      const serverId = channel.serverId;
      await client.join(CHANNEL_ROOM(payload.channelId));
      let members = this.voiceChannelMembers.get(payload.channelId);
      if (!members) {
        members = new Map();
        this.voiceChannelMembers.set(payload.channelId, members);
      }
      const userProfile = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true, avatarUrl: true },
      });
      const username = userProfile?.username ?? 'User';
      const avatarUrl = userProfile?.avatarUrl ?? null;
      members.set(userId, {
        isMuted: false,
        isDeafened: false,
        isSpeaking: false,
        isScreenSharing: false,
        isCameraOn: false,
      });
      const memberList = await this.getVoiceMembersWithProfile(members);
      client.emit('voice:members', {
        channelId: payload.channelId,
        members: memberList,
      });
      client.to(CHANNEL_ROOM(payload.channelId)).emit('voice:joined', {
        channelId: payload.channelId,
        userId,
        username,
        avatarUrl,
        isMuted: false,
        isDeafened: false,
        isSpeaking: false,
        isScreenSharing: false,
        isCameraOn: false,
      });
      this.server.to(SERVER_ROOM(serverId)).emit('voice:joined', {
        channelId: payload.channelId,
        userId,
        username,
        avatarUrl,
        isMuted: false,
        isDeafened: false,
        isSpeaking: false,
        isScreenSharing: false,
        isCameraOn: false,
      });
    } catch {
      // ignore: not a member or invalid channel
    }
  }

  @SubscribeMessage('voice:leave')
  async handleVoiceLeave(client: Socket, payload: { channelId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    const members = this.voiceChannelMembers.get(payload.channelId);
    if (members) {
      members.delete(userId);
      if (members.size === 0)
        this.voiceChannelMembers.delete(payload.channelId);
      this.server
        .to(CHANNEL_ROOM(payload.channelId))
        .emit('voice:left', { channelId: payload.channelId, userId });
      try {
        const serverId = await this.channelsService.getServerIdByChannelId(
          payload.channelId,
        );
        this.server
          .to(SERVER_ROOM(serverId))
          .emit('voice:left', { channelId: payload.channelId, userId });
      } catch {
        // channel may already be gone
      }
    }
  }

  @SubscribeMessage('voice:status')
  async handleVoiceStatus(
    client: Socket,
    payload: {
      channelId: string;
      isMuted?: boolean;
      isDeafened?: boolean;
      isSpeaking?: boolean;
      isScreenSharing?: boolean;
      isCameraOn?: boolean;
    },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.channelId) return;
    const members = this.voiceChannelMembers.get(payload.channelId);
    const state = members?.get(userId);
    if (!members || !state) return;

    if (typeof payload.isMuted === 'boolean') {
      state.isMuted = payload.isMuted;
    }
    if (typeof payload.isDeafened === 'boolean') {
      state.isDeafened = payload.isDeafened;
    }
    if (typeof payload.isSpeaking === 'boolean') {
      state.isSpeaking = payload.isSpeaking;
    }
    if (typeof payload.isScreenSharing === 'boolean') {
      state.isScreenSharing = payload.isScreenSharing;
    }
    if (typeof payload.isCameraOn === 'boolean') {
      state.isCameraOn = payload.isCameraOn;
    }
    if (state.isDeafened) {
      state.isMuted = true;
      state.isSpeaking = false;
    }
    if (state.isMuted) {
      state.isSpeaking = false;
    }

    const statusPayload = {
      channelId: payload.channelId,
      userId,
      isMuted: state.isMuted,
      isDeafened: state.isDeafened,
      isSpeaking: state.isSpeaking,
      isScreenSharing: state.isScreenSharing,
      isCameraOn: state.isCameraOn,
    };

    this.server
      .to(CHANNEL_ROOM(payload.channelId))
      .emit('voice:status', statusPayload);
    try {
      const serverId = await this.channelsService.getServerIdByChannelId(
        payload.channelId,
      );
      this.server.to(SERVER_ROOM(serverId)).emit('voice:status', statusPayload);
    } catch {
      // ignore missing channel
    }
  }

  @SubscribeMessage('call:invite')
  async handleCallInvite(
    client: Socket,
    payload: {
      conversationId: string;
      toUserId: string;
      mode?: CallMode;
    },
  ) {
    const callerId = (client.data as { userId?: string }).userId;
    const mode = payload?.mode === 'video' ? 'video' : 'audio';
    if (!callerId || !payload?.conversationId || !payload?.toUserId) return;
    if (payload.toUserId === callerId) return;

    try {
      const participants = await this.dmsService.hasParticipants(
        payload.conversationId,
        [callerId, payload.toUserId],
      );
      if (!participants) return;
      const areFriends = await this.friendsService.areFriends(
        callerId,
        payload.toUserId,
      );
      if (!areFriends) return;
      const callId = randomUUID();
      this.activeCalls.set(callId, {
        callId,
        conversationId: payload.conversationId,
        callerId,
        calleeId: payload.toUserId,
        mode,
        status: 'ringing',
        createdAt: Date.now(),
      });
      this.server.to(USER_ROOM(payload.toUserId)).emit('call:incoming', {
        callId,
        conversationId: payload.conversationId,
        fromUserId: callerId,
        mode,
      });
      client.emit('call:ringing', {
        callId,
        conversationId: payload.conversationId,
        toUserId: payload.toUserId,
        mode,
      });
    } catch {
      // ignore validation errors
    }
  }

  @SubscribeMessage('call:accept')
  handleCallAccept(client: Socket, payload: { callId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.callId) return;
    const call = this.activeCalls.get(payload.callId);
    if (!call || call.calleeId !== userId) return;
    call.status = 'active';
    this.server.to(USER_ROOM(call.callerId)).emit('call:accepted', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
      mode: call.mode,
    });
    client.emit('call:accepted', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
      mode: call.mode,
    });
  }

  @SubscribeMessage('call:reject')
  handleCallReject(client: Socket, payload: { callId: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.callId) return;
    const call = this.activeCalls.get(payload.callId);
    if (!call || call.calleeId !== userId) return;
    this.server.to(USER_ROOM(call.callerId)).emit('call:rejected', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
    });
    client.emit('call:rejected', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
    });
    this.activeCalls.delete(call.callId);
  }

  @SubscribeMessage('call:end')
  handleCallEnd(client: Socket, payload: { callId: string; reason?: string }) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.callId) return;
    const call = this.activeCalls.get(payload.callId);
    if (!call) return;
    if (call.callerId !== userId && call.calleeId !== userId) return;
    const otherUserId =
      call.callerId === userId ? call.calleeId : call.callerId;
    const reason = payload.reason ?? 'ended';
    this.server.to(USER_ROOM(otherUserId)).emit('call:ended', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
      reason,
    });
    client.emit('call:ended', {
      callId: call.callId,
      conversationId: call.conversationId,
      byUserId: userId,
      reason,
    });
    this.activeCalls.delete(call.callId);
  }

  @SubscribeMessage('call:signal')
  handleCallSignal(
    client: Socket,
    payload: {
      callId: string;
      toUserId: string;
      signal: { type: string; sdp?: unknown; candidate?: unknown };
    },
  ) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !payload?.callId || !payload?.toUserId || !payload?.signal)
      return;
    const call = this.activeCalls.get(payload.callId);
    if (!call) return;
    const participants = [call.callerId, call.calleeId];
    if (
      !participants.includes(userId) ||
      !participants.includes(payload.toUserId)
    )
      return;
    this.server.to(USER_ROOM(payload.toUserId)).emit('call:signal', {
      callId: payload.callId,
      fromUserId: userId,
      signal: payload.signal,
    });
  }

  @SubscribeMessage('ping:request')
  handlePingRequest(client: Socket) {
    client.emit('ping:response', { timestamp: Date.now() });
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
    if (
      !userId ||
      !payload?.channelId ||
      !payload?.toUserId ||
      !payload?.signal
    )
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

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server.to(USER_ROOM(userId)).emit(event, payload);
  }

  emitFriendRequestNew(
    receiverId: string,
    payload: {
      id: string;
      createdAt: Date;
      user: { id: string; username: string; avatarUrl: string | null };
    },
  ) {
    this.emitToUser(receiverId, 'friend:request:new', payload);
    this.emitToUser(receiverId, 'notification:new', {
      type: 'friend:request:new',
      payload,
    });
  }

  emitFriendRequestResolved(
    senderId: string,
    receiverId: string,
    payload: {
      requestId: string;
      status: 'ACCEPTED' | 'REJECTED';
      sender: { id: string; username: string; avatarUrl: string | null };
      receiver: { id: string; username: string; avatarUrl: string | null };
    },
  ) {
    this.emitToUser(senderId, 'friend:request:resolved', payload);
    this.emitToUser(receiverId, 'friend:request:resolved', payload);
    this.emitToUser(senderId, 'notification:new', {
      type: 'friend:request:resolved',
      payload,
    });
  }

  emitDmMessageNew(
    targetUserIds: string[],
    message: {
      id: string;
      conversationId: string;
      authorId: string;
      content: string;
      createdAt: Date;
      updatedAt: Date;
      author?: { id: string; username: string; avatarUrl: string | null };
    },
  ) {
    for (const userId of targetUserIds) {
      this.emitToUser(userId, 'dm:message:new', message);
    }
    this.server
      .to(DM_ROOM(message.conversationId))
      .emit('dm:message:new', message);
  }

  emitDmConversationUpdated(
    targetUserIds: string[],
    payload: {
      id: string;
      lastMessageAt: Date;
      participants: {
        id: string;
        username: string;
        avatarUrl: string | null;
      }[];
      lastMessage: {
        id: string;
        conversationId: string;
        authorId: string;
        content: string;
        createdAt: Date;
        updatedAt: Date;
        author?: { id: string; username: string; avatarUrl: string | null };
      };
    },
  ) {
    for (const userId of targetUserIds) {
      this.emitToUser(userId, 'dm:conversation:updated', payload);
      if (userId !== payload.lastMessage.authorId) {
        this.emitToUser(userId, 'notification:new', {
          type: 'dm:conversation:updated',
          payload,
        });
      }
    }
  }

  private broadcastPresence(userId: string, online: boolean) {
    this.prisma.serverMember
      .findMany({
        where: { userId },
        select: { serverId: true },
      })
      .then((memberships) => {
        for (const { serverId } of memberships) {
          this.server
            .to(SERVER_ROOM(serverId))
            .emit('presence:update', { userId, online });
        }
      })
      .catch(() => {});
  }

  private async getVoiceMembersWithProfile(
    members: Map<
      string,
      {
        isMuted: boolean;
        isDeafened: boolean;
        isSpeaking: boolean;
        isScreenSharing: boolean;
        isCameraOn: boolean;
      }
    >,
  ): Promise<
    {
      userId: string;
      username: string;
      avatarUrl: string | null;
      isMuted: boolean;
      isDeafened: boolean;
      isSpeaking: boolean;
      isScreenSharing: boolean;
      isCameraOn: boolean;
    }[]
  > {
    if (members.size === 0) return [];
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...members.keys()] } },
      select: { id: true, username: true, avatarUrl: true },
    });
    return users.map((u) => ({
      userId: u.id,
      username: u.username,
      avatarUrl: u.avatarUrl,
      isMuted: members.get(u.id)?.isMuted ?? false,
      isDeafened: members.get(u.id)?.isDeafened ?? false,
      isSpeaking: members.get(u.id)?.isSpeaking ?? false,
      isScreenSharing: members.get(u.id)?.isScreenSharing ?? false,
      isCameraOn: members.get(u.id)?.isCameraOn ?? false,
    }));
  }
}
