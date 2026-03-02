import { useEffect } from 'react';
import { Headphones, Mic, PhoneOff, User } from 'lucide-react';
import { useMe } from '@/api/queries';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { useVoiceChannel } from '@/api/use-voice-channel';

export function VoiceControls() {
  const { data: me } = useMe();
  const user = me?.user;
  const { activeChannelId, activeChannelName } = useVoiceUiStore();
  const clearVoiceChannel = useVoiceUiStore((s) => s.clearVoiceChannel);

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
  } = useVoiceChannel(activeChannelId ?? undefined, myUserId);

  useEffect(() => {
    if (!activeChannelId || !myUserId) return;
    join();
  }, [activeChannelId, myUserId, join]);

  if (!user) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-2 z-40 text-xs"
      style={{
        width: 'calc(4rem + 15rem - 20px)',
        left: '10px',
      }}
    >
      <div className="pointer-events-auto rounded-lg border border-sidebar-border bg-zinc-700/80 px-3 py-2 shadow-lg backdrop-blur-sm">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <User className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">{user.username}</p>
          {activeChannelId && isJoined ? (
            <p className="truncate text-[11px] text-emerald-400">
              {activeChannelName ?? 'Ses kanalı'} • Ses bağlı
            </p>
          ) : (
            <p className="truncate text-[11px] text-muted-foreground">
              Ses kanalında değilsin
            </p>
          )}
        </div>
        {activeChannelId && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMute}
              disabled={!isJoined}
              className={`inline-flex h-7 w-7 items-center justify-center rounded transition disabled:opacity-40 ${
                isMuted
                  ? 'bg-destructive/20 text-destructive'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground'
              }`}
              title={isMuted ? 'Mikrofonu aç' : 'Mikrofonu kapat'}
            >
              <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
                <Mic className="h-3.5 w-3.5" />
                {isMuted && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={toggleDeafen}
              disabled={!isJoined}
              className={`inline-flex h-7 w-7 items-center justify-center rounded transition disabled:opacity-40 ${
                isDeafened
                  ? 'bg-destructive/20 text-destructive'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground'
              }`}
              title={isDeafened ? 'Sağırlaştırmayı kapat' : 'Sağırlaştır'}
            >
              <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
                <Headphones className="h-3.5 w-3.5" />
                {isDeafened && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                leave();
                clearVoiceChannel();
              }}
              disabled={!isJoined && !isJoining}
              className="inline-flex h-7 items-center justify-center rounded bg-destructive/90 px-2 text-[11px] font-medium text-destructive-foreground hover:bg-destructive disabled:opacity-40"
            >
              <PhoneOff className="mr-1 h-3 w-3" />
              Ayrıl
            </button>
          </div>
        )}
      </div>
      {error && (
        <p className="mt-1 text-[10px] text-destructive">
          {error}
        </p>
      )}
      {participants.map((p) =>
        p.stream ? (
          <audio
            key={p.userId}
            ref={(el) => {
              if (el) el.srcObject = p.stream as MediaStream;
            }}
            autoPlay
            playsInline
            muted={isDeafened}
            className="hidden"
            aria-label="Uzak ses"
          />
        ) : null,
      )}
      </div>
    </div>
  );
}

