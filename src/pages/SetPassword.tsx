import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';

/**
 * Shown when a user is signed in with a temporary password (e.g. created
 * manually by a Super Admin). Forces them to set their own password via a
 * secure emailed reset link before entering the app.
 */
export default function SetPassword() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!user) return <Navigate to="/login" replace />;

  useEffect(() => {
    if (profile && !profile.tempPassword) navigate('/', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const sendReset = async () => {
    setBusy(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, user.email!);
      setSent(true);
    } catch (err: any) {
      setError(err.message || 'Could not send the reset email.');
    } finally {
      setBusy(false);
    }
  };

  const done = async () => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), { tempPassword: false });
    } catch {
      // Even if the flag update fails, let them through — the emailed reset is
      // the security net.
    }
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 space-y-5 border border-slate-100">
        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-[11px] font-bold uppercase tracking-wider">Security</span>
          <h1 className="text-2xl font-extrabold text-slate-900">Reset your password</h1>
          <p className="text-sm text-slate-500">
            You're signed in with a temporary password. For your security, please set your own password using a secure emailed link.
          </p>
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{error}</p>}

        {!sent ? (
          <button
            onClick={sendReset}
            disabled={busy}
            className="w-full btn-gold text-navy-950 disabled:opacity-50 font-bold py-3 rounded-xl text-sm shadow-lg transition hover:-translate-y-0.5"
          >
            {busy ? 'Sending…' : 'Email me a password reset link'}
          </button>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              ✅ Check your inbox — we've just emailed a secure reset link to <strong>{user.email}</strong>. Click it to set your new password.
            </p>
            <button onClick={sendReset} disabled={busy} className="w-full text-sm text-slate-500 underline disabled:opacity-50">
              {busy ? 'Sending…' : "Didn't get it? Resend"}
            </button>
            <button onClick={done} disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
              I've set my new password — continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
