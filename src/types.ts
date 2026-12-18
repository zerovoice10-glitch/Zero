import { Timestamp } from 'firebase/firestore';

export type GoatBreed = 'ব্ল্যাক বেঙ্গল' | 'যমুনাপাড়ি' | 'বোয়ার' | 'তোতাপুরী' | 'ক্রস ব্রিড';
export type GoatGender = 'পাঁঠা' | 'ছাগী' | 'খাসি';
export type GoatStatus = 'সুস্থ' | 'গর্ভবতী' | 'অসুস্থ' | 'বিক্রিত' | 'মৃত';

export type HealthRecordType = 'টিকা' | 'কৃমিনাশক' | 'চিকিৎসা' | 'স্বাস্থ্য পরীক্ষা';
export type BreedingStatus = 'গর্ভধারণ চলছে' | 'বাচ্চা প্রসব সম্পন্ন' | 'ব্যর্থ';

export type TransactionType = 'আয়' | 'ব্যয়';
export type TransactionCategory =
  | 'ছাগল বিক্রয়'
  | 'দুধ বিক্রয়'
  | 'খাবার ও ঘাস'
  | 'টিকা ও ওষুধ'
  | 'খামার রক্ষণাবেক্ষণ'
  | 'অন্যান্য';

export type NavTab = 'overview' | 'herd' | 'health' | 'breeding' | 'finance';

export interface FarmProfile {
  id: string;
  ownerId: string;
  farmName: string;
  location: string;
  targetHerdSize: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Goat {
  id: string;
  ownerId: string;
  tagNumber: string;
  name: string;
  breed: GoatBreed;
  gender: GoatGender;
  birthDate: string; // YYYY-MM-DD
  weightKg: number;
  status: GoatStatus;
  motherTag: string;
  fatherTag?: string;
  notes: string;
  photoUrl?: string;
  weightUpdatedAtIso?: string;
  birthDateUpdatedAtIso?: string;
  weightUpdatedAt?: Timestamp;
  birthDateUpdatedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HealthRecord {
  id: string;
  ownerId: string;
  goatId: string;
  goatName: string;
  goatTag: string;
  recordType: HealthRecordType;
  title: string;
  date: string; // YYYY-MM-DD
  nextDueDate: string; // YYYY-MM-DD or ''
  completed: boolean;
  costBdt: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BreedingRecord {
  id: string;
  ownerId: string;
  motherId: string;
  motherName: string;
  sireName: string;
  matingDate: string; // YYYY-MM-DD
  expectedBirthDate: string; // YYYY-MM-DD
  status: BreedingStatus;
  kidsCount: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  category: TransactionCategory;
  title: string;
  amountBdt: number;
  quantityText: string;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyLog {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  milkLiters: number;
  greenGrassKg: number;
  concentrateKg: number;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const GOAT_BREEDS: GoatBreed[] = [
  'ব্ল্যাক বেঙ্গল',
  'যমুনাপাড়ি',
  'বোয়ার',
  'তোতাপুরী',
  'ক্রস ব্রিড',
];

export const GOAT_GENDERS: GoatGender[] = ['ছাগী', 'পাঁঠা', 'খাসি'];

export const GOAT_STATUSES: GoatStatus[] = [
  'সুস্থ',
  'গর্ভবতী',
  'অসুস্থ',
  'বিক্রিত',
  'মৃত',
];

export const HEALTH_RECORD_TYPES: HealthRecordType[] = [
  'টিকা',
  'কৃমিনাশক',
  'চিকিৎসা',
  'স্বাস্থ্য পরীক্ষা',
];

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  'ছাগল বিক্রয়',
  'দুধ বিক্রয়',
  'খাবার ও ঘাস',
  'টিকা ও ওষুধ',
  'খামার রক্ষণাবেক্ষণ',
  'অন্যান্য',
];
