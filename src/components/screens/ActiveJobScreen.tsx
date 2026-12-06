import React, { useEffect, useMemo, useState } from 'react';
import { JobListingCard } from '../JobListingCard';
import { TopHeader } from '../TopHeader';
import { OtpCodeInput } from '../OtpCodeInput';
import {
  ShiftState,
  Language,
  Job,
  WorkerProfile,
  AdditionalWorkRequest,
  PaymentCollectionMethod,
} from '../../types';
import { localizeJobTitle, localizePlaceText, uiText } from '../../utils/uiText';
import { getMatchingJobsForWorker } from '../../utils/workerFlow';
import { UberMapView } from '../UberMapView';
import { AdditionalWorkRequestPanel } from '../AdditionalWorkRequestPanel';
import {
  checkPaymentIntent,
  createPaymentIntent,
  isPaymentCollectionConfigured,
  PaymentIntent,
} from '../../utils/paymentCollection';
import {
  Navigation,
  Phone,
  AlertTriangle,
  Check,
  ArrowLeft,
  X,
  ChevronsRight,
  Banknote,
  Smartphone,
  QrCode,
  Briefcase,
  MapPin,
} from 'lucide-react';

const DemoPaymentQr = () => {
  const size = 29;
  const cells: Array<[number, number]> = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const finder = [
        [0, 0],
        [size - 7, 0],
        [0, size - 7],
      ].some(([left, top]) => {
        const dx = x - left;
        const dy = y - top;
        if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false;
        return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      });
      const inFinderArea = [
        [0, 0],
        [size - 7, 0],
        [0, size - 7],
      ].some(([left, top]) => x >= left - 1 && x <= left + 7 && y >= top - 1 && y <= top + 7);
      if (finder || (!inFinderArea && ((x * 17 + y * 31 + x * y * 7) % 11 < 5 || (x + y * 3) % 13 === 0))) {
        cells.push([x, y]);
      }
    }
  }
  return (
    <svg
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      className="h-44 w-44"
      role="img"
      aria-label="Sample payment QR code"
      shapeRendering="crispEdges"
    >
      <rect x="-1" y="-1" width={size + 2} height={size + 2} fill="white" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#111827" />
      ))}
    </svg>
  );
};

interface ActiveJobScreenProps {
  shift: ShiftState;
  worker: WorkerProfile;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onEnterOtp: () => void;
  onPunchIn: () => void;
  onPunchOut: (
    method: PaymentCollectionMethod,
    paymentReceived: boolean,
    paymentReference?: string,
  ) => void;
  onOpenSos: () => void;
  onOpenProfile: () => void;
  onBackToDuty: () => void;
  suggestedNextJob?: Job | null;
  onQueueJob?: (job: Job) => void;
  onCancelQueuedJob?: () => void;
  pricingJobs: Job[];
  additionalWorkRequests: AdditionalWorkRequest[];
  onSubmitAdditionalWork: (
    request: Omit<AdditionalWorkRequest, 'id' | 'status' | 'createdAt' | 'confirmedAt'>,
  ) => void;
  onConfirmAdditionalWork: (requestId: string) => void;
}

