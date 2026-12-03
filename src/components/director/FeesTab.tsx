import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, getDocs, updateDoc, addDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { FeeStructure, StudentFeeRecord, PaymentEvidence, Student } from '../../types';

export default function FeesTab({ schoolId }: { schoolId: string }) {
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [fees, setFees] = useState<StudentFeeRecord[]>([]);
  const [evidence, setEvidence] = useState<PaymentEvidence[]>([]);

  // fee structure editor
  const [feeClass, setFeeClass] = useState('');
  const [tuition, setTuition] = useState('');
  const [dev, setDev] = useState('');
  const [exam, setExam] = useState('');
  const [ict, setIct] = useState('');
  const [structureMsg, setStructureMsg] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'classes'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [schoolId]);

  useEffect(() => {
    const q = query(collection(db, 'students'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Student))));
  }, [schoolId]);

  useEffect(() => {
    const q = query(collection(db, 'feeRecords'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setFees(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentFeeRecord))));
  }, [schoolId]);

  useEffect(() => {
    const q = query(collection(db, 'paymentEvidences'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setEvidence(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentEvidence))));
  }, [schoolId]);

  const totalTermFee = (t: number, d: number, e: number, i: number) => t + d + e + i;

  const saveStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeClass) return;
    const cls = classes.find((c) => c.id === feeClass);
    const current = cls?.feeStructures || [];
    const next = [
      ...current.filter((f: FeeStructure) => f.classLevel !== cls.name),
      {
        classLevel: cls.name,
        tuitionFee: Number(tuition) || 0,
        developmentLevy: Number(dev) || 0,
        examMaterialsFee: Number(exam) || 0,
        ictFee: Number(ict) || 0,
        totalTermFee: totalTermFee(Number(tuition) || 0, Number(dev) || 0, Number(exam) || 0, Number(ict) || 0),
      },
    ];
    // store on the class document
    await updateDoc(doc(db, 'classes', feeClass), { feeStructures: next });
    setStructureMsg(`Fee structure saved for ${cls.name}. Total/term: ${formatNaira(totalTermFee(Number(tuition) || 0, Number(dev) || 0, Number(exam) || 0, Number(ict) || 0))}`);
  };

  const issueReceipt = async (r: StudentFeeRecord, amount: number, student: Student | undefined) => {
    const receiptNumber = `RCPT-${r.session.replace(/\//g, '').slice(-2)}-${Math.floor(100000 + Math.random() * 900000)}`;
    const updatedPayments = [...(r.payments || []), { amount, date: new Date().toISOString().slice(0, 10), method: 'CASH', receiptNumber, receivedBy: 'Director' }];
    const paid = (r.totalAmountPaid || 0) + amount;
    const bal = Math.max(0, (r.totalFeeDue || 0) - paid);
    const status = bal <= 0 ? 'FULLY_PAID' : 'PART_PAYMENT';
    await updateDoc(doc(db, 'feeRecords', r.id), { payments: updatedPayments, totalAmountPaid: paid, balanceRemaining: bal, status });
    return `Receipt ${receiptNumber} for ${formatNaira(amount)} issued to ${student?.fullName || 'student'}.`;
  };

  const createRecord = async (student: Student) => {
    const cls = classes.find((c) => c.id === student.className);
    const fs: FeeStructure | undefined = cls?.feeStructures?.[0];
    const total = fs?.totalTermFee || 0;
    if (!total) { alert(`No fee structure set for ${cls?.name || 'this class'}. Set fees first.`); return; }
    const session = new Date().getFullYear() + '/' + (new Date().getFullYear() + 1);
    const term = 'First Term';
    const existing = fees.find((f) => f.studentId === student.id && f.session === session && f.term === term);
    if (existing) { alert('A fee record already exists for this student this term.'); return; }
    await addDoc(collection(db, 'feeRecords'), {
      schoolId, studentId: student.id, session, term, totalFeeDue: total,
      totalAmountPaid: 0, balanceRemaining: total, status: 'UNPAID',
      payments: [], createdAt: serverTimestamp(),
    });
  };

  const review = async (id: string, approved: boolean, reason?: string) => {
    if (approved) {
      await updateDoc(doc(db, 'paymentEvidences', id), { status: 'APPROVED' });
      // mark the matching fee record paid up to this amount
      const ev = evidence.find((x) => x.id === id);
      if (ev) {
        const rec = fees.find((f) => f.studentId === ev.studentId);
        if (rec) {
          const paid = (rec.totalAmountPaid || 0) + (ev.amount || 0);
          const bal = Math.max(0, (rec.totalFeeDue || 0) - paid);
          await updateDoc(doc(db, 'feeRecords', rec.id), {
            totalAmountPaid: paid, balanceRemaining: bal,
            status: bal <= 0 ? 'FULLY_PAID' : 'PART_PAYMENT',
            payments: [...(rec.payments || []), { amount: ev.amount, date: new Date().toISOString().slice(0, 10), method: ev.paymentMethod || 'BANK', receiptNumber: 'EVIDENCE-' + id.slice(0, 6) }],
          });
        }
      }
    } else {
      await updateDoc(doc(db, 'paymentEvidences', id), { status: 'REJECTED', rejectionReason: reason || 'Not accepted' });
    }
  };

  const formatNaira = (n: number) => '₦' + n.toLocaleString('en-NG');
  const input = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white';

  return (
    <div className="space-y-6">
      {/* Fee structure */}
      <div className="palm-card p-6">
        <h2 className="text-lg font-bold mb-4">Fee structure (per class)</h2>
        <form onSubmit={saveStructure} className="grid md:grid-cols-6 gap-3 items-end">
          <label className="text-xs text-slate-500 col-span-2">Class
            <select className={input} value={feeClass} onChange={(e) => setFeeClass(e.target.value)} required>
              <option value="" disabled>Select class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-slate-500">Tuition <input type="number" className={input} value={tuition} onChange={(e) => setTuition(e.target.value)} placeholder="0" /></label>
          <label className="text-xs text-slate-500">Development levy <input type="number" className={input} value={dev} onChange={(e) => setDev(e.target.value)} placeholder="0" /></label>
          <label className="text-xs text-slate-500">Exam materials <input type="number" className={input} value={exam} onChange={(e) => setExam(e.target.value)} placeholder="0" /></label>
          <label className="text-xs text-slate-500">ICT <input type="number" className={input} value={ict} onChange={(e) => setIct(e.target.value)} placeholder="0" /></label>
          <button className="col-span-6 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold">Save fee structure</button>
        </form>
        {structureMsg && <p className="text-sm text-emerald-700 mt-3">{structureMsg}</p>}
        <div className="grid md:grid-cols-3 gap-3 mt-4">
          {classes.map((c) => {
            const fs = c.feeStructures?.[0];
            if (!fs) return null;
            return (
              <div key={c.id} className="border border-slate-200 rounded-xl p-3 text-sm">
                <p className="font-semibold">{c.name}</p>
                <p className="text-slate-500 text-xs">Tuition {formatNaira(fs.tuitionFee || 0)} · Levy {formatNaira(fs.developmentLevy || 0)}</p>
                <p className="text-emerald-700 font-bold mt-1">Total {formatNaira(fs.totalTermFee || 0)}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fee records */}
      <div className="palm-card p-6">
        <h2 className="text-lg font-bold mb-4">Student fee records</h2>
        <div className="space-y-2">
          {students.map((s) => {
            const rec = fees.find((f) => f.studentId === s.id);
            return (
              <div key={s.id} className="flex flex-wrap items-center gap-3 border border-slate-200 rounded-xl p-3 text-sm">
                <div className="flex-1 min-w-40">
                  <p className="font-semibold">{s.fullName}</p>
                  <p className="text-xs text-slate-500">{classes.find((c) => c.id === s.className)?.name || s.className}</p>
                </div>
                {rec ? (
                  <>
                    <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                      rec.status === 'FULLY_PAID' ? 'bg-emerald-100 text-emerald-700'
                      : rec.status === 'PART_PAYMENT' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                    }`}>{rec.status.replace(/_/g, ' ')}</span>
                    <span className="text-slate-500 text-xs">Paid {formatNaira(rec.totalAmountPaid || 0)} / {formatNaira(rec.totalFeeDue || 0)}</span>
                    {rec.balanceRemaining > 0 && (
                      <button onClick={() => issueReceipt(rec, rec.balanceRemaining, s)}
                        className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">
                        Issue receipt ({formatNaira(rec.balanceRemaining)})
                      </button>
                    )}
                  </>
                ) : (
                  <button onClick={() => createRecord(s)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">
                    Create fee record
                  </button>
                )}
              </div>
            );
          })}
          {students.length === 0 && <p className="text-sm text-slate-400">Register students first.</p>}
        </div>
      </div>

      {/* Payment evidence review */}
      <div className="palm-card p-6">
        <h2 className="text-lg font-bold mb-1">Payment evidence submitted by parents</h2>
        <p className="text-sm text-slate-500 mb-4">Verify bank transfer evidence and approve/reject. Approval automatically credits the student's fee record.</p>
        <div className="space-y-3">
          {evidence.map((ev) => {
            const st = students.find((s) => s.id === ev.studentId);
            return (
              <div key={ev.id} className="border border-slate-200 rounded-xl p-4">
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <div className="flex-1 min-w-44">
                    <p className="font-semibold">{ev.studentName || st?.fullName || 'Student'} <span className="text-slate-400 text-xs">({ev.admissionNumber || ''})</span></p>
                    <p className="text-xs text-slate-500">Amount <strong className="text-emerald-700">{formatNaira(ev.amount || 0)}</strong> · {ev.paymentMethod} · {ev.paymentDate}</p>
                    <p className="text-xs text-slate-400">Ref: {ev.transactionReference || '—'} · From: {ev.senderAccountName || ev.parentName || '—'} @ {ev.bankName || '—'}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-bold ${
                    ev.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700'
                    : ev.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>{ev.status.replace(/_/g, ' ')}</span>
                </div>
                {ev.status === 'PENDING_VERIFICATION' && (
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => review(ev.id, true)} className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-sm font-bold">Approve & credit</button>
                    <button onClick={() => review(ev.id, false)} className="px-4 py-1.5 bg-red-100 text-red-700 border border-red-200 rounded-lg text-sm font-bold">Reject</button>
                  </div>
                )}
                {ev.status === 'REJECTED' && ev.rejectionReason && <p className="text-xs text-red-500 mt-2">Reason: {ev.rejectionReason}</p>}
              </div>
            );
          })}
          {evidence.length === 0 && <p className="text-sm text-slate-400">No payment evidence yet.</p>}
        </div>
      </div>
    </div>
  );
}
