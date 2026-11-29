import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, doc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

interface ClassRow { id: string; name: string; schoolId: string; subjects: string[]; }
interface StudentRow { id: string; fullName: string; className: string; }

export default function TeacherDashboard() {
  const { profile } = useAuth();
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [today, setToday] = useState(new Date().toISOString().slice(0, 10));
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [existingReports, setExistingReports] = useState<any[]>([]);

  const schoolId = profile?.schoolId || '';
  const assignedClassId = profile?.assignedFormClassId || '';

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'classes'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassRow))));
  }, [schoolId]);

  // A teacher sees classes they are assigned to (form class or subject assignments).
  const myClasses = classes.filter((c) => c.id === assignedClassId || (profile?.assignedSubjects || []).some((a) => a.classId === c.id));

  useEffect(() => {
    if (!selectedClass) return;
    const q = query(collection(db, 'students'), where('className', '==', selectedClass));
    return onSnapshot(q, (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentRow))));
  }, [selectedClass]);

  const markAll = (status: string) => {
    const next: Record<string, string> = {};
    students.forEach((s) => (next[s.id] = status));
    setAttendance(next);
  };

  const saveAttendance = async () => {
    if (!selectedClass) return;
    for (const [studentId, status] of Object.entries(attendance)) {
      if (!status) continue;
      await addDoc(collection(db, 'attendance'), {
        schoolId, classId: selectedClass, date: today, studentId, status, markedBy: profile?.uid,
        createdAt: serverTimestamp(),
      });
    }
    setAttendance({});
  };

  useEffect(() => {
    if (!selectedClass) return;
    const q = query(collection(db, 'reports'), where('classId', '==', selectedClass));
    return onSnapshot(q, (snap) => setExistingReports(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [selectedClass]);

  const saveScore = async (studentId: string, form: HTMLFormElement) => {
    const fd = new FormData(form);
    await addDoc(collection(db, 'scores'), {
      schoolId, studentId, subject,
      ca1: Number(fd.get('ca1')) || 0,
      ca2: Number(fd.get('ca2')) || 0,
      exam: Number(fd.get('exam')) || 0,
      term: 'First Term', session: '2025/2026',
      createdAt: serverTimestamp(),
    });
    form.reset();
  };

  const saveReport = async (studentId: string) => {
    const remark = (remarks[studentId] || '').trim();
    if (!remark) return;
    await addDoc(collection(db, 'reports'), {
      schoolId, studentId, classId: selectedClass,
      term: 'First Term', session: '2025/2026',
      remark, by: profile?.name || 'Teacher',
      createdAt: serverTimestamp(),
    });
    setRemarks((p) => ({ ...p, [studentId]: '' }));
  };

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-6">Teacher Dashboard</h1>

      <div className="mb-4">
        <label className="text-sm font-medium text-slate-600">My classes</label>
        <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}
          className="ml-3 border border-slate-300 rounded-lg px-3 py-2 text-sm">
          <option value="">Select a class…</option>
          {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {selectedClass && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Roll call / attendance */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Daily roll call</h2>
              <input type="date" value={today} onChange={(e) => setToday(e.target.value)} className="border border-slate-300 rounded-lg px-2 py-1 text-sm" />
            </div>
            <div className="flex gap-2 mb-3">
              <button onClick={() => markAll('PRESENT')} className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-sm">All present</button>
              <button onClick={() => markAll('ABSENT')} className="px-3 py-1 bg-red-100 text-red-700 rounded-lg text-sm">All absent</button>
            </div>
            <div className="space-y-2 max-h-80 overflow-auto">
              {students.map((s) => (
                <div key={s.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm">{s.fullName}</span>
                  <select value={attendance[s.id] || ''} onChange={(e) => setAttendance((p) => ({ ...p, [s.id]: e.target.value }))}
                    className="border border-slate-300 rounded-lg px-2 py-1 text-sm">
                    <option value="">—</option>
                    <option value="PRESENT">Present</option>
                    <option value="ABSENT">Absent</option>
                    <option value="LATE">Late</option>
                  </select>
                </div>
              ))}
            </div>
            <button onClick={saveAttendance} className="mt-4 w-full bg-slate-900 text-white rounded-xl py-2 text-sm font-bold">
              Save attendance
            </button>
          </div>

          {/* Scores: CA + Exam */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-lg font-bold mb-3">Enter scores (CA + Exam)</h2>
            <div className="mb-3">
              <label className="text-sm text-slate-600">Subject</label>
              <select value={subject} onChange={(e) => setSubject(e.target.value)} className="ml-2 border border-slate-300 rounded-lg px-3 py-1.5 text-sm">
                {(classes.find((c) => c.id === selectedClass)?.subjects || ['Mathematics', 'English', 'Basic Science']).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-3 max-h-80 overflow-auto">
              {students.map((s) => (
                <form key={s.id} onSubmit={(e) => { e.preventDefault(); saveScore(s.id, e.currentTarget); }}
                  className="border border-slate-200 rounded-xl p-3 grid grid-cols-[1fr_72px_72px_72px_auto] gap-2 items-center">
                  <span className="text-sm">{s.fullName}</span>
                  <input name="ca1" type="number" placeholder="CA1" className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" />
                  <input name="ca2" type="number" placeholder="CA2" className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" />
                  <input name="exam" type="number" placeholder="Exam" className="border border-slate-300 rounded-lg px-2 py-1 text-sm w-full" />
                  <button className="bg-emerald-600 text-white rounded-lg px-3 py-1 text-sm">Save</button>
                </form>
              ))}
            </div>
          </div>

          {/* Teacher reports / remarks (visible to parents) */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-lg font-bold mb-3">Teacher reports</h2>
            <p className="text-sm text-slate-500 mb-3">Post a short progress note for each child — parents see this on their portal.</p>
            <div className="space-y-4">
              {students.map((s) => (
                <div key={s.id} className="border border-slate-200 rounded-xl p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm w-40 font-semibold shrink-0">{s.fullName}</span>
                    <input
                      value={remarks[s.id] || ''}
                      onChange={(e) => setRemarks((p) => ({ ...p, [s.id]: e.target.value }))}
                      placeholder="Write a report / remark…"
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
                    />
                    <button onClick={() => saveReport(s.id)} className="bg-emerald-600 text-white rounded-lg px-3 py-2 text-sm shrink-0">Post</button>
                  </div>
                  {existingReports.filter((r) => r.studentId === s.id).map((r) => (
                    <p key={r.id} className="text-sm text-slate-600 mt-2 bg-slate-50 border-l-4 border-emerald-300 rounded p-2">
                      “{r.remark}” — <span className="text-slate-400">{r.by}</span>
                    </p>
                  ))}
                </div>
              ))}
              {students.length === 0 && <p className="text-sm text-slate-500">Select a class with students.</p>}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
