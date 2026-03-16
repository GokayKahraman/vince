import { User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  useAcceptFriendRequest,
  useFriendRequests,
  useFriends,
  useOpenDmConversation,
  useRejectFriendRequest,
} from '@/api/queries';

export default function FriendsView() {
  const navigate = useNavigate();
  const { data: friends = [] } = useFriends();
  const { data: requests } = useFriendRequests();
  const acceptRequest = useAcceptFriendRequest();
  const rejectRequest = useRejectFriendRequest();
  const openDm = useOpenDmConversation();
  const incomingRequests = requests?.incoming ?? [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border px-5 py-4">
        <h1 className="text-lg font-semibold">Arkadaslar</h1>
        <p className="text-sm text-muted-foreground">
          Arkadas ekle, istekleri yonet ve DM baslat.
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
        {incomingRequests.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Gelen Istekler
            </h2>
            {incomingRequests.map((request) => (
              <div key={request.id} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2">
                  {request.user.avatarUrl ? (
                    <img src={request.user.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  )}
                  <p className="text-sm font-medium">{request.user.username}</p>
                </div>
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
            ))}
          </section>
        )}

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
                <div className="flex min-w-0 items-center gap-2">
                  {friend.avatarUrl ? (
                    <img src={friend.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
                      <User className="h-4 w-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{friend.username}</p>
                    <p className="text-xs text-muted-foreground">
                      {friend.online ? 'Cevrimici' : 'Cevrimdisi'}
                    </p>
                  </div>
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
