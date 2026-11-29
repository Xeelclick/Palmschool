/**
 * Email service for School Manager — powered by Resend.
 *
 * All transactional emails (verification, welcome onboarding, commission
 * notifications) are built here so the site can send them automatically.
 *
 * Usage:
 *   const resend = require('./api/email/email-service');
 *   await resend.sendWelcomeEmail({ to: 'dir@school.ng', name: 'Mrs. Ade', schoolName: 'Sunrise College' });
 */
const RESEND_API_KEY = process.env.RESEND_API_KEY;

const RESEND_URL = 'https://api.resend.com/emails';
const FROM = 'School Manager <noreply@palmschool.online>';

async function send({ to, subject, html }: { to: string; subject: string; html: string }) {
  const res = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RESEND_API_KEY}`,
    },
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || 'Failed to send email via Resend');
  }
  return res.json();
}

/* ------------------------------------------------------------------ */
/* 1. Email verification (requested: verify email via email link)      */
/* ------------------------------------------------------------------ */
export function verificationEmailHtml({ name, verifyUrl }: { name: string; verifyUrl: string }) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a">
    <div style="background:#003366;padding:20px 24px;border-radius:12px 12px 0 0">
      <span style="color:#fff;font-size:20px;font-weight:800">🎓 School Manager</span>
    </div>
    <div style="border:1px solid #e2e8f0;border-top:none;padding:28px 24px;border-radius:0 0 12px 12px">
      <h2 style="margin:0 0 8px">Hi ${name}, verify your email</h2>
      <p style="color:#475569;line-height:1.6">Thanks for signing up. Please confirm your email address by clicking the button below. This link is valid for 24 hours.</p>
      <a href="${verifyUrl}" style="display:inline-block;background:#003366;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700;margin:16px 0">Verify my email</a>
      <p style="color:#94a3b8;font-size:13px">If the button doesn't work, paste this link in your browser:<br><span style="color:#2563eb">${verifyUrl}</span></p>
      <p style="color:#94a3b8;font-size:12px">You'll get access to your dashboard only after the School Manager admin approves your account.</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* 2. Welcome onboarding email (sent automatically after admin approval)*/
/* ------------------------------------------------------------------ */
export function welcomeEmailHtml({ name, schoolName, schoolCode, role, loginUrl }: {
  name: string; schoolName: string; schoolCode: string; role: string; loginUrl: string;
}) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a">
    <div style="background:#22c55e;padding:20px 24px;border-radius:12px 12px 0 0">
      <span style="color:#fff;font-size:20px;font-weight:800">🎉 Welcome to School Manager</span>
    </div>
    <div style="border:1px solid #e2e8f0;border-top:none;padding:28px 24px;border-radius:0 0 12px 12px">
      <h2 style="margin:0 0 8px">Congratulations, ${name}! 🎊</h2>
      <p style="color:#475569;line-height:1.6">Your account has been <strong style="color:#15803d">approved</strong> and you're all set to manage <strong>${schoolName}</strong>.</p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:16px 0">
        <p style="margin:0 0 6px;color:#166534;font-weight:700">Your school details</p>
        <p style="margin:0;color:#334155;font-size:14px">School code: <strong>${schoolCode}</strong></p>
        <p style="margin:4px 0 0;color:#334155;font-size:14px">Your role: <strong>${role}</strong></p>
      </div>
      <a href="${loginUrl}" style="display:inline-block;background:#22c55e;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700;margin:16px 0">Go to my dashboard</a>
      <p style="color:#94a3b8;font-size:13px">Next steps: add your students, set up classes, and start recording scores and attendance.</p>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* 3. Partner: commission notification                                 */
/* ------------------------------------------------------------------ */
export function commissionEmailHtml({ partnerName, schoolName, amount, commission }: {
  partnerName: string; schoolName: string; amount: number; commission: number;
}) {
  return `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a">
    <div style="background:#22c55e;padding:20px 24px;border-radius:12px 12px 0 0">
      <span style="color:#fff;font-size:20px;font-weight:800">💸 Commission credited</span>
    </div>
    <div style="border:1px solid #e2e8f0;border-top:none;padding:28px 24px;border-radius:0 0 12px 12px">
      <h2 style="margin:0 0 8px">Hi ${partnerName}, you earned a commission!</h2>
      <p style="color:#475569;line-height:1.6">A school you referred — <strong>${schoolName}</strong> — has completed a termly subscription of <strong>₦${amount.toLocaleString()}</strong>.</p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:16px 0;text-align:center">
        <p style="margin:0;color:#166534;font-size:13px">Your 15% commission</p>
        <p style="margin:4px 0 0;font-size:28px;font-weight:800;color:#15803d">₦${commission.toLocaleString()}</p>
      </div>
      <p style="color:#94a3b8;font-size:13px">You can view all your referrals and payout history in your Partner dashboard.</p>
    </div>
  </div>`;
}

export default { send, verificationEmailHtml, welcomeEmailHtml, commissionEmailHtml };
