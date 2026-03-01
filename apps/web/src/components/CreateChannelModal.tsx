import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useCreateChannel } from '@/api/queries';
import { createChannelSchema, type CreateChannelFormData } from '@/lib/validations';

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
const errorClass = 'mt-1 text-sm text-destructive';

interface CreateChannelModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateChannelModal({ open, onClose }: CreateChannelModalProps) {
  const { serverId } = useParams<{ serverId: string }>();
  const navigate = useNavigate();
  const createChannel = useCreateChannel(serverId);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateChannelFormData>({
    resolver: zodResolver(createChannelSchema),
    defaultValues: { name: '', type: 'TEXT' as const },
  });

  const onSubmit = (data: CreateChannelFormData) => {
    const name = data.name.trim();
    createChannel.mutate(
      { name, type: data.type },
      {
        onSuccess: (channel: unknown) => {
          const id = (channel as { id?: string })?.id;
          reset();
          onClose();
          if (id && serverId) navigate(`/channels/${serverId}/${id}`);
        },
      }
    );
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60"
        aria-hidden
        onClick={onClose}
      />
      <div
        className="relative z-10 w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-channel-title"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="create-channel-title" className="text-lg font-semibold">
            Kanal oluştur
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 flex flex-col gap-4">
          <div>
            <label htmlFor="channel-name" className="mb-1 block text-sm font-medium">
              Kanal adı
            </label>
            <input
              id="channel-name"
              type="text"
              placeholder="genel"
              className={inputClass}
              {...register('name')}
            />
            {errors.name && (
              <p className={errorClass} role="alert">
                {errors.name.message}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="channel-type" className="mb-1 block text-sm font-medium">
              Tip
            </label>
            <select
              id="channel-type"
              className={inputClass}
              {...register('type')}
            >
              <option value="TEXT">Metin</option>
              <option value="VOICE">Ses</option>
            </select>
          </div>
          {createChannel.isError && (
            <p className="text-sm text-destructive" role="alert">
              {(createChannel.error as Error).message}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={createChannel.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {createChannel.isPending ? 'Oluşturuluyor…' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
