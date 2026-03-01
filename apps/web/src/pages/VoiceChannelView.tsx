import { useParams } from 'react-router-dom';
import { Mic, MicOff, PhoneOff, User } from 'lucide-react';
import { useChannels } from '@/api/queries';
import { useMe } from '@/api/queries';
import { useVoiceChannel } from '@/api/use-voice-channel';
import type { Channel } from '@/api/types';

export default function VoiceChannelView() {
  const { serverId, channelId } = useParams<{ serverId: string; channelId: string }>();
  const { data: channels } = useChannels(serverId, Boolean(serverId));
  const { data: me } = useMe();
  const myUserId = me?.user?.id;

  const {
    participants,
    isJoined,
    isMuted,
    isJoining,
    error,
    join,
    leave,
    toggleMute,
  } = useVoiceChannel(channelId, myUserId);

  const list = (channels ?? []) as Channel[];
  const channel = list.find((c) => c.id === channelId);
  const name = channel?.name ?? 'Ses kanalı';
  const myUsername = me?.user?.username ?? 'Sen';

  if (isJoined) {
    return (
      <div className="flex flex-1 flex-col p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20">
              <Mic className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-semibold">{name}</h1>
              <p className="text-sm text-muted-foreground">
                {participants.length + 1} katılımcı
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={leave}
            className="flex items-center gap-2 rounded-lg bg-destructive/90 px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive"
          >
            <PhoneOff className="h-4 w-4" />
            Ayrıl
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
              {isMuted ? (
                <MicOff className="h-6 w-6 text-muted-foreground" />
              ) : (
                <Mic className="h-6 w-6 text-primary" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{myUsername}</p>
              <p className="text-xs text-muted-foreground">
                {isMuted ? 'Susturuldu' : 'Açık'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleMute}
              className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              title={isMuted ? 'Mikrofonu aç' : 'Sustur'}
            >
              {isMuted ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>
          </div>

          {participants.map((p) => (
            <div
              key={p.userId}
              className="flex items-center gap-3 rounded-lg border border-border bg-card p-4"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted">
                <User className="h-6 w-6 text-muted-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.username}</p>
                <p className="text-xs text-muted-foreground">
                  {p.stream ? 'Bağlı' : 'Bağlanıyor...'}
                </p>
              </div>
              {p.stream && (
                <RemoteAudio stream={p.stream} />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
        <Mic className="h-10 w-10 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{name}</h1>
        <p className="text-sm text-muted-foreground">Sesli sohbet kanalı</p>
      </div>
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}
      <button
        type="button"
        onClick={join}
        disabled={isJoining || !channelId || !myUserId}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {isJoining ? 'Katılıyor...' : 'Ses kanalına katıl'}
      </button>
    </div>
  );
}

function RemoteAudio({ stream }: { stream: MediaStream }) {
  return (
    <audio
      ref={(el) => {
        if (el) el.srcObject = stream;
      }}
      autoPlay
      playsInline
      className="hidden"
      aria-label="Uzak ses"
    />
  );
}
