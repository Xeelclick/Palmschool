import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import { School, StudentFeeRecord, PaymentEvidence, Student } from '../../types';

const naira = (n: number) => '₦' + (n || 0).toLocaleString('en-NG');

export default function AdminOfficerDashboard() {
  const { profile } = useAuth();
  const [school, setSchool] = useState<School | null>(null);
  const [fees, setFees] = useState<StudentFeeRecord[]>([]);
  const [evidence, setEvidence] = useState<PaymentEvidence[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  const schoolId = profile?.schoolId || '';

  useEffect(() => {
    if (!schoolId) return;
    getDoc(doc(db, 'schools', schoolId)).then((snap) => {
      if (snap.exists()) setSchool({ id: snap.id, ...snap.data() } as School);
    });
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return onSnapshot(query(collection(db, 'feeRecords'), where('schoolId', '==', schoolId)), (snap) =>
      setFees(snap.docs.map((d) => ({ id: d.id, ...d.data() } as StudentFeeRecord))));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return onSnapshot(query(collection(db, 'paymentEvidences'), where('schoolId', '==', schoolId)), (snap) =>
      setEvidence(snap.docs.map((d) => ({ id: d.id, ...d.data() } as PaymentEvidence))));
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return;
    return onSnapshot(query(collection(db, 'students'), where('schoolId', '==', schoolId)), (snap) =>
      setStudents(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Student))));
  }, [schoolId]);

  const totalCollections = fees.reduce((a, f) => a + (f.totalAmountPaid || 0), 0);
  const totalOutstanding = fees.reduce((a, f) => a + (f.balanceRemaining || 0), 0);
  const fullyPaid = fees.filter((f) => f.status === 'FULLY_PAID').length;
  const pendingEv = evidence.filter((e) => e.status === 'PENDING_VERIFICATION').length;

  const studentName = (id: string) => students.find((s) => s.id === id)?.fullName || '—';

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-1">Admin Officer — Finance</h1>
      <p className="text-slate-500 text-sm mb-6">{school?.name || 'Loading school…'}</p>

      <div className="grid md:grid-cols-4 gap-4 mb-6">
        <div className="palm-card p-4"><p className="text-xs text-slate-500">Total collections</p><p className="text-xl font-extrabold text-emerald-700">{naira(totalCollections)}</p></div>
        <div className="palm-card p-4"><p className="text-xs text-slate-500">Outstanding</p><p className="text-xl font-extrabold text-red-600">{naira(totalOutstanding)}</p></div>
        <div className="palm-card p-4"><p className="text-xs text-slate-500">Fully paid</p><p className="text-xl font-extrabold">{fullyPaid}/{fees.length}</p></div>
        <div className="palm-card p-4"><p className="text-xs text-slate-500">Pending evidence</p><p className="text-xl font-extrabold text-amber-600">{pendingEv}</p></div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="palm-card p-6">
          <h2 className="text-lg font-bold mb-4">Fee records</h2>
          <div className="space-y-2 max-h-96 overflow-auto">
            {fees.map((f) => (
              <div key={f.id} className="border border-slate-200 rounded-xl p-3 text-sm flex items-center justify-between">
                <div>
                  <p className="font-semibold">{studentName(f.studentId)}</p>
                  <p className="text-xs text-slate-500">{f.session} • {f.term}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">{naira(f.totalAmountPaid || 0)} <span className="text-slate-400 font-normal">/ {naira(f.totalFeeDue || 0)}</span></p>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    f.status === 'FULLY_PAID' ? 'bg-emerald-100 text-emerald-700' : f.status === 'PART_PAYMENT' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                  }`}>{f.status.replace(/_/g, ' ')}</span>
                </div>
              </div>
            ))}
            {fees.length === 0 && <p className="text-sm text-slate-400">No fee records yet.</p>}
          </div>
        </div>

        <div className="palm-card p-6">
          <h2 className="text-lg font-bold mb-4">Payment evidence</h2>
          <div className="space-y-2 max-h-96 overflow-auto">
            {evidence.map((ev) => (
              <div key={ev.id} className="border border-slate-200 rounded-xl p-3 text-sm">
                <p className="font-semibold">{ev.studentName || 'Student'} — {naira(ev.amount || 0)}</p>
                <p className="text-xs text-slate-500">{ev.paymentMethod} • {ev.paymentDate} • Ref {ev.transactionReference || '—'}</p>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 inline-block ${
                  ev.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : ev.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                }`}>{ev.status.replace(/_/g, ' ')}</span>
              </div>
            ))}
            {evidence.length === 0 && <p className="text-sm text-slate-400">No payment evidence yet.</p>}
          </div>
        </div>
      </div>
    </Layout>
  );
}
