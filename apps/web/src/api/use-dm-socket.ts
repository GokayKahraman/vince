import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import type { InfiniteData } from '@tanstack/react-query';
import type { DmMessage, DmMessagesResponse } from '@/api/types';
import { useSocketStore } from '@/store/use-socket-store';

const DM_MESSAGES_QUERY_KEY = (conversationId: string, limit: number) =>
  ['dms', conversationId, 'messages', limit] as const;

export function useDmSocket(conversationId: string | undefined) {
  const queryClient = useQueryClient();
  const prevConversationId = useRef<string | undefined>(undefined);
  const socket = useSocketStore((s) => s.socket);

  useEffect(() => {
    if (!socket) return;
    if (prevConversationId.current === conversationId) return;
    if (prevConversationId.current) {
      socket.emit('dm:leave', { conversationId: prevConversationId.current });
    }
    prevConversationId.current = conversationId;
    if (conversationId) {
      socket.emit('dm:join', { conversationId });
    }
    return () => {
      if (conversationId) {
        socket.emit('dm:leave', { conversationId });
      }
      prevConversationId.current = undefined;
    };
  }, [conversationId, socket]);

  useEffect(() => {
    if (!socket || !conversationId) return;
    const onDmMessage = (message: DmMessage) => {
      if (message.conversationId !== conversationId) return;
      const limit = 50;
      queryClient.setQueryData<InfiniteData<DmMessagesResponse>>(
        DM_MESSAGES_QUERY_KEY(conversationId, limit),
        (data) => {
          if (!data?.pages?.length) return data;
          const exists = data.pages.some((p) => p.items.some((m) => m.id === message.id));
          if (exists) return data;
          const [first, ...rest] = data.pages;
          return {
            ...data,
            pages: [{ ...first, items: [message, ...first.items] }, ...rest],
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: ['dms'] });
    };
    socket.on('dm:message:new', onDmMessage);
    return () => {
      socket.off('dm:message:new', onDmMessage);
    };
  }, [conversationId, socket, queryClient]);
}
