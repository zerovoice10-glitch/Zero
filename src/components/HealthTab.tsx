import React, { useMemo, useState } from 'react';
import { Check, Plus, QrCode, ScanLine, Syringe, Trash2 } from 'lucide-react';
import {
  HEALTH_RECORD_TYPES,
  type Goat,
  type HealthRecord,
  type HealthRecordType,
} from '../types';
import {
  addDaysIso,
  formatBdt,
  formatBnDate,
  getTodayIso,
  toBn,
} from '../utils/bengali';
import { BottomSheet } from './BottomSheet';
import { HealthQrSheet, type HealthDraftTemplate } from './HealthQrSheet';

const HEALTH_TEMPLATE_STORAGE_KEY = 'khamar_sathi_health_template_v1';

function loadSavedHealthTemplate(): HealthDraftTemplate | null {
  try {
    const raw = localStorage.getItem(HEALTH_TEMPLATE_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as HealthDraftTemplate;
  } catch {
    return null;
  }
}

function saveHealthTemplate(tpl: HealthDraftTemplate): void {
  try {
    localStorage.setItem(HEALTH_TEMPLATE_STORAGE_KEY, JSON.stringify(tpl));
  } catch {
    // ignore storage errors
  }
}

interface HealthTabProps {
  goats: Goat[];
  healthRecords: HealthRecord[];
  onAddHealthRecord: (payload: {
    goatId: string;
    goatName: string;
    goatTag: string;
    recordType: HealthRecordType;
    title: string;
    date: string;
    nextDueDate: string;
    completed: boolean;
    costBdt: number;
    notes: string;
  }) => Promise<void>;
  onToggleHealthRecord: (record: HealthRecord) => Promise<void>;
  onDeleteHealthRecord: (recordId: string) => Promise<void>;
  onSelectGoat: (goatId: string) => void;
}

const VACCINE_PRESETS: Array<{
  title: string;
  recordType: HealthRecordType;
  intervalDays: number;
}> = [
  { title: 'পিপিআর (PPR) টিকা', recordType: 'টিকা', intervalDays: 365 },
  { title: 'ক্ষুরারোগ (FMD) টিকা', recordType: 'টিকা', intervalDays: 180 },
  { title: 'গোট পক্স (বসন্ত) টিকা', recordType: 'টিকা', intervalDays: 365 },
  { title: 'নিয়মিত কৃমিনাশক', recordType: 'কৃমিনাশক', intervalDays: 90 },
];

export function HealthTab({
  goats,
  healthRecords,
  onAddHealthRecord,
  onToggleHealthRecord,
  onDeleteHealthRecord,
  onSelectGoat,
}: HealthTabProps) {
  const [filter, setFilter] = useState<'সব' | 'বাকি' | 'সম্পন্ন'>('সব');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [qrCheckOpen, setQrCheckOpen] = useState(false);
  const [savedTemplate, setSavedTemplate] = useState<HealthDraftTemplate | null>(
    () => loadSavedHealthTemplate()
  );
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [goatId, setGoatId] = useState('');
  const [recordType, setRecordType] = useState<HealthRecordType>('টিকা');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [nextDueDate, setNextDueDate] = useState(addDaysIso(getTodayIso(), 90));
  const [completed, setCompleted] = useState(false);
  const [costBdt, setCostBdt] = useState('150');
  const [notes, setNotes] = useState('');
  const [titleError, setTitleError] = useState<string | null>(null);

  const activeGoats = useMemo(
    () => goats.filter((g) => g.status !== 'মৃত' && g.status !== 'বিক্রিত'),
    [goats]
  );

  const openNewSheet = (preset?: (typeof VACCINE_PRESETS)[number]) => {
    const firstGoat = activeGoats[0] || goats[0];
    setGoatId(firstGoat?.id || '');
    if (preset) {
      const today = getTodayIso();
      setRecordType(preset.recordType);
      setTitle(preset.title);
      setDate(today);
      setNextDueDate(addDaysIso(today, preset.intervalDays));
      setCostBdt('150');
      setNotes('');
    } else if (savedTemplate) {
      setRecordType(savedTemplate.recordType);
      setTitle(savedTemplate.title);
      setDate(savedTemplate.date || getTodayIso());
      setNextDueDate(savedTemplate.nextDueDate || '');
      setCostBdt(String(savedTemplate.costBdt ?? 150));
      setNotes(savedTemplate.notes || '');
    } else {
      const today = getTodayIso();
      setRecordType('টিকা');
      setTitle('');
      setDate(today);
      setNextDueDate(addDaysIso(today, 90));
      setCostBdt('150');
      setNotes('');
    }
    setCompleted(false);
    setTitleError(null);
    setSheetOpen(true);
  };

  const buildCurrentTemplate = (): HealthDraftTemplate => ({
    recordType,
    title: title.trim(),
    date,
    nextDueDate,
    costBdt: Number(costBdt) || 0,
    notes: notes.trim(),
  });

  const handleOpenQrFromModal = () => {
    const tpl = buildCurrentTemplate();
    if (!tpl.title) {
      setTitleError('QR স্ক্যান করার আগে টিকা বা চিকিৎসার নাম লিখুন।');
      return;
    }
    setTitleError(null);
    setSavedTemplate(tpl);
    saveHealthTemplate(tpl);
    setSheetOpen(false);
    setQrCheckOpen(true);
  };

  const filteredRecords = useMemo(() => {
    return healthRecords.filter((r) => {
      if (filter === 'বাকি') return !r.completed;
      if (filter === 'সম্পন্ন') return r.completed;
      return true;
    });
  }, [healthRecords, filter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenGoat = goats.find((g) => g.id === goatId);
    if (!chosenGoat || !title.trim()) return;
    const tpl = buildCurrentTemplate();
    setSavedTemplate(tpl);
    saveHealthTemplate(tpl);
    setSaving(true);
    try {
      await onAddHealthRecord({
        goatId: chosenGoat.id,
        goatName: chosenGoat.name,
        goatTag: chosenGoat.tagNumber,
        recordType,
        title: title.trim(),
        date,
        nextDueDate,
        completed,
        costBdt: Number(costBdt) || 0,
        notes: notes.trim(),
      });
      setSheetOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (record: HealthRecord) => {
    setBusyId(record.id);
    try {
      await onToggleHealthRecord(record);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteHealthRecord(id);
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = healthRecords.filter((h) => !h.completed).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-[#17201A]">
            টিকা ও স্বাস্থ্য পরিচর্যা
          </h1>
          <p className="text-xs sm:text-sm text-[#556358]">
            বাকি কাজ {toBn(pendingCount)}টি · মোট রেকর্ড {toBn(healthRecords.length)}টি
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={goats.length === 0}
            onClick={() => setQrCheckOpen(true)}
            className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#ECFDF3] text-[#166534] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ScanLine className="w-4 h-4" />
            <span>QR টিকা স্ক্যান</span>
          </button>

          <button
            type="button"
            disabled={goats.length === 0}
            onClick={() => openNewSheet()}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>টিকা বা চিকিৎসা যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Quick Vaccine Presets */}
      {goats.length > 0 && (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-4 space-y-2.5">
          <p className="text-xs font-bold text-[#3C4B40]">
            প্রচলিত টিকা ও কৃমিনাশক (১-ক্লিকে যোগ করুন)
          </p>
          <div className="flex flex-wrap gap-2">
            {VACCINE_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => openNewSheet(preset)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534] text-xs font-medium text-[#17201A] transition-colors cursor-pointer"
              >
                + {preset.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Segmented Filter */}
      <div className="flex items-center gap-1 p-1 bg-[#EAEFE6] rounded-xl w-fit">
        {(['সব', 'বাকি', 'সম্পন্ন'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab
                ? 'bg-white text-[#17201A] shadow-sm'
                : 'text-[#556358] hover:text-[#17201A]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Records List */}
      {filteredRecords.length === 0 ? (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-8 text-center space-y-2">
          <Syringe className="w-7 h-7 text-[#556358] mx-auto" />
          <p className="text-base font-semibold text-[#17201A]">
            কোনো স্বাস্থ্য রেকর্ড নেই
          </p>
          <p className="text-sm text-[#556358]">
            {goats.length === 0
              ? 'প্রথমে পালের তালিকায় একটি ছাগল যোগ করুন, তারপর টিকা বা চিকিৎসার হিসাব লিখুন।'
              : 'উপরের বোতাম থেকে পিপিআর, এফএমডি বা কৃমিনাশক রেকর্ড যোগ করুন।'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl divide-y divide-[#EEF1EA]">
          {filteredRecords.map((rec) => (
            <div
              key={rec.id}
              className="p-4 flex items-start sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  disabled={busyId === rec.id}
                  onClick={() => handleToggle(rec)}
                  aria-label={rec.completed ? 'অসম্পন্ন করুন' : 'সম্পন্ন করুন'}
                  className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    rec.completed
                      ? 'bg-[#166534] border-[#166534] text-white'
                      : 'bg-white border-[#C7D0C1] text-transparent hover:border-[#166534]'
                  }`}
                >
                  <Check className="w-5 h-5" />
                </button>

                <div className="min-w-0 space-y-0.5">
                  <p
                    className={`text-sm font-bold truncate ${
                      rec.completed ? 'line-through text-[#6A756D]' : 'text-[#17201A]'
                    }`}
                  >
                    {rec.title}
                  </p>
                  <p className="text-xs text-[#4F5B52] truncate">
                    <button
                      type="button"
                      onClick={() => onSelectGoat(rec.goatId)}
                      className="font-semibold text-[#166534] hover:underline cursor-pointer"
                    >
                      {rec.goatName} ({rec.goatTag})
                    </button>{' '}
                    · {rec.recordType} · {formatBnDate(rec.date)}
                  </p>
                  <p className="text-xs text-[#556358] tabular-nums truncate">
                    {rec.nextDueDate
                      ? `পরবর্তী তারিখ: ${formatBnDate(rec.nextDueDate)} · `
                      : ''}
                    খরচ: {formatBdt(rec.costBdt)} ·{' '}
                    <span className={rec.completed ? 'text-[#166534] font-semibold' : 'text-amber-800 font-semibold'}>
                      {rec.completed ? 'সম্পন্ন' : 'অপেক্ষমাণ'}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busyId === rec.id}
                onClick={() => handleDelete(rec.id)}
                aria-label="রেকর্ড মুছুন"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7D8A80] hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Health Record Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="টিকা বা চিকিৎসা যোগ করুন"
        subtitle="নির্বাচিত ছাগলের স্বাস্থ্য খাতায় সংরক্ষণ করুন"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              ছাগল নির্বাচন করুন *
            </label>
            <select
              required
              value={goatId}
              onChange={(e) => setGoatId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
            >
              {goats.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.tagNumber}) — {g.breed}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                সেবার ধরন
              </label>
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value as HealthRecordType)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
              >
                {HEALTH_RECORD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                খরচ (টাকা)
              </label>
              <input
                type="number"
                min="0"
                max="1000000"
                value={costBdt}
                onChange={(e) => setCostBdt(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              টিকা বা চিকিৎসার নাম *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError(null);
              }}
              placeholder="যেমন: পিপিআর (PPR) টিকা"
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
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                পরবর্তী তারিখ (ঐচ্ছিক)
              </label>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="w-5 h-5 accent-[#166534] rounded"
            />
            <span className="text-sm font-medium text-[#17201A]">
              ইতিমধ্যে সম্পন্ন হয়েছে
            </span>
          </label>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              নোট
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ডাক্তারের পরামর্শ বা ওষুধের মাত্রা..."
              className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            {titleError && (
              <p className="text-xs font-medium text-red-700">{titleError}</p>
            )}
            <button
              type="button"
              onClick={handleOpenQrFromModal}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#166534] bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>QR স্ক্যান করে টিকা দেওয়া হয়েছে কি না লিখুন</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'স্বাস্থ্য রেকর্ড সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Health QR Scan Check-in Sheet */}
      <HealthQrSheet
        open={qrCheckOpen}
        goats={goats}
        healthRecords={healthRecords}
        template={savedTemplate}
        onClose={() => setQrCheckOpen(false)}
        onEditTemplate={() => {
          setQrCheckOpen(false);
          openNewSheet();
        }}
        onAddHealthRecord={onAddHealthRecord}
        onToggleHealthRecord={onToggleHealthRecord}
      />
    </div>
  );
}
