import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import type { Attachment, Message } from '@/api/types';
import { getBaseUrl } from '@/api/client';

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function attachmentUrl(a: Attachment): string {
  return `${getBaseUrl()}${a.url}`;
}

function AttachmentPreview({ attachment }: { attachment: Attachment }) {
  const [expanded, setExpanded] = useState(false);
  const url = attachmentUrl(attachment);

  if (attachment.mimeType.startsWith('image/')) {
    return (
      <>
        <button type="button" onClick={() => setExpanded(true)} className="block">
          <img
            src={url}
            alt={attachment.fileName}
            className="max-h-64 max-w-xs rounded-md object-contain"
            loading="lazy"
          />
        </button>
        {expanded && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
            onClick={() => setExpanded(false)}
          >
            <img
              src={url}
              alt={attachment.fileName}
              className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
            />
          </div>
        )}
      </>
    );
  }

  if (attachment.mimeType.startsWith('video/')) {
    return (
      <video
        src={url}
        controls
        preload="metadata"
        className="max-h-72 max-w-sm rounded-md"
      />
    );
  }

  if (attachment.mimeType.startsWith('audio/')) {
    return <audio src={url} controls preload="metadata" className="w-full max-w-sm" />;
  }

  return (
    <a
      href={url}
      download={attachment.fileName}
      className="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm transition-colors hover:bg-muted"
    >
      <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 truncate">{attachment.fileName}</span>
      <span className="shrink-0 text-xs text-muted-foreground">
        ({formatFileSize(attachment.fileSize)})
      </span>
      <Download className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
    </a>
  );
}

export function MessageCard({ message }: { message: Message }) {
  const author = message.author;
  const name = author?.username ?? 'Anonim';
  const avatarUrl = author?.avatarUrl;
  const attachments = message.attachments ?? [];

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
        {message.content && (
          <p className="break-words text-sm text-foreground/90">{message.content}</p>
        )}
        {attachments.length > 0 && (
          <div className="mt-1.5 flex flex-col gap-2">
            {attachments.map((a) => (
              <AttachmentPreview key={a.id} attachment={a} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
