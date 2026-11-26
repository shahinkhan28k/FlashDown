import React from 'react';
import { Clapperboard, Search, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';

interface BottomNavProps {
  activeDownloadsCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeDownloadsCount }) => {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center min-h-[52px] flex-1 gap-1 transition-colors ${
      isActive
        ? 'text-[#FFD21F]'
        : 'text-stone-500 dark:text-[#999999] hover:text-stone-900 dark:hover:text-white'
    }`;

  return (
    <nav
      aria-label="Primary navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#181818]/95 backdrop-blur-md border-t border-stone-200 dark:border-[#292929] pb-safe"
    >
      <div className="grid grid-cols-3 h-14 max-w-xl mx-auto">
        <NavLink to="/" end className={linkClass}>
          <Search className="w-5 h-5" />
          <span className="text-[11px] font-medium tracking-tight">Download</span>
        </NavLink>

        <NavLink to="/play" className={linkClass}>
          <div className="relative">
            <Clapperboard className="w-5 h-5" />
            {activeDownloadsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FFD21F] text-[#121212] text-[10px] font-bold font-mono-nums flex items-center justify-center">
                {activeDownloadsCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium tracking-tight">Play</span>
        </NavLink>

        <NavLink to="/settings" className={linkClass}>
          <Settings className="w-5 h-5" />
          <span className="text-[11px] font-medium tracking-tight">Settings</span>
        </NavLink>
      </div>
    </nav>
  );
};
