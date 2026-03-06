import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { Paperclip, X } from 'lucide-react';
import { useChannels, useMessages, useSendMessage } from '@/api/queries';
import { useChannelSocket } from '@/api/use-channel-socket';
import { useSocketStore } from '@/store/use-socket-store';
import type { Channel, Message } from '@/api/types';
import { MessageCard } from '@/components/MessageCard';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_FILES = 10;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const TYPING_DEBOUNCE_MS = 400;

interface ChannelViewProps {
  /** Ses kanalı seçiliyken ana alanda gösterilecek metin kanalı (override) */
  displayChannelId?: string;
}

export default function ChannelView({ displayChannelId }: ChannelViewProps = {}) {
  const { serverId, channelId: paramChannelId } = useParams<{ serverId: string; channelId: string }>();
  const channelId = displayChannelId ?? paramChannelId ?? null;
  const [input, setInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [fileWarning, setFileWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(e.target.files ?? []);
      const tooLarge = selected.filter((f) => f.size > MAX_FILE_SIZE);
      const valid = selected.filter((f) => f.size <= MAX_FILE_SIZE);

      if (tooLarge.length > 0) {
        const names = tooLarge.map((f) => f.name).join(', ');
        setFileWarning(
          `Maksimum dosya boyutu 50 MB. Şu dosyalar çok büyük: ${names}`,
        );
        setTimeout(() => setFileWarning(null), 5000);
      }

      if (valid.length > 0) {
        setPendingFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
    [],
  );

  const removePendingFile = useCallback((index: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if ((!text && pendingFiles.length === 0) || !channelId || sendMessage.isPending) return;
    sendMessage.mutate(
      { content: text, files: pendingFiles.length > 0 ? pendingFiles : undefined },
      {
        onSuccess: () => {
          setInput('');
          setPendingFiles([]);
        },
      },
    );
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
          className="shrink-0 border-t border-border p-4"
        >
          {fileWarning && (
            <div className="mb-2 flex items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <span className="flex-1">{fileWarning}</span>
              <button
                type="button"
                onClick={() => setFileWarning(null)}
                className="shrink-0 rounded-full p-0.5 hover:bg-destructive/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {pendingFiles.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {pendingFiles.map((file, i) => (
                <div
                  key={`${file.name}-${i}`}
                  className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs"
                >
                  {file.type.startsWith('image/') ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="h-8 w-8 rounded object-cover"
                    />
                  ) : null}
                  <span className="max-w-[120px] truncate">{file.name}</span>
                  <span className="text-muted-foreground">
                    ({formatFileSize(file.size)})
                  </span>
                  <button
                    type="button"
                    onClick={() => removePendingFile(i)}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-destructive/20"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
              accept="image/*,video/*,audio/*,application/pdf,text/plain"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!channelId || sendMessage.isPending}
              className="flex items-center justify-center rounded-lg border border-input bg-background p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
              title="Dosya ekle"
            >
              <Paperclip className="h-5 w-5" />
            </button>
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
              disabled={(!input.trim() && pendingFiles.length === 0) || sendMessage.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-50"
            >
              Gönder
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
