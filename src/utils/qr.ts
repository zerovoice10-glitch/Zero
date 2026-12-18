import QRCode from 'qrcode';
import type { Goat } from '../types';

const IN_APP_PREFIX = 'KS:GOAT:';

export function getGoatQrPayload(goat: Pick<Goat, 'id'>): string {
  return `${IN_APP_PREFIX}${goat.id}`;
}

export function parseGoatQrPayload(rawText: string, goats: Goat[]): Goat | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(IN_APP_PREFIX)) {
    const id = trimmed.slice(IN_APP_PREFIX.length).trim();
    return goats.find((g) => g.id === id) || null;
  }

  if (trimmed.startsWith('khamar://goat/')) {
    const id = trimmed.slice('khamar://goat/'.length).trim();
    return goats.find((g) => g.id === id) || null;
  }

  const lower = trimmed.toLowerCase();
  return (
    goats.find(
      (g) =>
        g.id.toLowerCase() === lower || g.tagNumber.trim().toLowerCase() === lower
    ) || null
  );
}

export async function generateGoatQrDataUrl(
  goat: Pick<Goat, 'id'>,
  width = 360
): Promise<string> {
  const payload = getGoatQrPayload(goat);
  return QRCode.toDataURL(payload, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#17201A',
      light: '#FFFFFF',
    },
  });
}

export async function downloadGoatQrCard(
  goat: Goat,
  farmName = 'খামার সাথী'
): Promise<void> {
  const qrDataUrl = await generateGoatQrDataUrl(goat, 480);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('QR image load failed'));
    el.src = qrDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top emerald header band
  ctx.fillStyle = '#166534';
  ctx.fillRect(0, 0, canvas.width, 118);

  ctx.fillStyle = '#ECFDF3';
  ctx.textAlign = 'center';
  ctx.font = '600 22px "Noto Sans Bengali", sans-serif';
  ctx.fillText(farmName.slice(0, 34), canvas.width / 2, 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 32px "Noto Sans Bengali", sans-serif';
  ctx.fillText('অ্যাপ-ইন্টারনাল QR পরিচয়পত্র', canvas.width / 2, 92);

  // Border around QR frame
  ctx.strokeStyle = '#E3E7DF';
  ctx.lineWidth = 3;
  ctx.strokeRect(110, 152, 500, 500);

  // QR code
  ctx.drawImage(img, 120, 162, 480, 480);

  // Goat Name
  ctx.fillStyle = '#17201A';
  ctx.font = '700 42px "Noto Sans Bengali", sans-serif';
  ctx.fillText(goat.name.slice(0, 26), canvas.width / 2, 720);

  // Tag Number
  ctx.fillStyle = '#166534';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText(`TAG: ${goat.tagNumber}`, canvas.width / 2, 774);

  // Breed & Gender
  ctx.fillStyle = '#4F5B52';
  ctx.font = '500 24px "Noto Sans Bengali", sans-serif';
  ctx.fillText(`${goat.breed} · ${goat.gender}`, canvas.width / 2, 822);

  // In-app notice footer
  ctx.fillStyle = '#6A756D';
  ctx.font = '500 18px "Noto Sans Bengali", sans-serif';
  ctx.fillText('শুধুমাত্র খামার সাথী অ্যাপের QR স্ক্যানারে ব্যবহারযোগ্য', canvas.width / 2, 868);

  ctx.strokeStyle = '#D4DBD0';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  const pngUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const safeTag = (goat.tagNumber || goat.id).replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = pngUrl;
  link.download = `${safeTag}-qr-card.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
