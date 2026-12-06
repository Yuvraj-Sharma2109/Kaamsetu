import React, { useState } from 'react';
import { Transaction, Language, WorkerProfile } from '../../types';
import { localizeDate, localizeTransactionTitle, uiText } from '../../utils/uiText';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  CheckCircle2,
  X,
} from 'lucide-react';

interface EarningsScreenProps {
  walletBalance: number;
  todayEarnings: number;
  monthlyEarnings: number;
  daysWorked: number;
  transactions: Transaction[];
  language: Language;
  worker: WorkerProfile;
  onWithdraw: (amount: number, method: string) => void;
}

export const EarningsScreen: React.FC<EarningsScreenProps> = ({
  walletBalance,
  todayEarnings,
  monthlyEarnings,
  daysWorked,
  transactions,
  language,
  worker,
  onWithdraw,
}) => {
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('2000');
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);

  const handleExecuteWithdraw = () => {
    const amt = parseFloat(withdrawAmount) || 0;
    if (amt > 0 && amt <= walletBalance) {
      onWithdraw(amt, 'bank');
      setWithdrawSuccess(true);
      window.setTimeout(() => {
        setWithdrawSuccess(false);
        setShowWithdrawModal(false);
      }, 1400);
    }
  };

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3.5 bg-[#F4F5F7] px-4 pt-3 pb-[112px] font-sans select-none">
      {/* 1. AVAILABLE BALANCE HERO CARD (Row 5) */}
      <section className="rounded-[22px] bg-white p-5 shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
        <span className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
          {uiText(language, 'availableBalance')}
        </span>

        <div className="mt-1 text-[32px] font-extrabold leading-tight tracking-tight text-slate-900 tabular-nums">
          ₹{walletBalance.toLocaleString('en-IN')}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setWithdrawAmount(String(Math.min(2000, walletBalance) || walletBalance));
              setShowWithdrawModal(true);
            }}
            className="flex h-[44px] items-center justify-center gap-1.5 rounded-[12px] bg-[#2F5AF0] px-3 text-[12.5px] font-semibold text-white shadow-[0_6px_16px_rgba(47,90,240,0.22)] transition-all hover:bg-[#244bd1] active:scale-[0.98]"
          >
            <Wallet className="h-4 w-4" />
            <span className="truncate">Withdraw Money</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCertificateModal(true)}
            className="flex h-[44px] items-center justify-center gap-1.5 rounded-[12px] bg-[#F4F5F7] px-3 text-[12.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-200/80 active:scale-[0.98]"
          >
            <FileText className="h-4 w-4 text-slate-600" />
            <span className="truncate">Income Receipt</span>
          </button>
        </div>
      </section>

      {/* 2. TWO-COLUMN SUMMARY STRIP: Today & This Month (Row 5) */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-[18px] bg-white px-4 py-3.5 shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
          <span className="block text-[11px] font-medium text-slate-400">Today</span>
          <span className="mt-0.5 block text-[19px] font-extrabold text-slate-900 tabular-nums">
            ₹{todayEarnings.toLocaleString('en-IN')}
          </span>
        </div>

        <div className="rounded-[18px] bg-white px-4 py-3.5 shadow-[0_4px_18px_rgba(15,23,42,0.05)]">
          <span className="block text-[11px] font-medium text-slate-400">
            {uiText(language, 'thisMonth')}
          </span>
          <span className="mt-0.5 block text-[19px] font-extrabold text-slate-900 tabular-nums">
            ₹{monthlyEarnings.toLocaleString('en-IN')}
          </span>
        </div>
      </section>

      {/* 3. RECENT PAYOUT LIST (Row 5) */}
      <section className="space-y-2.5">
        <h3 className="px-0.5 text-[12.5px] font-bold text-slate-800">Recent Payout</h3>

        {transactions.length === 0 ? (
          <div className="rounded-[18px] bg-white p-6 text-center text-xs font-medium text-slate-400 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            No payouts yet. Complete your first job to see earnings here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => {
              const isCredit = tx.type === 'credit';
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-[16px] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isCredit ? 'bg-[#EEF2FF] text-[#2F5AF0]' : 'bg-rose-50 text-rose-500'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowUpRight className="h-4.5 w-4.5" />
                      ) : (
                        <ArrowDownLeft className="h-4.5 w-4.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block truncate text-[13px] font-bold text-slate-900">
                        {localizeTransactionTitle(tx.id, tx.title, tx.titleHi, language)}
                      </span>
                      <span className="block text-[11px] font-medium text-slate-400">
                        {localizeDate(tx.date, language)}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 text-[13.5px] font-extrabold tabular-nums ${
                      isCredit ? 'text-[#2F5AF0]' : 'text-rose-500'
                    }`}
                  >
                    {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* WITHDRAW MODAL */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
          <div className="w-full max-w-[360px] space-y-4 rounded-[24px] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-900">
                {uiText(language, 'withdrawToBank')}
              </h3>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {withdrawSuccess ? (
              <div className="space-y-2 py-6 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF2FF] text-[#2F5AF0]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h4 className="text-base font-bold text-slate-900">
                  {uiText(language, 'transferSuccess')}
                </h4>
                <p className="text-xs text-slate-500">
                  ₹{withdrawAmount} {uiText(language, 'sentToBank')}
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                    {uiText(language, 'withdrawAmount')}
                  </label>
                  <input
                    type="number"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    max={walletBalance}
                    className="w-full rounded-xl bg-[#F4F5F7] px-4 py-3 text-2xl font-extrabold text-slate-900 tabular-nums outline-none focus:ring-2 focus:ring-[#2F5AF0]/30"
                  />
                  <span className="mt-1.5 block text-[11.5px] text-slate-400">
                    {uiText(language, 'balance')}{' '}
                    <strong className="text-slate-800">₹{walletBalance.toLocaleString('en-IN')}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[500, 1000, 2000, walletBalance]
                    .filter((v, i, arr) => v > 0 && v <= walletBalance && arr.indexOf(v) === i)
                    .map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setWithdrawAmount(String(preset))}
                        className="rounded-lg bg-[#F4F5F7] px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-[#EEF2FF] hover:text-[#2F5AF0]"
                      >
                        ₹{preset}
                      </button>
                    ))}
                </div>

                <button
                  type="button"
                  disabled={!Number(withdrawAmount) || Number(withdrawAmount) > walletBalance}
                  onClick={handleExecuteWithdraw}
                  className="h-12 w-full rounded-[13px] bg-[#2F5AF0] text-sm font-semibold text-white shadow-[0_6px_16px_rgba(47,90,240,0.24)] active:scale-[0.98] disabled:bg-slate-300"
                >
                  {uiText(language, 'confirmTransfer')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* INCOME RECEIPT MODAL */}
      {showCertificateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-[350px] space-y-4 rounded-[24px] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[15.5px] font-bold text-slate-900">
                {uiText(language, 'verifiedIncome')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCertificateModal(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1 rounded-2xl bg-[#F4F5F7] p-4 text-xs">
              <span className="block text-sm font-bold text-slate-900">{worker.name}</span>
              <span className="block text-slate-500">
                {uiText(language, 'registryId')} {worker.id}
              </span>
              <div className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">{uiText(language, 'jobsCompleted')}</span>
                  <strong className="text-slate-900 tabular-nums">{worker.totalJobsCompleted}</strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">{uiText(language, 'daysThisMonth')}</span>
                  <strong className="text-slate-900 tabular-nums">{daysWorked}</strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">{uiText(language, 'earningsThisMonth')}</span>
                  <strong className="text-[#2F5AF0] tabular-nums">
                    ₹{monthlyEarnings.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">{uiText(language, 'availableBalance')}</span>
                  <strong className="text-slate-900 tabular-nums">
                    ₹{walletBalance.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCertificateModal(false)}
              className="h-11 w-full rounded-[12px] bg-[#2F5AF0] text-xs font-semibold text-white"
            >
              {uiText(language, 'close')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
