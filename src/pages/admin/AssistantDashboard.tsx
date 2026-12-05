import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  collection, onSnapshot, query, where, doc, updateDoc, getDocs,
} from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { UserProfile, School } from '../../types';
import { useAuth } from '../../context/AuthContext';

type Tab = 'overview' | 'approvals' | 'schools';

/**
 * Assistant Dashboard — a limited sibling of the Super Admin panel.
 * Assistants may view platform stats, approve/reject pending user accounts,
 * and approve/suspend/terminate schools. They CANNOT lock the portal, create
 * other administrators, or process partner commissions/subscriptions.
 */
export default function AssistantDashboard() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') || 'overview') as Tab;
  const { user } = useAuth();

  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [totalStudents, setTotalStudents] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'users'), where('status', '==', 'PENDING'));
    return onSnapshot(q, (snap) =>
      setPendingUsers(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, []);

  useEffect(() => {
    return onSnapshot(collection(db, 'schools'), (snap) =>
      setSchools(snap.docs.map((d) => ({ id: d.id, ...d.data() } as School))));
  }, []);

  useEffect(() => {
    let unsubs: (() => void)[] = [];
    ['DIRECTOR', 'TEACHER', 'PARENT', 'PARTNER', 'FORM_MASTER', 'EXAM_OFFICER', 'ADMIN_OFFICER', 'ASSISTANT'].forEach((role) => {
      const q = query(collection(db, 'users'), where('role', '==', role));
      const u = onSnapshot(q, (snap) => setRoleCounts((prev) => ({ ...prev, [role]: snap.size })));
      unsubs.push(u);
    });
    getDocs(collection(db, 'students')).then((snap) => setTotalStudents(snap.size)).catch(() => {});
    return () => unsubs.forEach((u) => u());
  }, []);

  const approveUser = async (uid: string) => {
    setMsg(null);
    try {
      await updateDoc(doc(db, 'users', uid), { status: 'APPROVED' });
    } catch (e: any) { setMsg({ ok: false, text: e.message || 'Failed to approve.' }); }
  };

  const rejectUser = async (uid: string) => {
    setMsg(null);
    try {
      await updateDoc(doc(db, 'users', uid), { status: 'TERMINATED' });
    } catch (e: any) { setMsg({ ok: false, text: e.message || 'Failed to reject.' }); }
  };

  const setSchoolStatus = async (id: string, status: 'APPROVED' | 'SUSPENDED' | 'TERMINATED') => {
    setMsg(null);
    try {
      await updateDoc(doc(db, 'schools', id), { status });
    } catch (e: any) { setMsg({ ok: false, text: e.message || 'Failed to update school.' }); }
  };

  const tabs: [Tab, string][] = [
    ['overview', 'Overview'],
    ['approvals', 'Approvals'],
    ['schools', 'Schools'],
  ];

  const tabBtn = (t: Tab, label: string) => (
    <button
      key={t}
      onClick={() => setParams({ tab: t })}
      className={`px-4 py-2 rounded-xl text-sm font-bold transition ${tab === t ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:border-emerald-400'}`}
    >
      {label}
    </button>
  );

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-2">Assistant Panel</h1>
      <p className="text-sm text-slate-500 mb-4">
        Limited platform support — you can review approvals and schools, but not manage other administrators or lock the portal.
      </p>

      {msg && <p className={`text-sm mb-3 ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}

      <div className="flex gap-2 mb-6 flex-wrap">{tabs.map(([t, l]) => tabBtn(t, l))}</div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ['Schools', schools.length],
              ['Directors', roleCounts['DIRECTOR'] || 0],
              ['Teachers', roleCounts['TEACHER'] || 0],
              ['Parents', roleCounts['PARENT'] || 0],
              ['Partners', roleCounts['PARTNER'] || 0],
              ['Students', totalStudents],
              ['Pending approvals', pendingUsers.length],
            ].map(([label, val]) => (
              <div key={label as string} className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-3xl font-extrabold text-slate-800">{val}</p>
                <p className="text-xs text-slate-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'approvals' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold">Pending account approvals</h2>
          {pendingUsers.length === 0 && <p className="text-sm text-slate-500">No pending approvals.</p>}
          {pendingUsers.map((u) => (
            <div key={u.uid} className="flex flex-wrap items-center gap-3 border border-slate-100 rounded-xl p-3">
              <div className="flex-1 min-w-[200px]">
                <p className="font-semibold text-sm">{u.name}</p>
                <p className="text-xs text-slate-500">{u.email} • role: {u.role}</p>
                {u.schoolName && <p className="text-xs text-slate-400">School: {u.schoolName}</p>}
              </div>
              <button onClick={() => approveUser(u.uid)} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold">Approve</button>
              <button onClick={() => rejectUser(u.uid)} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-bold">Reject</button>
            </div>
          ))}
        </div>
      )}

      {tab === 'schools' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold">Registered schools</h2>
          {schools.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 border border-slate-100 rounded-xl p-3">
              <div className="flex-1 min-w-[200px]">
                <p className="font-semibold text-sm">{s.name}</p>
                <p className="text-xs text-slate-500">Code: {s.code} • Status: <span className="font-semibold">{s.status}</span></p>
              </div>
              <button onClick={() => setSchoolStatus(s.id, 'APPROVED')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold">Approve</button>
              <button onClick={() => setSchoolStatus(s.id, 'SUSPENDED')} className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-white rounded-xl text-sm font-bold">Suspend</button>
              <button onClick={() => setSchoolStatus(s.id, 'TERMINATED')} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-bold">Terminate</button>
            </div>
          ))}
          {schools.length === 0 && <p className="text-sm text-slate-500">No schools yet.</p>}
        </div>
      )}
    </Layout>
  );
}
