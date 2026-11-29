import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where, doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { UserProfile, Commission, School, Subscription } from '../../types';
import { formatNaira } from '../../lib/fee';

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'approvals';

  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [partners, setPartners] = useState<UserProfile[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('status', '==', 'PENDING'));
    return onSnapshot(q, (snap) => setPendingUsers(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'PARTNER'));
    return onSnapshot(q, (snap) => setPartners(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, []);

  useEffect(() => {
    return onSnapshot(collection(db, 'commissions'), (snap) =>
      setCommissions(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Commission))));
  }, []);

  useEffect(() => {
    return onSnapshot(collection(db, 'schools'), (snap) =>
      setSchools(snap.docs.map((d) => ({ id: d.id, ...d.data() } as School))));
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'subscriptions'), where('status', '==', 'PENDING'));
    return onSnapshot(q, (snap) =>
      setSubs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Subscription))));
  }, []);

  const approveUser = async (uid: string) => {
    await updateDoc(doc(db, 'users', uid), { status: 'APPROVED' }); // triggers welcome email function
  };

  const approveSubscription = async (id: string, s: Subscription) => {
    await updateDoc(doc(db, 'subscriptions', id), {
      status: 'APPROVED',
      amountPaid: s.amountDue,
      paidAt: new Date().toISOString(),
      approvedBy: 'admin',
    }); // triggers onSubscriptionApproved → grants director full access + commission
  };

  const markCommissionPaid = async (id: string) => {
    await updateDoc(doc(db, 'commissions', id), {
      status: 'PAID',
      payout: { method: 'BANK_TRANSFER', paidAt: new Date().toISOString(), paidBy: 'admin' },
    });
  };

  const schoolName = (id?: string) => schools.find((s) => s.id === id)?.name || '—';

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-6">Super Admin Panel</h1>

      <div className="flex gap-2 mb-6">
        {['approvals', 'partners', 'subscriptions'].map((t) => (
          <button key={t} onClick={() => setParams({ tab: t })}
            className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === t ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}>
            {t === 'approvals' ? 'Approvals' : t === 'partners' ? 'Partners & Commissions' : 'Payments'}
          </button>
        ))}
      </div>

      {tab === 'approvals' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">Pending approvals</h2>
          {pendingUsers.length === 0 && <p className="text-slate-500 text-sm">No pending users.</p>}
          {pendingUsers.map((u) => {
            const sch = schools.find((s) => s.directorId === u.uid || s.name === u.schoolName);
            return (
              <div key={u.uid} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-sm text-slate-500">{u.email} • {u.role} • {u.schoolName || 'N/A'}</p>
                  {sch && <p className="text-xs text-slate-400">School status: {sch.status}</p>}
                </div>
                <button onClick={() => approveUser(u.uid)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold">
                  Approve
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'partners' && (
        <div className="space-y-6">
          {partners.map((p) => {
            const myComms = commissions.filter((c) => c.partnerId === p.uid);
            const totalPending = myComms.filter((c) => c.status === 'PENDING').reduce((a, c) => a + c.commissionAmount, 0);
            const totalPaid = myComms.filter((c) => c.status === 'PAID').reduce((a, c) => a + c.commissionAmount, 0);
            return (
              <div key={p.uid} className="bg-white border border-slate-200 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-sm text-slate-500">{p.email} • referral: <strong>{p.referralCode}</strong></p>
                  </div>
                  <div className="text-sm text-right">
                    <p>Pending: <strong className="text-emerald-600">{formatNaira(totalPending)}</strong></p>
                    <p>Paid: <strong className="text-slate-700">{formatNaira(totalPaid)}</strong></p>
                  </div>
                </div>

                <table className="w-full mt-4 text-sm">
                  <thead><tr className="text-left text-slate-400 border-b">
                    <th className="py-2">School</th><th>Subscription ₦</th><th>15% commission</th><th>Status</th><th></th>
                  </tr></thead>
                  <tbody>
                    {myComms.map((c) => (
                      <tr key={c.id} className="border-b border-slate-100">
                        <td className="py-2">{schoolName(c.schoolId)}</td>
                        <td>{formatNaira(c.subscriptionAmount)}</td>
                        <td className="font-semibold text-emerald-600">{formatNaira(c.commissionAmount)}</td>
                        <td>{c.status}</td>
                        <td>
                          {c.status === 'PENDING' && (
                            <button onClick={() => markCommissionPaid(c.id)} className="text-xs px-3 py-1 bg-slate-900 text-white rounded-lg">
                              Mark Paid (Bank Transfer)
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {myComms.length === 0 && <tr><td colSpan={5} className="py-2 text-slate-400">No commissions yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            );
          })}
          {partners.length === 0 && <p className="text-slate-500 text-sm">No partners registered yet.</p>}
        </div>
      )}

      {tab === 'subscriptions' && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold">Subscription payments awaiting approval</h2>
          <p className="text-sm text-slate-500">Approving a payment grants the school director full access and triggers any partner commission.</p>
          {subs.map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{schoolName(s.schoolId)}</p>
                <p className="text-sm text-slate-500">{s.studentCount} students • {formatNaira(s.amountDue)} • {s.term} {s.session}</p>
              </div>
              <button onClick={() => approveSubscription(s.id, s)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold">
                Approve payment
              </button>
            </div>
          ))}
          {subs.length === 0 && <p className="text-slate-500 text-sm">No pending payments.</p>}
        </div>
      )}
    </Layout>
  );
}
