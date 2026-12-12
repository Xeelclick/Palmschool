import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where, doc, getDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import jsPDF from 'jspdf';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { Student, StudentFeeRecord, PaymentEvidence } from '../../types';

interface ScoreRow { id: string; studentId: string; subject: string; ca1?: number; ca2?: number; exam?: number; total?: number; term?: string; session?: string; }
interface ReportRow { id: string; remark: string; by?: string; term?: string; session?: string; }
interface AttendanceRow { id: string; date: string; status: string; }

function grade(total: number) {
  if (total >= 75) return { letter: 'A', color: '#047857' };
  if (total >= 65) return { letter: 'B', color: '#0f766e' };
  if (total >= 50) return { letter: 'C', color: '#b45309' };
  if (total >= 40) return { letter: 'D', color: '#9a3412' };
  return { letter: 'F', color: '#b91c1c' };
}

const naira = (n: number) => '₦' + (n || 0).toLocaleString('en-NG');

export default function ParentDashboard() {
  const { user } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [fees, setFees] = useState<StudentFeeRecord[]>([]);
  const [evidence, setEvidence] = useState<PaymentEvidence[]>([]);
  // Per-school details keyed by schoolId, so a parent with children at multiple
  // schools sees each child's own school info (name, logo, director, etc.).
  const [schools, setSchools] = useState<Record<string, any>>({});
  const [directors, setDirectors] = useState<Record<string, any>>({});
  const loadedSchoolsRef = useRef<Set<string>>(new Set());
  const [tab, setTab] = useState('results');

  // payment evidence form
  const [evAmount, setEvAmount] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evMethod, setEvMethod] = useState('BANK_TRANSFER');
  const [evBank, setEvBank] = useState('');
  const [evSender, setEvSender] = useState('');
  const [evRef, setEvRef] = useState('');
  const [evMsg, setEvMsg] = useState('');

  const email = user?.email || '';

  useEffect(() => {
    if (!email) return;
    const q = query(collection(db, 'students'), where('parentEmail', '==', email));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Student));
      setChildren(list);
      setSelectedId((prev) => prev || list[0]?.id || '');
      // Fetch each distinct school (and its director) once, so children from
      // different schools all show their own school details.
      const ids = Array.from(new Set(list.map((c) => c.schoolId).filter(Boolean))) as string[];
      ids.forEach(async (sid) => {
        if (loadedSchoolsRef.current.has(sid)) return;
        loadedSchoolsRef.current.add(sid);
        const s = await getDoc(doc(db, 'schools', sid)).catch(() => null);
        if (s && s.exists()) {
          const data = { id: s.id, ...s.data() };
          setSchools((prev) => ({ ...prev, [sid]: data }));
          const dirId = s.data().directorId;
          if (dirId) {
            const du = await getDoc(doc(db, 'users', dirId)).catch(() => null);
            if (du && du.exists()) setDirectors((prev) => ({ ...prev, [sid]: du.data() }));
          }
        }
      });
    });
  }, [email]);

  useEffect(() => {
    if (!selectedId) { setScores([]); setReports([]); setAttendance([]); setFees([]); return; }
    const qs = query(collection(db, 'scores'), where('studentId', '==', selectedId));
    const qr = query(collection(db, 'reports'), where('studentId', '==', selectedId));
    const qa = query(collection(db, 'attendance'), where('studentId', '==', selectedId));
    const qf = query(collection(db, 'feeRecords'), where('studentId', '==', selectedId));
    const qe = query(collection(db, 'paymentEvidences'), where('studentId', '==', selectedId));
    const u1 = onSnapshot(qs, (snap) => setScores(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ScoreRow))));
    const u2 = onSnapshot(qr, (snap) => setReports(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ReportRow))));
    const u3 = onSnapshot(qa, (snap) => setAttendance(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AttendanceRow))));
    const u4 = onSnapshot(qf, (snap) => setFees(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentFeeRecord))));
    const u5 = onSnapshot(qe, (snap) => setEvidence(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentEvidence))));
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, [selectedId]);

  const child = children.find((c) => c.id === selectedId) || null;
  const school = child ? schools[child.schoolId || ''] : null;
  const director = child ? directors[child.schoolId || ''] : null;
  const avg = scores.length ? Math.round(scores.reduce((a, s) => a + (s.total || 0), 0) / scores.length) : 0;
  const fee = fees[fees.length - 1];

  const downloadPdf = () => {
    if (!child) return;
    const pdf = new jsPDF();
    const pageW = pdf.internal.pageSize.getWidth();
    // School logo (if set by the director) appears automatically on the sheet.
    if (school?.logoUrl && school.logoUrl.startsWith('data:image')) {
      try {
        const fmt = school.logoUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
        pdf.addImage(school.logoUrl, fmt, 14, 10, 18, 18);
      } catch { /* ignore broken logo */ }
    }
    pdf.setFontSize(18);
    pdf.text(school?.name || 'School', pageW / 2, 20, { align: 'center' });
    pdf.setFontSize(11);
    pdf.text('REPORT SHEET', pageW / 2, 28, { align: 'center' });
    pdf.setFontSize(12);
    pdf.text(`Student: ${child.fullName}`, 14, 42);
    pdf.text(`Class: ${child.className}`, 14, 50);
    pdf.text(`Term: ${scores[0]?.term || 'First Term'} ${scores[0]?.session || ''}`, 14, 58);

    let y = 72;
    pdf.setFontSize(11);
    pdf.text('Subject', 14, y);
    pdf.text('CA1 (20)', 80, y);
    pdf.text('CA2 (20)', 110, y);
    pdf.text('Exam (60)', 140, y);
    pdf.text('Total', 170, y);
    pdf.text('Grade', 188, y);
    y += 8;
    pdf.line(14, y, 195, y);
    y += 6;

    scores.forEach((s) => {
      const t = s.total || 0;
      const g = grade(t);
      pdf.text(s.subject.slice(0, 24), 14, y);
      pdf.text(String(s.ca1 ?? '-'), 80, y);
      pdf.text(String(s.ca2 ?? '-'), 110, y);
      pdf.text(String(s.exam ?? '-'), 140, y);
      pdf.text(String(t), 170, y);
      pdf.setTextColor(g.color);
      pdf.text(g.letter, 188, y);
      pdf.setTextColor(0, 0, 0);
      y += 8;
      if (y > 270) { pdf.addPage(); y = 20; }
    });

    pdf.text(`Average: ${avg}%`, 14, y + 10);
    pdf.setFontSize(10);
    pdf.text('Generated by Palmschool', pageW - 14, 288, { align: 'right' });
    pdf.save(`${child.fullName.replace(/\s+/g, '_')}_results.pdf`);
  };

  const submitEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!child) return;
    const amount = Number(evAmount);
    if (!amount || amount <= 0) { setEvMsg('Enter a valid amount.'); return; }
    await addDoc(collection(db, 'paymentEvidences'), {
      schoolId: child.schoolId,
      studentId: child.id,
      studentName: child.fullName,
      admissionNumber: child.admissionNumber,
      className: child.className,
      parentName: child.parentName,
      parentEmail: email,
      amount,
      paymentDate: evDate,
      paymentMethod: evMethod,
      bankName: evBank,
      senderAccountName: evSender,
      transactionReference: evRef,
      status: 'PENDING_VERIFICATION',
      submittedAt: serverTimestamp(),
    });
    setEvMsg('Evidence submitted! The school will verify and credit your child\u2019s fee record.');
    setEvAmount(''); setEvBank(''); setEvSender(''); setEvRef('');
  };

  const input = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white';

  return (
    <Layout>
      {children.length === 0 ? (
        <div className="palm-card p-8 text-center max-w-lg mx-auto mt-10">
          <h2 className="text-xl font-bold">No children linked yet</h2>
          <p className="text-sm text-slate-500 mt-2">
            Your account isn't linked to any student yet. Ask your child's school to register you using the email <strong>{email}</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-3">
            {children.map((c) => (
              <button key={c.id} onClick={() => setSelectedId(c.id)}
                className={`text-left border rounded-2xl p-4 ${c.id === selectedId ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}>
                <p className="font-bold">{c.fullName}</p>
                <p className="text-sm text-slate-500">{c.className}</p>
                <p className="text-xs text-slate-400">{schools[c.schoolId || '']?.name || ''}{c.admissionNumber ? ` · ${c.admissionNumber}` : ''}</p>
              </button>
            ))}
          </div>

          {child && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold">{child.fullName}</h2>
                  <p className="text-sm text-slate-500">{school?.name || 'School'} · {child.className} · {child.gender || ''}</p>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                {[['results', 'Results'], ['fees', 'Fees'], ['attendance', 'Attendance'], ['contact', 'Contact School']].map(([k, label]) => (
                  <button key={k} onClick={() => setTab(k)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold ${tab === k ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300 text-slate-600'}`}>
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'results' && (
                <div className="palm-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h3 className="font-semibold">Performance</h3>
                    <button onClick={downloadPdf} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">
                      ⬇ Download results (PDF)
                    </button>
                  </div>
                  {scores.length === 0 ? (
                    <p className="text-sm text-slate-500">No scores published yet for this term.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-slate-500 border-b border-slate-200">
                            <th className="py-2">Subject</th><th>CA1 (20)</th><th>CA2 (20)</th><th>Exam (60)</th><th>Total</th><th>Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scores.map((s) => {
                            const g = grade(s.total || 0);
                            return (
                              <tr key={s.id} className="border-b border-slate-100">
                                <td className="py-2">{s.subject}</td>
                                <td>{s.ca1 ?? '-'}</td><td>{s.ca2 ?? '-'}</td><td>{s.exam ?? '-'}</td>
                                <td className="font-bold">{s.total ?? '-'}</td>
                                <td style={{ color: g.color }} className="font-bold">{g.letter}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <h3 className="font-semibold mt-6 mb-2">Teacher reports</h3>
                  {reports.length === 0 ? (
                    <p className="text-sm text-slate-500">No teacher report yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {reports.map((r) => (
                        <li key={r.id} className="text-sm bg-slate-50 border border-slate-200 rounded-xl p-3">
                          “{r.remark}” — <span className="text-slate-500">{r.by || 'Teacher'}{r.term ? ` · ${r.term}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === 'fees' && (
                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="palm-card p-6">
                    <h3 className="font-semibold mb-3">Fee status</h3>
                    {fee ? (
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Total fee</span><strong>{naira(fee.totalFeeDue)}</strong></div>
                        <div className="flex justify-between"><span className="text-slate-500">Paid</span><strong className="text-emerald-700">{naira(fee.totalAmountPaid)}</strong></div>
                        <div className="flex justify-between"><span className="text-slate-500">Balance</span><strong className={fee.balanceRemaining > 0 ? 'text-red-600' : 'text-emerald-700'}>{naira(fee.balanceRemaining)}</strong></div>
                        <div className="pt-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            fee.status === 'FULLY_PAID' ? 'bg-emerald-100 text-emerald-700' : fee.status === 'PART_PAYMENT' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                          }`}>{fee.status.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="border-t border-slate-100 pt-3 mt-3">
                          <p className="text-xs text-slate-500 font-bold uppercase mb-2">Payment history</p>
                          {(fee.payments || []).map((p, i) => (
                            <div key={i} className="flex justify-between text-xs border-b border-slate-100 py-1.5">
                              <span className="text-slate-500">{p.date} · {p.method}</span>
                              <span>{naira(p.amount)} {p.receiptNumber && <span className="text-slate-400">({p.receiptNumber})</span>}</span>
                            </div>
                          ))}
                          {(fee.payments || []).length === 0 && <p className="text-xs text-slate-400">No payments recorded yet.</p>}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No fee record published for this term yet.</p>
                    )}
                  </div>

                  <div className="palm-card p-6">
                    <h3 className="font-semibold mb-3">Submit payment evidence</h3>
                    <p className="text-sm text-slate-500 mb-4">Paid by bank transfer? Submit the details and the school will verify and credit your balance.</p>
                    <form onSubmit={submitEvidence} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <input className={input} type="number" placeholder="Amount (₦)" value={evAmount} onChange={(e) => setEvAmount(e.target.value)} required />
                        <input className={input} type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
                      </div>
                      <select className={input} value={evMethod} onChange={(e) => setEvMethod(e.target.value)}>
                        <option value="BANK_TRANSFER">Bank transfer</option>
                        <option value="CASH">Cash</option>
                        <option value="USSD">USSD</option>
                        <option value="POS">POS</option>
                      </select>
                      <input className={input} placeholder="Bank name (e.g. Zenith)" value={evBank} onChange={(e) => setEvBank(e.target.value)} />
                      <input className={input} placeholder="Sender's account name" value={evSender} onChange={(e) => setEvSender(e.target.value)} />
                      <input className={input} placeholder="Transaction reference" value={evRef} onChange={(e) => setEvRef(e.target.value)} />
                      <button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold">Submit evidence</button>
                      {evMsg && <p className="text-sm text-emerald-700">{evMsg}</p>}
                    </form>
                    <div className="mt-4">
                      <p className="text-xs text-slate-500 font-bold uppercase mb-2">My submissions</p>
                      {evidence.map((ev) => (
                        <div key={ev.id} className="flex items-center justify-between border border-slate-200 rounded-xl p-2.5 text-sm mb-2">
                          <span>{naira(ev.amount)} · {ev.paymentDate}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            ev.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : ev.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}>{ev.status.replace(/_/g, ' ')}</span>
                        </div>
                      ))}
                      {evidence.length === 0 && <p className="text-xs text-slate-400">No submissions yet.</p>}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'attendance' && (
                <div className="palm-card p-6">
                  <h3 className="font-semibold mb-4">Attendance record</h3>
                  {attendance.length === 0 ? (
                    <p className="text-sm text-slate-500">No attendance records yet.</p>
                  ) : (
                    <div className="grid sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {attendance.slice().reverse().map((a) => (
                        <div key={a.id} className={`border rounded-xl p-3 text-sm ${a.status === 'PRESENT' ? 'bg-emerald-50 border-emerald-200' : a.status === 'ABSENT' ? 'bg-red-50 border-red-200' : 'bg-amber-50 border-amber-200'}`}>
                          <p className="text-xs text-slate-500">{a.date}</p>
                          <p className="font-bold text-xs mt-1">{a.status.replace(/_/g, ' ')}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'contact' && (
                <div className="palm-card p-6 max-w-xl">
                  <h3 className="font-semibold mb-4">Contact the school</h3>
                  <div className="space-y-3 text-sm">
                    <div><span className="text-slate-500">School:</span> <strong>{school?.name || '—'}</strong></div>
                    <div><span className="text-slate-500">Address:</span> {school?.address || '—'}</div>
                    <div><span className="text-slate-500">Motto:</span> {school?.motto || '—'}</div>
                    <div className="border-t border-slate-100 pt-3">
                      <p className="text-xs text-slate-500 font-bold uppercase mb-2">School director</p>
                      <p><strong>{director?.name || '—'}</strong></p>
                      <p className="text-slate-500">{director?.email || ''}</p>
                      <p className="text-slate-500">{director?.phone || ''}</p>
                    </div>
                    {school?.logoUrl && (
                      <img src={school.logoUrl} alt="School logo" className="w-16 h-16 object-contain border border-slate-200 rounded-xl p-1 mt-2" />
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Layout>
  );
}
