import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  AuthResponse,
  DmConversation,
  DmMessage,
  DmMessagesResponse,
  Friend,
  FriendRequestsResponse,
  FriendUser,
  Message,
  MessagesResponse,
  ServerMember,
  User,
} from './types';
import { apiFetch, clearToken, setToken } from './client';
import { useSocketStore } from '@/store/use-socket-store';

// Auth
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<{ user: User }>('/auth/me'),
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; password: string }) =>
      apiFetch<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      setToken(data.access_token);
      qc.setQueryData(['me'], { user: data.user });
    },
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; username: string; password: string }) =>
      apiFetch<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      setToken(data.access_token);
      qc.setQueryData(['me'], { user: data.user });
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return () => {
    clearToken();
    qc.removeQueries({ queryKey: ['me'] });
    qc.clear();
  };
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; username: string }) =>
      apiFetch<{ user: User }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    onSuccess: (data) => {
      qc.setQueryData(['me'], data);
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      apiFetch<{ success: true }>('/auth/password', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
  });
}

export function useUploadAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return apiFetch<{ user: User }>('/auth/avatar', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (data) => {
      qc.setQueryData(['me'], data);
    },
  });
}

// Servers
export function useServers() {
  return useQuery({
    queryKey: ['servers'],
    queryFn: () => apiFetch<unknown[]>('/servers'),
  });
}

export function useCreateServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; imageUrl?: string }) =>
      apiFetch<unknown>('/servers', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['servers'] });
    },
  });
}

export function useServer(serverId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['servers', serverId],
    queryFn: () => apiFetch<unknown>(`/servers/${serverId}`),
    enabled: Boolean(serverId && enabled),
  });
}

// Channels
export function useChannels(serverId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['servers', serverId, 'channels'],
    queryFn: () =>
      apiFetch<unknown[]>(`/servers/${serverId}/channels`),
    enabled: Boolean(serverId && enabled),
  });
}

export function useCreateChannel(serverId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; type?: 'TEXT' | 'VOICE' }) =>
      apiFetch<unknown>(`/servers/${serverId}/channels`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      if (serverId) {
        qc.invalidateQueries({ queryKey: ['servers', serverId, 'channels'] });
      }
    },
  });
}

// Invites
export function useCreateInvite(serverId: string | undefined) {
  return useMutation({
    mutationFn: () =>
      apiFetch<{ code: string }>(
        `/servers/${serverId}/invites`,
        { method: 'POST' },
      ),
  });
}

export function useInvitePreview(code: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['invites', code],
    queryFn: () =>
      apiFetch<{ serverId: string; serverName: string; imageUrl?: string }>(
        `/invites/${code}`,
      ),
    enabled: Boolean(code && enabled),
    retry: false,
  });
}

export function useJoinInvite(code: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ id: string }>(`/invites/${code}/join`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['servers'] });
    },
  });
}

// Server Members
export function useServerMembers(serverId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['servers', serverId, 'members'],
    queryFn: () => apiFetch<ServerMember[]>(`/servers/${serverId}/members`),
    enabled: Boolean(serverId && enabled),
    refetchInterval: 60_000,
  });
}

// Messages (infinite, cursor-based)
export function useMessages(
  channelId: string | undefined,
  options: { limit?: number } = {},
  enabled = true,
) {
  const { limit = 50 } = options;
  return useInfiniteQuery({
    queryKey: ['channels', channelId, 'messages', limit],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('limit', String(limit));
      if (pageParam) params.set('cursor', pageParam);
      const q = params.toString();
      return apiFetch<MessagesResponse>(
        `/channels/${channelId}/messages?${q}`,
      );
    },
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : undefined),
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(channelId && enabled),
  });
}

