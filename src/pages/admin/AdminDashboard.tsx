import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { collection, onSnapshot, query, where, orderBy, doc, updateDoc, getDocs, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../../firebase';
import Layout from '../../components/Layout';
import PasswordInput from '../../components/PasswordInput';
import { UserProfile, Commission, School, Subscription } from '../../types';
import { formatNaira } from '../../lib/fee';
import { fileToDataUrl } from '../../lib/image';
import { useAuth } from '../../context/AuthContext';
import { useSiteBrand } from '../../context/SiteBrandContext';
import {
  Building2, UserCog, Users, HeartHandshake, Handshake, UserRound, ClipboardCheck, CreditCard, ImageIcon,
} from 'lucide-react';

const OVERVIEW_META = [
  { icon: Building2, label: 'Schools' },
  { icon: UserCog, label: 'Directors' },
  { icon: Users, label: 'Teachers' },
  { icon: HeartHandshake, label: 'Parents' },
  { icon: Handshake, label: 'Partners' },
  { icon: UserRound, label: 'Students' },
  { icon: ClipboardCheck, label: 'Pending approvals' },
  { icon: CreditCard, label: 'Pending payments' },
] as const;

const adminCreateUserFn = httpsCallable(functions, 'adminCreateUser');
const deleteSchoolFn = httpsCallable(functions, 'deleteSchool');
const purgeAllFn = httpsCallable(functions, 'purgeAllTestData');
const terminatePartnerFn = httpsCallable(functions, 'terminatePartner');
const reactivatePartnerFn = httpsCallable(functions, 'reactivatePartner');
const removePartnerFn = httpsCallable(functions, 'removePartner');
const deleteUserCompletelyFn = httpsCallable(functions, 'deleteUserCompletely');

type Tab = 'overview' | 'approvals' | 'partners' | 'schools' | 'administrators' | 'users' | 'profile' | 'control';

interface Drill {
  classes: { id: string; name: string; [k: string]: any }[];
  students: { id: string; fullName: string; className: string; [k: string]: any }[];
  loading: boolean;
}

export default function AdminDashboard() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') || 'overview') as Tab;

  const { user, profile } = useAuth();

  const [pendingUsers, setPendingUsers] = useState<UserProfile[]>([]);
  const [partners, setPartners] = useState<UserProfile[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [schools, setSchools] = useState<School[]>([]);
  const [admins, setAdmins] = useState<UserProfile[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);

  // overview stats
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [totalStudents, setTotalStudents] = useState(0);
  const [drill, setDrill] = useState<Record<string, Drill>>({});

  // administrators form
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', confirm: '', title: '', courseOfStudy: '', bio: '', role: 'SUPER_ADMIN', reward: '15' });
  const [adminPic, setAdminPic] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminMsg, setAdminMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // portal lock
  const [portalLocked, setPortalLocked] = useState(false);
  const [lockBusy, setLockBusy] = useState(false);

  // site logo
  const { logoUrl: siteLogoUrl, uploading: logoUploading, uploadLogo } = useSiteBrand();
  const [logoMsg, setLogoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const onSiteLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoMsg(null);
    try {
      const dataUrl = await fileToDataUrl(file, 512);
      await uploadLogo(dataUrl);
      setLogoMsg({ ok: true, text: 'Website logo updated. It now appears across the site.' });
    } catch {
      setLogoMsg({ ok: false, text: 'Could not update logo. Try a smaller image.' });
    }
  };

  useEffect(() => {
    getDoc(doc(db, 'settings', 'portal')).then((s) => {
      if (s.exists()) setPortalLocked(!!s.data().locked);
    }).catch(() => {});
  }, []);

  const togglePortalLock = async () => {
    setLockBusy(true);
    try {
      await updateDoc(doc(db, 'settings', 'portal'), { locked: !portalLocked });
      setPortalLocked(!portalLocked);
    } catch {}
    finally { setLockBusy(false); }
  };

  const setSchoolStatus = async (id: string, status: 'APPROVED' | 'SUSPENDED' | 'TERMINATED') => {
    await updateDoc(doc(db, 'schools', id), { status });
  };

  const [deleteMsg, setDeleteMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState<string | null>(null);

  const removeSchool = async (schoolId: string, schoolName: string) => {
    if (!window.confirm(`Permanently DELETE "${schoolName}" and ALL its students, classes, reports and user accounts? This cannot be undone.`)) return;
    setDeleteMsg(null);
    setDeleteBusy(schoolId);
    try {
      await deleteSchoolFn({ schoolId });
      setDeleteMsg({ ok: true, text: 'School permanently deleted.' });
    } catch (err: any) {
      setDeleteMsg({ ok: false, text: err?.message || 'Failed to delete school.' });
    } finally {
      setDeleteBusy(null);
    }
  };

  const [purgeMsg, setPurgeMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [purgeBusy, setPurgeBusy] = useState(false);

  const purgeAll = async () => {
    if (!window.confirm('Wipe ALL schools, students, classes, reports and every non-admin account? This permanently removes all current data and cannot be undone.')) return;
    if (!window.confirm('This is your final warning. Type-free confirm: Are you ABSOLUTELY sure you want to wipe the entire platform? You will lose all schools and data.')) return;
    setPurgeMsg(null);
    setPurgeBusy(true);
    try {
      const res = await purgeAllFn();
      const r = res.data as any;
      setPurgeMsg({ ok: true, text: `Purged. Deleted ${r.deletedSchools ?? 0} schools and ${r.deletedUsers ?? 0} accounts.` });
    } catch (err: any) {
      setPurgeMsg({ ok: false, text: err?.message || 'Failed to purge.' });
    } finally {
      setPurgeBusy(false);
    }
  };

  // profile form
  const [prof, setProf] = useState({ name: '', title: '', courseOfStudy: '', bio: '' });
  const [profPic, setProfPic] = useState('');
  const [profBusy, setProfBusy] = useState(false);
  const [profMsg, setProfMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setProf({
      name: profile.name || '',
      title: profile.title || '',
      courseOfStudy: profile.courseOfStudy || '',
      bio: profile.bio || '',
    });
    setProfPic(profile.profilePicture || '');
  }, [profile]);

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
    const q = query(collection(db, 'users'), where('role', 'in', ['SUPER_ADMIN', 'ASSISTANT']));
    return onSnapshot(q, (snap) => setAdmins(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => setAllUsers(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, []);

  useEffect(() => {
    let unsubs: (() => void)[] = [];
    ['DIRECTOR', 'TEACHER', 'PARENT', 'PARTNER', 'FORM_MASTER', 'EXAM_OFFICER', 'ADMIN_OFFICER'].forEach((role) => {
      const q = query(collection(db, 'users'), where('role', '==', role));
      const u = onSnapshot(q, (snap) => setRoleCounts((prev) => ({ ...prev, [role]: snap.size })));
      unsubs.push(u);
    });
    getDocs(collection(db, 'students')).then((snap) => setTotalStudents(snap.size)).catch(() => {});
    unsubs.push(onSnapshot(collection(db, 'subscriptions'), (snap) =>
      setSubs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Subscription)))));
    return () => unsubs.forEach((u) => u());
  }, []);

  const approveUser = async (uid: string) => {
    await updateDoc(doc(db, 'users', uid), { status: 'APPROVED' });
  };

  const approveSubscription = async (id: string, s: Subscription) => {
    // Grant the purchased capacity: increase the school's paid capacity by the
    // number of students covered by this payment.
    if (s.schoolId) {
      const schoolRef = doc(db, 'schools', s.schoolId);
      const schoolSnap = await getDoc(schoolRef);
      if (schoolSnap.exists()) {
        const current = schoolSnap.data().paidCapacity || 0;
        await updateDoc(schoolRef, { paidCapacity: current + (s.studentCount || 0) });
      }
    }
    await updateDoc(doc(db, 'subscriptions', id), {
      status: 'APPROVED',
      amountPaid: s.amountDue,
      paidAt: new Date().toISOString(),
      approvedBy: 'admin',
    });
  };

  const markCommissionPaid = async (id: string) => {
    await updateDoc(doc(db, 'commissions', id), {
      status: 'PAID',
      payout: { method: 'BANK_TRANSFER', paidAt: new Date().toISOString(), paidBy: 'admin' },
    });
  };

  const [partnerBusy, setPartnerBusy] = useState<string | null>(null);
  const [partnerMsg, setPartnerMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [assistantBusy, setAssistantBusy] = useState<string | null>(null);

  const handleTerminatePartner = async (uid: string, name: string) => {
    if (!window.confirm(`Terminate partner "${name}"? They will no longer be able to sign in.`)) return;
    setPartnerMsg(null);
    setPartnerBusy(uid);
    try {
      await terminatePartnerFn({ uid });
      setPartnerMsg({ ok: true, text: `${name} terminated.` });
    } catch (err: any) {
      setPartnerMsg({ ok: false, text: err?.message || 'Failed to terminate partner.' });
    } finally {
      setPartnerBusy(null);
    }
  };

  const handleReactivatePartner = async (uid: string, name: string) => {
    setPartnerMsg(null);
    setPartnerBusy(uid);
    try {
      await reactivatePartnerFn({ uid });
      setPartnerMsg({ ok: true, text: `${name} reactivated.` });
    } catch (err: any) {
      setPartnerMsg({ ok: false, text: err?.message || 'Failed to reactivate partner.' });
    } finally {
      setPartnerBusy(null);
    }
  };

  const handleRemovePartner = async (uid: string, name: string) => {
    if (!window.confirm(`Permanently DELETE partner "${name}" and all their commissions? This cannot be undone.`)) return;
    setPartnerMsg(null);
    setPartnerBusy(uid);
    try {
      await removePartnerFn({ uid });
      setPartnerMsg({ ok: true, text: `${name} permanently deleted.` });
    } catch (err: any) {
      setPartnerMsg({ ok: false, text: err?.message || 'Failed to delete partner.' });
    } finally {
      setPartnerBusy(null);
    }
  };

  const handleDeleteAssistant = async (uid: string, name: string) => {
    if (!window.confirm(`Permanently DELETE assistant "${name}"? They will lose access immediately. This cannot be undone.`)) return;
    setAdminMsg(null);
    setAssistantBusy(uid);
    try {
      await deleteUserCompletelyFn({ uid });
      setAdminMsg({ ok: true, text: `${name} permanently deleted.` });
    } catch (err: any) {
      setAdminMsg({ ok: false, text: err?.message || 'Failed to delete assistant.' });
    } finally {
      setAssistantBusy(null);
    }
  };

  const schoolName = (id?: string) => schools.find((s) => s.id === id)?.name || '—';

  const toggleDrill = async (schoolId: string) => {
    const current = drill[schoolId];
    if (current) {
      setDrill((d) => { const n = { ...d }; delete n[schoolId]; return n; });
      return;
    }
    setDrill((d) => ({ ...d, [schoolId]: { classes: [], students: [], loading: true } }));
    try {
      const [clsSnap, stdSnap] = await Promise.all([
        getDocs(query(collection(db, 'classes'), where('schoolId', '==', schoolId))),
        getDocs(query(collection(db, 'students'), where('schoolId', '==', schoolId))),
      ]);
      const classes = clsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }));
      const students = stdSnap.docs.map((d) => ({ id: d.id, ...(d.data() as object) }));
      setDrill((d) => ({ ...d, [schoolId]: { classes, students, loading: false } }));
    } catch {
      setDrill((d) => ({ ...d, [schoolId]: { classes: [], students: [], loading: false } }));
    }
  };

  const onAdminPic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setAdminPic(await fileToDataUrl(file));
  };

  const createAdmin = async () => {
    setAdminMsg(null);
    if (!adminForm.name || !adminForm.email || !adminForm.password) {
      setAdminMsg({ ok: false, text: 'Name, email and password are required.' });
      return;
    }
    if (adminForm.password.length < 6) {
      setAdminMsg({ ok: false, text: 'Password must be at least 6 characters.' });
      return;
    }
    if (adminForm.password !== adminForm.confirm) {
      setAdminMsg({ ok: false, text: 'Passwords do not match.' });
      return;
    }
    setAdminBusy(true);
    try {
      const res = await adminCreateUserFn({
        name: adminForm.name,
        email: adminForm.email.trim().toLowerCase(),
        password: adminForm.password,
        title: adminForm.title,
        courseOfStudy: adminForm.courseOfStudy,
        bio: adminForm.bio,
        profilePicture: adminPic,
        role: adminForm.role,
        commissionRate: adminForm.role === 'PARTNER' ? (Number(adminForm.reward) || 15) / 100 : undefined,
      });
      const r = res.data as any;
      const roleLabel = adminForm.role === 'PARTNER' ? 'Partner' : adminForm.role === 'ASSISTANT' ? 'Assistant' : 'Administrator';
      setAdminMsg({ ok: true, text: `${roleLabel} created successfully (${adminForm.email.trim().toLowerCase()}). They can sign in with the password you set — a secure reset link has also been emailed to them.` });
      setAdminForm({ name: '', email: '', password: '', confirm: '', title: '', courseOfStudy: '', bio: '', role: 'SUPER_ADMIN', reward: '15' });
      setAdminPic('');
    } catch (err: any) {
      setAdminMsg({ ok: false, text: err?.message || 'Failed to create administrator.' });
    } finally {
      setAdminBusy(false);
    }
  };

  const onProfPic = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setProfPic(await fileToDataUrl(file));
  };

  const saveProfile = async () => {
    if (!user) return;
    setProfMsg(null);
    setProfBusy(true);
    try {
      await setDoc(doc(db, 'users', user.uid), {
        name: prof.name || profile?.name || '',
        title: prof.title,
        courseOfStudy: prof.courseOfStudy,
        bio: prof.bio,
        profilePicture: profPic,
      }, { merge: true });
      setProfMsg({ ok: true, text: 'Profile updated.' });
    } catch {
      setProfMsg({ ok: false, text: 'Could not save profile.' });
    } finally {
      setProfBusy(false);
    }
  };

  const tabBtn = (t: Tab, label: string) => (
    <button key={t} onClick={() => setParams({ tab: t })}
      className={`px-3 py-2 rounded-xl text-sm font-bold whitespace-nowrap ${tab === t ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}>
      {label}
    </button>
  );

  const tabs: [Tab, string][] = [
    ['overview', 'Overview'],
    ['approvals', 'Approvals'],
    ['partners', 'Partners'],
    ['schools', 'Schools'],
    ['administrators', 'Administrators'],
    ['users', 'All Users'],
    ['profile', 'My Profile'],
    ['control', 'Control'],
  ];

  return (
    <Layout>
      <div className="flex items-center gap-3 mb-2">
        <h1 className="text-2xl font-extrabold">Super Admin Panel</h1>
        {profile?.profilePicture && (
          <img src={profile.profilePicture} alt="Admin" className="w-10 h-10 rounded-full border border-slate-200 object-cover" />
        )}
        <div className="ml-auto">
          <Link to="/admin/features" className="inline-flex items-center gap-2 px-4 py-2 btn-gold text-white rounded-xl text-sm font-bold shadow-md gold-glow">
            <span>🎬</span> Feature Showcase
          </Link>
        </div>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">{tabs.map(([t, l]) => tabBtn(t, l))}</div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {pendingUsers.length > 0 && (
            <button onClick={() => setParams({ tab: 'approvals' })}
              className="w-full flex items-center justify-between gap-4 bg-amber-50 border border-amber-300 text-amber-800 rounded-2xl px-5 py-4 hover:bg-amber-100 transition text-left">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center text-lg font-black shrink-0">{pendingUsers.length}</span>
                <div>
                  <p className="font-bold">New signups waiting for approval</p>
                  <p className="text-sm text-amber-700">Click to review & approve users</p>
                </div>
              </div>
              <span className="text-amber-700 font-bold text-lg">→</span>
            </button>
          )}
          <div>
            <h2 className="text-lg font-bold mb-3">Platform overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                schools.length,
                roleCounts['DIRECTOR'] || 0,
                roleCounts['TEACHER'] || 0,
                roleCounts['PARENT'] || 0,
                roleCounts['PARTNER'] || 0,
                totalStudents,
                pendingUsers.length,
                subs.length,
              ].map((val, i) => {
                const meta = OVERVIEW_META[i];
                const Icon = meta.icon;
                return (
                  <div key={meta.label} className="royal-card p-4 flex items-start gap-3 hover:-translate-y-0.5 transition-all duration-200">
                    <div className="w-11 h-11 rounded-xl gold-gradient-icon flex items-center justify-center shrink-0 shadow-md">
                      <Icon size={20} strokeWidth={2.3} />
                    </div>
                    <div>
                      <p className="text-3xl font-extrabold stat-value leading-none">{String(val)}</p>
                      <p className="text-xs text-slate-500 mt-1">{meta.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="text-lg font-bold mb-3">Registered schools</h2>
            {schools.length === 0 && <p className="text-slate-500 text-sm">No schools yet.</p>}
            <div className="grid md:grid-cols-2 gap-3">
              {schools.map((s) => (
                <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="font-bold">{s.name}</p>
                  <p className="text-sm text-slate-500">{s.code} • {s.directorName || '—'} • {s.status}</p>
                  <button onClick={() => toggleDrill(s.id)} className="mt-2 text-xs font-bold text-slate-600 underline">
                    {drill[s.id] ? 'Hide details' : 'View classes & students'}
                  </button>
                  {drill[s.id] && (
                    <div className="mt-3 text-sm">
                      {drill[s.id].loading ? <p className="text-slate-400">Loading…</p> : (
                        <>
                          <p className="font-semibold">Classes ({drill[s.id].classes.length})</p>
                          <p className="text-slate-500">
                            {drill[s.id].classes.map((c) => (c.name || c.className || 'Unnamed')).join(', ') || 'None'}
                          </p>
                          <p className="font-semibold mt-2">Students ({drill[s.id].students.length})</p>
                          <p className="text-slate-500">
                            {drill[s.id].students.map((st) => st.fullName).join(', ').slice(0, 200) || 'None'}
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Platform features overview */}
          <div>
            <h2 className="text-lg font-bold mb-3">Platform features</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                ['🏫', 'School management', 'Directors run classes, subjects, staff, students, fees, terms & reports.'],
                ['👩‍🏫', 'Staff & teachers', 'Teachers mark attendance, record CA/Exam scores and manage classrooms.'],
                ['👨‍👩‍👧', 'Parent portal', "Parents follow their child's results, fees, attendance & contact the school."],
                ['💼', 'Partner referrals', 'Refer schools and earn a guaranteed 15% commission on subscriptions.'],
                ['📋', 'Approvals', 'Approve new users, schools and admin accounts before they go live.'],
                ['📄', 'PDF report cards', 'Generate and download professional student report sheets.'],
                ['💰', 'Subscriptions & payments', 'Track paid student capacity, subscription amount and payment evidence.'],
                ['🛠️', 'Portal maintenance', 'Temporarily lock the whole portal during upgrades.'],
                ['👥', 'Administrators', 'Add full administrators or limited assistants to help manage the platform.'],
              ].map(([icon, title, desc]) => (
                <div key={title as string} className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <div className="text-2xl mb-1">{icon}</div>
                  <p className="font-bold text-sm">{title}</p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
          {partnerMsg && <p className={`text-sm ${partnerMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{partnerMsg.text}</p>}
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
                    <p className="text-xs text-slate-400 mt-1">
                      Reward: <strong>{Math.round((p.commissionRate || 0.15) * 100)}%</strong>
                      {' • Status: '}
                      <span className={p.status === 'TERMINATED' ? 'text-red-600 font-bold' : 'text-emerald-600 font-bold'}>{p.status}</span>
                    </p>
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

                <div className="flex flex-wrap items-center gap-2 mt-4 border-t border-slate-100 pt-4">
                  {p.status === 'TERMINATED' ? (
                    <button onClick={() => handleReactivatePartner(p.uid, p.name)} disabled={partnerBusy === p.uid}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 disabled:opacity-50">
                      {partnerBusy === p.uid ? '…' : 'Reactivate'}
                    </button>
                  ) : (
                    <button onClick={() => handleTerminatePartner(p.uid, p.name)} disabled={partnerBusy === p.uid}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-100 text-amber-700 border border-amber-200 disabled:opacity-50">
                      {partnerBusy === p.uid ? '…' : 'Terminate'}
                    </button>
                  )}
                  <button onClick={() => handleRemovePartner(p.uid, p.name)} disabled={partnerBusy === p.uid}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 text-white border border-red-700 disabled:opacity-50">
                    {partnerBusy === p.uid ? '…' : '🗑 Delete permanently'}
                  </button>
                </div>
              </div>
            );
          })}
          {partners.length === 0 && <p className="text-slate-500 text-sm">No partners registered yet.</p>}
        </div>
      )}


      {tab === 'schools' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold">All schools (structure view)</h2>
          <p className="text-sm text-slate-500">Expand any school to see its classes and students — read-only, for overview & teaching purposes.</p>
          {schools.length === 0 && <p className="text-slate-500 text-sm">No schools yet.</p>}
          {schools.map((s) => (
            <div key={s.id} className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-lg">{s.name}</p>
                  <p className="text-sm text-slate-500">Code: {s.code} • Director: {s.directorName || '—'} ({s.directorEmail || '—'})</p>
                  <p className="text-sm text-slate-500">Status: {s.status} • Motto: {s.motto || '—'} • {s.state || ''} {s.lga || ''}</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={() => toggleDrill(s.id)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">
                    {drill[s.id] ? 'Collapse' : 'View classes & students'}
                  </button>
                  {s.status === 'APPROVED' && (
                    <button onClick={() => setSchoolStatus(s.id, 'SUSPENDED')} className="px-3 py-2 bg-amber-100 text-amber-700 border border-amber-200 rounded-xl text-sm font-bold">
                      Suspend
                    </button>
                  )}
                  {s.status === 'SUSPENDED' && (
                    <button onClick={() => setSchoolStatus(s.id, 'APPROVED')} className="px-3 py-2 bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-sm font-bold">
                      Reinstate
                    </button>
                  )}
                  {s.status !== 'TERMINATED' && (
                    <button onClick={() => setSchoolStatus(s.id, 'TERMINATED')} className="px-3 py-2 bg-red-100 text-red-700 border border-red-200 rounded-xl text-sm font-bold">
                      Terminate
                    </button>
                  )}
                  {s.status === 'TERMINATED' && (
                    <button onClick={() => setSchoolStatus(s.id, 'APPROVED')} className="px-3 py-2 bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-sm font-bold">
                      Reopen
                    </button>
                  )}
                  <button
                    onClick={() => removeSchool(s.id, s.name)}
                    disabled={deleteBusy === s.id}
                    className="px-3 py-2 bg-red-600 text-white border border-red-700 rounded-xl text-sm font-bold disabled:opacity-50"
                  >
                    {deleteBusy === s.id ? 'Deleting…' : '🗑 Delete permanently'}
                  </button>
                </div>
              </div>
              {drill[s.id] && (
                <div className="mt-4 grid md:grid-cols-2 gap-4">
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="font-bold mb-2">Classes ({drill[s.id].classes.length})</p>
                    {drill[s.id].loading ? <p className="text-slate-400 text-sm">Loading…</p> : (
                      <ul className="space-y-1 text-sm text-slate-600">
                        {drill[s.id].classes.map((c) => (
                          <li key={c.id}>• {c.name || c.className || 'Unnamed'}</li>
                        ))}
                        {drill[s.id].classes.length === 0 && <li className="text-slate-400">No classes.</li>}
                      </ul>
                    )}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-4">
                    <p className="font-bold mb-2">Students ({drill[s.id].students.length})</p>
                    {drill[s.id].loading ? <p className="text-slate-400 text-sm">Loading…</p> : (
                      <ul className="space-y-1 text-sm text-slate-600 max-h-60 overflow-auto">
                        {drill[s.id].students.map((st) => (
                          <li key={st.id}>• {st.fullName} — {st.admissionNumber || 'no adm no'}</li>
                        ))}
                        {drill[s.id].students.length === 0 && <li className="text-slate-400">No students.</li>}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'administrators' && (
        <div className="space-y-6 max-w-xl">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold">Create an account</h2>
            <p className="text-sm text-slate-500">Create a login account for an administrator, assistant, or partner. Set a temporary password below (use the eye icon to show/hide it) — the new account will also receive an email with a secure link so they can choose their own password.</p>
            <div className="flex items-center gap-4">
              {adminPic
                ? <img src={adminPic} alt="Admin" className="w-16 h-16 rounded-full object-cover border border-slate-200" />
                : <div className="w-16 h-16 rounded-full bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs text-center px-1">No photo</div>}
              <label className="inline-block px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold cursor-pointer">
                Upload photo
                <input type="file" accept="image/*" className="hidden" onChange={onAdminPic} />
              </label>
            </div>
            <input value={adminForm.name} onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })} placeholder="Full name" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <input value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} placeholder="Email (login)" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <PasswordInput
              value={adminForm.password}
              onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
              placeholder="Temporary password (min 6 chars)"
              required
              minLength={6}
            />
            <PasswordInput
              value={adminForm.confirm}
              onChange={(e) => setAdminForm({ ...adminForm, confirm: e.target.value })}
              placeholder="Confirm temporary password"
              required
              minLength={6}
            />
            <input value={adminForm.title} onChange={(e) => setAdminForm({ ...adminForm, title: e.target.value })} placeholder="Title (e.g. Admin, Director of Studies)" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <input value={adminForm.courseOfStudy} onChange={(e) => setAdminForm({ ...adminForm, courseOfStudy: e.target.value })} placeholder="Course of study / discipline" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <select value={adminForm.role} onChange={(e) => setAdminForm({ ...adminForm, role: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white">
              <option value="SUPER_ADMIN">Administrator (full access)</option>
              <option value="ASSISTANT">Assistant (limited — approve users &amp; schools)</option>
              <option value="PARTNER">Partner (refer schools)</option>
            </select>
            {adminForm.role === 'PARTNER' && (
              <div className="flex items-center gap-3">
                <label className="text-sm font-semibold text-slate-600 whitespace-nowrap">Partner reward (%)</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={adminForm.reward}
                  onChange={(e) => setAdminForm({ ...adminForm, reward: e.target.value })}
                  placeholder="15"
                  className="w-28 border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
                <p className="text-xs text-slate-400">Commission % of each referred school's payment. Leave at 15 for default.</p>
              </div>
            )}
            <textarea value={adminForm.bio} onChange={(e) => setAdminForm({ ...adminForm, bio: e.target.value })} placeholder="Short bio (optional)" rows={3} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <button onClick={createAdmin} disabled={adminBusy} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
              {adminBusy ? 'Creating…' : adminForm.role === 'PARTNER' ? 'Create partner' : 'Create administrator'}
            </button>
            {adminMsg && <p className={`text-sm ${adminMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{adminMsg.text}</p>}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold mb-3">Current administrators</h2>
            <div className="space-y-3">
              {admins.map((a) => (
                <div key={a.uid} className="flex items-center gap-3">
                  {a.profilePicture
                    ? <img src={a.profilePicture} alt="" className="w-10 h-10 rounded-full object-cover" />
                    : <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">•</div>}
                  <div>
                    <p className="font-semibold text-sm">{a.name} {a.uid === user?.uid ? '(you)' : ''}</p>
                    <p className="text-xs text-slate-500">{a.email} • {a.role === 'ASSISTANT' ? 'Assistant' : 'Administrator'} {a.courseOfStudy ? '• ' + a.courseOfStudy : ''}</p>
                  </div>
                  {a.role === 'ASSISTANT' && a.uid !== user?.uid && (
                    <button onClick={() => handleDeleteAssistant(a.uid, a.name)} disabled={assistantBusy === a.uid}
                      className="ml-auto text-xs px-3 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 font-semibold disabled:opacity-50">
                      {assistantBusy === a.uid ? 'Deleting…' : '🗑 Delete'}
                    </button>
                  )}
                </div>
              ))}
              {admins.length === 0 && <p className="text-sm text-slate-500">No administrators found.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-bold">All users</h2>
            <p className="text-sm text-slate-500">{allUsers.length} registered account(s) — full monitoring view.</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-sm min-w-[900px]">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[11px] tracking-wide">
                <tr>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">School</th>
                  <th className="px-3 py-2">Referral</th>
                  <th className="px-3 py-2">Commission</th>
                  <th className="px-3 py-2">Earnings</th>
                  <th className="px-3 py-2">Title / Course</th>
                  <th className="px-3 py-2">Joined</th>
                </tr>
              </thead>
              <tbody>
                {allUsers.map((u) => {
                  const earnings = u.earnings || {};
                  const ts: any = u.createdAt;
                  const joined = ts && ts.seconds ? new Date(ts.seconds * 1000).toLocaleDateString() : (ts && typeof ts === 'string' ? new Date(ts).toLocaleDateString() : '—');
                  return (
                    <tr key={u.uid} className="border-t border-slate-100 align-top hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          {u.profilePicture
                            ? <img src={u.profilePicture} alt="" className="w-8 h-8 rounded-full object-cover border border-slate-200" />
                            : <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs text-slate-500">{u.name?.charAt(0) || '?'}</div>}
                          <span className="font-semibold whitespace-nowrap">{u.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{u.email}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{u.phone || '—'}</td>
                      <td className="px-3 py-2"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">{u.role}</span></td>
                      <td className="px-3 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{u.status}</span>
                      </td>
                      <td className="px-3 py-2">
                        {u.schoolName || '—'}
                        {u.schoolCode ? <div className="text-[11px] text-slate-400">code: {u.schoolCode}</div> : null}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {u.referralCode ? <div>code: {u.referralCode}</div> : null}
                        {u.referredBy ? <div className="text-slate-400">referred by {u.referredBy}</div> : null}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">{u.role === 'ASSISTANT' ? 'Salaried' : u.commissionRate != null ? Math.round(u.commissionRate * 100) + '%' : '—'}</td>
                      <td className="px-3 py-2 whitespace-nowrap text-xs">
                        <div>Pending: {formatNaira(earnings.pending || 0)}</div>
                        <div>Earned: {formatNaira(earnings.totalEarned || 0)}</div>
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {u.title || '—'}
                        {u.courseOfStudy ? <div className="text-slate-400">{u.courseOfStudy}</div> : null}
                      </td>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">{joined}</td>
                    </tr>
                  );
                })}
                {allUsers.length === 0 && (
                  <tr><td colSpan={11} className="px-3 py-6 text-center text-slate-400">Loading users…</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {tab === 'control' && (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold flex items-center gap-2"><ImageIcon size={18} /> Website logo upload</h2>
            <p className="text-sm text-slate-500 mt-1">
              Upload the website logo. It appears on the landing page, login/signup, the sidebar, and PDF report sheets.
            </p>
            <div className="flex items-center gap-5 mt-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-white border border-slate-200 p-1.5 shadow-sm">
                <img src={siteLogoUrl} alt="Current site logo" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-2">
                <label className="inline-block px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold cursor-pointer hover:bg-slate-800 transition">
                  {logoUploading ? 'Uploading…' : 'Upload website logo'}
                  <input type="file" accept="image/*" className="hidden" onChange={onSiteLogo} disabled={logoUploading} />
                </label>
                <p className="text-xs text-slate-400">PNG/JPG, square works best. Shown at up to 512px.</p>
              </div>
            </div>
            {logoMsg && <p className={`text-sm mt-3 ${logoMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{logoMsg.text}</p>}
          </div>

          <div className="bg-white border border-red-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold text-red-700 flex items-center gap-2">⚠️ Danger zone</h2>
            <p className="text-sm text-slate-500 mt-1">
              Permanently wipe every school and non-admin account from the platform. This removes all students,
              classes, reports, fees and accounts. There is no undo.
            </p>
            <div className="flex items-center gap-4 mt-4">
              <button onClick={purgeAll} disabled={purgeBusy}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 disabled:opacity-50">
                {purgeBusy ? 'Purging…' : 'Wipe all schools & test accounts'}
              </button>
            </div>
            {purgeMsg && <p className={`text-sm mt-3 ${purgeMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{purgeMsg.text}</p>}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">Portal maintenance lock</h2>
                <p className="text-sm text-slate-500 mt-1">
                  When locked, all non-admin users see a maintenance screen instead of the app. Useful during updates.
                </p>
              </div>
              <button onClick={togglePortalLock} disabled={lockBusy}
                className={`px-5 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 ${portalLocked ? 'bg-red-600' : 'bg-emerald-600'}`}>
                {lockBusy ? '…' : portalLocked ? 'Unlock portal' : 'Lock portal'}
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-3">Current state: <strong>{portalLocked ? 'LOCKED (maintenance)' : 'Open'}</strong></p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <h2 className="text-lg font-bold">Database backup</h2>
            <p className="text-sm text-slate-500 mt-1">
              For a full Firestore backup (schools, users, students, classes, subjects, fees, attendance, reports), use the
              {' '}<strong>Firebase console → Firestore Database → Export</strong> (GCS bucket).
              Streaming export is available on the Blaze plan.
            </p>
            <p className="text-xs text-slate-400 mt-3">
              Collections: schools · users · students · classes · subjects · feeRecords · paymentEvidences · attendance · scores · reports · commissions · settings
            </p>
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl space-y-4">
          <h2 className="text-lg font-bold">My profile</h2>
          <div className="flex items-center gap-4">
            {profPic
              ? <img src={profPic} alt="Me" className="w-20 h-20 rounded-full object-cover border border-slate-200" />
              : <div className="w-20 h-20 rounded-full bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs text-center px-1">No photo</div>}
            <label className="inline-block px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold cursor-pointer">
              Upload profile picture
              <input type="file" accept="image/*" className="hidden" onChange={onProfPic} />
            </label>
          </div>
          <input value={prof.name} onChange={(e) => setProf({ ...prof, name: e.target.value })} placeholder="Full name" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <input value={prof.title} onChange={(e) => setProf({ ...prof, title: e.target.value })} placeholder="Title (e.g. Website Admin)" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <input value={prof.courseOfStudy} onChange={(e) => setProf({ ...prof, courseOfStudy: e.target.value })} placeholder="Course of study" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <textarea value={prof.bio} onChange={(e) => setProf({ ...prof, bio: e.target.value })} placeholder="Short bio" rows={3} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
          <button onClick={saveProfile} disabled={profBusy} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
            {profBusy ? 'Saving…' : 'Save profile'}
          </button>
          {profMsg && <p className={`text-sm ${profMsg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{profMsg.text}</p>}
        </div>
      )}
    </Layout>
  );
}
