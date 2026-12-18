import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, Baby, CheckCircle2, Plus, ScanLine, Trash2 } from 'lucide-react';
import type { BreedingRecord, BreedingStatus, Goat } from '../types';
import {
  addDaysIso,
  daysBetweenIso,
  formatBnDate,
  getTodayIso,
  toBn,
} from '../utils/bengali';
import {
  DEFAULT_KIDDING_ALARM_SETTINGS,
  KIDDING_ALARM_EVENT,
  loadAllRecordAlarms,
  saveRecordAlarm,
  type KiddingAlarmSettings,
} from '../utils/kiddingAlarm';
import { BottomSheet } from './BottomSheet';
import { KiddingAlarmSheet } from './KiddingAlarmSheet';
import { QrScannerSheet } from './QrScannerSheet';

interface BreedingTabProps {
  goats: Goat[];
  breedingRecords: BreedingRecord[];
  onAddBreeding: (payload: {
    motherId: string;
    motherName: string;
    sireName: string;
    matingDate: string;
    expectedBirthDate: string;
    notes: string;
  }) => Promise<string | undefined>;
  onCompleteBreeding: (
    recordId: string,
    currentStatus: BreedingStatus,
    payload: { status: BreedingStatus; kidsCount: number; notes: string }
  ) => Promise<void>;
  onDeleteBreeding: (recordId: string) => Promise<void>;
  onSelectGoat: (goatId: string) => void;
}

