/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react';
import { ArrowLeft, Settings } from 'lucide-react';
import { MobileFrame } from './components/MobileFrame';
import { TopHeader } from './components/TopHeader';
import { BottomNav, TabType } from './components/BottomNav';
import { DutyScreen } from './components/screens/DutyScreen';
import { ActiveJobScreen } from './components/screens/ActiveJobScreen';
import { EarningsScreen } from './components/screens/EarningsScreen';
import { ProfileScreen } from './components/screens/ProfileScreen';
import { LoginScreen } from './components/screens/LoginScreen';
import { OnboardingScreen } from './components/screens/OnboardingScreen';
import { IncomingJobModal } from './components/IncomingJobModal';
import { JobDetailsModal } from './components/JobDetailsModal';
import { SosModal } from './components/SosModal';
import { AadhaarVerifyModal } from './components/AadhaarVerifyModal';

import {
  Job,
  Language,
  ShiftState,
  TradeCategory,
  WorkerProfile,
  Transaction,
  AdditionalWorkRequest,
  PaymentCollectionMethod,
} from './types';
import { INITIAL_WORKER, MOCK_JOBS, INITIAL_TRANSACTIONS, TRADES } from './data/mockData';
import { speakText, stopSpeech } from './utils/speech';
import { calculateShiftPayout } from './utils/workerFlow';
import { localizeJobTitle, localizePlaceText, localizeTradeName } from './utils/uiText';
import type { AssistantScreenContext } from './components/AiAssistant';
import {
  FirebaseUserInfo,
  isFirebaseConfigured,
  signOutFirebase,
  watchFirebaseAuth,
} from './utils/firebaseAuth';

const DEMO_ACCOUNTS_KEY = 'kaamsetu_demo_accounts';
const DEMO_SESSION_KEY = 'kaamsetu_demo_session';
const APP_LANGUAGE_KEY = 'kaamsetu_app_language';

type DemoAccount = {
  contact: string;
  worker: WorkerProfile;
  walletBalance?: number;
  transactions?: Transaction[];
  todayEarnings?: number;
  monthlyEarnings?: number;
  daysWorked?: number;
  jobs?: Job[];
  shift?: ShiftState;
  isOnline?: boolean;
};

type DemoSession = {
  contact: string;
  authMethod?: 'phone' | 'google' | 'facebook';
  onboarded: boolean;
  worker: WorkerProfile;
  language: Language;
  currentTab: TabType;
  isOnline: boolean;
  jobs: Job[];
  walletBalance: number;
  transactions: Transaction[];
  todayEarnings: number;
  monthlyEarnings: number;
  daysWorked: number;
  shift: ShiftState;
};

const DEFAULT_DEMO_ACCOUNT: DemoAccount = {
  contact: INITIAL_WORKER.phone,
  worker: INITIAL_WORKER,
  walletBalance: 3450,
  transactions: INITIAL_TRANSACTIONS,
  todayEarnings: 950,
  monthlyEarnings: 24800,
  daysWorked: 26,
  jobs: MOCK_JOBS,
  isOnline: false,
};

const readDemoAccounts = (): DemoAccount[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEMO_ACCOUNTS_KEY) || '[]') as DemoAccount[];
    const hasDefault = parsed.some(
      (a) => a.contact.replace(/\D/g, '').slice(-10) === INITIAL_WORKER.phone.replace(/\D/g, '').slice(-10),
    );
    return hasDefault ? parsed : [DEFAULT_DEMO_ACCOUNT, ...parsed];
  } catch {
    return [DEFAULT_DEMO_ACCOUNT];
  }
};

const readDemoSession = (): DemoSession | null => {
  try {
    return JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) || 'null') as DemoSession | null;
  } catch {
    return null;
  }
};

const readAppLanguage = (): Language => {
  const storedLanguage = localStorage.getItem(APP_LANGUAGE_KEY);
  return storedLanguage === 'hi' ||
    storedLanguage === 'bn' ||
    storedLanguage === 'mr' ||
    storedLanguage === 'te' ||
    storedLanguage === 'en'
    ? storedLanguage
    : 'en';
};

const hasQueryFlag = (flag: string): boolean => {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get(flag) === '1';
};

