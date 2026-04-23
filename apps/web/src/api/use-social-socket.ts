import { useQueryClient } from '@tanstack/react-query';
import type { InfiniteData } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import type {
  DmConversation,
  DmMessage,
  DmMessagesResponse,
  Friend,
  FriendRequestItem,
  FriendRequestsResponse,
} from '@/api/types';
import { useSocketStore } from '@/store/use-socket-store';

const DM_MESSAGES_QUERY_KEY = (conversationId: string, limit: number) =>
  ['dms', conversationId, 'messages', limit] as const;

function getActiveDmConversationId(pathname: string): string | null {
  const match = pathname.match(/^\/channels\/@me\/dm\/([^/?]+)/);
  return match?.[1] ?? null;
}

function dmMessagesQueryPrefix(conversationId: string) {
  return ['dms', conversationId, 'messages'] as const;
}

export function useSocialSocket(currentUserId: string | undefined) {
  const queryClient = useQueryClient();
  const socket = useSocketStore((s) => s.socket);
  const location = useLocation();
  const activeDmConversationId = useMemo(
    () => getActiveDmConversationId(location.pathname),
    [location.pathname],
  );
  const setIncomingFriendRequestCount = useSocketStore(
    (s) => s.setIncomingFriendRequestCount,
  );
  const incrementIncomingFriendRequestCount = useSocketStore(
    (s) => s.incrementIncomingFriendRequestCount,
  );
  const decrementIncomingFriendRequestCount = useSocketStore(
    (s) => s.decrementIncomingFriendRequestCount,
  );
  const incrementDmUnread = useSocketStore((s) => s.incrementDmUnread);

  useEffect(() => {
    const requests = queryClient.getQueryData<FriendRequestsResponse>([
      'friends',
      'requests',
    ]);
    setIncomingFriendRequestCount(requests?.incoming?.length ?? 0);
  }, [queryClient, setIncomingFriendRequestCount]);

  useEffect(() => {
    if (!socket || !currentUserId) return;

    const upsertDmConversation = (payload: {
      id: string;
      lastMessageAt: string;
      participants?: { id: string; username: string; avatarUrl: string | null }[];
      lastMessage?: DmMessage | null;
    }) => {
      queryClient.setQueryData<DmConversation[]>(['dms'], (prev) => {
        if (!prev) return prev;
        const peer =
          payload.participants?.find((participant) => participant.id !== currentUserId) ??
          null;
        const mergedConversation: DmConversation = {
          id: payload.id,
          lastMessageAt: payload.lastMessageAt,
          peer: peer
            ? {
                id: peer.id,
                username: peer.username,
                avatarUrl: peer.avatarUrl,
              }
            : (prev.find((item) => item.id === payload.id)?.peer ?? null),
          lastMessage:
            payload.lastMessage ??
            prev.find((item) => item.id === payload.id)?.lastMessage ??
            null,
        };

        const others = prev.filter((item) => item.id !== payload.id);
        return [mergedConversation, ...others];
      });
    };

    const onFriendRequestNew = (payload: FriendRequestItem) => {
      queryClient.setQueryData<FriendRequestsResponse>(['friends', 'requests'], (prev) => {
        if (!prev) return prev;
        if (prev.incoming.some((item) => item.id === payload.id)) return prev;
        return {
          ...prev,
          incoming: [payload, ...prev.incoming],
        };
      });
      incrementIncomingFriendRequestCount();
    };

    const onFriendRequestResolved = (payload: {
      requestId: string;
      status: 'ACCEPTED' | 'REJECTED';
      sender: { id: string; username: string; avatarUrl: string | null };
      receiver: { id: string; username: string; avatarUrl: string | null };
    }) => {
      queryClient.setQueryData<FriendRequestsResponse>(['friends', 'requests'], (prev) => {
        if (!prev) return prev;
        const hadIncoming = prev.incoming.some((item) => item.id === payload.requestId);
        const next = {
          incoming: prev.incoming.filter((item) => item.id !== payload.requestId),
          outgoing: prev.outgoing.filter((item) => item.id !== payload.requestId),
        };
        if (hadIncoming) decrementIncomingFriendRequestCount();
        return next;
      });

      if (payload.status === 'ACCEPTED') {
        const friendUser =
          payload.sender.id === currentUserId ? payload.receiver : payload.sender;
        queryClient.setQueryData<Friend[]>(['friends'], (prev) => {
          if (!prev) return prev;
          if (prev.some((item) => item.id === friendUser.id)) return prev;
          return [
            {
              id: friendUser.id,
              username: friendUser.username,
              avatarUrl: friendUser.avatarUrl,
              online: false,
              friendshipId: `realtime-${payload.requestId}`,
              friendsSince: new Date().toISOString(),
            },
            ...prev,
          ];
        });
      }
    };

    const onDmMessageNew = (message: DmMessage) => {
      const limit = 50;
      queryClient.setQueryData<InfiniteData<DmMessagesResponse>>(
        DM_MESSAGES_QUERY_KEY(message.conversationId, limit),
        (data) => {
          if (!data?.pages?.length) return data;
          const exists = data.pages.some((page) =>
            page.items.some((item) => item.id === message.id),
          );
          if (exists) return data;
          const [first, ...rest] = data.pages;
          return {
            ...data,
            pages: [{ ...first, items: [message, ...first.items] }, ...rest],
          };
        },
      );

      upsertDmConversation({
        id: message.conversationId,
        lastMessageAt: message.createdAt,
        lastMessage: message,
      });
      queryClient.invalidateQueries({ queryKey: ['dms'] });
      queryClient.invalidateQueries({
        queryKey: dmMessagesQueryPrefix(message.conversationId),
      });

      if (
        message.authorId !== currentUserId &&
        activeDmConversationId !== message.conversationId
      ) {
        incrementDmUnread(message.conversationId);
      }
    };

    const onDmConversationUpdated = (payload: {
      id: string;
      lastMessageAt: string;
      participants: { id: string; username: string; avatarUrl: string | null }[];
      lastMessage: DmMessage;
    }) => {
      upsertDmConversation(payload);
      queryClient.invalidateQueries({ queryKey: ['dms'] });
      if (
        payload.lastMessage.authorId !== currentUserId &&
        activeDmConversationId !== payload.id
      ) {
        incrementDmUnread(payload.id);
      }
    };

    socket.on('friend:request:new', onFriendRequestNew);
    socket.on('friend:request:resolved', onFriendRequestResolved);
    socket.on('dm:message:new', onDmMessageNew);
    socket.on('dm:conversation:updated', onDmConversationUpdated);

    return () => {
      socket.off('friend:request:new', onFriendRequestNew);
      socket.off('friend:request:resolved', onFriendRequestResolved);
      socket.off('dm:message:new', onDmMessageNew);
      socket.off('dm:conversation:updated', onDmConversationUpdated);
    };
  }, [
    socket,
    queryClient,
    currentUserId,
    incrementIncomingFriendRequestCount,
    decrementIncomingFriendRequestCount,
    incrementDmUnread,
    activeDmConversationId,
  ]);
}
