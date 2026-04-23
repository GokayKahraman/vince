import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventsGateway } from './events.gateway';

@Injectable()
export class FriendRequestResolvedListener {
  constructor(private readonly eventsGateway: EventsGateway) {}

  @OnEvent('friend.request.resolved')
  handle(payload: {
    requestId: string;
    status: 'ACCEPTED' | 'REJECTED';
    senderId: string;
    receiverId: string;
    sender: { id: string; username: string; avatarUrl: string | null };
    receiver: { id: string; username: string; avatarUrl: string | null };
  }) {
    if (!payload?.senderId || !payload?.receiverId || !payload?.requestId) return;
    this.eventsGateway.emitFriendRequestResolved(payload.senderId, payload.receiverId, {
      requestId: payload.requestId,
      status: payload.status,
      sender: payload.sender,
      receiver: payload.receiver,
    });
  }
}
