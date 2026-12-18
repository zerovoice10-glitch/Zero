import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  ArrowRight,
  Baby,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  HeartPulse,
  Loader2,
  Plus,
  QrCode,
  Scale,
  ScanLine,
  Sprout,
  Syringe,
  Trash2,
  Users,
} from 'lucide-react';
import {
  GOAT_BREEDS,
  GOAT_GENDERS,
  GOAT_STATUSES,
  HEALTH_RECORD_TYPES,
  type BreedingRecord,
  type BreedingStatus,
  type Goat,
  type GoatBreed,
  type GoatGender,
  type GoatStatus,
  type HealthRecord,
  type HealthRecordType,
} from '../types';
import {
  addDaysIso,
  calculateAgeLabel,
  daysBetweenIso,
  extractDateValue,
  formatBdt,
  formatBnDate,
  formatBnDateTime,
  formatBnLastUpdated,
  getGoatImage,
  getRecordedWeightUpdatedAt,
  getTodayIso,
  toBn,
} from '../utils/bengali';
import { compressGoatPhoto } from '../utils/image';
import {
  DEFAULT_KIDDING_ALARM_SETTINGS,
  KIDDING_ALARM_EVENT,
  loadAllRecordAlarms,
  saveRecordAlarm,
  type KiddingAlarmSettings,
} from '../utils/kiddingAlarm';
import { BottomSheet } from './BottomSheet';
import { GoatQrSheet } from './GoatQrSheet';
import { KiddingAlarmSheet } from './KiddingAlarmSheet';
import { QrScannerSheet } from './QrScannerSheet';

