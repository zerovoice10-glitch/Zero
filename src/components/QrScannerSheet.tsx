import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, ImageUp, QrCode, Search } from 'lucide-react';
import type { Goat } from '../types';
import { parseGoatQrPayload } from '../utils/qr';
import { BottomSheet } from './BottomSheet';

interface QrScannerSheetProps {
  open: boolean;
  goats: Goat[];
  onClose: () => void;
  onGoatMatched: (goat: Goat) => void;
  title?: string;
  subtitle?: string;
}

export function QrScannerSheet({
  open,
  goats,
  onClose,
  onGoatMatched,
  title = 'QR স্ক্যান',
  subtitle,
}: QrScannerSheetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraSessionRef = useRef(0);
  const goatsRef = useRef(goats);
  goatsRef.current = goats;
  const onGoatMatchedRef = useRef(onGoatMatched);
  onGoatMatchedRef.current = onGoatMatched;

  const [cameraState, setCameraState] = useState<
    'starting' | 'active' | 'denied' | 'unsupported'
  >('starting');
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');

  const stopCamera = useCallback(() => {
    cameraSessionRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedText = useCallback(
    (rawText: string) => {
      const matched = parseGoatQrPayload(rawText, goatsRef.current);
      if (matched) {
        stopCamera();
        setScanError(null);
        onGoatMatchedRef.current(matched);
        return true;
      }
      setScanError(
        'এই QR কোডটি খামার সাথী অ্যাপের কোনো ছাগলের সাথে মিলছে না। অনুগ্রহ করে সঠিক ছাগলের QR স্ক্যান করুন।'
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
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (sessionId !== cameraSessionRef.current) {
        stream.getTracks().forEach((track) => track.stop());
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
              const ok = handleDecodedText(code.data);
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
  }, [handleDecodedText, stopCamera]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setScanError(null);
      setManualInput('');
      return;
    }
    startCamera();
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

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
      handleDecodedText(code.data);
    } catch {
      setScanError('ছবি থেকে QR কোড পড়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleDecodedText(manualInput);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
    >
      <div className="space-y-4">
        {/* Live Camera Viewfinder */}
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
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed">
            {scanError}
          </div>
        )}

        {/* Compact Single-Line Actions: QR Image Upload + Tag/QR Lookup */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="hidden"
        />
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="QR ছবি আপলোড করে স্ক্যান করুন"
            title="QR ছবি আপলোড করে স্ক্যান করুন"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#F1F4EE] text-[#17201A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ImageUp className="w-4 h-4 text-[#166534] shrink-0" />
            <span>QR ছবি</span>
          </button>

          <form
            onSubmit={handleManualLookup}
            className="flex-1 min-w-0 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              aria-label="ছাগলের ট্যাগ নম্বর বা QR কোড লিখুন"
              placeholder="ট্যাগ / QR কোড লিখুন"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-white text-xs sm:text-sm font-[var(--font-mono)] focus:outline-none focus:border-[#166534]"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              title="খুঁজুন"
              className="min-h-[44px] min-w-[44px] sm:px-3.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">খুঁজুন</span>
            </button>
          </form>
        </div>
      </div>
    </BottomSheet>
  );
}
