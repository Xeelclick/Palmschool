/**
 * School Manager — Cloud Functions (deployable bundle).
 * Self-contained: verification, welcome-on-approval, and subscription-approval
 * handling (grant director access + create 15% partner commission).
 */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { initializeApp } from 'firebase-admin/app';

initializeApp();
const db = getFirestore();
const RATE = 0.15;
const APP_URL = 'https://www.palmschool.online';

/* ---------------------------------------------------------------- */
/* Resend email helper                                               */
/* ---------------------------------------------------------------- */
async function sendEmail(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn('[email] RESEND_API_KEY not set — email skipped (simulated).', { to, subject });
    return { simulated: true };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ from: 'School Manager <noreply@palmschool.online>', to: [to], subject, html }),
  });
  if (!res.ok) throw new Error('Email send failed: ' + (await res.text()));
  return res.json();
}

const shell = (inner: string) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a">
    <div style="background:#003366;padding:16px 24px;border-radius:12px 12px 0 0">
      <b style="color:#fff;font-size:18px">🎓 School Manager</b>
    </div>
    <div style="border:1px solid #e2e8f0;padding:24px">${inner}</div>
  </div>`;

/* ---------------------------------------------------------------- */
/* 1. Verification email (callable)                                  */
/* ---------------------------------------------------------------- */
export const sendVerificationEmail = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in required.');
  const user = await getAuth().getUser(uid);
  const email = user.email;
  if (!email) throw new HttpsError('failed-precondition', 'No email on account.');
  const name = user.displayName || email.split('@')[0];

  const verifyUrl = await getAuth().generateEmailVerificationLink(email, {
    url: APP_URL + '/pending-approval',
    handleCodeInApp: true,
  });

  await sendEmail(
    email,
    'Verify your email — School Manager',
    shell(`<h2>Hi ${name}, verify your email</h2><p>Confirm your address so you can be approved.</p>
      <a href="${verifyUrl}" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Verify my email</a>
      <p style="font-size:12px;color:#94a3b8">${verifyUrl}</p>`)
  );
  return { success: true };
});

/* ---------------------------------------------------------------- */
/* 2. Welcome email on user approval                                  */
/* ---------------------------------------------------------------- */
export const sendWelcomeEmailOnApproval = onDocumentUpdated('users/{uid}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  if (before.status === 'APPROVED' || after.status !== 'APPROVED') return;

  const email = after.email;
  if (!email) return;
  const name = after.name || email.split('@')[0];

  await sendEmail(
    email,
    'Welcome aboard! Your account is approved 🎉',
    shell(`<h2>Congratulations, ${name}!</h2>
      <p>Your account has been approved. You now have access to the School Manager dashboard.</p>
      <p>Role: <b>${after.role}</b> • School: <b>${after.schoolName || '—'}</b></p>
      <a href="${APP_URL}/login" style="display:inline-block;background:#22c55e;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Go to dashboard</a>`)
  );
});

/* ---------------------------------------------------------------- */
/* 2b. Welcome email on registration (parent / director / partner)     */
/* ---------------------------------------------------------------- */
// Roles that are school staff (get a staff onboarding email rather than the
// school-director pending-approval email).
const STAFF_ROLES = ['TEACHER', 'FORM_MASTER', 'ADMIN_OFFICER', 'EXAM_OFFICER'];

