import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { Language } from '../types';
import { uiText } from '../utils/uiText';

interface LanguageDropdownProps {
  currentLanguage: Language;
  onLanguageChange: (language: Language) => void;
  variant?: 'compact' | 'full';
  tone?: 'light' | 'blue';
  openRequest?: number;
}

export const LANGUAGES: { code: Language; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
];

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  currentLanguage,
  onLanguageChange,
  variant = 'compact',
  tone = 'light',
  openRequest = 0,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedLanguage = LANGUAGES.find(({ code }) => code === currentLanguage) ?? LANGUAGES[0];

  useEffect(() => {
    if (openRequest > 0) setIsOpen(true);
  }, [openRequest]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [isOpen]);

  const selectLanguage = (language: Language) => {
    onLanguageChange(language);
    setIsOpen(false);
  };

  const buttonClasses =
    tone === 'blue'
      ? 'border border-white/25 bg-white/15 text-white hover:bg-white/20 backdrop-blur-xs'
      : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50';

  return (
    <div className={`relative inline-block text-left ${variant === 'full' ? 'w-full' : ''}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={`flex items-center justify-between gap-2 rounded-xl transition-colors active:scale-[0.98] ${buttonClasses} ${
          variant === 'full' ? 'h-11 w-full px-3.5 text-xs font-semibold' : 'h-9 px-3 text-xs font-semibold'
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <Languages className={`h-3.5 w-3.5 shrink-0 ${tone === 'blue' ? 'text-white/90' : 'text-[#2F5AF0]'}`} />
          <span className="truncate font-semibold">
            {selectedLanguage.native}
            {variant === 'full' && (
              <span className={`ml-1.5 font-normal ${tone === 'blue' ? 'text-white/75' : 'text-slate-400'}`}>
                ({selectedLanguage.label})
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
            tone === 'blue' ? 'text-white/80' : 'text-slate-400'
          } ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute z-50 max-h-[min(320px,calc(100dvh-32px))] overflow-y-auto rounded-2xl border border-slate-200/90 bg-white py-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.14)] ${
            variant === 'full' ? 'bottom-full left-0 mb-1.5 w-full' : 'right-0 mt-1.5 w-44'
          }`}
          role="listbox"
          aria-label={uiText(currentLanguage, 'selectLanguage')}
        >
          <div className="border-b border-slate-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {uiText(currentLanguage, 'selectLanguage')}
          </div>
          {LANGUAGES.map((language) => {
            const isSelected = currentLanguage === language.code;
            return (
              <button
                key={language.code}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => selectLanguage(language.code)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-xs transition-colors ${
                  isSelected ? 'bg-[#EEF2FF] font-bold text-[#2F5AF0]' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="text-xs font-bold leading-none">{language.native}</span>
                  <span className="text-[11px] text-slate-400">({language.label})</span>
                </span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#2F5AF0]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
