import type {
  BreedingRecord,
  BreedingStatus,
  DailyLog,
  FarmProfile,
  Goat,
  GoatBreed,
  GoatGender,
  GoatStatus,
  HealthRecord,
  HealthRecordType,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types';
import { addDaysIso, getTodayIso } from '../utils/bengali';

const STORAGE_KEY = 'khamar_sathi_guest_data_v1';

export interface LocalGuestStore {
  profile: FarmProfile;
  goats: Goat[];
  healthRecords: HealthRecord[];
  breedingRecords: BreedingRecord[];
  transactions: Transaction[];
  dailyLogs: DailyLog[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadLocalGuestStore(): LocalGuestStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as LocalGuestStore;
    }
  } catch {
    // ignore corrupted storage
  }
  const initial: LocalGuestStore = {
    profile: {
      id: 'local_guest',
      ownerId: 'local_guest',
      farmName: 'অতিথি ছাগল খামার',
      location: 'বাংলাদেশ',
      targetHerdSize: 25,
    },
    goats: [],
    healthRecords: [],
    breedingRecords: [],
    transactions: [],
    dailyLogs: [],
  };
  saveLocalGuestStore(initial);
  return initial;
}

export function saveLocalGuestStore(store: LocalGuestStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function seedLocalGuestStore(store: LocalGuestStore): LocalGuestStore {
  const today = getTodayIso();
  const seededAtIso = new Date().toISOString();
  const g1Id = makeId('goat');
  const g2Id = makeId('goat');
  const g3Id = makeId('goat');
  const g4Id = makeId('goat');

  const goats: Goat[] = [
    {
      id: g1Id,
      ownerId: 'local_guest',
      tagNumber: 'BG-101',
      name: 'কালো মানিক',
      breed: 'ব্ল্যাক বেঙ্গল',
      gender: 'পাঁঠা',
      birthDate: addDaysIso(today, -620),
      weightKg: 34.5,
      weightUpdatedAtIso: seededAtIso,
      birthDateUpdatedAtIso: seededAtIso,
      status: 'সুস্থ',
      motherTag: 'BG-012',
      fatherTag: '',
      notes: 'প্রজননের জন্য সুস্থ ও সক্রিয় পাঁঠা।',
    },
    {
      id: g2Id,
      ownerId: 'local_guest',
      tagNumber: 'BG-102',
      name: 'ময়না',
      breed: 'ব্ল্যাক বেঙ্গল',
      gender: 'ছাগী',
      birthDate: addDaysIso(today, -480),
      weightKg: 24.0,
      weightUpdatedAtIso: seededAtIso,
      birthDateUpdatedAtIso: seededAtIso,
      status: 'গর্ভবতী',
      motherTag: 'BG-009',
      fatherTag: '',
      notes: 'দ্বিতীয়বার গর্ভবতী, দৈনিক বাড়তি দানাদার খাবার চলছে।',
    },
    {
      id: g3Id,
      ownerId: 'local_guest',
      tagNumber: 'JM-201',
      name: 'ধলী',
      breed: 'যমুনাপাড়ি',
      gender: 'ছাগী',
      birthDate: addDaysIso(today, -750),
      weightKg: 46.2,
      weightUpdatedAtIso: seededAtIso,
      birthDateUpdatedAtIso: seededAtIso,
      status: 'সুস্থ',
      motherTag: '',
      fatherTag: '',
      notes: 'দৈনিক প্রায় ২.৫ লিটার দুধ দেয়।',
    },
    {
      id: g4Id,
      ownerId: 'local_guest',
      tagNumber: 'BR-301',
      name: 'বাহাদুর',
      breed: 'বোয়ার',
      gender: 'খাসি',
      birthDate: addDaysIso(today, -365),
      weightKg: 38.8,
      weightUpdatedAtIso: seededAtIso,
      birthDateUpdatedAtIso: seededAtIso,
      status: 'সুস্থ',
      motherTag: '',
      fatherTag: '',
      notes: 'মাংস উৎপাদনের জন্য মোটাতাজাকরণ শেডে রাখা হয়েছে।',
    },
  ];

  const healthRecords: HealthRecord[] = [
    {
      id: makeId('health'),
      ownerId: 'local_guest',
      goatId: g2Id,
      goatName: 'ময়না',
      goatTag: 'BG-102',
      recordType: 'টিকা',
      title: 'পিপিআর (PPR) বুস্টার টিকা',
      date: today,
      nextDueDate: addDaysIso(today, 5),
      completed: false,
      costBdt: 150,
      notes: 'উপজেলা প্রাণিসম্পদ দপ্তরের পরামর্শে প্রদেয়।',
    },
    {
      id: makeId('health'),
      ownerId: 'local_guest',
      goatId: g3Id,
      goatName: 'ধলী',
      goatTag: 'JM-201',
      recordType: 'কৃমিনাশক',
      title: 'নিয়মিত কৃমিনাশক ওষুধ',
      date: addDaysIso(today, -15),
      nextDueDate: addDaysIso(today, 75),
      completed: true,
      costBdt: 120,
      notes: 'সকালে খালি পেটে খাওয়ানো হয়েছে।',
    },
  ];

  const breedingRecords: BreedingRecord[] = [
    {
      id: makeId('breed'),
      ownerId: 'local_guest',
      motherId: g2Id,
      motherName: 'ময়না (BG-102)',
      sireName: 'কালো মানিক (BG-101)',
      matingDate: addDaysIso(today, -128),
      expectedBirthDate: addDaysIso(today, 22),
      status: 'গর্ভধারণ চলছে',
      kidsCount: 0,
      notes: 'প্রসব কক্ষ পরিষ্কার ও খড় বিছিয়ে প্রস্তুত রাখা হয়েছে।',
    },
  ];

  const transactions: Transaction[] = [
    {
      id: makeId('tx'),
      ownerId: 'local_guest',
      type: 'আয়',
      category: 'দুধ বিক্রয়',
      title: 'সাপ্তাহিক ছাগলের দুধ বিক্রয়',
      amountBdt: 2800,
      quantityText: '২৮ লিটার',
      date: addDaysIso(today, -2),
      notes: 'স্থানীয় বাজারে সরবরাহ করা হয়েছে।',
    },
    {
      id: makeId('tx'),
      ownerId: 'local_guest',
      type: 'ব্যয়',
      category: 'খাবার ও ঘাস',
      title: 'ভুট্টা ভাঙা ও গমের ভুসি ক্রয়',
      amountBdt: 1850,
      quantityText: '২ বস্তা',
      date: addDaysIso(today, -4),
      notes: 'দৈনিক দানাদার মিশ্রণের জন্য।',
    },
  ];

  const dailyLogs: DailyLog[] = [
    {
      id: `local_guest_${today}`,
      ownerId: 'local_guest',
      date: today,
      milkLiters: 2.5,
      greenGrassKg: 18,
      concentrateKg: 2.4,
      notes: 'সকালে নেপিয়ার ঘাস ও বিকেলে পরিষ্কার পানি দেওয়া হয়েছে।',
    },
  ];

  const next: LocalGuestStore = {
    ...store,
    goats,
    healthRecords,
    breedingRecords,
    transactions,
    dailyLogs,
  };
  saveLocalGuestStore(next);
  return next;
}

export function createLocalId(prefix: string): string {
  return makeId(prefix);
}

export type LocalAddGoatPayload = {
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
};

export type LocalAddHealthPayload = {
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
};

export type LocalAddBreedingPayload = {
  motherId: string;
  motherName: string;
  sireName: string;
  matingDate: string;
  expectedBirthDate: string;
  notes: string;
};

export type LocalUpdateBreedingPayload = {
  status: BreedingStatus;
  kidsCount: number;
  notes: string;
};

export type LocalAddTxPayload = {
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amountBdt: number;
  quantityText: string;
  date: string;
  notes: string;
};
