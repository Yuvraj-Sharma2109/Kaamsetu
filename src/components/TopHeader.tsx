import React from 'react';
import { WorkerProfile, Language } from '../types';
import { uiText } from '../utils/uiText';
import { aiLabel } from '../utils/aiLabels';
import { Headphones, AlertTriangle, MapPin } from 'lucide-react';

interface TopHeaderProps {
  worker: WorkerProfile;
  isOnline: boolean;
  language: Language;
  onLanguageChange?: (lang: Language) => void;
  audioActive: boolean;
  onToggleAudio: () => void;
  onOpenSosModal: () => void;
  onOpenProfile?: () => void;
  desktopMenuOpen?: boolean;
  onToggleDesktopMenu?: () => void;
  todayEarnings?: number;
  showLocationStrip?: boolean;
  locationText?: string;
  showSosButton?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  worker,
  isOnline,
  language,
  onToggleAudio,
  onOpenSosModal,
  onOpenProfile,
  showLocationStrip = false,
  locationText,
  showSosButton = false,
}) => {
  const areaLabel = (locationText || worker.currentLocation || 'Indiranagar').split(',')[0].trim();

  return (
    <div className="mx-auto w-full px-3.5 pt-3 select-none shrink-0">
      <header className="flex h-[58px] w-full items-center justify-between rounded-[18px] bg-white px-3 shadow-[0_4px_18px_rgba(15,23,42,0.08)] border border-slate-100/90">
        {/* Left: Worker Avatar + Name + Online/Offline status */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={`Open ${worker.name} profile`}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left rounded-xl py-1 pr-2 transition-opacity active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5AF0]"
        >
          <div className="relative shrink-0">
            <img
              src={worker.authPhotoURL || '/figma/account_raw_1.jpeg'}
              onError={(event) => {
                event.currentTarget.src = '/figma/account_raw_1.jpeg';
              }}
              alt={`${worker.name}`}
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-full object-cover ring-2 ring-slate-100"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold leading-tight text-slate-900">
              {worker.name}
            </p>
            <p
              className={`mt-0.5 text-[11px] font-semibold leading-tight ${
                isOnline ? 'text-emerald-600' : 'text-slate-400'
              }`}
            >
              {isOnline ? uiText(language, 'online') : uiText(language, 'offline')}
            </p>
          </div>
        </button>

        {/* Right: Support Headphones (opens AI Assistant) + optional SOS */}
        <div className="flex shrink-0 items-center gap-1.5">
          {showSosButton && (
            <button
              type="button"
              onClick={onOpenSosModal}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 active:scale-95"
              title={uiText(language, 'emergencySos')}
              aria-label={uiText(language, 'emergencySos')}
            >
              <AlertTriangle className="h-4 w-4 stroke-[2.2]" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 active:scale-95"
            title={aiLabel(language).title}
            aria-label={aiLabel(language).title}
          >
            <Headphones className="h-[19px] w-[19px] stroke-[1.9]" />
          </button>
        </div>
      </header>

      {showLocationStrip && (
        <div className="mt-2 inline-flex max-w-[75%] items-center gap-1.5 rounded-xl bg-white/95 px-2.5 py-1.5 shadow-[0_2px_10px_rgba(15,23,42,0.07)] border border-slate-100/80 backdrop-blur-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2F5AF0]" />
          <span className="truncate text-[10px] font-bold uppercase tracking-wide text-slate-600">
            {areaLabel}
          </span>
        </div>
      )}
    </div>
  );
};
