import { Outlet, useParams } from 'react-router-dom';
import { MemberSidebar } from '@/components/MemberSidebar';
import { ScreenShareViewer } from '@/components/ScreenShareViewer';

export default function ChannelsLayout() {
  const { serverId } = useParams<{ serverId?: string }>();

  return (
    <div className="flex h-full min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <ScreenShareViewer />
        <Outlet />
      </div>
      <MemberSidebar serverId={serverId} />
    </div>
  );
}
