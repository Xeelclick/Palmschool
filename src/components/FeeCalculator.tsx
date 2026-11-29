import { useState } from 'react';
import { computeSubscription, formatNaira } from '../lib/fee';
import { addDoc, collection, serverTimestamp, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { School } from '../types';

interface Props {
  school: School;
}

/**
 * Paid student-capacity subscription.
 * You have a paid capacity (school.paidCapacity). To take more students,
 * you pay for the ADDITIONAL ones (₦100 each). Admin approval increases capacity.
 */
export default function FeeCalculator({ school }: Props) {
  const { profile } = useAuth();
  const [desired, setDesired] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<null | { amountDue: number; additional: number }>(null);
  const [error, setError] = useState('');

  const paidCapacity = school.paidCapacity || 0;
  const desiredNum = Math.floor(Number(desired) || 0);
  const additional = Math.max(0, desiredNum - paidCapacity);
  const calc = computeSubscription(additional);

  const submit = async () => {
    if (!profile) return;
    if (desiredNum <= 0) {
      setError('Enter your planned total number of students.');
      return;
    }
    if (desiredNum < (school.studentCount || 0)) {
      setError(`Planned total can't be less than your current ${school.studentCount} enrolled students.`);
      return;
    }
    if (additional <= 0) {
      setError('You are already covered within your paid capacity. No extra payment needed.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      // Resolve the referring partner (if the director was referred).
      let partnerId = '';
      if (profile.referredBy) {
        const partnerQuery = query(collection(db, 'users'), where('referralCode', '==', profile.referredBy));
        const partnerSnap = await getDocs(partnerQuery);
        if (!partnerSnap.empty) partnerId = partnerSnap.docs[0].id;
      }

      await addDoc(collection(db, 'subscriptions'), {
        schoolId: school.id,
        partnerId,
        term: 'First Term',
        session: '2025/2026',
        studentCount: additional,          // the ADDITIONAL students being purchased
        pricePerHead: calc.pricePerHead,
        amountDue: calc.amountDue,
        amountPaid: 0,
        status: 'PENDING',
        createdAt: serverTimestamp(),
      });
      setDone({ amountDue: calc.amountDue, additional });
    } catch (e: any) {
      setError(e.message || 'Could not save subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 max-w-md">
      <h2 className="text-lg font-bold mb-1">Increase student capacity</h2>
      <p className="text-sm text-slate-500 mb-4">
        <span className="font-semibold">Paid capacity: {paidCapacity} students</span> — you can only enroll up to this number. Pay for more to grow.
      </p>

      <label className="block text-sm font-medium text-slate-700 mb-1">Planned total number of students</label>
      <input
        type="number"
        min={0}
        value={desired}
        onChange={(e) => setDesired(e.target.value)}
        placeholder={`e.g. ${Math.max(paidCapacity + 10, 60)}`}
        className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />

      <div className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between"><span className="text-slate-500">Current paid capacity</span><span>{paidCapacity}</span></div>
        <div className="flex justify-between">
          <span className="text-slate-500">Additional students to pay for</span>
          <span className="font-semibold text-amber-600">{additional}</span>
        </div>
        <div className="flex justify-between text-base font-bold">
          <span>Amount due</span>
          <span className="text-emerald-600">{formatNaira(calc.amountDue)}</span>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {done && (
        <p className="mt-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
          ✅ Request for {done.additional} additional students ({formatNaira(done.amountDue)}) saved — sent to the admin for approval.
        </p>
      )}

      <button
        onClick={submit}
        disabled={submitting}
        className="mt-4 w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm"
      >
        {submitting ? 'Saving…' : 'Pay for additional students'}
      </button>
    </div>
  );
}
