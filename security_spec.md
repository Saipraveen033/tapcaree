# TapCare Firestore Security Specification

## 1. Data Invariants
1. Every private user resource (`users`, `patientProfiles`, `medicalRecords`, `prescriptions`, `reminders`, `appointments`, `familyProfiles`, `cardDesigns`, `orders`, `subscriptions`, `notifications`) requires an authenticated user (`request.auth != null`) and restricts reads/lists to `ownerId == request.auth.uid` or `isAdmin()`.
2. `emergencyProfiles/{tapCareId}` isolates ONLY minimal opt-in emergency info (`displayName`, `bloodGroup`, `emergencyContactName`, `emergencyContactPhone`, `criticalNote`). Public single-document `get` is permitted only when `enabled == true`. Blanket `list` is forbidden except for owner/admin.
3. Users cannot escalate privileges (`role` cannot be set to `admin` via client writes; `/admins/{uid}` is read-only to clients except bootstrapped verified admin email `chalamalasettisaipraveen07@gmail.com`).
4. Catalog entities (`products`, `plans`) are publicly readable so shoppers can browse pricing, and strictly admin-only for create/update/delete.
5. `orders` prevent clients from forging `paymentStatus: 'paid'` or jumping `orderStatus` to `Manufacturing`/`Dispatched`/`Delivered`; status fulfillment and payment confirmation are restricted to `isAdmin()`.
6. All timestamps must equal `request.time`, all strings enforce `.size()` limits, and all IDs match `^[a-zA-Z0-9_\-]+$`.
7. Public `enquiries` allow unauthenticated creation with strict schema/size checks (`status == 'new'`), while read/update/delete are admin-only.

## 2. Adversarial Payload Checklist ("Dirty Dozen")
1. Setting `role: "admin"` during `/users/{uid}` creation -> DENIED.
2. Updating `/users/{uid}` with ghost field `isAdmin: true` -> DENIED.
3. Reading another patient's `/patientProfiles/{otherUid}` -> DENIED.
4. Listing `/orders` without owner filter -> DENIED.
5. Creating `/orders` with `paymentStatus: "paid"` directly from browser -> DENIED.
6. Updating `/orders/{id}` as owner to `orderStatus: "Delivered"` -> DENIED.
7. Creating `/products/custom` as non-admin -> DENIED.
8. Reading `/emergencyProfiles/{tapCareId}` when `enabled: false` as anonymous -> DENIED.
9. Injecting a 2KB document ID string -> DENIED by `isValidId()`.
10. Admin email match when `email_verified: false` -> DENIED.
11. Backdating `createdAt` to client timestamp -> DENIED by `== request.time`.
12. Deleting `/auditLogs/{id}` or tampering with audit entries -> DENIED.
