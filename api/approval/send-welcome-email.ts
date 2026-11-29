/**
 * Cloud Function: triggered when a user's status becomes APPROVED.
 * Sends the welcome onboard email. Also used for partners.
 */
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { welcomeEmailHtml } from '../email/email-service';
import { send } from '../email/email-service';

export const sendWelcomeEmailOnApproval = onDocumentUpdated(
  'users/{uid}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    // Only fire on the PENDING -> APPROVED transition.
    const wasApproved = before.status === 'APPROVED';
    const nowApproved = after.status === 'APPROVED';
    if (wasApproved || !nowApproved) return;

    const email = after.email;
    const name = after.name || email?.split('@')[0] || 'there';
    const schoolName = after.schoolName || 'your school';
    const schoolCode = after.schoolCode || '—';
    const role = after.role || 'DIRECTOR';
    const loginUrl = 'https://schoolmanager.app/login';

    if (!email) return;

    await send({
      to: email,
      subject: 'Welcome aboard! Your School Manager account is approved 🎉',
      html: welcomeEmailHtml({ name, schoolName, schoolCode, role, loginUrl }),
    });
  }
);
