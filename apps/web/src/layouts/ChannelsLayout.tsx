import { Outlet, useParams } from 'react-router-dom';
import { MemberSidebar } from '@/components/MemberSidebar';
import { VoiceChannelView } from '@/components/VoiceChannelView';
import { useChannels } from '@/api/queries';
import type { Channel } from '@/api/types';

export default function ChannelsLayout() {
  const { serverId, channelId } = useParams<{ serverId?: string; channelId?: string }>();
  const { data: channelsData } = useChannels(serverId, Boolean(serverId));
  const channels = (channelsData ?? []) as Channel[];

  const currentChannel = channels.find((ch) => ch.id === channelId);
  const isVoiceChannel = currentChannel?.type === 'VOICE';

  return (
    <div className="flex h-full min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {isVoiceChannel && currentChannel ? (
          <VoiceChannelView channelId={currentChannel.id} channelName={currentChannel.name} />
        ) : (
          <Outlet />
        )}
      </div>
      <MemberSidebar serverId={serverId} />
    </div>
  );
}
