import { useParams } from 'react-router-dom';
import { useChannels } from '@/api/queries';
import type { Channel } from '@/api/types';
import ChannelView from './ChannelView';
import VoiceChannelView from './VoiceChannelView';

export default function ChannelRoute() {
  const { serverId, channelId } = useParams<{ serverId: string; channelId: string }>();
  const { data: channels, isLoading } = useChannels(serverId ?? undefined, Boolean(serverId));

  const list = (channels ?? []) as Channel[];
  const channel = channelId ? list.find((c) => c.id === channelId) : null;

  if (isLoading || !channelId) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground">
        Yükleniyor...
      </div>
    );
  }

  if (channel?.type === 'VOICE') {
    return <VoiceChannelView />;
  }

  return <ChannelView />;
}