export default function App() {
  const autostart = hasQueryFlag('autostart');
  const skipSplash = autostart || hasQueryFlag('nosplash');
  const [savedSession] = useState<DemoSession | null>(readDemoSession);
  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [splashWordmark, setSplashWordmark] = useState(false);
  const firebaseSessionSeenRef = useRef(false);

  useEffect(() => {
    if (!showSplash) return;
    const logoTimer = window.setTimeout(() => setSplashWordmark(true), 650);
    const finishTimer = window.setTimeout(() => setShowSplash(false), 1300);
    return () => {
      window.clearTimeout(logoTimer);
      window.clearTimeout(finishTimer);
    };
  }, [showSplash]);

  useEffect(() => {
    if (!isFirebaseConfigured()) return;
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    void watchFirebaseAuth(
      (user) => {
        if (user) {
          firebaseSessionSeenRef.current = true;
        } else if (firebaseSessionSeenRef.current) {
          firebaseSessionSeenRef.current = false;
          localStorage.removeItem(DEMO_SESSION_KEY);
          setIsLoggedIn(false);
          setAuthMethod(null);
          setHasCompletedOnboarding(false);
          setIsOnline(false);
        }
      },
      () => undefined,
    )
      .then((stopWatching) => {
        if (disposed) stopWatching();
        else unsubscribe = stopWatching;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      unsubscribe?.();
    };
  }, []);

  // Auth & Onboarding Flow states
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => autostart || Boolean(savedSession));
  const [authMethod, setAuthMethod] = useState<'phone' | 'google' | 'facebook' | null>(
    autostart ? 'phone' : null,
  );
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(
    () => autostart || Boolean(savedSession?.onboarded),
  );
  const [tempUserContact, setTempUserContact] = useState<string>(
    () => savedSession?.contact || (autostart ? INITIAL_WORKER.phone : ''),
  );
  const [socialDisplayName, setSocialDisplayName] = useState('');

  // Core app states
  const [isOnline, setIsOnline] = useState<boolean>(savedSession?.isOnline ?? false);
  const [language, setLanguage] = useState<Language>(savedSession?.language || readAppLanguage());
  useEffect(() => {
    try {
      localStorage.setItem(APP_LANGUAGE_KEY, language);
    } catch {
      /* storage may be unavailable */
    }
  }, [language]);

  const [currentTab, setCurrentTab] = useState<TabType>(
    String(savedSession?.currentTab) === 'feed' ? 'radar' : savedSession?.currentTab || 'radar',
  );
  const [profileReturnTab, setProfileReturnTab] = useState<TabType>('radar');
  const [isWorkListExpanded, setIsWorkListExpanded] = useState(false);
  const workListProgress = useMotionValue(0);
  const headerY = useTransform(workListProgress, [0, 1], [0, -140]);
  const headerOpacity = useTransform(workListProgress, [0, 0.78, 1], [1, 1, 0]);
  const [worker, setWorker] = useState<WorkerProfile>(savedSession?.worker || INITIAL_WORKER);
  const [jobs, setJobs] = useState<Job[]>(savedSession?.jobs || MOCK_JOBS);
  const [walletBalance, setWalletBalance] = useState<number>(savedSession?.walletBalance ?? 3450);
  const [transactions, setTransactions] = useState<Transaction[]>(
    savedSession?.transactions || INITIAL_TRANSACTIONS,
  );
  const [todayEarnings, setTodayEarnings] = useState<number>(savedSession?.todayEarnings ?? 950);
  const [monthlyEarnings, setMonthlyEarnings] = useState<number>(
    savedSession?.monthlyEarnings ?? (savedSession?.worker.totalJobsCompleted === 0 ? 0 : 24800),
  );
  const [daysWorked, setDaysWorked] = useState<number>(
    savedSession?.daysWorked ?? (savedSession?.worker.totalJobsCompleted === 0 ? 0 : 26),
  );

  // Active Shift State with Back-to-Back Work Queue
  const [shift, setShift] = useState<ShiftState>(
    savedSession?.shift || {
      isActive: false,
      job: null,
      status: 'assigned',
      punchInTime: null,
      punchInPhotoUrl: null,
      punchOutTime: null,
      queuedJob: null,
    },
  );

  useEffect(() => {
    if (!isLoggedIn || !hasCompletedOnboarding) return;
    const session: DemoSession = {
      contact: tempUserContact || worker.phone,
      authMethod: authMethod || undefined,
      onboarded: true,
      worker,
      language,
      currentTab,
      isOnline,
      jobs,
      walletBalance,
      transactions,
      todayEarnings,
      monthlyEarnings,
      daysWorked,
      shift,
    };
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
      const accounts = readDemoAccounts();
      localStorage.setItem(
        DEMO_ACCOUNTS_KEY,
        JSON.stringify(
          accounts.map((account) =>
            account.contact === session.contact
              ? {
                  ...account,
                  worker,
                  walletBalance,
                  transactions,
                  todayEarnings,
                  monthlyEarnings,
                  daysWorked,
                  jobs,
                  shift,
                  isOnline,
                }
              : account,
          ),
        ),
      );
    } catch {
      /* storage may be unavailable */
    }
  }, [
    isLoggedIn,
    authMethod,
    hasCompletedOnboarding,
    tempUserContact,
    worker,
    language,
    currentTab,
    isOnline,
    jobs,
    walletBalance,
    transactions,
    todayEarnings,
    monthlyEarnings,
    daysWorked,
    shift,
  ]);

  // Modals & Overlays
  const [incomingJob, setIncomingJob] = useState<Job | null>(null);
  const [inspectingJob, setInspectingJob] = useState<Job | null>(null);
  const [showSosModal, setShowSosModal] = useState(false);
  const audioActive = false;
  const [showAadhaarModal, setShowAadhaarModal] = useState(false);
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);

  const handleToggleAudio = () => {
    window.dispatchEvent(new Event('kaamsetu:open-ai-assistant'));
  };

  const handleVerifyAadhaarSuccess = () => {
    setShowAadhaarModal(false);
    setWorker((prev) => ({ ...prev, isKycVerified: true }));
  };

  const openNextRequiredVerification = () => {
    if (worker.isKycVerified) return true;
    setShowAadhaarModal(true);
    return false;
  };

  // Handle Online / Offline toggle
  const handleToggleOnline = () => {
    const nextState = !isOnline;
    if (nextState && !openNextRequiredVerification()) return;
    if (nextState) {
      setJobs((currentJobs) => {
        const matchesWorkerTrade = (job: Job) =>
          job.trade === worker.primaryTrade || worker.secondaryTrades.includes(job.trade);
        const matchingJobs = currentJobs.filter(matchesWorkerTrade);
        if (matchingJobs.length < 2) return currentJobs;
        const rotatedMatches = [...matchingJobs.slice(1), matchingJobs[0]];
        const matchingIds = new Set(matchingJobs.map((job) => job.id));
        return [...rotatedMatches, ...currentJobs.filter((job) => !matchingIds.has(job.id))];
      });
    }
    setIsOnline(nextState);
  };

  const handleTriggerSimulatedJob = () => {
    const matchedJob =
      jobs.find(
        (job) =>
          (job.trade === worker.primaryTrade || worker.secondaryTrades.includes(job.trade)) &&
          job.id !== shift.job?.id &&
          job.id !== shift.queuedJob?.id,
      ) ||
      jobs[0] ||
      MOCK_JOBS[0];
    setIncomingJob(matchedJob);
  };

  const handleAcceptJob = (acceptedJob: Job) => {
    if (!openNextRequiredVerification()) return;
    if (!shift.isActive && !isOnline) return;

    setIncomingJob(null);
    setInspectingJob(null);

    if (shift.isActive && shift.job) {
      if (!shift.queuedJob) {
        handleQueueJob(acceptedJob);
      }
      return;
    }

    setShift({
      isActive: true,
      job: acceptedJob,
      status: 'traveling',
      otpEntryStarted: false,
      punchInTime: null,
      punchInPhotoUrl: null,
      punchOutTime: null,
      queuedJob: null,
    });

    setCurrentTab('active');
    setIsWorkListExpanded(false);
    workListProgress.set(0);
  };

  const handleQueueJob = (jobToQueue: Job) => {
    if (!openNextRequiredVerification()) return;
    setIncomingJob(null);
    setInspectingJob(null);
    setShift((prev) => ({ ...prev, queuedJob: jobToQueue }));
  };

  const handleCancelQueuedJob = () => {
    setShift((prev) => ({ ...prev, queuedJob: null }));
  };

  const handlePunchIn = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setShift((prev) => ({
      ...prev,
      status: 'punched_in',
      punchInTime: timeStr,
      punchInPhotoUrl: null,
    }));
  };

  const handlePunchOut = (
    paymentMethod: PaymentCollectionMethod,
    paymentReceived: boolean,
    paymentReference?: string,
  ) => {
    if (!shift.job) return;
    const confirmedAdditionalWork = (shift.additionalWorkRequests || []).filter(
      (request) => request.status === 'approved' && request.confirmedAt,
    );
    const { labourPayout, totalPayable: payoutTotal } = calculateShiftPayout(
      shift.job.agreedAmount,
      shift.additionalWorkRequests,
    );
    const nextJob = shift.queuedJob;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (payoutTotal > 0) {
      if (paymentReceived && paymentMethod === 'wallet') {
        setWalletBalance((prev) => prev + payoutTotal);
      }
      setTodayEarnings((prev) => prev + labourPayout);
      setMonthlyEarnings((prev) => prev + labourPayout);
      setDaysWorked((prev) => prev + 1);
    }
    setWorker((prev) => ({ ...prev, totalJobsCompleted: prev.totalJobsCompleted + 1 }));

    const newTx: Transaction = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      date: 'Today',
      time: timeStr,
      type: 'credit',
      amount: payoutTotal,
      title: `${shift.job.title} - Task payout`,
      titleHi: `${shift.job.titleHi} - दिहाड़ी भुगतान`,
      referenceId: paymentReference || `PENDING-${shift.job.id}-${Date.now()}`,
      status: paymentReceived ? 'settled' : 'processing',
      paymentMode:
        paymentMethod === 'cash'
          ? 'Cash paid directly'
          : paymentMethod === 'upi'
            ? 'UPI direct payment'
            : 'In-App Wallet',
    };

    const additionalTransactions: Transaction[] = confirmedAdditionalWork.flatMap((request) => {
      const rows: Transaction[] = [];
      if (request.proposedLabour > 0) {
        rows.push({
          ...newTx,
          id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
          amount: request.proposedLabour,
          title: `Approved additional labour - ${request.description}`,
          titleHi: `Approved additional labour - ${request.description}`,
          referenceId: `REF-${Math.floor(1000 + Math.random() * 9000)}-ADDITIONAL-LABOUR`,
        });
      }
      if (request.materialEstimate > 0) {
        rows.push({
          ...newTx,
          id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
          amount: request.materialEstimate,
          title: `Approved materials - ${request.description}`,
          titleHi: `Approved materials - ${request.description}`,
          referenceId: `REF-${Math.floor(1000 + Math.random() * 9000)}-MATERIALS`,
        });
      }
      return rows;
    });

    if (payoutTotal > 0) {
      setTransactions((prev) => [...additionalTransactions, newTx, ...prev]);
    }

    setShift({
      isActive: Boolean(nextJob),
      job: nextJob || null,
      status: nextJob ? 'traveling' : 'completed',
      otpEntryStarted: false,
      startedFromQueue: Boolean(nextJob),
      punchInTime: null,
      punchInPhotoUrl: null,
      punchOutTime: timeStr,
      queuedJob: null,
    });

    setCurrentTab(nextJob ? 'active' : 'passbook');
  };

  const handleSubmitAdditionalWork = (
    draft: Omit<AdditionalWorkRequest, 'id' | 'status' | 'createdAt' | 'confirmedAt'>,
  ) => {
    const request: AdditionalWorkRequest = {
      ...draft,
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `AW-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setShift((current) => ({
      ...current,
      additionalWorkRequests: [...(current.additionalWorkRequests || []), request],
    }));
  };

  const handleConfirmAdditionalWork = (requestId: string) => {
    setShift((current) => ({
      ...current,
      additionalWorkRequests: (current.additionalWorkRequests || []).map((request) =>
        request.id === requestId && request.status === 'approved'
          ? { ...request, confirmedAt: new Date().toISOString() }
          : request,
      ),
    }));
  };

  const handleWithdraw = (amount: number, method: string) => {
    if (amount <= 0 || amount > walletBalance) return;
    setWalletBalance((prev) => prev - amount);

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newTx: Transaction = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      date: 'Today',
      time: timeStr,
      type: 'debit',
      amount,
      title: `Withdrawn to ${method.toUpperCase()}`,
      titleHi: `बैंक खाते में निकासी`,
      referenceId: `UPI-WD-${Math.floor(1000 + Math.random() * 9000)}-IMPS`,
      status: 'settled',
      paymentMode: 'Instant IMPS to Bank',
    };

    setTransactions((prev) => [newTx, ...prev]);
  };

  const handleUpdateTrade = (newTrade: TradeCategory) => {
    setWorker((prev) =>
      prev.secondaryTrades.includes(newTrade) || prev.primaryTrade === newTrade
        ? prev
        : { ...prev, secondaryTrades: [...prev.secondaryTrades, newTrade] },
    );
  };

  const handleLoginSuccess = (
    method: 'phone' | 'google' | 'facebook',
    contact?: string,
    isNewUser: boolean = false,
    signupName?: string,
  ): boolean => {
    const resolvedContact =
      contact || (method === 'phone' ? '+91 9876543210' : `${method}.user@kaamsetu.in`);
    const accountKey = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return normalized.includes('@') || normalized.includes(':')
        ? normalized
        : normalized.replace(/\D/g, '').slice(-10);
    };
    const accounts = readDemoAccounts();
    const existingAccount = accounts.find(
      (account) => accountKey(account.contact) === accountKey(resolvedContact),
    );
    if (isNewUser ? Boolean(existingAccount) : !existingAccount) return false;

    setIsLoggedIn(true);
    setAuthMethod(method);
    setTempUserContact(resolvedContact);
    if (signupName) setSocialDisplayName(signupName);

    if (!isNewUser && existingAccount) {
      setWorker(existingAccount.worker);
      const isFirstTimeWorker = existingAccount.worker.totalJobsCompleted === 0;
      setWalletBalance(existingAccount.walletBalance ?? (isFirstTimeWorker ? 0 : 3450));
      setTransactions(existingAccount.transactions ?? (isFirstTimeWorker ? [] : INITIAL_TRANSACTIONS));
      setTodayEarnings(existingAccount.todayEarnings ?? (isFirstTimeWorker ? 0 : 950));
      setMonthlyEarnings(existingAccount.monthlyEarnings ?? (isFirstTimeWorker ? 0 : 24800));
      setDaysWorked(existingAccount.daysWorked ?? (isFirstTimeWorker ? 0 : 26));
      if (existingAccount.jobs) setJobs(existingAccount.jobs);
      if (existingAccount.shift) setShift(existingAccount.shift);
      setIsOnline(existingAccount.isOnline ?? false);
      setHasCompletedOnboarding(true);
      setCurrentTab('radar');
    } else {
      setWorker({
        ...INITIAL_WORKER,
        id: `WRK-${Math.floor(1000 + Math.random() * 9000)}`,
        name: signupName || '',
        phone: resolvedContact,
        secondaryTrades: [],
        rating: 4.8,
        totalJobsCompleted: 0,
        isKycVerified: false,
      });
      setWalletBalance(0);
      setTransactions([]);
      setTodayEarnings(0);
      setMonthlyEarnings(0);
      setDaysWorked(0);
      setIsOnline(false);
      setShift({
        isActive: false,
        job: null,
        status: 'assigned',
        punchInTime: null,
        punchInPhotoUrl: null,
        punchOutTime: null,
        queuedJob: null,
      });
      setHasCompletedOnboarding(false);
    }
    return true;
  };

  const handleFirebaseAuthSuccess = (
    method: 'phone' | 'google' | 'facebook',
    user: FirebaseUserInfo,
  ) => {
    const accountKey = (value: string) => {
      const normalized = value.trim().toLowerCase();
      return normalized.includes('@') || normalized.startsWith('firebase:') || normalized.includes(':')
        ? normalized
        : normalized.replace(/\D/g, '').slice(-10);
    };
    const verifiedPhone = user.providerData.some(({ providerId }) => providerId === 'phone')
      ? user.phoneNumber
      : null;
    const accountKeys = new Set(
      [`firebase:${user.uid}`, ...(verifiedPhone ? [verifiedPhone] : [])].map(accountKey),
    );
    const accounts = readDemoAccounts();
    const existingAccount = accounts.find((account) => accountKeys.has(accountKey(account.contact)));
    const contact =
      existingAccount?.contact ||
      (method === 'phone' && verifiedPhone ? verifiedPhone : `firebase:${user.uid}`);
    const accountExists = Boolean(existingAccount);
    setSocialDisplayName(user.displayName || '');
    if (!handleLoginSuccess(method, contact, !accountExists, user.displayName || undefined)) {
      return false;
    }
    setWorker((current) => ({
      ...current,
      phone: verifiedPhone || current.phone,
      authEmail: user.email || undefined,
      authPhotoURL: user.photoURL || undefined,
    }));
    return true;
  };

  // 1. SPLASH SCREEN (Row 1: Solid Royal Blue Logo -> Pure White Wordmark)
  if (showSplash) {
    return (
      <MobileFrame>
        <div
          className={`flex flex-1 flex-col items-center justify-center transition-colors duration-300 ${
            splashWordmark ? 'bg-white text-[#2F5AF0]' : 'bg-[#2F5AF0] text-white'
          }`}
        >
          <img
            src={splashWordmark ? '/icons/kaamdaar-wordmark.png' : '/icons/kaamdaar-icon.png'}
            alt="KaamDaar"
            className={
              splashWordmark
                ? 'h-auto w-[min(230px,65vw)] object-contain'
                : 'h-32 w-32 rounded-[32px] object-contain'
            }
          />
        </div>
      </MobileFrame>
    );
  }

  // 2. LOGIN / WELCOME FLOW (Row 2 Screens 1–4)
  if (!isLoggedIn) {
    return (
      <MobileFrame language={language} screenContext={{ screen: 'login' }}>
        <LoginScreen
          language={language}
          onLanguageChange={setLanguage}
          onLoginSuccess={handleLoginSuccess}
          onFirebaseAuthSuccess={handleFirebaseAuthSuccess}
          audioActive={audioActive}
          onToggleAudio={handleToggleAudio}
        />
      </MobileFrame>
    );
  }

  // 3. ONBOARDING FLOW (Row 2 Screens 5–10)
  if (!hasCompletedOnboarding) {
    return (
      <MobileFrame
        language={language}
        screenContext={{ screen: 'onboarding', aadhaarVerified: worker.isKycVerified }}
      >
        <OnboardingScreen
          language={language}
          audioActive={audioActive}
          onToggleAudio={handleToggleAudio}
          initialPhone={
            authMethod === 'phone'
              ? tempUserContact
              : worker.phone.startsWith('firebase:')
                ? ''
                : worker.phone
          }
          verifiedPhone={
            authMethod !== 'phone' && !worker.phone.startsWith('firebase:') ? worker.phone : ''
          }
          initialName={socialDisplayName || worker.name}
          initialEmail={worker.authEmail || ''}
          initialPhotoURL={worker.authPhotoURL || ''}
          requirePhone={authMethod !== 'phone'}
          onBackToLogin={() => {
            void signOutFirebase().finally(() => {
              setIsLoggedIn(false);
              setAuthMethod(null);
              setHasCompletedOnboarding(false);
            });
          }}
          onComplete={(newProfile) => {
            const mergedWorker: WorkerProfile = {
              ...worker,
              ...newProfile,
              phone: newProfile.phone || (authMethod === 'phone' ? tempUserContact : worker.phone),
            };
            setWorker(mergedWorker);
            setHasCompletedOnboarding(true);
            setCurrentTab('radar');

            try {
              const accounts = readDemoAccounts();
              const nextAccounts = [
                ...accounts.filter((account) => account.contact !== tempUserContact),
                { contact: tempUserContact, worker: mergedWorker },
              ];
              localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(nextAccounts));
              localStorage.setItem(
                DEMO_SESSION_KEY,
                JSON.stringify({
                  contact: tempUserContact,
                  authMethod: authMethod || undefined,
                  onboarded: true,
                  worker: mergedWorker,
                  language,
                  currentTab: 'radar',
                  isOnline: false,
                  jobs,
                  walletBalance,
                  transactions,
                  todayEarnings,
                  monthlyEarnings,
                  daysWorked,
                  shift,
                } satisfies DemoSession),
              );
            } catch {
              /* ignore storage errors */
            }
          }}
        />
      </MobileFrame>
    );
  }

  // 4. MAIN WORKER APP
  const suggestedTradeJob =
    jobs.find(
      (j) =>
        j.trade === worker.primaryTrade &&
        j.id !== shift.job?.id &&
        j.id !== shift.queuedJob?.id,
    ) || jobs[0];
  const selectedContextJob = incomingJob || inspectingJob;
  const assistantScreenContext: AssistantScreenContext = {
    screen: incomingJob
      ? 'incomingJob'
      : showAadhaarModal
        ? 'aadhaar'
        : showSosModal
          ? 'sos'
          : inspectingJob
            ? 'jobDetails'
            : currentTab === 'profile' && isProfileSettingsOpen
              ? 'settings'
              : currentTab === 'radar'
                ? 'duty'
                : currentTab === 'active'
                  ? 'active'
                  : currentTab === 'passbook'
                    ? 'earnings'
                    : 'profile',
    isOnline,
    availableJobs: jobs.filter((job) => job.trade === worker.primaryTrade).length,
    suggestedJobTitle: suggestedTradeJob ? localizeJobTitle(suggestedTradeJob, language) : undefined,
    suggestedJobPay: suggestedTradeJob?.agreedAmount,
    suggestedJobSite: suggestedTradeJob ? localizePlaceText(suggestedTradeJob.siteName, language) : undefined,
    activeJobTitle: shift.job ? localizeJobTitle(shift.job, language) : undefined,
    activeJobSite: shift.job ? localizePlaceText(shift.job.siteName, language) : undefined,
    activeJobPay: shift.job?.agreedAmount,
    activeJobStep: shift.status,
    queuedJobTitle: shift.queuedJob ? localizeJobTitle(shift.queuedJob, language) : undefined,
    targetJobTitle: selectedContextJob ? localizeJobTitle(selectedContextJob, language) : undefined,
    targetJobPay: selectedContextJob?.agreedAmount,
    targetJobSite: selectedContextJob ? localizePlaceText(selectedContextJob.siteName, language) : undefined,
    targetJobSchedule: selectedContextJob
      ? `${selectedContextJob.startTime}–${selectedContextJob.endTime}`
      : undefined,
    targetJobDistance: selectedContextJob?.distanceKm,
    balance: walletBalance,
    monthlyEarnings,
    aadhaarVerified: worker.isKycVerified,
    workerName: worker.name,
    primaryTrade: localizeTradeName(worker.primaryTrade, language),
    jobsCompleted: worker.totalJobsCompleted,
    rating: worker.rating,
  };

  return (
    <MobileFrame
      language={language}
      screenContext={assistantScreenContext}
      bottomOverlay={
        <BottomNav
          currentTab={currentTab}
          onSelectTab={(tab) => {
            if (tab === 'profile') setProfileReturnTab(currentTab);
            setCurrentTab(tab);
            setIsProfileSettingsOpen(false);
            setDesktopMenuOpen(false);
            setIsWorkListExpanded(false);
            workListProgress.set(0);
          }}
          menuOpen={desktopMenuOpen}
          onCloseMenu={() => setDesktopMenuOpen(false)}
          language={language}
          isOnline={isOnline}
          hasActiveJob={shift.isActive}
        />
      }
    >
      {/* Top Application Bar */}
      {currentTab === 'profile' ? (
        <div className="relative z-30 flex shrink-0 items-center justify-between bg-[#F4F5F7] px-4 pt-3.5 pb-1.5">
          <button
            type="button"
            onClick={() =>
              isProfileSettingsOpen
                ? setIsProfileSettingsOpen(false)
                : setCurrentTab(profileReturnTab)
            }
            aria-label={isProfileSettingsOpen ? 'Back to profile' : 'Back'}
            className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white text-slate-900 shadow-[0_3px_12px_rgba(15,23,42,0.06)] transition-transform active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setIsProfileSettingsOpen((open) => !open)}
            aria-label="Open settings"
            className={`flex h-11 w-11 items-center justify-center rounded-[14px] shadow-[0_3px_12px_rgba(15,23,42,0.06)] transition-all active:scale-95 ${
              isProfileSettingsOpen
                ? 'bg-[#2F5AF0] text-white'
                : 'bg-white text-slate-900'
            }`}
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      ) : currentTab === 'active' ? null : (
        <motion.div
          aria-hidden={currentTab === 'radar' && isWorkListExpanded}
          style={{
            y: currentTab === 'radar' ? headerY : 0,
            opacity: currentTab === 'radar' ? headerOpacity : 1,
            pointerEvents: currentTab === 'radar' && isWorkListExpanded ? 'none' : 'auto',
          }}
          className={currentTab === 'radar' ? 'absolute inset-x-0 top-0 z-30' : 'relative z-30 bg-[#F4F5F7]'}
        >
          <TopHeader
            worker={worker}
            isOnline={isOnline}
            language={language}
            onLanguageChange={setLanguage}
            audioActive={audioActive}
            onToggleAudio={handleToggleAudio}
            desktopMenuOpen={desktopMenuOpen}
            onToggleDesktopMenu={() => setDesktopMenuOpen((open) => !open)}
            onOpenSosModal={() => setShowSosModal(true)}
            todayEarnings={todayEarnings}
            showLocationStrip={currentTab === 'radar'}
            locationText={worker.currentLocation}
            onOpenProfile={() => {
              setProfileReturnTab(currentTab);
              setIsProfileSettingsOpen(false);
              setCurrentTab('profile');
            }}
          />
        </motion.div>
      )}

      {/* Screen Body Viewport */}
      <main
        className={`${
          currentTab === 'radar'
            ? 'absolute inset-0 z-10 overflow-hidden'
            : currentTab === 'active'
              ? 'absolute inset-0 z-10 overflow-hidden'
              : 'relative flex-1 min-h-0 overflow-y-auto overscroll-contain'
        } flex min-h-0 flex-col select-none bg-[#F4F5F7]`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {currentTab === 'radar' && (
            <motion.div
              key="radar"
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <DutyScreen
                isOnline={isOnline}
                onToggleOnline={handleToggleOnline}
                worker={worker}
                language={language}
                jobs={jobs}
                activeJob={shift.isActive ? shift.job : null}
                queuedJob={shift.queuedJob || null}
                onAcceptJob={handleAcceptJob}
                onExpandedChange={setIsWorkListExpanded}
                onExpansionProgress={(progress, settle) => {
                  if (settle) {
                    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    animate(workListProgress, progress, {
                      duration: reduceMotion ? 0.01 : 0.26,
                      ease: [0.32, 0.72, 0, 1],
                    });
                  } else {
                    workListProgress.set(progress);
                  }
                }}
                onSelectJob={(job) => setInspectingJob(job)}
                onSimulateIncomingJob={handleTriggerSimulatedJob}
                onOpenEarnings={() => setCurrentTab('passbook')}
                todayEarnings={todayEarnings}
                onOpenAadhaarModal={() => setShowAadhaarModal(true)}
              />
            </motion.div>
          )}

          {currentTab === 'active' && (
            <motion.div
              key="active"
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ActiveJobScreen
                shift={shift}
                worker={worker}
                language={language}
                onLanguageChange={setLanguage}
                onEnterOtp={() => setShift((prev) => ({ ...prev, otpEntryStarted: true }))}
                onPunchIn={handlePunchIn}
                onPunchOut={handlePunchOut}
                onOpenSos={() => setShowSosModal(true)}
                onOpenProfile={() => {
                  setProfileReturnTab('active');
                  setIsProfileSettingsOpen(false);
                  setCurrentTab('profile');
                }}
                onBackToDuty={() => setCurrentTab('radar')}
                suggestedNextJob={suggestedTradeJob}
                onQueueJob={handleQueueJob}
                onCancelQueuedJob={handleCancelQueuedJob}
                pricingJobs={jobs}
                additionalWorkRequests={shift.additionalWorkRequests || []}
                onSubmitAdditionalWork={handleSubmitAdditionalWork}
                onConfirmAdditionalWork={handleConfirmAdditionalWork}
              />
            </motion.div>
          )}

          {currentTab === 'passbook' && (
            <motion.div
              key="passbook"
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <EarningsScreen
                walletBalance={walletBalance}
                todayEarnings={todayEarnings}
                monthlyEarnings={monthlyEarnings}
                daysWorked={daysWorked}
                transactions={transactions}
                language={language}
                worker={worker}
                onWithdraw={handleWithdraw}
              />
            </motion.div>
          )}

          {currentTab === 'profile' && (
            <motion.div
              key="profile"
              className="flex min-h-0 flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <ProfileScreen
                worker={worker}
                onUpdateProfile={(updates) => setWorker((current) => ({ ...current, ...updates }))}
                language={language}
                onLanguageChange={setLanguage}
                onAddTrade={handleUpdateTrade}
                onLogout={() => {
                  localStorage.removeItem(DEMO_SESSION_KEY);
                  void signOutFirebase().finally(() => {
                    setIsLoggedIn(false);
                    setAuthMethod(null);
                    setIsOnline(false);
                    stopSpeech();
                  });
                }}
                onClearDemoData={() => {
                  localStorage.removeItem(DEMO_SESSION_KEY);
                  localStorage.removeItem(DEMO_ACCOUNTS_KEY);
                  localStorage.removeItem('kaamsetu_onboarded_accounts');
                  void signOutFirebase().finally(() => {
                    setIsLoggedIn(false);
                    setAuthMethod(null);
                  });
                  setHasCompletedOnboarding(false);
                  setTempUserContact('');
                  setWorker(INITIAL_WORKER);
                  setJobs(MOCK_JOBS);
                  setWalletBalance(3450);
                  setTransactions(INITIAL_TRANSACTIONS);
                  setTodayEarnings(950);
                  setMonthlyEarnings(24800);
                  setDaysWorked(26);
                  setShift({
                    isActive: false,
                    job: null,
                    status: 'assigned',
                    punchInTime: null,
                    punchInPhotoUrl: null,
                    punchOutTime: null,
                    queuedJob: null,
                  });
                  setIsOnline(false);
                  setCurrentTab('radar');
                  stopSpeech();
                }}
                onOpenAadhaarModal={() => setShowAadhaarModal(true)}
                showSettings={isProfileSettingsOpen}
                audioActive={audioActive}
                onToggleAudio={handleToggleAudio}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Modals */}
      {incomingJob && (
        <IncomingJobModal
          job={incomingJob}
          language={language}
          onAccept={handleAcceptJob}
          onDecline={() => setIncomingJob(null)}
          onQueue={handleQueueJob}
          isOnline={isOnline}
          hasActiveJob={shift.isActive && Boolean(shift.job)}
          hasQueuedJob={Boolean(shift.queuedJob)}
          isAadhaarVerified={worker.isKycVerified}
          onOpenAadhaarModal={() => setShowAadhaarModal(true)}
        />
      )}

      {inspectingJob && (
        <JobDetailsModal
          job={inspectingJob}
          language={language}
          onClose={() => setInspectingJob(null)}
          onAcceptJob={handleAcceptJob}
          onQueueJob={handleQueueJob}
          isOnline={isOnline}
          hasActiveJob={shift.isActive && Boolean(shift.job)}
          hasQueuedJob={Boolean(shift.queuedJob)}
          isCurrentActive={shift.job?.id === inspectingJob.id}
          isCurrentQueued={shift.queuedJob?.id === inspectingJob.id}
          isAadhaarVerified={worker.isKycVerified}
          onOpenAadhaarModal={() => setShowAadhaarModal(true)}
        />
      )}

      {showSosModal && <SosModal language={language} onClose={() => setShowSosModal(false)} />}

      <AadhaarVerifyModal
        isOpen={showAadhaarModal}
        onClose={() => setShowAadhaarModal(false)}
        onVerifySuccess={handleVerifyAadhaarSuccess}
        language={language}
        workerName={worker.name}
        audioActive={audioActive}
        onToggleAudio={handleToggleAudio}
      />
    </MobileFrame>
  );
}
