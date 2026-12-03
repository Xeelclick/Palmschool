import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, doc, getDoc, addDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { School } from '../../types';
import { psychomotorTraits } from '../../lib/nigeria';

interface StudentRow { id: string; fullName: string; className: string; admissionNumber?: string; }

export default function FormMasterDashboard() {
  const { profile } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [today, setToday] = useState(new Date().toISOString().slice(0, 10));
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [finalized, setFinalized] = useState(false);
  const [psycho, setPsycho] = useState<Record<string, Record<string, number>>>({});
  const [savedPsycho, setSavedPsycho] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState('');
  const [schoolName, setSchoolName] = useState('');

  const schoolId = profile?.schoolId || '';
  const classId = profile?.assignedFormClassId || '';
  const className = profile?.assignedClassName || '';

  useEffect(() => {
    if (!schoolId) return;
    getDoc(doc(db, 'schools', schoolId)).then((snap) => {
      if (snap.exists()) {
        const s = { id: snap.id, ...snap.data() } as School;
        setSchool(s); setSchoolName(s.name);
      }
    });
  }, [schoolId]);

  useEffect(() => {
    if (!classId) return;
    const q = query(collection(db, 'students'), where('className', '==', classId));
    return onSnapshot(q, (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentRow))));
  }, [classId]);

  const markAll = (status: string) => {
    const next: Record<string, string> = {};
    students.forEach((s) => (next[s.id] = status));
    setAttendance(next);
  };

  const finalizeRollCall = async () => {
    if (!classId || !Object.keys(attendance).length) { setMsg('Mark attendance for at least one student first.'); return; }
    for (const [studentId, status] of Object.entries(attendance)) {
      if (!status) continue;
      await addDoc(collection(db, 'attendance'), {
        schoolId, classId, date: today, studentId, status, markedBy: profile?.uid,
        finalized: true, createdAt: serverTimestamp(),
      });
    }
    setFinalized(true);
    setAttendance({});
    setMsg('Roll call finalized for ' + today + '. (Attendance recorded.)');
  };

  const setTrait = (studentId: string, trait: string, val: number) =>
    setPsycho((p) => ({ ...p, [studentId]: { ...(p[studentId] || {}), [trait]: val } }));

  const savePsycho = async (studentId: string) => {
    const ratings = psycho[studentId] || {};
    if (!Object.keys(ratings).length) { setMsg('Set at least one rating.'); return; }
    await updateDoc(doc(db, 'students', studentId), { psychomotor: ratings });
    setSavedPsycho((p) => ({ ...p, [studentId]: true }));
    setMsg('Psychomotor rating saved for student.');
    setTimeout(() => setSavedPsycho((p) => ({ ...p, [studentId]: false })), 2000);
  };

  const input = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white';
  const traitLabels: Record<string, string> = {};
  psychomotorTraits.forEach((t) => (traitLabels[t.key] = t.label));

  if (!classId) {
    return (
      <Layout>
        <div className="palm-card p-8 max-w-lg">
          <h1 className="text-2xl font-extrabold mb-2">Form Master</h1>
          <p className="text-slate-500 text-sm">You have no class assigned yet. The Director assigns the form class in the Staff tab.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-1">Form Master Dashboard</h1>
      <p className="text-slate-500 text-sm mb-6">{schoolName} • Form class: <strong>{className || '—'}</strong> • {students.length} student(s)</p>
      {msg && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2 mb-4">{msg}</p>}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Roll call */}
        <div className="palm-card p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold">Daily roll call</h2>
            <input type="date" value={today} onChange={(e) => setToday(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm" />
          </div>
          <div className="flex gap-2 mb-3">
            <button onClick={() => markAll('PRESENT')} className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded-lg text-sm font-bold">All present</button>
            <button onClick={() => markAll('ABSENT')} className="px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-sm font-bold">All absent</button>
            <button onClick={() => markAll('')} className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm">Clear</button>
          </div>
          <div className="space-y-2 max-h-96 overflow-auto">
            {students.map((s) => (
              <div key={s.id} className="flex items-center justify-between border border-slate-200 rounded-xl px-3 py-2 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">{s.fullName}</span>
                  <span className="text-xs text-slate-400">{s.admissionNumber || ''}</span>
                </span>
                <div className="flex gap-1.5">
                  {['PRESENT', 'ABSENT', 'LATE', 'LEFT_EARLY'].map((st) => (
                    <button key={st} onClick={() => setAttendance((a) => ({ ...a, [s.id]: st }))}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        attendance[s.id] === st ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-slate-300 text-slate-500'
                      }`}>
                      {st.replace('_', ' ').toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {students.length === 0 && <p className="text-sm text-slate-400">No students in your class yet.</p>}
          </div>
          <button onClick={finalizeRollCall} disabled={finalized}
            className="mt-4 w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold disabled:opacity-50">
            {finalized ? 'Roll call finalized ✓' : 'Finalize roll call'}
          </button>
        </div>

        {/* Psychomotor */}
        <div className="palm-card p-6">
          <h2 className="text-lg font-bold mb-1">Psychomotor ratings (1–5)</h2>
          <p className="text-sm text-slate-500 mb-4">Rate each student's affective/behavioural traits. These appear on their report card.</p>
          <div className="space-y-4 max-h-96 overflow-auto">
            {students.map((s) => (
              <div key={s.id} className="border border-slate-200 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-semibold text-sm">{s.fullName}</p>
                  <button onClick={() => savePsycho(s.id)}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">
                    {savedPsycho[s.id] ? 'Saved ✓' : 'Save'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {psychomotorTraits.map((t) => (
                    <label key={t.key} className="text-xs text-slate-600 flex items-center justify-between gap-2">
                      <span className="truncate">{t.label}</span>
                      <select className="border border-slate-300 rounded-lg px-1.5 py-1 text-xs w-14" value={psycho[s.id]?.[t.key] || 5}
                        onChange={(e) => setTrait(s.id, t.key, Number(e.target.value))}>
                        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            {students.length === 0 && <p className="text-sm text-slate-400">No students in your class yet.</p>}
          </div>
        </div>
      </div>
    </Layout>
  );
}
