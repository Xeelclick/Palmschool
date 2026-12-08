import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import appLogo from '../assets/website-logo.jpg';

export default function Login() {
  const { profile, googleSignIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      // Enforce email verification for email/password accounts: unverified
      // users are sent to the verify screen instead of the app.
      if (cred.user && !cred.user.emailVerified) {
        navigate('/verify-email');
        return;
      }
      // ProtectedRoute will decide where to go based on role/approval status.
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-sm space-y-4">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-slate-200 p-1">
            <img src={appLogo} alt="School Manager" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-extrabold">Welcome back</h1>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
          className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
        <div className="text-right -mt-1">
          <Link className="text-xs text-emerald-600 font-semibold hover:underline" to="/forgot-password">Forgot password?</Link>
        </div>
        <button disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-sm">
          {loading ? 'Signing in…' : 'Log in'}
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="flex-1 h-px bg-slate-200" /> OR <span className="flex-1 h-px bg-slate-200" />
        </div>

        <button
          type="button"
          onClick={async () => {
            try {
              await googleSignIn();
              navigate('/');
            } catch (err: any) {
              setError(err.message || 'Google sign-in failed.');
            }
          }}
          className="w-full bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-3 rounded-xl text-sm"
        >
          Continue with Google
        </button>

        <p className="text-sm text-slate-500 text-center">
          No account? <Link className="text-emerald-600 font-semibold" to="/signup">Register</Link>
        </p>
      </form>
    </div>
  );
}
