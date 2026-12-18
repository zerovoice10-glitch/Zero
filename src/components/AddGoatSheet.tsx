import React, { useEffect, useState } from 'react';
import { ScanLine } from 'lucide-react';
import {
  GOAT_BREEDS,
  GOAT_GENDERS,
  GOAT_STATUSES,
  type Goat,
  type GoatBreed,
  type GoatGender,
  type GoatStatus,
} from '../types';
import { getTodayIso } from '../utils/bengali';
import { BottomSheet } from './BottomSheet';
import { QrScannerSheet } from './QrScannerSheet';

export interface AddGoatPayload {
  tagNumber: string;
  name: string;
  breed: GoatBreed;
  gender: GoatGender;
  birthDate: string;
  weightKg: number;
  status: GoatStatus;
  motherTag: string;
  fatherTag?: string;
  notes: string;
}

interface AddGoatSheetProps {
  open: boolean;
  goats: Goat[];
  onClose: () => void;
  onAddGoat: (payload: AddGoatPayload) => Promise<void>;
}

export function AddGoatSheet({
  open,
  goats,
  onClose,
  onAddGoat,
}: AddGoatSheetProps) {
  const [saving, setSaving] = useState(false);
  const [tagNumber, setTagNumber] = useState('');
  const [name, setName] = useState('');
  const [breed, setBreed] = useState<GoatBreed>('ব্ল্যাক বেঙ্গল');
  const [gender, setGender] = useState<GoatGender>('ছাগী');
  const [birthDate, setBirthDate] = useState(getTodayIso());
  const [weightKg, setWeightKg] = useState('18');
  const [status, setStatus] = useState<GoatStatus>('সুস্থ');
  const [motherTag, setMotherTag] = useState('');
  const [fatherTag, setFatherTag] = useState('');
  const [notes, setNotes] = useState('');
  const [scanTarget, setScanTarget] = useState<'mother' | 'father' | null>(null);

  useEffect(() => {
    if (!open) {
      setScanTarget(null);
      return;
    }
    setTagNumber(`GT-${Math.floor(100 + Math.random() * 900)}`);
    setName('');
    setBreed('ব্ল্যাক বেঙ্গল');
    setGender('ছাগী');
    setBirthDate(getTodayIso());
    setWeightKg('18');
    setStatus('সুস্থ');
    setMotherTag('');
    setFatherTag('');
    setNotes('');
    setScanTarget(null);
  }, [open]);

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagNumber.trim() || !name.trim()) return;
    setSaving(true);
    try {
      await onAddGoat({
        tagNumber: tagNumber.trim(),
        name: name.trim(),
        breed,
        gender,
        birthDate,
        weightKg: Number(weightKg) || 1,
        status,
        motherTag: motherTag.trim(),
        fatherTag: fatherTag.trim(),
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title="নতুন ছাগল যোগ করুন"
        subtitle="খামারের পালের তালিকায় নতুন ছাগল নিবন্ধন"
      >
      <form id="add-goat-form" onSubmit={handleSaveNew} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              ট্যাগ নম্বর *
            </label>
            <input
              type="text"
              required
              maxLength={30}
              value={tagNumber}
              onChange={(e) => setTagNumber(e.target.value)}
              placeholder="যেমন: BG-105"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              নাম *
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: কাজল"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              জাত
            </label>
            <select
              value={breed}
              onChange={(e) => setBreed(e.target.value as GoatBreed)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
            >
              {GOAT_BREEDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              লিঙ্গ
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as GoatGender)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
            >
              {GOAT_GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              জন্ম তারিখ
            </label>
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              ওজন (কেজি)
            </label>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="250"
              required
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
            বর্তমান অবস্থা
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as GoatStatus)}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm"
          >
            {GOAT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              মায়ের ট্যাগ (ঐচ্ছিক)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={30}
                value={motherTag}
                onChange={(e) => setMotherTag(e.target.value)}
                placeholder="যেমন: BG-009"
                className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)]"
              />
              <button
                type="button"
                onClick={() => setScanTarget('mother')}
                aria-label="মায়ের ট্যাগ QR স্ক্যান করুন"
                title="মায়ের QR স্ক্যান করুন"
                className="min-h-[44px] min-w-[40px] rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              পিতার ট্যাগ (ঐচ্ছিক)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                maxLength={30}
                value={fatherTag}
                onChange={(e) => setFatherTag(e.target.value)}
                placeholder="যেমন: BG-101"
                className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)]"
              />
              <button
                type="button"
                onClick={() => setScanTarget('father')}
                aria-label="পিতার ট্যাগ QR স্ক্যান করুন"
                title="পিতার QR স্ক্যান করুন"
                className="min-h-[44px] min-w-[40px] rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ScanLine className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
            বিশেষ নোট
          </label>
          <textarea
            rows={2}
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="রোগবালাই, খাবার বা দুধের পরিমাণ সম্পর্কে নোট..."
            className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? 'সংরক্ষণ করা হচ্ছে...' : 'ছাগল সংরক্ষণ করুন'}
        </button>
      </form>
      </BottomSheet>

      <QrScannerSheet
        open={scanTarget !== null}
        goats={goats}
        title="QR স্ক্যান"
        subtitle={
          scanTarget === 'mother'
            ? 'মায়ের QR কোড স্ক্যান করুন'
            : scanTarget === 'father'
              ? 'পিতার QR কোড স্ক্যান করুন'
              : undefined
        }
        onClose={() => setScanTarget(null)}
        onGoatMatched={(matchedGoat) => {
          if (scanTarget === 'mother') {
            setMotherTag(matchedGoat.tagNumber);
          } else if (scanTarget === 'father') {
            setFatherTag(matchedGoat.tagNumber);
          }
          setScanTarget(null);
        }}
      />
    </>
  );
}
