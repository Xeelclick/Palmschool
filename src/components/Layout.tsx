import { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';

const NAV: Record<string, { label: string; to: string }[]> = {
  SUPER_ADMIN: [
    { label: 'Approvals', to: '/admin' },
    { label: 'Partners', to: '/admin?tab=partners' },
  ],
  DIRECTOR: [
    { label: 'Dashboard', to: '/director' },
    { label: 'Staff', to: '/director?tab=staff' },
    { label: 'Classes', to: '/director?tab=classes' },
    { label: 'Subscription', to: '/director?tab=subscription' },
  ],
  TEACHER: [{ label: 'My Classes', to: '/teacher' }],
  PARTNER: [{ label: 'Dashboard', to: '/partner' }],
  PARENT: [{ label: 'My Children', to: '/parent' }],
};

export default function Layout({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const items = profile ? NAV[profile.role] || [] : [];

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col p-4">
        <div className="text-lg font-extrabold mb-6 px-2">🎓 School Manager</div>
        <nav className="flex-1 space-y-1">
          {items.map((it) => (
            <Link key={it.to} to={it.to} className="block px-3 py-2 rounded-lg text-sm hover:bg-slate-800">
              {it.label}
            </Link>
          ))}
        </nav>
        <div className="px-2 py-2 text-xs text-slate-400">
          Logged in as <strong>{profile?.name}</strong> ({profile?.role})
        </div>
        <button
          onClick={async () => {
            await signOut(auth);
            navigate('/');
          }}
          className="mt-2 text-left text-sm text-slate-300 hover:text-white px-3 py-2 rounded-lg hover:bg-slate-800"
        >
          Log out
        </button>
      </aside>
      <main className="flex-1 p-8 bg-slate-50">{children}</main>
    </div>
  );
}
