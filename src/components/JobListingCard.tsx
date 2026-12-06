import React, { ReactNode } from 'react';
import { MapPin, Clock3, CircleCheck } from 'lucide-react';
import { Job, Language } from '../types';
import { localizeJobTitle, localizePlaceText, localizeTradeName, uiText } from '../utils/uiText';

interface JobListingCardProps {
  job: Job;
  language: Language;
  children: ReactNode;
  className?: string;
  topRightAccessory?: ReactNode;
  showContractorName?: boolean;
}

/** Shared job summary surface matching the KaamDaar job card anatomy. */
export const JobListingCard: React.FC<JobListingCardProps> = ({
  job,
  language,
  children,
  className = '',
  topRightAccessory,
  showContractorName = false,
}) => {
  const tradeName = localizeTradeName(job.trade, language);
  const title = localizeJobTitle(job, language);
  const rateUnit = uiText(
    language,
    job.wageType === 'hourly' ? 'hourlyRate' : job.wageType === 'daily' ? 'dailyRate' : 'totalRate',
  );

  return (
    <article
      className={`relative w-full rounded-[20px] bg-white p-4 shadow-[0_6px_22px_rgba(15,23,42,0.08)] ring-1 ring-slate-100 ${className}`}
    >
      {/* Top row: Green trade pill on left, wage pill or accessory on right */}
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex max-w-[65%] items-center gap-1.5 truncate rounded-[6px] bg-emerald-50 px-2 py-1 text-[10.5px] font-bold leading-none text-emerald-600">
          <CircleCheck className="h-3 w-3 shrink-0 fill-emerald-500 text-white" />
          <span className="truncate">{tradeName || job.categoryName}</span>
        </span>
        {topRightAccessory ?? (
          <span className="inline-flex shrink-0 items-center rounded-[10px] bg-[#EEF2FF] px-2.5 py-1.5 text-[11.5px] font-extrabold leading-none text-[#2F5AF0] tabular-nums">
            ₹{job.agreedAmount}
            {rateUnit}
          </span>
        )}
      </div>

      {/* Optional contractor label for active job arrival view */}
      {showContractorName && (
        <p className="mt-2 text-[11px] font-medium text-slate-400">
          {job.contractorName}
        </p>
      )}

      {/* Job title + optional inline right wage pill when topRightAccessory took the top slot */}
      <div className={`flex items-start justify-between gap-2 ${showContractorName ? 'mt-0.5' : 'mt-2.5'}`}>
        <h3 className="text-[15.5px] font-bold leading-[1.3] text-slate-900 line-clamp-2">
          {title}
        </h3>
        {topRightAccessory && (
          <span className="mt-0.5 inline-flex shrink-0 items-center rounded-[10px] bg-[#EEF2FF] px-2.5 py-1.5 text-[11.5px] font-extrabold leading-none text-[#2F5AF0] tabular-nums">
            ₹{job.agreedAmount}
            {rateUnit}
          </span>
        )}
      </div>

      {/* Location row */}
      <div className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-slate-400">
        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span className="truncate">{localizePlaceText(job.siteName, language)}</span>
      </div>

      {/* Distance & Shift Hours chips */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#F4F5F7] px-2 py-1 tabular-nums">
          <MapPin className="h-3 w-3 text-slate-400" />
          {job.distanceKm} {uiText(language, 'kmUnit')}
        </span>
        <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#F4F5F7] px-2 py-1 tabular-nums">
          <Clock3 className="h-3 w-3 text-slate-400" />
          {job.startTime} - {job.endTime}
        </span>
      </div>

      {/* Action slot */}
      <div className="mt-3.5">{children}</div>
    </article>
  );
};
