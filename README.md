# School Manager

A full school management SaaS for Nigerian schools — built entirely on **Firebase**
(Hosting + Firestore + Authentication + Cloud Functions). No server to manage,
no VPS, no MySQL: Google hosts everything for you.

---

## ✨ Features

- **Role-based access** — Super Admin, School Director, Teacher, Partner, Parent
- **Authentication** — Email/Password + Google sign-in, email verification, admin approval gate
- **School onboarding** — Director registers a school; admin approves
- **Classrooms** — Directors create classes and assign teachers; teachers get multi-class access
- **Attendance & Scores** — Daily roll call; CA1/CA2/Exam (20/20/60) with grades
- **Paid student capacity** — Schools pay ₦100/head/term for capacity; adding students beyond paid capacity is blocked until they pay for more
- **Partner referral system** — Unique referral links, 15% commission on termly subscriptions, admin traces & pays out (Bank Transfer)
- **Parent portal** — Unique invite links; parents auto-link to all children under their email; see performance, teacher reports, and download results as PDF
- **Automated emails** — Verification, welcome, and commission notifications via Resend (from `noreply@palmschool.online`)
- **WhatsApp contact** — Floating button opens a chat directly with the admin
- **Backups** — Automated Firestore export + JSON archive + Auth users export (see `BACKUP_DISASTER_RECOVERY.md`)

---

## 🏗️ Architecture

| Layer | Technology |
|-------|-----------|
| Hosting | Firebase Hosting (React SPA) |
| Database | Firestore (NoSQL, managed) |
| Auth | Firebase Authentication (Email/Password + Google) |
| Backend / triggers | Firebase Cloud Functions (serverless, Node 22) |
| Email | Resend (sender: `noreply@palmschool.online`) |
| Security | Firestore security rules |

### Data model (Firestore collections)
`users`, `schools`, `classes`, `students`, `scores`, `attendance`, `reports`,
`fees`, `subscriptions`, `commissions`, `referrals`, `parentInvites`

---

## 📁 Repo structure

```
├── src/                    # React frontend
│   ├── pages/              # Home, auth, dashboards (admin/director/teacher/partner/parent)
│   ├── components/         # Layout, ProtectedRoute, FeeCalculator, WhatsAppButton
│   ├── context/AuthContext.tsx
│   ├── lib/                # fee calculator, referral helpers, contact config
│   └── firebase.ts        # Firebase client config
├── functions/src/index.ts  # Cloud Functions (emails, subscription approval → commissions)
├── firestore.rules         # Security rules
├── firebase.json           # One-command deploy config
├── .firebaserc             # Locks project id
├── SETUP_CHECKLIST.md      # Initial Firebase/ setup steps
└── DEPLOY.md               # Full deployment guide
```

---

## 🚀 Getting started

1. Follow **`SETUP_CHECKLIST.md`** to create the Firebase project (Firestore, Auth, Storage).
2. `npm install` then `npm run dev` for local development.
3. Deploy — see **`DEPLOY.md`**:
   ```bash
   firebase login
   npm install
   cd functions && npm install && cd ..
   firebase functions:secrets:set RESEND_API_KEY
   firebase deploy
   ```
4. Map your custom domain `palmschool.online` in Firebase Hosting.

---

## 🔐 Security

Default-deny Firestore rules. Access gated by role and ownership (see `firestore.rules`).
Parents can only read students whose `parentEmail` matches their authenticated email.

---

## 📄 Key documents

- `SETUP_CHECKLIST.md` — Firebase console setup
- `DEPLOY.md` — going live
- `FIREBASE_ARCHITECTURE.md` — architecture & data model mapping
- `COMMISSIONS_PLAN.md` — referral/commission logic
- `STAFF_CLASSROOM_PLAN.md` — staff & classroom design
- `BACKUP_DISASTER_RECOVERY.md` — backups & recovery runbook

---

## 📜 Note on the legacy PHP edition

An earlier **Pure PHP & MySQL** edition (`db.php`, `index.php`, `schema.sql`, `server.ts`)
exists in this repo. It is **not** the active product — the Firebase edition replaces it.
The PHP files are kept for reference/marketing only.

---

## 🛡️ Secrets

- `RESEND_API_KEY` lives in `.env` (local) and as a Firebase function secret — never committed.
- `src/firebase.ts` contains only the public Firebase Web API key (safe to commit).
