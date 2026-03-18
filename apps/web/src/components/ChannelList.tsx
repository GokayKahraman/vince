import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useChannels, useDmConversations, useFriends, useMe, useOpenDmConversation, useSendFriendRequest } from '@/api/queries';
import { useAppStore } from '@/store/use-app-store';
import { useSocketStore } from '@/store/use-socket-store';
import { useVoiceUiStore } from '@/store/use-voice-ui-store';
import { Camera, Hash, Headphones, Link2, Mic, Plus, User } from 'lucide-react';
import type { Channel } from '@/api/types';
import { CreateChannelModal } from './CreateChannelModal';
import { InviteModal } from './InviteModal';
import { VoiceControls } from './VoiceControls';
import { StreamPreviewTooltip } from './StreamPreviewTooltip';
import { UserContextMenu, type ContextMenuUser } from './UserContextMenu';
import { UserProfileModal } from './UserProfileModal';
import { useScreenShareStreamStore } from '@/store/use-screen-share-stream-store';
import { useUserVolumeStore } from '@/store/use-user-volume-store';

export function ChannelList() {
  const { serverId } = useParams<{ serverId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [hoveredStreamer, setHoveredStreamer] = useState<{
    userId: string;
    username: string;
    rect: DOMRect;
  } | null>(null);
  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setWatchingUserId = useScreenShareStreamStore((s) => s.setWatchingUserId);
  const [contextMenu, setContextMenu] = useState<{
    user: ContextMenuUser;
    position: { x: number; y: number };
  } | null>(null);
  const [profileUser, setProfileUser] = useState<ContextMenuUser | null>(null);
  const setUserVolume = useUserVolumeStore((s) => s.setUserVolume);
  const localVolumes = useUserVolumeStore((s) => s.volumes);
  const hiddenVideos = useUserVolumeStore((s) => s.hiddenVideos);
  const setLocalMute = useUserVolumeStore((s) => s.setLocalMute);
  const setRemoteVideoHidden = useUserVolumeStore((s) => s.setRemoteVideoHidden);
  const sendFriendRequest = useSendFriendRequest();
  const openDmConversation = useOpenDmConversation();
  const { data: dmConversations = [] } = useDmConversations();
  const { data: friends = [] } = useFriends();
  const { data: me } = useMe();
  const myUserId = me?.user?.id;
  const friendIds = useMemo(() => new Set(friends.map((friend) => friend.id)), [friends]);
  const selectedServerId = useAppStore((s) => s.selectedServerId);
  const selectedChannelId = useAppStore((s) => s.selectedChannelId);
  const setSelectedChannel = useAppStore((s) => s.setSelectedChannel);
  const setLastTextChannelForServer = useAppStore((s) => s.setLastTextChannelForServer);
  const activeVoiceChannelId = useVoiceUiStore((s) => s.activeChannelId);
  const setActiveVoiceChannel = useVoiceUiStore((s) => s.setActiveVoiceChannel);
  const subscribeToServer = useSocketStore((s) => s.subscribeToServer);
  const isSocketConnected = useSocketStore((s) => s.isConnected);
  const voiceStateByChannel = useSocketStore((s) => s.voiceStateByChannel);
  const incomingFriendRequestCount = useSocketStore((s) => s.incomingFriendRequestCount);
  const dmUnreadByConversation = useSocketStore((s) => s.dmUnreadByConversation);
  const { data: channels, isLoading } = useChannels(
    selectedServerId ?? undefined,
    Boolean(selectedServerId),
  );
  const isHomeMode = location.pathname.startsWith('/channels/@me');

  useEffect(() => {
    if (selectedServerId && isSocketConnected) {
      subscribeToServer(selectedServerId);
    }
  }, [selectedServerId, isSocketConnected, subscribeToServer]);

  if (isHomeMode) {
    return (
      <div className="flex w-60 flex-col border-r border-sidebar-border bg-sidebar">
        <div className="border-b border-sidebar-border px-4 py-3">
          <h2 className="text-sm font-semibold">Arkadaslar ve DM</h2>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          <button
            type="button"
            onClick={() => navigate('/channels/@me/friends')}
            className={`mb-2 flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition ${
              location.pathname === '/channels/@me/friends' || location.pathname === '/channels/@me'
                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
            }`}
          >
            <User className="h-4 w-4 shrink-0" />
            <span>Arkadaslar</span>
            {incomingFriendRequestCount > 0 && (
              <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                {incomingFriendRequestCount}
              </span>
            )}
          </button>
          <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Direkt Mesajlar
          </p>
          {dmConversations.length === 0 ? (
            <p className="px-2 py-1 text-sm text-muted-foreground">Henuz DM yok.</p>
          ) : (
            dmConversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => navigate(`/channels/@me/dm/${conversation.id}`)}
                className={`mt-0.5 flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition ${
                  location.pathname === `/channels/@me/dm/${conversation.id}`
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
                }`}
              >
                {conversation.peer?.avatarUrl ? (
                  <img
                    src={conversation.peer.avatarUrl}
                    alt=""
                    className="h-6 w-6 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
                <span className="truncate">{conversation.peer?.username ?? 'DM'}</span>
                {(dmUnreadByConversation[conversation.id] ?? 0) > 0 && (
                  <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {dmUnreadByConversation[conversation.id]}
                  </span>
                )}
              </button>
            ))
          )}
        </nav>
      </div>
    );
  }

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
            setSelectedChannel(ch.id);
            navigate(`/channels/${serverId}/${ch.id}`);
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
                className={`flex cursor-pointer items-center gap-2 rounded px-1.5 py-0.5 text-xs hover:bg-sidebar-accent/30 ${
                  m.isSpeaking ? 'text-foreground' : 'text-muted-foreground'
                }`}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextMenu({
                    user: {
                      userId: m.userId,
                      username: m.username,
                      avatarUrl: m.avatarUrl,
                      online: true,
                      isMuted: m.isMuted,
                      isDeafened: m.isDeafened,
                    },
                    position: { x: e.clientX, y: e.clientY },
                  });
                }}
                onMouseEnter={
                  m.isScreenSharing && m.userId !== myUserId
                    ? (e) => {
                        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
                        if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        hoverTimeoutRef.current = setTimeout(() => {
                          setHoveredStreamer({ userId: m.userId, username: m.username, rect });
                        }, 300);
                      }
                    : undefined
                }
                onMouseLeave={
                  m.isScreenSharing && m.userId !== myUserId
                    ? () => {
                        if (hoverTimeoutRef.current) {
                          clearTimeout(hoverTimeoutRef.current);
                          hoverTimeoutRef.current = null;
                        }
                        closeTimeoutRef.current = setTimeout(() => {
                          setHoveredStreamer(null);
                        }, 150);
                      }
                    : undefined
                }
              >
                {m.avatarUrl ? (
                  <img
                    src={m.avatarUrl}
                    alt=""
                    className={`h-6 w-6 shrink-0 rounded-full object-cover ${
                      m.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-sidebar' : ''
                    }`}
                  />
                ) : (
                  <div
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted ${
                      m.isSpeaking ? 'ring-2 ring-emerald-400 ring-offset-1 ring-offset-sidebar' : ''
                    }`}
                  >
                    <User className="h-6 w-6" />
                  </div>
                )}
                <span className="truncate">{m.username}</span>
                {m.isScreenSharing && (
                  <span className="ml-1 inline-flex items-center rounded bg-red-600 px-1 py-0.5 text-[9px] font-bold leading-none text-white">
                    YAYINDA
                  </span>
                )}
                {m.isCameraOn && (
                  <Camera className="ml-1 h-3 w-3 shrink-0 text-emerald-400" />
                )}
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
      {contextMenu && (
        <UserContextMenu
          user={contextMenu.user}
          position={contextMenu.position}
          isSelf={contextMenu.user.userId === myUserId}
          canCall={friendIds.has(contextMenu.user.userId)}
          showAddFriend={!friendIds.has(contextMenu.user.userId)}
          isLocallyMuted={(localVolumes[contextMenu.user.userId] ?? 1) === 0}
          isRemoteVideoHidden={hiddenVideos[contextMenu.user.userId] ?? false}
          onClose={() => setContextMenu(null)}
          onVolumeChange={setUserVolume}
          onOpenProfile={() => setProfileUser(contextMenu.user)}
          onToggleLocalMute={(next) => setLocalMute(contextMenu.user.userId, next)}
          onToggleRemoteVideoHidden={(next) =>
            setRemoteVideoHidden(contextMenu.user.userId, next)
          }
          onSendMessage={() => {
            openDmConversation.mutate(contextMenu.user.userId, {
              onSuccess: (conversation) => {
                setContextMenu(null);
                navigate(`/channels/@me/dm/${conversation.id}`);
              },
            });
          }}
          onCall={(mode) => {
            openDmConversation.mutate(contextMenu.user.userId, {
              onSuccess: (conversation) => {
                setContextMenu(null);
                navigate(`/channels/@me/dm/${conversation.id}?call=${mode}`);
              },
            });
          }}
          onAddFriend={() => {
            sendFriendRequest.mutate(contextMenu.user.userId, {
              onSuccess: () => setContextMenu(null),
            });
          }}
        />
      )}
      <UserProfileModal
        open={Boolean(profileUser)}
        user={profileUser}
        showActions={Boolean(profileUser && profileUser.userId !== myUserId)}
        canCall={profileUser ? friendIds.has(profileUser.userId) : false}
        showAddFriend={profileUser ? !friendIds.has(profileUser.userId) : false}
        onClose={() => setProfileUser(null)}
        onSendMessage={() => {
          if (!profileUser) return;
          openDmConversation.mutate(profileUser.userId, {
            onSuccess: (conversation) => {
              setProfileUser(null);
              navigate(`/channels/@me/dm/${conversation.id}`);
            },
          });
        }}
        onCall={(mode) => {
          if (!profileUser || !friendIds.has(profileUser.userId)) return;
          openDmConversation.mutate(profileUser.userId, {
            onSuccess: (conversation) => {
              setProfileUser(null);
              navigate(`/channels/@me/dm/${conversation.id}?call=${mode}`);
            },
          });
        }}
        onAddFriend={() => {
          if (!profileUser) return;
          sendFriendRequest.mutate(profileUser.userId, {
            onSuccess: () => setProfileUser(null),
          });
        }}
      />
      {hoveredStreamer &&
        createPortal(
          <StreamPreviewTooltip
            userId={hoveredStreamer.userId}
            username={hoveredStreamer.username}
            anchorRect={hoveredStreamer.rect}
            onMouseEnter={() => {
              if (closeTimeoutRef.current) {
                clearTimeout(closeTimeoutRef.current);
                closeTimeoutRef.current = null;
              }
            }}
            onMouseLeave={() => {
              closeTimeoutRef.current = setTimeout(() => {
                setHoveredStreamer(null);
              }, 150);
            }}
            onWatch={() => {
              setHoveredStreamer(null);
              setWatchingUserId(hoveredStreamer.userId);
            }}
          />,
          document.body,
        )}
    </div>
  );
}
