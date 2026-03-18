import { createPortal } from 'react-dom';
import { Phone, Send, User, UserPlus, Video, X } from 'lucide-react';

interface UserProfileModalUser {
  userId: string;
  username: string;
  avatarUrl?: string | null;
  online?: boolean;
}

interface UserProfileModalProps {
  open: boolean;
  user: UserProfileModalUser | null;
  showActions?: boolean;
  canCall?: boolean;
  showAddFriend?: boolean;
  onClose: () => void;
  onSendMessage?: () => void;
  onCall?: (mode: 'audio' | 'video') => void;
  onAddFriend?: () => void;
}

export function UserProfileModal({
  open,
  user,
  showActions = true,
  canCall = false,
  showAddFriend = false,
  onClose,
  onSendMessage,
  onCall,
  onAddFriend,
}: UserProfileModalProps) {
  if (!open || !user) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-md rounded-xl border border-border bg-background shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-profile-modal-title"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 id="user-profile-modal-title" className="text-sm font-semibold">
            Profil
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex items-center gap-3">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.username}
                className="h-14 w-14 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted">
                <User className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{user.username}</p>
              <p className="text-xs text-muted-foreground">
                {user.online ? 'Cevrimici' : 'Cevrimdisi'}
              </p>
            </div>
          </div>

          {showActions && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={onSendMessage}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted"
              >
                <Send className="h-4 w-4" />
                Mesaj Gonder
              </button>
              {canCall && (
                <>
                  <button
                    type="button"
                    onClick={() => onCall?.('audio')}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted"
                  >
                    <Phone className="h-4 w-4" />
                    Sesli Ara
                  </button>
                  <button
                    type="button"
                    onClick={() => onCall?.('video')}
                    className="inline-flex items-center justify-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted"
                  >
                    <Video className="h-4 w-4" />
                    Goruntulu Ara
                  </button>
                </>
              )}
              {showAddFriend && (
                <button
                  type="button"
                  onClick={onAddFriend}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted"
                >
                  <UserPlus className="h-4 w-4" />
                  Arkadas Ekle
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
