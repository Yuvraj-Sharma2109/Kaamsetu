import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { GeoPoint, Job, Language, WorkerProfile } from '../../types';
import { getTranslation } from '../../utils/i18n';
import { uiText } from '../../utils/uiText';
import { DEFAULT_WORKER_COORDS, UberMapView } from '../UberMapView';
import { JobListingCard } from '../JobListingCard';
import { getMatchingJobsForWorker } from '../../utils/workerFlow';
import { distanceBetweenKm } from '../../utils/places';
import { CircleCheck, ListPlus, Check } from 'lucide-react';

interface DutyScreenProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  worker: WorkerProfile;
  language: Language;
  jobs: Job[];
  activeJob: Job | null;
  queuedJob?: Job | null;
  onAcceptJob: (job: Job) => void;
  onExpandedChange?: (expanded: boolean) => void;
  onExpansionProgress?: (progress: number, settle?: boolean) => void;
  onSelectJob: (job: Job) => void;
  onSimulateIncomingJob: () => void;
  onOpenEarnings: () => void;
  todayEarnings: number;
  onOpenAadhaarModal?: () => void;
}

type OnlineStage = 'offline' | 'searching' | 'preview' | 'expanded';

const offsetPoint = (origin: GeoPoint, distanceKm: number, bearingDeg: number): GeoPoint => {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const deg = (r: number) => (r * 180) / Math.PI;
  const angular = distanceKm / 6371;
  const brng = rad(bearingDeg);
  const lat1 = rad(origin.lat);
  const lon1 = rad(origin.lon);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(brng),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: deg(lat2), lon: ((deg(lon2) + 540) % 360) - 180 };
};

