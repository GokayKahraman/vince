import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Phone, User, Video } from 'lucide-react';
import { useDmConversations, useDmMessages, useFriends, useSendDmMessage } from '@/api/queries';
import { useDmSocket } from '@/api/use-dm-socket';
import { useDirectCall } from '@/api/use-direct-call';
import { useMe } from '@/api/queries';
import { useSocketStore } from '@/store/use-socket-store';
import { useUserVolumeStore } from '@/store/use-user-volume-store';

export default function DmView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { conversationId } = useParams<{ conversationId: string }>();
  const { data: me } = useMe();
  const { data: conversations = [] } = useDmConversations();
  const { data: friends = [] } = useFriends();
  const conversation = conversations.find((item) => item.id === conversationId);
  const peer = conversation?.peer ?? null;
  const canCallPeer = Boolean(peer?.id && friends.some((friend) => friend.id === peer.id));
  const isPeerVideoHidden = useUserVolumeStore((s) =>
    peer?.id ? (s.hiddenVideos[peer.id] ?? false) : false,
  );
  const [input, setInput] = useState('');

  const { data, isLoading } = useDmMessages(conversationId);
  const sendMessage = useSendDmMessage(conversationId);
  const resetDmUnread = useSocketStore((s) => s.resetDmUnread);
  useDmSocket(conversationId);

  useEffect(() => {
    if (!conversationId) return;
    resetDmUnread(conversationId);
  }, [conversationId, resetDmUnread]);

  const {
    incomingCall,
    activeCall,
    ringingCallId,
    statusText,
    localStreamRef,
    remoteStreamRef,
    startCall,
    acceptIncoming,
    rejectIncoming,
    endCall,
  } = useDirectCall(conversationId, peer?.id);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [activeCall, localStreamRef, remoteStreamRef]);

  const messages = useMemo(() => {
    if (!data?.pages?.length) return [];
    return [...data.pages].reverse().flatMap((p) => [...p.items].reverse());
  }, [data]);

  useEffect(() => {
    const autoCall = searchParams.get('call');
    if (!autoCall || !conversationId || !peer?.id) return;
    if ((autoCall === 'audio' || autoCall === 'video') && canCallPeer) {
      startCall(autoCall);
    }
    searchParams.delete('call');
    setSearchParams(searchParams, { replace: true });
  }, [canCallPeer, conversationId, peer?.id, searchParams, setSearchParams, startCall]);

  if (!conversationId || !conversation) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-muted-foreground">
        DM secilmedi.
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex min-w-0 items-center gap-2">
          {peer?.avatarUrl ? (
            <img src={peer.avatarUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
              <User className="h-4 w-4 text-muted-foreground" />
            </div>
          )}
          <span className="truncate font-semibold">{peer?.username ?? 'DM'}</span>
        </div>
        {canCallPeer && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => startCall('audio')}
              className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Sesli ara"
            >
              <Phone className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => startCall('video')}
              className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Goruntulu ara"
            >
              <Video className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      {(incomingCall || ringingCallId || activeCall || statusText) && (
        <div className="border-b border-border bg-muted/30 px-4 py-2 text-sm">
          {incomingCall && (
            <div className="flex items-center justify-between gap-3">
              <span>Gelen {incomingCall.mode === 'video' ? 'goruntulu' : 'sesli'} arama</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={acceptIncoming}
                  className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                >
                  Kabul
                </button>
                <button
                  type="button"
                  onClick={rejectIncoming}
                  className="rounded bg-zinc-700 px-2.5 py-1 text-xs font-medium text-white"
                >
                  Reddet
                </button>
              </div>
            </div>
          )}
          {!incomingCall && (
            <div className="flex items-center justify-between">
              <span>{statusText ?? (activeCall ? 'Arama aktif' : 'Araniyor...')}</span>
              {(activeCall || ringingCallId) && (
                <button
                  type="button"
                  onClick={endCall}
                  className="rounded bg-destructive px-2.5 py-1 text-xs font-medium text-destructive-foreground"
                >
                  Sonlandir
                </button>
              )}
            </div>
          )}
          {activeCall && (
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
              <video ref={localVideoRef} autoPlay playsInline muted className="h-40 w-full rounded-md bg-black object-contain" />
              {isPeerVideoHidden ? (
                <div className="flex h-40 w-full items-center justify-center rounded-md bg-black text-xs text-muted-foreground">
                  Bu kullanicinin goruntusu gizlendi
                </div>
              ) : (
                <video ref={remoteVideoRef} autoPlay playsInline className="h-40 w-full rounded-md bg-black object-contain" />
              )}
            </div>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Mesajlar yukleniyor...</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">Henuz mesaj yok.</p>
        ) : (
          messages.map((message) => {
            const mine = message.authorId === me?.user?.id;
            return (
              <div
                key={message.id}
                className={`flex max-w-full items-end gap-2 text-sm ${mine ? 'justify-end' : ''}`}
              >
                {!mine &&
                  (message.author?.avatarUrl ? (
                    <img src={message.author.avatarUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  ))}
                <div
                  className={`rounded-lg px-3 py-2 ${
                    mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                  }`}
                >
                  {!mine && (
                    <p className="mb-0.5 text-xs font-semibold text-muted-foreground">
                      {message.author?.username ?? 'Kullanici'}
                    </p>
                  )}
                  <p>{message.content}</p>
                </div>
                 {mine && (message.author?.avatarUrl ? (
                    <img src={message.author.avatarUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  ))}
              </div>
            );
          })
        )}
      </div>

      <form
        className="shrink-0 border-t border-border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const content = input.trim();
          if (!content || sendMessage.isPending) return;
          sendMessage.mutate(
            { content },
            {
              onSuccess: () => setInput(''),
            },
          );
        }}
      >
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`${peer?.username ?? 'kisi'} kullanicisina yaz...`}
            className="flex-1 rounded-lg border border-input bg-background px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={!input.trim() || sendMessage.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            Gonder
          </button>
        </div>
      </form>
    </div>
  );
}
