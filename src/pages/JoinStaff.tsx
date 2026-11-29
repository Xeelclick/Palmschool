import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';

/** Staff/teacher registration via a director's school invitation link. */
export default function JoinStaff() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { createUser } = useAuth();

  const token = params.get('school') || '';
  const [school, setSchool] = useState<{ id: string; name: string } | null>(null);
  const [loadingSchool, setLoadingSchool] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!token) {
        setLoadingSchool(false);
        return;
      }
      const q = query(collection(db, 'schools'), where('inviteToken', '==', token));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        setSchool({ id: d.id, name: d.data().name });
      }
      setLoadingSchool(false);
    })();
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) {
      setError('Invalid invitation link.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await createUser({
        email, password, name, phone,
        role: 'TEACHER',
        schoolId: school.id,
        schoolName: school.name,
      });
      navigate('/verify-email');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loadingSchool) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading invitation…</div>;

  if (!school) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md text-center">
          <h1 className="text-lg font-bold">Invalid invitation link</h1>
          <p className="text-sm text-slate-500 mt-2">Please ask your director for the correct staff invitation link.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-2xl font-extrabold">Join {school.name}</h1>
          <p className="text-sm text-slate-500">Register as staff. Your director will approve & assign your duties.</p>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
          {busy ? 'Registering…' : 'Create account'}
        </button>
      </form>
    </div>
  );
}