// Build role-specific welcome/onboarding email content.
function welcomeContentForRole(role: string, data: any): { subject: string; inner: string } {
  const email = typeof data.email === 'string' ? data.email : '';
  const name = (typeof data.name === 'string' && data.name) || email.split('@')[0] || 'there';
  const code = typeof data.referralCode === 'string' ? data.referralCode : '';
  const schoolName = typeof data.schoolName === 'string' ? data.schoolName : '';

  if (role === 'PARTNER') {
    const rate = Math.round((Number(data.commissionRate) || RATE) * 100);
    const refLink = `${APP_URL}/signup?ref=${code}`;
    return {
      subject: 'Welcome aboard, Partner! 🎉',
      inner: `
        <h2>Welcome onboard, ${name}!</h2>
        <p>Thank you for joining as a <b>Partner</b> on Palmschool.</p>
        <p>You earn a <b>${rate}%</b> commission on every school you refer that subscribes.</p>
        <p>Here is your unique referral link — share it with schools:</p>
        <p><a href="${refLink}" style="display:inline-block;background:#22c55e;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">${refLink}</a></p>
        <p style="font-size:12px;color:#94a3b8">You can also copy it from your Partner Dashboard.</p>`,
    };
  }

  if (role === 'PARENT') {
    return {
      subject: 'Welcome aboard, Parent! 🎓',
      inner: `
        <h2>Welcome onboard, ${name}!</h2>
        <p>Your parent account is active on Palmschool.</p>
        <p>You will be able to view your children's results, reports and fee records once their school adds them.</p>
        <p><a href="${APP_URL}/login" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Log in</a></p>`,
    };
  }

  if (role === 'ASSISTANT') {
    return {
      subject: 'Welcome aboard, Assistant Admin! 🛠️',
      inner: `
        <h2>Welcome onboard, ${name}!</h2>
        <p>You have been granted <b>Assistant Admin</b> access on Palmschool.</p>
        <p>From your dashboard you can monitor all schools, users, partners and platform activity alongside the Super Admin.</p>
        <p><a href="${APP_URL}/admin" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Open Admin Dashboard</a></p>`,
    };
  }

  if (STAFF_ROLES.includes(role)) {
    const label = role.replace(/_/g, ' ');
    return {
      subject: `Welcome aboard, ${label}! 📘`,
      inner: `
        <h2>Welcome onboard, ${name}!</h2>
        <p>You have been added as <b>${label}</b>${schoolName ? ` at <b>${schoolName}</b>` : ''} on Palmschool.</p>
        <p>Once your school activates your account, you'll be able to manage students, classes, results and attendance.</p>
        <p><a href="${APP_URL}/login" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Log in</a></p>`,
    };
  }

  // Default: school Director (or unknown role) — awaiting approval.
  return {
    subject: 'Welcome aboard! Your school is almost ready 📚',
    inner: `
      <h2>Welcome onboard, ${name}!</h2>
      <p>Thank you for registering your school on Palmschool.</p>
      <p>Your account is now <b>pending approval</b>. Once a School Administrator approves it, you'll be able to set up classes, students, subjects and publish report cards.</p>
      <p><a href="${APP_URL}/pending-approval" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Check approval status</a></p>`,
  };
}

export const sendWelcomeEmailOnRegistration = onDocumentCreated('users/{uid}', async (event) => {
  const data = event.data?.data();
  if (!data || !data.email) return;

  const role = typeof data.role === 'string' ? data.role : '';
  const { subject, inner } = welcomeContentForRole(role, data);

  try {
    await sendEmail(data.email, subject, shell(inner));
  } catch (e) {
    // Never let an email failure break the signup flow.
    console.warn('[email] welcome email failed for', data.email, e);
  }
});

