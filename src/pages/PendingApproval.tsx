import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function PendingApproval() {
  const { profile } = useAuth();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 w-full max-w-md text-center space-y-4">
        <div className="text-4xl">⏳</div>
        <h1 className="text-xl font-extrabold">Account pending approval</h1>
        <p className="text-sm text-slate-600">
          Your account status is{' '}
          <strong className="text-amber-600">{profile?.status || 'PENDING'}</strong>.{' '}
          The admin will review and approve it. Once approved, you'll receive a welcome
          email and instant access.
        </p>
        <Link className="block text-sm text-emerald-600 font-semibold" to="/">Back to home</Link>
      </div>
    </div>
  );
}