export function useSendMessage(channelId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ content, files }: { content: string; files?: File[] }) => {
      const formData = new FormData();
      if (content) formData.append('content', content);
      if (files) {
        for (const file of files) {
          formData.append('files', file);
        }
      }
      return apiFetch<Message>(`/channels/${channelId}/messages`, {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (message) => {
      if (!channelId) return;
      const key = ['channels', channelId, 'messages', 50] as const;
      queryClient.setQueryData<
        import('@tanstack/react-query').InfiniteData<MessagesResponse>
      >(key, (data) => {
        if (!data?.pages?.length) return data;
        const [first, ...rest] = data.pages;
        const exists = first.items.some((m) => m.id === message.id);
        if (exists) return data;
        return {
          ...data,
          pages: [{ ...first, items: [message, ...first.items] }, ...rest],
        };
      });
    },
  });
}

// Users
export function useUserSearch(q: string, enabled = true) {
  return useQuery({
    queryKey: ['users', 'search', q],
    queryFn: () =>
      apiFetch<FriendUser[]>(`/users/search?q=${encodeURIComponent(q)}`),
    enabled: enabled && q.trim().length > 0,
  });
}

// Friends
export function useFriends() {
  const isSocketConnected = useSocketStore((s) => s.isConnected);
  return useQuery({
    queryKey: ['friends'],
    queryFn: () => apiFetch<Friend[]>('/friends'),
    refetchInterval: isSocketConnected ? 10 * 60_000 : 30_000,
  });
}

export function useFriendRequests() {
  const isSocketConnected = useSocketStore((s) => s.isConnected);
  return useQuery({
    queryKey: ['friends', 'requests'],
    queryFn: () => apiFetch<FriendRequestsResponse>('/friends/requests'),
    refetchInterval: isSocketConnected ? 5 * 60_000 : 15_000,
  });
}

export function useSendFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (targetUserId: string) =>
      apiFetch<{
        accepted: boolean;
        requestId?: string;
        alreadyPending?: boolean;
        autoAccepted?: boolean;
      }>('/friends/requests', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends'] });
      qc.invalidateQueries({ queryKey: ['friends', 'requests'] });
    },
  });
}

export function useAcceptFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch<{ success: true }>(`/friends/requests/${requestId}/accept`, {
        method: 'POST',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends'] });
      qc.invalidateQueries({ queryKey: ['friends', 'requests'] });
    },
  });
}

export function useRejectFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      apiFetch<{ success: true }>(`/friends/requests/${requestId}/reject`, {
        method: 'POST',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends', 'requests'] });
    },
  });
}

// DMs
export function useDmConversations() {
  const isSocketConnected = useSocketStore((s) => s.isConnected);
  return useQuery({
    queryKey: ['dms'],
    queryFn: () => apiFetch<DmConversation[]>('/dms'),
    refetchInterval: isSocketConnected ? 5 * 60_000 : 10_000,
  });
}

export function useOpenDmConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      apiFetch<DmConversation>('/dms/conversations', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dms'] });
    },
  });
}

export function useDmMessages(
  conversationId: string | undefined,
  options: { limit?: number } = {},
  enabled = true,
) {
  const { limit = 50 } = options;
  return useInfiniteQuery({
    queryKey: ['dms', conversationId, 'messages', limit],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('limit', String(limit));
      if (pageParam) params.set('cursor', pageParam);
      const q = params.toString();
      return apiFetch<DmMessagesResponse>(`/dms/${conversationId}/messages?${q}`);
    },
    getNextPageParam: (last) => (last.hasMore ? last.nextCursor : undefined),
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(conversationId && enabled),
  });
}

export function useSendDmMessage(conversationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ content }: { content: string }) =>
      apiFetch<DmMessage>(`/dms/${conversationId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      }),
    onSuccess: (message) => {
      if (!conversationId) return;
      const key = ['dms', conversationId, 'messages', 50] as const;
      queryClient.setQueryData<
        import('@tanstack/react-query').InfiniteData<DmMessagesResponse>
      >(key, (data) => {
        if (!data?.pages?.length) return data;
        const [first, ...rest] = data.pages;
        const exists = first.items.some((m) => m.id === message.id);
        if (exists) return data;
        return {
          ...data,
          pages: [{ ...first, items: [message, ...first.items] }, ...rest],
        };
      });
      queryClient.invalidateQueries({ queryKey: ['dms'] });
    },
  });
}
