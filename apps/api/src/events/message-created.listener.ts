import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventsGateway } from './events.gateway';

const CHANNEL_ROOM = (channelId: string) => `channel:${channelId}`;

@Injectable()
export class MessageCreatedListener {
  constructor(private readonly eventsGateway: EventsGateway) {}

  @OnEvent('message.created')
  handle(payload: { channelId: string; id: string; [key: string]: unknown }) {
    const channelId = payload.channelId;
    if (!channelId) return;
    this.eventsGateway.server
      .to(CHANNEL_ROOM(channelId))
      .emit('message:new', payload);
  }
}
