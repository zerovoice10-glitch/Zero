import { useMemo, useState } from 'react';
import { ChevronRight, Plus, QrCode, ScanLine, Search } from 'lucide-react';
import type { Goat, GoatStatus, HealthRecord } from '../types';
import { calculateAgeLabel, getGoatImage, toBn } from '../utils/bengali';
import { GoatQrSheet } from './GoatQrSheet';

interface HerdTabProps {
  goats: Goat[];
  farmName?: string;
  healthRecords: HealthRecord[];
  onSelectGoat: (goatId: string) => void;
  onOpenScanner: () => void;
  onOpenAddGoat: () => void;
}

const FILTER_OPTIONS: Array<'সব' | GoatStatus> = [
  'সব',
  'সুস্থ',
  'গর্ভবতী',
  'অসুস্থ',
  'বিক্রিত',
  'মৃত',
];

export function HerdTab({
  goats,
  farmName,
  healthRecords,
  onSelectGoat,
  onOpenScanner,
  onOpenAddGoat,
}: HerdTabProps) {
  const [filter, setFilter] = useState<'সব' | GoatStatus>('সব');
  const [searchQuery, setSearchQuery] = useState('');
  const [qrGoat, setQrGoat] = useState<Goat | null>(null);

  const filteredGoats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return goats.filter((g) => {
      if (filter !== 'সব' && g.status !== filter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.tagNumber.toLowerCase().includes(q) ||
        g.breed.toLowerCase().includes(q)
      );
    });
  }, [goats, filter, searchQuery]);

  const healthCountsByGoat = useMemo(() => {
    const map = new Map<string, { total: number; pending: number }>();
    for (const h of healthRecords) {
      const prev = map.get(h.goatId) || { total: 0, pending: 0 };
      prev.total += 1;
      if (!h.completed) prev.pending += 1;
      map.set(h.goatId, prev);
    }
    return map;
  }, [healthRecords]);

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-[#17201A]">
            ছাগলের পাল ও প্রোফাইল
          </h1>
          <p className="text-xs sm:text-sm text-[#556358]">
            মোট নথিভুক্ত {toBn(goats.length)}টি ছাগল · বিস্তারিত দেখতে যেকোনো কার্ডে ট্যাপ করুন
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenScanner}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScanLine className="w-4 h-4 text-[#166534]" />
            <span>QR স্ক্যান</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddGoat}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন ছাগল যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Search & Segmented Status Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#556358] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ট্যাগ নম্বর, নাম বা জাত দিয়ে খুঁজুন..."
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white border border-[#E3E7DF] text-sm text-[#17201A] placeholder:text-[#7D8A80] focus:outline-none focus:ring-2 focus:ring-[#166534]/30 focus:border-[#166534]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EAEFE6] rounded-xl overflow-x-auto shrink-0">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === opt
                  ? 'bg-white text-[#17201A] shadow-sm'
                  : 'text-[#556358] hover:text-[#17201A]'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {/* Goat List */}
      {filteredGoats.length === 0 ? (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-8 text-center space-y-2">
          <p className="text-base font-semibold text-[#17201A]">
            কোনো ছাগলের তথ্য পাওয়া যায়নি
          </p>
          <p className="text-sm text-[#556358]">
            অনুসন্ধান পরিবর্তন করুন অথবা উপরের বোতাম থেকে নতুন ছাগল যোগ করুন।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredGoats.map((goat) => {
            const imgSrc = getGoatImage(goat);
            const hc = healthCountsByGoat.get(goat.id);
            const statusColor =
              goat.status === 'অসুস্থ'
                ? 'text-red-700'
                : goat.status === 'গর্ভবতী'
                  ? 'text-amber-800'
                  : goat.status === 'বিক্রিত' || goat.status === 'মৃত'
                    ? 'text-[#6A756D]'
                    : 'text-[#166534]';

            return (
              <div
                key={goat.id}
                className="w-full bg-white border border-[#E3E7DF] hover:border-[#BFC9B9] rounded-2xl p-3.5 sm:p-4 flex items-center gap-2 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectGoat(goat.id)}
                  className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer"
                >
                  {/* Breed Thumbnail with Safe Fallback */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#EEF1EA] border border-[#E3E7DF] shrink-0 flex items-center justify-center">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={`${goat.breed} — ${goat.name}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-[var(--font-mono)] text-xs font-semibold text-[#3C4B40]">
                        {goat.tagNumber.slice(0, 6)}
                      </span>
                    )}
                  </div>

                  {/* Stacked Metadata (Zero-Pill Unboxed) */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-base font-bold text-[#17201A] truncate">
                        {goat.name}
                      </p>
                      <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                        {goat.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F5B52] truncate">
                      <span className="font-[var(--font-mono)] font-medium text-[#17201A]">
                        {goat.tagNumber}
                      </span>{' '}
                      · {goat.breed} · {goat.gender}
                    </p>
                    <p className="text-xs text-[#556358] tabular-nums truncate">
                      ওজন {toBn(goat.weightKg)} কেজি · বয়স {calculateAgeLabel(goat.birthDate)}
                      {hc && hc.pending > 0 ? ` · বাকি টিকা ${toBn(hc.pending)}টি` : ''}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setQrGoat(goat)}
                  aria-label={`${goat.name}-এর QR কোড`}
                  title="QR কোড দেখুন"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#166534] hover:bg-[#ECFDF3] transition-colors shrink-0 cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectGoat(goat.id)}
                  aria-label={`${goat.name}-এর প্রোফাইল খুলুন`}
                  className="min-h-[44px] min-w-[32px] rounded-xl flex items-center justify-center text-[#87938A] hover:text-[#17201A] shrink-0 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <GoatQrSheet
        goat={qrGoat}
        farmName={farmName}
        onClose={() => setQrGoat(null)}
      />
    </div>
  );
}