interface GoatProfileViewProps {
  goat: Goat;
  allGoats: Goat[];
  farmName?: string;
  healthRecords: HealthRecord[];
  breedingRecords: BreedingRecord[];
  onBack: () => void;
  onSelectGoat: (goatId: string) => void;
  onUpdateGoat: (
    goatId: string,
    currentStatus: GoatStatus,
    payload: {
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
  ) => Promise<void>;
  onUpdateGoatPhoto: (goatId: string, photoUrl: string) => Promise<void>;
  onDeleteGoat: (goatId: string) => Promise<void>;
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
}

export function GoatProfileView({
  goat,
  allGoats,
  farmName,
  healthRecords,
  breedingRecords,
  onBack,
  onSelectGoat,
  onUpdateGoat,
  onUpdateGoatPhoto,
  onDeleteGoat,
  onAddHealthRecord,
  onToggleHealthRecord,
  onDeleteHealthRecord,
  onAddBreeding,
  onCompleteBreeding,
  onDeleteBreeding,
}: GoatProfileViewProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [qrSheetOpen, setQrSheetOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [breedingOpen, setBreedingOpen] = useState(false);
  const [alarmOpen, setAlarmOpen] = useState(false);
  const [alarmIsDraft, setAlarmIsDraft] = useState(false);
  const [alarmFocusRecord, setAlarmFocusRecord] =
    useState<BreedingRecord | null>(null);
  const [alarmMap, setAlarmMap] = useState<Record<string, KiddingAlarmSettings>>(
    () => loadAllRecordAlarms(goat.ownerId)
  );
  const [draftAlarm, setDraftAlarm] = useState<KiddingAlarmSettings>(() => ({
    ...DEFAULT_KIDDING_ALARM_SETTINGS,
  }));
  const [outcomeTarget, setOutcomeTarget] = useState<BreedingRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit form state
  const [tagNumber, setTagNumber] = useState(goat.tagNumber);
  const [name, setName] = useState(goat.name);
  const [breed, setBreed] = useState<GoatBreed>(goat.breed);
  const [gender, setGender] = useState<GoatGender>(goat.gender);
  const [birthDate, setBirthDate] = useState(goat.birthDate);
  const [weightKg, setWeightKg] = useState(String(goat.weightKg));
  const [status, setStatus] = useState<GoatStatus>(goat.status);
  const [motherTag, setMotherTag] = useState(goat.motherTag);
  const [fatherTag, setFatherTag] = useState(goat.fatherTag || '');
  const [notes, setNotes] = useState(goat.notes);

  // Health form state
  const [recordType, setRecordType] = useState<HealthRecordType>('টিকা');
  const [healthTitle, setHealthTitle] = useState('');
  const [healthDate, setHealthDate] = useState(getTodayIso());
  const [nextDueDate, setNextDueDate] = useState(addDaysIso(getTodayIso(), 90));
  const [completed, setCompleted] = useState(false);
  const [costBdt, setCostBdt] = useState('150');
  const [healthNotes, setHealthNotes] = useState('');

  // Breeding form state
  const [sireName, setSireName] = useState('');
  const [matingDate, setMatingDate] = useState(getTodayIso());
  const [breedingNotes, setBreedingNotes] = useState('');

  // Breeding outcome state
  const [outcomeStatus, setOutcomeStatus] =
    useState<BreedingStatus>('বাচ্চা প্রসব সম্পন্ন');
  const [kidsCount, setKidsCount] = useState('2');
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [parentScanTarget, setParentScanTarget] = useState<
    'mother' | 'father' | 'sire' | null
  >(null);

  const today = getTodayIso();
  const imgSrc = heroImgFailed ? null : getGoatImage(goat);

  useEffect(() => {
    setHeroImgFailed(false);
    setPhotoError(null);
  }, [goat.id, goat.photoUrl, goat.breed]);

  useEffect(() => {
    const syncAlarm = () => setAlarmMap(loadAllRecordAlarms(goat.ownerId));
    syncAlarm();
    window.addEventListener(KIDDING_ALARM_EVENT, syncAlarm);
    return () => window.removeEventListener(KIDDING_ALARM_EVENT, syncAlarm);
  }, [goat.ownerId]);

  const handlePhotoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const compressedDataUrl = await compressGoatPhoto(file);
      await onUpdateGoatPhoto(goat.id, compressedDataUrl);
      setHeroImgFailed(false);
    } catch (err) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'ছবি আপলোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const { prevGoat, nextGoat, currentIndex } = useMemo(() => {
    const idx = allGoats.findIndex((g) => g.id === goat.id);
    return {
      currentIndex: idx,
      prevGoat: idx > 0 ? allGoats[idx - 1] : null,
      nextGoat: idx >= 0 && idx < allGoats.length - 1 ? allGoats[idx + 1] : null,
    };
  }, [allGoats, goat.id]);

  const motherGoat = useMemo(() => {
    if (!goat.motherTag.trim()) return null;
    const normalized = goat.motherTag.trim().toLowerCase();
    return (
      allGoats.find(
        (g) => g.id !== goat.id && g.tagNumber.trim().toLowerCase() === normalized
      ) || null
    );
  }, [allGoats, goat.id, goat.motherTag]);

  const fatherGoat = useMemo(() => {
    const fTag = (goat.fatherTag || '').trim();
    if (!fTag) return null;
    const normalized = fTag.toLowerCase();
    return (
      allGoats.find(
        (g) => g.id !== goat.id && g.tagNumber.trim().toLowerCase() === normalized
      ) || null
    );
  }, [allGoats, goat.id, goat.fatherTag]);

  const canHaveOffspring = goat.gender === 'ছাগী' || goat.gender === 'পাঁঠা';

  const goatBreeding = useMemo(() => {
    if (goat.gender === 'পাঁঠা') {
      const tagLower = goat.tagNumber.toLowerCase();
      const nameLower = goat.name.toLowerCase();
      return breedingRecords.filter(
        (b) =>
          b.motherId === goat.id ||
          b.sireName.toLowerCase().includes(tagLower) ||
          b.sireName.toLowerCase().includes(nameLower)
      );
    }
    return breedingRecords.filter((b) => b.motherId === goat.id);
  }, [breedingRecords, goat.gender, goat.id, goat.name, goat.tagNumber]);

  const offspringGoats = useMemo(() => {
    if (!canHaveOffspring) return [];
    const myTag = goat.tagNumber.trim().toLowerCase();

    if (goat.gender === 'ছাগী') {
      if (!myTag) return [];
      return allGoats.filter(
        (g) => g.id !== goat.id && g.motherTag.trim().toLowerCase() === myTag
      );
    }

    // For পাঁঠা: match direct fatherTag link or kids born to mothers from this buck's completed breedings
    const completedBreedings = goatBreeding.filter(
      (b) => b.status === 'বাচ্চা প্রসব সম্পন্ন'
    );
    const motherTagById = new Map(
      allGoats.map((g) => [g.id, g.tagNumber.trim().toLowerCase()])
    );

    return allGoats.filter((g) => {
      if (g.id === goat.id) return false;
      const gFatherTag = (g.fatherTag || '').trim().toLowerCase();
      if (myTag && gFatherTag === myTag) return true;

      const gMotherTag = g.motherTag.trim().toLowerCase();
      if (!gMotherTag) return false;

      return completedBreedings.some((b) => {
        const mTag = motherTagById.get(b.motherId);
        if (!mTag || mTag !== gMotherTag) return false;
        const diff = Math.abs(daysBetweenIso(b.expectedBirthDate, g.birthDate));
        return diff <= 25;
      });
    });
  }, [allGoats, canHaveOffspring, goat.gender, goat.id, goat.tagNumber, goatBreeding]);

  const goatHealth = useMemo(
    () => healthRecords.filter((h) => h.goatId === goat.id),
    [healthRecords, goat.id]
  );

  const totalMedicalCost = useMemo(
    () => goatHealth.reduce((sum, h) => sum + (h.costBdt || 0), 0),
    [goatHealth]
  );

  const pendingHealth = useMemo(
    () => goatHealth.filter((h) => !h.completed),
    [goatHealth]
  );

  const completedHealthCount = goatHealth.length - pendingHealth.length;

  const latestCompletedVaccine = useMemo(() => {
    const vaccines = goatHealth.filter(
      (h) => h.completed && h.recordType === 'টিকা'
    );
    if (vaccines.length === 0) return null;
    return [...vaccines].sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      const aTime =
        extractDateValue(a.updatedAt)?.getTime() ??
        extractDateValue(a.createdAt)?.getTime() ??
        0;
      const bTime =
        extractDateValue(b.updatedAt)?.getTime() ??
        extractDateValue(b.createdAt)?.getTime() ??
        0;
      return bTime - aTime;
    })[0];
  }, [goatHealth]);

  const lastVaccineText = useMemo(() => {
    if (!latestCompletedVaccine) {
      return 'সর্বশেষ টিকা: দেওয়া হয়নি';
    }
    const todayIso = getTodayIso();
    if (latestCompletedVaccine.date === todayIso) {
      const updated =
        extractDateValue(latestCompletedVaccine.updatedAt) ??
        extractDateValue(latestCompletedVaccine.createdAt);
      const now = new Date();
      if (
        updated &&
        updated.getFullYear() === now.getFullYear() &&
        updated.getMonth() === now.getMonth() &&
        updated.getDate() === now.getDate()
      ) {
        return `সর্বশেষ টিকা: ${formatBnLastUpdated(updated)}`;
      }
      return 'সর্বশেষ টিকা: আজ';
    }
    return `সর্বশেষ টিকা: ${formatBnDate(latestCompletedVaccine.date)}`;
  }, [latestCompletedVaccine]);

  const activePregnancy = useMemo(
    () =>
      goatBreeding.find(
        (b) => b.motherId === goat.id && b.status === 'গর্ভধারণ চলছে'
      ) || null,
    [goatBreeding, goat.id]
  );

  const totalKidsProduced = useMemo(
    () =>
      goatBreeding
        .filter((b) => b.status === 'বাচ্চা প্রসব সম্পন্ন')
        .reduce((sum, b) => sum + (b.kidsCount || 0), 0),
    [goatBreeding]
  );

  const bucks = useMemo(
    () => allGoats.filter((g) => g.gender === 'পাঁঠা' && g.status !== 'মৃত'),
    [allGoats]
  );

  const openEdit = () => {
    setTagNumber(goat.tagNumber);
    setName(goat.name);
    setBreed(goat.breed);
    setGender(goat.gender);
    setBirthDate(goat.birthDate);
    setWeightKg(String(goat.weightKg));
    setStatus(goat.status);
    setMotherTag(goat.motherTag);
    setFatherTag(goat.fatherTag || '');
    setNotes(goat.notes);
    setConfirmDelete(false);
    setEditOpen(true);
  };

  const openHealth = () => {
    setRecordType('টিকা');
    setHealthTitle('');
    setHealthDate(today);
    setNextDueDate(addDaysIso(today, 90));
    setCompleted(false);
    setCostBdt('150');
    setHealthNotes('');
    setHealthOpen(true);
  };

  const openBreeding = () => {
    setSireName(
      bucks[0] ? `${bucks[0].name} (${bucks[0].tagNumber})` : 'খামারের পাঁঠা'
    );
    setMatingDate(today);
    setBreedingNotes('');
    setDraftAlarm({ ...DEFAULT_KIDDING_ALARM_SETTINGS });
    setBreedingOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagNumber.trim() || !name.trim()) return;
    setSaving(true);
    try {
      await onUpdateGoat(goat.id, goat.status, {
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
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await onDeleteGoat(goat.id);
      setEditOpen(false);
      onBack();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHealth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthTitle.trim()) return;
    setSaving(true);
    try {
      await onAddHealthRecord({
        goatId: goat.id,
        goatName: goat.name,
        goatTag: goat.tagNumber,
        recordType,
        title: healthTitle.trim(),
        date: healthDate,
        nextDueDate,
        completed,
        costBdt: Number(costBdt) || 0,
        notes: healthNotes.trim(),
      });
      setHealthOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBreeding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sireName.trim()) return;
    setSaving(true);
    try {
      const newRecordId = await onAddBreeding({
        motherId: goat.id,
        motherName: `${goat.name} (${goat.tagNumber})`,
        sireName: sireName.trim(),
        matingDate,
        expectedBirthDate: addDaysIso(matingDate, 150),
        notes: breedingNotes.trim(),
      });
      if (newRecordId && draftAlarm.enabled) {
        saveRecordAlarm(newRecordId, draftAlarm, goat.ownerId);
      }
      setDraftAlarm({ ...DEFAULT_KIDDING_ALARM_SETTINGS });
      setBreedingOpen(false);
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
        kidsCount:
          outcomeStatus === 'ব্যর্থ' ? 0 : Math.max(0, Number(kidsCount) || 0),
        notes: outcomeNotes.trim(),
      });
      setOutcomeTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const statusColor =
    goat.status === 'অসুস্থ'
      ? 'text-red-700'
      : goat.status === 'গর্ভবতী'
        ? 'text-amber-800'
        : goat.status === 'বিক্রিত' || goat.status === 'মৃত'
          ? 'text-[#6A756D]'
          : 'text-[#166534]';

  // Active gestation progress ring calculations (Motif Propagation with OverviewTab)
  const gestationMetrics = useMemo(() => {
    if (!activePregnancy) return null;
    const rem = daysBetweenIso(today, activePregnancy.expectedBirthDate);
    const elapsed = Math.min(150, Math.max(0, 150 - rem));
    const pct = Math.min(100, Math.max(4, Math.round((elapsed / 150) * 100)));
    const radius = 26;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference - (pct / 100) * circumference;
    return { rem, elapsed, pct, radius, circumference, dashOffset };
  }, [activePregnancy, today]);

  const findLinkedPartner = (rec: BreedingRecord): Goat | null => {
    if (goat.gender === 'পাঁঠা') {
      return allGoats.find((g) => g.id === rec.motherId) || null;
    }
    const lower = rec.sireName.toLowerCase();
    return (
      allGoats.find(
        (g) =>
          g.id !== goat.id &&
          (lower.includes(g.tagNumber.toLowerCase()) ||
            lower.includes(g.name.toLowerCase()))
      ) || null
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Profile Bar: Back + Prev/Next Switcher + Edit */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 py-2 -ml-2 rounded-xl text-sm font-semibold text-[#17201A] hover:bg-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>ফিরুন</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {allGoats.length > 1 && (
            <div className="hidden sm:flex items-center bg-white border border-[#E3E7DF] rounded-xl p-0.5">
              <button
                type="button"
                disabled={!prevGoat}
                onClick={() => prevGoat && onSelectGoat(prevGoat.id)}
                aria-label="আগের ছাগল"
                title={prevGoat ? `${prevGoat.name} (${prevGoat.tagNumber})` : ''}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#3C4B40] hover:bg-[#F3F5F0] disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-medium text-[#556358] tabular-nums whitespace-nowrap">
                {toBn(currentIndex + 1)} / {toBn(allGoats.length)}
              </span>
              <button
                type="button"
                disabled={!nextGoat}
                onClick={() => nextGoat && onSelectGoat(nextGoat.id)}
                aria-label="পরের ছাগল"
                title={nextGoat ? `${nextGoat.name} (${nextGoat.tagNumber})` : ''}
                className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-[#3C4B40] hover:bg-[#F3F5F0] disabled:opacity-35 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setFamilyOpen(true)}
            aria-label="বংশপরিচয় ও পরিবার"
            title="বংশপরিচয় ও পরিবার"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Users className="w-4 h-4 text-[#166534] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setQrSheetOpen(true)}
            aria-label="QR কোড দেখুন"
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-sm font-semibold text-[#17201A] inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-4 h-4 text-[#166534] shrink-0" />
            <span className="hidden xs:inline sm:inline">QR</span>
          </button>

          <button
            type="button"
            onClick={openEdit}
            aria-label="সম্পাদনা"
            title="সম্পাদনা"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Edit3 className="w-4 h-4 text-[#166534] shrink-0" />
          </button>
        </div>
      </div>

      {/* Editorial Hero Portrait & Spec Dossier */}
      <section className="bg-white border border-[#E3E7DF] rounded-3xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          {/* Portrait Showcase Column */}
          <div className="md:col-span-5 relative bg-[#1D2D21] min-h-[250px] sm:min-h-[290px] md:min-h-[340px] flex flex-col justify-between overflow-hidden">
            {imgSrc ? (
              <>
                <img
                  src={imgSrc}
                  alt={`${goat.breed} — ${goat.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/15 to-black/85" />
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#1C2D21] via-[#243B2B] to-[#132017] flex items-center justify-center">
                <Sprout className="w-20 h-20 text-emerald-300/25" />
              </div>
            )}

            <div className="relative z-10 w-full p-5 sm:p-6 flex items-start justify-between gap-3 text-white">
              <div className="min-w-0">
                <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-bold text-white leading-snug truncate">
                  {goat.name}
                </h1>
                {photoError && (
                  <p className="mt-1 text-[11px] font-medium text-red-200 leading-snug">
                    {photoError}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                aria-label="ছাগলের নিজস্ব ছবি আপলোড করুন"
                title="নিজস্ব ছবি আপলোড করুন"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-60"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                className="hidden"
              />
            </div>

            <div className="relative z-10 w-full p-5 sm:p-6 flex items-end justify-between gap-3 text-white">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11px] font-medium text-emerald-200 tracking-wide">
                  কানের ট্যাগ নম্বর
                </p>
                <p className="font-[var(--font-mono)] text-xl sm:text-2xl font-bold tracking-tight truncate">
                  {goat.tagNumber}
                </p>
              </div>
              <span className="text-xs font-semibold text-white/90 shrink-0">
                {goat.breed}
              </span>
            </div>
          </div>

          {/* Primary Identity + 4-Metric Spec Strip */}
          <div className="md:col-span-7 flex flex-col justify-between">
            <div className="p-5 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#556358]">
                  {goat.gender} · জন্ম {formatBnDate(goat.birthDate)}
                </span>
                <span
                  className={`font-bold inline-flex items-center gap-1.5 ${statusColor}`}
                >
                  <HeartPulse className="w-3.5 h-3.5 shrink-0" />
                  <span>অবস্থা: {goat.status}</span>
                </span>
              </div>

              <p className="text-sm text-[#4F5B52] leading-relaxed">
                {goat.notes
                  ? goat.notes
                  : 'এই ছাগলটির খামার সংক্রান্ত বিশেষ পর্যবেক্ষণ বা খাবারের নোট সম্পাদনা বোতাম থেকে যোগ করতে পারেন।'}
              </p>
            </div>

            {/* Hairline-Divided 4-Stat Spec Strip (Zero Nested Boxes) */}
            <div className="border-t border-b border-[#EEF1EA] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EEF1EA] bg-[#FAFBF9]">
              <div className="px-4 py-3.5 sm:px-5">
                <p className="text-[11px] font-medium text-[#556358] flex items-center gap-1">
                  <Scale className="w-3 h-3 text-[#166534]" />
                  <span>বর্তমান ওজন</span>
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#17201A] tabular-nums">
                  {toBn(goat.weightKg)} কেজি
                </p>
                {(() => {
                  const weightUpdatedDate =
                    extractDateValue(goat.weightUpdatedAt) ??
                    getRecordedWeightUpdatedAt(goat.id) ??
                    extractDateValue(goat.weightUpdatedAtIso) ??
                    extractDateValue(goat.createdAt) ??
                    extractDateValue(goat.updatedAt);
                  return (
                    <p
                      title={
                        weightUpdatedDate
                          ? formatBnDateTime(weightUpdatedDate)
                          : undefined
                      }
                      className="mt-0.5 text-[11px] text-[#556358] leading-snug tabular-nums"
                    >
                      {weightUpdatedDate
                        ? `আপডেট: ${formatBnLastUpdated(weightUpdatedDate)}`
                        : 'আপডেট: জানা নেই'}
                    </p>
                  );
                })()}
              </div>

              <div className="px-4 py-3.5 sm:px-5">
                <p className="text-[11px] font-medium text-[#556358] flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#166534]" />
                  <span>বয়স</span>
                </p>
                <p className="mt-0.5 text-base sm:text-lg font-bold text-[#17201A] leading-snug tabular-nums">
                  {calculateAgeLabel(goat.birthDate)}
                </p>
              </div>

              <div className="px-4 py-3.5 sm:px-5">
                <p className="text-[11px] font-medium text-[#556358] flex items-center gap-1">
                  <Syringe className="w-3 h-3 text-[#166534]" />
                  <span>টিকা ও সেবা</span>
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#17201A] tabular-nums">
                  {toBn(completedHealthCount)} সম্পন্ন
                  {pendingHealth.length > 0 && (
                    <span className="text-xs font-semibold text-amber-800 ml-1">
                      · {toBn(pendingHealth.length)} বাকি
                    </span>
                  )}
                </p>
                <p
                  title={
                    latestCompletedVaccine
                      ? `${latestCompletedVaccine.title} · ${formatBnDate(latestCompletedVaccine.date)}`
                      : undefined
                  }
                  className="mt-0.5 text-[11px] text-[#556358] leading-snug tabular-nums"
                >
                  {lastVaccineText}
                </p>
              </div>

              <div className="px-4 py-3.5 sm:px-5">
                <p className="text-[11px] font-medium text-[#556358]">
                  স্বাস্থ্য ব্যয়
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#17201A] tabular-nums">
                  {formatBdt(totalMedicalCost)}
                </p>
              </div>
            </div>

            {/* Contextual Action Bar */}
            <div className="p-5 sm:px-7 sm:py-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={openHealth}
                className="min-h-[46px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>টিকা / চিকিৎসা যোগ করুন</span>
              </button>

              {goat.gender === 'ছাগী' && goat.status !== 'মৃত' && (
                <button
                  type="button"
                  onClick={openBreeding}
                  className="min-h-[46px] px-4 py-2 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Baby className="w-4 h-4 text-[#166534] shrink-0" />
                  <span>প্রজনন তথ্য যোগ করুন</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Active Gestation Spotlight (Only when currently pregnant) */}
      {activePregnancy && gestationMetrics && (
        <section className="bg-white border border-[#E3E7DF] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
              <svg
                className="w-16 h-16 -rotate-90"
                viewBox="0 0 64 64"
                aria-hidden="true"
              >
                <circle
                  cx="32"
                  cy="32"
                  r={gestationMetrics.radius}
                  fill="none"
                  stroke="#EAEFE6"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={gestationMetrics.radius}
                  fill="none"
                  stroke="#166534"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={gestationMetrics.circumference}
                  strokeDashoffset={gestationMetrics.dashOffset}
                />
              </svg>
              <span className="absolute text-xs font-bold text-[#17201A] tabular-nums">
                {toBn(gestationMetrics.pct)}%
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-amber-800">
                চলমান গর্ভধারণ (দিন {toBn(gestationMetrics.elapsed)} / ১৫০)
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#17201A]">
                সম্ভাব্য প্রসব: {formatBnDate(activePregnancy.expectedBirthDate)}
              </h2>
              <p className="text-xs text-[#4F5B52] tabular-nums">
                পাঁঠা: {activePregnancy.sireName} ·{' '}
                {gestationMetrics.rem > 0
                  ? `আর মাত্র ${toBn(gestationMetrics.rem)} দিন বাকি`
                  : gestationMetrics.rem === 0
                    ? 'আজই সম্ভাব্য প্রসবের দিন'
                    : `${toBn(Math.abs(gestationMetrics.rem))} দিন অতিক্রান্ত`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setOutcomeTarget(activePregnancy);
              setOutcomeStatus('বাচ্চা প্রসব সম্পন্ন');
              setKidsCount('2');
              setOutcomeNotes(activePregnancy.notes);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            প্রসব ফলাফল নথিভুক্ত করুন
          </button>
        </section>
      )}

      {/* Two-Column Linked Timeline: Health & Breeding */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Health & Vaccination Timeline */}
        <div className="bg-white border border-[#E3E7DF] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EA] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#17201A]">
                টিকা ও চিকিৎসা ইতিহাস
              </h2>
              <p className="text-xs text-[#556358] tabular-nums">
                মোট {toBn(goatHealth.length)}টি রেকর্ড · বাকি {toBn(pendingHealth.length)}টি
              </p>
            </div>
            <button
              type="button"
              onClick={openHealth}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>যোগ করুন</span>
            </button>
          </div>

          {goatHealth.length === 0 ? (
            <div className="p-7 text-center space-y-2">
              <Syringe className="w-6 h-6 text-[#556358] mx-auto" />
              <p className="text-sm font-semibold text-[#17201A]">
                এই ছাগলের কোনো টিকা বা চিকিৎসা রেকর্ড নেই
              </p>
              <p className="text-xs text-[#556358]">
                পিপিআর টিকা, কৃমিনাশক বা চিকিৎসার তথ্য যোগ করলে সময়সূচি এখানে দেখাবে।
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EA]">
              {goatHealth.map((rec) => {
                const daysUntilNext =
                  !rec.completed && rec.nextDueDate
                    ? daysBetweenIso(today, rec.nextDueDate)
                    : null;

                return (
                  <div
                    key={rec.id}
                    className="p-4 sm:px-5 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={busyId === rec.id}
                        onClick={async () => {
                          setBusyId(rec.id);
                          try {
                            await onToggleHealthRecord(rec);
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        aria-label={rec.completed ? 'অসম্পন্ন করুন' : 'সম্পন্ন করুন'}
                        className={`min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          rec.completed
                            ? 'bg-[#166534] border-[#166534] text-white'
                            : 'bg-white border-[#C7D0C1] text-transparent hover:border-[#166534]'
                        }`}
                      >
                        <Check className="w-5 h-5" />
                      </button>

                      <div className="min-w-0 space-y-1">
                        <p
                          className={`text-sm font-bold truncate ${
                            rec.completed
                              ? 'line-through text-[#6A756D]'
                              : 'text-[#17201A]'
                          }`}
                        >
                          {rec.title}
                        </p>
                        <p className="text-xs text-[#4F5B52] tabular-nums">
                          {rec.recordType} · {formatBnDate(rec.date)} ·{' '}
                          {formatBdt(rec.costBdt)}
                        </p>
                        {rec.nextDueDate && (
                          <p
                            className={`text-xs font-medium tabular-nums ${
                              daysUntilNext !== null && daysUntilNext <= 3
                                ? 'text-amber-800'
                                : 'text-[#556358]'
                            }`}
                          >
                            পরবর্তী তারিখ: {formatBnDate(rec.nextDueDate)}
                            {daysUntilNext !== null &&
                              (daysUntilNext < 0
                                ? ` (${toBn(Math.abs(daysUntilNext))} দিন অতিক্রান্ত)`
                                : daysUntilNext === 0
                                  ? ' (আজকে)'
                                  : ` (${toBn(daysUntilNext)} দিন পর)`)}
                          </p>
                        )}
                        {rec.notes && (
                          <p className="text-xs text-[#556358] leading-relaxed">
                            {rec.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === rec.id}
                      onClick={async () => {
                        setBusyId(rec.id);
                        try {
                          await onDeleteHealthRecord(rec.id);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      aria-label="স্বাস্থ্য রেকর্ড মুছুন"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#7D8A80] hover:text-red-700 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Breeding & Kidding History */}
        <div className="bg-white border border-[#E3E7DF] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF1EA] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#17201A]">
                প্রজনন ও বাচ্চা প্রসব ইতিহাস
              </h2>
              <p className="text-xs text-[#556358] tabular-nums">
                মোট {toBn(goatBreeding.length)}টি প্রজনন রেকর্ড
              </p>
            </div>
            {goat.gender === 'ছাগী' && goat.status !== 'মৃত' && (
              <button
                type="button"
                onClick={openBreeding}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>যোগ করুন</span>
              </button>
            )}
          </div>

          {goatBreeding.length === 0 ? (
            <div className="p-7 text-center space-y-2">
              <Baby className="w-6 h-6 text-[#556358] mx-auto" />
              <p className="text-sm font-semibold text-[#17201A]">
                কোনো প্রজনন ইতিহাস নেই
              </p>
              <p className="text-xs text-[#556358]">
                {goat.gender === 'ছাগী'
                  ? 'প্রজনন তথ্য যোগ করলে ১৫০ দিনের প্রসব রিমাইন্ডার দেখাবে।'
                  : 'এই ছাগলটির সাথে যুক্ত প্রজনন রেকর্ড থাকলে এখানে দেখাবে।'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EA]">
              {goatBreeding.map((rec) => {
                const isActive = rec.status === 'গর্ভধারণ চলছে';
                const recAlarm = alarmMap[rec.id];
                const isRecAlarmOn = Boolean(recAlarm?.enabled);
                const rem = daysBetweenIso(today, rec.expectedBirthDate);
                const elapsed = Math.min(150, Math.max(0, 150 - rem));
                const pct = Math.min(
                  100,
                  Math.max(5, Math.round((elapsed / 150) * 100))
                );
                const linkedPartner = findLinkedPartner(rec);

                return (
                  <div key={rec.id} className="p-4 sm:px-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {linkedPartner ? (
                          <button
                            type="button"
                            onClick={() => onSelectGoat(linkedPartner.id)}
                            className="text-sm font-bold text-[#166534] hover:underline truncate text-left cursor-pointer"
                          >
                            {goat.gender === 'পাঁঠা'
                              ? `মা: ${rec.motherName}`
                              : `পাঁঠা: ${rec.sireName}`}{' '}
                            →
                          </button>
                        ) : (
                          <p className="text-sm font-bold text-[#17201A] truncate">
                            {goat.gender === 'পাঁঠা'
                              ? `মা: ${rec.motherName}`
                              : `পাঁঠা: ${rec.sireName}`}
                          </p>
                        )}
                        <p className="text-xs text-[#556358]">
                          প্রজননের তারিখ: {formatBnDate(rec.matingDate)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isActive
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
                      <div className="flex items-center gap-2 text-xs font-medium text-[#17201A] tabular-nums">
                        <CheckCircle2 className="w-4 h-4 text-[#166534] shrink-0" />
                        <span>
                          {rec.status === 'বাচ্চা প্রসব সম্পন্ন'
                            ? `মোট ${toBn(rec.kidsCount)}টি বাচ্চা প্রসব হয়েছে`
                            : 'গর্ভধারণ সফল হয়নি'}
                        </span>
                      </div>
                    )}

                    {rec.notes && (
                      <p className="text-xs text-[#556358] leading-relaxed">
                        {rec.notes}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {isActive && rec.motherId === goat.id ? (
                        <button
                          type="button"
                          onClick={() => {
                            setOutcomeTarget(rec);
                            setOutcomeStatus('বাচ্চা প্রসব সম্পন্ন');
                            setKidsCount('2');
                            setOutcomeNotes(rec.notes);
                          }}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs font-bold cursor-pointer"
                        >
                          বাচ্চা প্রসব সম্পন্ন লিখুন
                        </button>
                      ) : (
                        <span className="text-xs text-[#6A756D]">নথিভুক্ত</span>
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
                            className={`min-h-[42px] min-w-[42px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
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
        </div>
      </section>

      {/* Mobile Bottom Prev/Next Goat Bar (Thumb-Friendly Quick Switching) */}
      {allGoats.length > 1 && (
        <div className="sm:hidden flex items-center justify-between gap-2 bg-white border border-[#E3E7DF] rounded-2xl p-2">
          <button
            type="button"
            disabled={!prevGoat}
            onClick={() => prevGoat && onSelectGoat(prevGoat.id)}
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-[#17201A] hover:bg-[#F3F5F0] disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="truncate max-w-[110px]">
              {prevGoat ? prevGoat.name : 'আগের ছাগল'}
            </span>
          </button>

          <span className="text-xs font-medium text-[#556358] tabular-nums">
            {toBn(currentIndex + 1)} / {toBn(allGoats.length)}
          </span>

          <button
            type="button"
            disabled={!nextGoat}
            onClick={() => nextGoat && onSelectGoat(nextGoat.id)}
            className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-[#17201A] hover:bg-[#F3F5F0] disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
          >
            <span className="truncate max-w-[110px]">
              {nextGoat ? nextGoat.name : 'পরের ছাগল'}
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Edit Goat Sheet */}
      <BottomSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`${goat.name} (${goat.tagNumber})`}
        subtitle="ছাগলের প্রোফাইল তথ্য হালনাগাদ করুন"
      >
        <div className="space-y-5">
          <form onSubmit={handleSaveEdit} className="space-y-4">
            {goat.status === 'মৃত' && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                এই ছাগলটির অবস্থা চূড়ান্তভাবে &quot;মৃত&quot; হিসেবে নথিভুক্ত; শুধুমাত্র নোট সংশোধন করা যাবে।
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                  নাম *
                </label>
                <input
                  type="text"
                  required
                  disabled={goat.status === 'মৃত'}
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm disabled:bg-[#F3F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                  ট্যাগ নম্বর *
                </label>
                <input
                  type="text"
                  required
                  disabled={goat.status === 'মৃত'}
                  maxLength={30}
                  value={tagNumber}
                  onChange={(e) => setTagNumber(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)] disabled:bg-[#F3F5F0]"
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
                  disabled={goat.status === 'মৃত'}
                  onChange={(e) => setBreed(e.target.value as GoatBreed)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm disabled:bg-[#F3F5F0]"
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
                  disabled={goat.status === 'মৃত'}
                  onChange={(e) => setGender(e.target.value as GoatGender)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm disabled:bg-[#F3F5F0]"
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
                  disabled={goat.status === 'মৃত'}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm disabled:bg-[#F3F5F0]"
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
                  disabled={goat.status === 'মৃত'}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums disabled:bg-[#F3F5F0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                বর্তমান অবস্থা
              </label>
              <select
                value={status}
                disabled={goat.status === 'মৃত'}
                onChange={(e) => setStatus(e.target.value as GoatStatus)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-sm disabled:bg-[#F3F5F0]"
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
                  মায়ের ট্যাগ
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={30}
                    disabled={goat.status === 'মৃত'}
                    value={motherTag}
                    onChange={(e) => setMotherTag(e.target.value)}
                    placeholder="যেমন: BG-009"
                    className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)] disabled:bg-[#F3F5F0]"
                  />
                  <button
                    type="button"
                    disabled={goat.status === 'মৃত'}
                    onClick={() => setParentScanTarget('mother')}
                    aria-label="মায়ের ট্যাগ QR স্ক্যান করুন"
                    title="মায়ের QR স্ক্যান করুন"
                    className="min-h-[44px] min-w-[40px] rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
                  >
                    <ScanLine className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                  পিতার ট্যাগ
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={30}
                    disabled={goat.status === 'মৃত'}
                    value={fatherTag}
                    onChange={(e) => setFatherTag(e.target.value)}
                    placeholder="যেমন: BG-101"
                    className="flex-1 min-w-0 min-h-[44px] px-2.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)] disabled:bg-[#F3F5F0]"
                  />
                  <button
                    type="button"
                    disabled={goat.status === 'মৃত'}
                    onClick={() => setParentScanTarget('father')}
                    aria-label="পিতার ট্যাগ QR স্ক্যান করুন"
                    title="পিতার QR স্ক্যান করুন"
                    className="min-h-[44px] min-w-[40px] rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-default"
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
                className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
            >
              {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}
            </button>
          </form>

          {/* Delete Goat Section */}
          <div className="pt-3 border-t border-[#EEF1EA]">
            {confirmDelete ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-red-700 font-medium">
                  নিশ্চিতভাবে মুছে ফেলতে চান?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#D4DBD0] text-xs font-medium cursor-pointer"
                  >
                    না
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="min-h-[40px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    হ্যাঁ, মুছুন
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] w-full rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>তালিকা থেকে মুছে ফেলুন</span>
              </button>
            )}
          </div>
        </div>
      </BottomSheet>

      {/* Add Health Record Sheet for This Goat */}
      <BottomSheet
        open={healthOpen}
        onClose={() => setHealthOpen(false)}
        title="টিকা বা চিকিৎসা যোগ করুন"
        subtitle={`${goat.name} (${goat.tagNumber})`}
      >
        <form onSubmit={handleSaveHealth} className="space-y-4">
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
              value={healthTitle}
              onChange={(e) => setHealthTitle(e.target.value)}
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
                value={healthDate}
                onChange={(e) => setHealthDate(e.target.value)}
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
              value={healthNotes}
              onChange={(e) => setHealthNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#166534] hover:bg-[#14532D] text-white font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            {saving ? 'সংরক্ষণ হচ্ছে...' : 'স্বাস্থ্য রেকর্ড সংরক্ষণ করুন'}
          </button>
        </form>
      </BottomSheet>

      {/* Add Breeding Record Sheet for This Goat */}
      <BottomSheet
        open={breedingOpen}
        onClose={() => setBreedingOpen(false)}
        title="প্রজনন তথ্য যোগ করুন"
        subtitle={`মা ছাগী: ${goat.name} (${goat.tagNumber})`}
        headerRight={
          <button
            type="button"
            onClick={() => {
              setAlarmIsDraft(true);
              setAlarmFocusRecord({
                id: `draft_${goat.id}`,
                ownerId: goat.ownerId,
                motherId: goat.id,
                motherName: `${goat.name} (${goat.tagNumber})`,
                sireName: sireName.trim() || 'পাঁঠা',
                matingDate,
                expectedBirthDate: addDaysIso(matingDate, 150),
                status: 'গর্ভধারণ চলছে',
                kidsCount: 0,
                notes: breedingNotes.trim(),
              });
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
        <form onSubmit={handleSaveBreeding} className="space-y-4">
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
                onClick={() => setParentScanTarget('sire')}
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
                {formatBnDate(addDaysIso(matingDate, 150))}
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
              value={breedingNotes}
              onChange={(e) => setBreedingNotes(e.target.value)}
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

      {/* Breeding Outcome Sheet */}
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

      {/* Family & Pedigree BottomSheet */}
      <BottomSheet
        open={familyOpen}
        onClose={() => setFamilyOpen(false)}
        title="বংশপরিচয় ও পরিবার"
        subtitle={
          canHaveOffspring
            ? 'মা, বাবা ও সন্তানদের প্রোফাইলে সরাসরি যেতে নামের উপর ট্যাপ করুন'
            : 'মা ও বাবার প্রোফাইলে সরাসরি যেতে নামের উপর ট্যাপ করুন'
        }
      >
        <div className="space-y-4">
          {/* Mother Block */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#556358]">মাতা (মা)</p>
            {motherGoat ? (
              <button
                type="button"
                onClick={() => {
                  setFamilyOpen(false);
                  onSelectGoat(motherGoat.id);
                }}
                className="w-full min-h-[56px] p-2.5 rounded-2xl border border-[#E3E7DF] bg-[#FAFBF9] hover:bg-[#F1F4EE] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getGoatImage(motherGoat) ? (
                    <img
                      src={getGoatImage(motherGoat)!}
                      alt={motherGoat.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#E3E7DF]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#EEF1EA] text-[#166534] flex items-center justify-center font-[var(--font-mono)] text-xs font-bold shrink-0">
                      {motherGoat.tagNumber.slice(0, 4)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#17201A] truncate">
                      {motherGoat.name}
                    </p>
                    <p className="text-xs text-[#556358] truncate tabular-nums">
                      <span className="font-[var(--font-mono)]">
                        {motherGoat.tagNumber}
                      </span>{' '}
                      · {motherGoat.breed} · {motherGoat.status}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#166534] shrink-0" />
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl border border-[#E3E7DF] bg-[#FAFBF9]">
                <p className="text-sm font-semibold text-[#17201A] font-[var(--font-mono)]">
                  {goat.motherTag || 'নথিভুক্ত নেই'}
                </p>
                <p className="text-xs text-[#556358] mt-0.5">
                  {goat.motherTag
                    ? 'এই ট্যাগের ছাগী খামারের তালিকায় পাওয়া যায়নি'
                    : 'সম্পাদনা থেকে মায়ের ট্যাগ নম্বর যুক্ত করতে পারেন'}
                </p>
              </div>
            )}
          </div>

          {/* Father Block */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#556358]">পিতা (বাবা)</p>
            {fatherGoat ? (
              <button
                type="button"
                onClick={() => {
                  setFamilyOpen(false);
                  onSelectGoat(fatherGoat.id);
                }}
                className="w-full min-h-[56px] p-2.5 rounded-2xl border border-[#E3E7DF] bg-[#FAFBF9] hover:bg-[#F1F4EE] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {getGoatImage(fatherGoat) ? (
                    <img
                      src={getGoatImage(fatherGoat)!}
                      alt={fatherGoat.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#E3E7DF]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#EEF1EA] text-[#166534] flex items-center justify-center font-[var(--font-mono)] text-xs font-bold shrink-0">
                      {fatherGoat.tagNumber.slice(0, 4)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#17201A] truncate">
                      {fatherGoat.name}
                    </p>
                    <p className="text-xs text-[#556358] truncate tabular-nums">
                      <span className="font-[var(--font-mono)]">
                        {fatherGoat.tagNumber}
                      </span>{' '}
                      · {fatherGoat.breed} · {fatherGoat.status}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#166534] shrink-0" />
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl border border-[#E3E7DF] bg-[#FAFBF9]">
                <p className="text-sm font-semibold text-[#17201A] font-[var(--font-mono)]">
                  {goat.fatherTag || 'নথিভুক্ত নেই'}
                </p>
                <p className="text-xs text-[#556358] mt-0.5">
                  {goat.fatherTag
                    ? 'এই ট্যাগের পাঁঠা খামারের তালিকায় পাওয়া যায়নি'
                    : 'সম্পাদনা থেকে পিতার ট্যাগ নম্বর যুক্ত করতে পারেন'}
                </p>
              </div>
            )}
          </div>

          {/* Offspring List Block (Female & Buck goats) */}
          {canHaveOffspring && (
            <div className="border-t border-[#EEF1EA] pt-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#556358] tabular-nums">
                  নথিভুক্ত সন্তান ({toBn(offspringGoats.length)}টি)
                </p>
                {totalKidsProduced > 0 && (
                  <span className="text-xs font-semibold text-[#166534] tabular-nums">
                    {goat.gender === 'ছাগী'
                      ? `মোট প্রসবকৃত বাচ্চা: ${toBn(totalKidsProduced)}টি`
                      : `মোট বাচ্চা (প্রজনন রেকর্ড): ${toBn(totalKidsProduced)}টি`}
                  </span>
                )}
              </div>

              {offspringGoats.length === 0 ? (
                <p className="text-sm text-[#4F5B52] p-3.5 rounded-2xl border border-[#E3E7DF] bg-[#FAFBF9]">
                  {goat.gender === 'ছাগী'
                    ? 'এই ছাগলটির ট্যাগ মায়ের ট্যাগ হিসেবে যুক্ত কোনো সন্তান এখনো তালিকায় নেই।'
                    : 'এই পাঁঠাটির ট্যাগ পিতার ট্যাগ হিসেবে যুক্ত কোনো সন্তান এখনো তালিকায় নেই।'}
                </p>
              ) : (
                <div className="divide-y divide-[#EEF1EA] border border-[#E3E7DF] rounded-2xl overflow-hidden bg-[#FAFBF9]">
                  {offspringGoats.map((kid) => {
                    const kidImg = getGoatImage(kid);
                    return (
                      <button
                        key={kid.id}
                        type="button"
                        onClick={() => {
                          setFamilyOpen(false);
                          onSelectGoat(kid.id);
                        }}
                        className="w-full min-h-[56px] p-3 hover:bg-[#F1F4EE] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {kidImg ? (
                            <img
                              src={kidImg}
                              alt={kid.name}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-xl object-cover shrink-0 border border-[#E3E7DF]"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-[#EEF1EA] text-[#166534] flex items-center justify-center font-[var(--font-mono)] text-xs font-bold shrink-0">
                              {kid.tagNumber.slice(0, 4)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#17201A] truncate">
                              {kid.name}
                            </p>
                            <p className="text-xs text-[#556358] truncate tabular-nums">
                              <span className="font-[var(--font-mono)]">
                                {kid.tagNumber}
                              </span>{' '}
                              · {kid.gender} · {calculateAgeLabel(kid.birthDate)} ·{' '}
                              {toBn(kid.weightKg)} কেজি
                            </p>
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#166534] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Full-Size QR Code & Printable Card Sheet */}
      <GoatQrSheet
        goat={qrSheetOpen ? goat : null}
        farmName={farmName}
        onClose={() => setQrSheetOpen(false)}
      />

      {/* Parent / Sire Tag QR Scanner Sheet */}
      <QrScannerSheet
        open={parentScanTarget !== null}
        goats={allGoats}
        title="QR স্ক্যান"
        subtitle={
          parentScanTarget === 'mother'
            ? 'মায়ের QR কোড স্ক্যান করুন'
            : parentScanTarget === 'father'
              ? 'পিতার QR কোড স্ক্যান করুন'
              : parentScanTarget === 'sire'
                ? 'পাঁঠার QR কোড স্ক্যান করুন'
                : undefined
        }
        onClose={() => setParentScanTarget(null)}
        onGoatMatched={(matchedGoat) => {
          if (parentScanTarget === 'mother') {
            setMotherTag(matchedGoat.tagNumber);
          } else if (parentScanTarget === 'father') {
            setFatherTag(matchedGoat.tagNumber);
          } else if (parentScanTarget === 'sire') {
            setSireName(
              `${matchedGoat.name} (${matchedGoat.tagNumber})`.slice(0, 60)
            );
          }
          setParentScanTarget(null);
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
        scopeKey={goat.ownerId}
        draftSettings={alarmIsDraft ? draftAlarm : undefined}
        onDraftChange={alarmIsDraft ? setDraftAlarm : undefined}
        onSaved={(recordId, saved) => {
          setAlarmMap((prev) => ({ ...prev, [recordId]: saved }));
        }}
      />
    </div>
  );
}
