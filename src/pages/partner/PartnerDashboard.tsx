import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { db, auth } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { UserProfile, Commission, School } from '../../types';
import { formatNaira } from '../../lib/fee';

export default function PartnerDashboard() {
  const { profile } = useAuth();
  const [referrals, setReferrals] = useState<UserProfile[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [copied, setCopied] = useState(false);

  const code = profile?.referralCode || '';
  const rate = profile?.commissionRate || 0.15;
  const ratePercent = Math.round(rate * 100);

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

  // Robust copy that works on Android / in-app browsers / insecure contexts.
  const copyLink = async () => {
    const text = link;
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('clipboard unavailable');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {}
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const [pwOld, setPwOld] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const changePassword = async () => {
    setPwMsg(null);
    if (!pwNew || pwNew.length < 6) {
      setPwMsg({ ok: false, text: 'New password must be at least 6 characters.' });
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwMsg({ ok: false, text: 'New passwords do not match.' });
      return;
    }
    setPwBusy(true);
    try {
      if (!auth.currentUser) throw new Error('Not signed in.');
      await updatePassword(auth.currentUser, pwNew);
      setPwMsg({ ok: true, text: 'Password updated successfully.' });
      setPwOld(''); setPwNew(''); setPwConfirm('');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/requires-recent-login') {
        setPwMsg({ ok: false, text: 'For security, please sign out and sign back in, then try again.' });
      } else {
        setPwMsg({ ok: false, text: err?.message || 'Failed to update password.' });
      }
    } finally {
      setPwBusy(false);
    }
  };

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
          <p className="text-sm text-slate-500">Pending ({ratePercent}%)</p>
          <p className="text-2xl font-extrabold">{formatNaira(totalPending)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-sm text-slate-500">Paid out</p>
          <p className="text-2xl font-extrabold">{formatNaira(totalPaid)}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
        <h2 className="text-lg font-bold mb-1">Your referral link</h2>
        <p className="text-sm text-slate-500 mb-3">When a school registers with this link, they're added to your dashboard and you earn {ratePercent}% on their termly subscription.</p>
        {!code && <p className="text-sm text-red-600 mb-3">No referral code found on your account. Please contact support.</p>}
        <div className="flex gap-2">
          <input readOnly value={link} placeholder="Referral link will appear here" className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <button onClick={copyLink} disabled={!link} className={`px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-50 ${copied ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'}`}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-6">
        <h2 className="text-lg font-bold mb-1">Change password</h2>
        <p className="text-sm text-slate-500 mb-3">You were given a temporary password. Set your own so only you can sign in.</p>
        <div className="grid sm:grid-cols-3 gap-3 max-w-3xl">
          <input type="password" value={pwNew} onChange={(e) => setPwNew(e.target.value)} placeholder="New password" className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <input type="password" value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} placeholder="Confirm new password" className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <button onClick={changePassword} disabled={pwBusy} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold disabled:opacity-50">
            {pwBusy ? 'Saving…' : 'Update password'}
          </button>
        </div>
        {pwMsg && <p className={`text-sm mt-3 ${pwMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{pwMsg.text}</p>}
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
