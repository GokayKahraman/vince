import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useAcceptFriendRequest,
  useFriendRequests,
  useFriends,
  useOpenDmConversation,
  useRejectFriendRequest,
  useSendFriendRequest,
  useUserSearch,
} from '@/api/queries';

export default function FriendsView() {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: friends = [] } = useFriends();
  const { data: requests } = useFriendRequests();
  const { data: users = [] } = useUserSearch(searchTerm, searchTerm.trim().length > 1);
  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const rejectRequest = useRejectFriendRequest();
  const openDm = useOpenDmConversation();

  const friendIds = useMemo(() => new Set(friends.map((f) => f.id)), [friends]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border px-5 py-4">
        <h1 className="text-lg font-semibold">Arkadaslar</h1>
        <p className="text-sm text-muted-foreground">
          Arkadas ekle, istekleri yonet ve DM baslat.
        </p>
      </div>

      <div className="border-b border-border px-5 py-4">
        <label className="mb-2 block text-sm font-medium">Arkadas ekle</label>
        <input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Kullanici adi veya e-posta ara..."
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        {feedback && (
          <p className="mt-2 text-xs text-muted-foreground">{feedback}</p>
        )}
        {searchTerm.trim().length > 1 && (
          <div className="mt-3 space-y-2">
            {users.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sonuc bulunamadi.</p>
            ) : (
              users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="h-8 w-8 overflow-hidden rounded-full bg-muted">
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                      ) : null}
                    </div>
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

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Gelen Istekler
          </h2>
          {(requests?.incoming ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Bekleyen istek yok.</p>
          ) : (
            requests?.incoming.map((request) => (
              <div key={request.id} className="rounded-md border border-border p-3">
                <p className="text-sm font-medium">{request.user.username}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => acceptRequest.mutate(request.id)}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    Kabul
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectRequest.mutate(request.id)}
                    className="rounded bg-zinc-700 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    Reddet
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Arkadas Listesi
          </h2>
          {friends.length === 0 ? (
            <p className="text-sm text-muted-foreground">Henuz arkadasin yok.</p>
          ) : (
            friends.map((friend) => (
              <div
                key={friend.id}
                className="flex items-center justify-between rounded-md border border-border p-3"
              >
                <div>
                  <p className="text-sm font-medium">{friend.username}</p>
                  <p className="text-xs text-muted-foreground">
                    {friend.online ? 'Cevrimici' : 'Cevrimdisi'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openDm.mutate(friend.id, {
                      onSuccess: (conversation) => {
                        navigate(`/channels/@me/dm/${conversation.id}`);
                      },
                    })
                  }
                  className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  DM Ac
                </button>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
