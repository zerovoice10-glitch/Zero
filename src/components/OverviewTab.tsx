import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Baby,
  CheckCircle2,
  Droplets,
  Plus,
  Sparkles,
  Syringe,
  Wallet,
} from 'lucide-react';
import type {
  BreedingRecord,
  DailyLog,
  FarmProfile,
  Goat,
  HealthRecord,
  NavTab,
  Transaction,
} from '../types';
import {
  daysBetweenIso,
  FARM_IMAGES,
  formatBdt,
  formatBnDate,
  getTodayIso,
  toBn,
} from '../utils/bengali';

interface OverviewTabProps {
  profile: FarmProfile | null;
  goats: Goat[];
  healthRecords: HealthRecord[];
  breedingRecords: BreedingRecord[];
  transactions: Transaction[];
  dailyLogs: DailyLog[];
  onNavigate: (tab: NavTab) => void;
  onOpenAddGoat: () => void;
  onOpenDailyLog: () => void;
  onToggleHealth: (record: HealthRecord) => Promise<void>;
  onSeedSample: () => Promise<void>;
}

export function OverviewTab({
  profile,
  goats,
  healthRecords,
  breedingRecords,
  transactions,
  dailyLogs,
  onNavigate,
  onOpenAddGoat,
  onOpenDailyLog,
  onToggleHealth,
  onSeedSample,
}: OverviewTabProps) {
  const [seeding, setSeeding] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const today = getTodayIso();

  const stats = useMemo(() => {
    const activeGoats = goats.filter(
      (g) => g.status !== 'বিক্রিত' && g.status !== 'মৃত'
    );
    const pregnantCount = activeGoats.filter((g) => g.status === 'গর্ভবতী').length;
    const sickCount = activeGoats.filter((g) => g.status === 'অসুস্থ').length;
    const target = profile?.targetHerdSize || 25;
    const progressPct = Math.min(
      100,
      Math.round((activeGoats.length / Math.max(1, target)) * 100)
    );

    const pendingHealth = healthRecords.filter((h) => !h.completed);
    const activePregnancies = breedingRecords.filter(
      (b) => b.status === 'গর্ভধারণ চলছে'
    );

    const todayLog = dailyLogs.find((d) => d.date === today) || dailyLogs[0] || null;
    const totalIncome = transactions
      .filter((t) => t.type === 'আয়')
      .reduce((acc, t) => acc + t.amountBdt, 0);
    const totalExpense = transactions
      .filter((t) => t.type === 'ব্যয়')
      .reduce((acc, t) => acc + t.amountBdt, 0);

    return {
      activeCount: activeGoats.length,
      pregnantCount,
      sickCount,
      target,
      progressPct,
      pendingHealth,
      activePregnancies,
      todayLog,
      netBalance: totalIncome - totalExpense,
      totalIncome,
      totalExpense,
    };
  }, [profile, goats, healthRecords, breedingRecords, transactions, dailyLogs, today]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSample();
    } finally {
      setSeeding(false);
    }
  };

  const handleToggle = async (record: HealthRecord) => {
    setTogglingId(record.id);
    try {
      await onToggleHealth(record);
    } finally {
      setTogglingId(null);
    }
  };

  // Micro SVG progress ring parameters
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (stats.progressPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Farm Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E3E7DF] bg-[#1C2C20] min-h-[176px] sm:min-h-[208px] flex items-end">
        <img
          src={FARM_IMAGES.heroBanner}
          alt={profile?.farmName || 'খামারের ছবি'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
        <div className="relative z-10 w-full p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="text-white space-y-1">
            <p className="text-xs text-emerald-200 font-medium">
              {formatBnDate(today)} · {profile?.location || 'বাংলাদেশ'}
            </p>
            <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold leading-snug text-balance">
              {profile?.farmName || 'সবুজ বাংলা ছাগল খামার'}
            </h1>
            <p className="text-xs text-white/85">
              সক্রিয় ছাগল {toBn(stats.activeCount)}টি · গর্ভবতী{' '}
              {toBn(stats.pregnantCount)}টি · অসুস্থ {toBn(stats.sickCount)}টি
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDailyLog}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-[#17201A] font-semibold text-xs sm:text-sm inline-flex items-center gap-2 hover:bg-[#F3F5F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Droplets className="w-4 h-4 text-[#166534]" />
              <span>আজকের দুধ ও খাদ্য</span>
            </button>
          </div>
        </div>
      </section>

      {/* Empty State Onboarding Prompt */}
      {goats.length === 0 && (
        <section className="bg-white border border-[#E3E7DF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#17201A]">
              আপনার খামার খাতা শুরু করুন
            </h2>
            <p className="text-sm text-[#4F5B52]">
              আপনার খামারের প্রথম ছাগল যোগ করুন অথবা অ্যাপটি বুঝে নিতে নমুনা তথ্য লোড করুন।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#F1F4EE] text-[#17201A] font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-[#166534]" />
              <span>{seeding ? 'যোগ হচ্ছে...' : 'নমুনা তথ্য যোগ করুন'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddGoat}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>প্রথম ছাগল যোগ করুন</span>
            </button>
          </div>
        </section>
      )}

      {/* 4-Card KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Active Herd with SVG Ring */}
        <button
          type="button"
          onClick={() => onNavigate('herd')}
          className="text-left bg-white border border-[#E3E7DF] hover:border-[#C7D0C1] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#556358]">সক্রিয় পাল</span>
            <svg className="w-11 h-11 -rotate-90 shrink-0" viewBox="0 0 44 44" aria-hidden="true">
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                stroke="#EAEFE6"
                strokeWidth="4"
              />
              <circle
                cx="22"
                cy="22"
                r={ringRadius}
                fill="none"
                stroke="#166534"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
          </div>
          <p className="mt-1 text-2xl font-bold text-[#17201A] tabular-nums">
            {toBn(stats.activeCount)} <span className="text-sm font-medium text-[#556358]">টি</span>
          </p>
          <p className="mt-1 text-xs text-[#556358] tabular-nums">
            লক্ষ্যমাত্রা {toBn(stats.target)}টি ({toBn(stats.progressPct)}%)
          </p>
        </button>

        {/* Card 2: Milk & Feed */}
        <button
          type="button"
          onClick={onOpenDailyLog}
          className="text-left bg-white border border-[#E3E7DF] hover:border-[#C7D0C1] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#556358]">দুধ সংগ্রহ</span>
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF3] text-[#166534] flex items-center justify-center shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-[#17201A] tabular-nums">
            {stats.todayLog ? toBn(stats.todayLog.milkLiters) : '০'}{' '}
            <span className="text-sm font-medium text-[#556358]">লিটার</span>
          </p>
          <p className="mt-1 text-xs text-[#556358] truncate">
            {stats.todayLog
              ? `ঘাস ${toBn(stats.todayLog.greenGrassKg)} কেজি · ${formatBnDate(stats.todayLog.date)}`
              : 'আজকের তথ্য যোগ করুন'}
          </p>
        </button>

        {/* Card 3: Health & Breeding */}
        <button
          type="button"
          onClick={() => onNavigate('health')}
          className="text-left bg-white border border-[#E3E7DF] hover:border-[#C7D0C1] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#556358]">বাকি টিকা ও সেবা</span>
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                stats.pendingHealth.length > 0
                  ? 'bg-amber-50 text-amber-800'
                  : 'bg-[#ECFDF3] text-[#166534]'
              }`}
            >
              <Syringe className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-[#17201A] tabular-nums">
            {toBn(stats.pendingHealth.length)}{' '}
            <span className="text-sm font-medium text-[#556358]">টি</span>
          </p>
          <p className="mt-1 text-xs text-[#556358]">
            গর্ভবতী মা {toBn(stats.activePregnancies.length)}টি
          </p>
        </button>

        {/* Card 4: Net Financial Balance */}
        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left bg-white border border-[#E3E7DF] hover:border-[#C7D0C1] rounded-2xl p-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#556358]">নিট খামার স্থিতি</span>
            <div className="w-9 h-9 rounded-xl bg-[#F3F5F0] text-[#17201A] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              stats.netBalance >= 0 ? 'text-[#166534]' : 'text-red-700'
            }`}
          >
            {formatBdt(stats.netBalance)}
          </p>
          <p className="mt-1 text-xs text-[#556358] tabular-nums truncate">
            আয় {formatBdt(stats.totalIncome)} · ব্যয় {formatBdt(stats.totalExpense)}
          </p>
        </button>
      </section>

      {/* Two-Column Action & Reminder Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
        {/* Pending Health & Vaccination Tasks */}
        <div className="bg-white border border-[#E3E7DF] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EA] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#17201A]">
                আসন্ন টিকা ও পরিচর্যা
              </h2>
              <p className="text-xs text-[#556358]">
                সম্পন্ন হলে টিক চিহ্ন দিন
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('health')}
              className="min-h-[44px] px-2 text-xs font-semibold text-[#166534] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>সব দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.pendingHealth.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <CheckCircle2 className="w-7 h-7 text-[#166534] mx-auto" />
              <p className="text-sm font-medium text-[#17201A]">
                এই মুহূর্তে কোনো বাকি টিকা নেই
              </p>
              <p className="text-xs text-[#556358]">
                নতুন টিকা বা কৃমিনাশকের সময়সূচি স্বাস্থ্য ট্যাব থেকে যোগ করুন।
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EA]">
              {stats.pendingHealth.slice(0, 4).map((item) => {
                const targetDate = item.nextDueDate || item.date;
                const diff = daysBetweenIso(today, targetDate);
                const overdue = diff < 0;
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#17201A] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#556358] mt-0.5 truncate">
                        {item.goatName} ({item.goatTag}) · {item.recordType} ·{' '}
                        <span className={overdue ? 'text-amber-800 font-semibold' : ''}>
                          {overdue
                            ? `মেয়াদোত্তীর্ণ (${formatBnDate(targetDate)})`
                            : formatBnDate(targetDate)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => handleToggle(item)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] hover:bg-[#ECFDF3] hover:border-[#166534] text-xs font-semibold text-[#166534] transition-colors shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      {togglingId === item.id ? 'হচ্ছে...' : 'সম্পন্ন'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Pregnancies & Daily Feed Summary */}
        <div className="bg-white border border-[#E3E7DF] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EA] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#17201A]">
                প্রজনন ও সম্ভাব্য প্রসব
              </h2>
              <p className="text-xs text-[#556358]">
                চলমান গর্ভধারণের সময়সীমা
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('breeding')}
              className="min-h-[44px] px-2 text-xs font-semibold text-[#166534] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>বিস্তারিত</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {stats.activePregnancies.length === 0 ? (
            <div className="p-6 text-center space-y-1.5">
              <Baby className="w-7 h-7 text-[#556358] mx-auto" />
              <p className="text-sm font-medium text-[#17201A]">
                চলমান কোনো গর্ভধারণ তথ্য নেই
              </p>
              <p className="text-xs text-[#556358]">
                প্রজননের তারিখ যোগ করলে ১৫০ দিনের প্রসব রিমাইন্ডার দেখাবে।
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EA]">
              {stats.activePregnancies.slice(0, 4).map((b) => {
                const rem = daysBetweenIso(today, b.expectedBirthDate);
                const elapsed = Math.min(150, Math.max(0, 150 - rem));
                const pct = Math.min(100, Math.max(5, Math.round((elapsed / 150) * 100)));
                return (
                  <div key={b.id} className="px-5 py-4 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-[#17201A] truncate">
                        {b.motherName}
                      </p>
                      <span className="text-xs font-semibold text-amber-800 shrink-0 tabular-nums">
                        {rem > 0
                          ? `বাকি ${toBn(rem)} দিন`
                          : rem === 0
                            ? 'আজই সম্ভাব্য তারিখ'
                            : `${toBn(Math.abs(rem))} দিন অতিবাহিত`}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#EEF1EA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#166534] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-[#556358]">
                      পাঁঠা: {b.sireName} · সম্ভাব্য প্রসব: {formatBnDate(b.expectedBirthDate)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {stats.sickCount > 0 && (
            <div className="px-5 py-3 bg-amber-50 border-t border-amber-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>বর্তমানে {toBn(stats.sickCount)}টি ছাগল অসুস্থ অবস্থায় রয়েছে</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('herd')}
                className="text-xs font-bold text-amber-900 underline shrink-0 cursor-pointer"
              >
                দেখুন
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
