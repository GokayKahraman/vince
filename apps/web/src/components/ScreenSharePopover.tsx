import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MonitorOff } from 'lucide-react';
import {
  useVoiceUiStore,
  type ScreenResolution,
  type ScreenFrameRate,
} from '@/store/use-voice-ui-store';

interface ScreenSharePopoverProps {
  open: boolean;
  onClose: () => void;
  onStop: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}

const selectClass =
  'w-full rounded-md border border-white/10 bg-zinc-800 px-2.5 py-1.5 text-xs text-white ring-offset-background focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

const resolutionOptions: { value: ScreenResolution; label: string }[] = [
  { value: '480p', label: '480p' },
  { value: '720p', label: '720p' },
  { value: '1080p', label: '1080p' },
  { value: '1440p', label: '1440p' },
];

const fpsOptions: { value: ScreenFrameRate; label: string }[] = [
  { value: 15, label: '15 FPS' },
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
];

export function ScreenSharePopover({ open, onClose, onStop, anchorRef }: ScreenSharePopoverProps) {
  const savedSettings = useVoiceUiStore((s) => s.screenShareSettings);
  const setScreenShareSettings = useVoiceUiStore((s) => s.setScreenShareSettings);

  const [resolution, setResolution] = useState<ScreenResolution>(savedSettings.resolution);
  const [frameRate, setFrameRate] = useState<ScreenFrameRate>(savedSettings.frameRate);
  const [shareAudio, setShareAudio] = useState(savedSettings.shareAudio);

  const popoverRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ bottom: number; left: number }>({ bottom: 0, left: 0 });

  useEffect(() => {
    setResolution(savedSettings.resolution);
    setFrameRate(savedSettings.frameRate);
    setShareAudio(savedSettings.shareAudio);
  }, [open, savedSettings]);

  useEffect(() => {
    if (!open || !anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    setPosition({
      bottom: window.innerHeight - rect.top + 8,
      left: rect.left + rect.width / 2,
    });
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, onClose, anchorRef]);

  const handleSettingChange = (key: string, value: unknown) => {
    if (key === 'resolution') {
      setResolution(value as ScreenResolution);
      setScreenShareSettings({ resolution: value as ScreenResolution });
    } else if (key === 'frameRate') {
      setFrameRate(value as ScreenFrameRate);
      setScreenShareSettings({ frameRate: value as ScreenFrameRate });
    } else if (key === 'shareAudio') {
      setShareAudio(value as boolean);
      setScreenShareSettings({ shareAudio: value as boolean });
    }
  };

  if (!open) return null;

  return createPortal(
    <div
      ref={popoverRef}
      className="pointer-events-auto fixed z-50 w-56 rounded-lg border border-white/10 bg-zinc-800 p-3 shadow-xl"
      style={{
        bottom: `${position.bottom}px`,
        left: `${position.left}px`,
        transform: 'translateX(-50%)',
      }}
    >
      <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Yayın Ayarları
      </p>

      <div className="flex flex-col gap-2.5">
        {/* Resolution */}
        <div>
          <label htmlFor="pop-resolution" className="mb-0.5 block text-[11px] text-muted-foreground">
            Çözünürlük
          </label>
          <select
            id="pop-resolution"
            className={selectClass}
            value={resolution}
            onChange={(e) => handleSettingChange('resolution', e.target.value)}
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
          <label htmlFor="pop-fps" className="mb-0.5 block text-[11px] text-muted-foreground">
            Kare Hızı
          </label>
          <select
            id="pop-fps"
            className={selectClass}
            value={frameRate}
            onChange={(e) => handleSettingChange('frameRate', Number(e.target.value))}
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
          <span className="text-[11px] text-muted-foreground">Ses Paylaşımı</span>
          <button
            type="button"
            role="switch"
            aria-checked={shareAudio}
            onClick={() => handleSettingChange('shareAudio', !shareAudio)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              shareAudio ? 'bg-primary' : 'bg-zinc-600'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200 ${
                shareAudio ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Stop button */}
        <button
          type="button"
          onClick={onStop}
          className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-red-700"
        >
          <MonitorOff className="h-3.5 w-3.5" />
          Yayını Durdur
        </button>
      </div>
    </div>,
    document.body,
  );
}
