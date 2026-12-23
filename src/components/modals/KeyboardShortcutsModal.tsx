import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string[]; action: string }> = [
  { keys: ['Space'], action: 'Play or Pause timeline playback' },
  { keys: ['←', '→'], action: 'Step backward or forward 1 frame' },
  { keys: ['Shift', '← / →'], action: 'Jump backward or forward 10 frames' },
  { keys: ['Home', 'End'], action: 'Jump to first or last frame' },
  { keys: ['M'], action: 'Mute or unmute voice preview audio' },
  { keys: ['Ctrl / ⌘', 'Z'], action: 'Undo last composition edit' },
  { keys: ['Ctrl / ⌘', 'Shift', 'Z'], action: 'Redo composition edit' },
  { keys: ['?'], action: 'Toggle this keyboard shortcuts reference' },
  { keys: ['Esc'], action: 'Close active popup dialog' },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        data-testid="shortcuts-modal"
        className="w-full max-w-md overflow-hidden rounded-xl border border-white/15 bg-[#121620] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0F1219] px-5 py-3.5">
          <div>
            <h2 id="shortcuts-modal-title" className="text-sm font-semibold text-white">
              Studio Keyboard Shortcuts
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Active whenever focus is outside a text field.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Keyboard Shortcuts"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/10 bg-[#181D29] text-slate-300 hover:border-white/25 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-white/10 p-4">
          {SHORTCUTS.map((item) => (
            <div key={item.action} className="flex items-center justify-between gap-4 py-2.5 text-xs">
              <span className="text-slate-300">{item.action}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded border border-white/15 bg-[#181D29] px-1.5 py-0.5 font-mono text-[11px] text-amber-300"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
