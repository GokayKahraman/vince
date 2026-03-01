import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { useCreateServer } from '@/api/queries';
import { createServerSchema, type CreateServerFormData } from '@/lib/validations';

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
const errorClass = 'mt-1 text-sm text-destructive';

interface CreateServerModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateServerModal({ open, onClose }: CreateServerModalProps) {
  const navigate = useNavigate();
  const createServer = useCreateServer();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateServerFormData>({
    resolver: zodResolver(createServerSchema),
    defaultValues: { name: '', imageUrl: '' },
  });

  const onSubmit = (data: CreateServerFormData) => {
    const body: { name: string; imageUrl?: string } = {
      name: data.name.trim(),
    };
    if (data.imageUrl?.trim()) body.imageUrl = data.imageUrl.trim();
    createServer.mutate(body, {
      onSuccess: (server: unknown) => {
        const id = (server as { id?: string })?.id;
        reset();
        onClose();
        if (id) navigate(`/channels/${id}`);
      },
    });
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
        aria-labelledby="create-server-title"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <h2 id="create-server-title" className="text-lg font-semibold">
            Sunucu oluştur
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
            <label htmlFor="server-name" className="mb-1 block text-sm font-medium">
              Sunucu adı
            </label>
            <input
              id="server-name"
              type="text"
              placeholder="Örn. Arkadaşlar"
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
            <label htmlFor="server-imageUrl" className="mb-1 block text-sm font-medium">
              Avatar URL <span className="text-muted-foreground">(isteğe bağlı)</span>
            </label>
            <input
              id="server-imageUrl"
              type="url"
              placeholder="https://..."
              className={inputClass}
              {...register('imageUrl')}
            />
            {errors.imageUrl && (
              <p className={errorClass} role="alert">
                {errors.imageUrl.message}
              </p>
            )}
          </div>
          {createServer.isError && (
            <p className="text-sm text-destructive" role="alert">
              {(createServer.error as Error).message}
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
              disabled={createServer.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {createServer.isPending ? 'Oluşturuluyor…' : 'Oluştur'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
