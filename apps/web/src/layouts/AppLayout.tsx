import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAppStore } from '@/store/use-app-store';
import { useSocketStore } from '@/store/use-socket-store';
import { useServers, useMe, useLogout } from '@/api/queries';
import { getToken } from '@/api/client';
import { ServerSidebar } from '@/components/ServerSidebar';
import { ChannelList } from '@/components/ChannelList';
import { MainArea } from '@/components/MainArea';

export default function AppLayout() {
  const { serverId, channelId } = useParams<{ serverId?: string; channelId?: string }>();
  const navigate = useNavigate();
  const { setSelectedServer, setSelectedChannel, sidebarOpen, toggleSidebar, setSidebarOpen } = useAppStore();
  const { data: servers } = useServers();
  const { data: me } = useMe();
  const logout = useLogout();

  // Connect socket when user is logged in
  useEffect(() => {
    if (!me) return;
    const token = getToken();
    if (token) useSocketStore.getState().connect(token);
    return () => useSocketStore.getState().disconnect();
  }, [me]);

  // Sync URL -> store
  useEffect(() => {
    if (serverId) setSelectedServer(serverId);
    else setSelectedServer(null);
  }, [serverId, setSelectedServer]);

  useEffect(() => {
    if (channelId) setSelectedChannel(channelId);
    else setSelectedChannel(null);
  }, [channelId, setSelectedChannel]);

  // Redirect to first server when we have servers and no server in URL
  useEffect(() => {
    const list = (servers ?? []) as { id: string }[];
    if (list.length > 0 && !serverId) {
      navigate(`/channels/${list[0].id}`, { replace: true });
    }
  }, [servers, serverId, navigate]);

  // On mobile, close sidebar when navigating to a channel/server
  useEffect(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    if (isMobile && (serverId || channelId)) setSidebarOpen(false);
  }, [serverId, channelId, setSidebarOpen]);

  return (
    <div className="flex h-screen flex-col bg-background">
      <div className="relative flex flex-1 overflow-hidden">
        {/* Sidebars: on mobile overlay when open; always visible on md+ */}
        <div
          className={`shrink-0 ${
            sidebarOpen ? 'absolute inset-y-0 left-0 z-40 flex' : 'hidden'
          } md:relative md:flex md:z-0`}
        >
          {sidebarOpen && (
            <div
              className="fixed inset-0 z-30 bg-black/50 md:hidden"
              aria-hidden
              onClick={toggleSidebar}
            />
          )}
          <div className="relative z-40 flex">
            <ServerSidebar />
            <ChannelList />
          </div>
        </div>
        <div className="flex flex-1 flex-col min-w-0">
          <header className="flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
            <button
              type="button"
              onClick={toggleSidebar}
              className="rounded p-2 text-muted-foreground hover:bg-muted hover:text-foreground md:hidden"
              aria-label="Menüyü aç"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm text-muted-foreground md:block">Vince</span>
            <button
              type="button"
              onClick={() => {
                useSocketStore.getState().disconnect();
                logout();
                navigate('/login', { replace: true });
              }}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Çıkış
            </button>
          </header>
          <MainArea />
        </div>
      </div>
    </div>
  );
}
