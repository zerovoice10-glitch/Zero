import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Clock,
  ImageUp,
  QrCode,
  ScanLine,
  Search,
} from 'lucide-react';
import type { Goat, HealthRecord, HealthRecordType } from '../types';
import { formatBdt, formatBnDate } from '../utils/bengali';
import { parseGoatQrPayload } from '../utils/qr';
import { BottomSheet } from './BottomSheet';

export interface HealthDraftTemplate {
  recordType: HealthRecordType;
  title: string;
  date: string;
  nextDueDate: string;
  costBdt: number;
  notes: string;
}

interface HealthQrSheetProps {
  open: boolean;
  goats: Goat[];
  healthRecords: HealthRecord[];
  template: HealthDraftTemplate | null;
  onClose: () => void;
  onEditTemplate: () => void;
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
}

export function HealthQrSheet({
  open,
  goats,
  healthRecords,
  template,
  onClose,
  onEditTemplate,
  onAddHealthRecord,
  onToggleHealthRecord,
}: HealthQrSheetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraSessionRef = useRef(0);
  const goatsRef = useRef(goats);
  goatsRef.current = goats;

  const [cameraState, setCameraState] = useState<
    'starting' | 'active' | 'denied' | 'unsupported'
  >('starting');
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [scannedGoatId, setScannedGoatId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const scannedGoat = useMemo(
    () => goats.find((g) => g.id === scannedGoatId) || null,
    [goats, scannedGoatId]
  );

  const goatRecords = useMemo(() => {
    if (!scannedGoat) return [];
    return healthRecords.filter((h) => h.goatId === scannedGoat.id);
  }, [healthRecords, scannedGoat]);

  const matchingRecord = useMemo(() => {
    if (!scannedGoat || !template?.title.trim()) return null;
    const targetTitle = template.title.trim().toLowerCase();
    return (
      goatRecords.find(
        (r) =>
          r.title.trim().toLowerCase() === targetTitle &&
          r.date === template.date
      ) ||
      goatRecords.find((r) => r.title.trim().toLowerCase() === targetTitle) ||
      null
    );
  }, [goatRecords, scannedGoat, template]);

  const otherPendingRecords = useMemo(() => {
    return goatRecords.filter(
      (r) => !r.completed && (!matchingRecord || r.id !== matchingRecord.id)
    );
  }, [goatRecords, matchingRecord]);

  const stopCamera = useCallback(() => {
    cameraSessionRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecoded = useCallback(
    (rawText: string) => {
      const matched = parseGoatQrPayload(rawText, goatsRef.current);
      if (matched) {
        stopCamera();
        setScanError(null);
        setStatusMessage(null);
        setScannedGoatId(matched.id);
        return true;
      }
      setScanError(
        'এই QR কোডটি খামার সাথী অ্যাপের কোনো ছাগলের সাথে মিলছে না।'
      );
      return false;
    },
    [stopCamera]
  );

  const startCamera = useCallback(async () => {
    setScanError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraState('unsupported');
      return;
    }

    stopCamera();
    const sessionId = cameraSessionRef.current;
    setCameraState('starting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (sessionId !== cameraSessionRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (sessionId !== cameraSessionRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        if (streamRef.current === stream) streamRef.current = null;
        return;
      }
      setCameraState('active');

      let lastCheck = 0;
      const tick = (now: number) => {
        if (sessionId !== cameraSessionRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (
          now - lastCheck >= 160 &&
          video.readyState === video.HAVE_ENOUGH_DATA &&
          video.videoWidth > 0
        ) {
          lastCheck = now;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              const ok = handleDecoded(code.data);
              if (ok) return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      if (sessionId === cameraSessionRef.current) {
        setCameraState('denied');
      }
    }
  }, [handleDecoded, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setScannedGoatId(null);
      setScanError(null);
      setStatusMessage(null);
      setManualInput('');
      return;
    }
    if (!scannedGoatId) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, scannedGoatId, startCamera, stopCamera]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanError(null);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('File read failed'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imgData.data, imgData.width, imgData.height, {
        inversionAttempts: 'attemptBoth',
      });

      if (!code || !code.data) {
        setScanError('আপলোড করা ছবিতে কোনো বৈধ QR কোড পাওয়া যায়নি।');
        return;
      }
      handleDecoded(code.data);
    } catch {
      setScanError('ছবি থেকে QR কোড পড়া যায়নি।');
    }
  };

  const handleTemplateAction = async (isGiven: boolean) => {
    if (!scannedGoat || !template?.title.trim()) return;
    setSaving(true);
    try {
      if (matchingRecord) {
        if (matchingRecord.completed !== isGiven) {
          await onToggleHealthRecord(matchingRecord);
        }
      } else {
        await onAddHealthRecord({
          goatId: scannedGoat.id,
          goatName: scannedGoat.name,
          goatTag: scannedGoat.tagNumber,
          recordType: template.recordType,
          title: template.title.trim(),
          date: template.date,
          nextDueDate: template.nextDueDate,
          completed: isGiven,
          costBdt: template.costBdt,
          notes: template.notes,
        });
      }
      setStatusMessage(
        isGiven
          ? `${scannedGoat.name} (${scannedGoat.tagNumber}) — "${template.title}" দেওয়া হয়েছে হিসেবে সংরক্ষিত।`
          : `${scannedGoat.name} (${scannedGoat.tagNumber}) — "${template.title}" বাকি রয়েছে হিসেবে সংরক্ষিত।`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleExisting = async (rec: HealthRecord, targetState: boolean) => {
    if (rec.completed === targetState) {
      setStatusMessage(
        `${rec.goatName}-এর "${rec.title}" ইতিমধ্যেই ${
          targetState ? 'সম্পন্ন' : 'বাকি'
        } হিসেবে আছে।`
      );
      return;
    }
    setSaving(true);
    try {
      await onToggleHealthRecord(rec);
      setStatusMessage(
        `${rec.goatName}-এর "${rec.title}" — ${
          targetState ? 'দেওয়া হয়েছে' : 'দেওয়া হয়নি (বাকি)'
        } হিসেবে হালনাগাদ হয়েছে।`
      );
    } finally {
      setSaving(false);
    }
  };

  const resetToNextScan = () => {
    setScannedGoatId(null);
    setStatusMessage(null);
    setScanError(null);
    setManualInput('');
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="QR স্ক্যান করে টিকা ও চিকিৎসা যাচাই"
      subtitle="ছাগলের QR স্ক্যান করে শুধু দেওয়া হয়েছে কি না নির্বাচন করুন"
    >
      <div className="space-y-4">
        {/* Saved Vaccine / Treatment Template Strip */}
        <div className="p-3.5 rounded-2xl bg-[#FAFBF9] border border-[#E3E7DF] flex items-start justify-between gap-3">
          {template?.title.trim() ? (
            <div className="min-w-0 space-y-0.5">
              <p className="text-[11px] font-semibold text-[#166534]">
                নির্ধারিত টিকা / চিকিৎসা তথ্য
              </p>
              <p className="text-sm font-bold text-[#17201A] truncate">
                {template.title}
              </p>
              <p className="text-xs text-[#4F5B52] tabular-nums">
                {template.recordType} · {formatBnDate(template.date)} ·{' '}
                {formatBdt(template.costBdt)}
              </p>
            </div>
          ) : (
            <div className="min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-[#17201A]">
                পূর্বনির্ধারিত টিকার তথ্য নেই
              </p>
              <p className="text-xs text-[#556358]">
                স্ক্যান করে ছাগলের বাকি থাকা টিকা সম্পন্ন করতে পারবেন অথবা তথ্য বসাতে পারেন।
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onEditTemplate}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-xs font-semibold text-[#17201A] shrink-0 cursor-pointer whitespace-nowrap"
          >
            {template?.title.trim() ? 'তথ্য বদলান' : 'তথ্য বসান'}
          </button>
        </div>

        {!scannedGoat ? (
          <>
            {/* Live Camera Scanner */}
            <div className="relative rounded-2xl overflow-hidden bg-[#132017] border border-[#E3E7DF] aspect-[4/3] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  cameraState === 'active' ? 'block' : 'hidden'
                }`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraState === 'active' && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 rounded-2xl border-2 border-emerald-300/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                </div>
              )}

              {cameraState === 'starting' && (
                <div className="p-6 text-center text-white space-y-2">
                  <Camera className="w-8 h-8 mx-auto text-emerald-300" />
                  <p className="text-sm font-medium">ক্যামেরা চালু হচ্ছে...</p>
                </div>
              )}

              {(cameraState === 'denied' || cameraState === 'unsupported') && (
                <div className="p-6 text-center text-white space-y-3 max-w-xs">
                  <QrCode className="w-9 h-9 mx-auto text-emerald-300" />
                  <p className="text-xs leading-relaxed text-white/90">
                    {cameraState === 'unsupported'
                      ? 'এই ডিভাইসে সরাসরি ক্যামেরা স্ক্যানিং পাওয়া যায়নি।'
                      : 'ক্যামেরা ব্যবহারের অনুমতি পাওয়া যায়নি।'}
                  </p>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl bg-white text-[#17201A] text-xs font-semibold cursor-pointer"
                  >
                    পুনরায় ক্যামেরা চালু করুন
                  </button>
                </div>
              )}
            </div>

            {scanError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {scanError}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#F1F4EE] text-[#17201A] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ImageUp className="w-4 h-4 text-[#166534]" />
              <span>QR ছবি আপলোড করে স্ক্যান করুন</span>
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualInput.trim()) handleDecoded(manualInput);
              }}
              className="pt-2 border-t border-[#EEF1EA] space-y-2"
            >
              <label className="block text-xs font-semibold text-[#556358]">
                অথবা ট্যাগ নম্বর / অ্যাপ QR কোড লিখুন
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="যেমন: BG-101"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D4DBD0] text-sm font-[var(--font-mono)]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Search className="w-4 h-4" />
                  <span>খুঁজুন</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          /* Scanned Goat Decision View */
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#E3E7DF] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#166534]">
                  স্ক্যানকৃত ছাগল শনাক্ত হয়েছে
                </p>
                <h3 className="text-lg font-bold text-[#17201A] truncate">
                  {scannedGoat.name} ({scannedGoat.tagNumber})
                </h3>
                <p className="text-xs text-[#4F5B52]">
                  {scannedGoat.breed} · {scannedGoat.gender} · অবস্থা: {scannedGoat.status}
                </p>
              </div>
              <button
                type="button"
                onClick={resetToNextScan}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D4DBD0] text-xs font-semibold text-[#17201A] hover:bg-[#F3F5F0] shrink-0 cursor-pointer"
              >
                অন্য ছাগল
              </button>
            </div>

            {statusMessage && (
              <div className="p-3.5 rounded-xl bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-medium text-[#166534] leading-relaxed">
                {statusMessage}
              </div>
            )}

            {/* Quick Yes / No Action for Configured Template */}
            {template?.title.trim() && (
              <div className="p-4 rounded-2xl bg-[#FAFBF9] border border-[#E3E7DF] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#17201A]">
                    {template.title} — দেওয়া হয়েছে কি না?
                  </p>
                  {matchingRecord && (
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        matchingRecord.completed ? 'text-[#166534]' : 'text-amber-800'
                      }`}
                    >
                      বর্তমান: {matchingRecord.completed ? 'সম্পন্ন' : 'বাকি'}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTemplateAction(true)}
                    className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>হ্যাঁ, দেওয়া হয়েছে</span>
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleTemplateAction(false)}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                      matchingRecord && !matchingRecord.completed
                        ? 'border-amber-400 bg-amber-50 text-amber-900'
                        : 'border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A]'
                    }`}
                  >
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>না, বাকি আছে</span>
                  </button>
                </div>
              </div>
            )}

            {/* Existing Pending Health Records on This Goat */}
            {otherPendingRecords.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#3C4B40]">
                  এই ছাগলের অন্যান্য বাকি টিকা ও চিকিৎসা
                </p>
                <div className="bg-white border border-[#E3E7DF] rounded-2xl divide-y divide-[#EEF1EA]">
                  {otherPendingRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17201A] truncate">
                          {rec.title}
                        </p>
                        <p className="text-xs text-[#556358]">
                          {rec.recordType} · {formatBnDate(rec.date)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleToggleExisting(rec, true)}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#ECFDF3] hover:bg-[#D1FAE5] text-[#166534] text-xs font-bold shrink-0 cursor-pointer"
                      >
                        দেওয়া হয়েছে ✓
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Next Goat Scan / Close Footer */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={resetToNextScan}
                className="min-h-[46px] px-4 py-2 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ScanLine className="w-4 h-4 shrink-0" />
                <span>পরের ছাগল স্ক্যান</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 py-2 rounded-xl border border-[#D4DBD0] bg-white hover:bg-[#F3F5F0] text-[#17201A] text-xs sm:text-sm font-semibold cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
