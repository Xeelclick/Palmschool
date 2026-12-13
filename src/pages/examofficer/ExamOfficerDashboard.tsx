import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, doc, getDoc, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { School } from '../../types';
import { buildBulkReportPdf } from '../../lib/reportPdf';

interface StudentRow { id: string; fullName: string; className: string; admissionNumber?: string; }
interface ScoreRow { id: string; subject: string; ca1?: number; ca2?: number; exam?: number; }
interface ClassRow { id: string; name: string; subjects: string[]; }

export default function ExamOfficerDashboard() {
  const { profile } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const schoolId = profile?.schoolId || '';

  useEffect(() => {
    if (!schoolId) return;
    getDoc(doc(db, 'schools', schoolId)).then((snap) => {
      if (snap.exists()) setSchool({ id: snap.id, ...snap.data() } as School);
    });
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'classes'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClassRow))));
  }, [schoolId]);

  useEffect(() => {
    if (!selectedClass) return;
    const q = query(collection(db, 'students'), where('className', '==', selectedClass));
    return onSnapshot(q, (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentRow))));
  }, [selectedClass]);

  useEffect(() => {
    if (!schoolId) return;
    const q = query(collection(db, 'scores'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setScores(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ScoreRow))));
  }, [schoolId]);

  const scoreMap = new Map<string, ScoreRow[]>();
  scores.forEach((s) => {
    const list = scoreMap.get(s.studentId as string) || [];
    list.push(s); scoreMap.set(s.studentId as string, list);
  });

  const totalFor = (list: ScoreRow[]) => list.reduce((a, s) => a + (s.ca1 || 0) + (s.ca2 || 0) + (s.exam || 0), 0);
  const avgFor = (list: ScoreRow[]) => list.length ? Math.round(totalFor(list) / list.length) : 0;

  const rows = students
    .map((s) => {
      const list = scoreMap.get(s.id) || [];
      const avg = avgFor(list);
      return { student: s, list, avg };
    })
    .sort((a, b) => b.avg - a.avg);

  const downloadBatchCards = async () => {
    if (!school || !selectedClass) return;
    setBusy(true); setMsg('');
    try {
      const entries = rows.filter((r) => r.list.length).map((r) => ({
        student: { id: r.student.id, fullName: r.student.fullName, className: r.student.className, admissionNumber: r.student.admissionNumber },
        scores: r.list.map((s) => ({ subject: s.subject, ca1: s.ca1, ca2: s.ca2, exam: s.exam, total: (s.ca1 || 0) + (s.ca2 || 0) + (s.exam || 0) })),
      }));
      if (!entries.length) throw new Error('No scores recorded for this class yet.');
      const pdf = buildBulkReportPdf({ school: { name: school.name, motto: school.motto, address: school.address, country: school.country, state: school.state, lga: school.lga, logoUrl: school.logoUrl }, entries });
      const cls = classes.find((c) => c.id === selectedClass)?.name || selectedClass;
      pdf.save(`${school.name.replace(/\s+/g, '_')}_${cls}_report_cards.pdf`);
      setMsg(`Downloaded ${entries.length} report card(s).`);
    } catch (e: any) { setMsg(e.message || 'Failed to generate cards.'); }
    finally { setBusy(false); }
  };

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-1">Exam Officer Dashboard</h1>
      <p className="text-slate-500 text-sm mb-6">{school?.name || 'Loading school…'}</p>

      <div className="mb-5 flex items-center gap-3">
        <label className="text-sm font-medium text-slate-600">Class</label>
        <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}
          className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white">
          <option value="">Select a class…</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <button onClick={downloadBatchCards} disabled={!selectedClass || busy}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold disabled:opacity-40">
          {busy ? 'Generating…' : 'Download batch report cards (PDF)'}
        </button>
      </div>
      {msg && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2 mb-4 max-w-2xl">{msg}</p>}

      {selectedClass && (
        <div className="palm-card overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-lg font-bold">Result broadsheet</h2>
            <span className="text-xs text-slate-500">{rows.length} students</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500">
                  <th className="text-left px-4 py-2 font-semibold text-xs">Position</th>
                  <th className="text-left px-4 py-2 font-semibold text-xs">Student</th>
                  <th className="text-left px-4 py-2 font-semibold text-xs">Adm No</th>
                  <th className="text-left px-4 py-2 font-semibold text-xs">Average</th>
                  <th className="text-left px-4 py-2 font-semibold text-xs">Grade</th>
                  <th className="text-left px-4 py-2 font-semibold text-xs">Remark</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const grad = r.avg >= 75 ? 'A' : r.avg >= 65 ? 'B' : r.avg >= 50 ? 'C' : r.avg >= 40 ? 'D' : 'F';
                  const gradColor = r.avg >= 65 ? 'text-emerald-700' : r.avg >= 50 ? 'text-amber-600' : 'text-red-600';
                  return (
                    <tr key={r.student.id} className="border-t border-slate-100">
                      <td className="px-4 py-2 font-bold">{i + 1}</td>
                      <td className="px-4 py-2 font-medium">{r.student.fullName}</td>
                      <td className="px-4 py-2 text-slate-500">{r.student.admissionNumber || '—'}</td>
                      <td className="px-4 py-2">{r.list.length ? r.avg + '%' : '—'}</td>
                      <td className={`px-4 py-2 font-bold ${gradColor}`}>{r.list.length ? grad : '—'}</td>
                      <td className="px-4 py-2 text-slate-500">{r.list.length ? (grad === 'A' ? 'Excellent' : grad === 'B' ? 'Good' : grad === 'C' ? 'Credit' : grad === 'D' ? 'Pass' : 'Fail') : 'No scores yet'}</td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-slate-400 text-center">No students in this class.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Layout>
  );
}
