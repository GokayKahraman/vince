import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Mic,
  MonitorOff,
  Phone,
  Video,
  Send,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { useUserVolumeStore } from '@/store/use-user-volume-store';

export interface ContextMenuUser {
  userId: string;
  username: string;
  avatarUrl?: string | null;
  online?: boolean;
  isMuted?: boolean;
  isDeafened?: boolean;
}

interface UserContextMenuProps {
  user: ContextMenuUser;
  position: { x: number; y: number };
  isSelf: boolean;
  canCall?: boolean;
  showAddFriend?: boolean;
  isLocallyMuted?: boolean;
  isRemoteVideoHidden?: boolean;
  onClose: () => void;
  onVolumeChange?: (userId: string, volume: number) => void;
  onSendMessage?: () => void;
  onCall?: (mode: 'audio' | 'video') => void;
  onAddFriend?: () => void;
  onOpenProfile?: () => void;
  onToggleLocalMute?: (next: boolean) => void;
  onToggleRemoteVideoHidden?: (next: boolean) => void;
}

export function UserContextMenu({
  user,
  position,
  isSelf,
  canCall = true,
  showAddFriend = true,
  isLocallyMuted = false,
  isRemoteVideoHidden = false,
  onClose,
  onVolumeChange,
  onSendMessage,
  onCall,
  onAddFriend,
  onOpenProfile,
  onToggleLocalMute,
  onToggleRemoteVideoHidden,
}: UserContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const storedVolume = useUserVolumeStore((s) => s.volumes[user.userId] ?? 1);
  const userVolume = Math.round(storedVolume * 100);
  const [menuPos, setMenuPos] = useState(position);

  useEffect(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let x = position.x;
    let y = position.y;

    if (x + rect.width > vw) x = vw - rect.width - 8;
    if (y + rect.height > vh) y = vh - rect.height - 8;
    if (x < 0) x = 8;
    if (y < 0) y = 8;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuPos({ x, y });
  }, [position]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [onClose]);

  const handleVolumeChange = (val: number) => {
    onVolumeChange?.(user.userId, val / 100);
  };

  return createPortal(
    <div
      ref={menuRef}
      className="fixed z-[100] w-56 overflow-hidden rounded-md border border-white/10 bg-zinc-900 py-1.5 shadow-2xl"
      style={{ top: `${menuPos.y}px`, left: `${menuPos.x}px` }}
    >
      {/* Profil */}
      <MenuItem
        icon={<UserRound className="h-4 w-4" />}
        label="Profil"
        onClick={() => {
          onOpenProfile?.();
          onClose();
        }}
      />

      {!isSelf && (
        <>
          <MenuItem
            icon={<Send className="h-4 w-4" />}
            label="Mesaj Gonder"
            onClick={() => {
              onSendMessage?.();
              onClose();
            }}
          />
          {canCall && (
            <>
              <MenuItem
                icon={<Phone className="h-4 w-4" />}
                label="Sesli Ara"
                onClick={() => {
                  onCall?.('audio');
                  onClose();
                }}
              />
              <MenuItem
                icon={<Video className="h-4 w-4" />}
                label="Goruntulu Ara"
                onClick={() => {
                  onCall?.('video');
                  onClose();
                }}
              />
            </>
          )}
        </>
      )}

      <Divider />

      {/* Kullanıcı Ses Seviyesi - only for other users */}
      {!isSelf && (
        <>
          <div className="px-2 py-1.5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-400">Kullanıcı Ses Seviyesi</p>
              <span className="text-[11px] tabular-nums text-zinc-400">{userVolume}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={userVolume}
              onChange={(e) => handleVolumeChange(parseInt(e.target.value, 10))}
              className="context-menu-slider w-full cursor-pointer appearance-none rounded-full"
              style={{
                height: '4px',
                background: `linear-gradient(to right, #6366f1 ${userVolume / 2}%, #3f3f46 ${userVolume / 2}%)`,
              }}
            />
          </div>
          <Divider />
        </>
      )}

      {/* Moderation controls - only for other users */}
      {!isSelf && (
        <>
          <CheckboxItem
            label="Sustur"
            icon={<MutedMicIcon />}
            checked={isLocallyMuted}
            onChange={(next) => onToggleLocalMute?.(next)}
          />
          <CheckboxItem
            label="Görüntüyü devre dışı bırak"
            icon={<MonitorOff className="h-4 w-4" />}
            checked={isRemoteVideoHidden}
            onChange={(next) => onToggleRemoteVideoHidden?.(next)}
          />
          <Divider />
        </>
      )}

      {!isSelf && (
        <>
          {showAddFriend && (
            <>
              <Divider />
              <MenuItem
                icon={<UserPlus className="h-4 w-4" />}
                label="Arkadas Ekle"
                onClick={() => {
                  onAddFriend?.();
                  onClose();
                }}
              />
              <Divider />
            </>
          )}
          <MenuItem
            label="Engelle"
            onClick={onClose}
            danger
          />
        </>
      )}
    </div>,
    document.body,
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon?: React.ReactNode;
  label: string;
  onClick?: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm transition ${
        danger
          ? 'text-red-400 hover:bg-red-500/20 hover:text-red-300'
          : 'text-zinc-300 hover:bg-indigo-500/30 hover:text-white'
      }`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{label}</span>
    </button>
  );
}

function CheckboxItem({
  label,
  icon,
  checked,
  onChange,
}: {
  label: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm text-zinc-300 transition hover:bg-indigo-500/30 hover:text-white"
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{label}</span>
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
          checked
            ? 'border-indigo-500 bg-indigo-500'
            : 'border-zinc-500 bg-transparent'
        }`}
      >
        {checked && (
          <svg className="h-3 w-3 text-white" viewBox="0 0 12 12" fill="none">
            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </button>
  );
}

function Divider() {
  return <div className="my-1 h-px bg-white/10" />;
}

function MutedMicIcon() {
  return (
    <span className="relative inline-flex h-4 w-4 items-center justify-center">
      <Mic className="h-4 w-4" />
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="block h-[1.5px] w-5 rotate-[-45deg] rounded bg-current" />
      </span>
    </span>
  );
}

