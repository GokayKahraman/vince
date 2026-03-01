import type { Message } from '@/api/types';

function formatMessageDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return 'Dün ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function MessageCard({ message }: { message: Message }) {
  const author = message.author;
  const name = author?.username ?? 'Anonim';
  const avatarUrl = author?.avatarUrl;

  return (
    <div className="group flex gap-3 px-4 py-1.5 hover:bg-muted/50">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/20 text-sm font-medium text-primary">
        {avatarUrl ? (
          <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span>{name.slice(0, 2).toUpperCase()}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-foreground">{name}</span>
          <span className="text-xs text-muted-foreground">
            {formatMessageDate(message.createdAt)}
          </span>
        </div>
        <p className="break-words text-sm text-foreground/90">{message.content}</p>
      </div>
    </div>
  );
}
