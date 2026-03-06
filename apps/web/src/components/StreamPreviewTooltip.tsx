import { useEffect, useRef } from 'react';
import { MonitorPlay } from 'lucide-react';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useMe } from '@/api/queries';

interface StreamPreviewTooltipProps {
  userId: string;
  username: string;
  anchorRect: DOMRect | null;
  onWatch: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export function StreamPreviewTooltip({
  userId,
  username,
  anchorRect,
  onWatch,
  onMouseEnter,
  onMouseLeave,
}: StreamPreviewTooltipProps) {
  const { data: me } = useMe();
  const myUserId = me?.user?.id;

  const remoteStreams = useScreenShareStreamStore((s) => s.remoteStreams);
  const localStream = useScreenShareStreamStore((s) => s.localStream);
  const videoRef = useRef<HTMLVideoElement>(null);

  const isMe = userId === myUserId;
  const remoteMatch = remoteStreams.find((s) => s.userId === userId);
  const stream = isMe ? localStream : remoteMatch?.stream ?? null;

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    } else if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream]);

  if (!anchorRect) return null;

  const top = anchorRect.top;
  const left = anchorRect.right + 8;

  return (
    <div
      className="pointer-events-auto fixed z-50 w-72 overflow-hidden rounded-lg border border-white/10 bg-zinc-900 shadow-2xl"
      style={{ top: `${top}px`, left: `${left}px` }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          Şimdi Yayın Yapıyor
        </span>
        <span className="inline-flex items-center rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
          YAYINDA
        </span>
      </div>

      {/* Video preview */}
      <div className="relative aspect-video w-full bg-black">
        {stream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            Önizleme yüklenemedi
          </div>
        )}
      </div>

      {/* Info + Watch button */}
      <div className="px-3 py-2.5">
        <p className="mb-2 truncate text-sm font-semibold text-white">
          {username}
        </p>
        <button
          type="button"
          onClick={onWatch}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
        >
          <MonitorPlay className="h-3.5 w-3.5" />
          Yayını İzle
        </button>
      </div>
    </div>
  );
}
