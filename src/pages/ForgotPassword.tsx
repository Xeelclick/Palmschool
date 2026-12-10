import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import { useSiteBrand } from '../context/SiteBrandContext';
import appLogo from '../assets/website-logo.jpg';

export default function ForgotPassword() {
  const { logoUrl: siteLogoUrl } = useSiteBrand();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setSent(true);
    } catch (err: any) {
      const msg = err.message || 'Failed to send reset email.';
      // Firebase error "user-not-found" would reveal account existence; we show
      // a generic success message either way for privacy/security.
      setSent(true);
      console.warn(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-sm space-y-4">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-slate-200 p-1">
            <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">Reset password</h1>
          </div>
        </div>
        <p className="text-sm text-slate-500">
          Enter your account email and we'll send you a secure link to set a new password.
        </p>

        {sent ? (
          <div className="space-y-4">
            <p className="text-sm bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg p-3">
              ✅ If an account exists for <strong>{email}</strong>, a password reset link has been sent. Check your inbox (and spam folder).
            </p>
            <Link to="/login" className="block w-full text-center bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-xl text-sm">
              Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error && <p className="text-sm text-red-600">{error}</p>}
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
              className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            <button disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
            <p className="text-sm text-slate-500 text-center">
              Remembered it? <Link className="text-emerald-600 font-semibold" to="/login">Log in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
