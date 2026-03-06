import { create } from 'zustand';

interface ScreenShareStream {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface ScreenShareStreamState {
  remoteStreams: ScreenShareStream[];
  localStream: MediaStream | null;
  isPip: boolean;
  watchingUserId: string | null;
  setRemoteStreams: (streams: ScreenShareStream[]) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  setIsPip: (value: boolean) => void;
  setWatchingUserId: (userId: string | null) => void;
  clear: () => void;
}

export const useScreenShareStreamStore = create<ScreenShareStreamState>((set) => ({
  remoteStreams: [],
  localStream: null,
  isPip: false,
  watchingUserId: null,
  setRemoteStreams: (streams) => set({ remoteStreams: streams }),
  setLocalStream: (stream) => set({ localStream: stream }),
  setIsPip: (value) => set({ isPip: value }),
  setWatchingUserId: (userId) => set({ watchingUserId: userId }),
  clear: () => set({ remoteStreams: [], localStream: null, isPip: false, watchingUserId: null }),
}));
