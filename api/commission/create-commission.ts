/**
 * Cloud Function: triggered when a subscription becomes APPROVED.
 * Creates the partner's 15% commission, updates partner earnings,
 * and emails the partner the commission notification.
 */
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { commissionEmailHtml } from '../email/email-service';
import { send } from '../email/email-service';

const RATE = 0.15;
const db = getFirestore();

export const createCommissionOnApproval = onDocumentUpdated(
  'subscriptions/{subscriptionId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    const wasApproved = before.status === 'APPROVED';
    const nowApproved = after.status === 'APPROVED';
    if (wasApproved || !nowApproved) return;

    const { schoolId, partnerId, amountPaid, term, session } = after;
    if (!partnerId) return; // school not referred by a partner

    const commissionAmount = Math.round((Number(amountPaid) || 0) * RATE * 100) / 100;

    // 1. Create commission record (PENDING, to be paid via bank transfer).
    const commissionRef = db.collection('commissions').doc();
    await commissionRef.set({
      partnerId,
      schoolId,
      subscriptionId: event.params.subscriptionId,
      subscriptionAmount: Number(amountPaid) || 0,
      rate: RATE,
      commissionAmount,
      status: 'PENDING',
      term,
      session,
      createdAt: new Date().toISOString(),
    });

    // 2. Update partner aggregate earnings.
    const partnerRef = db.collection('users').doc(partnerId);
    const partner = await partnerRef.get();
    if (partner.exists) {
      await partnerRef.update({
        'earnings.pending': FieldValue.increment(commissionAmount),
        'earnings.totalEarned': FieldValue.increment(commissionAmount),
      });
    }

    // 3. Email the partner.
    const school = await db.collection('schools').doc(schoolId).get().catch(() => null);
    const schoolName = school?.data()?.name || 'your referred school';
    const partnerData = partner.data() || {};
    const partnerEmail = partnerData.email;
    if (partnerEmail) {
      await send({
        to: partnerEmail,
        subject: '🎉 You earned a 15% commission!',
        html: commissionEmailHtml({
          partnerName: partnerData.name || 'Partner',
          schoolName,
          amount: Number(amountPaid) || 0,
          commission: commissionAmount,
        }),
      });
    }
  }
);
