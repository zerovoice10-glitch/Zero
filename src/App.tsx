import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  type ConfirmationResult,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  AlarmClock,
  AlertCircle,
  Baby,
  Home,
  LayoutGrid,
  Plus,
  ScanLine,
  Settings,
  Sprout,
  Syringe,
  Wallet,
} from 'lucide-react';
import { AddGoatSheet } from './components/AddGoatSheet';
import { AuthLanding } from './components/AuthLanding';
import { subscribeOpenSheetCount } from './components/BottomSheet';
import { BreedingTab } from './components/BreedingTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FarmSettingsSheet } from './components/FarmSettingsSheet';
import { FinanceTab } from './components/FinanceTab';
import { GoatProfileView } from './components/GoatProfileView';
import { HealthTab } from './components/HealthTab';
import { HerdTab } from './components/HerdTab';
import { OverviewTab } from './components/OverviewTab';
import { QrScannerSheet } from './components/QrScannerSheet';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from './firebase';
import {
  addBreedingRecord,
  addGoat,
  addHealthRecord,
  addTransaction,
  completeBreedingRecord,
  deleteBreedingRecord,
  deleteDailyLog,
  deleteGoat,
  deleteHealthRecord,
  deleteTransaction,
  ensureFarmProfile,
  saveDailyLog,
  seedSampleFarmData,
  toggleHealthRecord,
  updateFarmProfile,
  updateGoat,
  updateGoatPhoto,
} from './services/farmService';
import {
  createLocalId,
  loadLocalGuestStore,
  saveLocalGuestStore,
  seedLocalGuestStore,
  type LocalAddBreedingPayload,
  type LocalAddGoatPayload,
  type LocalAddHealthPayload,
  type LocalAddTxPayload,
  type LocalGuestStore,
  type LocalUpdateBreedingPayload,
} from './services/localGuestService';
import type {
  BreedingRecord,
  DailyLog,
  FarmProfile,
  Goat,
  GoatStatus,
  HealthRecord,
  NavTab,
  Transaction,
} from './types';
import {
  FARM_IMAGES,
  formatBnDate,
  getTodayIso,
  recordGoatWeightUpdatedAt,
  toBn,
} from './utils/bengali';
import {
  deleteRecordAlarm,
  getDueKiddingAlarmsForRecords,
  isAlarmDismissedToday,
  KIDDING_ALARM_EVENT,
  loadAllRecordAlarms,
  markAlarmDismissedToday,
  playKiddingAlarmTone,
  type DueKiddingAlarm,
} from './utils/kiddingAlarm';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'overview', label: 'সারসংক্ষেপ', icon: LayoutGrid },
  { id: 'herd', label: 'পাল', icon: Sprout },
  { id: 'health', label: 'স্বাস্থ্য', icon: Syringe },
  { id: 'breeding', label: 'প্রজনন', icon: Baby },
  { id: 'finance', label: 'হিসাব', icon: Wallet },
];

function formatPhoneE164(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+')) return cleaned;
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return `+88${cleaned}`;
  }
  if (cleaned.startsWith('8801') && cleaned.length === 13) {
    return `+${cleaned}`;
  }
  return `+880${cleaned.replace(/^0+/, '')}`;
}

function getAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  return '';
}

function translateAuthError(err: unknown): string {
  const code = getAuthErrorCode(err);

  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'এই লগইন পদ্ধতিটি এখনো Firebase Console-এ চালু করা হয়নি। Authentication > Sign-in method থেকে এটি সক্রিয় করুন।';
    case 'auth/unauthorized-domain':
      return 'এই ওয়েব ডোমেইনটি Firebase Console > Authentication > Settings > Authorized domains তালিকায় অনুমোদিত নয়।';
    case 'auth/billing-not-enabled':
      return 'ফোন OTP (SMS) পাঠানোর জন্য Firebase প্রজেক্টে Blaze বিলিং সক্রিয় থাকতে হবে।';
    case 'auth/invalid-app-credential':
    case 'auth/app-not-authorized':
      return 'ফোন যাচাইকরণ (reCAPTCHA / App credential) অনুমোদিত হয়নি। অনুমোদিত ডোমেইন ও Sign-in পদ্ধতি পরীক্ষা করুন।';
    case 'auth/quota-exceeded':
      return 'আজকের SMS OTP সীমা পূর্ণ হয়ে গেছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    case 'auth/network-request-failed':
      return 'ইন্টারনেট সংযোগে সমস্যা হয়েছে। নেটওয়ার্ক পরীক্ষা করে আবার চেষ্টা করুন।';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।';
    case 'auth/email-already-in-use':
      return 'এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে লগইন করুন।';
    case 'auth/weak-password':
      return 'পাসওয়ার্ডটি অত্যন্ত দুর্বল। কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।';
    case 'auth/invalid-email':
      return 'সঠিক ইমেইল ঠিকানা লিখুন।';
    case 'auth/invalid-phone-number':
      return 'সঠিক মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX বা +88017XXXXXXXX)।';
    case 'auth/invalid-verification-code':
      return 'প্রদত্ত OTP কোডটি সঠিক নয়। আবার যাচাই করে লিখুন।';
    case 'auth/code-expired':
      return 'OTP কোডের মেয়াদ শেষ হয়ে গেছে। নতুন করে কোড পাঠান।';
    case 'auth/too-many-requests':
      return 'অতিরিক্ত চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
    case 'auth/popup-closed-by-user':
      return 'লগইন উইন্ডো বন্ধ করা হয়েছে। পুনরায় চেষ্টা করুন।';
    case 'auth/captcha-check-failed':
      return 'নিরাপত্তা যাচাই (reCAPTCHA) সম্পন্ন হয়নি। আবার চেষ্টা করুন।';
    default:
      return `লগইন সম্পন্ন করা যায়নি${code ? ` (${code})` : ''}। অনুগ্রহ করে আবার চেষ্টা করুন।`;
  }
}

function FarmDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isLocalGuest, setIsLocalGuest] = useState(false);
  const [localStore, setLocalStore] = useState<LocalGuestStore | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [isOfflineNotice, setIsOfflineNotice] = useState(false);
  const [retryingConnection, setRetryingConnection] = useState(false);
  const profileEnsuredUidRef = useRef<string | null>(null);
  const [phoneConfirmation, setPhoneConfirmation] =
    useState<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedGoatId, setSelectedGoatId] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addGoatOpen, setAddGoatOpen] = useState(false);
  const [openDailyLogSignal, setOpenDailyLogSignal] = useState(0);
  const [openSheetCount, setOpenSheetCount] = useState(0);
  const [keyboardActive, setKeyboardActive] = useState(false);

  useEffect(() => {
    return subscribeOpenSheetCount(setOpenSheetCount);
  }, []);

  // Hide mobile bottom nav whenever a search/text input is focused or soft keyboard opens
  useEffect(() => {
    const isTextInputElement = (el: Element | null): boolean => {
      if (!el || !(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        const type = (el as HTMLInputElement).type.toLowerCase();
        return ![
          'checkbox',
          'radio',
          'button',
          'submit',
          'reset',
          'file',
          'range',
          'color',
          'hidden',
        ].includes(type);
      }
      return false;
    };

    let blurTimer: number | null = null;
    let baselineHeight = window.innerHeight;
    let viewportWasShrunk = false;

    const handleFocusIn = (e: FocusEvent) => {
      if (isTextInputElement(e.target as Element | null)) {
        if (blurTimer !== null) {
          window.clearTimeout(blurTimer);
          blurTimer = null;
        }
        setKeyboardActive(true);
      }
    };

    const handleFocusOut = () => {
      if (blurTimer !== null) {
        window.clearTimeout(blurTimer);
      }
      blurTimer = window.setTimeout(() => {
        blurTimer = null;
        if (!isTextInputElement(document.activeElement)) {
          viewportWasShrunk = false;
          setKeyboardActive(false);
        }
      }, 80);
    };

    const handleViewportResize = () => {
      const vv = window.visualViewport;
      if (!vv) return;
      if (!isTextInputElement(document.activeElement)) {
        baselineHeight = Math.max(baselineHeight, window.innerHeight, vv.height);
      }
      const shrunk = baselineHeight - vv.height > 130;
      if (shrunk) {
        viewportWasShrunk = true;
        setKeyboardActive(true);
      } else if (viewportWasShrunk) {
        viewportWasShrunk = false;
        setKeyboardActive(false);
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.visualViewport?.addEventListener('resize', handleViewportResize);

    return () => {
      if (blurTimer !== null) window.clearTimeout(blurTimer);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
    };
  }, []);

  // Live Firestore State
  const [profile, setProfile] = useState<FarmProfile | null>(null);
  const [goats, setGoats] = useState<Goat[]>([]);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<BreedingRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setIsLocalGuest(false);
        setPhoneConfirmation(null);
        setRuntimeError(null);
        try {
          const ok = await ensureFarmProfile(nextUser.uid, {
            displayName: nextUser.displayName,
            isAnonymous: nextUser.isAnonymous,
          });
          if (ok) {
            profileEnsuredUidRef.current = nextUser.uid;
            setIsOfflineNotice(false);
          } else {
            setIsOfflineNotice(true);
          }
        } catch (err) {
          console.error(err);
        }
      } else {
        profileEnsuredUidRef.current = null;
        setIsOfflineNotice(false);
        setProfile(null);
        setGoats([]);
        setHealthRecords([]);
        setBreedingRecords([]);
        setTransactions([]);
        setDailyLogs([]);
        setLoadingData(false);
      }
    });
    return () => {
      unsub();
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore already-cleared or detached widget
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  // Auto-retry profile sync when connectivity returns
  useEffect(() => {
    const handleOnline = async () => {
      setIsOfflineNotice(false);
      if (user && !isLocalGuest && profileEnsuredUidRef.current !== user.uid) {
        try {
          const ok = await ensureFarmProfile(user.uid, {
            displayName: user.displayName,
            isAnonymous: user.isAnonymous,
          });
          if (ok) {
            profileEnsuredUidRef.current = user.uid;
          } else {
            setIsOfflineNotice(true);
          }
        } catch (err) {
          console.error(err);
        }
      }
    };
    const handleOffline = () => {
      if (!isLocalGuest) {
        setIsOfflineNotice(true);
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, isLocalGuest]);

  // Scoped Firestore listeners gated on authReady && uid
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || isLocalGuest) return;
    setLoadingData(true);
    setRuntimeError(null);

    const loadingFallbackTimer = window.setTimeout(() => {
      setLoadingData(false);
    }, 4500);

    const onListenerError = (err: unknown, op: OperationType, path: string) => {
      if (isFirestoreOfflineError(err)) {
        setIsOfflineNotice(true);
        setLoadingData(false);
        return;
      }
      try {
        handleFirestoreError(err, op, path);
      } catch (logged) {
        console.error(logged);
        setRuntimeError(
          'সার্ভার থেকে তথ্য লোড করা যায়নি। অনুগ্রহ করে ইন্টারনেট সংযোগ বা অ্যাকাউন্ট যাচাই করুন।'
        );
        setLoadingData(false);
      }
    };

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.metadata.fromCache) {
          setIsOfflineNotice(false);
        }
        if (snap.exists()) {
          setProfile({ id: snap.id, ...(snap.data() as Omit<FarmProfile, 'id'>) });
        }
        setLoadingData(false);
      },
      (err) => onListenerError(err, OperationType.GET, `users/${uid}`)
    );

    const goatsQ = query(
      collection(db, 'goats'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubGoats = onSnapshot(
      goatsQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Goat, 'id'>),
        }));
        rows.sort((a, b) => a.tagNumber.localeCompare(b.tagNumber));
        setGoats(rows);
      },
      (err) => onListenerError(err, OperationType.LIST, 'goats')
    );

    const healthQ = query(
      collection(db, 'healthRecords'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubHealth = onSnapshot(
      healthQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<HealthRecord, 'id'>),
        }));
        rows.sort((a, b) => {
          if (a.completed !== b.completed) return a.completed ? 1 : -1;
          return (a.nextDueDate || a.date).localeCompare(b.nextDueDate || b.date);
        });
        setHealthRecords(rows);
      },
      (err) => onListenerError(err, OperationType.LIST, 'healthRecords')
    );

    const breedingQ = query(
      collection(db, 'breedingRecords'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubBreeding = onSnapshot(
      breedingQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BreedingRecord, 'id'>),
        }));
        rows.sort((a, b) => a.expectedBirthDate.localeCompare(b.expectedBirthDate));
        setBreedingRecords(rows);
      },
      (err) => onListenerError(err, OperationType.LIST, 'breedingRecords')
    );

    const txQ = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(150)
    );
    const unsubTx = onSnapshot(
      txQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Transaction, 'id'>),
        }));
        rows.sort((a, b) => b.date.localeCompare(a.date));
        setTransactions(rows);
      },
      (err) => onListenerError(err, OperationType.LIST, 'transactions')
    );

    const dailyQ = query(
      collection(db, 'dailyLogs'),
      where('ownerId', '==', uid),
      limit(60)
    );
    const unsubDaily = onSnapshot(
      dailyQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DailyLog, 'id'>),
        }));
        rows.sort((a, b) => b.date.localeCompare(a.date));
        setDailyLogs(rows);
      },
      (err) => onListenerError(err, OperationType.LIST, 'dailyLogs')
    );

    return () => {
      window.clearTimeout(loadingFallbackTimer);
      unsubProfile();
      unsubGoats();
      unsubHealth();
      unsubBreeding();
      unsubTx();
      unsubDaily();
    };
  }, [authReady, uid, isLocalGuest]);

  const activeProfile = isLocalGuest ? (localStore?.profile ?? null) : profile;

  const activeGoats = useMemo(() => {
    if (!isLocalGuest) return goats;
    return [...(localStore?.goats ?? [])].sort((a, b) =>
      a.tagNumber.localeCompare(b.tagNumber)
    );
  }, [isLocalGuest, localStore?.goats, goats]);

  const activeHealth = useMemo(() => {
    if (!isLocalGuest) return healthRecords;
    return [...(localStore?.healthRecords ?? [])].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return (a.nextDueDate || a.date).localeCompare(b.nextDueDate || b.date);
    });
  }, [isLocalGuest, localStore?.healthRecords, healthRecords]);

  const activeBreeding = useMemo(() => {
    if (!isLocalGuest) return breedingRecords;
    return [...(localStore?.breedingRecords ?? [])].sort((a, b) =>
      a.expectedBirthDate.localeCompare(b.expectedBirthDate)
    );
  }, [isLocalGuest, localStore?.breedingRecords, breedingRecords]);

  const alarmScopeKey = isLocalGuest ? 'local_guest' : (uid ?? 'default');
  const [dueKiddingAlarms, setDueKiddingAlarms] = useState<DueKiddingAlarm[]>([]);
  const lastRungSignatureRef = useRef<string | null>(null);

  useEffect(() => {
    const evaluateAlarms = () => {
      const alarmMap = loadAllRecordAlarms(alarmScopeKey);
      const todayIso = getTodayIso();
      const due = getDueKiddingAlarmsForRecords(
        activeBreeding,
        alarmMap,
        todayIso
      );
      if (due.length === 0) {
        setDueKiddingAlarms([]);
        return;
      }

      const signature = due
        .map(
          (d) =>
            `${d.record.id}:${d.record.expectedBirthDate}:${d.settings.daysBefore}:${d.settings.alarmTime}`
        )
        .join('|');
      if (isAlarmDismissedToday(signature, todayIso)) {
        setDueKiddingAlarms([]);
        return;
      }

      setDueKiddingAlarms(due);

      if (lastRungSignatureRef.current !== `${todayIso}:${signature}`) {
        lastRungSignatureRef.current = `${todayIso}:${signature}`;
        if (due.some((d) => d.settings.soundEnabled)) {
          playKiddingAlarmTone();
        }
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          const first = due[0];
          const remainingText =
            first.daysRemaining > 0
              ? `প্রসবের আর ${toBn(first.daysRemaining)} দিন বাকি`
              : first.daysRemaining === 0
                ? 'আজই সম্ভাব্য প্রসবের দিন'
                : `সম্ভাব্য তারিখ ${toBn(Math.abs(first.daysRemaining))} দিন আগে পেরিয়েছে`;
          try {
            new Notification('বাচ্চা প্রসব অ্যালার্ম — খামার সাথী', {
              body: `${first.record.motherName}: ${remainingText} (${formatBnDate(first.record.expectedBirthDate)})`,
            });
          } catch {
            // ignore notification errors in restricted frames
          }
        }
      }
    };

    evaluateAlarms();
    window.addEventListener(KIDDING_ALARM_EVENT, evaluateAlarms);
    const intervalId = window.setInterval(evaluateAlarms, 60_000);
    return () => {
      window.removeEventListener(KIDDING_ALARM_EVENT, evaluateAlarms);
      window.clearInterval(intervalId);
    };
  }, [activeBreeding, alarmScopeKey]);

  const dismissKiddingAlarmBanner = () => {
    const signature = dueKiddingAlarms
      .map(
        (d) =>
          `${d.record.id}:${d.record.expectedBirthDate}:${d.settings.daysBefore}:${d.settings.alarmTime}`
      )
      .join('|');
    if (signature) {
      markAlarmDismissedToday(signature, getTodayIso());
    }
    setDueKiddingAlarms([]);
  };

  const activeTransactions = useMemo(() => {
    if (!isLocalGuest) return transactions;
    return [...(localStore?.transactions ?? [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [isLocalGuest, localStore?.transactions, transactions]);

  const activeDailyLogs = useMemo(() => {
    if (!isLocalGuest) return dailyLogs;
    return [...(localStore?.dailyLogs ?? [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [isLocalGuest, localStore?.dailyLogs, dailyLogs]);

  const selectedGoat = useMemo(
    () => activeGoats.find((g) => g.id === selectedGoatId) || null,
    [activeGoats, selectedGoatId]
  );

  const clearMessages = () => {
    setAuthError(null);
    setAuthInfo(null);
  };

  const handleGoogleSignIn = async () => {
    clearMessages();
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(translateAuthError(err));
    }
  };

  const handleGuestSignIn = async () => {
    clearMessages();
    try {
      await signInAnonymously(auth);
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation' ||
        code === 'auth/unauthorized-domain'
      ) {
        const store = loadLocalGuestStore();
        setLocalStore(store);
        setIsLocalGuest(true);
        setLoadingData(false);
        return;
      }
      setAuthError(translateAuthError(err));
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    clearMessages();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      setAuthError(translateAuthError(err));
    }
  };

  const handleEmailSignUp = async (
    name: string,
    email: string,
    password: string
  ) => {
    clearMessages();
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (name) {
        await updateProfile(cred.user, { displayName: name });
      }
      sendEmailVerification(cred.user).catch(() => {});
    } catch (err) {
      setAuthError(translateAuthError(err));
    }
  };

  const handlePasswordReset = async (email: string) => {
    clearMessages();
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthInfo('পাসওয়ার্ড রিসেট করার লিংক আপনার ইমেইলে পাঠানো হয়েছে।');
    } catch (err) {
      setAuthError(translateAuthError(err));
    }
  };

  const handleSendPhoneOtp = async (rawPhone: string) => {
    clearMessages();
    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore already-cleared or detached widget
        }
        recaptchaRef.current = null;
      }
      const container = document.getElementById('recaptcha-container');
      if (container) {
        container.innerHTML = '';
      }
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
        size: 'normal',
      });
      recaptchaRef.current = verifier;
      await verifier.render();
      const formattedPhone = formatPhoneE164(rawPhone);
      const confirmation = await signInWithPhoneNumber(
        auth,
        formattedPhone,
        verifier
      );
      setPhoneConfirmation(confirmation);
      setAuthInfo(`${formattedPhone} নম্বরে OTP কোড পাঠানো হয়েছে।`);
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore already-cleared or detached widget
        }
        recaptchaRef.current = null;
      }
      setAuthError(translateAuthError(err));
    }
  };

  const handleVerifyPhoneOtp = async (otpCode: string) => {
    clearMessages();
    if (!phoneConfirmation) return;
    try {
      await phoneConfirmation.confirm(otpCode);
    } catch (err) {
      setAuthError(translateAuthError(err));
    }
  };

  const handleSignOut = async () => {
    setSettingsOpen(false);
    setSelectedGoatId(null);
    setScannerOpen(false);
    setAddGoatOpen(false);
    setOpenDailyLogSignal(0);
    setRuntimeError(null);
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore already-cleared or detached widget
      }
      recaptchaRef.current = null;
    }
    if (isLocalGuest) {
      setIsLocalGuest(false);
      setLocalStore(null);
      return;
    }
    await signOut(auth);
  };

  // Unified data mutations (Firebase OR Local Guest fallback)
  const updateLocalStore = (updater: (prev: LocalGuestStore) => LocalGuestStore) => {
    setLocalStore((prev) => {
      const base = prev || loadLocalGuestStore();
      const next = updater(base);
      saveLocalGuestStore(next);
      return next;
    });
  };

  const handleAddGoat = async (payload: LocalAddGoatPayload) => {
    const nowIso = new Date().toISOString();
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        goats: [
          ...prev.goats,
          {
            id: createLocalId('goat'),
            ownerId: 'local_guest',
            weightUpdatedAtIso: nowIso,
            ...payload,
          },
        ],
      }));
      return;
    }
    if (!user) return;
    const newId = await addGoat(user.uid, payload);
    if (newId) {
      recordGoatWeightUpdatedAt(newId);
    }
  };

  const handleUpdateGoat = async (
    goatId: string,
    currentStatus: GoatStatus,
    payload: LocalAddGoatPayload
  ) => {
    const prevGoat = activeGoats.find((g) => g.id === goatId);
    const nextWeight = Number(Number(payload.weightKg).toFixed(1));
    const weightChanged =
      currentStatus !== 'মৃত' &&
      Boolean(prevGoat && Number(prevGoat.weightKg.toFixed(1)) !== nextWeight);
    const nowIso = new Date().toISOString();

    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        goats: prev.goats.map((g) =>
          g.id !== goatId
            ? g
            : currentStatus === 'মৃত'
              ? { ...g, notes: payload.notes }
              : {
                  ...g,
                  ...payload,
                  ...(weightChanged ? { weightUpdatedAtIso: nowIso } : {}),
                }
        ),
      }));
      return;
    }
    if (weightChanged) {
      recordGoatWeightUpdatedAt(goatId);
    }
    await updateGoat(goatId, currentStatus, payload, {
      weightChanged,
    });
  };

  const handleUpdateGoatPhoto = async (goatId: string, photoUrl: string) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        goats: prev.goats.map((g) =>
          g.id === goatId ? { ...g, photoUrl } : g
        ),
      }));
      return;
    }
    await updateGoatPhoto(goatId, photoUrl);
  };

  const handleDeleteGoat = async (goatId: string) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        goats: prev.goats.filter((g) => g.id !== goatId),
        healthRecords: prev.healthRecords.filter((h) => h.goatId !== goatId),
        breedingRecords: prev.breedingRecords.filter((b) => b.motherId !== goatId),
      }));
      return;
    }
    await deleteGoat(goatId);
  };

  const handleAddHealth = async (payload: LocalAddHealthPayload) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        healthRecords: [
          ...prev.healthRecords,
          { id: createLocalId('health'), ownerId: 'local_guest', ...payload },
        ],
      }));
      return;
    }
    if (!user) return;
    await addHealthRecord(user.uid, payload);
  };

  const handleToggleHealth = async (record: HealthRecord) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.map((h) =>
          h.id === record.id ? { ...h, completed: !record.completed } : h
        ),
      }));
      return;
    }
    await toggleHealthRecord(record.id, !record.completed);
  };

  const handleDeleteHealth = async (recordId: string) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        healthRecords: prev.healthRecords.filter((h) => h.id !== recordId),
      }));
      return;
    }
    await deleteHealthRecord(recordId);
  };

  const handleAddBreeding = async (
    payload: LocalAddBreedingPayload
  ): Promise<string | undefined> => {
    if (isLocalGuest) {
      const newId = createLocalId('breed');
      updateLocalStore((prev) => ({
        ...prev,
        breedingRecords: [
          ...prev.breedingRecords,
          {
            id: newId,
            ownerId: 'local_guest',
            status: 'গর্ভধারণ চলছে',
            kidsCount: 0,
            ...payload,
          },
        ],
      }));
      return newId;
    }
    if (!user) return undefined;
    return await addBreedingRecord(user.uid, payload);
  };

  const handleCompleteBreeding = async (
    recordId: string,
    currentStatus: BreedingRecord['status'],
    payload: LocalUpdateBreedingPayload
  ) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        breedingRecords: prev.breedingRecords.map((b) =>
          b.id !== recordId
            ? b
            : currentStatus !== 'গর্ভধারণ চলছে'
              ? { ...b, notes: payload.notes }
              : { ...b, ...payload }
        ),
      }));
      return;
    }
    await completeBreedingRecord(recordId, currentStatus, payload);
  };

  const handleDeleteBreeding = async (recordId: string) => {
    deleteRecordAlarm(recordId, alarmScopeKey);
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        breedingRecords: prev.breedingRecords.filter((b) => b.id !== recordId),
      }));
      return;
    }
    await deleteBreedingRecord(recordId);
  };

  const handleAddTransaction = async (payload: LocalAddTxPayload) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        transactions: [
          ...prev.transactions,
          { id: createLocalId('tx'), ownerId: 'local_guest', ...payload },
        ],
      }));
      return;
    }
    if (!user) return;
    await addTransaction(user.uid, payload);
  };

  const handleDeleteTransaction = async (txId: string) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      }));
      return;
    }
    await deleteTransaction(txId);
  };

  const handleSaveDailyLog = async (payload: {
    existingLogId?: string;
    date: string;
    milkLiters: number;
    greenGrassKg: number;
    concentrateKg: number;
    notes: string;
  }) => {
    const { existingLogId, ...logData } = payload;
    if (isLocalGuest) {
      const id = existingLogId || `local_guest_${logData.date}`;
      updateLocalStore((prev) => {
        const exists = prev.dailyLogs.some((d) => d.id === id);
        const row: DailyLog = { id, ownerId: 'local_guest', ...logData };
        return {
          ...prev,
          dailyLogs: exists
            ? prev.dailyLogs.map((d) => (d.id === id ? row : d))
            : [...prev.dailyLogs, row],
        };
      });
      return;
    }
    if (!user) return;
    await saveDailyLog(user.uid, { existingLogId, ...logData });
  };

  const handleDeleteDailyLog = async (logId: string) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        dailyLogs: prev.dailyLogs.filter((d) => d.id !== logId),
      }));
      return;
    }
    await deleteDailyLog(logId);
  };

  const handleSaveProfile = async (payload: {
    farmName: string;
    location: string;
    targetHerdSize: number;
  }) => {
    if (isLocalGuest) {
      updateLocalStore((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...payload },
      }));
      return;
    }
    if (!user) return;
    await updateFarmProfile(user.uid, payload);
  };

  const handleSeedSample = async () => {
    if (isLocalGuest) {
      setLocalStore((prev) => seedLocalGuestStore(prev || loadLocalGuestStore()));
      return;
    }
    if (!user) return;
    await seedSampleFarmData(user.uid);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F3] flex items-center justify-center p-6">
        <div className="text-sm font-medium text-[#4F5B52]">
          খামার তথ্য প্রস্তুত করা হচ্ছে...
        </div>
      </div>
    );
  }

  if (!user && !isLocalGuest) {
    return (
      <AuthLanding
        onGoogleSignIn={handleGoogleSignIn}
        onGuestSignIn={handleGuestSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        onSendPhoneOtp={handleSendPhoneOtp}
        onVerifyPhoneOtp={handleVerifyPhoneOtp}
        onResetPhoneStep={() => {
          setPhoneConfirmation(null);
          clearMessages();
        }}
        phoneOtpSent={Boolean(phoneConfirmation)}
        errorMsg={authError}
        infoMsg={authInfo}
        onClearMessages={clearMessages}
      />
    );
  }

  const navigateTab = (tab: NavTab) => {
    setOpenDailyLogSignal(0);
    setSelectedGoatId(null);
    setActiveTab(tab);
  };

  const openGoatProfile = (goatId: string) => {
    setOpenDailyLogSignal(0);
    setActiveTab('herd');
    setSelectedGoatId(goatId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const triggerQuickAddGoat = () => {
    setAddGoatOpen(true);
  };

  const triggerDailyLog = () => {
    setSelectedGoatId(null);
    setActiveTab('finance');
    setOpenDailyLogSignal((c) => c + 1);
  };

  const accountSubtitle = isLocalGuest
    ? 'অতিথি মোড (লোকালে সংরক্ষিত)'
    : user?.isAnonymous
      ? 'অতিথি মোড'
      : user?.displayName || user?.phoneNumber || user?.email || 'সেটিংস';

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#17201A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-[#E3E7DF] z-30">
        <div className="px-5 py-5 border-b border-[#EEF1EA] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#166534] text-white flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <span className="font-[var(--font-display)] text-lg font-bold text-[#17201A] whitespace-nowrap">
            খামার সাথী
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#ECFDF3] text-[#166534]'
                    : 'text-[#4F5B52] hover:bg-[#F5F7F2] hover:text-[#17201A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#EEF1EA]">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D4DBD0] bg-[#FAFBF9] hover:bg-[#ECFDF3] hover:border-[#166534]/40 text-[#166534] flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              <span>QR স্ক্যানার</span>
            </button>
          </div>
        </nav>

        <div className="p-3 border-t border-[#EEF1EA]">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full min-h-[48px] p-2.5 rounded-xl hover:bg-[#F5F7F2] flex items-center gap-3 text-left transition-colors cursor-pointer"
          >
            <img
              src={FARM_IMAGES.farmerAvatar}
              alt={user?.displayName || 'খামারি'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#E3E7DF]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#17201A] truncate">
                {activeProfile?.farmName || 'আমার খামার'}
              </p>
              <p className="text-[11px] text-[#556358] truncate">
                {accountSubtitle}
              </p>
            </div>
            <Settings className="w-4 h-4 text-[#6A756D] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Compact Top App Bar (Overview tab only) */}
      {activeTab === 'overview' && !selectedGoat && (
        <header className="lg:hidden sticky top-0 z-30 h-12 bg-white/90 backdrop-blur-md border-b border-[#E3E7DF] px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#166534] text-white flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <span className="font-[var(--font-display)] text-base font-bold text-[#17201A] whitespace-nowrap truncate">
              খামার সাথী
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              aria-label="QR কোড স্ক্যান করুন"
              className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-[#166534] hover:bg-[#ECFDF3] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <ScanLine className="w-4 h-4" />
              <span>স্ক্যান</span>
            </button>
            <button
              type="button"
              onClick={triggerQuickAddGoat}
              aria-label="নতুন ছাগল যোগ করুন"
              className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-[#166534] hover:bg-[#ECFDF3] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ছাগল</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="খামার সেটিংস"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#3C4B40] hover:bg-[#F1F4EE] cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>
      )}

      {/* Main Content Canvas */}
      <main
        className={`flex-1 lg:pl-64 lg:pb-10 ${
          selectedGoat ? 'pb-6' : 'pb-20'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5">
          {isOfflineNotice && !isLocalGuest && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-amber-950">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-snug">
                  অফলাইন মোড চালু আছে—ইন্টারনেট সংযোগ ফিরলে আপনার তথ্য স্বয়ংক্রিয়ভাবে সিঙ্ক হয়ে যাবে।
                </p>
              </div>
              <button
                type="button"
                disabled={retryingConnection}
                onClick={async () => {
                  if (!user) return;
                  setRetryingConnection(true);
                  try {
                    const ok = await ensureFarmProfile(user.uid, {
                      displayName: user.displayName,
                      isAnonymous: user.isAnonymous,
                    });
                    if (ok) {
                      profileEnsuredUidRef.current = user.uid;
                      setIsOfflineNotice(false);
                    }
                  } finally {
                    setRetryingConnection(false);
                  }
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:bg-amber-100 cursor-pointer shrink-0 disabled:opacity-60"
              >
                {retryingConnection ? 'চেষ্টা হচ্ছে...' : 'পুনরায় চেষ্টা করুন'}
              </button>
            </div>
          )}

          {runtimeError && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <p>{runtimeError}</p>
            </div>
          )}

          {dueKiddingAlarms.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FEF3C7] border border-amber-300 text-amber-950 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                    <AlarmClock className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-amber-950">
                      বাচ্চা প্রসব অ্যালার্ম ({toBn(dueKiddingAlarms.length)}টি ছাগী)
                    </p>
                    <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                      {dueKiddingAlarms[0].record.motherName} —{' '}
                      {dueKiddingAlarms[0].daysRemaining > 0
                        ? `সম্ভাব্য প্রসবের আর ${toBn(dueKiddingAlarms[0].daysRemaining)} দিন বাকি (${formatBnDate(dueKiddingAlarms[0].record.expectedBirthDate)})`
                        : dueKiddingAlarms[0].daysRemaining === 0
                          ? `আজই সম্ভাব্য প্রসবের দিন (${formatBnDate(dueKiddingAlarms[0].record.expectedBirthDate)})`
                          : `সম্ভাব্য তারিখ ${toBn(Math.abs(dueKiddingAlarms[0].daysRemaining))} দিন পেরিয়েছে`}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openGoatProfile(dueKiddingAlarms[0].record.motherId)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:bg-amber-50 cursor-pointer"
                >
                  প্রোফাইল দেখুন
                </button>
                <button
                  type="button"
                  onClick={dismissKiddingAlarmBanner}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer"
                >
                  অ্যালার্ম বন্ধ করুন
                </button>
              </div>
            </div>
          )}

          {!isLocalGuest && loadingData && activeGoats.length === 0 && !activeProfile ? (
            <div className="py-16 text-center text-sm text-[#556358]">
              খামারের তথ্য লোড হচ্ছে...
            </div>
          ) : selectedGoat ? (
            <GoatProfileView
              key={selectedGoat.id}
              goat={selectedGoat}
              allGoats={activeGoats}
              farmName={activeProfile?.farmName}
              healthRecords={activeHealth}
              breedingRecords={activeBreeding}
              onBack={() => setSelectedGoatId(null)}
              onSelectGoat={openGoatProfile}
              onUpdateGoat={handleUpdateGoat}
              onUpdateGoatPhoto={handleUpdateGoatPhoto}
              onDeleteGoat={handleDeleteGoat}
              onAddHealthRecord={handleAddHealth}
              onToggleHealthRecord={handleToggleHealth}
              onDeleteHealthRecord={handleDeleteHealth}
              onAddBreeding={handleAddBreeding}
              onCompleteBreeding={handleCompleteBreeding}
              onDeleteBreeding={handleDeleteBreeding}
            />
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  profile={activeProfile}
                  goats={activeGoats}
                  healthRecords={activeHealth}
                  breedingRecords={activeBreeding}
                  transactions={activeTransactions}
                  dailyLogs={activeDailyLogs}
                  onNavigate={navigateTab}
                  onOpenAddGoat={triggerQuickAddGoat}
                  onOpenDailyLog={triggerDailyLog}
                  onToggleHealth={handleToggleHealth}
                  onSeedSample={handleSeedSample}
                />
              )}

              {activeTab === 'herd' && (
                <HerdTab
                  goats={activeGoats}
                  farmName={activeProfile?.farmName}
                  healthRecords={activeHealth}
                  onSelectGoat={openGoatProfile}
                  onOpenScanner={() => setScannerOpen(true)}
                  onOpenAddGoat={triggerQuickAddGoat}
                />
              )}

              {activeTab === 'health' && (
                <HealthTab
                  goats={activeGoats}
                  healthRecords={activeHealth}
                  onAddHealthRecord={handleAddHealth}
                  onToggleHealthRecord={handleToggleHealth}
                  onDeleteHealthRecord={handleDeleteHealth}
                  onSelectGoat={openGoatProfile}
                />
              )}

              {activeTab === 'breeding' && (
                <BreedingTab
                  goats={activeGoats}
                  breedingRecords={activeBreeding}
                  onAddBreeding={handleAddBreeding}
                  onCompleteBreeding={handleCompleteBreeding}
                  onDeleteBreeding={handleDeleteBreeding}
                  onSelectGoat={openGoatProfile}
                />
              )}

              {activeTab === 'finance' && (
                <FinanceTab
                  transactions={activeTransactions}
                  dailyLogs={activeDailyLogs}
                  onAddTransaction={handleAddTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
                  onSaveDailyLog={handleSaveDailyLog}
                  onDeleteDailyLog={handleDeleteDailyLog}
                  openDailyLogSignal={openDailyLogSignal}
                  onConsumeDailyLogSignal={() => setOpenDailyLogSignal(0)}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Hidden inside detail profiles, sheets, or while typing/searching) */}
      {!selectedGoat && openSheetCount === 0 && !keyboardActive && (
        <nav
          aria-label="প্রধান নেভিগেশন"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E3E7DF] pb-safe"
        >
          <div className="grid grid-cols-5 h-14 items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active ? 'text-[#166534]' : 'text-[#556358] hover:text-[#17201A]'
                  }`}
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={active ? 2.4 : 1.9}
                  />
                  <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* In-App QR Scanner Modal */}
      <QrScannerSheet
        open={scannerOpen}
        goats={activeGoats}
        onClose={() => setScannerOpen(false)}
        onGoatMatched={(matchedGoat) => {
          setScannerOpen(false);
          openGoatProfile(matchedGoat.id);
        }}
      />

      {/* Add New Goat Sheet (accessible from Overview & Herd without switching tabs) */}
      <AddGoatSheet
        open={addGoatOpen}
        goats={activeGoats}
        onClose={() => setAddGoatOpen(false)}
        onAddGoat={handleAddGoat}
      />

      {/* Farm & Account Settings Sheet */}
      <FarmSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={activeProfile}
        userEmail={user?.email ?? null}
        userPhone={user?.phoneNumber ?? null}
        userName={user?.displayName ?? null}
        isAnonymous={isLocalGuest || Boolean(user?.isAnonymous)}
        hasGoats={activeGoats.length > 0}
        onSaveProfile={handleSaveProfile}
        onSeedSample={handleSeedSample}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FarmDashboard />
    </ErrorBoundary>
  );
}
