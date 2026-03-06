import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Headphones,
  Mic,
  Monitor,
  PhoneOff,
  Signal,
} from 'lucide-react';
import { useMe } from '@/api/queries';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { useSocketStore } from '@/store/use-socket-store';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useVoiceChannel } from '@/api/use-voice-channel';
import { useScreenShare } from '@/api/use-screen-share';
import { useUserVolumeStore } from '@/store/use-user-volume-store';
import { useCameraStreamStore } from '@/store/use-camera-stream-store';
import { ScreenShareModal } from './ScreenShareModal';
import { ScreenSharePopover } from './ScreenSharePopover';
import { CameraPreviewModal } from './CameraPreviewModal';
import type { ScreenShareSettings } from '@/store/use-voice-ui-store';

export function VoiceControls() {
  const { data: me } = useMe();
  const user = me?.user;
  const { activeChannelId, activeChannelName, activeServerId } = useVoiceUiStore();
  const clearVoiceChannel = useVoiceUiStore((s) => s.clearVoiceChannel);
  const isScreenSharingGlobal = useVoiceUiStore((s) => s.isScreenSharing);
  const isCameraOnGlobal = useVoiceUiStore((s) => s.isCameraOn);
  const setCameraOn = useVoiceUiStore((s) => s.setCameraOn);

  const myUserId = user?.id;

  const {
    participants,
    isJoined,
    isMuted,
    isDeafened,
    isJoining,
    error,
    join,
    leave,
    toggleMute,
    toggleDeafen,
    startCamera,
    stopCamera,
    peersRef,
  } = useVoiceChannel(activeChannelId ?? undefined, myUserId);

  const { isSharing, localScreenStream, startScreenShare, stopScreenShare } = useScreenShare({
    channelId: activeChannelId ?? undefined,
    peersRef,
  });

  const setRemoteStreams = useScreenShareStreamStore((s) => s.setRemoteStreams);
  const setLocalScreenStreamStore = useScreenShareStreamStore((s) => s.setLocalStream);
  const clearScreenStreams = useScreenShareStreamStore((s) => s.clear);

  const setRemoteCameraStreams = useCameraStreamStore((s) => s.setRemoteStreams);
  const setLocalCameraStream = useCameraStreamStore((s) => s.setLocalStream);
  const clearCameraStreams = useCameraStreamStore((s) => s.clear);

  // Sync participant video streams (screen share) to the shared store
  useEffect(() => {
    const streams = participants
      .filter((p) => p.videoStream)
      .map((p) => ({
        userId: p.userId,
        username: p.username,
        stream: p.videoStream!,
      }));
    setRemoteStreams(streams);
  }, [participants, setRemoteStreams]);

  // Sync participant camera streams to the shared store
  useEffect(() => {
    const streams = participants
      .filter((p) => p.cameraStream)
      .map((p) => ({
        userId: p.userId,
        username: p.username,
        stream: p.cameraStream!,
      }));
    setRemoteCameraStreams(streams);
  }, [participants, setRemoteCameraStreams]);

  // Sync local screen stream
  useEffect(() => {
    setLocalScreenStreamStore(localScreenStream);
  }, [localScreenStream, setLocalScreenStreamStore]);

  // Clear streams when leaving
  useEffect(() => {
    if (!isJoined) {
      clearScreenStreams();
      clearCameraStreams();
    }
  }, [isJoined, clearScreenStreams, clearCameraStreams]);

  const [screenShareModalOpen, setScreenShareModalOpen] = useState(false);
  const [screenSharePopoverOpen, setScreenSharePopoverOpen] = useState(false);
  const screenShareBtnRef = useRef<HTMLButtonElement>(null);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  // --- Ping measurement ---
  const socket = useSocketStore((s) => s.socket);
  const [ping, setPing] = useState<number | null>(null);
  const pingIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!socket || !isJoined) {
      setPing(null);
      if (pingIntervalRef.current) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      return;
    }

    const measurePing = () => {
      const start = Date.now();
      socket.emit('ping:request');
      const handler = () => {
        setPing(Date.now() - start);
      };
      socket.once('ping:response', handler);
    };

    measurePing();
    pingIntervalRef.current = window.setInterval(measurePing, 5000);

    return () => {
      if (pingIntervalRef.current) {
        window.clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
    };
  }, [socket, isJoined]);

  const getPingColor = useCallback((ms: number | null) => {
    if (ms === null) return 'text-muted-foreground';
    if (ms < 100) return 'text-emerald-400';
    if (ms < 200) return 'text-yellow-400';
    return 'text-red-400';
  }, []);

  // --- Auto-join ---
  useEffect(() => {
    if (!activeChannelId || !myUserId) return;
    join();
  }, [activeChannelId, myUserId, join]);

  const handleScreenShareClick = () => {
    if (isSharing || isScreenSharingGlobal) {
      setScreenSharePopoverOpen((v) => !v);
    } else {
      setScreenShareModalOpen(true);
    }
  };

  const handleStopScreenShare = () => {
    setScreenSharePopoverOpen(false);
    stopScreenShare();
  };

  const handleStartScreenShare = (settings: ScreenShareSettings) => {
    startScreenShare(settings);
  };

  const handleCameraClick = () => {
    if (isCameraOnGlobal) {
      stopCamera();
      setCameraOn(false);
      setLocalCameraStream(null);
    } else {
      setCameraModalOpen(true);
    }
  };

  const handleCameraStart = (stream: MediaStream) => {
    startCamera(stream);
    setCameraOn(true);
    setLocalCameraStream(stream);
  };

  const handleLeave = () => {
    setScreenSharePopoverOpen(false);
    if (isSharing) stopScreenShare();
    if (isCameraOnGlobal) {
      stopCamera();
      setCameraOn(false);
      setLocalCameraStream(null);
    }
    leave();
    clearVoiceChannel();
  };

  if (!user) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-2 z-40 text-xs"
      style={{
        width: 'calc(4rem + 15rem - 20px)',
        left: '10px',
      }}
    >
      <div className="pointer-events-auto rounded-lg border border-sidebar-border bg-zinc-700/80 shadow-lg backdrop-blur-sm">
        {/* Top row: connection info (only when in a voice channel) */}
        {activeChannelId && isJoined && (
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span className="text-[11px] font-semibold text-emerald-400">
                  Ses Bağlantısı Kuruldu
                </span>
              </div>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                {activeChannelName ?? 'Ses kanalı'} / {activeServerId ? 'Sunucu' : ''}
              </p>
            </div>
            {/* Ping indicator */}
            <div className="group relative flex items-center">
              <Signal className={`h-4 w-4 ${getPingColor(ping)}`} />
              {ping !== null && (
                <div className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-2 py-1 text-[10px] text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                  {ping}ms
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom row: user info + controls */}
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.username}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <span className="text-xs font-medium text-muted-foreground">
                {user.username.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">{user.username}</p>
            {activeChannelId && isJoined ? (
              isSharing ? (
                <span className="inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  YAYINDA
                </span>
              ) : (
                <p className="truncate text-[11px] text-muted-foreground">Çevrimiçi</p>
              )
            ) : (
              <p className="truncate text-[11px] text-muted-foreground">Çevrimiçi</p>
            )}
          </div>
        </div>

        {/* Control buttons row */}
        {activeChannelId && (
          <div className="flex items-center justify-around border-t border-white/10 px-2 py-1.5">
            {/* Mic */}
            <button
              type="button"
              onClick={toggleMute}
              disabled={!isJoined}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-40 ${
                isMuted
                  ? 'bg-destructive/20 text-destructive hover:bg-destructive/30'
                  : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
              }`}
              title={isMuted ? 'Mikrofonu aç' : 'Mikrofonu kapat'}
            >
              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                <Mic className="h-4 w-4" />
                {isMuted && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                  </span>
                )}
              </span>
            </button>

            {/* Deafen */}
            <button
              type="button"
              onClick={toggleDeafen}
              disabled={!isJoined}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-40 ${
                isDeafened
                  ? 'bg-destructive/20 text-destructive hover:bg-destructive/30'
                  : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
              }`}
              title={isDeafened ? 'Sağırlaştırmayı kapat' : 'Sağırlaştır'}
            >
              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                <Headphones className="h-4 w-4" />
                {isDeafened && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                  </span>
                )}
              </span>
            </button>

            {/* Screen Share */}
            <button
              ref={screenShareBtnRef}
              type="button"
              onClick={handleScreenShareClick}
              disabled={!isJoined}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-40 ${
                isSharing
                  ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                  : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
              }`}
              title={isSharing ? 'Yayın ayarları' : 'Ekran paylaş'}
            >
              <Monitor className="h-4 w-4" />
            </button>

            {/* Camera */}
            <button
              type="button"
              onClick={handleCameraClick}
              disabled={!isJoined}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-40 ${
                isCameraOnGlobal
                  ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                  : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
              }`}
              title={isCameraOnGlobal ? 'Kamerayı kapat' : 'Kamerayı aç'}
            >
              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                <Camera className="h-4 w-4" />
                {!isCameraOnGlobal && isJoined && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-muted-foreground/60" />
                  </span>
                )}
              </span>
            </button>

            {/* Disconnect */}
            <button
              type="button"
              onClick={handleLeave}
              disabled={!isJoined && !isJoining}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-destructive/90 text-destructive-foreground transition hover:bg-destructive disabled:opacity-40"
              title="Ayrıl"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && (
          <div className="border-t border-white/10 px-3 py-1">
            <p className="text-[10px] text-destructive">{error}</p>
          </div>
        )}
      </div>

      {/* Hidden audio elements for participants */}
      {participants.map((p) =>
        p.stream ? (
          <ParticipantAudio key={p.userId} userId={p.userId} stream={p.stream} isDeafened={isDeafened} />
        ) : null,
      )}

      <ScreenShareModal
        open={screenShareModalOpen}
        onClose={() => setScreenShareModalOpen(false)}
        onStart={handleStartScreenShare}
      />

      <ScreenSharePopover
        open={screenSharePopoverOpen}
        onClose={() => setScreenSharePopoverOpen(false)}
        onStop={handleStopScreenShare}
        anchorRef={screenShareBtnRef}
      />

      <CameraPreviewModal
        open={cameraModalOpen}
        onClose={() => setCameraModalOpen(false)}
        onStart={handleCameraStart}
      />
    </div>
  );
}

function ParticipantAudio({
  userId,
  stream,
  isDeafened,
}: {
  userId: string;
  stream: MediaStream;
  isDeafened: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const userVolume = useUserVolumeStore((s) => s.volumes[userId] ?? 1);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.min(Math.max(isDeafened ? 0 : userVolume, 0), 1);
    }
  }, [userVolume, isDeafened]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      muted={isDeafened}
      className="hidden"
      aria-label="Uzak ses"
    />
  );
}
