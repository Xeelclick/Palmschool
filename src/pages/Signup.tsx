import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getReferralCode } from '../lib/referral';
import { query, where, getDocs } from 'firebase/firestore';

function makeCode(prefix: string) {
  const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

type SignupRole = 'DIRECTOR' | 'TEACHER' | 'PARENT' | 'PARTNER';

const ROLE_OPTIONS: { role: SignupRole; icon: string; label: string; hint: string }[] = [
  { role: 'DIRECTOR', icon: '🏫', label: 'School Director', hint: 'Start & run a school' },
  { role: 'TEACHER', icon: '👩‍🏫', label: 'Staff / Teacher', hint: 'Join a school as staff' },
  { role: 'PARENT', icon: '👨‍👩‍👧', label: 'Parent', hint: 'Track your child' },
  { role: 'PARTNER', icon: '💼', label: 'Partner', hint: 'Earn 15% commission' },
];

export default function Signup() {
  const navigate = useNavigate();
  const { createUser } = useAuth();

  const [role, setRole] = useState<SignupRole>('DIRECTOR');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const referralCode = getReferralCode();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      let schoolId = '';
      let createdSchoolCode = '';

      if (role === 'DIRECTOR') {
        if (!schoolName.trim()) throw new Error('Enter your school name.');
        createdSchoolCode = makeCode('SCH').slice(4);
        const schoolRef = await addDoc(collection(db, 'schools'), {
          name: schoolName.trim(),
          code: createdSchoolCode,
          status: 'PENDING',
          inviteToken: makeCode('SCH'),
          studentCount: 0,
          createdAt: serverTimestamp(),
        });
        schoolId = schoolRef.id;
      }

      if (role === 'TEACHER' && schoolCode.trim()) {
        // Resolve the school by code so staff link to the right school.
        const q = query(collection(db, 'schools'), where('code', '==', schoolCode.trim()));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const d = snap.docs[0];
          schoolId = d.id;
        }
      }

      const partnerCode = role === 'PARTNER' ? makeCode('PW') : '';

      await createUser({
        email, password, name, phone,
        role,
        schoolName: role === 'DIRECTOR' ? schoolName.trim() : '',
        schoolCode: role === 'DIRECTOR' ? createdSchoolCode : role === 'TEACHER' ? schoolCode.trim() : '',
        schoolId,
        referredBy: referralCode || '',
        referralCode: partnerCode,
      });

      if (role === 'DIRECTOR' && schoolId && auth.currentUser) {
        await updateDoc(doc(db, 'schools', schoolId), {
          directorId: auth.currentUser.uid,
          directorName: name,
          directorEmail: email,
        });
      }

      await sendEmailVerification(auth.currentUser!);

      setSuccess('Account created! A verification link has been sent to your email.');
      setTimeout(() => navigate('/verify-email'), 1500);
    } catch (err: any) {
      setError(err.message || 'Signup failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Create an account</h1>
          <p className="text-sm text-slate-500">Choose how you'll use School Manager.</p>
        </div>

        {referralCode && (
          <p className="text-sm bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-2">
            🎁 Invited by a partner (code <strong>{referralCode}</strong>)
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          {ROLE_OPTIONS.map((opt) => (
            <button key={opt.role} type="button" onClick={() => setRole(opt.role)}
              className={`border rounded-xl px-3 py-3 text-left text-sm font-bold transition ${role === opt.role ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500 hover:border-slate-400'}`}>
              <div className="text-lg">{opt.icon}</div>
              <div>{opt.label}</div>
              <div className="text-[11px] font-normal text-slate-400">{opt.hint}</div>
            </button>
          ))}
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {success && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2">{success}</p>}

        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />

        {role === 'DIRECTOR' && (
          <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School name"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        {role === 'TEACHER' && (
          <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="School code (optional — ask your director)"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 6 chars)"
          minLength={6}
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />

        <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
          {busy ? 'Creating account…' : 'Sign up'}
        </button>

        <p className="text-sm text-slate-500 text-center">
          Already have an account? <Link className="text-emerald-600 font-semibold" to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
