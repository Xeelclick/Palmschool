# School Manager — Backup & Disaster Recovery Runbook

**Goal:** never lose database data, with automated, testable backups.

---

## 0. Know the risk (reality check)

- Firestore replicates data across regions — the platform will not "lose" it.
- The real threats are: **accidental deletes, bad imports, malicious edits,
  or a human mistake**. Backups protect against these.
- Your backup strategy = **automated Firestore exports (primary)** +
  **automated JSON archive (secondary, readable)** + **Auth users backup**.

---

## 1. Layer 1 — Automated Firestore exports (primary)

Firestore natively exports to Cloud Storage. Schedule it with Cloud Scheduler.

### One-time manual export
```bash
gcloud firestore export gs://schoolmanager-backups/backups/$(date +%F)
```

### Scheduled daily export (via Cloud Scheduler)
1. Create a bucket: `gs://schoolmanager-backups`
2. Create a Cloud Scheduler job (cron) that hits:
   ```
   POST https://firestore.googleapis.com/v1/projects/PROJECT_ID/databases/(default):exportDocuments
   {
     "outputUriPrefix": "gs://schoolmanager-backups/backups/{date}"
   }
   ```
3. Cron example (daily 2am):
   ```
   0 2 * * *
   ```

### Retention
Keep **7 daily + 4 weekly**; delete older backups automatically
(e.g. a cleanup Cloud Function or lifecycle rule on the bucket).

### Restore (test this quarterly!)
```bash
gcloud firestore import gs://schoolmanager-backups/backups/2025-08-20
```

---

## 2. Layer 2 — Automated JSON archive (readable, your idea)

A scheduled Cloud Function dumps each collection to JSON in the bucket.

```
gs://schoolmanager-backups/json-archive/2025-08-20/users.json
gs://schoolmanager-backups/json-archive/2025-08-20/schools.json
gs://schoolmanager-backups/json-archive/2025-08-20/students.json
...
```

Cloud Function sketch (nightly):
```ts
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const COLLECTIONS = ['users', 'schools', 'classes', 'students', 'scores', 'attendance', 'fees', 'reports', 'referrals', 'subscriptions', 'commissions'];

export const nightlyJsonBackup = onSchedule('0 2 * * *', async () => {
  const db = getFirestore();
  const bucket = getStorage().bucket('schoolmanager-backups');
  const stamp = new Date().toISOString().slice(0, 10);

  for (const col of COLLECTIONS) {
    const snap = await db.collection(col).get();
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const file = bucket.file(`json-archive/${stamp}/${col}.json`);
    await file.save(JSON.stringify(rows), { contentType: 'application/json' });
  }
});
```

---

## 3. Layer 3 — Backup Auth users (accounts)

Firestore backups do NOT include Auth accounts. Export users via Admin SDK:
```bash
# gcloud identity platform export
gcloud identity-platform ... export
```
or in a Cloud Function call `getAuth().listUsers()` and store them in a backup collection / file.

---

## 4. General safety rules

- **Never store secrets** (API keys, Resend key) in Firestore — use environment/config.
- Use **transactions** for money/commission updates so partial writes can't corrupt data.
- Set up **Cloud Monitoring alerts**: trigger on failed backup jobs.
- **Test restore** at least once a quarter — a backup you can't restore is worthless.
- Keep the JSON step as a secondary, human-readable layer, not the only one.

---

## 5. Bottom line

- ✅ Automated Firestore export = **primary** backup.
- ✅ Automated JSON archive = **secondary** readable copy (your idea, improved).
- ✅ Auth export = protects logins/accounts.
- ❌ Manual "download JSON" only = too risky (stale, single copy, manual restore).