/* ---------------------------------------------------------------- */
/* 3. Subscription approved → grant director access + partner commission */
/* ---------------------------------------------------------------- */
export const onSubscriptionApproved = onDocumentUpdated('subscriptions/{subscriptionId}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;
  if (before.status === 'APPROVED' || after.status !== 'APPROVED') return;

  const { schoolId, partnerId, amountPaid, term, session } = after;
  const paid = Number(amountPaid) || 0;

  // Grant the school full access: mark school approved + director approved.
  // Also add the purchased students to the school's paid capacity (hard cap).
  const schoolSnap = await db.collection('schools').doc(schoolId).get().catch(() => null);
  if (schoolSnap?.exists) {
    const school = schoolSnap.data()!;
    await db.collection('schools').doc(schoolId).update({
      status: 'APPROVED',
      paidCapacity: FieldValue.increment(Number(after.studentCount) || 0),
    });
    if (school.directorId) {
      await db.collection('users').doc(school.directorId).update({ status: 'APPROVED' });
    }
  }

  // Partner commission (if referred).
  if (partnerId) {
    // Use the partner's configured reward rate (defaults to platform RATE).
    let partnerRate = RATE;
    const partnerRef = db.collection('users').doc(partnerId);
    const partnerSnap = await partnerRef.get().catch(() => null);
    const pRate = partnerSnap?.exists ? partnerSnap.data()?.commissionRate : null;
    if (Number(pRate) > 0 && Number(pRate) <= 1) partnerRate = Number(pRate);

    const commissionAmount = Math.round(paid * partnerRate * 100) / 100;
    const commissionRef = db.collection('commissions').doc();
    await commissionRef.set({
      partnerId,
      schoolId,
      subscriptionId: event.params.subscriptionId,
      subscriptionAmount: paid,
      rate: partnerRate,
      commissionAmount,
      status: 'PENDING',
      term,
      session,
      createdAt: FieldValue.serverTimestamp(),
    });

    await db.collection('users').doc(partnerId).update({
      'earnings.pending': FieldValue.increment(commissionAmount),
      'earnings.totalEarned': FieldValue.increment(commissionAmount),
    });

    const partner = await db.collection('users').doc(partnerId).get();
    const pd = partner.data() || {};
    if (pd.email) {
      await sendEmail(
        pd.email,
        '🎉 You earned a 15% commission!',
        shell(`<h2>Hi ${pd.name || 'Partner'}, you earned a commission!</h2>
          <p>A referred school completed a termly subscription of <b>₦${paid.toLocaleString()}</b>.</p>
          <p style="font-size:24px">₦${commissionAmount.toLocaleString()}</p>`)
      );
    }
  }
});


