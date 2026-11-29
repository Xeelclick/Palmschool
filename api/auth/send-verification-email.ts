/**
 * Cloud Function: send email verification link after signup.
 * Call from the frontend after creating a Firebase Auth user.
 */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getAuth } from 'firebase-admin/auth';
import { verificationEmailHtml } from '../email/email-service';
import { send } from '../email/email-service';

export const sendVerificationEmail = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in required.');

  const user = await getAuth().getUser(uid);
  const name = user.displayName || user.email?.split('@')[0] || 'there';
  const email = user.email;
  if (!email) throw new HttpsError('failed-precondition', 'No email on account.');

  // Generate the Firebase Auth email verification link.
  const actionCodeSettings = {
    url: 'https://schoolmanager.app/dashboard',
    handleCodeInApp: true,
  };
  const verifyUrl = await getAuth().generateEmailVerificationLink(email, actionCodeSettings);

  await send({
    to: email,
    subject: 'Verify your email — School Manager',
    html: verificationEmailHtml({ name, verifyUrl }),
  });

  return { success: true };
});
