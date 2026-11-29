import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getReferralCode } from '../lib/referral';

function makeCode(prefix: string) {
  const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

export default function Signup() {
  const navigate = useNavigate();
  const { createUser } = useAuth();

  const [role, setRole] = useState<'DIRECTOR' | 'PARTNER'>('DIRECTOR');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const referralCode = getReferralCode();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      // Only partners generate their own referral code; the URL ref stays the
      // referring partner's code for the director.
      const partnerCode = role === 'PARTNER' ? makeCode('PW') : '';
      let schoolId = '';
      let schoolCode = '';

      if (role === 'DIRECTOR') {
        if (!schoolName.trim()) throw new Error('Enter your school name.');
        // Create the school (pending approval) and give it an invite token.
        schoolCode = makeCode('SCH').slice(4);
        const schoolRef = await addDoc(collection(db, 'schools'), {
          name: schoolName.trim(),
          code: schoolCode,
          status: 'PENDING',
          inviteToken: makeCode('SCH'),
          studentCount: 0,
          createdAt: serverTimestamp(),
        });
        schoolId = schoolRef.id;
      }

      await createUser({
        email, password, name, phone,
        role,
        schoolName: role === 'DIRECTOR' ? schoolName.trim() : '',
        schoolCode: role === 'DIRECTOR' ? schoolCode : '',
        referredBy: referralCode || '',
        referralCode: partnerCode,
        schoolId,
      });

      // Link the director to the school record (needed for approval grants).
      if (role === 'DIRECTOR' && schoolId && auth.currentUser) {
        await updateDoc(doc(db, 'schools', schoolId), {
          directorId: auth.currentUser.uid,
          directorName: name,
          directorEmail: email,
        });
      }

      // Auto-send verification email.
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
          <p className="text-sm text-slate-500">Choose your role. You'll need email verification + admin approval.</p>
        </div>

        {referralCode && (
          <p className="text-sm bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-2">
            🎁 Invited by a partner (code <strong>{referralCode}</strong>)
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setRole('DIRECTOR')}
            className={`border rounded-xl px-3 py-3 text-sm font-bold ${role === 'DIRECTOR' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500'}`}>
            🏫 School Director
          </button>
          <button type="button" onClick={() => setRole('PARTNER')}
            className={`border rounded-xl px-3 py-3 text-sm font-bold ${role === 'PARTNER' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500'}`}>
            💼 Partner (earn 15%)
          </button>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        {success && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2">{success}</p>}

        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        {role === 'DIRECTOR' && (
          <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School name"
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
