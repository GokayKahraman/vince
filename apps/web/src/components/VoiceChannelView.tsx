import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Headphones, Maximize2, Mic, Monitor, User, X } from 'lucide-react';
import { useSocketStore, type VoiceChannelMember } from '@/store/use-socket-store';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useCameraStreamStore } from '@/store/use-camera-stream-store';
import { useUserVolumeStore } from '@/store/use-user-volume-store';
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

/** Wide mode: card width for PiP and bottom strip (16:9 cards) */
const WIDE_MODE_CARD_WIDTH = 200;

function computeGrid(count: number): { cols: number; rows: number } {
  if (count <= 1) return { cols: 1, rows: 1 };
  if (count <= 2) return { cols: 2, rows: 1 };
  if (count <= 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  if (count <= 9) return { cols: 3, rows: 3 };
  if (count <= 12) return { cols: 4, rows: 3 };
  if (count <= 16) return { cols: 4, rows: 4 };
  return { cols: 5, rows: Math.ceil(count / 5) };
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
  const hiddenVideos = useUserVolumeStore((s) => s.hiddenVideos);

  const [fullscreenKey, setFullscreenKey] = useState<string | null>(null);
  /** Wide mode: null = normal grid; screen key or userId = spotlight on top */
  const [spotlight, setSpotlight] = useState<{ type: 'screen'; key: string } | { type: 'user'; userId: string } | null>(
    null,
  );

  const screenSharingMembers = members.filter((m) => m.isScreenSharing);

  const getCameraStream = (userId: string): MediaStream | null => {
    if (userId === myUserId && isCameraOnLocal) return localCameraStream;
    if (userId !== myUserId && (hiddenVideos[userId] ?? false)) return null;
    return remoteCameraStreams.find((s) => s.userId === userId)?.stream ?? null;
  };

  const getScreenStream = (userId: string): MediaStream | null => {
    if (userId === myUserId && isScreenSharingLocal) return localScreenStream;
    return remoteScreenStreams.find((s) => s.userId === userId)?.stream ?? null;
  };

  const activeScreenShares: Array<{
    member: VoiceChannelMember | null;
    stream: MediaStream;
    isSelf: boolean;
    key: string;
  }> = [];

  for (const m of screenSharingMembers) {
    const stream = getScreenStream(m.userId);
    if (stream) {
      activeScreenShares.push({ member: m, stream, isSelf: m.userId === myUserId, key: `screen-${m.userId}` });
    }
  }
  if (isScreenSharingLocal && !screenSharingMembers.some((m) => m.userId === myUserId) && localScreenStream) {
    activeScreenShares.push({ member: null, stream: localScreenStream, isSelf: true, key: 'screen-local' });
  }

  const isWideMode = spotlight !== null;

  const pipInfo = (() => {
    if (!spotlight || spotlight.type !== 'screen') return null;
    const share = activeScreenShares.find((s) => s.key === spotlight.key);
    if (!share) return null;
    const sharerId = share.member?.userId ?? (share.isSelf ? myUserId : null);
    if (!sharerId) return null;
    const stream = getCameraStream(sharerId);
    if (!stream) return null;
    return { stream, username: share.isSelf ? 'Sen' : share.member?.username ?? '', isSelf: share.isSelf };
  })();

  const spotlightScreenShare = isWideMode && spotlight?.type === 'screen' ? activeScreenShares.find((s) => s.key === spotlight.key) : null;
  const spotlightUser = isWideMode && spotlight?.type === 'user' ? members.find((m) => m.userId === spotlight.userId) : null;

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

  const totalCards = activeScreenShares.length + members.length;
  const { cols, rows } = computeGrid(totalCards);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-zinc-900">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <Mic className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold text-foreground">{channelName}</h2>
        <span className="text-xs text-muted-foreground">({members.length})</span>
      </div>

      {/* Stage: 16:9 aspect ratio container */}
      <div className="flex flex-1 min-h-0 w-full items-center justify-center p-2">
        <div className="aspect-video h-full max-h-full w-full max-w-full min-h-0 overflow-hidden rounded-lg bg-zinc-800">
          {isWideMode ? (
            /* Wide mode: spotlight on top, participants strip below */
            <div className="flex h-full w-full flex-col gap-1">
              {/* Spotlight area (screen or user) */}
              <div className="relative flex-1 min-h-0 min-w-0 rounded-lg overflow-hidden bg-black">
                {spotlightScreenShare && (
                  <>
                    <ScreenShareTile
                      member={spotlightScreenShare.member}
                      stream={spotlightScreenShare.stream}
                      isSelf={spotlightScreenShare.isSelf}
                      onWatch={() => {
                        if (spotlightScreenShare.member) setWatchingUserId(spotlightScreenShare.member.userId);
                      }}
                      isFullscreen={fullscreenKey === spotlightScreenShare.key}
                      onToggleFullscreen={() =>
                        setFullscreenKey((k) => (k === spotlightScreenShare.key ? null : spotlightScreenShare.key))
                      }
                      showFullscreenButton
                    />
                    {pipInfo && (
                      <PipCameraOverlay {...pipInfo} cardWidth={WIDE_MODE_CARD_WIDTH} />
                    )}
                  </>
                )}
                {spotlightUser && (
                  <UserTile
                    member={spotlightUser}
                    cameraStream={getCameraStream(spotlightUser.userId)}
                    isSelf={spotlightUser.userId === myUserId}
                    isFullscreen={false}
                    onToggleFullscreen={() => {}}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setSpotlight(null)}
                  className="absolute top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                  aria-label="Wide moddan çık"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Participant strip below */}
              <div
                className="shrink-0 flex gap-2 overflow-x-auto overflow-y-hidden py-1"
                style={{ height: (WIDE_MODE_CARD_WIDTH * 9) / 16 + 8 }}
              >
                {members.map((m) => (
                  <UserTile
                    key={m.userId}
                    member={m}
                    cameraStream={getCameraStream(m.userId)}
                    isSelf={m.userId === myUserId}
                    compact
                    compactCardWidth={WIDE_MODE_CARD_WIDTH}
                    isFullscreen={false}
                    onToggleFullscreen={() => setSpotlight({ type: 'user', userId: m.userId })}
                  />
                ))}
              </div>
            </div>
          ) : (
            /* Normal mode: all cards (screen shares + users) same size 16:9 */
            <div
              className="grid h-full w-full gap-2 p-1"
              style={{
                gridTemplateColumns: `repeat(${cols}, 1fr)`,
                gridTemplateRows: `repeat(${rows}, 1fr)`,
              }}
            >
              {activeScreenShares.map((share) => (
                <div key={share.key} className="min-h-0 min-w-0 flex items-center justify-center aspect-video">
                  <div className="aspect-video h-full w-full max-h-full max-w-full min-h-0 overflow-hidden rounded-xl">
                    <ScreenShareTile
                      member={share.member}
                      stream={share.stream}
                      isSelf={share.isSelf}
                      onWatch={() => {
                        if (share.member) setWatchingUserId(share.member.userId);
                      }}
                      isFullscreen={false}
                      onToggleFullscreen={() => setSpotlight({ type: 'screen', key: share.key })}
                      showFullscreenButton={false}
                    />
                  </div>
                </div>
              ))}
              {members.map((m) => (
                <div key={m.userId} className="min-h-0 min-w-0 flex items-center justify-center aspect-video">
                  <div className="aspect-video h-full w-full max-h-full max-w-full min-h-0">
                    <UserTile
                      member={m}
                      cameraStream={getCameraStream(m.userId)}
                      isSelf={m.userId === myUserId}
                      isFullscreen={false}
                      onToggleFullscreen={() => setSpotlight({ type: 'user', userId: m.userId })}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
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
  compact,
  compactCardWidth,
  onToggleFullscreen,
}: {
  member: VoiceChannelMember;
  cameraStream: MediaStream | null;
  isSelf: boolean;
  compact?: boolean;
  compactCardWidth?: number;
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
      className={[
        'relative flex cursor-pointer items-center justify-center overflow-hidden rounded-xl transition-shadow duration-200',
        bgColor,
        compact
          ? 'aspect-video shrink-0 h-full w-full'
          : 'h-full w-full min-h-0',
        member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-zinc-900' : '',
        'hover:ring-2 hover:ring-white/30 focus:outline-none focus:ring-2 focus:ring-white/50',
      ].join(' ')}
      style={compact && compactCardWidth != null ? { width: compactCardWidth, height: (compactCardWidth * 9) / 16 } : undefined}
    >
      {cameraStream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className="absolute inset-0 h-full w-full object-contain"
          style={isSelf ? { transform: 'scaleX(-1)' } : undefined}
        />
      ) : (
        <div className="flex flex-col items-center gap-2">
          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.username}
              className={`${compact ? 'h-10 w-10' : 'h-16 w-16'} rounded-full object-cover ${
                member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent' : ''
              }`}
            />
          ) : (
            <div
              className={`flex ${compact ? 'h-10 w-10' : 'h-16 w-16'} items-center justify-center rounded-full bg-zinc-700 ${
                member.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-transparent' : ''
              }`}
            >
              <User className={`${compact ? 'h-5 w-5' : 'h-8 w-8'} text-muted-foreground`} />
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
          {member.isScreenSharing && <Monitor className="h-3.5 w-3.5 text-red-400" />}
          {member.isCameraOn && <Camera className="h-3.5 w-3.5 text-emerald-400" />}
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

/* ─────────────────────── Screen Share Tile ─────────────────────── */

function ScreenShareTile({
  member,
  stream,
  isSelf,
  onWatch,
  onToggleFullscreen,
  showFullscreenButton = false,
}: {
  member: VoiceChannelMember | null;
  stream: MediaStream;
  isSelf: boolean;
  onWatch: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showFullscreenButton?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <button
        type="button"
        onClick={() => !showFullscreenButton && onToggleFullscreen()}
        className="relative h-full w-full cursor-pointer overflow-hidden text-left focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-0"
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isSelf}
          className="h-full w-full object-contain"
        />
      </button>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            YAYINDA
          </span>
          <span className="text-sm font-medium text-white">
            {isSelf ? 'Sen' : member?.username ?? ''}
          </span>
        </div>
        <div className="flex items-center gap-2">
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
          {showFullscreenButton && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFullscreen();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-md bg-white/20 text-white hover:bg-white/30"
              aria-label="Tam ekran"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────── PiP Camera Overlay ─────────────────────── */

function PipCameraOverlay({
  stream,
  username,
  isSelf,
  cardWidth = WIDE_MODE_CARD_WIDTH,
}: {
  stream: MediaStream;
  username: string;
  isSelf: boolean;
  cardWidth?: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const height = (cardWidth * 9) / 16;

  return (
    <div
      className="absolute top-3 right-3 z-10 overflow-hidden rounded-lg bg-zinc-800 shadow-xl ring-1 ring-white/10"
      style={{ width: cardWidth, height }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isSelf}
        className="h-full w-full object-contain"
        style={isSelf ? { transform: 'scaleX(-1)' } : undefined}
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2 py-1">
        <span className="text-[11px] font-medium text-white">{username}</span>
      </div>
    </div>
  );
}

/* ─────────────────────── Fullscreen Overlay ─────────────────────── */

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
  localScreenStream,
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
    <div className={`flex h-full w-full flex-col items-center justify-center ${bgColor}`}>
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
