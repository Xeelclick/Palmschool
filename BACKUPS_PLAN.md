# School Manager — Data Safety & Backup Plan

Goal: never lose school data. Strategy = automatic backups + manual JSON export
as a supplementary tool.

---

## 1. Layered backup strategy

| Layer | What | How |
|-------|------|-----|
| 1. Managed backups | Point-in-time recovery | Firebase Console → Firestore → Backups → enable scheduled backups (requires Blaze plan) |
| 2. Automated export | Full snapshot of all collections | Cloud Function on a timer exports Firestore → private Cloud Storage bucket |
| 3. Manual JSON (panel) | On-demand dump / restore | Admin panel "Backup & Restore" screen (supplementary) |

---

## 2. Managed Firestore backups (recommended #1)

- Firebase Console → **Firestore → Backups**
- Enable **scheduled backups** and set a retention window (e.g. 7–30 days).
- This gives restore-to-a-point-in-time, protecting against accidental deletes.

---

## 3. Scheduled export Cloud Function

Exports all collections to a private bucket daily:

```
exports.scheduledFirestoreBackup = onSchedule('every 24 hours', async () => {
  const bucket = 'gs://schoolmanager-backups';
  await getFirestore().export({
    outputUriPrefix: bucket,
    collectionIds: ['users','schools','classes','students','scores','attendance','fees','reports','commissions','referrals'],
  });
});
```

Notes:
- Bucket must be **private** and access limited to service-account roles.
- Use Firestore's built-in export (gcloud / admin SDK) — it preserves types correctly.

---

## 4. Manual JSON export/import (panel tool)

Purpose: quick on-demand snapshots, portability, and simple restore.

- **Export:** serialize each collection to JSON and offer as a downloadable file.
- **Import:** accept a JSON file and write it back into Firestore.
- ⚠️ Caveats: timestamps become strings, keys containing `.` are invalid in
  Firestore, and large files are slow. Use this as a convenience, not the main backup.

---

## 5. App-level safety habits

- Every document gets `createdAt` + `updatedAt`.
- Use soft-deletes (`status: 'ARCHIVED'`) instead of hard deletes where sensible.
- Keep the backup bucket private; restrict IAM.
- Test a restore periodically.

---

## 6. What I'll build when we wire it up

- `api/backup/export-json.ts` — admin endpoint to generate JSON download.
- `api/backup/restore-json.ts` — admin endpoint to import a JSON file.
- `api/backup/scheduled-export.ts` — daily automated export to storage.
- Admin panel UI: "Backup & Restore" screen.
