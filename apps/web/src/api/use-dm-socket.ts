import { useEffect, useRef } from 'react';
import { useSocketStore } from '@/store/use-socket-store';

export function useDmSocket(conversationId: string | undefined) {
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

}
