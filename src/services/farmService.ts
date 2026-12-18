import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../firebase';
import type {
  BreedingStatus,
  GoatBreed,
  GoatGender,
  GoatStatus,
  HealthRecordType,
  TransactionCategory,
  TransactionType,
} from '../types';
import { addDaysIso, getTodayIso } from '../utils/bengali';

const clampStr = (val: string, maxLen: number) => val.trim().slice(0, maxLen);
const clampNum = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(val) ? val : min));

export async function ensureFarmProfile(
  uid: string,
  options?: { displayName?: string | null; isAnonymous?: boolean }
): Promise<boolean> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const defaultName = options?.isAnonymous
        ? 'অতিথি ছাগল খামার'
        : options?.displayName
          ? `${options.displayName.trim().slice(0, 40)}-এর ছাগল খামার`
          : 'সবুজ বাংলা ছাগল খামার';
      await setDoc(ref, {
        ownerId: uid,
        farmName: clampStr(defaultName, 80),
        location: 'বাংলাদেশ',
        targetHerdSize: 25,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateFarmProfile(
  uid: string,
  payload: { farmName: string; location: string; targetHerdSize: number }
) {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, {
      farmName: clampStr(payload.farmName || 'আমার ছাগল খামার', 80),
      location: clampStr(payload.location, 120),
      targetHerdSize: Math.round(clampNum(payload.targetHerdSize, 1, 10000)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addGoat(
  uid: string,
  payload: {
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
  }
) {
  const path = 'goats';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      tagNumber: clampStr(payload.tagNumber, 30),
      name: clampStr(payload.name, 60),
      breed: payload.breed,
      gender: payload.gender,
      birthDate: payload.birthDate,
      weightKg: Number(clampNum(payload.weightKg, 0.5, 250).toFixed(1)),
      status: payload.status,
      motherTag: clampStr(payload.motherTag, 30),
      fatherTag: clampStr(payload.fatherTag || '', 30),
      notes: clampStr(payload.notes, 400),
      weightUpdatedAt: serverTimestamp(),
      birthDateUpdatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return undefined;
  }
}

export async function updateGoat(
  goatId: string,
  currentStatus: GoatStatus,
  payload: {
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
  },
  options?: {
    weightChanged?: boolean;
    birthDateChanged?: boolean;
  }
) {
  const path = `goats/${goatId}`;
  try {
    const ref = doc(db, 'goats', goatId);
    if (currentStatus === 'মৃত') {
      await updateDoc(ref, {
        notes: clampStr(payload.notes, 400),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        tagNumber: clampStr(payload.tagNumber, 30),
        name: clampStr(payload.name, 60),
        breed: payload.breed,
        gender: payload.gender,
        birthDate: payload.birthDate,
        weightKg: Number(clampNum(payload.weightKg, 0.5, 250).toFixed(1)),
        status: payload.status,
        motherTag: clampStr(payload.motherTag, 30),
        fatherTag: clampStr(payload.fatherTag || '', 30),
        notes: clampStr(payload.notes, 400),
        ...(options?.weightChanged ? { weightUpdatedAt: serverTimestamp() } : {}),
        ...(options?.birthDateChanged ? { birthDateUpdatedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGoatPhoto(goatId: string, photoUrl: string) {
  const path = `goats/${goatId}`;
  try {
    await updateDoc(doc(db, 'goats', goatId), {
      photoUrl: photoUrl.trim().slice(0, 150000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoat(goatId: string) {
  const path = `goats/${goatId}`;
  try {
    await deleteDoc(doc(db, 'goats', goatId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addHealthRecord(
  uid: string,
  payload: {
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
  }
) {
  const path = 'healthRecords';
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      goatId: payload.goatId,
      goatName: clampStr(payload.goatName, 60),
      goatTag: clampStr(payload.goatTag, 30),
      recordType: payload.recordType,
      title: clampStr(payload.title, 100),
      date: payload.date,
      nextDueDate: payload.nextDueDate || '',
      completed: Boolean(payload.completed),
      costBdt: Math.round(clampNum(payload.costBdt, 0, 1000000)),
      notes: clampStr(payload.notes, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleHealthRecord(recordId: string, completed: boolean) {
  const path = `healthRecords/${recordId}`;
  try {
    await updateDoc(doc(db, 'healthRecords', recordId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHealthRecord(recordId: string) {
  const path = `healthRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'healthRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addBreedingRecord(
  uid: string,
  payload: {
    motherId: string;
    motherName: string;
    sireName: string;
    matingDate: string;
    expectedBirthDate: string;
    notes: string;
  }
) {
  const path = 'breedingRecords';
  try {
    const ref = await addDoc(collection(db, path), {
      ownerId: uid,
      motherId: payload.motherId,
      motherName: clampStr(payload.motherName, 60),
      sireName: clampStr(payload.sireName, 60),
      matingDate: payload.matingDate,
      expectedBirthDate: payload.expectedBirthDate,
      status: 'গর্ভধারণ চলছে' as BreedingStatus,
      kidsCount: 0,
      notes: clampStr(payload.notes, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return undefined;
  }
}

export async function completeBreedingRecord(
  recordId: string,
  currentStatus: BreedingStatus,
  payload: {
    status: BreedingStatus;
    kidsCount: number;
    notes: string;
  }
) {
  const path = `breedingRecords/${recordId}`;
  try {
    const ref = doc(db, 'breedingRecords', recordId);
    if (currentStatus !== 'গর্ভধারণ চলছে') {
      await updateDoc(ref, {
        notes: clampStr(payload.notes, 400),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: payload.status,
        kidsCount: Math.round(clampNum(payload.kidsCount, 0, 10)),
        notes: clampStr(payload.notes, 400),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBreedingRecord(recordId: string) {
  const path = `breedingRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'breedingRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addTransaction(
  uid: string,
  payload: {
    type: TransactionType;
    category: TransactionCategory;
    title: string;
    amountBdt: number;
    quantityText: string;
    date: string;
    notes: string;
  }
) {
  const path = 'transactions';
  try {
    await addDoc(collection(db, path), {
      ownerId: uid,
      type: payload.type,
      category: payload.category,
      title: clampStr(payload.title, 100),
      amountBdt: Math.round(clampNum(payload.amountBdt, 1, 10000000)),
      quantityText: clampStr(payload.quantityText, 40),
      date: payload.date,
      notes: clampStr(payload.notes, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTransaction(txId: string) {
  const path = `transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDailyLog(
  uid: string,
  payload: {
    existingLogId?: string;
    date: string;
    milkLiters: number;
    greenGrassKg: number;
    concentrateKg: number;
    notes: string;
  }
) {
  const docId = payload.existingLogId || `${uid}_${payload.date}`;
  const path = `dailyLogs/${docId}`;
  try {
    const ref = doc(db, 'dailyLogs', docId);
    if (payload.existingLogId) {
      await updateDoc(ref, {
        date: payload.date,
        milkLiters: Number(clampNum(payload.milkLiters, 0, 500).toFixed(1)),
        greenGrassKg: Number(clampNum(payload.greenGrassKg, 0, 2000).toFixed(1)),
        concentrateKg: Number(clampNum(payload.concentrateKg, 0, 500).toFixed(1)),
        notes: clampStr(payload.notes, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        date: payload.date,
        milkLiters: Number(clampNum(payload.milkLiters, 0, 500).toFixed(1)),
        greenGrassKg: Number(clampNum(payload.greenGrassKg, 0, 2000).toFixed(1)),
        concentrateKg: Number(clampNum(payload.concentrateKg, 0, 500).toFixed(1)),
        notes: clampStr(payload.notes, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDailyLog(logId: string) {
  const path = `dailyLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'dailyLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seeds exactly 10 sample records via an explicit user button click.
 * Commits goats first so Master Gate exists() rules on health/breeding records succeed cleanly.
 */
export async function seedSampleFarmData(uid: string) {
  const today = getTodayIso();
  try {
    const goatBatch = writeBatch(db);

    const g1Ref = doc(collection(db, 'goats'));
    const g2Ref = doc(collection(db, 'goats'));
    const g3Ref = doc(collection(db, 'goats'));
    const g4Ref = doc(collection(db, 'goats'));

    goatBatch.set(g1Ref, {
      ownerId: uid,
      tagNumber: 'BG-101',
      name: 'কালো মানিক',
      breed: 'ব্ল্যাক বেঙ্গল',
      gender: 'পাঁঠা',
      birthDate: addDaysIso(today, -620),
      weightKg: 34.5,
      status: 'সুস্থ',
      motherTag: 'BG-012',
      fatherTag: '',
      notes: 'প্রজননের জন্য সুস্থ ও সক্রিয় পাঁঠা।',
      weightUpdatedAt: serverTimestamp(),
      birthDateUpdatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    goatBatch.set(g2Ref, {
      ownerId: uid,
      tagNumber: 'BG-102',
      name: 'ময়না',
      breed: 'ব্ল্যাক বেঙ্গল',
      gender: 'ছাগী',
      birthDate: addDaysIso(today, -480),
      weightKg: 24.0,
      status: 'গর্ভবতী',
      motherTag: 'BG-009',
      fatherTag: '',
      notes: 'দ্বিতীয়বার গর্ভবতী, দৈনিক বাড়তি দানাদার খাবার চলছে।',
      weightUpdatedAt: serverTimestamp(),
      birthDateUpdatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    goatBatch.set(g3Ref, {
      ownerId: uid,
      tagNumber: 'JM-201',
      name: 'ধলী',
      breed: 'যমুনাপাড়ি',
      gender: 'ছাগী',
      birthDate: addDaysIso(today, -750),
      weightKg: 46.2,
      status: 'সুস্থ',
      motherTag: '',
      fatherTag: '',
      notes: 'দৈনিক প্রায় ২.৫ লিটার দুধ দেয়।',
      weightUpdatedAt: serverTimestamp(),
      birthDateUpdatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    goatBatch.set(g4Ref, {
      ownerId: uid,
      tagNumber: 'BR-301',
      name: 'বাহাদুর',
      breed: 'বোয়ার',
      gender: 'খাসি',
      birthDate: addDaysIso(today, -365),
      weightKg: 38.8,
      status: 'সুস্থ',
      motherTag: '',
      fatherTag: '',
      notes: 'মাংস উৎপাদনের জন্য মোটাতাজাকরণ শেডে রাখা হয়েছে।',
      weightUpdatedAt: serverTimestamp(),
      birthDateUpdatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await goatBatch.commit();

    const secondaryBatch = writeBatch(db);

    const h1Ref = doc(collection(db, 'healthRecords'));
    secondaryBatch.set(h1Ref, {
      ownerId: uid,
      goatId: g2Ref.id,
      goatName: 'ময়না',
      goatTag: 'BG-102',
      recordType: 'টিকা',
      title: 'পিপিআর (PPR) বুস্টার টিকা',
      date: today,
      nextDueDate: addDaysIso(today, 5),
      completed: false,
      costBdt: 150,
      notes: 'উপজেলা প্রাণিসম্পদ দপ্তরের পরামর্শে প্রদেয়।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const h2Ref = doc(collection(db, 'healthRecords'));
    secondaryBatch.set(h2Ref, {
      ownerId: uid,
      goatId: g3Ref.id,
      goatName: 'ধলী',
      goatTag: 'JM-201',
      recordType: 'কৃমিনাশক',
      title: 'নিয়মিত কৃমিনাশক ওষুধ',
      date: addDaysIso(today, -15),
      nextDueDate: addDaysIso(today, 75),
      completed: true,
      costBdt: 120,
      notes: 'সকালে খালি পেটে খাওয়ানো হয়েছে।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const b1Ref = doc(collection(db, 'breedingRecords'));
    secondaryBatch.set(b1Ref, {
      ownerId: uid,
      motherId: g2Ref.id,
      motherName: 'ময়না (BG-102)',
      sireName: 'কালো মানিক (BG-101)',
      matingDate: addDaysIso(today, -128),
      expectedBirthDate: addDaysIso(today, 22),
      status: 'গর্ভধারণ চলছে',
      kidsCount: 0,
      notes: 'প্রসব কক্ষ পরিষ্কার ও খড় বিছিয়ে প্রস্তুত রাখা হয়েছে।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const t1Ref = doc(collection(db, 'transactions'));
    secondaryBatch.set(t1Ref, {
      ownerId: uid,
      type: 'আয়',
      category: 'দুধ বিক্রয়',
      title: 'সাপ্তাহিক ছাগলের দুধ বিক্রয়',
      amountBdt: 2800,
      quantityText: '২৮ লিটার',
      date: addDaysIso(today, -2),
      notes: 'স্থানীয় বাজারে সরবরাহ করা হয়েছে।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const t2Ref = doc(collection(db, 'transactions'));
    secondaryBatch.set(t2Ref, {
      ownerId: uid,
      type: 'ব্যয়',
      category: 'খাবার ও ঘাস',
      title: 'ভুট্টা ভাঙা ও গমের ভুসি ক্রয়',
      amountBdt: 1850,
      quantityText: '২ বস্তা',
      date: addDaysIso(today, -4),
      notes: 'দৈনিক দানাদার মিশ্রণের জন্য।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const d1Ref = doc(db, 'dailyLogs', `${uid}_${today}`);
    secondaryBatch.set(d1Ref, {
      ownerId: uid,
      date: today,
      milkLiters: 2.5,
      greenGrassKg: 18,
      concentrateKg: 2.4,
      notes: 'সকালে নেপিয়ার ঘাস ও বিকেলে পরিষ্কার পানি দেওয়া হয়েছে।',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await secondaryBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'sampleSeed');
  }
}
