import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { addDoc, collection, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getReferralCode } from '../lib/referral';
import { query, where, getDocs } from 'firebase/firestore';
import PasswordInput from '../components/PasswordInput';
import { useSiteBrand } from '../context/SiteBrandContext';
import appLogo from '../assets/website-logo.jpg';
import { computeSubscription, formatNaira } from '../lib/fee';

function makeCode(prefix: string) {
  const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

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

  const [role, setRole] = useState<SignupRole>('DIRECTOR');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [studentCount, setStudentCount] = useState('');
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
    if (role === 'DIRECTOR' && !schoolName.trim()) { setError('Enter your school name.'); return; }
    if (role === 'DIRECTOR') {
      const n = Math.floor(Number(studentCount) || 0);
      if (n <= 0) { setError('Enter how many students you will be managing.'); return; }
    }

    setBusy(true);
    try {
      let schoolId = '';
      let createdSchoolCode = '';

      if (role === 'TEACHER' && schoolCode.trim()) {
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
        email, password, name, phone,
        role,
        schoolName: role === 'DIRECTOR' ? schoolName.trim() : '',
        schoolCode: role === 'DIRECTOR' ? (createdSchoolCode || '') : role === 'TEACHER' ? schoolCode.trim() : '',
        schoolId: role === 'DIRECTOR' ? '' : schoolId,
        referredBy: referralCode || '',
        referralCode: '',
      });

      // 2) A director creates their school now (signed in), declaring themselves
      //    the director so the Firestore create rule is satisfied.
      if (role === 'DIRECTOR' && auth.currentUser) {
        createdSchoolCode = makeCode('SCH').slice(4);
        const declaredStudents = Math.floor(Number(studentCount) || 0);
        const schoolRef = await addDoc(collection(db, 'schools'), {
          name: schoolName.trim(),
          code: createdSchoolCode,
          status: 'PENDING',
          inviteToken: makeCode('SCH'),
          studentCount: 0,
          paidCapacity: 0,            // granted only after admin approves the first payment
          declaredStudents,           // how many the director plans to manage
          directorId: auth.currentUser.uid,
          directorName: name,
          directorEmail: email,
          createdAt: serverTimestamp(),
        });
        schoolId = schoolRef.id;

        // Link the director's profile to the new school.
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          schoolId,
        });

        // Auto-create the initial subscription for the declared student count
        // so the admin sees the first payment awaiting approval.
        const fee = computeSubscription(declaredStudents);
        // Resolve the referring partner (if the director was referred by one).
        let partnerId = '';
        if (referralCode) {
          const partnerQuery = query(collection(db, 'users'), where('referralCode', '==', referralCode));
          const partnerSnap = await getDocs(partnerQuery);
          if (!partnerSnap.empty) partnerId = partnerSnap.docs[0].id;
        }
        await addDoc(collection(db, 'subscriptions'), {
          schoolId,
          partnerId,
          term: 'First Term',
          session: '2025/2026',
          studentCount: declaredStudents,
          pricePerHead: fee.pricePerHead,
          amountDue: fee.amountDue,
          amountPaid: 0,
          status: 'PENDING',
          createdAt: serverTimestamp(),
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

        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />

        {role === 'DIRECTOR' && (
          <>
            <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School name"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <div className="border border-slate-200 rounded-xl p-3 space-y-2">
              <label className="block text-sm font-medium text-slate-700">How many students will you manage?</label>
              <input
                type="number" min={1} required
                value={studentCount}
                onChange={(e) => setStudentCount(e.target.value)}
                placeholder="e.g. 200"
                className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Termly subscription fee</span>
                  <span className="font-bold text-emerald-700">{formatNaira(computeSubscription(studentCount).amountDue)}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">₦100 per student per term. Your school can enroll students up to the paid number.</p>
              </div>
            </div>
          </>
        )}

        {role === 'TEACHER' && (
          <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="School code (optional — ask your director)"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)"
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
