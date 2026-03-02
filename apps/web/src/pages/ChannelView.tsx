import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { useChannels, useMessages, useSendMessage } from '@/api/queries';
import { useChannelSocket } from '@/api/use-channel-socket';
import { useSocketStore } from '@/store/use-socket-store';
import type { Channel, Message } from '@/api/types';
import { MessageCard } from '@/components/MessageCard';

const TYPING_DEBOUNCE_MS = 400;

interface ChannelViewProps {
  /** Ses kanalı seçiliyken ana alanda gösterilecek metin kanalı (override) */
  displayChannelId?: string;
}

export default function ChannelView({ displayChannelId }: ChannelViewProps = {}) {
  const { serverId, channelId: paramChannelId } = useParams<{ serverId: string; channelId: string }>();
  const channelId = displayChannelId ?? paramChannelId ?? null;
  const [input, setInput] = useState('');
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useChannelSocket(channelId ?? undefined);
  const socket = useSocketStore((s) => s.socket);
  const typingCount = useSocketStore((s) =>
    channelId ? (s.typingByChannel[channelId]?.length ?? 0) : 0
  );

  const { data: channels } = useChannels(serverId, Boolean(serverId));
  const list = (channels ?? []) as Channel[];
  const channel = channelId ? list.find((c) => c.id === channelId) : null;
  const name = channel?.name ?? 'channel';

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useMessages(channelId ?? undefined, { limit: 50 });

  const sendMessage = useSendMessage(channelId ?? undefined);

  // API returns newest first per page; flatten to chronological (oldest first) for display
  const messages = useMemo(() => {
    if (!data?.pages?.length) return [];
    return [...data.pages]
      .reverse()
      .flatMap((p) => [...p.items].reverse()) as Message[];
  }, [data?.pages]);

  const startReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !channelId || sendMessage.isPending) return;
    sendMessage.mutate(text, {
      onSuccess: () => setInput(''),
    });
  };

  // Debounced typing:start; typing:stop on blur/unmount
  const emitTypingStart = useCallback(() => {
    if (!channelId || !socket?.connected) return;
    socket.emit('typing:start', { channelId });
  }, [channelId, socket]);

  const emitTypingStop = useCallback(() => {
    if (!channelId || !socket?.connected) return;
    socket.emit('typing:stop', { channelId });
  }, [channelId, socket]);

  useEffect(() => {
    if (!input.trim() || !channelId) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStart();
      typingTimeoutRef.current = null;
    }, TYPING_DEBOUNCE_MS);
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
    };
  }, [input, channelId, emitTypingStart]);

  useEffect(() => {
    return () => {
      emitTypingStop();
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [emitTypingStop]);

  const handleInputBlur = useCallback(() => {
    emitTypingStop();
  }, [emitTypingStop]);

  const initialTopMostItemIndex = messages.length > 0
    ? Math.max(0, messages.length - 25)
    : 0;

  if (!channelId) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-muted-foreground">
        <p className="text-sm">Bir metin kanalı seçin veya ses kanalındayken son açılan metin kanalı burada görünür.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center border-b border-border px-4">
        <span className="text-lg font-semibold text-muted-foreground">#</span>
        <span className="ml-2 font-semibold">{name}</span>
      </header>

      <div className="flex min-h-0 flex-1 flex-col">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <p className="text-muted-foreground">Mesajlar yükleniyor…</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <p className="text-muted-foreground">Henüz mesaj yok. İlk mesajı sen yaz.</p>
          </div>
        ) : (
          <Virtuoso
            className="flex-1 overflow-y-auto"
            data={messages}
            initialTopMostItemIndex={initialTopMostItemIndex}
            startReached={startReached}
            followOutput="smooth"
            itemContent={(_, message) => <MessageCard message={message} />}
          />
        )}

        {typingCount > 0 && (
          <div className="shrink-0 border-t border-border px-4 py-1.5 text-xs italic text-muted-foreground">
            {typingCount === 1 ? 'Birisi yazıyor…' : `${typingCount} kişi yazıyor…`}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex shrink-0 gap-2 border-t border-border p-4"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onBlur={handleInputBlur}
            placeholder={`#${name} kanalına yaz…`}
            className="flex-1 rounded-lg border border-input bg-background px-4 py-2 text-sm outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring"
            disabled={!channelId || sendMessage.isPending}
          />
          <button
            type="submit"
            disabled={!input.trim() || sendMessage.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
          >
            Gönder
          </button>
        </form>
      </div>
    </div>
  );
}
