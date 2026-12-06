import React, { useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock3,
  FilePlus2,
  LoaderCircle,
  Package,
  Plus,
  Search,
  Send,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AdditionalWorkEstimate,
  AdditionalWorkEvidence,
  AdditionalWorkRequest,
  Job,
  Language,
  TradeCategory,
} from '../types';
import { TRADES } from '../data/mockData';
import { getFirebaseIdToken } from '../utils/firebaseAuth';

type RequestDraft = Omit<AdditionalWorkRequest, 'id' | 'status' | 'createdAt' | 'confirmedAt'>;
interface Props {
  job: Job;
  pricingJobs: Job[];
  language: Language;
  requests: AdditionalWorkRequest[];
  onSubmit: (draft: RequestDraft) => void;
  onConfirm: (requestId: string) => void;
}

const currency = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
const toDataUrl = (file: File) =>
  new Promise<AdditionalWorkEvidence>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve({ name: file.name, mimeType: file.type, dataUrl: reader.result })
        : reject(new Error('Could not read that file.'));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });

const STATUS: Record<Language, Record<AdditionalWorkRequest['status'], string>> = {
  en: { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' },
  hi: { pending: 'लंबित', approved: 'स्वीकृत', rejected: 'अस्वीकृत' },
  bn: { pending: 'অপেক্ষমাণ', approved: 'অনুমোদিত', rejected: 'প্রত্যাখ্যাত' },
  mr: { pending: 'प्रलंबित', approved: 'मंजूर', rejected: 'नाकारले' },
  te: { pending: 'పెండింగ్', approved: 'ఆమోదించబడింది', rejected: 'తిరస్కరించబడింది' },
};

const asEstimate = (value: unknown): AdditionalWorkEstimate | null => {
  if (!value || typeof value !== 'object') return null;
  const e = value as AdditionalWorkEstimate;
  if (
    e.status === 'estimated' &&
    (!Array.isArray(e.sources) ||
      e.sources.length < 2 ||
      !Number.isFinite(e.suggestedLabourMin) ||
      !Number.isFinite(e.suggestedLabourMax))
  ) {
    return null;
  }
  return e;
};

export const AdditionalWorkRequestPanel: React.FC<Props> = ({
  job,
  language,
  requests,
  onSubmit,
  onConfirm,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [workType, setWorkType] = useState<TradeCategory>(job.trade);
  const [location, setLocation] = useState(job.locationAddress);
  const [proposedLabour, setProposedLabour] = useState('');
  const [materialEstimate, setMaterialEstimate] = useState('');
  const [evidence, setEvidence] = useState<AdditionalWorkEvidence[]>([]);
  const [estimate, setEstimate] = useState<AdditionalWorkEstimate | null>(null);
  const [inspectionAcknowledged, setInspectionAcknowledged] = useState(false);
  const [researching, setResearching] = useState(false);
  const [error, setError] = useState('');

  const requestAwaitingAction = requests.find(
    (request) => request.status === 'pending' || (request.status === 'approved' && !request.confirmedAt),
  );
  const canStartNew = !requestAwaitingAction;
  const laborValue = Number(proposedLabour);
  const hasEstimate = estimate?.status === 'estimated';
  const validLabour =
    Number.isFinite(laborValue) &&
    laborValue > 0 &&
    (hasEstimate
      ? laborValue >= estimate.suggestedLabourMin! && laborValue <= estimate.suggestedLabourMax!
      : inspectionAcknowledged);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const picked = Array.from(files);
    if (picked.some((file) => !file.type.startsWith('image/') && !file.type.startsWith('video/'))) {
      return setError('Choose a photo or video.');
    }
    if (
      picked.reduce(
        (size, file) => size + file.size,
        evidence.reduce((size, item) => size + Math.ceil(item.dataUrl.length * 0.75), 0),
      ) >
      2 * 1024 * 1024
    ) {
      return setError('Keep the combined evidence under 2 MB.');
    }
    try {
      const loaded = await Promise.all(picked.map(toDataUrl));
      setEvidence((current) => [...current, ...loaded]);
      setEstimate(null);
      setProposedLabour('');
      setError('');
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : 'Could not load the selected file.');
    }
  };

  const researchEstimate = async () => {
    if (!description.trim() || !location.trim() || evidence.length === 0) return;
    setResearching(true);
    setError('');
    setEstimate(null);
    setInspectionAcknowledged(false);
    setProposedLabour('');
    try {
      const token = await getFirebaseIdToken();
      const response = await fetch('/api/additional-work-estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          description: description.trim(),
          trade: workType,
          location: location.trim(),
          language,
          evidence,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Live pricing research is unavailable.');
      const valid = asEstimate(result.estimate);
      if (!valid) {
        throw new Error(
          'The research response did not contain verifiable source-backed ranges. Further inspection is required.',
        );
      }
      setEstimate(valid);
      if (valid.status === 'estimated' && valid.suggestedLabourMin != null) {
        setProposedLabour(String(valid.suggestedLabourMin));
      }
      if (
        valid.status === 'estimated' &&
        valid.materialCostMin != null &&
        valid.materialCostMax != null
      ) {
        setMaterialEstimate(String(Math.round((valid.materialCostMin + valid.materialCostMax) / 2)));
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Could not research this work right now.',
      );
    } finally {
      setResearching(false);
    }
  };

  const submitRequest = () => {
    if (!description.trim() || evidence.length === 0 || !validLabour) return;
    const suggestedMin = hasEstimate ? estimate!.suggestedLabourMin! : laborValue;
    const suggestedMax = hasEstimate ? estimate!.suggestedLabourMax! : laborValue;
    onSubmit({
      description: description.trim(),
      evidence,
      suggestedLabourMin: suggestedMin,
      suggestedLabourMax: suggestedMax,
      proposedLabour: laborValue,
      materialEstimate: Math.max(0, Number(materialEstimate) || 0),
      estimate: estimate || undefined,
    });
    setDescription('');
    setMaterialEstimate('');
    setEvidence([]);
    setEstimate(null);
    setProposedLabour('');
    setError('');
    setFormOpen(false);
  };

  return (
    <section
      className="rounded-[18px] border border-slate-100 bg-white p-3.5 shadow-[0_3px_14px_rgba(15,23,42,0.05)]"
      aria-label="Additional work requests"
    >
      {/* Compact Row 4 Screen 7 card header */}
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#2F5AF0]">
          <Wrench className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13.5px] font-bold text-slate-900">Additional work</h3>
          <p className="text-[11px] leading-snug text-slate-400">
            Request customer approval before doing extra work.
          </p>
        </div>
        {canStartNew && (
          <button
            type="button"
            onClick={() => setFormOpen((open) => !open)}
            aria-expanded={formOpen}
            aria-label={formOpen ? 'Close additional work form' : 'Add additional work'}
            className="flex h-9 w-12 shrink-0 items-center justify-center rounded-[11px] bg-[#2F5AF0] text-white shadow-[0_4px_12px_rgba(47,90,240,0.25)] transition-transform active:scale-95"
          >
            {formOpen ? <X className="h-4 w-4" /> : <Plus className="h-4.5 w-4.5 stroke-[2.5]" />}
          </button>
        )}
      </div>

      {requests.length > 0 && (
        <div className="mt-3 space-y-2">
          {requests.map((request) => {
            const style =
              request.status === 'approved'
                ? 'bg-emerald-50 text-emerald-700'
                : request.status === 'rejected'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-amber-50 text-amber-800';
            return (
              <article key={request.id} className="rounded-xl border border-slate-100 bg-[#F8F9FB] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${style}`}
                  >
                    {request.status === 'approved' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : request.status === 'rejected' ? (
                      <AlertCircle className="h-3 w-3" />
                    ) : (
                      <Clock3 className="h-3 w-3" />
                    )}
                    {STATUS[language][request.status]}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {request.evidence.length} attachment{request.evidence.length === 1 ? '' : 's'}
                  </span>
                </div>
                <p className="mt-2 text-xs font-semibold text-slate-900">{request.description}</p>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white p-2">
                    <span className="block text-slate-400">Labour</span>
                    <strong className="text-slate-900 tabular-nums">{currency(request.proposedLabour)}</strong>
                  </div>
                  <div className="rounded-lg bg-white p-2">
                    <span className="block text-slate-400">Materials</span>
                    <strong className="text-slate-900 tabular-nums">{currency(request.materialEstimate)}</strong>
                  </div>
                </div>
                {request.status === 'pending' && (
                  <p className="mt-2 text-[10.5px] font-medium text-amber-700">
                    Pending customer approval. Do not begin this extra work yet.
                  </p>
                )}
                {request.status === 'approved' && !request.confirmedAt && (
                  <div className="mt-2 rounded-lg bg-emerald-50 p-2.5">
                    <p className="text-[11px] font-semibold text-emerald-900">
                      Customer approved. Confirm amounts before starting.
                    </p>
                    <button
                      type="button"
                      onClick={() => onConfirm(request.id)}
                      className="mt-2 min-h-9 w-full rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"
                    >
                      Confirm &amp; start additional work
                    </button>
                  </div>
                )}
                {request.status === 'approved' && request.confirmedAt && (
                  <p className="mt-2 text-[11px] font-bold text-emerald-700">
                    Approved price confirmed. Additional work may proceed.
                  </p>
                )}
                {request.status === 'rejected' && (
                  <p className="mt-2 text-[11px] font-medium text-slate-600">
                    Request rejected. Continue original work at agreed pay.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {formOpen && canStartNew && (
        <div className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5">
          <div>
            <label htmlFor="additional-work-description" className="mb-1 block text-xs font-bold text-slate-700">
              Describe the unexpected work
            </label>
            <textarea
              id="additional-work-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value.slice(0, 500));
                setEstimate(null);
              }}
              maxLength={500}
              rows={3}
              placeholder="What extra repair or damage did you find?"
              className="w-full resize-none rounded-xl bg-[#F4F5F7] p-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-[#2F5AF0]/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="additional-work-type" className="mb-1 block text-[11px] font-bold text-slate-600">
                Work type
              </label>
              <select
                id="additional-work-type"
                value={workType}
                onChange={(event) => {
                  setWorkType(event.target.value as TradeCategory);
                  setEstimate(null);
                }}
                className="h-10 w-full rounded-xl bg-[#F4F5F7] px-2.5 text-xs font-semibold text-slate-800 outline-none"
              >
                {TRADES.map((trade) => (
                  <option key={trade.id} value={trade.id}>
                    {trade.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="additional-work-location" className="mb-1 block text-[11px] font-bold text-slate-600">
                Location
              </label>
              <input
                id="additional-work-location"
                value={location}
                onChange={(event) => {
                  setLocation(event.target.value.slice(0, 180));
                  setEstimate(null);
                }}
                maxLength={180}
                placeholder="Area"
                className="h-10 w-full rounded-xl bg-[#F4F5F7] px-2.5 text-xs font-semibold text-slate-800 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#2F5AF0]/50 bg-[#EEF2FF]/60 px-3 text-xs font-bold text-[#2F5AF0]">
              <Camera className="h-4 w-4" />
              <FilePlus2 className="h-4 w-4" /> Add photo or video
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  void handleFiles(event.currentTarget.files);
                  event.currentTarget.value = '';
                }}
              />
            </label>
            {evidence.length > 0 && (
              <div className="mt-2 space-y-1">
                {evidence.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center gap-2 rounded-lg bg-[#F4F5F7] p-2 text-[11px] text-slate-700"
                  >
                    <span className="min-w-0 flex-1 truncate">{file.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => {
                        setEvidence((items) => items.filter((_, i) => i !== index));
                        setEstimate(null);
                      }}
                      className="px-1 font-bold text-rose-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={researching || !description.trim() || !location.trim() || evidence.length === 0}
            onClick={() => void researchEstimate()}
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#EEF2FF] px-3 text-xs font-bold text-[#2F5AF0] disabled:opacity-50"
          >
            {researching ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" /> Researching local rates…
              </>
            ) : (
              <>
                <Search className="h-4 w-4" /> Analyze and research estimate
              </>
            )}
          </button>

          {estimate && (
            <div className="space-y-2.5 rounded-xl border border-blue-100 bg-[#EEF2FF]/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900">AI suggested estimate</h4>
                <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-slate-500">
                  {estimate.researchDate}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-800">{estimate.detectedWork}</p>
              {estimate.status === 'estimated' ? (
                <>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-white p-2">
                      <span className="block text-slate-400">Market rate</span>
                      <b>
                        {currency(estimate.marketLabourMin!)}–{currency(estimate.marketLabourMax!)}
                      </b>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <span className="block text-slate-400">Suggested</span>
                      <b>
                        {currency(estimate.suggestedLabourMin!)}–{currency(estimate.suggestedLabourMax!)}
                      </b>
                    </div>
                  </div>
                  <label htmlFor="additional-labour" className="block text-xs font-bold text-slate-700">
                    Proposed labour charge
                  </label>
                  <div className="flex items-center rounded-lg bg-white px-3">
                    <span className="font-bold text-slate-400">₹</span>
                    <input
                      id="additional-labour"
                      type="number"
                      inputMode="numeric"
                      min={estimate.suggestedLabourMin!}
                      max={estimate.suggestedLabourMax!}
                      value={proposedLabour}
                      onChange={(event) => setProposedLabour(event.target.value)}
                      className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm font-bold text-slate-900 outline-none"
                    />
                  </div>
                </>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                  <p className="text-xs font-bold text-amber-900">Further inspection required</p>
                  <label className="mt-2 flex items-start gap-2 text-[10.5px] font-medium text-amber-900">
                    <input
                      type="checkbox"
                      checked={inspectionAcknowledged}
                      onChange={(event) => setInspectionAcknowledged(event.target.checked)}
                      className="mt-0.5"
                    />
                    I inspected the issue and will request customer approval.
                  </label>
                  <div className="mt-2 flex items-center rounded-lg bg-white px-3">
                    <span className="font-bold text-slate-400">₹</span>
                    <input
                      id="additional-labour"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      value={proposedLabour}
                      onChange={(event) => setProposedLabour(event.target.value)}
                      placeholder="Labour charge"
                      className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm font-bold text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl bg-[#F4F5F7] p-3">
            <label htmlFor="additional-materials" className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Package className="h-3.5 w-3.5 text-slate-500" /> Materials estimate (optional)
            </label>
            <div className="mt-1.5 flex items-center rounded-lg bg-white px-3">
              <span className="font-bold text-slate-400">₹</span>
              <input
                id="additional-materials"
                type="number"
                inputMode="numeric"
                min="0"
                step="10"
                value={materialEstimate}
                onChange={(event) => setMaterialEstimate(event.target.value.replace(/\D/g, '').slice(0, 7))}
                placeholder="0"
                className="h-9 min-w-0 flex-1 bg-transparent px-2 text-sm font-bold text-slate-900 outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setError('');
              }}
              className="min-h-10 flex-1 rounded-xl bg-[#F4F5F7] text-xs font-bold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!description.trim() || evidence.length === 0 || !estimate || !validLabour}
              onClick={submitRequest}
              className="flex min-h-10 flex-[1.4] items-center justify-center gap-1.5 rounded-xl bg-[#2F5AF0] px-3 text-xs font-bold text-white disabled:bg-slate-300"
            >
              <Send className="h-3.5 w-3.5" /> Submit request
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
