import { create } from 'zustand';

interface VoiceUiState {
  activeChannelId: string | null;
  activeServerId: string | null;
  activeChannelName: string | null;
  setActiveVoiceChannel: (serverId: string, channelId: string, name: string) => void;
  clearVoiceChannel: () => void;
}

export const useVoiceUiStore = create<VoiceUiState>((set) => ({
  activeChannelId: null,
  activeServerId: null,
  activeChannelName: null,
  setActiveVoiceChannel: (serverId, channelId, name) =>
    set({
      activeServerId: serverId,
      activeChannelId: channelId,
      activeChannelName: name,
    }),
  clearVoiceChannel: () =>
    set({
      activeServerId: null,
      activeChannelId: null,
      activeChannelName: null,
    }),
}));

