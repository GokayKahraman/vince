import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';

const getWsUrl = () =>
  import.meta.env.VITE_WS_URL ?? import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

type TypingState = Record<string, string[]>; // channelId -> userId[]

export interface VoiceChannelMember {
  userId: string;
  username: string;
  avatarUrl: string | null;
  isMuted: boolean;
  isDeafened: boolean;
  isSpeaking: boolean;
  isScreenSharing: boolean;
  isCameraOn: boolean;
}

type VoiceStateByChannel = Record<string, VoiceChannelMember[]>;

interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  typingByChannel: TypingState;
  voiceStateByChannel: VoiceStateByChannel;
  incomingFriendRequestCount: number;
  dmUnreadByConversation: Record<string, number>;
  connect: (token: string) => void;
  disconnect: () => void;
  leaveChannel: (channelId: string) => void;
  joinChannel: (channelId: string) => void;
  subscribeToServer: (serverId: string) => void;
  addTyping: (channelId: string, userId: string) => void;
  removeTyping: (channelId: string, userId: string) => void;
  clearTyping: (channelId: string) => void;
  getTypingCount: (channelId: string) => number;
  getVoiceMembers: (channelId: string) => VoiceChannelMember[];
  setIncomingFriendRequestCount: (count: number) => void;
  incrementIncomingFriendRequestCount: () => void;
  decrementIncomingFriendRequestCount: () => void;
  incrementDmUnread: (conversationId: string) => void;
  resetDmUnread: (conversationId: string) => void;
}

