import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { UserProfile, Commission, School } from '../../types';
import { formatNaira } from '../../lib/fee';

export default function PartnerDashboard() {
  const { profile } = useAuth();
  const [referrals, setReferrals] = useState<UserProfile[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [schools, setSchools] = useState<School[]>([]);

  const code = profile?.referralCode || '';

  useEffect(() => {
    if (!code) return;
    const q = query(collection(db, 'users'), where('referredBy', '==', code));
    return onSnapshot(q, (snap) => setReferrals(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, [code]);

  useEffect(() => {
    if (!profile?.uid) return;
    const q = query(collection(db, 'commissions'), where('partnerId', '==', profile.uid));
    return onSnapshot(q, (snap) => setCommissions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Commission))));
  }, [profile?.uid]);

  useEffect(() => {
    return onSnapshot(collection(db, 'schools'), (snap) => setSchools(snap.docs.map((d) => ({ id: d.id, ...d.data() } as School))));
  }, []);

  const link = code ? `${window.location.origin}/signup?ref=${code}` : '';
  const totalPending = commissions.filter((c) => c.status === 'PENDING').reduce((a, c) => a + c.commissionAmount, 0);
  const totalPaid = commissions.filter((c) => c.status === 'PAID').reduce((a, c) => a + c.commissionAmount, 0);
  const schoolName = (id?: string) => schools.find((s) => s.id === id)?.name || '—';

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-6">Partner Dashboard</h1>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-sm text-slate-500">Total earned</p>
          <p className="text-2xl font-extrabold text-emerald-600">{formatNaira((profile?.earnings?.totalEarned || 0))}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-sm text-slate-500">Pending (15%)</p>
          <p className="text-2xl font-extrabold">{formatNaira(totalPending)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-sm text-slate-500">Paid out</p>
          <p className="text-2xl font-extrabold">{formatNaira(totalPaid)}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
        <h2 className="text-lg font-bold mb-1">Your referral link</h2>
        <p className="text-sm text-slate-500 mb-3">When a school registers with this link, they're added to your dashboard and you earn 15% on their termly subscription.</p>
        <div className="flex gap-2">
          <input readOnly value={link} className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <button onClick={() => navigator.clipboard?.writeText(link)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">Copy</button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="text-lg font-bold mb-3">Schools I referred</h2>
          {referrals.map((r) => (
            <div key={r.uid} className="border-b border-slate-100 py-2 flex justify-between">
              <span className="text-sm font-semibold">{r.schoolName || r.name}</span>
              <span className="text-xs text-slate-400">{r.status}</span>
            </div>
          ))}
          {referrals.length === 0 && <p className="text-sm text-slate-500">No referrals yet — share your link!</p>}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="text-lg font-bold mb-3">Commissions</h2>
          {commissions.map((c) => (
            <div key={c.id} className="border-b border-slate-100 py-2 text-sm flex justify-between">
              <div>
                <p className="font-semibold">{schoolName(c.schoolId)}</p>
                <p className="text-xs text-slate-500">Sub {formatNaira(c.subscriptionAmount)} • status {c.status}</p>
              </div>
              <span className="font-bold text-emerald-600">{formatNaira(c.commissionAmount)}</span>
            </div>
          ))}
          {commissions.length === 0 && <p className="text-sm text-slate-500">Commission will appear here when a referred school pays.</p>}
        </div>
      </div>
    </Layout>
  );
}
