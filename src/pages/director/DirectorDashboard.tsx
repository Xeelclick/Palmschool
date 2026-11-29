import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where, doc, getDoc, updateDoc, addDoc, serverTimestamp, FieldValue } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import FeeCalculator from '../../components/FeeCalculator';
import { useAuth } from '../../context/AuthContext';
import { School, UserProfile } from '../../types';

export default function DirectorDashboard() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'dashboard';

  const [school, setSchool] = useState<School | null>(null);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [studentError, setStudentError] = useState('');
  const [copied, setCopied] = useState('');

  const schoolId = profile?.schoolId || '';

  useEffect(() => {
    if (!schoolId) return;
    (async () => {
      const snap = await getDoc(doc(db, 'schools', schoolId));
      if (snap.exists()) setSchool({ id: snap.id, ...snap.data() } as School);
    })();
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'users'), where('schoolId', '==', schoolId), where('role', '==', 'TEACHER'));
    return onSnapshot(q, (snap) => setStaff(snap.docs.map((d) => ({ uid: d.id, ...d.data() } as UserProfile))));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'classes'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'students'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [schoolId]);

  const inviteLink = school ? `${window.location.origin}/join?school=${school.inviteToken}` : '';

  const approveStaff = (uid: string) => updateDoc(doc(db, 'users', uid), { status: 'APPROVED' });

  const assignDuty = (uid: string, position: string) => {
    const docRef = doc(db, 'users', uid);
    const current = staff.find((s) => s.uid === uid)?.allocatedPositions || [];
    updateDoc(docRef, { allocatedPositions: [...new Set([...current, position])] });
  };

  const addClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(fd.get('name') || '').trim();
    if (!name) return;
    await addDoc(collection(db, 'classes'), {
      schoolId, name, formTeacherId: '', subjects: ['Mathematics', 'English', 'Basic Science'],
      createdAt: serverTimestamp(),
    });
    (e.currentTarget as HTMLFormElement).reset();
  };

  const assignTeacherToClass = async (classId: string, teacherUid: string) => {
    if (!teacherUid) return;
    await updateDoc(doc(db, 'classes', classId), { formTeacherId: teacherUid });
    // also update teacher's assignedFormClassId
    await updateDoc(doc(db, 'users', teacherUid), { assignedFormClassId: classId });
  };

  // Strict rule: can only enroll up to the paid capacity.
  const addStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(fd.get('name') || '').trim();
    const className = String(fd.get('className') || '');
    if (!name || !className) return;

    const enrolled = school.studentCount || 0;
    const capacity = school.paidCapacity || 0;
    if (enrolled >= capacity) {
      setStudentError(`Capacity reached (${enrolled}/${capacity}). Please pay for more students from the Subscription tab.`);
      return;
    }

    await addDoc(collection(db, 'students'), {
      schoolId,
      fullName: name,
      className,
      gender: String(fd.get('gender') || 'Female'),
      parentName: String(fd.get('parentName') || ''),
      parentEmail: String(fd.get('parentEmail') || '').trim().toLowerCase(),
      parentPhone: String(fd.get('parentPhone') || ''),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'schools', schoolId), { studentCount: FieldValue.increment(1) });
    setStudentError('');
    (e.currentTarget as HTMLFormElement).reset();
  };

  // Create a unique invite link for a parent.
  const parentLink = async (s: any) => {
    if (!s.parentEmail) return;
    const token = Math.random().toString(36).slice(2, 10);
    await addDoc(collection(db, 'parentInvites'), {
      token,
      schoolId,
      parentEmail: s.parentEmail,
      studentName: s.fullName,
      createdAt: serverTimestamp(),
    });
    const link = `${window.location.origin}/parent/join?token=${token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(s.id);
      setTimeout(() => setCopied(''), 2000);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-1">Director Dashboard</h1>
      <p className="text-slate-500 text-sm mb-6">{school?.name || 'Loading school…'} • code {school?.code || '—'}</p>

      <div className="flex gap-2 mb-6 flex-wrap">
        {['dashboard', 'staff', 'classes', 'students', 'parents', 'subscription'].map((t) => (
          <button key={t} onClick={() => setParams({ tab: t })}
            className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === t ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'dashboard' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl">
          <h2 className="text-lg font-bold mb-1">Staff invitation link</h2>
          <p className="text-sm text-slate-500 mb-3">Share this link with your staff & teachers so they register under your school automatically.</p>
          <div className="flex gap-2">
            <input readOnly value={inviteLink} className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <button onClick={() => navigator.clipboard.writeText(inviteLink)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">
              Copy
            </button>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div className="bg-slate-50 rounded-xl p-4"><p className="text-slate-500">Staff registered</p><p className="text-2xl font-extrabold">{staff.length}</p></div>
            <div className="bg-slate-50 rounded-xl p-4"><p className="text-slate-500">Classes</p><p className="text-2xl font-extrabold">{classes.length}</p></div>
          </div>
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold">Staff & teachers</h2>
          {staff.map((s) => (
            <div key={s.uid} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{s.name}</p>
                <p className="text-sm text-slate-500">{s.email} • status {s.status}</p>
                <p className="text-xs text-slate-400">Posts: {(s.allocatedPositions || []).join(', ') || 'none'}</p>
              </div>
              <div className="flex gap-2">
                {s.status !== 'APPROVED' && (
                  <button onClick={() => approveStaff(s.uid)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-sm font-bold">Approve</button>
                )}
                <button onClick={() => assignDuty(s.uid, 'SUBJECT_TEACHER')} className="px-3 py-1.5 bg-slate-100 border border-slate-300 rounded-lg text-sm">Add Subject Teacher</button>
              </div>
            </div>
          ))}
          {staff.length === 0 && <p className="text-slate-500 text-sm">No staff yet — share your invitation link.</p>}
        </div>
      )}

      {tab === 'classes' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-lg font-bold mb-3">Create a class</h2>
            <form onSubmit={addClass} className="space-y-3">
              <input name="name" required placeholder="Class name (e.g. JSS 1A)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <button className="w-full bg-emerald-600 text-white rounded-xl py-2 text-sm font-bold">Add class</button>
            </form>
          </div>
          <div className="space-y-3">
            <h2 className="text-lg font-bold">Classes & assigned teachers</h2>
            {classes.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="font-semibold">{c.name}</p>
                <select
                  value={c.formTeacherId}
                  onChange={(e) => assignTeacherToClass(c.id, e.target.value)}
                  className="mt-2 w-full border border-slate-300 rounded-lg px-2 py-1.5 text-sm"
                >
                  <option value="">— assign form teacher —</option>
                  {staff.filter((s) => s.status === 'APPROVED').map((s) => (
                    <option key={s.uid} value={s.uid}>{s.name}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'students' && school && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Add student</h2>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${(school.studentCount || 0) >= (school.paidCapacity || 0) ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                {(school.studentCount || 0)} / {(school.paidCapacity || 0)} paid
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-3">You can only enroll up to your paid capacity ({school.paidCapacity || 0} students).</p>

            {studentError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2 mb-3">{studentError}</p>}

            <form onSubmit={addStudent} className="space-y-3">
              <input name="name" required placeholder="Full name"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <select name="className" required defaultValue="" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                <option value="" disabled>Select class</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select name="gender" defaultValue="Female" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              <input name="parentName" placeholder="Parent name (optional)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input name="parentEmail" type="email" placeholder="Parent email (for portal access)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input name="parentPhone" placeholder="Parent phone (optional)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <button className="w-full bg-slate-900 text-white rounded-xl py-2 text-sm font-bold">Add student</button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-lg font-bold mb-3">Enrolled students ({students.length})</h2>
            <div className="space-y-2 max-h-96 overflow-auto">
              {students.map((s) => (
                <div key={s.id} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                  <span>{s.fullName}</span>
                  <span className="text-xs text-slate-400">{classes.find((c) => c.id === s.className)?.name || s.className}</span>
                </div>
              ))}
              {students.length === 0 && <p className="text-slate-500 text-sm">No students yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'parents' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-lg font-bold mb-2">Parent invite links</h2>
          <p className="text-sm text-slate-500 mb-4">
            Generate a unique link for each parent. When they register with the email you saved, they'll automatically see their child(ren) in one portal.
          </p>
          <div className="space-y-3">
            {students.filter((s) => s.parentEmail).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 rounded-xl p-3">
                <div>
                  <p className="font-semibold">{s.fullName}</p>
                  <p className="text-xs text-slate-500">{s.parentName || 'Parent'} · {s.parentEmail}</p>
                </div>
                <button onClick={() => parentLink(s)} className="text-sm px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold">
                  {copied === s.id ? 'Copied ✅' : 'Copy parent link'}
                </button>
              </div>
            ))}
            {students.filter((s) => s.parentEmail).length === 0 && (
              <p className="text-sm text-slate-500">Add students with a parent email first (use the Students tab).</p>
            )}
          </div>
        </div>
      )}

      {tab === 'subscription' && school && <FeeCalculator school={school} />}
    </Layout>
  );
}
