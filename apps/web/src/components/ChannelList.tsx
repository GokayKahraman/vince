import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useChannels } from '@/api/queries';
import { useAppStore } from '@/store/use-app-store';
import { useSocketStore } from '@/store/use-socket-store';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { Hash, Headphones, Link2, Mic, Plus, User } from 'lucide-react';
import type { Channel } from '@/api/types';
import { CreateChannelModal } from './CreateChannelModal';
import { InviteModal } from './InviteModal';
import { VoiceControls } from './VoiceControls';

export function ChannelList() {
  const { serverId } = useParams<{ serverId?: string }>();
  const navigate = useNavigate();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const selectedServerId = useAppStore((s) => s.selectedServerId);
  const selectedChannelId = useAppStore((s) => s.selectedChannelId);
  const setSelectedChannel = useAppStore((s) => s.setSelectedChannel);
  const setLastTextChannelForServer = useAppStore((s) => s.setLastTextChannelForServer);
  const activeVoiceChannelId = useVoiceUiStore((s) => s.activeChannelId);
  const setActiveVoiceChannel = useVoiceUiStore((s) => s.setActiveVoiceChannel);
  const subscribeToServer = useSocketStore((s) => s.subscribeToServer);
  const isSocketConnected = useSocketStore((s) => s.isConnected);
  const voiceStateByChannel = useSocketStore((s) => s.voiceStateByChannel);
  const { data: channels, isLoading } = useChannels(
    selectedServerId ?? undefined,
    Boolean(selectedServerId),
  );

  useEffect(() => {
    if (selectedServerId && isSocketConnected) {
      subscribeToServer(selectedServerId);
    }
  }, [selectedServerId, isSocketConnected, subscribeToServer]);

  if (!selectedServerId) {
    return (
      <div className="flex w-60 flex-col bg-sidebar p-4">
        <p className="text-sm text-muted-foreground">Select a server</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex w-60 flex-col gap-1 border-r border-sidebar-border bg-sidebar p-2">
        <div className="h-8 animate-pulse rounded bg-muted" />
        <div className="h-8 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  const list = (channels ?? []) as Channel[];
  const textChannels = list.filter((ch) => ch.type !== 'VOICE');
  const voiceChannels = list.filter((ch) => ch.type === 'VOICE');

  const renderChannelButton = (ch: Channel) => (
    <div key={ch.id} className="w-full">
      <button
        type="button"
        onClick={() => {
          if (!serverId) return;
          if (ch.type === 'VOICE') {
            setActiveVoiceChannel(serverId, ch.id, ch.name);
            return;
          }
          setSelectedChannel(ch.id);
          setLastTextChannelForServer(serverId, ch.id);
          navigate(`/channels/${serverId}/${ch.id}`);
        }}
        className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition ${
          ch.type === 'VOICE'
            ? activeVoiceChannelId === ch.id
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            : selectedChannelId === ch.id
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
        }`}
      >
        {ch.type === 'VOICE' ? (
          <Mic className="h-4 w-4 shrink-0" />
        ) : (
          <Hash className="h-4 w-4 shrink-0" />
        )}
        <span className="truncate">{ch.name}</span>
      </button>
      {ch.type === 'VOICE' && (() => {
        const members = voiceStateByChannel[ch.id] ?? [];
        if (members.length === 0) return null;
        return (
          <div className="ml-6 mt-0.5 space-y-0.5 border-l border-sidebar-border pl-2">
            {members.map((m) => (
              <div
                key={m.userId}
                className={`flex items-center gap-2 rounded px-1.5 py-0.5 text-xs ${
                  m.isSpeaking ? 'text-foreground' : 'text-muted-foreground'
                }`}
              >
                {m.avatarUrl ? (
                  <img
                    src={m.avatarUrl}
                    alt=""
                    className={`h-4 w-4 shrink-0 rounded-full object-cover ${
                      m.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-sidebar' : ''
                    }`}
                  />
                ) : (
                  <div
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted ${
                      m.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-sidebar' : ''
                    }`}
                  >
                    <User className="h-2.5 w-2.5" />
                  </div>
                )}
                <span className="truncate">{m.username}</span>
                {(m.isMuted || m.isDeafened) && (
                  <span className="ml-auto inline-flex items-center gap-1">
                    {m.isMuted && (
                      <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center text-destructive">
                        <Mic className="h-3.5 w-3.5" />
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                        </span>
                      </span>
                    )}
                    {m.isDeafened && (
                      <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center text-destructive">
                        <Headphones className="h-3.5 w-3.5" />
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                          <span className="block h-[2px] w-5 rotate-[-45deg] rounded bg-destructive" />
                        </span>
                      </span>
                    )}
                  </span>
                )}
              </div>
            ))}
          </div>
        );
      })()}
    </div>
  );

  return (
    <div className="flex w-60 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex items-center justify-between border-b border-sidebar-border px-4 py-3">
        <h2 className="truncate text-sm font-semibold">Kanallar</h2>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={() => setInviteModalOpen(true)}
            className="rounded p-1 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="Davet linki"
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="rounded p-1 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="Kanal oluştur"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>
      <CreateChannelModal open={createModalOpen} onClose={() => setCreateModalOpen(false)} />
      <InviteModal
        serverId={selectedServerId ?? undefined}
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
      />
      <nav className="flex-1 overflow-y-auto p-2">
        {list.length === 0 ? (
          <p className="px-2 py-1 text-sm text-muted-foreground">
            Kanal yok. Yukarıdaki + ile oluştur.
          </p>
        ) : (
          <>
            {textChannels.length > 0 && (
              <div className="mb-2">
                <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Metin Kanalları
                </p>
                {textChannels.map(renderChannelButton)}
              </div>
            )}
            {voiceChannels.length > 0 && (
              <div>
                <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Ses Kanalları
                </p>
                {voiceChannels.map(renderChannelButton)}
              </div>
            )}
          </>
        )}
      </nav>
      <VoiceControls />
    </div>
  );
}
