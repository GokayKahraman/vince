import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Headphones, Mic, Monitor, User } from 'lucide-react';
import { useSocketStore, type VoiceChannelMember } from '@/store/use-socket-store';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useCameraStreamStore } from '@/store/use-camera-stream-store';
import { useMe } from '@/api/queries';

const TILE_COLORS = [
  'bg-amber-900/60',
  'bg-emerald-900/60',
  'bg-sky-900/60',
  'bg-violet-900/60',
  'bg-rose-900/60',
  'bg-teal-900/60',
  'bg-orange-900/60',
  'bg-indigo-900/60',
  'bg-lime-900/60',
  'bg-fuchsia-900/60',
];

function hashColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return TILE_COLORS[Math.abs(hash) % TILE_COLORS.length];
}

function getGridClass(count: number): string {
  if (count <= 1) return 'grid-cols-1';
  if (count <= 2) return 'grid-cols-2';
  if (count <= 4) return 'grid-cols-2 grid-rows-2';
  if (count <= 6) return 'grid-cols-3 grid-rows-2';
  if (count <= 9) return 'grid-cols-3 grid-rows-3';
  return 'grid-cols-4';
}

interface VoiceChannelViewProps {
  channelId: string;
  channelName: string;
}

export function VoiceChannelView({ channelId, channelName }: VoiceChannelViewProps) {
  const voiceStateByChannel = useSocketStore((s) => s.voiceStateByChannel);
  const members = voiceStateByChannel[channelId] ?? [];
  const { data: me } = useMe();
  const myUserId = me?.user?.id;

  const remoteScreenStreams = useScreenShareStreamStore((s) => s.remoteStreams);
  const localScreenStream = useScreenShareStreamStore((s) => s.localStream);
  const isScreenSharingLocal = useVoiceUiStore((s) => s.isScreenSharing);
  const isCameraOnLocal = useVoiceUiStore((s) => s.isCameraOn);
  const setWatchingUserId = useScreenShareStreamStore((s) => s.setWatchingUserId);

  const remoteCameraStreams = useCameraStreamStore((s) => s.remoteStreams);
  const localCameraStream = useCameraStreamStore((s) => s.localStream);

  const [fullscreenKey, setFullscreenKey] = useState<string | null>(null);

  const screenSharingMembers = members.filter((m) => m.isScreenSharing);
  const hasScreenShare = screenSharingMembers.length > 0 || isScreenSharingLocal;

  const getCameraStream = (userId: string): MediaStream | null => {
    if (userId === myUserId && isCameraOnLocal) return localCameraStream;
    return remoteCameraStreams.find((s) => s.userId === userId)?.stream ?? null;
  };

  const getScreenStream = (userId: string): MediaStream | null => {
    if (userId === myUserId && isScreenSharingLocal) return localScreenStream;
    return remoteScreenStreams.find((s) => s.userId === userId)?.stream ?? null;
  };

  if (members.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-zinc-900 p-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-800">
          <Mic className="h-8 w-8 text-muted-foreground" />
        </div>
        <div className="text-center">
          <h2 className="text-lg font-semibold text-foreground">{channelName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Ses kanalında kimse yok</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-zinc-900">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <Mic className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-foreground">{channelName}</h2>
        <span className="text-xs text-muted-foreground">({members.length})</span>
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
        {/* Screen share spotlight */}
        {hasScreenShare && (
          <div className="space-y-2">
            {screenSharingMembers.map((m) => {
              const stream = getScreenStream(m.userId);
              if (!stream) return null;
              const key = `screen-${m.userId}`;
              return (
                <ScreenShareTile
                  key={key}
                  member={m}
                  stream={stream}
                  isSelf={m.userId === myUserId}
                  onWatch={() => setWatchingUserId(m.userId)}
                  isFullscreen={fullscreenKey === key}
                  onToggleFullscreen={() => setFullscreenKey((k) => (k === key ? null : key))}
                />
              );
            })}
            {isScreenSharingLocal && !screenSharingMembers.some((m) => m.userId === myUserId) && localScreenStream && (
              <ScreenShareTile
                key="screen-local"
                member={null}
                stream={localScreenStream}
                isSelf
                onWatch={() => {}}
                isFullscreen={fullscreenKey === 'screen-local'}
                onToggleFullscreen={() => setFullscreenKey((k) => (k === 'screen-local' ? null : 'screen-local'))}
              />
            )}
          </div>
        )}

        {/* User tiles grid */}
        <div className={`grid flex-1 gap-2 ${getGridClass(members.length)}`}>
          {members.map((m) => (
            <UserTile
              key={m.userId}
              member={m}
              cameraStream={getCameraStream(m.userId)}
              isSelf={m.userId === myUserId}
              isFullscreen={fullscreenKey === `user-${m.userId}`}
              onToggleFullscreen={() => setFullscreenKey((k) => (k === `user-${m.userId}` ? null : `user-${m.userId}`))}
            />
          ))}
        </div>
      </div>

      {/* Fullscreen overlay */}
      {fullscreenKey &&
        createPortal(
          <FullscreenOverlay
            fullscreenKey={fullscreenKey}
            members={members}
            myUserId={myUserId ?? ''}
            getCameraStream={getCameraStream}
            getScreenStream={getScreenStream}
            isScreenSharingLocal={isScreenSharingLocal}
            localScreenStream={localScreenStream}
            screenSharingMembers={screenSharingMembers}
            onClose={() => setFullscreenKey(null)}
          />,
          document.body,
        )}
    </div>
  );
}

function UserTile({
  member,
  cameraStream,
  isSelf,
  isFullscreen,
  onToggleFullscreen,
}: {
  member: VoiceChannelMember;
  cameraStream: MediaStream | null;
  isSelf: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream ?? null;
    }
  }, [cameraStream]);

  const bgColor = hashColor(member.userId);

  return (
    <button
      type="button"
      onClick={onToggleFullscreen}
      className={`relative flex min-h-[140px] w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl ${bgColor} ${
        member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-900' : ''
      } transition-shadow duration-200 hover:ring-2 hover:ring-white/30 focus:outline-none focus:ring-2 focus:ring-white/50`}
    >
      {cameraStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className="absolute inset-0 h-full w-full object-cover"
          style={isSelf ? { transform: 'scaleX(-1)' } : undefined}
        />
      ) : (
        <div className="flex flex-col items-center gap-2">
          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.username}
              className={`h-16 w-16 rounded-full object-cover ${
                member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent' : ''
              }`}
            />
          ) : (
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-full bg-zinc-700 ${
                member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent' : ''
              }`}
            >
              <User className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
        </div>
      )}

      {/* Bottom info bar */}
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-t from-black/60 to-transparent px-3 py-2">
        <span className="truncate text-xs font-medium text-white">
          {member.username}
          {isSelf && <span className="ml-1 text-white/50">(Sen)</span>}
        </span>

        <div className="ml-auto flex items-center gap-1">
          {member.isScreenSharing && (
            <Monitor className="h-3.5 w-3.5 text-red-400" />
          )}
          {member.isCameraOn && (
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
          )}
          {member.isMuted && (
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center text-red-400">
              <Mic className="h-3.5 w-3.5" />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-red-400" />
              </span>
            </span>
          )}
          {member.isDeafened && (
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center text-red-400">
              <Headphones className="h-3.5 w-3.5" />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-red-400" />
              </span>
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function ScreenShareTile({
  member,
  stream,
  isSelf,
  onWatch,
  isFullscreen,
  onToggleFullscreen,
}: {
  member: VoiceChannelMember | null;
  stream: MediaStream;
  isSelf: boolean;
  onWatch: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <button
      type="button"
      onClick={onToggleFullscreen}
      className="relative w-full cursor-pointer overflow-hidden rounded-xl bg-black text-left focus:outline-none focus:ring-2 focus:ring-white/50"
      style={{ minHeight: '200px', maxHeight: '45vh' }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSelf}
        className="h-full w-full object-contain"
      />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            YAYINDA
          </span>
          <span className="text-sm font-medium text-white">
            {isSelf ? 'Sen' : member?.username ?? ''}
          </span>
        </div>
        {!isSelf && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onWatch();
            }}
            onKeyDown={(e) => e.key === 'Enter' && onWatch()}
            className="rounded-md bg-white/20 px-3 py-1 text-xs font-medium text-white hover:bg-white/30"
          >
            Yayını İzle
          </span>
        )}
      </div>
    </button>
  );
}

interface FullscreenOverlayProps {
  fullscreenKey: string;
  members: VoiceChannelMember[];
  myUserId: string;
  getCameraStream: (userId: string) => MediaStream | null;
  getScreenStream: (userId: string) => MediaStream | null;
  isScreenSharingLocal: boolean;
  localScreenStream: MediaStream | null;
  screenSharingMembers: VoiceChannelMember[];
  onClose: () => void;
}

function FullscreenOverlay({
  fullscreenKey,
  members,
  myUserId,
  getCameraStream,
  getScreenStream,
  isScreenSharingLocal,
  localScreenStream,
  screenSharingMembers,
  onClose,
}: FullscreenOverlayProps) {
  const isUser = fullscreenKey.startsWith('user-');
  const userId = fullscreenKey.replace(/^user-|^screen-/, '');
  const isScreenLocal = fullscreenKey === 'screen-local';

  const member = members.find((m) => m.userId === userId) ?? null;
  const cameraStream = isUser && userId ? getCameraStream(userId) : null;
  const screenStream = !isUser ? (isScreenLocal ? localScreenStream : getScreenStream(userId)) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/90"
      role="button"
      tabIndex={0}
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      aria-label="Tam ekrandan çık"
    >
      <div className="relative flex h-full w-full max-h-full max-w-full items-center justify-center">
        {isUser && member && (
          <FullscreenUserContent
            member={member}
            cameraStream={cameraStream}
            isSelf={member.userId === myUserId}
            onClose={onClose}
          />
        )}
        {!isUser && screenStream && (
          <FullscreenScreenContent
            stream={screenStream}
            username={isScreenLocal ? 'Sen' : member?.username ?? ''}
            isSelf={isScreenLocal}
            onClose={onClose}
          />
        )}
      </div>
    </div>
  );
}

function FullscreenUserContent({
  member,
  cameraStream,
  isSelf,
  onClose,
}: {
  member: VoiceChannelMember;
  cameraStream: MediaStream | null;
  isSelf: boolean;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const bgColor = hashColor(member.userId);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = cameraStream ?? null;
    }
  }, [cameraStream]);

  return (
    <div
      className={`flex h-full w-full flex-col items-center justify-center ${bgColor}`}
    >
      {cameraStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className="h-full w-full object-contain"
          style={isSelf ? { transform: 'scaleX(-1)' } : undefined}
        />
      ) : (
        <>
          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.username}
              className={`max-h-[80vh] max-w-[80vw] rounded-full object-contain ${
                member.isSpeaking ? 'ring-4 ring-emerald-400' : ''
              }`}
            />
          ) : (
            <div
              className={`flex h-48 w-48 items-center justify-center rounded-full bg-zinc-700 ${
                member.isSpeaking ? 'ring-4 ring-emerald-400' : ''
              }`}
            >
              <User className="h-24 w-24 text-muted-foreground" />
            </div>
          )}
        </>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-gradient-to-t from-black/70 to-transparent px-4 py-4">
        <span className="text-lg font-medium text-white">
          {member.username}
          {isSelf && <span className="ml-2 text-white/60">(Sen)</span>}
        </span>
        {member.isCameraOn && <Camera className="h-5 w-5 text-emerald-400" />}
        {member.isMuted && (
          <span className="relative inline-flex h-5 w-5 items-center justify-center text-red-400">
            <Mic className="h-5 w-5" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="block h-[2px] w-6 rotate-[-45deg] rounded bg-red-400" />
            </span>
          </span>
        )}
        {member.isDeafened && (
          <span className="relative inline-flex h-5 w-5 items-center justify-center text-red-400">
            <Headphones className="h-5 w-5" />
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="block h-[2px] w-6 rotate-[-45deg] rounded bg-red-400" />
            </span>
          </span>
        )}
      </div>
      <p className="absolute left-4 top-4 text-sm text-white/70">Tam ekrandan çıkmak için tıklayın</p>
    </div>
  );
}

function FullscreenScreenContent({
  stream,
  username,
  isSelf,
  onClose,
}: {
  stream: MediaStream;
  username: string;
  isSelf: boolean;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="flex h-full w-full flex-col">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSelf}
        className="h-full w-full object-contain"
      />
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-black/70 to-transparent px-4 py-4">
        <span className="inline-flex items-center rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">
          YAYINDA
        </span>
        <span className="text-lg font-medium text-white">{username}</span>
      </div>
      <p className="absolute left-4 top-4 text-sm text-white/70">Tam ekrandan çıkmak için tıklayın</p>
    </div>
  );
}
