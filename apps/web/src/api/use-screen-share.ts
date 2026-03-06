import { useCallback, useEffect, useRef, useState } from 'react';
import { useSocketStore } from '@/store/use-socket-store';
import {
  useVoiceUiStore,
  RESOLUTION_MAP,
  type ScreenShareSettings,
} from '@/store/use-voice-ui-store';

interface UseScreenShareOptions {
  channelId: string | undefined;
  peersRef: React.MutableRefObject<Map<string, RTCPeerConnection>>;
}

export function useScreenShare({ channelId, peersRef }: UseScreenShareOptions) {
  const socket = useSocketStore((s) => s.socket);
  const setScreenSharing = useVoiceUiStore((s) => s.setScreenSharing);
  const screenShareSettings = useVoiceUiStore((s) => s.screenShareSettings);

  const [isSharing, setIsSharing] = useState(false);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const screenSendersRef = useRef<Map<string, RTCRtpSender[]>>(new Map());
  const prevChannelRef = useRef(channelId);

  const applySettingsToTrackAndSenders = useCallback(
    async (settings: ScreenShareSettings) => {
      const stream = screenStreamRef.current;
      if (!stream) return;

      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) return;

      const { width, height } = RESOLUTION_MAP[settings.resolution];

      // 1. Apply constraints to the capture track itself
      try {
        await videoTrack.applyConstraints({
          width: { ideal: width, max: width },
          height: { ideal: height, max: height },
          frameRate: { ideal: settings.frameRate, max: settings.frameRate },
        });
      } catch (err) {
        console.warn('applyConstraints on display track failed:', err);
      }

      // 2. Apply encoding parameters on all RTP senders for reliable enforcement
      for (const senders of screenSendersRef.current.values()) {
        for (const sender of senders) {
          if (sender.track?.kind !== 'video') continue;
          try {
            const params = sender.getParameters();
            if (!params.encodings || params.encodings.length === 0) {
              params.encodings = [{}];
            }
            for (const encoding of params.encodings) {
              encoding.maxFramerate = settings.frameRate;
              // scaleResolutionDownBy scales relative to the source resolution
              const sourceHeight = videoTrack.getSettings().height ?? 1080;
              const scale = sourceHeight / height;
              encoding.scaleResolutionDownBy = Math.max(1, scale);
            }
            await sender.setParameters(params);
          } catch (err) {
            console.warn('setParameters on sender failed:', err);
          }
        }
      }
    },
    [],
  );

  // Auto-apply settings when they change during an active share
  useEffect(() => {
    if (!isSharing || !screenStreamRef.current) return;
    applySettingsToTrackAndSenders(screenShareSettings);
  }, [screenShareSettings, isSharing, applySettingsToTrackAndSenders]);

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setLocalScreenStream(null);

    for (const [peerId, senders] of screenSendersRef.current.entries()) {
      const pc = peersRef.current.get(peerId);
      if (pc) {
        senders.forEach((sender) => {
          try { pc.removeTrack(sender); } catch { /* peer may be closed */ }
        });
      }
    }
    screenSendersRef.current.clear();

    setIsSharing(false);
    setScreenSharing(false);

    if (channelId && socket?.connected) {
      socket.emit('voice:status', { channelId, isScreenSharing: false });
    }
  }, [channelId, socket, peersRef, setScreenSharing]);

  // Keep a stable ref to stopScreenShare to avoid stale closures
  const stopRef = useRef(stopScreenShare);
  stopRef.current = stopScreenShare;

  // Auto-stop screen share when switching voice channels
  useEffect(() => {
    if (prevChannelRef.current && prevChannelRef.current !== channelId) {
      stopRef.current();
    }
    prevChannelRef.current = channelId;
  }, [channelId]);

  const startScreenShare = useCallback(
    async (settings: ScreenShareSettings) => {
      if (!channelId || !socket?.connected) return;

      if (screenStreamRef.current) {
        stopScreenShare();
      }

      const { width, height } = RESOLUTION_MAP[settings.resolution];

      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: width, max: width },
            height: { ideal: height, max: height },
            frameRate: { ideal: settings.frameRate, max: settings.frameRate },
          },
          audio: settings.shareAudio,
        });

        screenStreamRef.current = stream;
        setLocalScreenStream(stream);

        const tracks = stream.getTracks();

        for (const [peerId, pc] of peersRef.current.entries()) {
          const senders: RTCRtpSender[] = [];
          for (const track of tracks) {
            const sender = pc.addTrack(track, stream);
            senders.push(sender);
          }
          screenSendersRef.current.set(peerId, senders);

          // Renegotiate with this peer
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket.emit('voice:signal', {
              channelId,
              toUserId: peerId,
              signal: { type: 'offer', sdp: offer.sdp },
            });
          } catch (err) {
            console.error('Screen share renegotiation error for peer', peerId, err);
          }
        }

        // Apply encoding parameters after tracks are added to senders
        await applySettingsToTrackAndSenders(settings);

        setIsSharing(true);
        setScreenSharing(true);
        socket.emit('voice:status', { channelId, isScreenSharing: true });

        // Auto-stop when user clicks the browser's "Stop sharing" button
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            stopScreenShare();
          };
        }
      } catch (err) {
        console.error('getDisplayMedia error:', err);
      }
    },
    [channelId, socket, peersRef, stopScreenShare, setScreenSharing, applySettingsToTrackAndSenders],
  );

  return {
    isSharing,
    localScreenStream,
    startScreenShare,
    stopScreenShare,
  };
}