/* ---------------------------------------------------------------- */
/* 4. Super Admin creates another Super Admin (callable)              */
/* ---------------------------------------------------------------- */
export const adminCreateUser = onCall(async (request) => {
  const callerUid = request.auth?.uid;
  if (!callerUid) throw new HttpsError('unauthenticated', 'Sign in required.');

  const callerSnap = await db.collection('users').doc(callerUid).get();
  const callerData = callerSnap.exists ? callerSnap.data() : null;
  if (!callerData || callerData.role !== 'SUPER_ADMIN') {
    throw new HttpsError('permission-denied', 'Only a Super Admin can add administrators.');
  }

  const { email, password, name, title, courseOfStudy, bio, profilePicture, role, commissionRate } = request.data || {};
  if (!email || !password || !name) {
    throw new HttpsError('invalid-argument', 'Name, email and password are required.');
  }
  if (String(password).length < 6) {
    throw new HttpsError('invalid-argument', 'Password must be at least 6 characters.');
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const assignRole = role === 'ASSISTANT' ? 'ASSISTANT' : role === 'PARTNER' ? 'PARTNER' : 'SUPER_ADMIN';
  // Only Partners carry a commission rate. Assistant admins and super admins
  // are salaried roles and must never be assigned a partner commission.
  const assignedRate = assignRole === 'PARTNER'
    ? (Number(commissionRate) > 0 && Number(commissionRate) <= 1 ? Number(commissionRate) : RATE)
    : 0;
  const roleLabel = assignRole.replace(/_/g, ' ');

  const auth = getAuth();
  let authUid = '';
  try {
    // Create with the password the administrator typed (visible via the eye
    // icon). The user is still emailed a reset link so they can set their own.
    const created = await auth.createUser({ email: normalizedEmail, password: String(password), displayName: name });
    authUid = created.uid;
  } catch (err: any) {
    if (err && err.code === 'auth/email-already-exists') {
      const existing = await auth.getUserByEmail(normalizedEmail);
      authUid = existing.uid;
      // Don't overwrite an existing password — the reset link lets the user set
      // their own.
      await auth.updateUser(authUid, { displayName: name }).catch(() => {});
    } else {
      throw new HttpsError('internal', 'Could not create user: ' + ((err && err.message) || ''));
    }
  }

  // For a partner, generate a referral code and init their earnings.
  const referralCode = assignRole === 'PARTNER'
    ? 'PW-' + Math.random().toString(36).slice(2, 8).toUpperCase()
    : '';

  await db.collection('users').doc(authUid).set({
    uid: authUid,
    name,
    email: normalizedEmail,
    role: assignRole,
    status: 'APPROVED',
    tempPassword: true,
    title: title || '',
    courseOfStudy: courseOfStudy || '',
    bio: bio || '',
    profilePicture: profilePicture || '',
    schoolName: '',
    schoolCode: '',
    schoolId: '',
    referredBy: '',
    referralCode,
    ...(assignRole === 'PARTNER' ? { commissionRate: assignedRate } : {}),
    ...(assignRole === 'PARTNER' ? { earnings: { pending: 0, totalEarned: 0, paidOut: 0 } } : {}),
    createdAt: FieldValue.serverTimestamp(),
  }, { merge: true });

  // Email a secure password-reset link so the user sets their own password.
  // Subject and intro are tailored to the role (partner vs assistant admin).
  try {
    const resetUrl = await auth.generatePasswordResetLink(normalizedEmail, { url: APP_URL + '/login' });
    const welcome = welcomeContentForRole(assignRole, {
      email: normalizedEmail,
      name,
      referralCode,
      commissionRate: assignedRate,
    });
    const roleNote =
      assignRole === 'PARTNER'
        ? `As a Partner you'll earn a <b>${Math.round(assignedRate * 100)}%</b> commission on every school you refer.`
        : assignRole === 'ASSISTANT'
        ? 'As an Assistant Admin you\u2019ll help oversee schools, users and partners from the admin dashboard.'
        : 'You\u2019ll help manage the Palmschool platform.';
    await sendEmail(
      normalizedEmail,
      welcome.subject,
      shell(`<h2>Hi ${name}, welcome aboard!</h2>
        <p>An account has been created for you as <b>${roleLabel}</b> on Palmschool.</p>
        <p>${roleNote}</p>
        <p>For your security, please click below to set your password before signing in:</p>
        <p><a href="${resetUrl}" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none">Set my password</a></p>
        <p style="font-size:12px;color:#94a3b8">This link expires shortly. If the button doesn't work, copy and paste this into your browser:<br/>${resetUrl}</p>`)
    );
  } catch (e) {
    console.warn('[email] password-set email failed for', normalizedEmail, e);
  }

  return { ok: true, uid: authUid, referralCode };
});

/* ---------------------------------------------------------------- */
/* 1b. Reclaim orphaned signup (Auth account with no profile)         */
/* ---------------------------------------------------------------- */
// Some earlier signups created a Firebase Auth account but the Firestore
// profile write failed, leaving an orphaned Auth account (no profile doc).
// These block re-registration with the same email. This callable removes the
// orphaned Auth account so the user can register fresh — but never touches a
// real account that has a profile.
export const reclaimOrphanEmail = onCall(async (request) => {
  const email = request.data && typeof request.data.email === 'string'
    ? request.data.email.trim().toLowerCase()
    : '';
  if (!email) throw new HttpsError('invalid-argument', 'Email is required.');

  const auth = getAuth();
  let uid = '';
  try {
    const u = await auth.getUserByEmail(email);
    uid = u.uid;
  } catch (err: any) {
    if (err && (err.code === 'auth/user-not-found' || err.code === 'auth/email-not-found')) {
      return { status: 'new' };
    }
    throw new HttpsError('internal', 'Could not look up the account.');
  }

  // If a real profile exists, this is a genuine account — do not touch it.
  const snap = await db.collection('users').doc(uid).get();
  if (snap.exists) return { status: 'exists' };

  // Orphaned Auth account with no profile → remove so a fresh signup works.
  await auth.deleteUser(uid);
  return { status: 'orphan_cleared' };
});

/* ---------------------------------------------------------------- */
/* 1c. Completely delete a user (Auth + profile) for super admin      */
/* ---------------------------------------------------------------- */
// Removes the user's Firebase Auth account and their Firestore profile so
// they can register again from scratch. Super admin only.
export const deleteUserCompletely = onCall(async (request) => {
  if (!(await isSuperAdmin(request.auth?.uid))) {
    throw new HttpsError('permission-denied', 'Admin only.');
  }
  const uid = request.data && typeof request.data.uid === 'string' ? request.data.uid : '';
  if (!uid) throw new HttpsError('invalid-argument', 'User id is required.');

  // 1) Delete the Auth record FIRST. This is the critical step: if the Auth
  //    account is left behind it becomes an orphan that blocks re-registration
  //    with the same email ("email already exists but can't log in"). So we
  //    delete it before the profile and never swallow a failure here.
  try {
    await getAuth().deleteUser(uid);
  } catch (err: any) {
    // Only treat "user not found" as success (already gone).
    if (err && err.code !== 'auth/user-not-found') {
      throw new HttpsError('internal', 'Failed to delete the user\'s authentication record: ' + (err.message || err.code));
    }
  }

  // 2) Delete the Firestore profile (best-effort — profile may already be gone).
  await db.collection('users').doc(uid).delete().catch(() => {});

  // 3) Cascade delete child records that reference this user directly.
  //    (Guard each with a try so a partial failure never re-creates an orphan.)
  const safe = (fn: () => Promise<void>) => fn().catch(() => {});

  // Director: remove their school (and cascading school data).
  await safe(() => deleteDocsByField('schools', 'directorId', uid));

  // Partner: remove their commissions.
  await safe(() => deleteDocsByField('commissions', 'partnerId', uid));

  // Students linked to this person as a parent/guardian by email.
  const profileSnap = await db.collection('users').doc(uid).get();
  const email = profileSnap.exists ? (profileSnap.data() as any).email : '';
  if (email) {
    await safe(() => deleteDocsByField('students', 'parentEmail', email));
  }

  return { ok: true };
});

/* ---------------------------------------------------------------- */
/* 5. Super Admin permanently deletes a school (callable)             */
/*     Cascades: students, classes, subjects, fees, payments,         */
/*     scores, reports, attendance, subscriptions, commissions,       */
/*     parent invites, and every user account linked to the school.   */
/* ---------------------------------------------------------------- */
function superAdminCheck(callerUid: string | undefined) {
  if (!callerUid) throw new HttpsError('unauthenticated', 'Sign in required.');
}

async function isSuperAdmin(uid?: string): Promise<boolean> {
  if (!uid) return false;
  const snap = await db.collection('users').doc(uid).get();
  return snap.exists && snap.data()!.role === 'SUPER_ADMIN';
}

async function deleteDocsByField(collection: string, field: string, value: string) {
  const snap = await db.collection(collection).where(field, '==', value).get();
  if (snap.empty) return;
  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

// Delete the Firebase Auth records for a list of UIDs. This is the critical
// step that prevents "email already exists but can't log in" orphans: when a
// profile is removed but the Auth record is left behind, the email becomes
// permanently unusable. We always delete Auth (tolerating user-not-found).
async function deleteAuthUsers(uids: string[]) {
  for (const uid of uids) {
    try {
      await getAuth().deleteUser(uid);
    } catch (err: any) {
      // Only "user not found" is acceptable (already gone). Any other failure
      // should be surfaced so we never silently leave an orphan behind.
      if (!(err && err.code === 'auth/user-not-found')) {
        throw new HttpsError('internal', 'Failed to delete auth record for ' + uid + ': ' + (err?.message || err?.code));
      }
    }
  }
}

async function deleteDocsInList(collection: string, field: string, list: string[]) {
  if (!list.length) return;
  // Chunk into groups of 10 (Firestore 'in' limit) and delete each matching doc.
  for (let i = 0; i < list.length; i += 10) {
    const chunk = list.slice(i, i + 10);
    const snap = await db.collection(collection).where(field, 'in', chunk).get();
    if (snap.empty) continue;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export const deleteSchool = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can delete schools.');
  }

  const schoolId = (request.data || {}).schoolId as string | undefined;
  if (!schoolId) throw new HttpsError('invalid-argument', 'schoolId is required.');

  const schoolSnap = await db.collection('schools').doc(schoolId).get();
  if (!schoolSnap.exists) throw new HttpsError('not-found', 'School not found.');

  // Gather student ids for scores/reports/attendance linked by studentId.
  const studentsSnap = await db.collection('students').where('schoolId', '==', schoolId).get();
  const studentIds = studentsSnap.docs.map((d) => d.id);

  // Remove school-scoped records.
  await deleteDocsByField('students', 'schoolId', schoolId);
  await deleteDocsByField('classes', 'schoolId', schoolId);
  await deleteDocsByField('subjects', 'schoolId', schoolId);
  await deleteDocsByField('feeRecords', 'schoolId', schoolId);
  await deleteDocsByField('paymentEvidences', 'schoolId', schoolId);
  await deleteDocsByField('subscriptions', 'schoolId', schoolId);
  await deleteDocsByField('commissions', 'schoolId', schoolId);
  await deleteDocsByField('parentInvites', 'schoolId', schoolId);

  // Student-linked records.
  await deleteDocsInList('scores', 'studentId', studentIds);
  await deleteDocsInList('reports', 'studentId', studentIds);
  await deleteDocsInList('attendance', 'studentId', studentIds);

  // Remove every user account linked to this school (director, staff, teachers, parents).
  // Delete both the Firestore profile AND the Firebase Auth record so the emails
  // are not left as orphans that block re-registration.
  const schoolUsersSnap = await db.collection('users').where('schoolId', '==', schoolId).get();
  const schoolUserIds = schoolUsersSnap.docs.map((d) => d.id);
  await deleteDocsByField('users', 'schoolId', schoolId);
  await deleteAuthUsers(schoolUserIds);

  // Finally delete the school document itself.
  await db.collection('schools').doc(schoolId).delete();

  return { ok: true };
});

/* ---------------------------------------------------------------- */
/* 6. Super Admin wipes all schools + test accounts (callable)        */
/*     Keeps the caller (and other Super Admins) + settings intact.   */
/* ---------------------------------------------------------------- */
export const purgeAllTestData = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  const callerUid = request.auth!.uid!;
  if (!(await isSuperAdmin(callerUid))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can purge the platform.');
  }

  const COLLECTIONS = ['students', 'classes', 'subjects', 'feeRecords', 'paymentEvidences', 'subscriptions', 'commissions', 'parentInvites', 'scores', 'reports', 'attendance'];

  for (const c of COLLECTIONS) {
    const snap = await db.collection(c).get();
    if (snap.empty) continue;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  // Delete all schools.
  const schoolsSnap = await db.collection('schools').get();
  if (!schoolsSnap.empty) {
    const batch = db.batch();
    schoolsSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  // Delete every user EXCEPT super admins (keeps the caller / fellow admins).
  // Also delete their Firebase Auth records so no email is left as an orphan
  // that blocks re-registration.
  const usersSnap = await db.collection('users').get();
  const batch = db.batch();
  const deletedUserIds: string[] = [];
  let count = 0;
  for (const d of usersSnap.docs) {
    const role = d.data().role;
    if (role === 'SUPER_ADMIN') continue;
    batch.delete(d.ref);
    deletedUserIds.push(d.id);
    count++;
  }
  if (count > 0) {
    await batch.commit();
    await deleteAuthUsers(deletedUserIds);
  }

  return { ok: true, deletedSchools: schoolsSnap.size, deletedUsers: count };
});

/* ---------------------------------------------------------------- */
/* 7. Super Admin terminates a partner (callable)                     */
/*     Suspends the partner account so they can no longer sign in.    */
/* ---------------------------------------------------------------- */
export const terminatePartner = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can terminate partners.');
  }
  const uid = (request.data || {}).uid as string | undefined;
  if (!uid) throw new HttpsError('invalid-argument', 'Partner uid is required.');

  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Partner not found.');
  if (snap.data()?.role !== 'PARTNER') throw new HttpsError('failed-precondition', 'Target is not a partner.');

  await db.collection('users').doc(uid).update({ status: 'TERMINATED' });
  return { ok: true };
});

