import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { InfiniteData } from '@tanstack/react-query';
import type { Message } from '@/api/types';
import type { MessagesResponse } from '@/api/types';
import { useSocketStore } from '@/store/use-socket-store';

const MESSAGES_QUERY_KEY = (channelId: string, limit: number) =>
  ['channels', channelId, 'messages', limit] as const;

export function useChannelSocket(channelId: string | undefined) {
  const queryClient = useQueryClient();
  const prevChannelId = useRef<string | undefined>(undefined);
  const { socket, joinChannel, leaveChannel, addTyping, removeTyping } =
    useSocketStore();

  // Join/leave channel when channelId changes
  useEffect(() => {
    if (prevChannelId.current === channelId) return;
    if (prevChannelId.current) {
      leaveChannel(prevChannelId.current);
    }
    prevChannelId.current = channelId;
    if (channelId) {
      joinChannel(channelId);
    }
    return () => {
      if (channelId) {
        leaveChannel(channelId);
      }
      prevChannelId.current = undefined;
    };
  }, [channelId, joinChannel, leaveChannel]);

  // message:new -> append to cache for that channel
  useEffect(() => {
    if (!socket || !channelId) return;
    const handler = (message: Message) => {
      if (message.channelId !== channelId) return;
      const limit = 50;
      queryClient.setQueryData<InfiniteData<MessagesResponse>>(
        MESSAGES_QUERY_KEY(message.channelId, limit),
        (data) => {
          if (!data?.pages?.length) return data;
          const alreadyExists = data.pages.some((p) =>
            p.items.some((m) => m.id === message.id),
          );
          if (alreadyExists) return data;
          const [first, ...rest] = data.pages;
          const newFirst = {
            ...first,
            items: [message, ...first.items],
          };
          return { ...data, pages: [newFirst, ...rest] };
        }
      );
    };
    socket.on('message:new', handler);
    return () => {
      socket.off('message:new', handler);
    };
  }, [socket, channelId, queryClient]);

  // typing:start / typing:stop
  useEffect(() => {
    if (!socket) return;
    const onStart = (payload: { channelId: string; userId: string }) => {
      addTyping(payload.channelId, payload.userId);
    };
    const onStop = (payload: { channelId: string; userId: string }) => {
      removeTyping(payload.channelId, payload.userId);
    };
    socket.on('typing:start', onStart);
    socket.on('typing:stop', onStop);
    return () => {
      socket.off('typing:start', onStart);
      socket.off('typing:stop', onStop);
    };
  }, [socket, addTyping, removeTyping]);
}
