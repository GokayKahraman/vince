import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useFriends, useMe, useOpenDmConversation, useSendFriendRequest, useServerMembers } from '@/api/queries';
import type { ServerMember } from '@/api/types';
import { useSocketStore } from '@/store/use-socket-store';
import { UserContextMenu, type ContextMenuUser } from './UserContextMenu';
import { UserProfileModal } from './UserProfileModal';
import { useUserVolumeStore } from '@/store/use-user-volume-store';

function MemberRow({
  member,
  onContextMenu,
}: {
  member: ServerMember;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const initials = member.username.slice(0, 2).toUpperCase();

  return (
    <div className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 hover:bg-sidebar-accent/50" onContextMenu={onContextMenu}>
      <div className="relative shrink-0">
        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary/20 text-xs font-medium text-primary">
          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.username}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <span
          className={`absolute -bottom-0.5 -right-0.5 block h-3 w-3 rounded-full border-2 border-sidebar ${
            member.online ? 'bg-emerald-400' : 'bg-muted-foreground/40'
          }`}
        />
      </div>
      <span
        className={`truncate text-sm ${
          member.online ? 'text-foreground' : 'text-muted-foreground'
        }`}
      >
        {member.username}
      </span>
    </div>
  );
}

function SkeletonRow() {
  return (
    <div className="flex items-center gap-2.5 px-2 py-1.5">
      <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />
      <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
    </div>
  );
}

function usePresenceUpdates(serverId: string | undefined) {
  const socket = useSocketStore((s) => s.socket);
  const qc = useQueryClient();

  useEffect(() => {
    if (!socket || !serverId) return;
    const handler = (payload: { userId: string; online: boolean }) => {
      qc.setQueryData<ServerMember[]>(
        ['servers', serverId, 'members'],
        (old) =>
          old?.map((m) =>
            m.id === payload.userId ? { ...m, online: payload.online } : m,
          ),
      );
    };
    socket.on('presence:update', handler);
    return () => {
      socket.off('presence:update', handler);
    };
  }, [socket, serverId, qc]);
}

export function MemberSidebar({ serverId }: { serverId: string | undefined }) {
  const navigate = useNavigate();
  const { data: members, isLoading } = useServerMembers(serverId);
  const { data: friends = [] } = useFriends();
  const { data: me } = useMe();
  const openDmConversation = useOpenDmConversation();
  const sendFriendRequest = useSendFriendRequest();
  const myUserId = me?.user?.id;
  usePresenceUpdates(serverId);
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
  const friendIds = useMemo(() => new Set(friends.map((friend) => friend.id)), [friends]);

  const handleMemberContextMenu = (member: ServerMember, e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
      user: {
        userId: member.id,
        username: member.username,
        avatarUrl: member.avatarUrl,
        online: member.online,
      },
      position: { x: e.clientX, y: e.clientY },
    });
  };

  const { online, offline } = useMemo(() => {
    const list = members ?? [];
    return {
      online: list.filter((m) => m.online),
      offline: list.filter((m) => !m.online),
    };
  }, [members]);

  if (!serverId) {
    return (
      <aside className="hidden w-60 flex-col border-l border-sidebar-border bg-sidebar lg:flex">
        <div className="flex flex-1 items-center justify-center p-4">
          <p className="text-sm text-muted-foreground">Bir server seçin</p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden w-60 flex-col border-l border-sidebar-border bg-sidebar lg:flex">
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="space-y-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonRow key={i} />
            ))}
          </div>
        ) : (
          <>
            {online.length > 0 && (
              <div className="mb-3">
                <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Çevrim içi — {online.length}
                </p>
                {online.map((m) => (
                  <MemberRow key={m.id} member={m} onContextMenu={(e) => handleMemberContextMenu(m, e)} />
                ))}
              </div>
            )}
            {offline.length > 0 && (
              <div>
                <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Çevrim dışı — {offline.length}
                </p>
                {offline.map((m) => (
                  <MemberRow key={m.id} member={m} onContextMenu={(e) => handleMemberContextMenu(m, e)} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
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
    </aside>
  );
}
