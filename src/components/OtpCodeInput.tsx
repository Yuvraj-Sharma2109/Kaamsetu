import React, { useRef } from 'react';
import { sanitizeOtpInput } from '../utils/workerFlow';

interface OtpCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  ariaLabel: string;
  autoFocus?: boolean;
}

export const OtpCodeInput: React.FC<OtpCodeInputProps> = ({
  value,
  onChange,
  length = 4,
  ariaLabel,
  autoFocus = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const digits = sanitizeOtpInput(value, length);

  return (
    <div
      className="relative w-full"
      onClick={() => inputRef.current?.focus()}
    >
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        maxLength={length}
        aria-label={ariaLabel}
        value={digits}
        onChange={(event) => onChange(sanitizeOtpInput(event.target.value, length))}
        className="peer absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div
        aria-hidden="true"
        className="grid gap-2.5"
        style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}
      >
        {Array.from({ length }, (_, index) => {
          const char = digits[index] || '';
          const isCurrent = index === Math.min(digits.length, length - 1);
          return (
            <div
              key={index}
              className={`flex h-13 items-center justify-center rounded-xl border text-xl font-bold tabular-nums transition-all ${
                char
                  ? 'border-[#2F5AF0] bg-[#EEF2FF]/70 text-slate-900'
                  : 'border-slate-200/80 bg-[#F2F3F7] text-slate-400'
              } ${isCurrent ? 'peer-focus-visible:ring-2 peer-focus-visible:ring-[#2F5AF0]/35 peer-focus-visible:border-[#2F5AF0]' : ''}`}
            >
              {char}
            </div>
          );
        })}
      </div>
    </div>
  );
};
