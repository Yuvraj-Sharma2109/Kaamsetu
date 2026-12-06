import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { Language } from '../types';
import { uiText } from '../utils/uiText';
import { Radio, Briefcase, Wallet } from 'lucide-react';

export type TabType = 'radar' | 'active' | 'passbook' | 'profile';

interface BottomNavProps {
  currentTab: TabType;
  onSelectTab: (tab: TabType) => void;
  language: Language;
  isOnline: boolean;
  hasActiveJob: boolean;
  menuOpen: boolean;
  onCloseMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  language,
  hasActiveJob,
  menuOpen,
  onCloseMenu,
}) => {
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMenu();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, onCloseMenu]);

  const navItems: { id: TabType; label: string; icon: React.ReactNode }[] = [
    {
      id: 'radar',
      label: uiText(language, 'navDuty'),
      icon: <Radio className="h-[20px] w-[20px] stroke-[2]" />,
    },
    {
      id: 'active',
      label: uiText(language, 'navActive'),
      icon: (
        <span className="relative inline-flex items-center justify-center">
          <Briefcase className="h-[20px] w-[20px] stroke-[2]" />
          {hasActiveJob && currentTab !== 'active' && (
            <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#2F5AF0] ring-2 ring-white" />
          )}
        </span>
      ),
    },
    {
      id: 'passbook',
      label: uiText(language, 'navPay'),
      icon: <Wallet className="h-[20px] w-[20px] stroke-[2]" />,
    },
  ];

  return (
    <nav
      aria-label={uiText(language, 'mainNavigation')}
      className="h-[58px] w-full rounded-[18px] bg-white px-2 shadow-[0_4px_20px_rgba(15,23,42,0.09)] border border-slate-100/90 select-none"
    >
      <div className="grid h-full grid-cols-3 items-center gap-1.5">
        {navItems.map((item) => {
          const isActive = currentTab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              whileTap={{ scale: 0.95 }}
              transition={{ duration: 0.16 }}
              className={`relative mx-auto flex h-[44px] w-full max-w-[78px] items-center justify-center rounded-[13px] transition-colors ${
                isActive
                  ? 'bg-[#2F5AF0] text-white shadow-[0_4px_12px_rgba(47,90,240,0.3)]'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.icon}
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
};
