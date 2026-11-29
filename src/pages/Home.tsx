import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user, profile } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="max-w-6xl mx-auto flex items-center justify-between p-6">
        <span className="text-xl font-extrabold">🎓 School Manager</span>
        <div className="flex gap-3">
          {user ? (
            <Link to={profile?.role === 'SUPER_ADMIN' ? '/admin' : profile?.role === 'DIRECTOR' ? '/director' : profile?.role === 'TEACHER' ? '/teacher' : profile?.role === 'PARENT' ? '/parent' : '/partner'} className="px-4 py-2 bg-emerald-600 rounded-xl text-sm font-bold">
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm font-bold">Log in</Link>
              <Link to="/signup" className="px-4 py-2 bg-emerald-600 rounded-xl text-sm font-bold">Register</Link>
            </>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-20 text-center space-y-6">
        <h1 className="text-4xl sm:text-6xl font-black tracking-tight">
          Smarter Schools. <span className="text-emerald-400">Brighter Futures.</span>
        </h1>
        <p className="text-slate-300 max-w-2xl mx-auto text-lg">
          The all-in-one management portal for Nigerian schools — student records,
          staff & classes, attendance, CA/Exam scores, report cards, and partner
          referral commissions.
        </p>
        <div className="flex justify-center gap-4 pt-4">
          <Link to="/signup" className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-sm font-bold shadow-xl shadow-emerald-600/30">
            Get Started Free
          </Link>
          <Link to="/login" className="px-8 py-4 bg-slate-900 border border-slate-800 rounded-2xl text-sm font-bold">
            Access Portal
          </Link>
        </div>
      </main>
    </div>
  );
}
