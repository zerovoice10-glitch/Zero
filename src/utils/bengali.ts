import type { GoatBreed } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBn(input: number | string): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBdt(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('en-IN').format(abs);
  const sign = amount < 0 ? '-' : '';
  return `${sign}৳ ${toBn(formatted)}`;
}

export function formatBnDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = BN_MONTHS[m - 1] ?? '';
  return `${toBn(d)} ${monthName} ${toBn(y)}`;
}

function getBnTimeOfDay(hours24: number): string {
  if (hours24 >= 4 && hours24 < 6) return 'ভোর';
  if (hours24 >= 6 && hours24 < 12) return 'সকাল';
  if (hours24 >= 12 && hours24 < 16) return 'দুপুর';
  if (hours24 >= 16 && hours24 < 18) return 'বিকাল';
  if (hours24 >= 18 && hours24 < 20) return 'সন্ধ্যা';
  return 'রাত';
}

export function formatBnTime(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const period = getBnTimeOfDay(h);
  const minStr = String(m).padStart(2, '0');
  return `${period} ${toBn(h12)}:${toBn(minStr)}`;
}

export function formatBnDateTime(date: Date): string {
  const d = date.getDate();
  const m = date.getMonth();
  const y = date.getFullYear();
  const monthName = BN_MONTHS[m] ?? '';
  return `${toBn(d)} ${monthName} ${toBn(y)}, ${formatBnTime(date)}`;
}

export function formatBnLastUpdated(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs >= 0 && diffMs < 60_000) {
    return 'এইমাত্র';
  }

  const sameDay =
    now.getFullYear() === date.getFullYear() &&
    now.getMonth() === date.getMonth() &&
    now.getDate() === date.getDate();
  if (sameDay) {
    return `আজ, ${formatBnTime(date)}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    yesterday.getFullYear() === date.getFullYear() &&
    yesterday.getMonth() === date.getMonth() &&
    yesterday.getDate() === date.getDate();
  if (isYesterday) {
    return `গতকাল, ${formatBnTime(date)}`;
  }

  const monthName = BN_MONTHS[date.getMonth()] ?? '';
  if (now.getFullYear() === date.getFullYear()) {
    return `${toBn(date.getDate())} ${monthName}, ${formatBnTime(date)}`;
  }
  return `${toBn(date.getDate())} ${monthName} ${toBn(date.getFullYear())}`;
}

export function extractDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'object' && value !== null) {
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTs.seconds === 'number') {
      const d = new Date(maybeTs.seconds * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }
  return null;
}

const WEIGHT_UPDATED_MAP_KEY = 'khamar_sathi_weight_updated_v1';

export function getRecordedWeightUpdatedAt(goatId: string): Date | null {
  try {
    const raw = localStorage.getItem(WEIGHT_UPDATED_MAP_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    const iso = map[goatId];
    return iso ? extractDateValue(iso) : null;
  } catch {
    return null;
  }
}

export function recordGoatWeightUpdatedAt(goatId: string, date = new Date()): void {
  try {
    const raw = localStorage.getItem(WEIGHT_UPDATED_MAP_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[goatId] = date.toISOString();
    localStorage.setItem(WEIGHT_UPDATED_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

const AGE_UPDATED_MAP_KEY = 'khamar_sathi_age_updated_v1';

export function getRecordedAgeUpdatedAt(goatId: string): Date | null {
  try {
    const raw = localStorage.getItem(AGE_UPDATED_MAP_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    const iso = map[goatId];
    return iso ? extractDateValue(iso) : null;
  } catch {
    return null;
  }
}

export function recordGoatAgeUpdatedAt(goatId: string, date = new Date()): void {
  try {
    const raw = localStorage.getItem(AGE_UPDATED_MAP_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[goatId] = date.toISOString();
    localStorage.setItem(AGE_UPDATED_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return getTodayIso();
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromIso) || !/^\d{4}-\d{2}-\d{2}$/.test(toIso)) return 0;
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function calculateAgeLabel(birthDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return 'অজানা';
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const now = new Date();
  const ny = now.getFullYear();
  const nm = now.getMonth() + 1;
  const nd = now.getDate();

  if (
    ny < by ||
    (ny === by && nm < bm) ||
    (ny === by && nm === bm && nd <= bd)
  ) {
    return '০ দিন';
  }

  let years = ny - by;
  let months = nm - bm;
  let days = nd - bd;

  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(ny, nm - 1, 0).getDate();
    days += prevMonthDays;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${toBn(years)} বছর`);
  if (months > 0) parts.push(`${toBn(months)} মাস`);
  if (days > 0 || parts.length === 0) parts.push(`${toBn(days)} দিন`);

  return parts.join(' ');
}

export const FARM_IMAGES = {
  heroBanner: '/src/assets/images/farm_hero_banner_1797285220706.jpg',
  blackBengal: '/src/assets/images/breed_black_bengal_1797285221100.jpg',
  jamnapari: '/src/assets/images/breed_jamnapari_1797285221257.jpg',
  boer: '/src/assets/images/breed_boer_1797285221610.jpg',
  totapuri: '/src/assets/images/breed_totapuri_1797593436176.jpg',
  crossbreed: '/src/assets/images/breed_crossbreed_1797593436946.jpg',
  farmerAvatar: '/src/assets/images/farmer_avatar_1797285221929.jpg',
} as const;

export function getBreedImage(breed: GoatBreed): string | null {
  switch (breed) {
    case 'ব্ল্যাক বেঙ্গল':
      return FARM_IMAGES.blackBengal;
    case 'যমুনাপাড়ি':
      return FARM_IMAGES.jamnapari;
    case 'বোয়ার':
      return FARM_IMAGES.boer;
    case 'তোতাপুরী':
      return FARM_IMAGES.totapuri;
    case 'ক্রস ব্রিড':
      return FARM_IMAGES.crossbreed;
    default:
      return null;
  }
}

export function getGoatImage(goat: {
  breed: GoatBreed;
  photoUrl?: string;
}): string | null {
  const custom = goat.photoUrl?.trim();
  if (custom) return custom;
  return getBreedImage(goat.breed);
}
