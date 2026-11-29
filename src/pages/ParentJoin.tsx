import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { sendEmailVerification } from 'firebase/auth';
import { collection, query, where, getDocs, getDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { School } from '../types';

/** Redeems a parent invite link and creates the parent account. */
export default function ParentJoin() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { createUser, profile } = useAuth();
  const [justCreated, setJustCreated] = useState(false);

  // Wait for the new profile to load before navigating (avoids the
  // /complete-profile bounce in ProtectedRoute).
  useEffect(() => {
    if (justCreated && profile) navigate('/parent');
  }, [justCreated, profile, navigate]);

  const [invite, setInvite] = useState<null | { id: string; schoolId: string; parentEmail: string }>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    (async () => {
      const q = query(collection(db, 'parentInvites'), where('token', '==', token));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const data = snap.docs[0].data() as { schoolId: string; parentEmail: string };
        setInvite({ id: snap.docs[0].id, ...data });
        const s = await getDoc(doc(db, 'schools', data.schoolId));
        if (s.exists()) setSchool({ id: s.id, ...s.data() } as School);
      }
      setLoading(false);
    })();
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invite) return;
    const fd = new FormData(e.currentTarget as HTMLFormElement);
    const email = String(fd.get('email') || '').trim().toLowerCase();
    if (email !== invite.parentEmail.toLowerCase()) {
      setError(`Please register with the email the school used for your child (${invite.parentEmail}).`);
      return;
    }
    setError('');
    setBusy(true);
    try {
      await createUser({
        email,
        password: String(fd.get('password') || ''),
        name: String(fd.get('name') || '').trim(),
        phone: String(fd.get('phone') || ''),
        role: 'PARENT',
        schoolId: invite.schoolId,
        schoolName: school?.name || '',
      });
      await sendEmailVerification(auth.currentUser!).catch(() => {});
      setJustCreated(true);
    } catch (err: any) {
      setError(err.message || 'Signup failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading invite…</div>;

  if (!invite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center">
          <h1 className="text-xl font-bold">Invalid invite link</h1>
          <p className="text-sm text-slate-500 mt-2">This parent invitation link is not valid. Please ask your child's school for a new link.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Parent registration</h1>
          <p className="text-sm text-slate-500">
            {school ? <><span className="font-semibold">{school.name}</span> · join to view your children's progress</> : 'Join your child\'s school portal'}
          </p>
        </div>

        <div className="text-sm bg-slate-50 border border-slate-200 rounded-lg p-3">
          Register with the email the school saved for your child: <strong>{invite.parentEmail}</strong>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <input name="name" required placeholder="Your full name" className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm" />
        <input name="email" type="email" required placeholder="Email (must match child's record)" className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm" />
        <input name="password" type="password" required minLength={6} placeholder="Create password (min 6)" className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm" />
        <input name="phone" placeholder="Phone (optional)" className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm" />

        <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
          {busy ? 'Creating account…' : 'Create parent account'}
        </button>
      </form>
    </div>
  );
}