/* ---------------------------------------------------------------- */
/* 8. Super Admin reactivates a partner (callable)                    */
/* ---------------------------------------------------------------- */
export const reactivatePartner = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can reactivate partners.');
  }
  const uid = (request.data || {}).uid as string | undefined;
  if (!uid) throw new HttpsError('invalid-argument', 'Partner uid is required.');

  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Partner not found.');
  if (snap.data()?.role !== 'PARTNER') throw new HttpsError('failed-precondition', 'Target is not a partner.');

  await db.collection('users').doc(uid).update({ status: 'APPROVED' });
  return { ok: true };
});

/* ---------------------------------------------------------------- */
/* 9. Super Admin permanently deletes a partner + their commissions    */
/* ---------------------------------------------------------------- */
export const removePartner = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can delete partners.');
  }
  const uid = (request.data || {}).uid as string | undefined;
  if (!uid) throw new HttpsError('invalid-argument', 'Partner uid is required.');

  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Partner not found.');
  if (snap.data()?.role !== 'PARTNER') throw new HttpsError('failed-precondition', 'Target is not a partner.');

  // Remove all commissions belonging to this partner.
  const commSnap = await db.collection('commissions').where('partnerId', '==', uid).get();
  if (!commSnap.empty) {
    const batch = db.batch();
    commSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }

  // Delete the partner's user record (and Firebase Auth account). Deleting the
  // Auth record first guarantees no orphaned Auth account blocks re-registration.
  await deleteAuthUsers([uid]);
  await db.collection('users').doc(uid).delete();

  return { ok: true };
});

