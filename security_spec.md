# Security Specification & Payload-First TDD — Goat Farm Management

## 1. Data Invariants

1. **Ownership Isolation**: Every record in `/users/{userId}`, `/goats/{goatId}`, `/healthRecords/{recordId}`, `/breedingRecords/{recordId}`, `/transactions/{txId}`, and `/dailyLogs/{logId}` belongs strictly to a single verified authenticated user (`ownerId == request.auth.uid`). No cross-user reads or list queries are allowed.
2. **Relational Integrity (Master Gate)**:
   - A `healthRecords` document cannot be created unless `goatId` exists in `/goats/{goatId}` and belongs to `request.auth.uid`.
   - A `breedingRecords` document cannot be created unless `motherId` exists in `/goats/{motherId}` and belongs to `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be changed after creation (`incoming().ownerId == existing().ownerId`, `incoming().createdAt == existing().createdAt`).
4. **Server-Authoritative Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Terminal State Locking**:
   - Once a `Goat` reaches terminal status `'মৃত'`, its `status` cannot be reverted back to `'সুস্থ'` or `'গর্ভবতী'`.
   - Once a `BreedingRecord` reaches `'বাচ্চা প্রসব সম্পন্ন'` or `'ব্যর্থ'`, its `status` and `kidsCount` are locked against further modification.
6. **Strict Schema & Bounds**: Every write validates `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per action on update, `isValidId()` on document path IDs, enum allowlists, string lengths, and numeric bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Goat Create**: Authenticated User A creates `/goats/g1` with `"ownerId": "userB_uid"`. -> Denied by `data.ownerId == request.auth.uid`.
2. **Orphaned Health Record**: Authenticated User A creates `/healthRecords/h1` referencing `"goatId": "nonexistent_goat"`. -> Denied by `exists(/databases/.../goats/nonexistent_goat)`.
3. **Cross-Tenant Health Record Hijack**: User A creates `/healthRecords/h2` referencing User B's goat `"goatId": "userB_goat_1"`. -> Denied by `get(...).data.ownerId == request.auth.uid`.
4. **Ghost Field / Shadow Update**: User A sends `{"isAdmin": true, ...validFields}` to `/users/{userA}` or `/goats/g1`. -> Denied by `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.
5. **Client Timestamp Forgery**: User A creates `/transactions/t1` with `"createdAt": "2020-01-01T00:00:00Z"` instead of `request.time`. -> Denied by `incoming().createdAt == request.time`.
6. **Immutable `createdAt` Tampering**: User A updates `/goats/g1` trying to alter `createdAt`. -> Denied by `affectedKeys().hasOnly(...)` and `incoming().createdAt == existing().createdAt`.
7. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a `/goats` document. -> Denied by `isVerified()`.
8. **Path ID Poisoning**: User A writes to `/goats/` with a 200-character or special-character document ID (`"../../admin"` or 200 `a`s). -> Denied by `isValidId(goatId)`.
9. **Resource Exhaustion ("Denial of Wallet")**: User A submits a 5,000-character `notes` string in `/goats/g1`. -> Denied by `data.notes.size() <= 400`.
10. **Terminal State Bypass on Breeding**: User A tries to change a `'বাচ্চা প্রসব সম্পন্ন'` breeding record back to `'গর্ভধারণ চলছে'`. -> Denied by `existing().status == 'গর্ভধারণ চলছে'` gate.
11. **Terminal State Bypass on Deceased Goat**: User A updates a goat with `existing().status == 'মৃত'` to `'বিক্রিত'`. -> Denied by terminal status lock.
12. **Blanket List Query Scraping**: User A runs `getDocs(collection(db, 'goats'))` without `where('ownerId', '==', uid)`. -> Denied by `allow list: if isSignedIn() && existing().ownerId == request.auth.uid;`.
