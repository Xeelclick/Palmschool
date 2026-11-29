# School Manager — Partner Referral, Commission & Fee Calculation Plan

This documents how the partner referral link, commission tracking, and per-head
fee calculation work. It is the blueprint for the feature set requested
(signup → email verification → admin approval → welcome email → partner referral
→ 15% termly commission → admin commission tracing).

---

## 1. Roles involved

| Role | Access |
|------|--------|
| `SUPER_ADMIN` | Approves schools/partners, pays out commissions, sees all partners & their schools |
| `PARTNER` | Has a unique referral link; earns 15% commission on termly subscriptions of referred schools |
| `DIRECTOR` | Runs a school (approved by admin), manages students, pays subscription |
| `TEACHER` / `STUDENT` / `PARENT` | Standard school users |

> **Decision needed:** Is `PARTNER` a role the user selects at signup, or a
> separate track? (Proposal: a signup option "I want to earn as a partner"
> creates a `PARTNER` profile; they also need admin approval before using the dashboard.)

---

## 2. Referral link mechanics

- Each partner gets a unique **referral code** (e.g. `SRV-8F3K2Q`), stored on their user doc:
  ```
  users/{partnerUid} = {
    role: 'PARTNER',
    referralCode: 'SRV-8F3K2Q',
    ...
  }
  ```
- Their link looks like: `https://schoolmanager.app/register?ref=SRV-8F3K2Q`
- The signup page reads `?ref=...` and stores it on the new school user:
  ```
  users/{schoolUid}.referredBy = 'SRV-8F3K2Q'   // referral code
  ```

---

## 3. Data model for referrals & commissions

```
referrals/{referralId}
  partnerId      // UID of the partner
  partnerCode    // the referral code used
  schoolId       // UID of the school director who signed up
  schoolName
  status         // 'PENDING' | 'SUBSCRIBED'
  createdAt
  subscribedAt    // set when school pays first termly subscription

subscriptions/{subscriptionId}
  schoolId
  partnerId          // the affiliate (if any)
  term               // e.g. 'First Term'
  session            // e.g. '2025/2026'
  studentCount       // number of students entered by the school
  pricePerHead       // 100 (₦)
  amountDue          // studentCount * pricePerHead
  amountPaid
  status             // 'PENDING' | 'PAID' | 'APPROVED'
  paidAt
  approvedBy          // admin UID

commissions/{commissionId}
  partnerId
  schoolId
  subscriptionId
  subscriptionAmount  // amountPaid of the subscription
  rate                // 0.15
  commissionAmount     // subscriptionAmount * rate
  status              // 'PENDING' | 'PAID'
  createdAt
  paidAt
  paidBy              // admin UID
```

---

## 4. Fee calculation (₦100 per head)

Rule: **termly subscription = total students × ₦100**.

```
Amount due = studentCount × pricePerHead
Example: 1,000 students → ₦100,000 per term.
```

- The school inputs **total number of students** on the subscription form.
- The frontend **auto-calculates** and displays the amount.
- On submit, we save the `subscriptions` document with the computed amount, keep
  status `PENDING`, and route the school to payment processing (to be defined by
  you — e.g. Paystack/Flutterwave, or manual bank transfer + admin confirmation).

### Auto-calculation contract (frontend)
```ts
function computeSubscription(studentCount: number, pricePerHead = 100) {
  const amountDue = studentCount * pricePerHead;
  return { studentCount, pricePerHead, amountDue };
}
```

---

## 5. Commission flow (15%)

1. School (referred via a partner) pays its termly subscription.
2. Admin approves the payment from their panel → subscription status becomes `APPROVED`.
3. A Cloud Function **or** a transaction at approval time:
   - Creates a `commissions` record:
     `commissionAmount = amountPaid × 0.15`
   - Adds this to the partner's aggregate earnings (`users/{partnerUid}.earnings`).
   - Sets the partner's `referral` status to `SUBSCRIBED`.
   - Sends the partner a **commission notification email** (Resend template).
4. The partner sees in their dashboard:
   - referred school name
   - amount paid
   - their 15% allocated commission
   - total earnings / payout history

---

## 6. Admin "trace commissions" panel

Admin can list **all partners** with their referred schools and commissions:

```
Partners view:
  Partner (name/email/referral code)
    ├─ School name | term | amount paid | commission (15%) | status | date
    └─ Running total earnings

Filters: by partner, by school, by status (PENDING/PAID), by term/session.
```

---

## 7. Cloud Functions to implement

| Function | Trigger | Job |
|----------|---------|-----|
| `sendVerificationEmail` | on signup (frontend calls) | sends Firebase email verification link |
| `sendWelcomeEmail` | user doc `status` → `APPROVED` | sends welcome onboarding email |
| `createCommission` | subscription status → `APPROVED` | creates commission + emails partner |

---

## 8. Confirmed decisions

1. **Partner registration:** `PARTNER` is a role the user **selects at signup**.
2. **Termly subscription:** Exactly `students × ₦100 per term`. A term ≈ a school term (~3 months).
3. **Payment processing:** Subscription is saved with the auto-calculated amount and forwarded to **admin confirmation**. (Actual payment gateway to be defined later.)
4. **Commission payout:** When admin marks a commission `PAID`, we record a **payout date and method = Bank Transfer** (plus the partner's bank details).

## 9. Commission collection (final)

```
commissions/{commissionId}
  partnerId
  schoolId
  subscriptionId
  subscriptionAmount
  rate                // 0.15
  commissionAmount
  status              // 'PENDING' | 'PAID'
  createdAt
  payout {
    method: 'BANK_TRANSFER',
    paidAt,
    paidBy,           // admin UID
    reference          // admin-provided transfer reference
  }
```

Partner profile additionally stores bank details for payouts:
```
users/{partnerUid}.bankDetails = {
  accountName,
  accountNumber,
  bankName,
  bankCode
}
```
