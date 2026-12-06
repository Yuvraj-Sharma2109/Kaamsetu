import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { Language } from '../../types';
import { uiText } from '../../utils/uiText';
import { speakText } from '../../utils/speech';
import { isValidIndianPhone, normalizePhoneDigits } from '../../utils/workerFlow';
import { LanguageDropdown } from '../LanguageDropdown';
import { OtpCodeInput } from '../OtpCodeInput';
import {
  FirebaseUserInfo,
  getFirebaseRedirectUser,
  isFirebaseConfigured,
  signInWithSocialProvider,
  signOutFirebase,
  watchFirebaseAuth,
} from '../../utils/firebaseAuth';

interface LoginScreenProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onLoginSuccess: (
    method: 'phone' | 'google' | 'facebook',
    contact?: string,
    isNewUser?: boolean,
    signupName?: string,
  ) => boolean;
  onFirebaseAuthSuccess: (method: 'google' | 'facebook', user: FirebaseUserInfo) => boolean;
  audioActive: boolean;
  onToggleAudio: () => void;
}

const GoogleGlyph = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

const FacebookGlyph = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#1877F2"
      d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  language,
  onLanguageChange,
  onLoginSuccess,
  onFirebaseAuthSuccess,
  audioActive,
}) => {
  const [view, setView] = useState<'welcome' | 'login' | 'signup' | 'otp'>('welcome');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [phoneInput, setPhoneInput] = useState('9876543210');
  const [passwordInput, setPasswordInput] = useState('');
  const [otp, setOtp] = useState('');
  const [authError, setAuthError] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [socialLoading, setSocialLoading] = useState<'google' | 'facebook' | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(isFirebaseConfigured);
  const handledUidRef = useRef('');

  const socialErrorText = (error: unknown) => {
    const code = (error as { code?: string })?.code || '';
    if (code === 'kaamsetu/firebase-config-missing') {
      return 'Social sign-in needs Firebase setup. Use mobile OTP (demo code 4812) to continue.';
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'Sign-in was cancelled. Try again when ready.';
    }
    return code ? `Sign-in could not be completed (${code}).` : 'Sign-in could not be completed.';
  };

  const handleOAuthUser = (method: 'google' | 'facebook', user: FirebaseUserInfo) => {
    if (handledUidRef.current === user.uid) return;
    handledUidRef.current = user.uid;
    setSocialLoading(null);
    setAuthError('');
    if (!onFirebaseAuthSuccess(method, user)) {
      handledUidRef.current = '';
      setAuthError('A saved profile needs confirmation before linking.');
      void signOutFirebase().catch(() => undefined);
    }
  };

  const handleOAuthUserRef = useRef(handleOAuthUser);
  handleOAuthUserRef.current = handleOAuthUser;
  const socialErrorTextRef = useRef(socialErrorText);
  socialErrorTextRef.current = socialErrorText;

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    watchFirebaseAuth(
      (user) => {
        if (user) {
          const provider = user.providerData.find(
            (item) => item.providerId === 'google.com' || item.providerId === 'facebook.com',
          );
          if (provider) {
            handleOAuthUserRef.current(provider.providerId === 'google.com' ? 'google' : 'facebook', user);
          }
        }
        if (!disposed) setCheckingAuth(false);
      },
      (error) => {
        if (!disposed) {
          setAuthError(socialErrorTextRef.current(error));
          setCheckingAuth(false);
        }
      },
    )
      .then((stopWatching) => {
        if (disposed) stopWatching();
        else unsubscribe = stopWatching;
      })
      .catch((error) => {
        if (!disposed) {
          setAuthError(socialErrorText(error));
          setCheckingAuth(false);
        }
      });

    void getFirebaseRedirectUser()
      .then((user) => {
        if (disposed || !user) return;
        const provider = user.providerData.find(
          (item) => item.providerId === 'google.com' || item.providerId === 'facebook.com',
        );
        if (provider) {
          handleOAuthUserRef.current(provider.providerId === 'google.com' ? 'google' : 'facebook', user);
        }
      })
      .catch((error) => {
        if (!disposed) {
          setAuthError(socialErrorTextRef.current(error));
          setCheckingAuth(false);
        }
      });

    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, []);

  const handleLanguageSelect = (newLang: Language) => {
    onLanguageChange(newLang);
    if (audioActive) {
      speakText(newLang === 'hi' ? 'भाषा हिन्दी' : 'English selected', newLang);
    }
  };

  const handleSocialLogin = async (method: 'google' | 'facebook') => {
    setAuthError('');
    setInfoNotice('');
    setSocialLoading(method);
    try {
      const user = await signInWithSocialProvider(method, language);
      if (user) handleOAuthUser(method, user);
    } catch (error) {
      setAuthError(socialErrorText(error));
      setSocialLoading(null);
    }
  };

  const handleProceedToOtp = (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError('');
    setInfoNotice('');
    const digits = normalizePhoneDigits(phoneInput);
    if (authMode === 'signup' && !fullName.trim()) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(digits)) {
      setAuthError('Enter a valid 10-digit mobile number.');
      return;
    }
    setPhoneInput(digits);
    setOtp('');
    setView('otp');
    if (audioActive) speakText('Your demo OTP is 4 8 1 2.', language);
  };

  const handleVerifyOtp = (event: React.FormEvent) => {
    event.preventDefault();
    if (otp !== '4812') {
      setAuthError(uiText(language, 'invalidOtpLogin'));
      return;
    }
    setAuthError('');
    const digits = normalizePhoneDigits(phoneInput);
    const ok = onLoginSuccess('phone', `+91 ${digits}`, authMode === 'signup', fullName.trim() || undefined);
    if (!ok) {
      setAuthError(uiText(language, authMode === 'signup' ? 'accountExists' : 'accountMissing'));
    }
  };

  const SocialSection = () => (
    <div className="mt-4">
      <div className="mb-3.5 flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">OR</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          disabled={socialLoading !== null || checkingAuth}
          onClick={() => void handleSocialLogin('google')}
          aria-label="Continue with Google"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white shadow-xs transition-transform hover:bg-slate-50 active:scale-95 disabled:opacity-50"
        >
          {socialLoading === 'google' ? (
            <LoaderCircle className="h-4 w-4 animate-spin text-[#2F5AF0]" />
          ) : (
            <GoogleGlyph />
          )}
        </button>
        <button
          type="button"
          disabled={socialLoading !== null || checkingAuth}
          onClick={() => void handleSocialLogin('facebook')}
          aria-label="Continue with Facebook"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white shadow-xs transition-transform hover:bg-slate-50 active:scale-95 disabled:opacity-50"
        >
          {socialLoading === 'facebook' ? (
            <LoaderCircle className="h-4 w-4 animate-spin text-[#1877F2]" />
          ) : (
            <FacebookGlyph />
          )}
        </button>
      </div>
    </div>
  );

  // SCREEN 1: WELCOME
  if (view === 'welcome') {
    return (
      <div className="relative flex flex-1 flex-col overflow-hidden bg-[#2F5AF0] pt-3.5 text-white">
        <div className="flex items-center justify-end px-4">
          <LanguageDropdown
            currentLanguage={language}
            onLanguageChange={handleLanguageSelect}
            variant="compact"
            tone="blue"
          />
        </div>

        <div className="flex shrink-0 items-end justify-center px-6 pb-3 pt-6">
          <img
            src="/figma/welcome-workers.png"
            alt="Workers ready for duty"
            className="max-h-[240px] w-full max-w-[280px] object-contain"
          />
        </div>

        <motion.section
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="mx-3 mb-0 flex flex-1 flex-col justify-between rounded-t-[26px] bg-white px-6 pb-8 pt-8 text-center text-slate-900 shadow-[0_-6px_30px_rgba(15,23,42,0.12)]"
        >
          <h1 className="text-[22px] font-extrabold tracking-wide text-slate-900">WELCOME</h1>

          {authError && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {authError}
            </p>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setAuthError('');
                setInfoNotice('');
                setPhoneInput('');
                setFullName('');
                setView('signup');
              }}
              className="flex h-12 w-full items-center justify-center rounded-xl border-[1.5px] border-[#2F5AF0] bg-white text-sm font-bold text-[#2F5AF0] transition-colors hover:bg-[#EEF2FF] active:scale-[0.98]"
            >
              Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setAuthError('');
                setInfoNotice('');
                setPhoneInput('9876543210');
                setView('login');
              }}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
            >
              Log In
            </button>
          </div>

          <SocialSection />
          {checkingAuth && <p className="mt-3 text-[11px] text-slate-400">Checking sign-in session…</p>}
        </motion.section>
      </div>
    );
  }

  // SCREEN 4: ENTER OTP
  if (view === 'otp') {
    return (
      <div className="relative flex flex-1 flex-col overflow-hidden bg-[#2F5AF0] pt-4">
        <div className="flex items-center justify-between px-4 pb-5">
          <button
            type="button"
            onClick={() => {
              setAuthError('');
              setView(authMode === 'signup' ? 'signup' : 'login');
            }}
            aria-label={uiText(language, 'back')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm transition-transform active:scale-95"
          >
            <ArrowLeft className="h-4 w-4 stroke-[2.2]" />
          </button>
        </div>

        <motion.form
          key="otp-sheet"
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.22 }}
          onSubmit={handleVerifyOtp}
          className="mx-3 flex flex-1 flex-col justify-between rounded-t-[26px] bg-white px-6 pb-7 pt-8 text-slate-900 shadow-[0_-6px_30px_rgba(15,23,42,0.12)]"
        >
          <div>
            <h1 className="text-center text-[21px] font-extrabold text-slate-900">Enter OTP</h1>
            <p className="mt-1.5 text-center text-xs text-slate-500">
              Code sent to <span className="font-semibold text-slate-700">+91 {phoneInput}</span>
            </p>
            <div className="mt-2.5 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setOtp('4812');
                  setAuthError('');
                }}
                className="rounded-lg bg-[#EEF2FF] px-3 py-1 text-[11px] font-bold text-[#2F5AF0] transition-colors hover:bg-blue-100"
              >
                Demo OTP: <span className="font-mono">4812</span>
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <OtpCodeInput
              value={otp}
              onChange={(val) => {
                setOtp(val);
                setAuthError('');
              }}
              length={4}
              ariaLabel="Enter OTP"
              autoFocus
            />

            {authError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={otp.length < 4}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
            >
              Continue
            </button>

            <SocialSection />

            <p className="pt-1 text-center text-xs text-slate-500">
              {authMode === 'signup' ? 'Have an account? ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => {
                  const next = authMode === 'signup' ? 'signin' : 'signup';
                  setAuthMode(next);
                  setAuthError('');
                  setView(next === 'signup' ? 'signup' : 'login');
                }}
                className="font-bold text-[#2F5AF0] hover:underline"
              >
                {authMode === 'signup' ? 'Log In' : 'Sign Up'}
              </button>
            </p>
          </div>
        </motion.form>
      </div>
    );
  }

  // SCREENS 2 & 3: LOG IN & SIGN UP
  const isSignup = view === 'signup';
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#2F5AF0] pt-4">
      <div className="flex items-center justify-between px-4">
        <button
          type="button"
          onClick={() => {
            setAuthError('');
            setInfoNotice('');
            setView('welcome');
          }}
          aria-label={uiText(language, 'back')}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm transition-transform active:scale-95"
        >
          <ArrowLeft className="h-4 w-4 stroke-[2.2]" />
        </button>
        <LanguageDropdown
          currentLanguage={language}
          onLanguageChange={handleLanguageSelect}
          variant="compact"
          tone="blue"
        />
      </div>

      <div className="flex shrink-0 items-end justify-center px-6 pb-2 pt-3">
        <img
          src={isSignup ? '/figma/signup-worker.png' : '/figma/login-worker.png'}
          alt={isSignup ? 'Worker signing up' : 'Worker logging in'}
          className="max-h-[190px] w-full max-w-[235px] object-contain"
        />
      </div>

      <motion.form
        key={view}
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.22 }}
        onSubmit={handleProceedToOtp}
        className="mx-3 flex flex-1 flex-col justify-between rounded-t-[26px] bg-white px-6 pb-7 pt-6 text-slate-900 shadow-[0_-6px_30px_rgba(15,23,42,0.12)]"
      >
        <h1 className="text-center text-[21px] font-extrabold text-slate-900">
          {isSignup ? 'Sign Up' : 'Log In'}
        </h1>

        {authError && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
            {authError}
          </p>
        )}
        {infoNotice && (
          <p role="status" className="mt-3 rounded-xl bg-[#EEF2FF] px-3 py-2 text-center text-xs font-medium text-[#2F5AF0]">
            {infoNotice}
          </p>
        )}

        <div className="mt-5 space-y-3">
          {isSignup ? (
            <>
              <div>
                <label htmlFor="signup-fullname" className="sr-only">
                  Full Name
                </label>
                <input
                  id="signup-fullname"
                  type="text"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setAuthError('');
                  }}
                  placeholder="Full Name"
                  required
                  className="h-12 w-full rounded-xl bg-[#F2F3F7] px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#2F5AF0]/35"
                />
              </div>
              <div>
                <label htmlFor="signup-phone" className="sr-only">
                  Phone Number
                </label>
                <input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  value={phoneInput}
                  onChange={(event) => {
                    setPhoneInput(event.target.value.replace(/\D/g, '').slice(0, 10));
                    setAuthError('');
                  }}
                  placeholder="Phone Number"
                  maxLength={10}
                  required
                  className="h-12 w-full rounded-xl bg-[#F2F3F7] px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#2F5AF0]/35"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="login-contact" className="sr-only">
                  Email / Phone No.
                </label>
                <input
                  id="login-contact"
                  type="tel"
                  inputMode="numeric"
                  value={phoneInput}
                  onChange={(event) => {
                    setPhoneInput(event.target.value.replace(/\D/g, '').slice(0, 10));
                    setAuthError('');
                  }}
                  placeholder="Email / Phone No."
                  maxLength={10}
                  required
                  className="h-12 w-full rounded-xl bg-[#F2F3F7] px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#2F5AF0]/35"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="sr-only">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={passwordInput}
                  onChange={(event) => setPasswordInput(event.target.value)}
                  placeholder="Password (optional for OTP)"
                  className="h-12 w-full rounded-xl bg-[#F2F3F7] px-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:ring-2 focus:ring-[#2F5AF0]/35"
                />
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setInfoNotice('Enter your 10-digit mobile number and tap Log In to verify via OTP (demo: 4812).')
                    }
                    className="text-[11px] font-semibold text-[#2F5AF0] hover:underline"
                  >
                    Forgot Password ?
                  </button>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            className="mt-1 flex h-12 w-full items-center justify-center rounded-xl bg-[#2F5AF0] text-sm font-bold text-white shadow-[0_6px_16px_rgba(47,90,240,0.28)] transition-colors hover:bg-[#244AD1] active:scale-[0.98]"
          >
            {isSignup ? 'Continue' : 'Log In'}
          </button>
        </div>

        <SocialSection />

        <p className="mt-4 text-center text-xs text-slate-500">
          {isSignup ? 'Have an account? ' : "Don't have an account? "}
          <button
            type="button"
            onClick={() => {
              setAuthError('');
              setInfoNotice('');
              if (isSignup) {
                setAuthMode('signin');
                setPhoneInput('9876543210');
                setView('login');
              } else {
                setAuthMode('signup');
                setPhoneInput('');
                setView('signup');
              }
            }}
            className="font-bold text-[#2F5AF0] hover:underline"
          >
            {isSignup ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </motion.form>
    </div>
  );
};
