import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useInvitePreview, useJoinInvite, useMe } from '@/api/queries';

export default function InvitePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { data: me, isLoading: meLoading } = useMe();
  const { data: preview, isLoading: previewLoading, isError: previewError } = useInvitePreview(
    code,
    Boolean(code),
  );
  const joinInvite = useJoinInvite(code);

  useEffect(() => {
    if (meLoading) return;
    if (!me?.user && code) {
      navigate(`/login?redirect=${encodeURIComponent(`/invite/${code}`)}`, {
        replace: true,
      });
    }
  }, [me, meLoading, code, navigate]);

  const handleJoin = () => {
    if (!code) return;
    joinInvite.mutate(undefined, {
      onSuccess: (server) => {
        if (server?.id) navigate(`/channels/${server.id}`, { replace: true });
      },
    });
  };

  if (meLoading || !code) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Yükleniyor…</p>
      </div>
    );
  }

  if (!me?.user) {
    return null;
  }

  if (previewLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-muted-foreground">Davet bilgisi alınıyor…</p>
      </div>
    );
  }

  if (previewError || !preview) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-4">
        <h1 className="text-xl font-semibold">Geçersiz veya süresi dolmuş davet</h1>
        <button
          type="button"
          onClick={() => navigate('/channels')}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Ana sayfaya dön
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background p-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold">Sunucuya katıl</h1>
        <p className="mt-2 text-muted-foreground">
          <span className="font-medium text-foreground">{preview.serverName}</span>
          <span> sunucusuna davet edildin.</span>
        </p>
        <button
          type="button"
          onClick={handleJoin}
          disabled={joinInvite.isPending}
          className="mt-6 w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {joinInvite.isPending ? 'Katılıyor…' : 'Sunucuya katıl'}
        </button>
        {joinInvite.isError && (
          <p className="mt-2 text-sm text-destructive">
            {(joinInvite.error as Error).message}
          </p>
        )}
      </div>
    </div>
  );
}
