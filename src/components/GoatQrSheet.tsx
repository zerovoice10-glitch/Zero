import { useEffect, useState } from 'react';
import { Download, QrCode } from 'lucide-react';
import type { Goat } from '../types';
import {
  downloadGoatQrCard,
  generateGoatQrDataUrl,
} from '../utils/qr';
import { BottomSheet } from './BottomSheet';

interface GoatQrSheetProps {
  goat: Goat | null;
  farmName?: string;
  onClose: () => void;
}

export function GoatQrSheet({
  goat,
  farmName,
  onClose,
}: GoatQrSheetProps) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!goat) {
      setQrUrl('');
      return;
    }
    generateGoatQrDataUrl(goat, 400)
      .then((dataUrl) => {
        if (active) setQrUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [goat]);

  if (!goat) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadGoatQrCard(goat, farmName || 'খামার সাথী');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <BottomSheet
      open={Boolean(goat)}
      onClose={onClose}
      title="QR কোড"
    >
      <div className="space-y-4">
        <div className="bg-[#FAFBF9] border border-[#E3E7DF] rounded-2xl p-6 flex flex-col items-center text-center space-y-3">
          <div className="w-56 h-56 rounded-2xl bg-white border border-[#E3E7DF] p-3 flex items-center justify-center">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`ট্যাগ ${goat.tagNumber} QR কোড`}
                className="w-full h-full object-contain"
              />
            ) : (
              <QrCode className="w-12 h-12 text-[#87938A]" />
            )}
          </div>

          <p className="font-[var(--font-mono)] text-sm font-bold text-[#166534]">
            ট্যাগ: {goat.tagNumber}
          </p>
        </div>

        <button
          type="button"
          disabled={downloading}
          onClick={handleDownload}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{downloading ? 'তৈরি হচ্ছে...' : 'QR কার্ড ডাউনলোড'}</span>
        </button>
      </div>
    </BottomSheet>
  );
}
