import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { User, X } from 'lucide-react';
import {
  useChangePassword,
  useMe,
  useUpdateProfile,
  useUploadAvatar,
} from '@/api/queries';

const cardClass = 'rounded-xl border border-border bg-card p-5';
const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { data: me } = useMe();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const uploadAvatar = useUploadAvatar();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!me?.user || !open) return;
    setEmail(me.user.email);
    setUsername(me.user.username);
    setCurrentPassword('');
    setNewPassword('');
    setAvatarMessage(null);
  }, [me, open]);

  const onSubmitProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updateProfile.mutate({ email, username });
  };

  const onSubmitPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    changePassword.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('');
          setNewPassword('');
        },
      },
    );
  };

  const onAvatarChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarMessage(null);
    uploadAvatar.mutate(file, {
      onSuccess: () => setAvatarMessage('Avatar güncellendi.'),
      onError: (err) => setAvatarMessage((err as Error).message),
    });
    event.target.value = '';
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" aria-hidden onClick={onClose} />
      <div
        className="relative z-10 flex h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-border bg-background shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 id="settings-title" className="text-lg font-semibold">
            Kullanıcı ayarları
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
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col gap-4">
            <section className={cardClass}>
              <h3 className="mb-3 text-lg font-medium">Avatar</h3>
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                  {me?.user.avatarUrl ? (
                    <img
                      src={me.user.avatarUrl}
                      alt={me.user.username}
                      className="h-14 w-14 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <div className="text-sm text-muted-foreground">
                  <p>PNG/JPG/WebP kabul edilir.</p>
                  <p>Maksimum boyut: 1MB, GIF kabul edilmez.</p>
                </div>
              </div>
              <label className="mt-4 inline-flex cursor-pointer rounded-lg border border-input px-3 py-2 text-sm hover:bg-muted">
                Avatar yükle
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={onAvatarChange}
                  disabled={uploadAvatar.isPending}
                />
              </label>
              {avatarMessage && <p className="mt-2 text-sm">{avatarMessage}</p>}
            </section>

            <section className={cardClass}>
              <h3 className="mb-3 text-lg font-medium">Profil bilgileri</h3>
              <form className="space-y-3" onSubmit={onSubmitProfile}>
                <div>
                  <label className="mb-1 block text-sm text-muted-foreground">E-posta</label>
                  <input
                    type="email"
                    className={inputClass}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-muted-foreground">Kullanıcı adı</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    minLength={2}
                    maxLength={32}
                    required
                  />
                </div>
                {updateProfile.isError && (
                  <p className="text-sm text-destructive">
                    {(updateProfile.error as Error).message}
                  </p>
                )}
                {updateProfile.isSuccess && (
                  <p className="text-sm text-emerald-500">Profil güncellendi.</p>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  disabled={updateProfile.isPending}
                >
                  {updateProfile.isPending ? 'Kaydediliyor...' : 'Profili kaydet'}
                </button>
              </form>
            </section>

            <section className={cardClass}>
              <h3 className="mb-3 text-lg font-medium">Şifre değiştir</h3>
              <form className="space-y-3" onSubmit={onSubmitPassword}>
                <div>
                  <label className="mb-1 block text-sm text-muted-foreground">Mevcut şifre</label>
                  <input
                    type="password"
                    className={inputClass}
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm text-muted-foreground">Yeni şifre</label>
                  <input
                    type="password"
                    className={inputClass}
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                </div>
                {changePassword.isError && (
                  <p className="text-sm text-destructive">
                    {(changePassword.error as Error).message}
                  </p>
                )}
                {changePassword.isSuccess && (
                  <p className="text-sm text-emerald-500">Şifre güncellendi.</p>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                  disabled={changePassword.isPending}
                >
                  {changePassword.isPending ? 'Güncelleniyor...' : 'Şifreyi güncelle'}
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
