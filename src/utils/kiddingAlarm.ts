import type { BreedingRecord } from '../types';
import { addDaysIso, daysBetweenIso, formatBnDate, getTodayIso, toBn } from './bengali';

export interface KiddingAlarmSettings {
  enabled: boolean;
  daysBefore: number;
  alarmTime: string; // HH:MM (24-hour)
  soundEnabled: boolean;
  inAppNotificationEnabled?: boolean;
  inAppFallbackEnabled?: boolean;
}

export interface DueKiddingAlarm {
  record: BreedingRecord;
  daysRemaining: number;
  alarmDate: string;
  settings: KiddingAlarmSettings;
}

export const DEFAULT_KIDDING_ALARM_SETTINGS: KiddingAlarmSettings = {
  enabled: false,
  daysBefore: 5,
  alarmTime: '08:00',
  soundEnabled: true,
  inAppNotificationEnabled: true,
  inAppFallbackEnabled: false,
};

const RECORD_ALARMS_PREFIX = 'khamar_sathi_kidding_alarms_v2_';
const DISMISSED_PREFIX = 'khamar_sathi_kidding_alarm_dismissed_v2_';
export const KIDDING_ALARM_EVENT = 'khamar-kidding-alarm-changed';

function getStorageKey(scopeKey?: string): string {
  return `${RECORD_ALARMS_PREFIX}${scopeKey || 'default'}`;
}

export function sanitizeKiddingAlarmSettings(
  raw?: Partial<KiddingAlarmSettings> | null
): KiddingAlarmSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_KIDDING_ALARM_SETTINGS };
  }
  const days = Number(raw.daysBefore);
  const alarmTime =
    typeof raw.alarmTime === 'string' && /^\d{2}:\d{2}$/.test(raw.alarmTime)
      ? raw.alarmTime
      : DEFAULT_KIDDING_ALARM_SETTINGS.alarmTime;
  return {
    enabled: Boolean(raw.enabled),
    daysBefore: Number.isFinite(days)
      ? Math.min(30, Math.max(1, Math.round(days)))
      : DEFAULT_KIDDING_ALARM_SETTINGS.daysBefore,
    alarmTime,
    soundEnabled:
      typeof raw.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_KIDDING_ALARM_SETTINGS.soundEnabled,
    inAppNotificationEnabled:
      typeof raw.inAppNotificationEnabled === 'boolean'
        ? raw.inAppNotificationEnabled
        : true,
    inAppFallbackEnabled: Boolean(raw.inAppFallbackEnabled),
  };
}

export function loadAllRecordAlarms(
  scopeKey?: string
): Record<string, KiddingAlarmSettings> {
  try {
    const raw = localStorage.getItem(getStorageKey(scopeKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<KiddingAlarmSettings>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, KiddingAlarmSettings> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (id && entry && typeof entry === 'object') {
        result[id] = sanitizeKiddingAlarmSettings(entry);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function loadRecordAlarm(
  recordId: string,
  scopeKey?: string
): KiddingAlarmSettings {
  const all = loadAllRecordAlarms(scopeKey);
  return all[recordId]
    ? { ...all[recordId] }
    : { ...DEFAULT_KIDDING_ALARM_SETTINGS };
}

export function saveRecordAlarm(
  recordId: string,
  settings: KiddingAlarmSettings,
  scopeKey?: string
): KiddingAlarmSettings {
  const sanitized = sanitizeKiddingAlarmSettings(settings);
  try {
    const all = loadAllRecordAlarms(scopeKey);
    all[recordId] = sanitized;
    localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(all));
    window.dispatchEvent(new CustomEvent(KIDDING_ALARM_EVENT));
  } catch {
    // ignore storage quota errors
  }
  return sanitized;
}

export function deleteRecordAlarm(recordId: string, scopeKey?: string): void {
  try {
    const all = loadAllRecordAlarms(scopeKey);
    if (recordId in all) {
      delete all[recordId];
      localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(all));
      window.dispatchEvent(new CustomEvent(KIDDING_ALARM_EVENT));
    }
  } catch {
    // ignore storage errors
  }
}

export function hasAlarmTimeReached(alarmTime: string, now = new Date()): boolean {
  const [hStr, mStr] = alarmTime.split(':');
  const targetH = Number(hStr);
  const targetM = Number(mStr);
  if (!Number.isFinite(targetH) || !Number.isFinite(targetM)) return true;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return currentMinutes >= targetMinutes;
}

export function getDueKiddingAlarmsForRecords(
  records: BreedingRecord[],
  alarmMap: Record<string, KiddingAlarmSettings>,
  todayIso = getTodayIso(),
  now = new Date()
): DueKiddingAlarm[] {
  const due: DueKiddingAlarm[] = [];
  for (const record of records) {
    if (record.status !== 'গর্ভধারণ চলছে') continue;
    const settings = alarmMap[record.id];
    if (!settings || !settings.enabled) continue;

    const daysRemaining = daysBetweenIso(todayIso, record.expectedBirthDate);
    if (daysRemaining > settings.daysBefore || daysRemaining < -7) continue;

    const timeReached =
      hasAlarmTimeReached(settings.alarmTime, now) || daysRemaining <= 0;
    if (!timeReached) continue;

    due.push({
      record,
      daysRemaining,
      alarmDate: addDaysIso(record.expectedBirthDate, -settings.daysBefore),
      settings,
    });
  }
  return due.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function isAlarmDismissedToday(
  signature: string,
  todayIso = getTodayIso()
): boolean {
  try {
    return localStorage.getItem(`${DISMISSED_PREFIX}${todayIso}`) === signature;
  } catch {
    return false;
  }
}

export function markAlarmDismissedToday(
  signature: string,
  todayIso = getTodayIso()
): void {
  try {
    localStorage.setItem(`${DISMISSED_PREFIX}${todayIso}`, signature);
  } catch {
    // ignore storage errors
  }
}

export function playKiddingAlarmTone(): boolean {
  if (typeof window === 'undefined') return false;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66, 880, 1174.66, 1318.51];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);

      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.19);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.2);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
    return true;
  } catch {
    return false;
  }
}

export function buildGoogleCalendarAlarmUrl(
  record: BreedingRecord,
  daysBefore: number,
  alarmTime: string
): string {
  const alarmDateIso = addDaysIso(record.expectedBirthDate, -daysBefore);
  const [rawH = '08', rawM = '00'] = alarmTime.split(':');
  const startH = Math.min(23, Math.max(0, Number(rawH) || 8));
  const startM = Math.min(59, Math.max(0, Number(rawM) || 0));
  const endTotalMin = Math.min(23 * 60 + 59, startH * 60 + startM + 30);
  const endH = Math.floor(endTotalMin / 60);
  const endM = endTotalMin % 60;

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const dateCompact = alarmDateIso.replace(/-/g, '');
  const startStamp = `${dateCompact}T${pad2(startH)}${pad2(startM)}00`;
  const endStamp = `${dateCompact}T${pad2(endH)}${pad2(endM)}00`;

  const title = `বাচ্চা প্রসব অ্যালার্ম: ${record.motherName}`;
  const details = [
    `মা ছাগী: ${record.motherName}`,
    `পাঁঠা: ${record.sireName}`,
    `সম্ভাব্য প্রসবের তারিখ: ${formatBnDate(record.expectedBirthDate)} (প্রসবের ${toBn(daysBefore)} দিন আগে অ্যালার্ম)`,
    'খামার সাথী অ্যাপ থেকে যুক্ত',
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startStamp}/${endStamp}`,
    details,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
