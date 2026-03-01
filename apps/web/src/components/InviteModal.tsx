import { createPortal } from 'react-dom';
import { useState } from 'react';
import { X, Link2, Copy } from 'lucide-react';
import { useCreateInvite } from '@/api/queries';

interface InviteModalProps {
  serverId: string | undefined;
  open: boolean;
  onClose: () => void;
}

export function InviteModal({ serverId, open, onClose }: InviteModalProps) {
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const createInvite = useCreateInvite(serverId);

  const handleCreate = () => {
    if (!serverId) return;
    setInviteUrl(null);
    createInvite.mutate(undefined, {
      onSuccess: (data) => {
        const base = typeof window !== 'undefined' ? window.location.origin : '';
        setInviteUrl(`${base}/invite/${data.code}`);
      },
    });
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleClose = () => {
    setInviteUrl(null);
    onClose();
  };

  if (!open) return null;

  const content = (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60"
        aria-hidden
        onClick={handleClose}
      />
      <div
        className="relative z-10 w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-modal-title"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="invite-modal-title" className="text-lg font-semibold">
            Sunucuya davet et
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-4 space-y-4">
          {!inviteUrl ? (
            <button
              type="button"
              onClick={handleCreate}
              disabled={!serverId || createInvite.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              <Link2 className="h-4 w-4" />
              {createInvite.isPending ? 'Oluşturuluyor…' : 'Davet linki oluştur'}
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Bu linki paylaş. Açan herkes sunucuya katılabilir.</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  className="flex-1 rounded-lg border border-input bg-muted/50 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded-lg border border-input px-3 py-2 text-sm font-medium hover:bg-muted"
                >
                  <Copy className="h-4 w-4" />
                  {copied ? 'Kopyalandı' : 'Kopyala'}
                </button>
              </div>
            </div>
          )}
          {createInvite.isError && (
            <p className="text-sm text-destructive">
              {(createInvite.error as Error).message}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
