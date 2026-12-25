import { motion } from 'framer-motion';
import { Library, ListMusic, Search } from 'lucide-react';
import type { NavTab } from '../types/music';

interface FloatingTabBarProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
}

const TABS: Array<{ id: NavTab; label: string; icon: typeof Library }> = [
  { id: 'library', label: 'Бібліотека', icon: Library },
  { id: 'playlists', label: 'Плейлисти', icon: ListMusic },
  { id: 'search', label: 'Пошук', icon: Search },
];

export function FloatingTabBar({ activeTab, onChangeTab }: FloatingTabBarProps) {
  return (
    <nav
      aria-label="Основна навігація"
      className="liquid-glass-capsule mx-auto flex h-[62px] w-full max-w-[360px] items-center justify-between rounded-full p-[5px]"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChangeTab(id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative flex h-full flex-1 flex-col items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
              isActive ? 'text-[#ff3b5c]' : 'text-white/75 hover:text-white'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="activeTabLens"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="liquid-glass-active-lens pointer-events-none absolute inset-0 rounded-full"
              />
            )}
            <Icon
              className="relative z-10 h-[21px] w-[21px]"
              strokeWidth={isActive ? 2.25 : 1.9}
            />
            <span className="relative z-10 mt-[2px] text-[10px] font-semibold tracking-tight whitespace-nowrap">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