export function BreedingTab({
  goats,
  breedingRecords,
  onAddBreeding,
  onCompleteBreeding,
  onDeleteBreeding,
  onSelectGoat,
}: BreedingTabProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [sireScanOpen, setSireScanOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const [alarmIsDraft, setAlarmIsDraft] = useState(false);
  const [alarmFocusRecord, setAlarmFocusRecord] =
    useState<BreedingRecord | null>(null);
  const scopeKey = goats[0]?.ownerId || breedingRecords[0]?.ownerId || 'default';
  const [alarmMap, setAlarmMap] = useState<Record<string, KiddingAlarmSettings>>(
    () => loadAllRecordAlarms(scopeKey)
  );
  const [draftAlarm, setDraftAlarm] = useState<KiddingAlarmSettings>(() => ({
    ...DEFAULT_KIDDING_ALARM_SETTINGS,
  }));
  const [outcomeTarget, setOutcomeTarget] = useState<BreedingRecord | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const syncAlarm = () => setAlarmMap(loadAllRecordAlarms(scopeKey));
    syncAlarm();
    window.addEventListener(KIDDING_ALARM_EVENT, syncAlarm);
    return () => window.removeEventListener(KIDDING_ALARM_EVENT, syncAlarm);
  }, [scopeKey]);

  // Add form state
  const [motherId, setMotherId] = useState('');
  const [sireName, setSireName] = useState('');
  const [matingDate, setMatingDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');

  // Outcome form state
  const [outcomeStatus, setOutcomeStatus] =
    useState<BreedingStatus>('বাচ্চা প্রসব সম্পন্ন');
  const [kidsCount, setKidsCount] = useState('2');
  const [outcomeNotes, setOutcomeNotes] = useState('');

  const femaleGoats = useMemo(() => {
    const females = goats.filter(
      (g) => g.gender === 'ছাগী' && g.status !== 'মৃত' && g.status !== 'বিক্রিত'
    );
    return females.length > 0 ? females : goats;
  }, [goats]);

  const bucks = useMemo(
    () => goats.filter((g) => g.gender === 'পাঁঠা' && g.status !== 'মৃত'),
    [goats]
  );

  const today = getTodayIso();
  const calculatedDueDate = addDaysIso(matingDate, 150);

  const openNewSheet = () => {
    setMotherId(femaleGoats[0]?.id || '');
    setSireName(
      bucks[0] ? `${bucks[0].name} (${bucks[0].tagNumber})` : 'খামারের পাঁঠা'
    );
    setMatingDate(today);
    setNotes('');
    setDraftAlarm({ ...DEFAULT_KIDDING_ALARM_SETTINGS });
    setAddOpen(true);
  };

  const openOutcomeSheet = (rec: BreedingRecord) => {
    setOutcomeTarget(rec);
    setOutcomeStatus('বাচ্চা প্রসব সম্পন্ন');
    setKidsCount('2');
    setOutcomeNotes(rec.notes);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const mother = goats.find((g) => g.id === motherId);
    if (!mother || !sireName.trim()) return;
    setSaving(true);
    try {
      const newRecordId = await onAddBreeding({
        motherId: mother.id,
        motherName: `${mother.name} (${mother.tagNumber})`,
        sireName: sireName.trim(),
        matingDate,
        expectedBirthDate: calculatedDueDate,
        notes: notes.trim(),
      });
      if (newRecordId && draftAlarm.enabled) {
        saveRecordAlarm(newRecordId, draftAlarm, scopeKey);
      }
      setDraftAlarm({ ...DEFAULT_KIDDING_ALARM_SETTINGS });
      setAddOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outcomeTarget) return;
    setSaving(true);
    try {
      await onCompleteBreeding(outcomeTarget.id, outcomeTarget.status, {
        status: outcomeStatus,
        kidsCount: outcomeStatus === 'ব্যর্থ' ? 0 : Math.max(0, Number(kidsCount) || 0),
        notes: outcomeNotes.trim(),
      });
      setOutcomeTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const activeCount = breedingRecords.filter(
    (b) => b.status === 'গর্ভধারণ চলছে'
  ).length;
  const totalKids = breedingRecords.reduce((sum, b) => sum + (b.kidsCount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-[#17201A]">
            প্রজনন ও বাচ্চা প্রসব
          </h1>
          <p className="text-xs sm:text-sm text-[#556358]">
            চলমান গর্ভধারণ {toBn(activeCount)}টি · মোট জন্ম নেওয়া বাচ্চা {toBn(totalKids)}টি
          </p>
        </div>

        <button
          type="button"
          disabled={goats.length === 0}
          onClick={openNewSheet}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>প্রজনন তথ্য যোগ করুন</span>
        </button>
      </div>

      {/* Breeding List */}
      {breedingRecords.length === 0 ? (
        <div className="bg-white border border-[#E3E7DF] rounded-2xl p-8 text-center space-y-2">
          <Baby className="w-7 h-7 text-[#556358] mx-auto" />
          <p className="text-base font-semibold text-[#17201A]">
            এখনো কোনো প্রজনন তথ্য নেই
          </p>
          <p className="text-sm text-[#556358]">
            {goats.length === 0
              ? 'প্রথমে পালের তালিকায় মা ছাগল যোগ করুন, তারপর প্রজননের তারিখ নথিভুক্ত করুন।'
              : 'প্রজননের তারিখ দিলে ১৫০ দিনের হিসাব অনুযায়ী সম্ভাব্য প্রসবের দিন স্বয়ংক্রিয়ভাবে দেখাবে।'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {breedingRecords.map((rec) => {
            const isActive = rec.status === 'গর্ভধারণ চলছে';
            const recAlarm = alarmMap[rec.id];
            const isRecAlarmOn = Boolean(recAlarm?.enabled);
            const rem = daysBetweenIso(today, rec.expectedBirthDate);
            const elapsed = Math.min(150, Math.max(0, 150 - rem));
            const pct = Math.min(100, Math.max(5, Math.round((elapsed / 150) * 100)));

            return (
              <div
                key={rec.id}
                className="bg-white border border-[#E3E7DF] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectGoat(rec.motherId)}
                        className="text-base font-bold text-[#17201A] hover:text-[#166534] hover:underline truncate block text-left cursor-pointer"
                      >
                        মা: {rec.motherName}
                      </button>
                      <p className="text-xs text-[#556358] mt-0.5 truncate">
                        পাঁঠা: {rec.sireName} · প্রজনন: {formatBnDate(rec.matingDate)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        rec.status === 'গর্ভধারণ চলছে'
                          ? 'text-amber-800'
                          : rec.status === 'বাচ্চা প্রসব সম্পন্ন'
                            ? 'text-[#166534]'
                            : 'text-red-700'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>

                  {isActive ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#4F5B52]">
                          সম্ভাব্য প্রসব: {formatBnDate(rec.expectedBirthDate)}
                        </span>
                        <span className="font-semibold text-[#17201A] tabular-nums">
                          {rem > 0
                            ? `বাকি ${toBn(rem)} দিন`
                            : rem === 0
                              ? 'আজই সম্ভাব্য দিন'
                              : `${toBn(Math.abs(rem))} দিন অতিক্রান্ত`}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#EEF1EA] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#166534] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {isRecAlarmOn && recAlarm && (
                        <p className="text-[11px] font-medium text-amber-800 flex items-center gap-1.5 pt-0.5 tabular-nums">
                          <AlarmClock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            অ্যালার্ম:{' '}
                            {formatBnDate(
                              addDaysIso(
                                rec.expectedBirthDate,
                                -recAlarm.daysBefore
                              )
                            )}{' '}
                            ({toBn(recAlarm.daysBefore)} দিন আগে)
                          </span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs font-medium text-[#17201A]">
                      <CheckCircle2 className="w-4 h-4 text-[#166534]" />
                      <span>
                        {rec.status === 'বাচ্চা প্রসব সম্পন্ন'
                          ? `মোট ${toBn(rec.kidsCount)}টি সুস্থ বাচ্চা প্রসব হয়েছে`
                          : 'গর্ভধারণ সফল হয়নি'}
                      </span>
                    </div>
                  )}

                  {rec.notes && (
                    <p className="text-xs text-[#556358] leading-relaxed">
                      {rec.notes}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EEF1EA] flex items-center justify-between gap-2">
                  {isActive ? (
                    <button
                      type="button"
                      onClick={() => openOutcomeSheet(rec)}
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs font-bold transition-colors cursor-pointer"
                    >
                      বাচ্চা প্রসব সম্পন্ন লিখুন
                    </button>
                  ) : (
                    <span className="text-xs text-[#6A756D]">রেকর্ড চূড়ান্ত</span>
                  )}

                  <div className="flex items-center gap-1 shrink-0">
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setAlarmIsDraft(false);
                          setAlarmFocusRecord(rec);
                          setAlarmOpen(true);
                        }}
                        aria-label="বাচ্চা প্রসব অ্যালার্ম সেট করুন"
                        title={
                          isRecAlarmOn && recAlarm
                            ? `অ্যালার্ম চালু (প্রসবের ${toBn(recAlarm.daysBefore)} দিন আগে)`
                            : 'বাচ্চা প্রসব অ্যালার্ম সেট করুন'
                        }
                        className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isRecAlarmOn
                            ? 'bg-[#FEF3C7] border-amber-300 text-amber-800 hover:bg-amber-100'
                            : 'bg-[#FAFBF9] border-[#D4DBD0] text-[#166534] hover:bg-[#ECFDF3]'
                        }`}
                      >
                        <AlarmClock className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteBreeding(rec.id)}
                      aria-label="প্রজনন রেকর্ড মুছুন"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7D8A80] hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Breeding Sheet */}
      <BottomSheet
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setSireScanOpen(false);
        }}
        title="প্রজনন তথ্য যোগ করুন"
        subtitle="ছাগলের গর্ভধারণ সময়কাল গড়ে ১৫০ দিন"
        headerRight={
          <button
            type="button"
            onClick={() => {
              const mother = goats.find((g) => g.id === motherId);
              setAlarmIsDraft(true);
              setAlarmFocusRecord(
                mother
                  ? {
                      id: `draft_${mother.id}`,
                      ownerId: scopeKey,
                      motherId: mother.id,
                      motherName: `${mother.name} (${mother.tagNumber})`,
                      sireName: sireName.trim() || 'পাঁঠা',
                      matingDate,
                      expectedBirthDate: calculatedDueDate,
                      status: 'গর্ভধারণ চলছে',
                      kidsCount: 0,
                      notes: notes.trim(),
                    }
                  : null
              );
              setAlarmOpen(true);
            }}
            aria-label="বাচ্চা প্রসব অ্যালার্ম সেট করুন"
            title={
              draftAlarm.enabled
                ? `অ্যালার্ম চালু (প্রসবের ${toBn(draftAlarm.daysBefore)} দিন আগে)`
                : 'বাচ্চা প্রসব অ্যালার্ম সেট করুন'
            }
            className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              draftAlarm.enabled
                ? 'bg-[#FEF3C7] border-amber-300 text-amber-800 hover:bg-amber-100'
                : 'bg-[#FAFBF9] border-[#D4DBD0] text-[#166534] hover:bg-[#ECFDF3]'
            }`}
          >
            <AlarmClock className="w-4 h-4" />
          </button>
        }
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              মা ছাগী নির্বাচন করুন *
            </label>
            <select
              required
              value={motherId}
              onChange={(e) => setMotherId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
            >
              {femaleGoats.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.tagNumber}) — {g.breed}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              পাঁঠার নাম / ট্যাগ *
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                maxLength={60}
                value={sireName}
                onChange={(e) => setSireName(e.target.value)}
                placeholder="যেমন: কালো মানিক (BG-101)"
                className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
              <button
                type="button"
                onClick={() => setSireScanOpen(true)}
                aria-label="পাঁঠার QR কোড স্ক্যান করুন"
                title="পাঁঠার QR স্ক্যান করুন"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                প্রজননের তারিখ *
              </label>
              <input
                type="date"
                required
                value={matingDate}
                onChange={(e) => setMatingDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                সম্ভাব্য প্রসব (১৫০ দিন)
              </label>
              <div className="min-h-[44px] px-3 py-2 rounded-xl bg-[#F3F5F0] border border-[#E3E7DF] text-sm font-semibold text-[#166534] flex items-center">
                {formatBnDate(calculatedDueDate)}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              নোট
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="প্রজনন ও গর্ভকালীন বিশেষ যত্নের নোট..."
              className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'প্রজনন তথ্য সংরক্ষণ করুন'}
          </button>
        </form>
      </BottomSheet>

      {/* Record Outcome Sheet */}
      <BottomSheet
        open={Boolean(outcomeTarget)}
        onClose={() => setOutcomeTarget(null)}
        title="প্রসব ফলাফল নথিভুক্ত করুন"
        subtitle={outcomeTarget ? outcomeTarget.motherName : ''}
      >
        <form onSubmit={handleSaveOutcome} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              ফলাফল
            </label>
            <select
              value={outcomeStatus}
              onChange={(e) => setOutcomeStatus(e.target.value as BreedingStatus)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
            >
              <option value="বাচ্চা প্রসব সম্পন্ন">বাচ্চা প্রসব সম্পন্ন</option>
              <option value="ব্যর্থ">গর্ভধারণ ব্যর্থ</option>
            </select>
          </div>

          {outcomeStatus === 'বাচ্চা প্রসব সম্পন্ন' && (
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                জন্ম নেওয়া বাচ্চার সংখ্যা
              </label>
              <input
                type="number"
                min="0"
                max="10"
                required
                value={kidsCount}
                onChange={(e) => setKidsCount(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              নোট
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={outcomeNotes}
              onChange={(e) => setOutcomeNotes(e.target.value)}
              placeholder="বাচ্চার ওজন বা মা ছাগলের অবস্থা লিখুন..."
              className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'চূড়ান্ত ফলাফল সংরক্ষণ করুন'}
          </button>
        </form>
      </BottomSheet>

      {/* Sire QR Scanner Sheet */}
      <QrScannerSheet
        open={sireScanOpen}
        goats={goats}
        title="QR স্ক্যান"
        subtitle="পাঁঠার QR কোড স্ক্যান করুন"
        onClose={() => setSireScanOpen(false)}
        onGoatMatched={(matchedGoat) => {
          setSireName(
            `${matchedGoat.name} (${matchedGoat.tagNumber})`.slice(0, 60)
          );
          setSireScanOpen(false);
        }}
      />
      {/* Kidding Reminder Alarm Settings Sheet */}
      <KiddingAlarmSheet
        open={alarmOpen}
        onClose={() => {
          setAlarmOpen(false);
          setAlarmFocusRecord(null);
          setAlarmIsDraft(false);
        }}
        record={alarmFocusRecord}
        scopeKey={scopeKey}
        draftSettings={alarmIsDraft ? draftAlarm : undefined}
        onDraftChange={alarmIsDraft ? setDraftAlarm : undefined}
        onSaved={(recordId, saved) => {
          setAlarmMap((prev) => ({ ...prev, [recordId]: saved }));
        }}
      />
    </div>
  );
}
