import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventsGateway } from './events.gateway';

@Injectable()
export class DmConversationUpdatedListener {
  constructor(private readonly eventsGateway: EventsGateway) {}

  @OnEvent('dm.conversation.updated')
  handle(payload: {
    conversationId: string;
    lastMessageAt: Date;
    participants: { id: string; username: string; avatarUrl: string | null }[];
    lastMessage: {
      id: string;
      conversationId: string;
      authorId: string;
      content: string;
      createdAt: Date;
      updatedAt: Date;
      author?: { id: string; username: string; avatarUrl: string | null };
    };
    targetUserIds: string[];
  }) {
    if (!payload?.conversationId || !payload?.lastMessage) return;
    this.eventsGateway.emitDmConversationUpdated(payload.targetUserIds ?? [], {
      id: payload.conversationId,
      lastMessageAt: payload.lastMessageAt,
      participants: payload.participants,
      lastMessage: payload.lastMessage,
    });
  }
}
