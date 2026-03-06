import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Monitor, X } from 'lucide-react';
import {
  useVoiceUiStore,
  type ScreenResolution,
  type ScreenFrameRate,
  type ScreenShareSettings,
} from '@/store/use-voice-ui-store';

interface ScreenShareModalProps {
  open: boolean;
  onClose: () => void;
  onStart: (settings: ScreenShareSettings) => void;
}

const selectClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const resolutionOptions: { value: ScreenResolution; label: string }[] = [
  { value: '480p', label: '480p (854×480)' },
  { value: '720p', label: '720p (1280×720)' },
  { value: '1080p', label: '1080p (1920×1080)' },
  { value: '1440p', label: '1440p (2560×1440)' },
];

const fpsOptions: { value: ScreenFrameRate; label: string }[] = [
  { value: 15, label: '15 FPS' },
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
];

export function ScreenShareModal({ open, onClose, onStart }: ScreenShareModalProps) {
  const savedSettings = useVoiceUiStore((s) => s.screenShareSettings);
  const setScreenShareSettings = useVoiceUiStore((s) => s.setScreenShareSettings);

  const [resolution, setResolution] = useState<ScreenResolution>(savedSettings.resolution);
  const [frameRate, setFrameRate] = useState<ScreenFrameRate>(savedSettings.frameRate);
  const [shareAudio, setShareAudio] = useState(savedSettings.shareAudio);

  if (!open) return null;

  const handleStart = () => {
    const settings: ScreenShareSettings = { resolution, frameRate, shareAudio };
    setScreenShareSettings(settings);
    onStart(settings);
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/60"
        aria-hidden
        onClick={onClose}
      />
      <div
        className="relative z-10 w-full max-w-sm rounded-xl border border-border bg-background p-6 shadow-lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="screen-share-title"
      >
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <Monitor className="h-5 w-5 text-primary" />
            <h2 id="screen-share-title" className="text-lg font-semibold">
              Ekran Paylaşımı
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-4">
          {/* Resolution */}
          <div>
            <label htmlFor="ss-resolution" className="mb-1 block text-sm font-medium">
              Ekran Çözünürlüğü
            </label>
            <select
              id="ss-resolution"
              className={selectClass}
              value={resolution}
              onChange={(e) => setResolution(e.target.value as ScreenResolution)}
            >
              {resolutionOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Frame Rate */}
          <div>
            <label htmlFor="ss-fps" className="mb-1 block text-sm font-medium">
              Kare Hızı
            </label>
            <select
              id="ss-fps"
              className={selectClass}
              value={frameRate}
              onChange={(e) => setFrameRate(Number(e.target.value) as ScreenFrameRate)}
            >
              {fpsOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Share Audio */}
          <div className="flex items-center justify-between">
            <label htmlFor="ss-audio" className="text-sm font-medium">
              Ses Paylaşılsın
            </label>
            <button
              id="ss-audio"
              type="button"
              role="switch"
              aria-checked={shareAudio}
              onClick={() => setShareAudio((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                shareAudio ? 'bg-primary' : 'bg-muted'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200 ${
                  shareAudio ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-input px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              İptal
            </button>
            <button
              type="button"
              onClick={handleStart}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Yayını Başlat
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
