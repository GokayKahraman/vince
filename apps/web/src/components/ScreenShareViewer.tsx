import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, PictureInPicture2, Volume2, VolumeX, X } from 'lucide-react';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { useSocketStore } from '@/store/use-socket-store';

export function ScreenShareViewer() {
  const activeChannelId = useVoiceUiStore((s) => s.activeChannelId);
  const isScreenSharingLocal = useVoiceUiStore((s) => s.isScreenSharing);
  const voiceStateByChannel = useSocketStore((s) => s.voiceStateByChannel);

  const remoteStreams = useScreenShareStreamStore((s) => s.remoteStreams);
  const localStream = useScreenShareStreamStore((s) => s.localStream);
  const isPip = useScreenShareStreamStore((s) => s.isPip);
  const setIsPip = useScreenShareStreamStore((s) => s.setIsPip);
  const watchingUserId = useScreenShareStreamStore((s) => s.watchingUserId);
  const setWatchingUserId = useScreenShareStreamStore((s) => s.setWatchingUserId);

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const volumeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sharingMembers = activeChannelId
    ? (voiceStateByChannel[activeChannelId] ?? []).filter((m) => m.isScreenSharing)
    : [];

  // Only show a remote stream if the user explicitly clicked "Yayını İzle"
  const watchedRemote = watchingUserId
    ? remoteStreams.find((s) => s.userId === watchingUserId) ?? null
    : null;
  const watchedSharingUser = watchedRemote
    ? sharingMembers.find((m) => m.userId === watchedRemote.userId) ?? { username: watchedRemote.username }
    : null;

  // Local user always sees their own share preview; remote only when opted in
  const streamToShow = isScreenSharingLocal
    ? localStream
    : watchedRemote?.stream ?? null;
  const displayName = isScreenSharingLocal
    ? 'Sen'
    : watchedSharingUser?.username ?? null;

  // If the watched user stops sharing, clear watchingUserId
  useEffect(() => {
    if (!watchingUserId) return;
    const stillSharing = sharingMembers.some((m) => m.userId === watchingUserId);
    const hasStream = remoteStreams.some((s) => s.userId === watchingUserId);
    if (!stillSharing && !hasStream) {
      setWatchingUserId(null);
    }
  }, [watchingUserId, sharingMembers, remoteStreams, setWatchingUserId]);

  useEffect(() => {
    if (videoRef.current && streamToShow) {
      videoRef.current.srcObject = streamToShow;
    } else if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [streamToShow]);

  useEffect(() => {
    if (!videoRef.current) return;
    videoRef.current.volume = Math.min(Math.max(isMuted ? 0 : volume, 0), 1);
    videoRef.current.muted = isScreenSharingLocal || (isMuted && volume === 0);
  }, [volume, isMuted, isScreenSharingLocal]);

  // Track PiP enter/leave events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleEnterPip = () => setIsPip(true);
    const handleLeavePip = () => setIsPip(false);

    video.addEventListener('enterpictureinpicture', handleEnterPip);
    video.addEventListener('leavepictureinpicture', handleLeavePip);

    return () => {
      video.removeEventListener('enterpictureinpicture', handleEnterPip);
      video.removeEventListener('leavepictureinpicture', handleLeavePip);
    };
  }, [setIsPip]);

  // Exit PiP when stream disappears
  useEffect(() => {
    if (!streamToShow && isPip && document.pictureInPictureElement) {
      document.exitPictureInPicture().catch(() => {});
      setIsPip(false);
    }
  }, [streamToShow, isPip, setIsPip]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true));
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false));
    }
  }, []);

  const togglePip = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await videoRef.current.requestPictureInPicture();
      }
    } catch {
      // PiP not supported or denied
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  if (!streamToShow) return null;

  // When PiP is active, hide the main viewer so chat fills the area.
  // Keep the video element mounted (hidden) so PiP continues working.
  if (isPip) {
    return (
      <div className="hidden">
        <video ref={videoRef} autoPlay playsInline />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-screen-share-viewer
      className="relative flex flex-col bg-black"
      style={{ minHeight: '300px', maxHeight: '60vh' }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="h-full w-full object-contain"
      />

      {/* Overlay controls */}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
            YAYINDA
          </span>
          <span className="text-sm font-medium text-white">
            {displayName}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {!isScreenSharingLocal && (
            <div
              className="relative flex items-center"
              onMouseEnter={() => {
                if (volumeTimeoutRef.current) clearTimeout(volumeTimeoutRef.current);
                setShowVolumeSlider(true);
              }}
              onMouseLeave={() => {
                volumeTimeoutRef.current = setTimeout(() => setShowVolumeSlider(false), 300);
              }}
            >
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="rounded p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
                title={isMuted ? 'Sesi aç' : 'Sesi kapat'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>

              {showVolumeSlider && (
                <div className="ml-1 flex w-24 items-center rounded-md bg-black/60 px-2 py-1">
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setVolume(val);
                      if (val > 0 && isMuted) setIsMuted(false);
                      if (val === 0) setIsMuted(true);
                    }}
                    className="volume-slider h-1 w-full cursor-pointer appearance-none rounded-full bg-white/30 accent-white"
                  />
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={togglePip}
            className="rounded p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            title="Pencere içinde pencere"
          >
            <PictureInPicture2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
            title={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          {!isScreenSharingLocal && (
            <button
              type="button"
              onClick={() => setWatchingUserId(null)}
              className="rounded p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white"
              title="İzlemeyi bırak"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
