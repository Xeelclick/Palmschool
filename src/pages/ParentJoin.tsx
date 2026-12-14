import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { collection, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { School } from '../types';
import PasswordInput from '../components/PasswordInput';

type Mode = 'link' | 'code';

/** Parent registration: redeem a per-parent invite link OR join with a
 *  school code. Either way the parent is attached to the school and their
 *  portal picks up all children registered under their email. */
export default function ParentJoin() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialToken = params.get('token') || '';
  const { createUser, profile } = useAuth();

  const [mode, setMode] = useState<Mode>(initialToken ? 'link' : 'code');
  const [justCreated, setJustCreated] = useState(false);

  // ---- invite link mode ----
  const [inviteToken, setInviteToken] = useState(initialToken);
  const [invite, setInvite] = useState<null | { id: string; schoolId: string; parentEmail: string }>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(Boolean(initialToken));

  // ---- school code mode ----
  const [code, setCode] = useState('');
  const [codeSchool, setCodeSchool] = useState<School | null>(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const [codeError, setCodeError] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // After account creation, wait for the new profile to load before sending the
  // parent to the email-verification step (avoids a stale redirect race).
  useEffect(() => {
    if (justCreated && profile) navigate('/verify-email');
  }, [justCreated, profile, navigate]);

  // Load the invite when a token/link is present.
  useEffect(() => {
    if (!inviteToken) {
      setLoading(false);
      setInvite(null);
      setSchool(null);
      return;
    }
    (async () => {
      setLoading(true);
      const q = query(collection(db, 'parentInvites'), where('token', '==', inviteToken.trim()));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const data = snap.docs[0].data() as { schoolId: string; parentEmail: string };
        setInvite({ id: snap.docs[0].id, ...data });
        const s = await getDoc(doc(db, 'schools', data.schoolId));
        if (s.exists()) setSchool({ id: s.id, ...s.data() } as School);
      } else {
        setInvite(null);
        setSchool(null);
      }
      setLoading(false);
    })();
  }, [inviteToken]);

  const checkCode = async () => {
    const c = code.trim();
    if (!c) { setCodeError('Enter your school code.'); return; }
    setCodeChecking(true);
    setCodeError('');
    try {
      // Accept either the school's short code or its full invite token.
      const q1 = query(collection(db, 'schools'), where('code', '==', c));
      const q2 = query(collection(db, 'schools'), where('inviteToken', '==', c));
      const [s1, s2] = await Promise.all([getDocs(q1), getDocs(q2)]);
      const snap = !s1.empty ? s1 : s2;
      if (snap.empty) {
        setCodeSchool(null);
        setCodeError('No school found with that code. Check it and try again.');
        return;
      }
      const d = snap.docs[0];
      setCodeSchool({ id: d.id, name: d.data().name } as School);
    } finally {
      setCodeChecking(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const email = String(fd.get('email') || '').trim().toLowerCase();
    const password = String(fd.get('password') || '');
    const name = String(fd.get('name') || '').trim();
    const phone = String(fd.get('phone') || '');

    let schoolId = '';
    let schoolName = '';

    if (mode === 'link') {
      if (!invite) {
        setError(inviteToken ? 'This invite link is not valid.' : 'Enter a valid invite link.');
        return;
      }
      if (email !== invite.parentEmail.toLowerCase()) {
        setError(`Please register with the email the school used for your child (${invite.parentEmail}).`);
        return;
      }
      schoolId = invite.schoolId;
      schoolName = school?.name || '';
    } else {
      if (!codeSchool) { setError('Find your school with your code first.'); return; }
      schoolId = codeSchool.id;
      schoolName = codeSchool.name;
    }

    setBusy(true);
    try {
      await createUser({ email, password, name, phone, role: 'PARENT', schoolId, schoolName });
      await sendEmailVerification(auth.currentUser!).catch(() => {});
      setJustCreated(true);
    } catch (err: any) {
      setError(err.message || 'Signup failed.');
    } finally {
      setBusy(false);
    }
  };

  const showForm = mode === 'link' ? (!loading && !!invite) : !!codeSchool;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Register as a parent</h1>
          <p className="text-sm text-slate-500">Join to view your children's progress — across all their schools.</p>
        </div>

        {/* Mode switcher */}
        <div className="grid grid-cols-2 gap-2 text-sm">
          <button type="button" onClick={() => setMode('code')}
            className={`py-2 rounded-xl font-bold transition ${mode === 'code' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            School code
          </button>
          <button type="button" onClick={() => setMode('link')}
            className={`py-2 rounded-xl font-bold transition ${mode === 'link' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            Invite link
          </button>
        </div>

        {mode === 'link' ? (
          <div className="space-y-3">
            <input value={inviteToken} onChange={(e) => setInviteToken(e.target.value)}
              placeholder="Paste your invite link or token"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            {loading && <p className="text-sm text-slate-400">Checking invite…</p>}
            {!loading && invite && (
              <div className="text-sm bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                {school && <p><span className="font-semibold">{school.name}</span></p>}
                <p>Register with the email the school saved for your child: <strong>{invite.parentEmail}</strong></p>
              </div>
            )}
            {!loading && inviteToken && !invite && (
              <p className="text-sm text-red-600">This invite link is not valid. Please ask your school for a new one.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <input value={code} onChange={(e) => setCode(e.target.value)} disabled={codeChecking}
              placeholder="Enter your school code"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <button type="button" onClick={checkCode} disabled={codeChecking}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-xl py-2 text-sm font-bold disabled:opacity-50 transition">
              {codeChecking ? 'Checking…' : 'Find my school'}
            </button>
            {codeError && <p className="text-sm text-red-600">{codeError}</p>}
            {codeSchool && (
              <p className="text-sm bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-2">
                ✅ {codeSchool.name}
              </p>
            )}
          </div>
        )}

        {showForm && (
          <form onSubmit={submit} className="space-y-3 pt-1">
            <input name="name" required placeholder="Your full name"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <input name="email" type="email" required placeholder="Email"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <PasswordInput name="password" required minLength={6} placeholder="Create password (min 6)" />
            <input name="phone" placeholder="Phone (optional)"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm transition">
              {busy ? 'Creating account…' : 'Create parent account'}
            </button>
          </form>
        )}

        {mode === 'code' && !codeSchool && (
          <p className="text-xs text-slate-400 text-center">
            Enter your school code above to continue — or switch to invite-link mode if the school sent you a link.
          </p>
        )}
      </div>
    </div>
  );
}
