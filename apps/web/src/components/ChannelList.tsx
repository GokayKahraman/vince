import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useChannels } from '@/api/queries';
import { useAppStore } from '@/store/use-app-store';
import { Hash, Link2, Mic, Plus } from 'lucide-react';
import type { Channel } from '@/api/types';
import { CreateChannelModal } from './CreateChannelModal';
import { InviteModal } from './InviteModal';

export function ChannelList() {
  const { serverId } = useParams<{ serverId?: string }>();
  const navigate = useNavigate();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const selectedServerId = useAppStore((s) => s.selectedServerId);
  const selectedChannelId = useAppStore((s) => s.selectedChannelId);
  const setSelectedChannel = useAppStore((s) => s.setSelectedChannel);
  const { data: channels, isLoading } = useChannels(
    selectedServerId ?? undefined,
    Boolean(selectedServerId),
  );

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
    <button
      key={ch.id}
      type="button"
      onClick={() => {
        setSelectedChannel(ch.id);
        if (serverId) navigate(`/channels/${serverId}/${ch.id}`);
      }}
      className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition ${
        selectedChannelId === ch.id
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
    </div>
  );
}
