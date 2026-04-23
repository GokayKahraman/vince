import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useServers } from '@/api/queries';
import { useAppStore } from '@/store/use-app-store';
import { House, Plus } from 'lucide-react';
import type { Server } from '@/api/types';
import { CreateServerModal } from './CreateServerModal';

export function ServerSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { data: servers, isLoading } = useServers();
  const selectedServerId = useAppStore((s) => s.selectedServerId);
  const setSelectedServer = useAppStore((s) => s.setSelectedServer);

  if (isLoading) {
    return (
      <div className="flex w-16 flex-col items-center gap-2 bg-sidebar p-2">
        <div className="h-12 w-12 animate-pulse rounded-full bg-muted" />
        <div className="h-12 w-12 animate-pulse rounded-full bg-muted" />
      </div>
    );
  }

  const list = (servers ?? []) as Server[];
  const isHome = location.pathname.startsWith('/channels/@me');

  return (
    <div className="flex w-16 flex-col items-center gap-2 border-r border-sidebar-border bg-sidebar p-2">
      <button
        type="button"
        onClick={() => {
          setSelectedServer(null);
          navigate('/channels/@me/friends');
        }}
        className={`flex h-12 w-12 items-center justify-center rounded-full transition hover:rounded-2xl ${
          isHome
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-sidebar-accent'
        }`}
        title="Ana Sayfa"
      >
        <House className="h-5 w-5" />
      </button>
      {list.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => {
            setSelectedServer(s.id);
            navigate(`/channels/${s.id}`);
          }}
          className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full transition hover:rounded-2xl ${
            selectedServerId === s.id
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-sidebar-accent'
          }`}
          title={s.name}
        >
          {s.imageUrl ? (
            <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-lg font-semibold">
              {s.name.slice(0, 2).toUpperCase()}
            </span>
          )}
        </button>
      ))}
       <button
        type="button"
        onClick={() => setCreateModalOpen(true)}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground transition hover:rounded-2xl hover:bg-primary hover:text-primary-foreground"
        title="Sunucu ekle"
      >
        <Plus className="h-6 w-6" />
      </button>
      <CreateServerModal open={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </div>
  );
}
