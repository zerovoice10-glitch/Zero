import { useEffect, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Volume2,
} from 'lucide-react';
import type { BreedingRecord } from '../types';
import {
  formatBnDate,
  toBn,
} from '../utils/bengali';
import {
  buildGoogleCalendarAlarmUrl,
  DEFAULT_KIDDING_ALARM_SETTINGS,
  loadRecordAlarm,
  playKiddingAlarmTone,
  sanitizeKiddingAlarmSettings,
  saveRecordAlarm,
  type KiddingAlarmSettings,
} from '../utils/kiddingAlarm';
import { BottomSheet } from './BottomSheet';

interface KiddingAlarmSheetProps {
  open: boolean;
  onClose: () => void;
  record: BreedingRecord | null;
  scopeKey?: string;
  draftSettings?: KiddingAlarmSettings;
  onDraftChange?: (settings: KiddingAlarmSettings) => void;
  onSaved?: (recordId: string, settings: KiddingAlarmSettings) => void;
}

const PRESET_DAYS = [3, 5, 7, 10, 14];

export function KiddingAlarmSheet({
  open,
  onClose,
  record,
  scopeKey,
  draftSettings,
  onDraftChange,
  onSaved,
}: KiddingAlarmSheetProps) {
  const isDraftMode = Boolean(onDraftChange);
  const [enabled, setEnabled] = useState(false);
  const [daysBefore, setDaysBefore] = useState('5');
  const [alarmTime, setAlarmTime] = useState('08:00');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifPermission, setNotifPermission] = useState<string>('default');
  const [showUnblockHint, setShowUnblockHint] = useState(false);

  useEffect(() => {
    if (!open) return;
    const current = isDraftMode
      ? sanitizeKiddingAlarmSettings(draftSettings)
      : record
        ? loadRecordAlarm(record.id, scopeKey)
        : { ...DEFAULT_KIDDING_ALARM_SETTINGS };

    setEnabled(current.enabled);
    setDaysBefore(String(current.daysBefore));
    setAlarmTime(current.alarmTime);
    setSoundEnabled(current.soundEnabled);
    setShowUnblockHint(false);
  }, [open, record?.id, scopeKey, isDraftMode]);

  // Keep browser notification permission in sync so the link auto-hides the moment Allow is set
  useEffect(() => {
    if (!open) return;
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }

    const syncPermission = () => {
      const currentPerm = Notification.permission;
      setNotifPermission(currentPerm);
      if (currentPerm === 'granted') {
        setShowUnblockHint(false);
      }
    };

    syncPermission();
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);

    let permStatus: PermissionStatus | null = null;
    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permStatus = status;
          status.onchange = syncPermission;
        })
        .catch(() => {
          // ignore browsers that do not support notifications permission query
        });
    }

    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [open]);

  const parsedDays = Math.min(30, Math.max(1, Math.round(Number(daysBefore) || 5)));

  const persistSettings = (overrides?: Partial<KiddingAlarmSettings>) => {
    const next = sanitizeKiddingAlarmSettings({
      enabled: overrides?.enabled ?? enabled,
      daysBefore: overrides?.daysBefore ?? parsedDays,
      alarmTime: overrides?.alarmTime ?? alarmTime,
      soundEnabled: overrides?.soundEnabled ?? soundEnabled,
      inAppNotificationEnabled: true,
    });

    if (isDraftMode) {
      onDraftChange?.(next);
      return next;
    }

    if (!record) return next;
    const saved = saveRecordAlarm(record.id, next, scopeKey);
    onSaved?.(record.id, saved);
    return saved;
  };

  const handleToggleAlarm = () => {
    const nextEnabled = !enabled;
    setEnabled(nextEnabled);
    const saved = persistSettings({ enabled: nextEnabled });
    if (saved.enabled && saved.soundEnabled) {
      playKiddingAlarmTone();
    }
  };

  const handleToggleSound = () => {
    const nextSound = !soundEnabled;
    setSoundEnabled(nextSound);
    persistSettings({ soundEnabled: nextSound });
  };

  const handleNotificationClick = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    let result: NotificationPermission = Notification.permission;
    if (result !== 'granted') {
      try {
        result = await Notification.requestPermission();
      } catch {
        result = Notification.permission;
      }
    }
    setNotifPermission(result);
    if (result === 'granted') {
      setShowUnblockHint(false);
    } else if (result === 'denied') {
      setShowUnblockHint((prev) => !prev);
    }
  };

  const googleCalendarUrl = record
    ? buildGoogleCalendarAlarmUrl(record, parsedDays, alarmTime)
    : null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="অ্যালার্ম"
      subtitle={
        record
          ? `${record.motherName} · প্রজনন ${formatBnDate(record.matingDate)}`
          : 'এই গর্ভধারণের জন্য আলাদা অ্যালার্ম সেট করুন'
      }
      headerRight={
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="অ্যালার্ম অন বা অফ করুন"
          onClick={handleToggleAlarm}
          className="min-h-[40px] pl-2 pr-0.5 inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <span
            className={`text-xs font-bold ${
              enabled ? 'text-[#166534]' : 'text-[#6A756D]'
            }`}
          >
            {enabled ? 'অন' : 'অফ'}
          </span>
          <span
            aria-hidden="true"
            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
              enabled ? 'bg-[#166534] justify-end' : 'bg-[#CBD5CE] justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
          </span>
        </button>
      }
    >
      <div className="space-y-4">
        {/* Days Before Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#3C4B40]">
            প্রসবের কত দিন আগে অ্যালার্ম বাজবে?
          </label>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_DAYS.map((d) => {
              const selected = parsedDays === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDaysBefore(String(d));
                    persistSettings({ daysBefore: d });
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#166534] text-white'
                      : 'border border-[#D4DBD0] bg-white text-[#3C4B40] hover:bg-[#F3F5F0]'
                  }`}
                >
                  {toBn(d)} দিন আগে
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                কাস্টম দিন (১–৩০)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                required
                value={daysBefore}
                onChange={(e) => {
                  const val = e.target.value;
                  setDaysBefore(val);
                  const num = Number(val);
                  if (Number.isFinite(num) && num >= 1 && num <= 30) {
                    persistSettings({ daysBefore: Math.round(num) });
                  }
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4B40] mb-1">
                অ্যালার্মের সময়
              </label>
              <input
                type="time"
                required
                value={alarmTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setAlarmTime(val);
                  if (/^\d{2}:\d{2}$/.test(val)) {
                    persistSettings({ alarmTime: val });
                  }
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D4DBD0] text-sm tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Compact Sound Test + ON/OFF Toggle */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => playKiddingAlarmTone()}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] text-[#166534] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>শব্দ শুনুন</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            aria-label="অ্যালার্ম সাউন্ড অন বা অফ করুন"
            onClick={handleToggleSound}
            className="min-h-[40px] pl-2 pr-0.5 inline-flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <span
              className={`text-xs font-bold ${
                soundEnabled ? 'text-[#166534]' : 'text-[#6A756D]'
              }`}
            >
              {soundEnabled ? 'অন' : 'অফ'}
            </span>
            <span
              aria-hidden="true"
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                soundEnabled
                  ? 'bg-[#166534] justify-end'
                  : 'bg-[#CBD5CE] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
            </span>
          </button>
        </div>

        {/* Minimal Clickable Notification Text (Auto-Hides Once Allowed) */}
        {(notifPermission === 'default' || notifPermission === 'denied') && (
          <div className="space-y-1">
            <button
              type="button"
              onClick={handleNotificationClick}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#166534] hover:underline text-left cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>
                {notifPermission === 'denied'
                  ? 'ব্রাউজার সেটিংস থেকে নোটিফিকেশন চালু করুন'
                  : 'ফোনের নোটিফিকেশন চালু করুন'}
              </span>
            </button>
            {showUnblockHint && notifPermission === 'denied' && (
              <p className="text-[11px] text-[#556358] leading-relaxed pl-5">
                ঠিকানাবারের তালা বা সেটিংস আইকন → Notifications → Allow দিন (চালু হলেই এই লেখা চলে যাবে)।
              </p>
            )}
          </div>
        )}

        {/* Compact Left-Aligned Direct Google Calendar Alarm Link */}
        {googleCalendarUrl && (
          <div className="pt-2 border-t border-[#EEF1EA] flex justify-start">
            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="সেট ক্যালেন্ডার এলার্ম"
              title="সরাসরি Google Calendar-এ অ্যালার্ম সেভ করুন"
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] text-[#166534] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
              <span>সেট ক্যালেন্ডার এলার্ম</span>
            </a>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
