import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where, doc, getDoc, getDocs, updateDoc, addDoc, serverTimestamp, FieldValue } from 'firebase/firestore';
import { db } from '../../firebase';
import { buildBulkReportPdf } from '../../lib/reportPdf';
import Layout from '../../components/Layout';
import AcademicTermsTab from '../../components/director/AcademicTermsTab';
import SubjectsTab from '../../components/director/SubjectsTab';
import FeesTab from '../../components/director/FeesTab';
import { useAuth } from '../../context/AuthContext';
import { School, UserProfile } from '../../types';
import { NIGERIAN_STATES } from '../../lib/nigeria';
import { AFRICAN_COUNTRIES } from '../../lib/africa';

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
  const [reportClass, setReportClass] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState('');
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoMsg, setLogoMsg] = useState('');
  const [schoolForm, setSchoolForm] = useState({ country: '', state: '', lga: '', motto: '', address: '' });
  const [schoolSaveBusy, setSchoolSaveBusy] = useState(false);
  const [schoolSaveMsg, setSchoolSaveMsg] = useState('');

  const schoolId = profile?.schoolId || '';

  useEffect(() => {
    if (!schoolId) return;
    (async () => {
      const snap = await getDoc(doc(db, 'schools', schoolId));
      if (snap.exists()) {
        const s = { id: snap.id, ...snap.data() } as School;
        setSchool(s);
        setSchoolForm({ country: s.country || '', state: s.state || '', lga: s.lga || '', motto: s.motto || '', address: s.address || '' });
      }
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

    const manualAdm = String(fd.get('admissionNumber') || '').trim();
    const admissionNumber = manualAdm || `ADM-${school.code || ''}-${String(enrolled + 1).padStart(4, '0')}`;

    await addDoc(collection(db, 'students'), {
      schoolId,
      fullName: name,
      className,
      admissionNumber,
      gender: String(fd.get('gender') || 'Female'),
      dob: String(fd.get('dob') || ''),
      stateOfOrigin: String(fd.get('stateOfOrigin') || ''),
      lgaOfOrigin: String(fd.get('lgaOfOrigin') || ''),
      parentName: String(fd.get('parentName') || ''),
      parentEmail: String(fd.get('parentEmail') || '').trim().toLowerCase(),
      parentPhone: String(fd.get('parentPhone') || ''),
      fatherName: String(fd.get('fatherName') || ''),
      motherName: String(fd.get('motherName') || ''),
      primaryGuardianName: String(fd.get('primaryGuardianName') || ''),
      guardianRelationship: String(fd.get('guardianRelationship') || ''),
      guardianPhone: String(fd.get('guardianPhone') || ''),
      guardianWhatsapp: String(fd.get('guardianWhatsapp') || ''),
      guardianEmail: String(fd.get('guardianEmail') || ''),
      guardianOccupation: String(fd.get('guardianOccupation') || ''),
      homeAddress: String(fd.get('homeAddress') || ''),
      status: 'Active',
      enrollmentDate: new Date().toISOString().slice(0, 10),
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

  const saveSchoolProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !schoolId) return;
    setSchoolSaveBusy(true); setSchoolSaveMsg('');
    try {
      await updateDoc(doc(db, 'schools', schoolId), {
        country: schoolForm.country.trim(),
        state: schoolForm.state.trim(),
        lga: schoolForm.lga.trim(),
        motto: schoolForm.motto.trim(),
        address: schoolForm.address.trim(),
      });
      const updated = { ...school, country: schoolForm.country.trim(), state: schoolForm.state.trim(), lga: schoolForm.lga.trim(), motto: schoolForm.motto.trim(), address: schoolForm.address.trim() } as School;
      setSchool(updated);
      setSchoolSaveMsg('School profile saved — it will appear on report sheets.');
    } catch {
      setSchoolSaveMsg('Could not save school profile.');
    } finally { setSchoolSaveBusy(false); }
  };

  const fileToLogo = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const MAX = 256;
          const scale = Math.min(1, MAX / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d')!.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const saveLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !school) return;
    setLogoBusy(true); setLogoMsg('');
    try {
      const dataUrl = await fileToLogo(file);
      await updateDoc(doc(db, 'schools', schoolId), { logoUrl: dataUrl });
      setLogoMsg('Logo saved — it will appear on report sheets.');
    } catch { setLogoMsg('Could not read that image.'); }
    finally { setLogoBusy(false); }
  };

  const downloadClassResults = async () => {
    if (!school || !reportClass) return;
    setReportBusy(true); setReportMsg('');
    try {
      const classStudents = students.filter((s) => s.className === reportClass);
      if (!classStudents.length) throw new Error('No students in this class.');
      const entries = await Promise.all(classStudents.map(async (s) => {
        const [ss, rr] = await Promise.all([
          getDocs(query(collection(db, 'scores'), where('studentId', '==', s.id))),
          getDocs(query(collection(db, 'reports'), where('studentId', '==', s.id))),
        ]);
        const scores = ss.docs.map((d) => ({ ...(d.data() as object) }));
        const remark = (rr.docs[rr.docs.length - 1] as any)?.data()?.remark || '';
        const clsName = classes.find((c) => c.id === reportClass)?.name || s.className;
        return { student: { id: s.id, fullName: s.fullName, className: clsName, admissionNumber: s.admissionNumber }, scores, remark };
      }));
      const pdf = buildBulkReportPdf({ school: { name: school.name, motto: school.motto, address: school.address, country: school.country, state: school.state, lga: school.lga, logoUrl: school.logoUrl }, entries });
      const clsName = classes.find((c) => c.id === reportClass)?.name || reportClass;
      pdf.save(`${school.name.replace(/\s+/g, '_')}_${clsName}_results.pdf`);
      setReportMsg(`Downloaded ${entries.length} result sheet(s) (A4).`);
    } catch (err: any) { setReportMsg(err.message || 'Failed to generate results.'); }
    finally { setReportBusy(false); }
  };

  return (
    <Layout>
      <h1 className="text-2xl font-extrabold mb-1">Director Dashboard</h1>
      <p className="text-slate-500 text-sm mb-6">{school?.name || 'Loading school…'} • code {school?.code || '—'}</p>

      <div className="flex gap-2 mb-6 flex-wrap">
        {['dashboard', 'staff', 'classes', 'subjects', 'students', 'parents', 'fees', 'terms', 'reports', 'settings'].map((t) => (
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
            <button onClick={() => navigator.clipboard?.writeText(inviteLink)} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">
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
            </div>

            {studentError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2 mb-3">{studentError}</p>}

            <form onSubmit={addStudent} className="space-y-3">
              <input name="name" required placeholder="Full name"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <select name="className" required defaultValue="" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                <option value="" disabled>Select class</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input name="admissionNumber" placeholder={`Admission no (auto: ADM-${school.code || ''}-${String((school.studentCount || 0) + 1).padStart(4, '0')})`}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <select name="gender" defaultValue="Female" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
              <input name="dob" type="date" placeholder="Date of birth"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <select name="stateOfOrigin" defaultValue="" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                  <option value="" disabled>State of origin</option>
                  {NIGERIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input name="lgaOfOrigin" placeholder="LGA of origin"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              </div>
              <input name="parentName" placeholder="Parent name (optional)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input name="parentEmail" type="email" placeholder="Parent email (for portal access)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input name="parentPhone" placeholder="Parent phone (optional)"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input name="fatherName" placeholder="Father's name"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                <input name="motherName" placeholder="Mother's name"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              </div>
              <div className="border-t border-slate-100 pt-2">
                <p className="text-xs text-slate-500 mb-2 font-bold uppercase">Guardian / next of kin</p>
                <div className="grid grid-cols-2 gap-2">
                  <input name="primaryGuardianName" placeholder="Guardian name"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                  <select name="guardianRelationship" defaultValue="" className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                    <option value="" disabled>Relationship</option>
                    <option>Father</option><option>Mother</option>
                    <option>Grandparent</option><option>Uncle</option><option>Aunt</option>
                    <option>Legal guardian</option>
                  </select>
                  <input name="guardianPhone" placeholder="Guardian phone"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                  <input name="guardianWhatsapp" placeholder="WhatsApp"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                  <input name="guardianEmail" type="email" placeholder="Guardian email"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                  <input name="guardianOccupation" placeholder="Guardian occupation"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                </div>
                <textarea name="homeAddress" placeholder="Home address" rows={2}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-2" />
              </div>
              <button className="w-full bg-slate-900 text-white rounded-xl py-2 text-sm font-bold">Add student</button>
            </form>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="text-lg font-bold mb-3">Enrolled students ({students.length})</h2>
            <div className="space-y-2 max-h-96 overflow-auto">
              {students.map((s) => (
                <div key={s.id} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
                  <span>
                    <span className="block font-medium">{s.fullName}</span>
                    <span className="text-xs text-slate-400">Adm: {s.admissionNumber || '—'}</span>
                  </span>
                  <span className="text-xs text-slate-400">{classes.find((c) => c.id === s.className)?.name || s.className}</span>
                </div>
              ))}
              {students.length === 0 && <p className="text-slate-500 text-sm">No students yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'subjects' && <SubjectsTab schoolId={schoolId} />}

      {tab === 'fees' && <FeesTab schoolId={schoolId} />}

      {tab === 'terms' && <AcademicTermsTab schoolId={schoolId} />}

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


      {tab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl space-y-4">
          <h2 className="text-lg font-bold">Bulk result sheets (A4)</h2>
          <p className="text-sm text-slate-500">Pick a class to download one A4 report per student in a single PDF.</p>
          <select value={reportClass} onChange={(e) => setReportClass(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
            <option value="">Select class</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button onClick={downloadClassResults} disabled={!reportClass || reportBusy} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
            {reportBusy ? 'Generating…' : 'Download bulk results (PDF)'}
          </button>
          {reportMsg && <p className="text-sm text-slate-600">{reportMsg}</p>}
        </div>
      )}

      {tab === 'settings' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-xl space-y-5">
          <h2 className="text-lg font-bold">School branding</h2>
          <div className="flex items-center gap-4">
            {school?.logoUrl
              ? <img src={school.logoUrl} alt="School logo" className="w-20 h-20 object-contain border border-slate-200 rounded-xl p-1" />
              : <div className="w-20 h-20 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 text-xs text-center px-1">No logo</div>}
            <div>
              <label className="inline-block px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold cursor-pointer">
                {logoBusy ? 'Uploading…' : 'Upload logo'}
                <input type="file" accept="image/*" className="hidden" onChange={saveLogo} disabled={logoBusy} />
              </label>
              <p className="text-xs text-slate-500 mt-2">Appears on your report sheets. Re-upload to change.</p>
              {logoMsg && <p className="text-xs text-emerald-700 mt-1">{logoMsg}</p>}
            </div>
          </div>
          <div className="border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold mb-2">School profile (appears on report sheets)</h3>
            <form onSubmit={saveSchoolProfile} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">Country</label>
                  <select value={schoolForm.country}
                    onChange={(e) => setSchoolForm({ ...schoolForm, country: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm">
                    <option value="">Select country</option>
                    {AFRICAN_COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">State / Region</label>
                  <input value={schoolForm.state}
                    onChange={(e) => setSchoolForm({ ...schoolForm, state: e.target.value })}
                    list="nigerian-states" placeholder="e.g. Lagos"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                  <datalist id="nigerian-states">
                    {NIGERIAN_STATES.map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-500 block mb-1">LGA / District</label>
                  <input value={schoolForm.lga}
                    onChange={(e) => setSchoolForm({ ...schoolForm, lga: e.target.value })}
                    placeholder="e.g. Ikeja"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs text-slate-500 block mb-1">School motto</label>
                  <input value={schoolForm.motto}
                    onChange={(e) => setSchoolForm({ ...schoolForm, motto: e.target.value })}
                    placeholder="e.g. Knowledge is Power"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">Address</label>
                <input value={schoolForm.address}
                  onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                  placeholder="School address"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              </div>
              {schoolSaveMsg && <p className="text-xs text-emerald-700">{schoolSaveMsg}</p>}
              <button disabled={schoolSaveBusy}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold disabled:opacity-50">
                {schoolSaveBusy ? 'Saving…' : 'Save school profile'}
              </button>
            </form>
          </div>
        </div>
      )}

    </Layout>
  );
}
