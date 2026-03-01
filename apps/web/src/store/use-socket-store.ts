import { io, type Socket } from 'socket.io-client';
import { create } from 'zustand';

const getWsUrl = () =>
  import.meta.env.VITE_WS_URL ?? import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

type TypingState = Record<string, string[]>; // channelId -> userId[]

interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  typingByChannel: TypingState;
  connect: (token: string) => void;
  disconnect: () => void;
  leaveChannel: (channelId: string) => void;
  joinChannel: (channelId: string) => void;
  addTyping: (channelId: string, userId: string) => void;
  removeTyping: (channelId: string, userId: string) => void;
  clearTyping: (channelId: string) => void;
  getTypingCount: (channelId: string) => number;
}

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  isConnected: false,
  typingByChannel: {},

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
    set({ socket: s, isConnected: s.connected });
  },

  disconnect: () => {
    const { socket } = get();
    socket?.disconnect();
    set({ socket: null, isConnected: false, typingByChannel: {} });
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
}));
