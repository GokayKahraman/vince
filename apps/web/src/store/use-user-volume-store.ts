import { create } from 'zustand';

interface UserVolumeState {
  volumes: Record<string, number>;
  setUserVolume: (userId: string, volume: number) => void;
  getUserVolume: (userId: string) => number;
}

export const useUserVolumeStore = create<UserVolumeState>((set, get) => ({
  volumes: {},
  setUserVolume: (userId, volume) =>
    set((state) => ({ volumes: { ...state.volumes, [userId]: volume } })),
  getUserVolume: (userId) => get().volumes[userId] ?? 1,
}));
