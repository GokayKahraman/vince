import { useParams } from 'react-router-dom';
import { useServers } from '@/api/queries';

export default function SelectChannelPlaceholder() {
  const { serverId } = useParams<{ serverId: string }>();
  const { data: servers } = useServers();

  const list = (servers ?? []) as { id: string; name: string }[];
  const server = list.find((s) => s.id === serverId);
  const name = server?.name ?? 'bu';

  return (
    <div className="flex flex-1 flex-col items-center justify-center text-muted-foreground">
      <p className="text-lg font-semibold">{name} sunucusuna hoş geldin</p>
      <p className="mt-2 text-sm">
        Soldan bir metin veya ses kanalı seçerek sohbete başlayabilirsin.
      </p>
    </div>
  );
}
