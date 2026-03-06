import { create } from 'zustand';

export type ScreenResolution = '480p' | '720p' | '1080p' | '1440p';
export type ScreenFrameRate = 15 | 30 | 60;

export interface ScreenShareSettings {
  resolution: ScreenResolution;
  frameRate: ScreenFrameRate;
  shareAudio: boolean;
}

export const RESOLUTION_MAP: Record<ScreenResolution, { width: number; height: number }> = {
  '480p': { width: 854, height: 480 },
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '1440p': { width: 2560, height: 1440 },
};

interface VoiceUiState {
  activeChannelId: string | null;
  activeServerId: string | null;
  activeChannelName: string | null;
  isScreenSharing: boolean;
  isCameraOn: boolean;
  screenShareSettings: ScreenShareSettings;
  setActiveVoiceChannel: (serverId: string, channelId: string, name: string) => void;
  clearVoiceChannel: () => void;
  setScreenSharing: (value: boolean) => void;
  setCameraOn: (value: boolean) => void;
  setScreenShareSettings: (settings: Partial<ScreenShareSettings>) => void;
}

export const useVoiceUiStore = create<VoiceUiState>((set) => ({
  activeChannelId: null,
  activeServerId: null,
  activeChannelName: null,
  isScreenSharing: false,
  isCameraOn: false,
  screenShareSettings: {
    resolution: '1080p',
    frameRate: 30,
    shareAudio: true,
  },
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
      isScreenSharing: false,
      isCameraOn: false,
    }),
  setScreenSharing: (value) => set({ isScreenSharing: value }),
  setCameraOn: (value) => set({ isCameraOn: value }),
  setScreenShareSettings: (settings) =>
    set((state) => ({
      screenShareSettings: { ...state.screenShareSettings, ...settings },
    })),
}));
