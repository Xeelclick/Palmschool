import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { sendEmailVerification, fetchSignInMethodsForEmail } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getReferralCode } from '../lib/referral';
import { query, where, getDocs } from 'firebase/firestore';
import PasswordInput from '../components/PasswordInput';
import { useSiteBrand } from '../context/SiteBrandContext';
import appLogo from '../assets/website-logo.jpg';

function makeCode(prefix: string) {
  const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

// Removes an orphaned Firebase Auth account (one with no Firestore profile) so
// a user who was blocked by a stale "email already registered" can sign up.
const reclaimOrphanEmailFn = httpsCallable(functions, 'reclaimOrphanEmail');

type SignupRole = 'DIRECTOR' | 'TEACHER' | 'PARENT';

const ROLE_OPTIONS: { role: SignupRole; icon: string; label: string; hint: string }[] = [
  { role: 'DIRECTOR', icon: '🏫', label: 'School Director', hint: 'Start & run a school' },
  { role: 'TEACHER', icon: '👩‍🏫', label: 'Staff / Teacher', hint: 'Join a school as staff' },
  { role: 'PARENT', icon: '👨‍👩‍👧', label: 'Parent', hint: 'Track your child' },
];

export default function Signup() {
  const navigate = useNavigate();
  const { createUser } = useAuth();
  const { logoUrl: siteLogoUrl } = useSiteBrand();
  const [searchParams] = useSearchParams();
  const urlRole = searchParams.get('role');
  const urlCode = searchParams.get('code') || '';

  const [role, setRole] = useState<SignupRole>(urlRole === 'PARENT' ? 'PARENT' : urlRole === 'TEACHER' ? 'TEACHER' : 'DIRECTOR');
  const [surname, setSurname] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState(urlCode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');

  const referralCode = getReferralCode();

  const validatePassword = (p: string): string | null => {
    if (p.length < 8) return 'Password must be at least 8 characters.';
    if (!/[a-z]/.test(p)) return 'Add at least one lowercase letter.';
    if (!/[A-Z]/.test(p)) return 'Add at least one uppercase letter.';
    if (!/[0-9]/.test(p)) return 'Add at least one number.';
    if (!/[^A-Za-z0-9]/.test(p)) return 'Add at least one special character (e.g. !@#$%).';
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const pwErr = validatePassword(password);
    if (pwErr) { setError(pwErr); return; }
    if (!surname.trim() || !firstName.trim()) { setError('Enter your surname and first name.'); return; }
    if (role === 'DIRECTOR' && !schoolName.trim()) { setError('Enter your school name.'); return; }

    const fullName = [surname.trim(), firstName.trim(), middleName.trim()].filter(Boolean).join(' ');
    const normalizedEmail = email.trim().toLowerCase();

    setBusy(true);
    try {
      // Pre-flight: confirm this email isn't already registered in Firebase Auth.
      // This replaces the confusing raw "email already in use" error with a clear,
      // actionable message (and lets genuinely-new emails through without a false block).
      let methods: string[] = [];
      try { methods = await fetchSignInMethodsForEmail(auth, normalizedEmail); } catch {}
      if (methods.length > 0) {
        // The email exists in Auth. If it's only an orphaned leftover account
        // (no profile), reclaim it so a fresh signup can proceed; otherwise
        // ask them to log in. Retry transient reclaim failures (network /
        // cold function) before giving up.
        let reclaimStatus = '';
        for (let attempt = 0; attempt < 3; attempt++) {
          const reclaim = await reclaimOrphanEmailFn({ email: normalizedEmail }).catch(() => null);
          const st = reclaim?.data?.status;
          if (st === 'orphan_cleared' || st === 'new') { reclaimStatus = st; break; }
          if (st === 'exists') { reclaimStatus = 'exists'; break; }
          // transient / undetermined -> retry
        }
        if (reclaimStatus === 'exists') {
          // A genuine profile exists for this email — never touch it.
          const viaGoogle = methods.includes('google.com') ? ' You can sign in with Google using this email.' : '';
          setError('This email is already registered. Please log in instead' + viaGoogle + ' — or use “Forgot password” to reset it.');
          return;
        }
        // If reclaim cleared the orphan (or couldn't determine), let createUser
        // proceed / surface any genuine conflict below.
      }

      let schoolId = '';
      let createdSchoolCode = '';

      if ((role === 'TEACHER' || role === 'PARENT') && schoolCode.trim()) {
        // Resolve the school by code so staff link to the right school.
        const q = query(collection(db, 'schools'), where('code', '==', schoolCode.trim()));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const d = snap.docs[0];
          schoolId = d.id;
        }
      }

      // 1) Create the account FIRST — this signs the user in so subsequent
      //    Firestore writes run with their auth context.
      await createUser({
        email: normalizedEmail, password, name: fullName, phone,
        role,
        schoolName: role === 'DIRECTOR' ? schoolName.trim() : '',
        schoolCode: role === 'DIRECTOR' ? (createdSchoolCode || '') : (role === 'TEACHER' || role === 'PARENT') ? schoolCode.trim() : '',
        schoolId: role === 'DIRECTOR' ? '' : schoolId,
        referredBy: referralCode || '',
        referralCode: '',
      });

      // 2) A director creates their school now (signed in), declaring themselves
      //    the director so the Firestore create rule is satisfied.
      if (role === 'DIRECTOR' && auth.currentUser) {
        createdSchoolCode = makeCode('SCH').slice(4);
        const schoolRef = await addDoc(collection(db, 'schools'), {
          name: schoolName.trim(),
          code: createdSchoolCode,
          status: 'PENDING',
          inviteToken: makeCode('SCH'),
          directorId: auth.currentUser.uid,
          directorName: fullName,
          directorEmail: email,
          createdAt: serverTimestamp(),
        });
        schoolId = schoolRef.id;

        // Link the director's profile to the new school.
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          schoolId,
        });

        // ---- Bootstrap: if there is still no Super Admin on the platform,
        // promote this first director to Super Admin (approved) so the owner is
        // never locked out waiting for an admin that doesn't exist yet.
        const adminSnap = await getDocs(query(collection(db, 'users'), where('role', '==', 'SUPER_ADMIN')));
        if (adminSnap.empty) {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            role: 'SUPER_ADMIN',
            status: 'APPROVED',
          });
        }
      }

      await sendEmailVerification(auth.currentUser!);

      setSuccess('Account created! A verification link has been sent to your email.');
      setTimeout(() => navigate('/verify-email'), 1500);
    } catch (err: any) {
      const code = err?.code || err?.name || '';
      if (code === 'auth/email-already-in-use') {
        // Race: account was created between our pre-flight check and the write.
        setError('This email is already registered. Please log in or use “Forgot password” to reset it.');
      } else {
        setError(err?.message || 'Signup failed. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-8 relative overflow-hidden">
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-gold/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
      <form onSubmit={submit} className="bg-white rounded-3xl shadow-2xl border border-slate-100 p-8 w-full max-w-md space-y-4 relative">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-slate-200 p-1">
            <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Create an account</h1>
            <p className="text-sm text-slate-500">Choose how you'll use Palmschool.</p>
          </div>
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

        <div className="grid grid-cols-2 gap-3">
          <input required value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Surname"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input value={middleName} onChange={(e) => setMiddleName(e.target.value)} placeholder="Middle name (optional)"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        </div>

        {role === 'DIRECTOR' && (
          <>
            <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School name"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          </>
        )}

        {role === 'TEACHER' && (
          <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="School code (optional — ask your director)"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        {role === 'PARENT' && (
          <>
            <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="School code (e.g. SCH-ABC123)"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <p className="text-[11px] text-slate-400 -mt-1">Ask your child's school for its code — you can also sign up with an invite link
              {' '}<Link className="text-emerald-600 font-semibold underline" to="/parent/join">here</Link>.
            </p>
          </>
        )}

        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone number (e.g. 0801 234 5678)"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
        <p className="text-[11px] text-slate-400 -mt-1">Use 8+ characters with uppercase & lowercase letters, a number, and a special character (e.g. !@#$%).</p>

        <button disabled={busy} className="w-full btn-gold text-navy-950 disabled:opacity-50 font-bold py-3 rounded-xl text-sm shadow-lg gold-glow transition hover:-translate-y-0.5">
          {busy ? 'Creating account…' : 'Sign up'}
        </button>

        <p className="text-sm text-slate-500 text-center">
          Already have an account? <Link className="text-emerald-600 font-semibold" to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
