import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFD21F] text-[#121212] font-semibold text-xs whitespace-nowrap shrink-0 min-h-[40px] px-3.5 py-2 hover:brightness-95 active:scale-[0.98] transition ${
          compact ? '' : 'w-full'
        }`}
      >
        <Download className="w-4 h-4" />
        Install FlashDown App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#292929] dark:border-[#292929] bg-[#191919] text-white text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] px-3.5 py-2 hover:bg-[#222222]"
        >
          <Smartphone className="w-4 h-4 text-[#FFD21F]" />
          Install on iPhone
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#191919] border border-[#292929] p-5 text-white space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Install FlashDown on iOS</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#999999] hover:text-white"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="text-sm text-[#CCCCCC] space-y-2 list-decimal list-inside">
                <li>Tap the Safari <strong>Share</strong> icon in the toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch FlashDown in native fullscreen mode.</li>
              </ol>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#FFD21F] text-[#121212] font-semibold text-sm"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
