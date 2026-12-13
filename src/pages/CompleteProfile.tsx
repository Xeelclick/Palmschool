import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDoc, collection, query, where, getDocs, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getReferralCode } from '../lib/referral';
import { Role } from '../types';

/** Used after Google sign-in: choose role ( + school) to complete your profile. */
function makeCode(prefix: string) {
  const tail = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

export default function CompleteProfile() {
  const navigate = useNavigate();
  const { completeProfile, profile } = useAuth();

  const [role, setRole] = useState<Role>('DIRECTOR');
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const referral = getReferralCode();

  // Wait for the newly-written profile to load into context before leaving.
  // Navigating immediately would race ProtectedRoute, which still sees a null
  // profile and bounces back to /complete-profile (never getting past this step).
  useEffect(() => {
    if (!justSaved) return;
    if (!profile) return;
    navigate(profile.status === 'APPROVED' && profile.role === 'PARENT' ? '/parent' : '/pending-approval');
  }, [justSaved, profile, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      let schoolId = '';
      let schoolCode = '';

      if (role === 'DIRECTOR') {
        if (!schoolName.trim()) throw new Error('Enter your school name.');
        // A director creates their school (they are already signed in here),
        // declaring themselves the director so the Firestore create rule is met.
        if (auth.currentUser) {
          schoolCode = makeCode('SCH').slice(4);
          const schoolRef = await addDoc(collection(db, 'schools'), {
            name: schoolName.trim(),
            code: schoolCode,
            status: 'PENDING',
            inviteToken: makeCode('SCH'),
            studentCount: 0,
            directorId: auth.currentUser.uid,
            directorName: auth.currentUser.displayName || auth.currentUser.email || 'Director',
            directorEmail: auth.currentUser.email || '',
            createdAt: serverTimestamp(),
          });
          schoolId = schoolRef.id;
        }
      } else {
        // Staff or parent: resolve the school by invite code so they're attached.
        if (!schoolCode.trim()) throw new Error('Enter your school invite code to join your school.');
        const q = query(collection(db, 'schools'), where('code', '==', schoolCode.trim()));
        const snap = await getDocs(q);
        if (snap.empty) throw new Error('No school found with that invite code.');
        schoolId = snap.docs[0].id;
      }

      await completeProfile({
        role,
        schoolName: role === 'DIRECTOR' ? schoolName.trim() : '',
        referredBy: referral || '',
        schoolId,
        schoolCode: role === 'DIRECTOR' ? '' : schoolCode.trim(),
      });

      // Do NOT navigate here. The effect above waits for the profile to load
      // into context, then routes to the correct destination.
      setJustSaved(true);
    } catch (err: any) {
      setError(err.message || 'Could not complete profile.');
      setJustSaved(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">One more step</h1>
          <p className="text-sm text-slate-500">You signed in with Google. Choose your role to finish setting up your account.</p>
        </div>

        {referral && (
          <p className="text-sm bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-2">
            🎁 Invited by partner (code <strong>{referral}</strong>)
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setRole('DIRECTOR')}
            className={`border rounded-xl px-3 py-3 text-sm font-bold ${role === 'DIRECTOR' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500'}`}>
            🏫 School Director
          </button>
          <button type="button" onClick={() => setRole('TEACHER')}
            className={`border rounded-xl px-3 py-3 text-sm font-bold ${role === 'TEACHER' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500'}`}>
            👩‍🏫 Staff / Teacher
          </button>
          <button type="button" onClick={() => setRole('PARENT')}
            className={`border rounded-xl px-3 py-3 text-sm font-bold ${role === 'PARENT' ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-500'}`}>
            👨‍👩‍👧 Parent
          </button>
        </div>

        {(role === 'TEACHER' || role === 'PARENT') && (
          <input value={schoolCode} onChange={(e) => setSchoolCode(e.target.value)} placeholder="School invite code (from your director)"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        {role === 'DIRECTOR' && (
          <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School name"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        )}

        <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
          {busy ? 'Saving…' : 'Finish setup'}
        </button>
      </form>
    </div>
  );
}
