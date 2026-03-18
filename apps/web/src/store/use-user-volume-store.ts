import { create } from 'zustand';

interface UserVolumeState {
  volumes: Record<string, number>;
  lastAudibleVolumes: Record<string, number>;
  hiddenVideos: Record<string, boolean>;
  setUserVolume: (userId: string, volume: number) => void;
  setLocalMute: (userId: string, muted: boolean) => void;
  setRemoteVideoHidden: (userId: string, hidden: boolean) => void;
  getUserVolume: (userId: string) => number;
  isRemoteVideoHidden: (userId: string) => boolean;
}

export const useUserVolumeStore = create<UserVolumeState>((set, get) => ({
  volumes: {},
  lastAudibleVolumes: {},
  hiddenVideos: {},
  setUserVolume: (userId, volume) =>
    set((state) => ({
      volumes: { ...state.volumes, [userId]: volume },
      lastAudibleVolumes:
        volume > 0
          ? { ...state.lastAudibleVolumes, [userId]: volume }
          : state.lastAudibleVolumes,
    })),
  setLocalMute: (userId, muted) =>
    set((state) => {
      if (muted) {
        const currentVolume = state.volumes[userId] ?? 1;
        return {
          volumes: { ...state.volumes, [userId]: 0 },
          lastAudibleVolumes: {
            ...state.lastAudibleVolumes,
            [userId]:
              currentVolume > 0
                ? currentVolume
                : (state.lastAudibleVolumes[userId] ?? 1),
          },
        };
      }
      return {
        volumes: {
          ...state.volumes,
          [userId]: state.lastAudibleVolumes[userId] ?? 1,
        },
      };
    }),
  setRemoteVideoHidden: (userId, hidden) =>
    set((state) => ({
      hiddenVideos: { ...state.hiddenVideos, [userId]: hidden },
    })),
  getUserVolume: (userId) => get().volumes[userId] ?? 1,
  isRemoteVideoHidden: (userId) => get().hiddenVideos[userId] ?? false,
}));
