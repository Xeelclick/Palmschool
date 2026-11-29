# School Manager — Firebase Architecture & Data Model

Commitment: **React frontend + Firebase (Hosting, Auth, Firestore)** is the core app.
The PHP/MySQL edition is **not** the primary backend. `index.php` may be kept only as a
fast landing page if desired.

---

## 1. Hosting & Services

| Service | Role |
|---------|------|
| **Firebase Hosting** | Serve the built React SPA (free tier; global CDN; free SSL) |
| **Firebase Auth** | Email/password + OTP verification for login/registration |
| **Cloud Firestore** | All app data (users, schools, students, scores, fees, attendance, reports) |
| **Firebase Storage** | Student/staff avatars, school logos, PDF report files |
| **Cloud Functions** | `api/auth/*` (verify OTP, forgot password, welcome email) — deploy with Firebase CLI |
| **Resend** | Transactional email (OTP, welcome, receipts) via `RESEND_API_KEY` |

---

## 2. Firestore Data Model

Mapping from the previous MySQL schema to Firestore collections (NoSQL documents).

### `users/{uid}`
- id, name, email, phone, role (`SUPER_ADMIN | DIRECTOR | TEACHER | STUDENT | PARENT`)
- schoolId, qualification, avatar, allocatedPositions, assignedSubjects, createdAt

### `schools/{schoolId}`
- name, code, motto, state, lga, address, schoolType
- directorId, directorName, directorEmail, status (`PENDING | APPROVED | SUSPENDED`), createdAt

### `classes/{classId}`
- schoolId, name (e.g. "JSS 1A"), formTeacherId, subjectIds

### `students/{studentId}`
- schoolId, admissionNo (unique per school), fullName, gender
- className, term, session, parentName, parentPhone, parentEmail, createdAt

### `scores/{scoreId}`
- studentId, schoolId, subject, ca1, ca2, exam, total, term, session
- `total` computed client-side = ca1 + ca2 + exam (20/20/60 model)

### `attendance/{attendanceId}`
- schoolId, classId, date, studentId, status (PRESENT/ABSENT/LATE), markedBy

### `fees/{feeId}`
- schoolId, studentId, term, session, amountDue, amountPaid, balance, status, payments[]

### `reports/{reportId}`
- studentId, schoolId, term, session, pdfUrl, generatedAt

---

## 3. Security Model

- **Roles** via `firestore.rules` (see file). Recommended custom claim: `request.auth.token.role`.
- **School scoping** — rules enforce that staff can only touch their own school's documents.
- Default deny for unmatched paths.

---

## 4. Recommended Build Order (Phases)

1. **Auth** — register school, login, OTP, forgot password (cloud functions + frontend).
2. **Super Admin** — approve/reject schools, view all schools.
3. **Director** — manage school profile, staff/teacher allocation, classes.
4. **Teacher** — register students, enter scores, daily attendance roll call.
5. **Fees** — record payments, balances (Paystack/Flutterwave later).
6. **Report cards** — generate printable PDF via jspdf.

---

## 5. Deployment Notes

- Install Firebase CLI: `npm install -g firebase-tools`
- `firebase login`, `firebase init hosting functions firestore`
- Build: `npm run build` → deploy: `firebase deploy`
- Set environment variable `RESEND_API_KEY` for the functions.