export const DutyScreen: React.FC<DutyScreenProps> = ({
  isOnline,
  onToggleOnline,
  worker,
  language,
  jobs,
  activeJob,
  queuedJob,
  onAcceptJob,
  onExpandedChange,
  onExpansionProgress,
  onSelectJob,
  onOpenAadhaarModal,
}) => {
  const t = getTranslation(language);
  const screenRef = useRef<HTMLDivElement>(null);
  const [onlineStage, setOnlineStage] = useState<OnlineStage>(isOnline ? 'preview' : 'offline');
  const [screenHeight, setScreenHeight] = useState(() =>
    typeof window === 'undefined' ? 840 : window.innerHeight,
  );
  const [workerPosition, setWorkerPosition] = useState<GeoPoint>(DEFAULT_WORKER_COORDS);
  const dragStart = useRef<{ y: number; height: number; moved: boolean } | null>(null);
  const flowTimers = useRef<number[]>([]);

  const searchHeight = Math.min(206, Math.max(168, screenHeight * 0.25));
  const previewHeight = Math.min(338, Math.max(255, screenHeight * 0.43));
  const expandedHeight = Math.max(previewHeight + 120, screenHeight - 148);
  const panelHeight = useMotionValue(isOnline ? previewHeight : searchHeight);

  // Sync stage if parent toggles online state externally
  useEffect(() => {
    if (!isOnline && onlineStage !== 'offline') {
      setOnlineStage('offline');
      onExpandedChange?.(false);
      onExpansionProgress?.(0, true);
    } else if (isOnline && onlineStage === 'offline') {
      setOnlineStage('preview');
    }
  }, [isOnline]);

  useEffect(() => {
    const element = screenRef.current;
    if (!element) return;
    const resizeObserver = new ResizeObserver(([entry]) => {
      setScreenHeight(entry.contentRect.height);
    });
    resizeObserver.observe(element);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(
    () => () => {
      flowTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    [],
  );

  useEffect(() => {
    if (onlineStage === 'offline') return;
    const targetHeight =
      onlineStage === 'searching'
        ? searchHeight
        : onlineStage === 'expanded'
          ? expandedHeight
          : previewHeight;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = animate(panelHeight, targetHeight, {
      duration: reduceMotion ? 0.01 : 0.28,
      ease: [0.32, 0.72, 0, 1],
    });
    return () => anim.stop();
  }, [onlineStage, panelHeight, searchHeight, previewHeight, expandedHeight]);

  // Build nearby jobs around the worker's location (always populated immediately)
  const matchingJobs = useMemo(() => {
    const excludeIds = [
      activeJob?.id,
      queuedJob?.id,
      activeJob?.demoSourceId,
      queuedJob?.demoSourceId,
    ].filter((id): id is string => Boolean(id));

    const matched = getMatchingJobsForWorker(jobs, worker, excludeIds);
    const pool = matched.length > 0 ? matched : jobs.filter((j) => !excludeIds.includes(j.id));
    const bearings = [38, 128, 220, 308, 78, 175];

    return pool.map((job, idx) => ({
      ...job,
      locationCoordinates:
        job.locationCoordinates ||
        offsetPoint(workerPosition, Math.max(0.6, Math.min(job.distanceKm || 1.4, 3.8)), bearings[idx % bearings.length]),
    }));
  }, [jobs, worker, activeJob?.id, activeJob?.demoSourceId, queuedJob?.id, queuedJob?.demoSourceId, workerPosition]);

  const handleWorkerPositionChange = useCallback((position: GeoPoint) => {
    setWorkerPosition((prev) =>
      distanceBetweenKm(prev, position) < 0.03 ? prev : position,
    );
  }, []);

  const beginOnlineSearch = useCallback(() => {
    flowTimers.current.forEach((timer) => window.clearTimeout(timer));
    flowTimers.current = [];
    onExpandedChange?.(false);
    onExpansionProgress?.(0, true);
    if (!isOnline) {
      onToggleOnline();
    }
    setOnlineStage('searching');
    flowTimers.current.push(
      window.setTimeout(() => {
        setOnlineStage('preview');
      }, 1150),
    );
  }, [isOnline, onToggleOnline, onExpandedChange, onExpansionProgress]);

  const handleGoClick = () => {
    if (!isOnline && !worker.isKycVerified) {
      onOpenAadhaarModal?.();
      return;
    }

    if (isOnline) {
      flowTimers.current.forEach((timer) => window.clearTimeout(timer));
      flowTimers.current = [];
      onExpandedChange?.(false);
      onExpansionProgress?.(0, true);
      onToggleOnline();
      setOnlineStage('offline');
      return;
    }

    // Try live GPS briefly; never block going online if unavailable or denied
    if (navigator.geolocation && window.isSecureContext) {
      let settled = false;
      const fallbackTimer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          beginOnlineSearch();
        }
      }, 900);

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(fallbackTimer);
          setWorkerPosition({ lat: coords.latitude, lon: coords.longitude });
          beginOnlineSearch();
        },
        () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(fallbackTimer);
          beginOnlineSearch();
        },
        { enableHighAccuracy: false, timeout: 1500, maximumAge: 60000 },
      );
      return;
    }

    beginOnlineSearch();
  };

  const wasDraggingRef = useRef(false);

  const toggleExpandSheet = () => {
    const nextExpanded = onlineStage !== 'expanded';
    setOnlineStage(nextExpanded ? 'expanded' : 'preview');
    onExpandedChange?.(nextExpanded);
    onExpansionProgress?.(nextExpanded ? 1 : 0, true);
  };

  const startPanelDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    wasDraggingRef.current = false;
    dragStart.current = { y: event.clientY, height: panelHeight.get(), moved: false };
  };

  const movePanelDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragStart.current) return;
    if (Math.abs(event.clientY - dragStart.current.y) > 8) {
      dragStart.current.moved = true;
      wasDraggingRef.current = true;
    }
    const nextHeight = Math.max(
      previewHeight,
      Math.min(expandedHeight, dragStart.current.height + dragStart.current.y - event.clientY),
    );
    panelHeight.set(nextHeight);
    onExpansionProgress?.(
      (nextHeight - previewHeight) / Math.max(1, expandedHeight - previewHeight),
    );
  };

  const finishPanelDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragStart.current) return;
    const { y, moved } = dragStart.current;
    dragStart.current = null;

    if (!moved) {
      return;
    }

    const delta = event.clientY - y;
    const shouldExpand = delta < -40 || (Math.abs(delta) <= 40 && onlineStage === 'expanded');
    setOnlineStage(shouldExpand ? 'expanded' : 'preview');
    onExpandedChange?.(shouldExpand);
    onExpansionProgress?.(shouldExpand ? 1 : 0, true);
  };

  const handleMapJobPinSelect = useCallback(
    (job: Job) => {
      if (onlineStage === 'preview') {
        setOnlineStage('expanded');
        onExpandedChange?.(true);
        onExpansionProgress?.(1, true);
      } else {
        onSelectJob(job);
      }
    },
    [onlineStage, onExpandedChange, onExpansionProgress, onSelectJob],
  );

  return (
    <div
      ref={screenRef}
      className="relative isolate flex-1 min-h-0 w-full overflow-hidden bg-[#edf0f5] select-none font-sans"
    >
      {/* Full-bleed Map Layer */}
      <div className="absolute inset-0">
        <UberMapView
          language={language}
          isOnline={isOnline}
          activeJob={null}
          incomingJob={null}
          nearbyJobs={onlineStage === 'preview' || onlineStage === 'expanded' ? matchingJobs : []}
          onSelectSite={handleMapJobPinSelect}
          workerLocation={worker.currentLocation}
          workerPositionOverride={workerPosition}
          onWorkerPositionChange={handleWorkerPositionChange}
          hideLocationCard
        />
      </div>

      {/* Bottom Sheet for Searching Work / Nearby Jobs List (Row 4 Screens 2, 3, 4) */}
      {onlineStage !== 'offline' && (
        <motion.section
          aria-live={onlineStage === 'searching' ? 'polite' : undefined}
          initial={{ opacity: 0, y: 180 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
          style={{ height: panelHeight }}
          className={`absolute inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-20 flex flex-col overflow-hidden rounded-[24px] shadow-[0_8px_28px_rgba(15,23,42,0.12)] ${
            onlineStage === 'searching' ? 'bg-white' : 'bg-[#F4F5F7]'
          }`}
        >
          {/* Grab / Tap Handle (Preview & Expanded states) */}
          {(onlineStage === 'preview' || onlineStage === 'expanded') && (
            <button
              type="button"
              aria-label={onlineStage === 'expanded' ? 'Collapse work list' : 'Expand work list'}
              onClick={() => {
                if (wasDraggingRef.current) {
                  wasDraggingRef.current = false;
                  return;
                }
                toggleExpandSheet();
              }}
              onPointerDown={startPanelDrag}
              onPointerMove={movePanelDrag}
              onPointerUp={finishPanelDrag}
              onPointerCancel={finishPanelDrag}
              className="flex h-7 w-full shrink-0 cursor-grab items-center justify-center touch-none active:cursor-grabbing"
            >
              <span className="block h-[3.5px] w-9 rounded-full bg-slate-300" />
            </button>
          )}

          {/* Searching Work... Sheet (Row 4 Screen 2) */}
          {onlineStage === 'searching' && (
            <div className="flex flex-1 flex-col justify-between px-5 pt-5 pb-4">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[19px] font-bold tracking-[-0.01em] text-slate-900">
                  {uiText(language, 'searchingWork')}
                </h2>
                <span className="inline-flex items-center gap-1 pt-1" aria-label="Searching">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="block h-1.5 w-1.5 rounded-full bg-slate-400"
                      animate={{ opacity: [0.25, 1, 0.25], scale: [0.8, 1.15, 0.8] }}
                      transition={{
                        duration: 0.8,
                        delay: dot * 0.16,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }}
                    />
                  ))}
                </span>
              </div>
              <div className="h-[58px]" />
            </div>
          )}

          {/* Available Work Cards List (Row 4 Screens 3 & 4) */}
          {(onlineStage === 'preview' || onlineStage === 'expanded') && (
            <div
              aria-label={uiText(language, 'availableWork')}
              className="flex-1 overflow-y-auto overscroll-contain px-3 pb-[74px]"
            >
              <div className="flex flex-col gap-3">
                {matchingJobs.map((job) => {
                  const isCurrentActive = activeJob?.id === job.id;
                  const isCurrentlyQueued = queuedJob?.id === job.id;
                  const queueIsFull = Boolean(activeJob && queuedJob);
                  return (
                    <JobListingCard key={job.id} job={job} language={language}>
                      <button
                        type="button"
                        disabled={
                          isCurrentActive ||
                          isCurrentlyQueued ||
                          (queueIsFull && !isCurrentActive && !isCurrentlyQueued)
                        }
                        onClick={() => onAcceptJob(job)}
                        className={`flex h-[46px] w-full items-center justify-center gap-2 rounded-[13px] text-[14px] font-semibold transition-all active:scale-[0.985] disabled:cursor-not-allowed ${
                          isCurrentActive
                            ? 'bg-[#EEF2FF] text-[#2F5AF0]'
                            : isCurrentlyQueued
                              ? 'bg-emerald-50 text-emerald-700'
                              : queueIsFull
                                ? 'bg-slate-200 text-slate-500'
                                : activeJob
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-[#2F5AF0] text-white shadow-[0_6px_16px_rgba(47,90,240,0.22)] hover:bg-[#244bd1]'
                        }`}
                      >
                        {isCurrentActive ? (
                          <CircleCheck className="h-4 w-4" />
                        ) : isCurrentlyQueued ? (
                          <Check className="h-4 w-4 stroke-[3]" />
                        ) : activeJob ? (
                          <ListPlus className="h-4 w-4" />
                        ) : (
                          <CircleCheck className="h-4 w-4 fill-white text-[#2F5AF0]" />
                        )}
                        {isCurrentActive
                          ? uiText(language, 'activeJob')
                          : isCurrentlyQueued
                            ? uiText(language, 'queuedAsNext')
                            : queueIsFull
                              ? uiText(language, 'queueFullFinish')
                              : activeJob
                                ? uiText(language, 'queueNext')
                                : uiText(language, 'acceptJob')}
                      </button>
                    </JobListingCard>
                  );
                })}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {/* Offline GO Online Button (Row 4 Screen 1) */}
      {onlineStage === 'offline' && (
        <motion.button
          type="button"
          onClick={handleGoClick}
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="absolute bottom-[calc(86px+env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 items-center justify-center rounded-[22px] bg-[#2F5AF0]/25 p-[5px] shadow-[0_8px_24px_rgba(47,90,240,0.22)] transition-transform active:scale-95"
          aria-label={t.swipeToOnline}
        >
          <span className="flex h-[50px] w-[96px] flex-col items-center justify-center rounded-[18px] bg-[#2F5AF0] text-white">
            <span className="text-[20px] font-bold leading-none tracking-tight">GO</span>
            <span className="mt-0.5 text-[10.5px] font-medium leading-none text-white/80">
              {uiText(language, 'online')}
            </span>
          </span>
        </motion.button>
      )}

      {/* Online GO Offline Button (Row 4 Screens 2, 3, 4) */}
      {onlineStage !== 'offline' && (
        <motion.button
          type="button"
          onClick={handleGoClick}
          initial={{ scale: 0.94, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="absolute bottom-[calc(90px+env(safe-area-inset-bottom))] left-1/2 z-30 flex h-[48px] w-[94px] -translate-x-1/2 flex-col items-center justify-center rounded-[18px] bg-white text-slate-900 shadow-[0_6px_20px_rgba(15,23,42,0.14)] ring-1 ring-slate-200/80 transition-transform active:scale-95"
          aria-label={t.swipeToOffline}
        >
          <span className="text-[19px] font-bold leading-none tracking-tight">GO</span>
          <span className="mt-0.5 text-[10.5px] font-medium leading-none text-slate-400">
            {uiText(language, 'offline')}
          </span>
        </motion.button>
      )}
    </div>
  );
};
