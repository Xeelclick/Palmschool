import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { signInWithEmailAndPassword, signInWithPopup, signOut, linkWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, getDocs, query, where, collection } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useSiteBrand } from '../context/SiteBrandContext';
import PasswordInput from '../components/PasswordInput';
import appLogo from '../assets/website-logo.jpg';
import { ShieldCheck, Sparkles } from 'lucide-react';

const LOGIN_IMG = 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1200&q=80&auto=format&fit=crop';

export default function Login() {
  const { profile, googleSignIn } = useAuth();
  const { logoUrl: siteLogoUrl } = useSiteBrand();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingLink, setPendingLink] = useState<{ email: string; googleCred: any } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const googleProvider = new GoogleAuthProvider();

  const dashboardPath = (role?: string) =>
    role === 'SUPER_ADMIN' ? '/admin'
    : role === 'ASSISTANT' ? '/assistant'
    : role === 'DIRECTOR' ? '/director'
    : role === 'TEACHER' ? '/teacher'
    : role === 'ADMIN_OFFICER' ? '/admin-officer'
    : role === 'EXAM_OFFICER' ? '/exam-officer'
    : role === 'FORM_MASTER' ? '/form-master'
    : role === 'PARENT' ? '/parent'
    : role === 'PARTNER' ? '/partner'
    : '';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      // Enforce email verification for email/password accounts: unverified
      // users are sent to the verify screen instead of the app.
      if (cred.user && !cred.user.emailVerified) {
        navigate('/verify-email');
        return;
      }
      // Route immediately to the right destination for this account.
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      const p = snap.exists() ? (snap.data() as any) : null;
      if (!p) { navigate('/signup'); return; }
      if (p.status !== 'APPROVED') { navigate('/pending-approval'); return; }
      navigate(dashboardPath(p.role) || '/');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('Incorrect email or password. Double-check your details, or use “Forgot password” to reset.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else {
        setError(err?.message || 'Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-950">
      {/* Left — cinematic brand panel */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden">
        <img src={LOGIN_IMG} alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-slate-950/20" />
        <div className="relative z-10 flex flex-col justify-between p-10 h-full">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-white/20 p-0.5 shadow-lg">
              <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
            </span>
            <span className="text-lg font-extrabold text-white">School <span className="text-gold">Manager</span></span>
          </div>
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur border border-white/15 text-gold text-xs font-semibold">
              <Sparkles size={14} /> Nigerian Schools Management System
            </div>
            <h2 className="text-4xl font-black text-white leading-tight">
              Run your school like<br /> <span className="gold-gradient-text">a modern institution.</span>
            </h2>
            <p className="text-slate-300 text-sm max-w-sm leading-relaxed">
              Attendance, scores, report cards, fees, and parent access — all in one secure portal.
            </p>
            <div className="flex items-center gap-2 text-slate-400 text-xs">
              <ShieldCheck size={16} className="text-gold" /> Secure role-based access
            </div>
          </div>
        </div>
      </div>

      {/* Right — login form */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <form onSubmit={submit} className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-sm space-y-4 border border-slate-100">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border border-slate-200 p-1 shadow-md">
              <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Welcome back</h1>
            <p className="text-sm text-slate-500">Log in to continue to your dashboard</p>
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-2">{error}</p>}
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
            className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-gold/60 focus:border-gold transition" />
          <PasswordInput required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          <div className="text-right -mt-1">
            <Link className="text-xs text-gold font-semibold hover:underline" to="/forgot-password">Forgot password?</Link>
          </div>
          <button disabled={loading} className="w-full btn-gold text-navy-950 disabled:opacity-50 font-bold py-3 rounded-xl text-sm shadow-lg gold-glow transition hover:-translate-y-0.5">
            {loading ? 'Signing in…' : 'Log in'}
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="flex-1 h-px bg-slate-200" /> OR <span className="flex-1 h-px bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={async () => {
              setError('');
              try {
                const result = await signInWithPopup(auth, googleProvider);
                const gCred = GoogleAuthProvider.credentialFromResult(result);
                const gUser = result.user;
                const uid = gUser.uid;
                // If this Google identity already has a profile, route normally.
                const snap = await getDoc(doc(db, 'users', uid));
                if (snap.exists()) {
                  const p = snap.data() as any;
                  if (p.status !== 'APPROVED') { navigate('/pending-approval'); return; }
                  navigate(dashboardPath(p.role) || '/');
                  return;
                }
                // No profile for this Google uid. Check whether an existing account
                // (e.g. a staff/admin account created by the super admin) already
                // uses this email. If so, offer to LINK this Google identity to it
                // so the user can sign in with Google too.
                if (gUser.email) {
                  const q = query(collection(db, 'users'), where('email', '==', gUser.email));
                  const es = await getDocs(q);
                  if (!es.empty) {
                    setPendingLink({ email: gUser.email, googleCred: gCred });
                    return;
                  }
                }
                // Genuinely new email user. Route them to the registration form so
                // they complete the standard form → verify → approval flow.
                await signOut(auth);
                navigate('/signup');
              } catch (err: any) {
                if (err?.code === 'auth/popup-closed-by-user') return;
                setError(err?.message || 'Google sign-in failed.');
              }
            }}
            className="w-full bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold py-3 rounded-xl text-sm transition"
          >
            Continue with Google
          </button>

          {pendingLink && (
            <div className="border border-amber-300 bg-amber-50 rounded-xl p-3 space-y-2 text-sm">
              <p className="text-amber-800 font-semibold">📎 An account already exists for <span>{pendingLink.email}</span>.</p>
              <p className="text-amber-700">Enter its password to link Google sign-in to it.</p>
              <input type="password" value={linkPassword} disabled={linkBusy}
                onChange={(e) => setLinkPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                placeholder="Password"
                className="w-full border border-amber-300 rounded-xl px-4 py-2 text-sm" />
              <div className="flex gap-2">
                <button type="button" disabled={linkBusy}
                  onClick={async () => {
                    setLinkBusy(true); setError('');
                    try {
                      if (!pendingLink) return;
                      // Leave the brand-new Google account first.
                      await signOut(auth);
                      // Sign into the existing account, then attach the Google identity.
                      const existingCred = await signInWithEmailAndPassword(auth, pendingLink.email, linkPassword);
                      if (pendingLink.googleCred) {
                        await linkWithCredential(existingCred.user, pendingLink.googleCred);
                      }
                      const email = pendingLink.email;
                      setPendingLink(null); setLinkPassword('');
                      const snap = await getDoc(doc(db, 'users', existingCred.user.uid));
                      const p = snap.exists() ? (snap.data() as any) : null;
                      if (!p) { navigate('/signup'); return; }
                      if (p.status !== 'APPROVED') { navigate('/pending-approval'); return; }
                      navigate(dashboardPath(p.role) || '/');
                    } catch (err: any) {
                      if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
                        setError('Incorrect password for that account.');
                      } else {
                        setError(err?.message || 'Could not link Google account.');
                      }
                    } finally { setLinkBusy(false); }
                  }}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-white font-bold py-2 rounded-lg text-sm transition">
                  {linkBusy ? 'Linking…' : 'Link Google'}
                </button>
                <button type="button" disabled={linkBusy}
                  onClick={async () => { setPendingLink(null); setLinkPassword(''); await signOut(auth).catch(() => {}); }}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-slate-600 text-sm">Cancel</button>
              </div>
            </div>
          )}

          <p className="text-sm text-slate-500 text-center">
            No account? <Link className="text-gold font-semibold" to="/signup">Register</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
