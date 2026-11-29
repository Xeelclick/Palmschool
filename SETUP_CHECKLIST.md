# School Manager — Setup Checklist (Do these in order)

Follow these steps to get the app running. Steps 1–3 are done in the Firebase console.

---

## 1. Create the Firestore Database
- Console → **Build → Firestore Database** → **Create database**
- Choose **Production mode** (or test mode temporarily during development)
- Region: pick one close to Nigeria (e.g. `europe-west1`)

## 2. Enable Email/Password Authentication
- Console → **Build → Authentication → Sign-in method**
- Enable **Email/Password** → Save

## 3. Enable Storage (for logos/PDFs later)
- Console → **Build → Storage** → **Get started**

## 4. Deploy Security Rules
In a terminal from the project root:
```bash
npm install -g firebase-tools
firebase login
firebase init firestore        # choose your project: seventh-abacus-468813-r4
firebase deploy --only firestore:rules
```

## 5. Server environment (Resend email key)
Create a `.env` file next to `server.ts`:
```env
RESEND_API_KEY=re_your_resend_api_key_here
NODE_ENV=development
```
Leave it empty for now — the server falls back to a **simulated email** mode so the app still works.

## 6. Install & run the app
```bash
npm install
npm run dev
```
Open the printed URL (usually `http://localhost:3000`). You should see the landing page.

## 7. Deploy Cloud Functions (auto-emails)
```bash
cd functions
npm install
firebase deploy --only functions
```

## 8. Smoke test the core loop
1. Sign up as a **School Director** → you get a verification email.
2. Verify email → status shows "pending approval".
3. Log in as a **Super Admin** account (`admin@…` — create one in Auth console or via the app) → approve the pending user.
4. The director receives the **welcome email** and can now log into the dashboard.
