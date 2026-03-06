import { create } from 'zustand';

interface CameraStream {
  userId: string;
  username: string;
  stream: MediaStream;
}

interface CameraStreamState {
  remoteStreams: CameraStream[];
  localStream: MediaStream | null;
  setRemoteStreams: (streams: CameraStream[]) => void;
  setLocalStream: (stream: MediaStream | null) => void;
  clear: () => void;
}

export const useCameraStreamStore = create<CameraStreamState>((set) => ({
  remoteStreams: [],
  localStream: null,
  setRemoteStreams: (streams) => set({ remoteStreams: streams }),
  setLocalStream: (stream) => set({ localStream: stream }),
  clear: () => set({ remoteStreams: [], localStream: null }),
}));
