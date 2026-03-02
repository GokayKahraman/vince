import { create } from 'zustand';

interface AppState {
  selectedServerId: string | null;
  selectedChannelId: string | null;
  /** Son açılan metin kanalı per sunucu (ses kanalı seçiliyken ana alanda bunu gösteririz) */
  lastTextChannelIdByServer: Record<string, string>;
  sidebarOpen: boolean;
  setSelectedServer: (id: string | null) => void;
  setSelectedChannel: (id: string | null) => void;
  setLastTextChannelForServer: (serverId: string, channelId: string) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedServerId: null,
  selectedChannelId: null,
  lastTextChannelIdByServer: {},
  sidebarOpen: true,
  setSelectedServer: (id) =>
    set({ selectedServerId: id, selectedChannelId: null }),
  setSelectedChannel: (id) => set({ selectedChannelId: id }),
  setLastTextChannelForServer: (serverId, channelId) =>
    set((s) => ({
      lastTextChannelIdByServer: {
        ...s.lastTextChannelIdByServer,
        [serverId]: channelId,
      },
    })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
