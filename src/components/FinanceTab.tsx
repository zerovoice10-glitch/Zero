import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Droplets,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  TRANSACTION_CATEGORIES,
  type DailyLog,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from '../types';
import { formatBdt, formatBnDate, getTodayIso, toBn } from '../utils/bengali';
import { BottomSheet } from './BottomSheet';

interface FinanceTabProps {
  transactions: Transaction[];
  dailyLogs: DailyLog[];
  onAddTransaction: (payload: {
    type: TransactionType;
    category: TransactionCategory;
    title: string;
    amountBdt: number;
    quantityText: string;
    date: string;
    notes: string;
  }) => Promise<void>;
  onDeleteTransaction: (txId: string) => Promise<void>;
  onSaveDailyLog: (payload: {
    existingLogId?: string;
    date: string;
    milkLiters: number;
    greenGrassKg: number;
    concentrateKg: number;
    notes: string;
  }) => Promise<void>;
  onDeleteDailyLog: (logId: string) => Promise<void>;
  openDailyLogSignal: number;
  onConsumeDailyLogSignal?: () => void;
}

export function FinanceTab({
  transactions,
  dailyLogs,
  onAddTransaction,
  onDeleteTransaction,
  onSaveDailyLog,
  onDeleteDailyLog,
  openDailyLogSignal,
  onConsumeDailyLogSignal,
}: FinanceTabProps) {
  const [viewMode, setViewMode] = useState<'সব' | 'আয়' | 'ব্যয়' | 'দুধ ও খাদ্য'>('সব');
  const [txOpen, setTxOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Transaction form state
  const [txType, setTxType] = useState<TransactionType>('ব্যয়');
  const [category, setCategory] = useState<TransactionCategory>('খাবার ও ঘাস');
  const [title, setTitle] = useState('');
  const [amountBdt, setAmountBdt] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [txDate, setTxDate] = useState(getTodayIso());
  const [txNotes, setTxNotes] = useState('');

  // Daily log form state
  const [logDate, setLogDate] = useState(getTodayIso());
  const [milkLiters, setMilkLiters] = useState('2.5');
  const [greenGrassKg, setGreenGrassKg] = useState('18');
  const [concentrateKg, setConcentrateKg] = useState('2.5');
  const [logNotes, setLogNotes] = useState('');

  const openDailySheet = React.useCallback(() => {
    const today = getTodayIso();
    const existing = dailyLogs.find((d) => d.date === today);
    setLogDate(today);
    setMilkLiters(existing ? String(existing.milkLiters) : '2.0');
    setGreenGrassKg(existing ? String(existing.greenGrassKg) : '15');
    setConcentrateKg(existing ? String(existing.concentrateKg) : '2.0');
    setLogNotes(existing ? existing.notes : '');
    setDailyOpen(true);
  }, [dailyLogs]);

  const openDailySheetRef = React.useRef(openDailySheet);
  openDailySheetRef.current = openDailySheet;
  const onConsumeDailyLogSignalRef = React.useRef(onConsumeDailyLogSignal);
  onConsumeDailyLogSignalRef.current = onConsumeDailyLogSignal;

  React.useEffect(() => {
    if (openDailyLogSignal > 0) {
      openDailySheetRef.current();
      onConsumeDailyLogSignalRef.current?.();
    }
  }, [openDailyLogSignal]);

  const summary = useMemo(() => {
    const income = transactions
      .filter((t) => t.type === 'আয়')
      .reduce((s, t) => s + t.amountBdt, 0);
    const expense = transactions
      .filter((t) => t.type === 'ব্যয়')
      .reduce((s, t) => s + t.amountBdt, 0);
    const totalMilk = dailyLogs.reduce((s, d) => s + d.milkLiters, 0);
    return { income, expense, net: income - expense, totalMilk };
  }, [transactions, dailyLogs]);

  const filteredTx = useMemo(() => {
    if (viewMode === 'আয়') return transactions.filter((t) => t.type === 'আয়');
    if (viewMode === 'ব্যয়') return transactions.filter((t) => t.type === 'ব্যয়');
    return transactions;
  }, [transactions, viewMode]);

  const openNewTxSheet = (defaultType: TransactionType) => {
    setTxType(defaultType);
    setCategory(defaultType === 'আয়' ? 'দুধ বিক্রয়' : 'খাবার ও ঘাস');
    setTitle('');
    setAmountBdt('');
    setQuantityText('');
    setTxDate(getTodayIso());
    setTxNotes('');
    setTxOpen(true);
  };

  const handleSaveTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountBdt);
    if (!title.trim() || !amt || amt < 1) return;
    setSaving(true);
    try {
      await onAddTransaction({
        type: txType,
        category,
        title: title.trim(),
        amountBdt: amt,
        quantityText: quantityText.trim(),
        date: txDate,
        notes: txNotes.trim(),
      });
      setTxOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = dailyLogs.find((d) => d.date === logDate);
    setSaving(true);
    try {
      await onSaveDailyLog({
        existingLogId: existing?.id,
        date: logDate,
        milkLiters: Number(milkLiters) || 0,
        greenGrassKg: Number(greenGrassKg) || 0,
        concentrateKg: Number(concentrateKg) || 0,
        notes: logNotes.trim(),
      });
      setDailyOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Dual Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-[#17201A]">
            আয়-ব্যয় ও দুধ-খাদ্য খাতা
          </h1>
          <p className="text-xs sm:text-sm text-[#556358]">
            মোট নথিভুক্ত দুধ {toBn(summary.totalMilk.toFixed(1))} লিটার
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openDailySheet}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Droplets className="w-4 h-4 text-[#166534]" />
            <span>দুধ ও খাদ্য</span>
          </button>
          <button
            type="button"
            onClick={() => openNewTxSheet('ব্যয়')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>আয় বা ব্যয় লিখুন</span>
          </button>
        </div>
      </div>

      {/* 3-Card Financial Summary */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-3.5 sm:p-4">
          <p className="text-xs text-[#556358]">মোট আয়</p>
          <p className="mt-1 text-base sm:text-xl font-bold text-[#166534] tabular-nums truncate">
            {formatBdt(summary.income)}
          </p>
        </div>
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-3.5 sm:p-4">
          <p className="text-xs text-[#556358]">মোট ব্যয়</p>
          <p className="mt-1 text-base sm:text-xl font-bold text-amber-800 tabular-nums truncate">
            {formatBdt(summary.expense)}
          </p>
        </div>
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-3.5 sm:p-4">
          <p className="text-xs text-[#556358]">নিট স্থিতি</p>
          <p
            className={`mt-1 text-base sm:text-xl font-bold tabular-nums truncate ${
              summary.net >= 0 ? 'text-[#17201A]' : 'text-red-700'
            }`}
          >
            {formatBdt(summary.net)}
          </p>
        </div>
      </div>

      {/* Segmented View Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EAEFE6] rounded-xl overflow-x-auto w-fit max-w-full">
        {(['সব', 'আয়', 'ব্যয়', 'দুধ ও খাদ্য'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setViewMode(tab)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === tab
                ? 'bg-white text-[#17201A] shadow-sm'
                : 'text-[#556358] hover:text-[#17201A]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Ledger / Daily Logs */}
      {viewMode === 'দুধ ও খাদ্য' ? (
        dailyLogs.length === 0 ? (
          <div className="bg-white border border-[#E3E7DF] rounded-2xl p-8 text-center space-y-2">
            <Droplets className="w-7 h-7 text-[#556358] mx-auto" />
            <p className="text-base font-semibold text-[#17201A]">
              কোনো দৈনিক দুধ ও খাদ্যের হিসাব নেই
            </p>
            <p className="text-sm text-[#556358]">
              প্রতিদিনের দুধ লিটার, কাঁচা ঘাস ও দানাদার খাবারের পরিমাণ লিখুন।
            </p>
          </div>
        ) : (
          <div className="bg-white border border-[#E3E7DF] rounded-2xl divide-y divide-[#EEF1EA]">
            {dailyLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-bold text-[#17201A]">
                    {formatBnDate(log.date)}
                  </p>
                  <p className="text-xs text-[#4F5B52] tabular-nums">
                    দুধ {toBn(log.milkLiters)} লিটার · কাঁচা ঘাস{' '}
                    {toBn(log.greenGrassKg)} কেজি · দানাদার {toBn(log.concentrateKg)} কেজি
                  </p>
                  {log.notes && (
                    <p className="text-xs text-[#556358] truncate">{log.notes}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDailyLog(log.id)}
                  aria-label="দৈনিক হিসাব মুছুন"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7D8A80] hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : filteredTx.length === 0 ? (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-8 text-center space-y-2">
          <Wallet className="w-7 h-7 text-[#556358] mx-auto" />
          <p className="text-base font-semibold text-[#17201A]">
            কোনো লেনদেনের হিসাব নেই
          </p>
          <p className="text-sm text-[#556358]">
            ছাগল বিক্রয়, দুধ বিক্রয় বা খাবার ক্রয়ের হিসাব যোগ করুন।
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl divide-y divide-[#EEF1EA]">
          {filteredTx.map((tx) => {
            const isIncome = tx.type === 'আয়';
            return (
              <div
                key={tx.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isIncome
                        ? 'bg-[#ECFDF3] text-[#166534]'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {isIncome ? (
                      <ArrowDownLeft className="w-5 h-5" />
                    ) : (
                      <ArrowUpRight className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#17201A] truncate">
                      {tx.title}
                    </p>
                    <p className="text-xs text-[#556358] truncate">
                      {tx.category} · {formatBnDate(tx.date)}
                      {tx.quantityText ? ` · ${tx.quantityText}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm sm:text-base font-bold tabular-nums ${
                      isIncome ? 'text-[#166534]' : 'text-[#17201A]'
                    }`}
                  >
                    {isIncome ? '+' : '-'} {formatBdt(tx.amountBdt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(tx.id)}
                    aria-label="লেনদেন মুছুন"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7D8A80] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Transaction Sheet */}
      <BottomSheet
        open={txOpen}
        onClose={() => setTxOpen(false)}
        title="নতুন আয় বা ব্যয় লিখুন"
        subtitle="খামারের আর্থিক খাতায় সংরক্ষণ করুন"
      >
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#EAEFE6] rounded-xl">
            {(['ব্যয়', 'আয়'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTxType(t);
                  setCategory(t === 'আয়' ? 'দুধ বিক্রয়' : 'খাবার ও ঘাস');
                }}
                className={`min-h-[40px] rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                  txType === t
                    ? 'bg-white text-[#17201A] shadow-sm'
                    : 'text-[#556358]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                খাত / ধরন
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TransactionCategory)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
              >
                {TRANSACTION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                টাকার পরিমাণ (৳) *
              </label>
              <input
                type="number"
                min="1"
                max="10000000"
                required
                value={amountBdt}
                onChange={(e) => setAmountBdt(e.target.value)}
                placeholder="যেমন: ২৫০০"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              বিবরণ *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="যেমন: খাসি বিক্রয় বা গমের ভুসি ক্রয়"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                তারিখ
              </label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                পরিমাণ (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={40}
                value={quantityText}
                onChange={(e) => setQuantityText(e.target.value)}
                placeholder="যেমন: ১০ লিটার / ২ বস্তা"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'লেনদেন সংরক্ষণ করুন'}
          </button>
        </form>
      </BottomSheet>

      {/* Daily Milk & Feed Log Sheet */}
      <BottomSheet
        open={dailyOpen}
        onClose={() => setDailyOpen(false)}
        title="দৈনিক দুধ ও খাদ্য হিসাব"
        subtitle="প্রতিদিনের দুধ সংগ্রহ ও ঘাস-দানাদারের পরিমাণ"
      >
        <form onSubmit={handleSaveDaily} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              তারিখ
            </label>
            <input
              type="date"
              required
              value={logDate}
              onChange={(e) => {
                const nextDate = e.target.value;
                setLogDate(nextDate);
                const existing = dailyLogs.find((d) => d.date === nextDate);
                if (existing) {
                  setMilkLiters(String(existing.milkLiters));
                  setGreenGrassKg(String(existing.greenGrassKg));
                  setConcentrateKg(String(existing.concentrateKg));
                  setLogNotes(existing.notes);
                }
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                দুধ (লিটার)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="500"
                required
                value={milkLiters}
                onChange={(e) => setMilkLiters(e.target.value)}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                ঘাস (কেজি)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="2000"
                required
                value={greenGrassKg}
                onChange={(e) => setGreenGrassKg(e.target.value)}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                দানাদার (কেজি)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="500"
                required
                value={concentrateKg}
                onChange={(e) => setConcentrateKg(e.target.value)}
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              মন্তব্য (ঐচ্ছিক)
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={logNotes}
              onChange={(e) => setLogNotes(e.target.value)}
              placeholder="সকাল-বিকেলের খাবার ও পানি পানের বিবরণ..."
              className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'দৈনিক হিসাব সংরক্ষণ করুন'}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
