import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventsGateway } from './events.gateway';

@Injectable()
export class FriendRequestCreatedListener {
  constructor(private readonly eventsGateway: EventsGateway) {}

  @OnEvent('friend.request.created')
  handle(payload: {
    requestId: string;
    receiverId: string;
    createdAt: Date;
    sender: { id: string; username: string; avatarUrl: string | null };
  }) {
    if (!payload?.receiverId || !payload?.requestId) return;
    this.eventsGateway.emitFriendRequestNew(payload.receiverId, {
      id: payload.requestId,
      createdAt: payload.createdAt,
      user: payload.sender,
    });
  }
}