function setupVoiceListeners(
  s: Socket,
  set: (
    state:
      | Partial<SocketState>
      | ((prev: SocketState) => Partial<SocketState>),
  ) => void,
) {
  s.on('voice:joined', (payload: {
    channelId: string;
    userId: string;
    username: string;
    avatarUrl?: string | null;
    isMuted?: boolean;
    isDeafened?: boolean;
    isSpeaking?: boolean;
    isScreenSharing?: boolean;
    isCameraOn?: boolean;
  }) => {
    if (!payload?.channelId || !payload?.userId) return;
    set((state) => {
      const list = state.voiceStateByChannel[payload.channelId] ?? [];
      if (list.some((m) => m.userId === payload.userId)) {
        return {
          voiceStateByChannel: {
            ...state.voiceStateByChannel,
            [payload.channelId]: list.map((m) =>
              m.userId === payload.userId
                ? {
                    ...m,
                    username: payload.username ?? m.username,
                    avatarUrl: payload.avatarUrl ?? m.avatarUrl,
                    isMuted: payload.isMuted ?? m.isMuted,
                    isDeafened: payload.isDeafened ?? m.isDeafened,
                    isSpeaking: payload.isSpeaking ?? m.isSpeaking,
                    isScreenSharing: payload.isScreenSharing ?? m.isScreenSharing,
                    isCameraOn: payload.isCameraOn ?? m.isCameraOn,
                  }
                : m
            ),
          },
        };
      }
      return {
        voiceStateByChannel: {
          ...state.voiceStateByChannel,
          [payload.channelId]: [
            ...list,
            {
              userId: payload.userId,
              username: payload.username ?? 'User',
              avatarUrl: payload.avatarUrl ?? null,
              isMuted: payload.isMuted ?? false,
              isDeafened: payload.isDeafened ?? false,
              isSpeaking: payload.isSpeaking ?? false,
              isScreenSharing: payload.isScreenSharing ?? false,
              isCameraOn: payload.isCameraOn ?? false,
            },
          ],
        },
      };
    });
  });
  s.on(
    'voice:members',
    (payload: {
      channelId: string;
      members: {
        userId: string;
        username: string;
        avatarUrl?: string | null;
        isMuted?: boolean;
        isDeafened?: boolean;
        isSpeaking?: boolean;
        isScreenSharing?: boolean;
        isCameraOn?: boolean;
      }[];
    }) => {
      if (!payload?.channelId || !Array.isArray(payload.members)) return;
      set((state) => ({
        voiceStateByChannel: {
          ...state.voiceStateByChannel,
          [payload.channelId]: payload.members.map((m) => ({
            userId: m.userId,
            username: m.username ?? 'User',
            avatarUrl: m.avatarUrl ?? null,
            isMuted: m.isMuted ?? false,
            isDeafened: m.isDeafened ?? false,
            isSpeaking: m.isSpeaking ?? false,
            isScreenSharing: m.isScreenSharing ?? false,
            isCameraOn: m.isCameraOn ?? false,
          })),
        },
      }));
    },
  );
  s.on(
    'voice:status',
    (payload: {
      channelId: string;
      userId: string;
      isMuted: boolean;
      isDeafened: boolean;
      isSpeaking: boolean;
      isScreenSharing: boolean;
      isCameraOn: boolean;
    }) => {
      if (!payload?.channelId || !payload?.userId) return;
      set((state) => {
        const list = state.voiceStateByChannel[payload.channelId] ?? [];
        if (list.length === 0) return state;
        return {
          voiceStateByChannel: {
            ...state.voiceStateByChannel,
            [payload.channelId]: list.map((m) =>
              m.userId === payload.userId
                ? {
                    ...m,
                    isMuted: payload.isMuted,
                    isDeafened: payload.isDeafened,
                    isSpeaking: payload.isSpeaking,
                    isScreenSharing: payload.isScreenSharing,
                    isCameraOn: payload.isCameraOn,
                  }
                : m
            ),
          },
        };
      });
    },
  );
  s.on('voice:left', (payload: { channelId: string; userId: string }) => {
    if (!payload?.channelId || !payload?.userId) return;
    set((state) => {
      const list = state.voiceStateByChannel[payload.channelId] ?? [];
      const next = list.filter((m) => m.userId !== payload.userId);
      if (next.length === 0) {
        const { [payload.channelId]: _, ...rest } = state.voiceStateByChannel;
        return { voiceStateByChannel: rest };
      }
      return {
        voiceStateByChannel: {
          ...state.voiceStateByChannel,
          [payload.channelId]: next,
        },
      };
    });
  });
  s.on('voice:state:snapshot', (payload: { channels: VoiceStateByChannel }) => {
    if (!payload?.channels || typeof payload.channels !== 'object') return;
    set((state) => ({
      voiceStateByChannel: { ...state.voiceStateByChannel, ...payload.channels },
    }));
  });
}

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  isConnected: false,
  typingByChannel: {},
  voiceStateByChannel: {},
  incomingFriendRequestCount: 0,
  dmUnreadByConversation: {},

  connect: (token: string) => {
    const { socket } = get();
    if (socket?.connected) return;
    socket?.disconnect();
    const s = io(getWsUrl(), {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    s.on('connect', () => set({ isConnected: true }));
    s.on('disconnect', () => set({ isConnected: false }));
    setupVoiceListeners(s, set);
    set({ socket: s, isConnected: s.connected });
  },

  disconnect: () => {
    const { socket } = get();
    socket?.disconnect();
    set({
      socket: null,
      isConnected: false,
      typingByChannel: {},
      voiceStateByChannel: {},
      incomingFriendRequestCount: 0,
      dmUnreadByConversation: {},
    });
  },

  leaveChannel: (channelId: string) => {
    const { socket } = get();
    if (socket?.connected && channelId) {
      socket.emit('channel:leave', { channelId });
    }
    get().clearTyping(channelId);
  },

  joinChannel: (channelId: string) => {
    const { socket } = get();
    if (socket?.connected && channelId) {
      socket.emit('channel:join', { channelId });
    }
  },

  subscribeToServer: (serverId: string) => {
    const { socket } = get();
    if (socket?.connected && serverId) {
      socket.emit('server:subscribe', { serverId });
    }
  },

  addTyping: (channelId: string, userId: string) => {
    set((state) => {
      const current = state.typingByChannel[channelId] ?? [];
      if (current.includes(userId)) return state;
      return {
        typingByChannel: {
          ...state.typingByChannel,
          [channelId]: [...current, userId],
        },
      };
    });
  },

  removeTyping: (channelId: string, userId: string) => {
    set((state) => {
      const current = state.typingByChannel[channelId] ?? [];
      const next = current.filter((id) => id !== userId);
      if (next.length === 0) {
        const { [channelId]: _, ...rest } = state.typingByChannel;
        return { typingByChannel: rest };
      }
      return {
        typingByChannel: { ...state.typingByChannel, [channelId]: next },
      };
    });
  },

  clearTyping: (channelId: string) => {
    set((state) => {
      const { [channelId]: _, ...rest } = state.typingByChannel;
      return { typingByChannel: rest };
    });
  },

  getTypingCount: (channelId: string) => {
    return (get().typingByChannel[channelId] ?? []).length;
  },

  getVoiceMembers: (channelId: string) => {
    return get().voiceStateByChannel[channelId] ?? [];
  },

  setIncomingFriendRequestCount: (count: number) => {
    set({ incomingFriendRequestCount: Math.max(0, count) });
  },

  incrementIncomingFriendRequestCount: () => {
    set((state) => ({
      incomingFriendRequestCount: state.incomingFriendRequestCount + 1,
    }));
  },

  decrementIncomingFriendRequestCount: () => {
    set((state) => ({
      incomingFriendRequestCount: Math.max(0, state.incomingFriendRequestCount - 1),
    }));
  },

  incrementDmUnread: (conversationId: string) => {
    if (!conversationId) return;
    set((state) => ({
      dmUnreadByConversation: {
        ...state.dmUnreadByConversation,
        [conversationId]: (state.dmUnreadByConversation[conversationId] ?? 0) + 1,
      },
    }));
  },

  resetDmUnread: (conversationId: string) => {
    if (!conversationId) return;
    set((state) => {
      const current = state.dmUnreadByConversation[conversationId] ?? 0;
      if (current === 0) return state;
      return {
        dmUnreadByConversation: {
          ...state.dmUnreadByConversation,
          [conversationId]: 0,
        },
      };
    });
  },
}));
