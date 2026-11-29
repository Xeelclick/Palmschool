import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sendEmailVerification, reload, User } from 'firebase/auth';
import { useAuth } from '../context/AuthContext';

export default function VerifyEmail() {
  const { user } = useAuth();
  const [sent, setSent] = useState(false);
  const [verified, setVerified] = useState<boolean | null>(null);

  const resend = async () => {
    if (!user) return;
    await sendEmailVerification(user);
    setSent(true);
  };

  const check = async () => {
    if (!user) return;
    await reload(user as User);
    setVerified((user as any).emailVerified);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md text-center space-y-4">
        <div className="text-4xl">📧</div>
        <h1 className="text-xl font-extrabold">Verify your email</h1>
        <p className="text-sm text-slate-600">
          A verification link has been sent to your inbox. Click it to confirm your email,
          then the admin will review & approve your account.
        </p>
        {sent && <p className="text-sm text-emerald-600">✅ Verification email re-sent.</p>}
        <div className="flex gap-3 justify-center">
          <button onClick={resend} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold">Resend link</button>
          <button onClick={check} className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold">I've verified</button>
        </div>
        {verified === true && <p className="text-sm text-emerald-700 font-semibold">Email verified! Awaiting admin approval.</p>}
        {verified === false && <p className="text-sm text-slate-500">Not verified yet — check your inbox (and spam folder).</p>}
        <Link className="block text-sm text-emerald-600 font-semibold" to="/pending-approval">Check approval status</Link>
      </div>
    </div>
  );
}
