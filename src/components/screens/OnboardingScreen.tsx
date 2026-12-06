import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  IdCard,
  Plus,
  User,
} from 'lucide-react';
import { Language, TradeCategory, WorkerProfile } from '../../types';
import { TRADES } from '../../data/mockData';
import { localizeTradeName, uiText } from '../../utils/uiText';
import { readProfilePhoto } from '../../utils/profilePhoto';
import { clearPhoneRecaptcha } from '../../utils/firebaseAuth';
import {
  computeOverallExperience,
  formatAadhaarNumber,
  isValidAadhaarNumber,
} from '../../utils/workerFlow';
import { OtpCodeInput } from '../OtpCodeInput';
import { TradeIcon } from '../TradeIcon';
import { LocationAutocomplete } from '../LocationAutocomplete';

interface OnboardingScreenProps {
  language: Language;
  onComplete: (profile: Partial<WorkerProfile>) => void;
  initialPhone?: string;
  initialName?: string;
  initialEmail?: string;
  initialPhotoURL?: string;
  requirePhone?: boolean;
  verifiedPhone?: string;
  onBackToLogin?: () => void;
  audioActive: boolean;
  onToggleAudio: () => void;
}

type OnboardingStep =
  | 'aadhaar'
  | 'aadhaar_otp'
  | 'trades'
  | 'experience'
  | 'photo'
  | 'preview';

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  language,
  onComplete,
  initialPhone = '+91 98765 43210',
  initialName = '',
  initialPhotoURL = '',
  verifiedPhone = '',
  onBackToLogin,
}) => {
  const [step, setStep] = useState<OnboardingStep>('aadhaar');

  // Worker profile draft state
  const [name, setName] = useState<string>(initialName.trim() || 'Rameshwar Kumar');
  const [location, setLocation] = useState<string>('Indiranagar, Bangalore');
  const [aadhaarNumber, setAadhaarNumber] = useState<string>('');
  const [aadhaarOtp, setAadhaarOtp] = useState<string>('');
  const [aadhaarError, setAadhaarError] = useState<string>('');
  const [aadhaarResent, setAadhaarResent] = useState<boolean>(false);
  const [isAadhaarVerified, setIsAadhaarVerified] = useState<boolean>(false);
  const [showPhotoUploadAadhaar, setShowPhotoUploadAadhaar] = useState<boolean>(false);
  const [aadhaarCardUploaded, setAadhaarCardUploaded] = useState<boolean>(false);

  const [selectedTrades, setSelectedTrades] = useState<TradeCategory[]>(['mason']);
  const [experienceByTrade, setExperienceByTrade] = useState<Partial<Record<TradeCategory, string>>>({
    mason: '5',
  });
  const [profilePhotoURL, setProfilePhotoURL] = useState<string>(initialPhotoURL);
  const [profilePhotoError, setProfilePhotoError] = useState<string>('');

  useEffect(() => () => clearPhoneRecaptcha(), []);

  const displayPhone = verifiedPhone || initialPhone || '+91 98765 43210';

  const handleToggleTrade = (tradeId: TradeCategory) => {
    setSelectedTrades((prev) => {
      if (prev.includes(tradeId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== tradeId);
      }
      setExperienceByTrade((exp) => ({ ...exp, [tradeId]: exp[tradeId] ?? '2' }));
      return [...prev, tradeId];
    });
  };

  const handleGetAadhaarOtp = (event: React.FormEvent) => {
    event.preventDefault();
    if (aadhaarCardUploaded) {
      setIsAadhaarVerified(true);
      setAadhaarError('');
      setStep('trades');
      return;
    }
    if (!isValidAadhaarNumber(aadhaarNumber)) {
      setAadhaarError('Enter a valid 12-digit Aadhaar number or tap Verify Later.');
      return;
    }
    setAadhaarError('');
    setAadhaarOtp('');
    setAadhaarResent(false);
    setStep('aadhaar_otp');
  };

  const handleVerifyAadhaarOtp = (event: React.FormEvent) => {
    event.preventDefault();
    if (aadhaarOtp !== '6184') {
      setAadhaarError('Incorrect OTP. Use demo code 6184.');
      return;
    }
    setAadhaarError('');
    setIsAadhaarVerified(true);
    setStep('trades');
  };

  const handleProfilePhoto = async (file?: File) => {
    if (!file) return;
    try {
      setProfilePhotoURL(await readProfilePhoto(file));
      setProfilePhotoError('');
    } catch (error) {
      setProfilePhotoError(error instanceof Error ? error.message : 'Could not use that image.');
    }
  };

  const handleBack = () => {
    setAadhaarError('');
    if (step === 'aadhaar') {
      onBackToLogin?.();
    } else if (step === 'aadhaar_otp') {
      setStep('aadhaar');
    } else if (step === 'trades') {
      setStep('aadhaar');
    } else if (step === 'experience') {
      setStep('trades');
    } else if (step === 'photo') {
      setStep('experience');
    } else if (step === 'preview') {
      setStep('photo');
    }
  };

  const handleCompleteOnboarding = () => {
    const primaryTrade = selectedTrades[0] || 'mason';
    const overallYears = computeOverallExperience(selectedTrades, experienceByTrade);
    onComplete({
      name: name.trim() || 'Rameshwar Kumar',
      phone: displayPhone,
      primaryTrade,
      secondaryTrades: selectedTrades.slice(1),
      experienceYears: overallYears,
      currentLocation: location.trim() || 'Indiranagar, Bangalore',
      isKycVerified: isAadhaarVerified,
      authPhotoURL: profilePhotoURL || undefined,
    });
  };

  const stepOrder: OnboardingStep[] = ['aadhaar', 'aadhaar_otp', 'trades', 'experience', 'photo', 'preview'];
  const currentStepIndex = stepOrder.indexOf(step);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#2F5AF0] pt-4 select-none">
      {/* Top Bar: White circular back button + subtle progress dots */}
      <div className="flex items-center justify-between px-4 pb-5">
        <button
          type="button"
          onClick={handleBack}
          aria-label={uiText(language, 'back')}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm transition-transform active:scale-95"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2.2]" />
        </button>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {stepOrder.map((item, idx) => (
            <span
              key={item}
              className={`h-1.5 rounded-full transition-all ${
                idx === currentStepIndex
                  ? 'w-5 bg-white'
                  : idx < currentStepIndex
                    ? 'w-1.5 bg-white/80'
                    : 'w-1.5 bg-white/30'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main White Rounded Card Sheet */}
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22 }}
        className="mx-3 flex min-h-0 flex-1 flex-col justify-between overflow-y-auto rounded-t-[26px] bg-white px-6 pb-7 pt-8 text-slate-900 shadow-[0_-6px_30px_rgba(15,23,42,0.12)]"
      >
        {/* SCREEN 5: VERIFY AADHAR */}
        {step === 'aadhaar' && (
          <form onSubmit={handleGetAadhaarOtp} className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-center text-[21px] font-extrabold text-slate-900">Verify Aadhar</h1>
              <p className="mt-1.5 text-center text-xs text-slate-500">
                Enter your 12-digit Aadhaar number or scan your card
              </p>
            </div>

            <div className="space-y-4">
              <div className="relative flex items-center rounded-xl bg-[#F2F3F7] pr-2 focus-within:ring-2 focus-within:ring-[#2F5AF0]/35">
                <label htmlFor="onboarding-aadhaar" className="sr-only">
                  Aadhar Number
                </label>
                <input
                  id="onboarding-aadhaar"
                  type="text"
                  inputMode="numeric"
                  value={aadhaarNumber}
                  onChange={(event) => {
                    setAadhaarNumber(formatAadhaarNumber(event.target.value));
                    setAadhaarError('');
                  }}
                  placeholder="Aadhar Number"
                  maxLength={14}
                  className="h-12 min-w-0 flex-1 bg-transparent px-4 font-mono text-sm font-semibold tracking-wider text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPhotoUploadAadhaar((open) => !open)}
                  aria-label="Scan or upload Aadhaar card photo"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#2F5AF0]"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>

              {showPhotoUploadAadhaar && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setAadhaarCardUploaded(true);
                      setAadhaarError('');
                    }}
                    className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-xs font-bold transition-colors ${
                      aadhaarCardUploaded
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-white text-slate-700 shadow-xs hover:bg-slate-100'
                    }`}
                  >
                    {aadhaarCardUploaded ? <Check className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                    {aadhaarCardUploaded ? 'Aadhaar card photo attached' : 'Capture / attach card photo'}
                  </button>
                </div>
              )}

              {aadhaarError && (
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
                  {aadhaarError}
                </p>
              )}

              <button
                type="submit"
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
              >
                {aadhaarCardUploaded ? 'Continue with Card Photo' : 'Get OTP'}
              </button>

              <p className="pt-1 text-center text-xs text-slate-400">
                I don&apos;t have card right now,{' '}
                <button
                  type="button"
                  onClick={() => {
                    setIsAadhaarVerified(false);
                    setAadhaarError('');
                    setStep('trades');
                  }}
                  className="font-bold text-[#2F5AF0] hover:underline"
                >
                  Verify Later
                </button>
              </p>
            </div>
          </form>
        )}

        {/* SCREEN 6: AADHAR OTP */}
        {step === 'aadhaar_otp' && (
          <form onSubmit={handleVerifyAadhaarOtp} className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-center text-[21px] font-extrabold text-slate-900">Aadhar OTP</h1>
              <p className="mt-1.5 text-center text-xs text-slate-500">
                Enter the 4-digit code linked to Aadhaar <span className="font-mono font-semibold text-slate-700">{aadhaarNumber}</span>
              </p>
              <p className="mt-2 text-center text-[11px] font-semibold text-[#2F5AF0]">
                Demo OTP: <span className="font-mono font-bold">6184</span>
              </p>
            </div>

            <div className="space-y-4">
              <OtpCodeInput
                value={aadhaarOtp}
                onChange={(val) => {
                  setAadhaarOtp(val);
                  setAadhaarError('');
                }}
                length={4}
                ariaLabel="Aadhar OTP"
                autoFocus
              />

              {aadhaarError && (
                <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
                  {aadhaarError}
                </p>
              )}
              {aadhaarResent && (
                <p role="status" className="text-center text-xs font-semibold text-emerald-600">
                  New demo OTP sent (6184).
                </p>
              )}

              <button
                type="submit"
                disabled={aadhaarOtp.length < 4}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
              >
                Verify
              </button>

              <p className="pt-1 text-center text-xs text-slate-400">
                Don&apos;t get OTP{' '}
                <button
                  type="button"
                  onClick={() => setAadhaarResent(true)}
                  className="font-bold text-[#2F5AF0] hover:underline"
                >
                  Resend
                </button>
              </p>
            </div>
          </form>
        )}

        {/* SCREEN 7: WHAT WORK DO YOU DO? */}
        {step === 'trades' && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-[20px] font-extrabold text-slate-900">What work do you do?</h1>
              <p className="mt-1 text-xs text-slate-500">Select all the work you can do</p>

              <div className="mt-5 flex flex-wrap gap-2">
                {TRADES.map((trade) => {
                  const isSelected = selectedTrades.includes(trade.id);
                  return (
                    <button
                      key={trade.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleToggleTrade(trade.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                        isSelected
                          ? 'border-[#2F5AF0] bg-[#EEF2FF] text-[#2F5AF0]'
                          : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <TradeIcon trade={trade.id} className="h-3.5 w-3.5 shrink-0" />
                      <span>{localizeTradeName(trade.id, language)}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-6">
              <button
                type="button"
                disabled={selectedTrades.length === 0}
                onClick={() => setStep('experience')}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98] disabled:bg-slate-300"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 8: WORK EXPERIENCE */}
        {step === 'experience' && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-[20px] font-extrabold text-slate-900">Work Experience</h1>
              <p className="mt-1 text-xs text-slate-500">Enter all selected works experience (years)</p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {selectedTrades.map((tradeId) => (
                  <div key={tradeId} className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800">
                      <TradeIcon trade={tradeId} className="h-3.5 w-3.5 text-slate-600" />
                      {localizeTradeName(tradeId, language)}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={`${localizeTradeName(tradeId, language)} years of experience`}
                      value={experienceByTrade[tradeId] ?? ''}
                      onChange={(event) => {
                        const digits = event.target.value.replace(/\D/g, '').slice(0, 2);
                        setExperienceByTrade((prev) => ({ ...prev, [tradeId]: digits }));
                      }}
                      placeholder="00"
                      className="h-9 w-11 rounded-lg bg-[#F2F3F7] text-center font-mono text-xs font-bold tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/40"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
                <div>
                  <label htmlFor="onboarding-city" className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Preferred Work Area
                  </label>
                  <LocationAutocomplete
                    value={location}
                    onChange={setLocation}
                    language={language}
                    placeholder="e.g. Indiranagar, Bangalore"
                    ariaLabel="Preferred Work Area"
                    className="h-11 w-full rounded-xl bg-[#F2F3F7] px-3.5 text-xs font-semibold text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/35"
                  />
                </div>
              </div>
            </div>

            <div className="pt-6">
              <button
                type="button"
                onClick={() => setStep('photo')}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 9: ADD PROFILE PICTURE */}
        {step === 'photo' && (
          <div className="flex flex-1 flex-col justify-between text-center">
            <h1 className="text-[20px] font-extrabold text-slate-900">Add Profile Picture</h1>

            <div className="flex flex-col items-center justify-center py-6">
              <label className="group relative flex h-40 w-40 cursor-pointer items-center justify-center rounded-2xl bg-[#ECEEF2] transition-colors hover:bg-[#E4E7EE]">
                {profilePhotoURL ? (
                  <img
                    src={profilePhotoURL}
                    alt="Worker profile preview"
                    className="h-full w-full rounded-2xl object-cover"
                  />
                ) : (
                  <User className="h-20 w-20 text-slate-300" strokeWidth={1.6} />
                )}
                <span className="absolute -bottom-3.5 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-lg bg-[#2F5AF0] text-white shadow-md transition-transform group-hover:scale-105">
                  <Plus className="h-4 w-4 stroke-[2.8]" />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Upload profile picture"
                  className="sr-only"
                  onChange={(event) => {
                    void handleProfilePhoto(event.target.files?.[0]);
                    event.currentTarget.value = '';
                  }}
                />
              </label>

              {profilePhotoError && (
                <p role="alert" className="mt-6 text-xs font-semibold text-rose-600">
                  {profilePhotoError}
                </p>
              )}
              <p className="mt-6 text-xs text-slate-400">Tap the frame to upload your photo</p>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setStep('preview')}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
              >
                Set Picture
              </button>
            </div>
          </div>
        )}

        {/* SCREEN 10: PROFILE PREVIEW */}
        {step === 'preview' && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <h1 className="text-center text-[20px] font-extrabold text-slate-900">Profile Preview</h1>

              <div className="mt-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
                <div className="flex items-center gap-3.5">
                  <img
                    src={profilePhotoURL || '/figma/account_raw_1.jpeg'}
                    onError={(event) => {
                      event.currentTarget.src = '/figma/account_raw_1.jpeg';
                    }}
                    alt={name}
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      aria-label="Worker Name"
                      className="w-full truncate bg-transparent text-base font-bold text-slate-900 outline-none focus:underline"
                    />
                    <p className="text-xs font-medium text-slate-500">{displayPhone}</p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">{location}</p>
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <IdCard className="h-4 w-4 text-slate-400" />
                    <span className="font-mono text-[11px] font-medium">
                      {aadhaarNumber || 'XXXX XXXX XXXX'}
                    </span>
                  </div>
                  {isAadhaarVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      Verify Later
                    </span>
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {selectedTrades.map((tradeId) => {
                    const yrs = (experienceByTrade[tradeId] || '0').padStart(2, '0');
                    return (
                      <span
                        key={tradeId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/60 px-2 py-1 text-[11px] font-semibold text-slate-800"
                      >
                        <TradeIcon trade={tradeId} className="h-3 w-3 text-slate-600" />
                        <span>{localizeTradeName(tradeId, language)}</span>
                        <span className="rounded bg-[#EEF2FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2F5AF0] tabular-nums">
                          {yrs}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-6">
              <button
                type="button"
                onClick={handleCompleteOnboarding}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
              >
                Continue
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
