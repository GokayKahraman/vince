import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventsGateway } from './events.gateway';

@Injectable()
export class DmMessageCreatedListener {
  constructor(private readonly eventsGateway: EventsGateway) {}

  @OnEvent('dm.message.created')
  handle(payload: {
    message: {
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
    if (!payload?.message?.id) return;
    this.eventsGateway.emitDmMessageNew(payload.targetUserIds ?? [], payload.message);
  }
}
