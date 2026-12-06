import React from 'react';
import { AiAssistant } from './AiAssistant';
import type { AssistantScreenContext } from './AiAssistant';
import { Language } from '../types';

interface MobileFrameProps {
  children: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  language?: Language;
  screenContext?: AssistantScreenContext;
}

export const MobileFrame: React.FC<MobileFrameProps> = ({
  children,
  bottomOverlay,
  language,
  screenContext,
}) => {
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#E8EBF2] sm:p-4 font-sans text-slate-900 select-none">
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F4F5F7] sm:h-[min(856px,calc(100dvh-32px))] sm:w-[396px] sm:rounded-[34px] sm:border sm:border-slate-200/90 sm:shadow-[0_24px_64px_rgba(15,23,42,0.14)]">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {children}
          {language && <AiAssistant language={language} screenContext={screenContext} />}
        </div>

        {bottomOverlay && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-50 flex justify-center px-3.5 pb-[max(12px,env(safe-area-inset-bottom))]">
            <div className="pointer-events-auto flex w-full justify-center">{bottomOverlay}</div>
          </div>
        )}
      </div>
    </div>
  );
};