export const ActiveJobScreen: React.FC<ActiveJobScreenProps> = ({
  shift,
  worker,
  language,
  onLanguageChange,
  onEnterOtp,
  onPunchIn,
  onPunchOut,
  onOpenSos,
  onOpenProfile,
  onBackToDuty,
  onQueueJob,
  onCancelQueuedJob,
  pricingJobs,
  additionalWorkRequests,
  onSubmitAdditionalWork,
  onConfirmAdditionalWork,
}) => {
  const [showCallModal, setShowCallModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentCollectionMethod | null>(null);
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntent | null>(null);
  const [demoPayment, setDemoPayment] = useState(false);
  const [selectedUpiApp, setSelectedUpiApp] = useState<string | null>(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [siteOtp, setSiteOtp] = useState('4821');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [otpError, setOtpError] = useState('');
  const [slideProgress, setSlideProgress] = useState(0);

  const job = shift.job;
  const queuedJob = shift.queuedJob;

  useEffect(() => {
    setSiteOtp(String(Math.floor(1000 + Math.random() * 9000)));
    setEnteredOtp('');
    setOtpError('');
    setSlideProgress(0);
  }, [job?.id]);

  // Build up to 3 nearby jobs for "Queue your next work" (Row 4 Screen 7)
  const queueCandidates = useMemo(() => {
    const exclude = [job?.id, queuedJob?.id, job?.demoSourceId, queuedJob?.demoSourceId].filter(
      (id): id is string => Boolean(id),
    );
    const matching = getMatchingJobsForWorker(pricingJobs, worker, exclude);
    const fallback = pricingJobs.filter((j) => !exclude.includes(j.id));
    return (matching.length > 0 ? matching : fallback).slice(0, 3);
  }, [pricingJobs, worker, job?.id, job?.demoSourceId, queuedJob?.id, queuedJob?.demoSourceId]);

  const handleVerifySiteOtp = () => {
    if (enteredOtp !== siteOtp) {
      setOtpError('Incorrect PIN. Check the 4-digit code from the site supervisor.');
      return;
    }
    setOtpError('');
    onPunchIn();
  };

  const handlePunchOutClick = () => {
    setPaymentMethod(null);
    setPaymentIntent(null);
    setDemoPayment(false);
    setSelectedUpiApp(null);
    setPaymentError('');
    setShowPaymentModal(true);
  };

  const finalPayable = job
    ? job.agreedAmount +
      (shift.additionalWorkRequests || [])
        .filter((request) => request.status === 'approved' && request.confirmedAt)
        .reduce((sum, request) => sum + request.proposedLabour + request.materialEstimate, 0)
    : 0;

  const startPayment = async (method: PaymentCollectionMethod) => {
    setPaymentMethod(method);
    setPaymentError('');
    setPaymentIntent(null);
    setSelectedUpiApp(null);
    if (method === 'cash') return;
    if (!isPaymentCollectionConfigured()) {
      setDemoPayment(true);
      return;
    }
    setDemoPayment(false);
    if (!job) return;
    setPaymentBusy(true);
    try {
      const intent = await createPaymentIntent({ jobId: job.id, amount: finalPayable, method });
      if (!intent.id || intent.status === 'failed' || intent.status === 'expired') {
        throw new Error('Payment service did not create a valid payment request.');
      }
      setPaymentIntent(intent);
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Could not start payment.');
    } finally {
      setPaymentBusy(false);
    }
  };

  const verifyPayment = async () => {
    if (!paymentIntent) return;
    setPaymentBusy(true);
    setPaymentError('');
    try {
      const verified = await checkPaymentIntent(paymentIntent.id);
      if (verified.id !== paymentIntent.id) {
        throw new Error('Payment reference mismatch.');
      }
      setPaymentIntent(verified);
      if (verified.status === 'paid') {
        onPunchOut(paymentMethod || 'upi', true, verified.reference || verified.id);
        setShowPaymentModal(false);
      } else {
        setPaymentError('Payment is still pending confirmation.');
      }
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'Could not verify payment.');
    } finally {
      setPaymentBusy(false);
    }
  };

  // Empty State (No Active Job)
  if (!job) {
    return (
      <div className="flex flex-1 flex-col bg-[#F4F5F7] font-sans select-none">
        <TopHeader
          worker={worker}
          isOnline={false}
          language={language}
          onLanguageChange={onLanguageChange}
          audioActive={false}
          onToggleAudio={() => window.dispatchEvent(new Event('kaamsetu:open-ai-assistant'))}
          onOpenSosModal={onOpenSos}
          todayEarnings={0}
          onOpenProfile={onOpenProfile}
        />
        <div className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-[#2F5AF0] shadow-[0_6px_20px_rgba(15,23,42,0.06)]">
            <Briefcase className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-[17px] font-bold text-slate-900">{uiText(language, 'noActiveJob')}</h3>
          <p className="mt-1 max-w-[240px] text-[12.5px] leading-relaxed text-slate-400">
            {uiText(language, 'noActiveJobSub')}
          </p>
          <button
            type="button"
            onClick={onBackToDuty}
            className="mt-5 flex h-[46px] items-center justify-center gap-2 rounded-[13px] bg-[#2F5AF0] px-6 text-[13.5px] font-semibold text-white shadow-[0_6px_16px_rgba(47,90,240,0.24)] active:scale-[0.98]"
          >
            <Navigation className="h-4 w-4" />
            {uiText(language, 'navDuty')}
          </button>
        </div>
      </div>
    );
  }

  // STAGE 1: Traveling / Arrived at Site — Map + Floating Card + Dashed Blue Slider (Row 4 Screen 5)
  if (shift.status !== 'punched_in' && !shift.otpEntryStarted) {
    return (
      <div className="relative flex flex-1 min-h-0 w-full flex-col overflow-hidden bg-[#edf0f5] font-sans select-none">
        {/* Full-bleed route map */}
        <div className="absolute inset-0">
          <UberMapView
            language={language}
            isOnline={true}
            activeJob={job}
            incomingJob={null}
            workerLocation={worker.currentLocation}
            hideLocationCard
            autoNavigate
          />
        </div>

        {/* Floating TopHeader matching Row 4 Screen 5 */}
        <div className="relative z-20">
          <TopHeader
            worker={worker}
            isOnline={true}
            language={language}
            onLanguageChange={onLanguageChange}
            audioActive={false}
            onToggleAudio={() => window.dispatchEvent(new Event('kaamsetu:open-ai-assistant'))}
            onOpenSosModal={onOpenSos}
            todayEarnings={0}
            onOpenProfile={onOpenProfile}
            showLocationStrip
            locationText={localizePlaceText(job.siteName, language)}
          />
        </div>

        {/* Floating Active Job Card at bottom above BottomNav */}
        <div className="absolute inset-x-3 bottom-[calc(82px+env(safe-area-inset-bottom))] z-20">
          <JobListingCard
            job={job}
            language={language}
            showContractorName
            topRightAccessory={
              <button
                type="button"
                onClick={onOpenSos}
                aria-label={uiText(language, 'emergencySos')}
                title={uiText(language, 'emergencySos')}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-50 text-rose-500 transition-colors hover:bg-rose-100 active:scale-95"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
              </button>
            }
          >
            {/* Dashed Blue Slider — supports drag AND click/tap to enter OTP */}
            <div className="relative h-[48px] overflow-hidden rounded-[13px] border border-dashed border-[#2F5AF0] bg-white">
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center pl-10 text-[13.5px] font-semibold text-[#2F5AF0]">
                {uiText(language, 'slideToEnterOtp')}
              </span>
              <span
                style={{ left: `calc((100% - 46px) * ${slideProgress / 100})` }}
                className="pointer-events-none absolute top-[2px] z-10 flex h-[42px] w-[42px] items-center justify-center rounded-[10px] bg-[#2F5AF0] text-white shadow-sm transition-[left] duration-75"
              >
                <ChevronsRight className="h-5 w-5" />
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={slideProgress}
                onChange={(event) => {
                  const progress = Number(event.target.value);
                  setSlideProgress(progress);
                  if (progress >= 72) {
                    onEnterOtp();
                  }
                }}
                onMouseUp={() => {
                  if (slideProgress < 72 && slideProgress > 0) setSlideProgress(0);
                }}
                onTouchEnd={() => {
                  if (slideProgress < 72 && slideProgress > 0) setSlideProgress(0);
                }}
                onClick={() => {
                  // Allow accessible single tap on the slider track as well as dragging
                  if (slideProgress === 0) {
                    setSlideProgress(100);
                    onEnterOtp();
                  }
                }}
                aria-label={uiText(language, 'slideToEnterOtp')}
                className="absolute inset-0 z-20 h-full w-full cursor-pointer appearance-none bg-transparent opacity-[0.01]"
              />
            </div>
          </JobListingCard>
        </div>
      </div>
    );
  }

  // STAGE 2: Enter Work PIN — Map above + White Bottom Sheet with Boxed PIN (Row 4 Screen 6)
  if (shift.status !== 'punched_in' && shift.otpEntryStarted) {
    return (
      <div className="relative flex flex-1 min-h-0 w-full flex-col overflow-hidden bg-[#edf0f5] font-sans select-none">
        {/* Map visible behind top half */}
        <div className="absolute inset-0">
          <UberMapView
            language={language}
            isOnline={true}
            activeJob={job}
            incomingJob={null}
            workerLocation={worker.currentLocation}
            hasArrived
            hideLocationCard
          />
        </div>

        {/* Floating TopHeader */}
        <div className="relative z-20">
          <TopHeader
            worker={worker}
            isOnline={true}
            language={language}
            onLanguageChange={onLanguageChange}
            audioActive={false}
            onToggleAudio={() => window.dispatchEvent(new Event('kaamsetu:open-ai-assistant'))}
            onOpenSosModal={onOpenSos}
            todayEarnings={0}
            onOpenProfile={onOpenProfile}
            showLocationStrip
            locationText={localizePlaceText(job.siteName, language)}
          />
        </div>

        {/* Bottom White PIN Verification Sheet */}
        <section
          aria-label="Verify work PIN"
          className="absolute inset-x-3 bottom-[calc(82px+env(safe-area-inset-bottom))] z-20 rounded-[24px] bg-white px-5 pt-5 pb-5 shadow-[0_10px_32px_rgba(15,23,42,0.14)]"
        >
          <h2 className="text-[16px] font-bold leading-snug text-slate-900">
            Enter &ldquo;{localizeJobTitle(job, language)}&rdquo; PIN
          </h2>
          <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-slate-400">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0" />
              Ask supervisor for 4-digit check-in PIN
            </span>
            <button
              type="button"
              onClick={() => {
                setEnteredOtp(siteOtp);
                setOtpError('');
              }}
              className="shrink-0 rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-bold text-[#2F5AF0] tabular-nums"
              title="Tap to fill demo PIN"
            >
              PIN: {siteOtp}
            </button>
          </div>

          <div className="mt-4">
            <OtpCodeInput
              length={4}
              value={enteredOtp}
              onChange={(val) => {
                setEnteredOtp(val);
                setOtpError('');
              }}
              ariaLabel={uiText(language, 'siteOtp')}
            />
          </div>

          {otpError && (
            <p role="alert" className="mt-2.5 text-center text-xs font-semibold text-rose-600">
              {otpError}
            </p>
          )}

          <button
            type="button"
            onClick={handleVerifySiteOtp}
            disabled={enteredOtp.length !== 4}
            className="mt-4 flex h-[48px] w-full items-center justify-center rounded-[13px] bg-[#2F5AF0] text-[14.5px] font-semibold text-white shadow-[0_6px_16px_rgba(47,90,240,0.24)] transition-all active:scale-[0.985] disabled:bg-slate-300 disabled:shadow-none"
          >
            {language === 'en' ? 'Verify & Start Work' : uiText(language, 'verifyOtpPunchIn')}
          </button>
        </section>
      </div>
    );
  }

  // STAGE 3: Work in Progress — Clean White Full Screen (Row 4 Screen 7)
  return (
    <div className="relative flex flex-1 min-h-0 w-full flex-col bg-[#F4F5F7] font-sans select-none">
      {/* Clean Top Header Bar with Back Arrow + Work Name */}
      <header className="flex shrink-0 items-center gap-3 bg-white px-4 pt-4 pb-3.5 shadow-[0_1px_0_rgba(15,23,42,0.05)]">
        <button
          type="button"
          onClick={onBackToDuty}
          aria-label={uiText(language, 'back')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-slate-800 transition-colors hover:bg-slate-200 active:scale-95"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[16px] font-bold text-slate-900">
            {localizeJobTitle(job, language)}
          </h1>
          <p className="truncate text-[11px] font-medium text-slate-400">
            {localizePlaceText(job.siteName, language)} · ₹{job.agreedAmount}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCallModal(true)}
          aria-label="Call contractor"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#2F5AF0] active:scale-95"
        >
          <Phone className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onOpenSos}
          aria-label={uiText(language, 'emergencySos')}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 active:scale-95"
        >
          <AlertTriangle className="h-4 w-4" />
        </button>
      </header>

      {/* Scrollable Work In Progress Content */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[154px] space-y-4">
        {/* Work in Progress Status Strip */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[13px] font-bold text-emerald-600">
              {uiText(language, 'workInProgress')}
            </span>
          </div>
          <span className="text-[11.5px] font-semibold text-slate-400 tabular-nums">
            {shift.punchInTime ? `Started ${shift.punchInTime}` : `${job.startTime} - ${job.endTime}`}
          </span>
        </div>

        {/* Additional Work Card (with compact blue '+' button) */}
        <AdditionalWorkRequestPanel
          job={job}
          pricingJobs={pricingJobs}
          language={language}
          requests={additionalWorkRequests}
          onSubmit={onSubmitAdditionalWork}
          onConfirm={onConfirmAdditionalWork}
        />

        {/* Queued Next Work OR Queue Candidates List (Row 4 Screen 7) */}
        {queuedJob ? (
          <div className="flex items-center justify-between rounded-[18px] border border-emerald-100 bg-emerald-50 p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <Check className="h-4.5 w-4.5 stroke-[2.8]" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10.5px] font-bold uppercase tracking-wide text-emerald-700">
                  {uiText(language, 'nextJobLocked')}
                </span>
                <span className="block truncate text-[13.5px] font-bold text-slate-900">
                  {localizeJobTitle(queuedJob, language)}
                </span>
                <span className="block text-[11px] font-medium text-emerald-800 tabular-nums">
                  {queuedJob.distanceKm} {uiText(language, 'kmAway')} · ₹{queuedJob.agreedAmount}
                </span>
              </div>
            </div>
            {onCancelQueuedJob && (
              <button
                type="button"
                onClick={onCancelQueuedJob}
                aria-label={uiText(language, 'removeQueue')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          onQueueJob &&
          queueCandidates.length > 0 && (
            <section aria-label={uiText(language, 'queueYourNext')} className="space-y-2.5">
              {queueCandidates.map((candidate) => (
                <div
                  key={candidate.id}
                  className="flex items-center gap-3 rounded-[16px] border border-slate-100 bg-white p-3 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-slate-600">
                    <Briefcase className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold text-[#2F5AF0]">
                      {uiText(language, 'queueYourNext')}
                    </span>
                    <span className="block truncate text-[13px] font-bold text-slate-900">
                      {localizeJobTitle(candidate, language)}
                    </span>
                    <span className="block text-[10.5px] font-medium text-slate-400 tabular-nums">
                      {candidate.distanceKm} {uiText(language, 'kmAway')} · ₹{candidate.agreedAmount}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQueueJob(candidate)}
                    className="shrink-0 rounded-[10px] bg-[#2F5AF0] px-3 py-2 text-[11.5px] font-semibold text-white shadow-[0_3px_10px_rgba(47,90,240,0.22)] transition-transform active:scale-95"
                  >
                    {uiText(language, 'queueNext')}
                  </button>
                </div>
              ))}
            </section>
          )
        )}
      </div>

      {/* Pinned Work Complete CTA above BottomNav (Row 4 Screen 7) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[calc(82px+env(safe-area-inset-bottom))] z-20 px-4">
        <button
          type="button"
          onClick={handlePunchOutClick}
          className="pointer-events-auto flex h-[48px] w-full items-center justify-center rounded-[13px] bg-[#2F5AF0] text-[15px] font-semibold text-white shadow-[0_8px_22px_rgba(47,90,240,0.28)] transition-all hover:bg-[#244bd1] active:scale-[0.985]"
        >
          {language === 'en' ? 'Work Complete' : uiText(language, 'completeWork')}
        </button>
      </div>

      {/* Payment Collection Modal */}
      {showPaymentModal && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-3 sm:items-center"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-title"
            className="max-h-[86dvh] w-full max-w-[380px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="payment-title" className="text-[17px] font-bold text-slate-900">
                  Collect job payment
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">{localizeJobTitle(job, language)}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Close payment options"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#EEF2FF] px-4 py-3">
              <span className="text-xs font-bold text-[#2F5AF0]">Final payable amount</span>
              <strong className="text-lg font-extrabold text-[#2F5AF0] tabular-nums">
                ₹{finalPayable.toLocaleString('en-IN')}
              </strong>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  ['cash', 'Cash', Banknote],
                  ['upi', 'UPI', Smartphone],
                  ['wallet', 'Wallet', QrCode],
                ] as const
              ).map(([method, title, Icon]) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => void startPayment(method)}
                  className={`flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 text-center text-[11.5px] font-bold transition-colors ${
                    paymentMethod === method
                      ? 'border-[#2F5AF0] bg-[#EEF2FF] text-[#2F5AF0]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {title}
                </button>
              ))}
            </div>

            {paymentMethod === 'cash' && (
              <div className="mt-4 space-y-2.5 rounded-2xl bg-emerald-50 p-4">
                <p className="text-xs font-semibold text-emerald-900">
                  The customer pays you directly in cash.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onPunchOut('cash', true);
                    setShowPaymentModal(false);
                  }}
                  className="h-11 w-full rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white"
                >
                  Confirm cash received
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPunchOut('cash', false);
                    setShowPaymentModal(false);
                  }}
                  className="h-10 w-full rounded-xl bg-white px-4 text-xs font-semibold text-slate-600"
                >
                  Complete job — keep payment pending
                </button>
              </div>
            )}

            {(paymentMethod === 'upi' || paymentMethod === 'wallet') && (
              <div className="mt-4 space-y-3 rounded-2xl bg-[#F4F5F7] p-4">
                {paymentBusy && (
                  <p role="status" className="text-xs font-semibold text-slate-600">
                    Connecting to payment service…
                  </p>
                )}
                {paymentError && (
                  <p role="alert" className="rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-800">
                    {paymentError}
                  </p>
                )}
                {demoPayment && paymentMethod === 'wallet' && (
                  <div className="space-y-2.5 rounded-2xl bg-white p-4 text-center">
                    <p className="text-xs font-bold text-slate-900">Scan to pay with KaamDaar Wallet</p>
                    <div className="mx-auto w-fit rounded-xl border border-slate-100 p-2">
                      <DemoPaymentQr />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPunchOut('wallet', true, `WALLET-${Date.now()}`);
                        setShowPaymentModal(false);
                      }}
                      className="h-11 w-full rounded-xl bg-[#2F5AF0] text-xs font-bold text-white"
                    >
                      Mark wallet payment received
                    </button>
                  </div>
                )}
                {demoPayment && paymentMethod === 'upi' && (
                  <div className="space-y-2.5 rounded-2xl bg-white p-3.5">
                    <p className="text-center text-xs font-bold text-slate-900">Choose a UPI app</p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'gpay', name: 'Google Pay' },
                        { id: 'phonepe', name: 'PhonePe' },
                        { id: 'paytm', name: 'Paytm' },
                        { id: 'other', name: 'Other UPI' },
                      ].map((app) => (
                        <button
                          type="button"
                          key={app.id}
                          onClick={() => setSelectedUpiApp(app.id)}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${
                            selectedUpiApp === app.id
                              ? 'border-[#2F5AF0] bg-[#EEF2FF] text-[#2F5AF0]'
                              : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          {app.name}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPunchOut('upi', true, `UPI-${Date.now()}`);
                        setShowPaymentModal(false);
                      }}
                      className="h-11 w-full rounded-xl bg-[#2F5AF0] text-xs font-bold text-white"
                    >
                      Confirm UPI payment received
                    </button>
                  </div>
                )}
                {paymentIntent && (
                  <button
                    type="button"
                    disabled={paymentBusy}
                    onClick={() => void verifyPayment()}
                    className="h-11 w-full rounded-xl bg-[#2F5AF0] px-4 text-xs font-bold text-white disabled:bg-slate-400"
                  >
                    {paymentBusy ? 'Verifying…' : 'Verify payment'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onPunchOut(paymentMethod, false, paymentIntent?.id);
                    setShowPaymentModal(false);
                  }}
                  className="h-10 w-full rounded-xl bg-white px-4 text-xs font-semibold text-slate-600"
                >
                  Complete job — keep payment pending
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Contractor Phone Modal */}
      {showCallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[320px] space-y-4 rounded-[24px] bg-white p-5 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2FF] text-[#2F5AF0]">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900">{job.contractorName}</h4>
              <p className="text-xs text-slate-400">{job.contractorCompany}</p>
              <p className="mt-2 font-mono text-base font-bold text-[#2F5AF0]">{job.contractorPhone}</p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowCallModal(false)}
                className="flex-1 rounded-xl bg-[#F4F5F7] py-2.5 text-xs font-bold text-slate-700"
              >
                {uiText(language, 'close')}
              </button>
              <a
                href={`tel:${job.contractorPhone}`}
                onClick={() => setShowCallModal(false)}
                className="flex flex-1 items-center justify-center rounded-xl bg-[#2F5AF0] py-2.5 text-xs font-bold text-white"
              >
                {uiText(language, 'call')}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
