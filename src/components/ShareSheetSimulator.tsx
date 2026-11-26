import React, { useState } from 'react';
import { Check, Copy, Share2, Smartphone, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { KOTLIN_SHARE_INTENT_SNIPPET } from '../utils/constants';

interface ShareSheetSimulatorProps {
  open: boolean;
  onClose: () => void;
}

export const ShareSheetSimulator: React.FC<ShareSheetSimulatorProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const [sharedText, setSharedText] = useState(
    'Watch this clip /api/samples/tokyo-rain-720p.mp4'
  );
  const [copiedKotlin, setCopiedKotlin] = useState(false);

  if (!open) return null;

  const handleSimulateShare = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      text: sharedText,
      title: 'Shared from External App',
      auto: '1',
    });
    onClose();
    navigate(`/share-target?${params.toString()}`);
  };

  const copyKotlin = async () => {
    await navigator.clipboard.writeText(KOTLIN_SHARE_INTENT_SNIPPET);
    setCopiedKotlin(true);
    setTimeout(() => setCopiedKotlin(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Android & PWA Share Integration"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#181818] border-t sm:border border-stone-200 dark:border-[#292929] max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-200 dark:border-[#292929]">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-4 h-4 text-[#FFD21F]" />
            <h3 className="text-sm font-semibold">Share-to-Download (PWA & Android Intent)</h3>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-500 dark:text-[#999999]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="rounded-2xl bg-stone-100 dark:bg-[#191919] border border-stone-200 dark:border-[#292929] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FFD21F]">
              <Smartphone className="w-4 h-4" />
              <span>Test Incoming Share Sheet Intent</span>
            </div>
            <p className="text-xs text-stone-600 dark:text-[#999999] leading-relaxed">
              When FlashDown is installed as a PWA on Android (or compiled natively with Kotlin),
              sharing any video from Facebook, TikTok, Instagram, or X routes the URL directly to
              <code className="mx-1 text-stone-900 dark:text-white">/share-target</code> and starts permitted downloads automatically.
            </p>
            <form onSubmit={handleSimulateShare} className="space-y-3">
              <textarea
                value={sharedText}
                onChange={(e) => setSharedText(e.target.value)}
                rows={2}
                className="w-full rounded-xl bg-white dark:bg-[#121212] border border-stone-300 dark:border-[#292929] px-3 py-2 text-xs text-stone-900 dark:text-white focus:outline-none focus:border-[#FFD21F]"
                placeholder="Paste shared text or URL..."
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] font-semibold text-xs flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                Simulate Share to FlashDown
              </button>
            </form>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-700 dark:text-[#CCCCCC]">
                Native Android Kotlin Layer (`com.flashdown.app`)
              </span>
              <button
                onClick={() => void copyKotlin()}
                className="inline-flex items-center gap-1.5 text-xs text-[#B45309] dark:text-[#FFD21F] font-medium min-h-[36px] px-2"
              >
                {copiedKotlin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKotlin ? 'Copied' : 'Copy Kotlin'}
              </button>
            </div>
            <pre className="rounded-xl bg-[#121212] border border-[#292929] p-3 text-[11px] font-mono-nums text-zinc-300 overflow-x-auto leading-relaxed">
              {KOTLIN_SHARE_INTENT_SNIPPET}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
