import type { AdditionalWorkRequest, Job, TradeCategory, WorkerProfile } from '../types';

export function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

export function isValidIndianPhone(raw: string): boolean {
  return raw.replace(/\D/g, '').length === 10;
}

export function formatAadhaarNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 12);
  const parts = digits.match(/.{1,4}/g);
  return parts ? parts.join(' ') : digits;
}

export function isValidAadhaarNumber(raw: string): boolean {
  return raw.replace(/\D/g, '').length === 12;
}

export function sanitizeOtpInput(raw: string, length: number = 4): string {
  return raw.replace(/\D/g, '').slice(0, length);
}

export function computeOverallExperience(
  selectedTrades: TradeCategory[],
  experienceByTrade: Partial<Record<TradeCategory, string>>,
): number {
  const values = selectedTrades
    .map((trade) => Number.parseInt(experienceByTrade[trade] || '0', 10))
    .filter((value) => Number.isFinite(value) && value >= 0);
  if (values.length === 0) return 0;
  return Math.max(...values);
}

export function calculateShiftPayout(
  agreedAmount: number,
  additionalWorkRequests: AdditionalWorkRequest[] = [],
): {
  basePay: number;
  additionalLabour: number;
  materialsReimbursement: number;
  labourPayout: number;
  totalPayable: number;
} {
  const confirmed = additionalWorkRequests.filter(
    (request) => request.status === 'approved' && Boolean(request.confirmedAt),
  );
  const additionalLabour = confirmed.reduce((sum, req) => sum + req.proposedLabour, 0);
  const materialsReimbursement = confirmed.reduce((sum, req) => sum + req.materialEstimate, 0);
  const labourPayout = agreedAmount + additionalLabour;
  return {
    basePay: agreedAmount,
    additionalLabour,
    materialsReimbursement,
    labourPayout,
    totalPayable: labourPayout + materialsReimbursement,
  };
}

export function getMatchingJobsForWorker(
  jobs: Job[],
  worker: Pick<WorkerProfile, 'primaryTrade' | 'secondaryTrades'>,
  excludeIds: Array<string | undefined | null> = [],
): Job[] {
  const excluded = new Set(excludeIds.filter((id): id is string => Boolean(id)));
  const allowedTrades = new Set<TradeCategory>([worker.primaryTrade, ...worker.secondaryTrades]);
  return jobs
    .filter(
      (job) =>
        allowedTrades.has(job.trade) &&
        !excluded.has(job.id) &&
        (!job.demoSourceId || !excluded.has(job.demoSourceId)),
    )
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
