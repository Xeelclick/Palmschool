import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';

/**
 * BackLogoutGuard
 * When a signed-in user presses the browser back button while inside their
 * dashboard, we show a Yes/No dialog: confirm they want to log out. The
 * popstate listener is the trigger, and it keeps the user on the current
 * page (via a history sentinel) so they don't accidentally leave.
 *
 * Rendered once inside <Layout>, so it covers every authenticated dashboard.
 */
export default function BackLogoutGuard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!user) return;
    // Add a sentinel history entry so a "back" press surfaces here rather than
    // navigating away from the dashboard.
    window.history.pushState({ guard: true }, '', window.location.href);

    const onPopState = () => {
      // The back/forward landed on our sentinel: re-trap so the user stays put.
      window.history.pushState({ guard: true }, '', window.location.href);
      setShowConfirm(true);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [user]);

  const handleLogout = async () => {
    if (confirming) return;
    setConfirming(true);
    await signOut(auth).catch(() => {});
    navigate('/');
  };

  if (!showConfirm) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-3xl">
          👋
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-lg font-extrabold text-slate-900">Log out?</h2>
          <p className="text-sm text-slate-500">
            You pressed the back button. Do you want to log out of your account?
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setShowConfirm(false)}
            disabled={confirming}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition disabled:opacity-50"
          >
            No
          </button>
          <button
            onClick={handleLogout}
            disabled={confirming}
            className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-500 transition disabled:opacity-50"
          >
            {confirming ? 'Logging out…' : 'Yes, log out'}
          </button>
        </div>
      </div>
    </div>
  );
}
