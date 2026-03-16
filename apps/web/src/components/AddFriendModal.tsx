import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { User, UserPlus, X } from 'lucide-react';
import { useFriends, useSendFriendRequest, useUserSearch } from '@/api/queries';

interface AddFriendModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddFriendModal({ open, onClose }: AddFriendModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const { data: friends = [] } = useFriends();
  const { data: users = [] } = useUserSearch(searchTerm, searchTerm.trim().length > 1);
  const sendRequest = useSendFriendRequest();

  const friendIds = useMemo(() => new Set(friends.map((friend) => friend.id)), [friends]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-xl rounded-xl border border-border bg-background shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-friend-title"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-muted-foreground" />
            <h2 id="add-friend-title" className="text-sm font-semibold">
              Arkadas Ekle
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <input
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              if (feedback) setFeedback(null);
            }}
            placeholder="Kullanici adi veya e-posta ara..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />

          {feedback && <p className="text-xs text-muted-foreground">{feedback}</p>}

          {searchTerm.trim().length > 1 && (
            <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
              {users.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sonuc bulunamadi.</p>
              ) : (
                users.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                          <User className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{user.username}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={sendRequest.isPending || friendIds.has(user.id)}
                      onClick={() => {
                        sendRequest.mutate(user.id, {
                          onSuccess: (res) => {
                            if (res.accepted) {
                              setFeedback('Karsilikli istek bulundu, otomatik arkadas oldunuz.');
                            } else if (res.alreadyPending) {
                              setFeedback('Bu kisiye zaten istek gonderdin.');
                            } else {
                              setFeedback('Arkadaslik istegi gonderildi.');
                            }
                          },
                          onError: (err) => setFeedback(err.message),
                        });
                      }}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
                    >
                      {friendIds.has(user.id) ? 'Ekli' : 'Ekle'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
