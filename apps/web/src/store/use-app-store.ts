import { create } from 'zustand';

interface AppState {
  selectedServerId: string | null;
  selectedChannelId: string | null;
  sidebarOpen: boolean;
  setSelectedServer: (id: string | null) => void;
  setSelectedChannel: (id: string | null) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  selectedServerId: null,
  selectedChannelId: null,
  sidebarOpen: true,
  setSelectedServer: (id) =>
    set({ selectedServerId: id, selectedChannelId: null }),
  setSelectedChannel: (id) => set({ selectedChannelId: id }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}));
