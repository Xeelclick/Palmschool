# School Manager — Deployment Guide

This walks you through going live on Firebase in order. Once set up, a single
`firebase deploy` publishes everything (rules + functions + hosting).

---

## 0. Prerequisites

- [ ] A Firebase project: **seventh-abacus-468813-r4**
- [ ] Firestore database created
- [ ] Authentication: Email/Password + Google enabled
- [ ] Resend domain verified (`palmschool.online`)
- [ ] Node.js installed on your computer

---

## 1. Install & log in (once)

```bash
npm install -g firebase-tools
firebase login
```

---

## 2. Install app + functions dependencies

```bash
npm install
cd functions
npm install
cd ..
```

---

## 3. Set the Resend email secret (once)

```bash
cd functions
firebase functions:secrets:set RESEND_API_KEY
cd ..
```

> Paste your Resend API key (from https://resend.com/api-keys) when prompted.

---

## 4. Deploy everything (one command)

From the project root:

```bash
firebase deploy
```

This runs all three at once:
- `firestore:rules` — security rules
- `functions` — auto-emails (verification, welcome, commission)
- `hosting` — your website (from the `dist/` build)

---

## 5. Test the full loop

1. Open your hosted site (see the URL Firebase prints, e.g. `https://seventh-abacus-468813-r4.web.app`)
2. Sign up as a **School Director** → you get a verification email from `noreply@palmschool.online`
3. Verify → status shows **pending approval**
4. Log in as an **admin** and approve the user → they get the **welcome email**
5. Director gets full access to the dashboard

---

## 6. Map your custom domain (optional)

- Firebase console → **Hosting** → **Add custom domain** → `palmschool.online`
- Add the DNS records Firebase gives you at your domain registrar
- Once verified, your site is live on `palmschool.online`

---

## Auto-deploy from GitHub (recommended)

The repo ships with `.github/workflows/deploy.yml`, which automatically builds and
 deploys to Firebase on **every push to `main`**. No manual deploy needed.

### One-time setup: add GitHub secrets
1. In your GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**.
2. **FIREBASE_CLI**: run `firebase login:ci` on your machine, copy the printed token, and paste it here. This authorizes the workflow to deploy.
3. **RESEND_API_KEY**: paste your Resend API key (from https://resend.com/api-keys).

### After setup
Just push to `main` — the workflow runs automatically:
- Builds the frontend
- Runs the Cloud Functions build
- Deploys hosting + functions + Firestore rules

Watch progress under the **Actions** tab in your repo. A green ✅ means your site is live.

> Tip: You can also trigger a manual re-deploy from the Actions tab (Workflow dispatch).

---

## Useful commands

| Goal | Command |
|------|---------|
| Deploy everything | `firebase deploy` |
| Deploy only rules | `firebase deploy --only firestore:rules` |
| Deploy only functions | `firebase deploy --only functions` |
| Deploy only hosting | `firebase deploy --only hosting` |
| Run functions locally | `cd functions && npm run serve` |
| View function logs | `firebase functions:log` |

---

## Troubleshooting

- **Build fails on deploy** → run `npm run build` locally first and check for TS errors.
- **Emails not sending** → confirm `RESEND_API_KEY` secret is set and your domain is verified in Resend.
- **No database access** → make sure you deployed rules (they gate every request).
