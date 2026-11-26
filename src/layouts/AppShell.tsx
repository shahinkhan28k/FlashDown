import React from 'react';
import { Clapperboard, Search, Settings, Share2, ShieldCheck } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { OfflineIndicator } from '../components/OfflineIndicator';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { BottomNav } from '../navigation/BottomNav';

interface AppShellProps {
  children: React.ReactNode;
  activeDownloadsCount: number;
  toastMessage: string | null;
  onClearToast: () => void;
  onOpenShareSimulator: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeDownloadsCount,
  toastMessage,
  onClearToast,
  onOpenShareSimulator,
}) => {
  const { isAdmin } = useAuth();

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#FFD21F]/15 text-[#B45309] dark:text-[#FFD21F]'
        : 'text-stone-600 dark:text-[#999999] hover:bg-stone-100 dark:hover:bg-[#191919] hover:text-stone-900 dark:hover:text-white'
    }`;

  return (
    <div className="min-h-screen bg-[#f5f5f4] dark:bg-[#121212] text-[#121212] dark:text-white flex flex-col lg:flex-row">
      <OfflineIndicator />

      {/* Desktop Side Rail (keeps full desktop presence while mobile gets pure native bottom bar) */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r border-stone-200 dark:border-[#292929] bg-white dark:bg-[#181818] p-4 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <img
              src="/src/assets/images/flashdown_app_icon_1795711096484.jpg"
              alt="FlashDown"
              className="w-9 h-9 rounded-xl object-cover border border-[#292929]"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#FFD21F]">
              FlashDown
            </span>
          </div>

          <nav className="space-y-1" aria-label="Desktop navigation">
            <NavLink to="/" end className={desktopLinkClass}>
              <Search className="w-4 h-4 shrink-0" />
              <span>Download</span>
            </NavLink>
            <NavLink to="/play" className={desktopLinkClass}>
              <Clapperboard className="w-4 h-4 shrink-0" />
              <span className="flex-1">Play & Queue</span>
              {activeDownloadsCount > 0 && (
                <span className="text-xs font-mono-nums font-bold text-[#FFD21F]">
                  {activeDownloadsCount}
                </span>
              )}
            </NavLink>
            <NavLink to="/settings" className={desktopLinkClass}>
              <Settings className="w-4 h-4 shrink-0" />
              <span>Settings</span>
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={desktopLinkClass}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Admin Console</span>
              </NavLink>
            )}
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-stone-200 dark:border-[#292929]">
          <button
            onClick={onOpenShareSimulator}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-stone-200 dark:border-[#292929] bg-stone-50 dark:bg-[#191919] text-xs font-medium flex items-center gap-2 hover:border-[#FFD21F]/60 transition"
          >
            <Share2 className="w-4 h-4 text-[#FFD21F]" />
            <span>Test Share Intent</span>
          </button>
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-8">
        <div className="max-w-5xl mx-auto w-full">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <BottomNav activeDownloadsCount={activeDownloadsCount} />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] rounded-2xl bg-[#191919] border border-[#FFD21F]/40 px-4 py-3 text-xs text-white shadow-xl flex items-center justify-between gap-3"
        >
          <span className="leading-snug">{toastMessage}</span>
          <button
            onClick={onClearToast}
            className="text-[#FFD21F] font-semibold shrink-0 px-2 py-1"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
};
