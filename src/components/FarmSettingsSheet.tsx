import React, { useEffect, useState } from 'react';
import { LogOut, Sparkles } from 'lucide-react';
import type { FarmProfile } from '../types';
import { FARM_IMAGES } from '../utils/bengali';
import { BottomSheet } from './BottomSheet';

interface FarmSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  profile: FarmProfile | null;
  userEmail: string | null;
  userPhone: string | null;
  userName: string | null;
  isAnonymous: boolean;
  hasGoats: boolean;
  onSaveProfile: (payload: {
    farmName: string;
    location: string;
    targetHerdSize: number;
  }) => Promise<void>;
  onSeedSample: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function FarmSettingsSheet({
  open,
  onClose,
  profile,
  userEmail,
  userPhone,
  userName,
  isAnonymous,
  hasGoats,
  onSaveProfile,
  onSeedSample,
  onSignOut,
}: FarmSettingsSheetProps) {
  const [farmName, setFarmName] = useState('');
  const [location, setLocation] = useState('');
  const [targetHerdSize, setTargetHerdSize] = useState('25');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFarmName(profile?.farmName || 'সবুজ বাংলা ছাগল খামার');
      setLocation(profile?.location || 'বাংলাদেশ');
      setTargetHerdSize(String(profile?.targetHerdSize || 25));
    }
  }, [open, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        farmName: farmName.trim() || 'আমার ছাগল খামার',
        location: location.trim(),
        targetHerdSize: Math.max(1, Number(targetHerdSize) || 25),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const identitySubtitle = isAnonymous
    ? 'অতিথি মোড (Guest)'
    : userEmail || userPhone || '';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="খামার ও অ্যাকাউন্ট সেটিংস"
      subtitle={identitySubtitle}
    >
      <div className="space-y-5">
        {/* Farmer Identity Row */}
        <div className="flex items-center gap-3.5 pb-4 border-b border-[#EEF1EA]">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#EEF1EA] border border-[#E3E7DF] shrink-0">
            <img
              src={FARM_IMAGES.farmerAvatar}
              alt={userName || 'খামারি'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#17201A] truncate">
              {isAnonymous
                ? 'অতিথি ব্যবহারকারী'
                : userName || userPhone || 'খামার ব্যবস্থাপক'}
            </p>
            <p className="text-xs text-[#556358] truncate">{identitySubtitle}</p>
          </div>
        </div>

        {/* Profile Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
              খামারের নাম *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={farmName}
              onChange={(e) => setFarmName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                এলাকা / ঠিকানা
              </label>
              <input
                type="text"
                maxLength={120}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                ছাগলের লক্ষ্যমাত্রা
              </label>
              <input
                type="number"
                min="1"
                max="10000"
                required
                value={targetHerdSize}
                onChange={(e) => setTargetHerdSize(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'তথ্য সংরক্ষণ করুন'}
          </button>
        </form>

        {/* Optional Seed Sample Data if herd is empty */}
        {!hasGoats && (
          <button
            type="button"
            onClick={async () => {
              await onSeedSample();
              onClose();
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#F1F4EE] text-xs font-semibold text-[#17201A] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#166534]" />
            <span>নমুনা খামার তথ্য যোগ করুন</span>
          </button>
        )}

        {/* Sign Out */}
        <div className="pt-3 border-t border-[#EEF1EA]">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isAnonymous ? 'অতিথি সেশন শেষ করুন' : 'লগআউট করুন'}</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