/* ---------------------------------------------------------------- */
/* 10. Super Admin merges duplicate schools (callable)               */
/*     Groups schools by (normalized name + director email) and      */
/*     keeps one canonical school: migrating child data + users and  */
/*     deleting the duplicate school documents.                      */
/* ---------------------------------------------------------------- */
async function moveDocsByField(collection: string, field: string, from: string, to: string) {
  const snap = await db.collection(collection).where(field, '==', from).get();
  if (snap.empty) return 0;
  let count = 0;
  for (const d of snap.docs) {
    await d.ref.update({ [field]: to });
    count++;
  }
  return count;
}

export const adminDedupeSchools = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can merge duplicate schools.');
  }

  // Child collections that carry a schoolId field and should be re-pointed
  // at the kept school when a duplicate is merged.
  const MODIFIABLE = ['students', 'classes', 'subjects', 'feeRecords', 'paymentEvidences', 'subscriptions', 'parentInvites'];

  const snap = await db.collection('schools').get();
  interface SchoolRecord {
    id: string;
    name?: string;
    directorEmail?: string;
    status?: string;
    createdAt?: unknown;
    [key: string]: unknown;
  }
  const schools: SchoolRecord[] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  // Group by normalized name + director email.
  const groups: Record<string, SchoolRecord[]> = {};
  for (const s of schools) {
    const name = (s.name || '').toString().trim().toLowerCase();
    const director = (s.directorEmail || '').toString().trim().toLowerCase();
    const key = `${name}|${director}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(s);
  }

  const dupGroups = Object.values(groups).filter((g) => g.length > 1);
  const report: { kept: string; merged: string[]; movedDocs: number }[] = [];

  for (const group of dupGroups) {
    // Prefer an APPROVED school; otherwise the earliest-created.
    const sorted = [...group].sort((a, b) => {
      const aAppr = a.status === 'APPROVED' ? 1 : 0;
      const bAppr = b.status === 'APPROVED' ? 1 : 0;
      if (aAppr !== bAppr) return bAppr - aAppr;
      const toMs = (v: unknown) =>
        v && typeof v === 'object' && 'toMillis' in v && typeof (v as { toMillis: unknown }).toMillis === 'function'
          ? (v as { toMillis: () => number }).toMillis()
          : Number(new Date(String(v ?? 0)));
      const at = toMs(a.createdAt);
      const bt = toMs(b.createdAt);
      return at - bt;
    });
    const kept = sorted[0];
    let movedDocs = 0;
    for (const dup of sorted.slice(1)) {
      for (const c of MODIFIABLE) {
        movedDocs += await moveDocsByField(c, 'schoolId', dup.id, kept.id);
      }
      // Point any user accounts linked to this duplicate school at the kept one.
      movedDocs += await moveDocsByField('users', 'schoolId', dup.id, kept.id);
      // Remove the duplicate school document.
      await db.collection('schools').doc(dup.id).delete();
    }
    report.push({ kept: kept.id, merged: sorted.slice(1).map((d) => d.id), movedDocs });
  }

  return {
    ok: true,
    groupsChecked: dupGroups.length,
    schoolsRemoved: report.reduce((n, r) => n + r.merged.length, 0),
    report,
  };
});

/* ---------------------------------------------------------------- */
/* 11. Super Admin platform audit (callable)                         */
/*     Counts Firebase Auth accounts vs Firestore profiles and finds   */
/*     the inconsistencies that break re-registration (orphans =     */
/*     Auth with no profile; ghosts = profile with no Auth; also     */
/*     duplicate schools). Used to diagnose “email already exists    */
/*     but can’t log in.”                                            */
/* ---------------------------------------------------------------- */
export const adminPlatformAudit = onCall(async (request) => {
  superAdminCheck(request.auth?.uid);
  if (!(await isSuperAdmin(request.auth!.uid!))) {
    throw new HttpsError('permission-denied', 'Only a Super Admin can run the audit.');
  }

  // 1) All Firebase Auth accounts (paginated).
  const authUsers: { uid: string; email?: string }[] = [];
  let page = await getAuth().listUsers(1000);
  for (const u of page.users) authUsers.push({ uid: u.uid, email: u.email || undefined });
  while (page.pageToken) {
    page = await getAuth().listUsers(1000, page.pageToken);
    for (const u of page.users) authUsers.push({ uid: u.uid, email: u.email || undefined });
  }

  // 2) All Firestore user profiles.
  const profSnap = await db.collection('users').get();
  interface ProfileRec { uid: string; role?: string; email?: string; [key: string]: unknown; }
  const profiles: ProfileRec[] = profSnap.docs.map((d) => ({ uid: d.id, ...d.data() }));
  const uidSet = new Set(authUsers.map((u) => u.uid));
  const profSet = new Set(profiles.map((p) => p.uid));

  const orphans = authUsers.filter((u) => !profSet.has(u.uid));
  const ghosts = profiles.filter((p) => !uidSet.has(p.uid));

  // Roles by Firestore profile.
  const byRole: Record<string, number> = {};
  for (const p of profiles) {
    const r = (p.role as string) || 'unknown';
    byRole[r] = (byRole[r] || 0) + 1;
  }

  // Emails that exist in BOTH Auth and a profile (these block re-registration).
  const authEmailSet = new Set(authUsers.map((u) => u.email?.toLowerCase()).filter(Boolean));
  const registeredEmails = profiles.filter((p) => authEmailSet.has(String((p.email || '')).toLowerCase())).length;

  return {
    ok: true,
    authUserCount: authUsers.length,
    profileCount: profiles.length,
    profileByRole: byRole,
    registeredEmails,
    orphanAuthCount: orphans.length,
    orphanAuthEmails: orphans.map((o) => o.email).filter(Boolean).slice(0, 200),
    ghostProfileCount: ghosts.length,
    ghostProfileEmails: ghosts.map((g) => g.email).filter(Boolean).slice(0, 200),
  };
});
