import { ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { School } from '../types';
import appLogo from '../assets/website-logo.jpg';

function usePortalLock() {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    getDoc(doc(db, 'settings', 'portal')).then((s) => {
      if (s.exists()) setLocked(!!s.data().locked);
    }).catch(() => {});
  }, []);
  return locked;
}

type NavItem = { label: string; to: string; active?: string };

const NAV: Record<string, NavItem[]> = {
  SUPER_ADMIN: [
    { label: 'Overview', to: '/admin', active: 'overview' },
    { label: 'Approvals', to: '/admin?tab=approvals', active: 'approvals' },
    { label: 'Partners', to: '/admin?tab=partners', active: 'partners' },
    { label: 'Payments', to: '/admin?tab=subscriptions', active: 'subscriptions' },
    { label: 'Schools', to: '/admin?tab=schools', active: 'schools' },
    { label: 'Administrators', to: '/admin?tab=administrators', active: 'administrators' },
    { label: 'My Profile', to: '/admin?tab=profile', active: 'profile' },
  ],
  ASSISTANT: [
    { label: 'Overview', to: '/assistant', active: 'overview' },
    { label: 'Approvals', to: '/assistant?tab=approvals', active: 'approvals' },
    { label: 'Schools', to: '/assistant?tab=schools', active: 'schools' },
  ],
  DIRECTOR: [
    { label: 'Dashboard', to: '/director', active: 'dashboard' },
    { label: 'Staff', to: '/director?tab=staff', active: 'staff' },
    { label: 'Classes', to: '/director?tab=classes', active: 'classes' },
    { label: 'Subjects', to: '/director?tab=subjects', active: 'subjects' },
    { label: 'Students', to: '/director?tab=students', active: 'students' },
    { label: 'Fees', to: '/director?tab=fees', active: 'fees' },
    { label: 'Terms', to: '/director?tab=terms', active: 'terms' },
    { label: 'Parents', to: '/director?tab=parents', active: 'parents' },
    { label: 'Reports', to: '/director?tab=reports', active: 'reports' },
    { label: 'Settings', to: '/director?tab=settings', active: 'settings' },
    { label: 'Subscription', to: '/director?tab=subscription', active: 'subscription' },
  ],
  TEACHER: [{ label: 'My Classes', to: '/teacher' }],
  FORM_MASTER: [{ label: 'My Class', to: '/formmaster' }],
  EXAM_OFFICER: [{ label: 'Result Broadsheet', to: '/examofficer' }],
  ADMIN_OFFICER: [{ label: 'Finance', to: '/adminofficer' }],
  PARTNER: [{ label: 'Dashboard', to: '/partner' }],
  PARENT: [{ label: 'My Children', to: '/parent' }],
};

export default function Layout({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [school, setSchool] = useState<School | null>(null);
  const portalLocked = usePortalLock();

  if (portalLocked && profile?.role !== 'SUPER_ADMIN') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full bg-slate-900 border border-amber-500/40 rounded-3xl p-8 shadow-2xl space-y-5">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-3xl border border-amber-500/40 animate-pulse">🛠️</div>
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold uppercase tracking-wider">Maintenance</span>
            <h1 className="text-xl font-extrabold text-white">We're making a few upgrades</h1>
            <p className="text-sm text-slate-400">The portal is temporarily locked for maintenance. Please check back shortly.</p>
          </div>
        </div>
      </div>
    );
  }

  const schoolId = profile?.schoolId || '';
  useEffect(() => {
    if (!schoolId) { setSchool(null); return; }
    getDoc(doc(db, 'schools', schoolId)).then((snap) => {
      if (snap.exists()) setSchool({ id: snap.id, ...snap.data() } as School);
    }).catch(() => {});
  }, [schoolId]);

  const items = profile ? NAV[profile.role] || [] : [];
  const activeTab = new URLSearchParams(location.search).get('tab') || (location.pathname === '/director' ? 'dashboard' : '');

  return (
    <div className="min-h-screen flex flex-col lg:flex-row royal-bg">
      <aside className="w-full lg:w-72 royal-sidebar text-slate-300 flex flex-col shrink-0 border-r border-gold/20 rounded-2xl lg:rounded-none lg:rounded-r-2xl overflow-hidden shadow-lg lg:sticky lg:top-0 lg:h-screen">
        {/* Platform logo mark */}
        <div className="p-4 border-b gold-divider bg-black/20 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl overflow-hidden bg-white border border-gold/40 p-0.5 shrink-0">
            <img src={appLogo} alt="School Manager" className="w-full h-full object-contain rounded-lg" />
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-black text-white leading-tight">School Manager</p>
            <p className="text-[10px] uppercase tracking-wider text-gold font-semibold">National Registry</p>
          </div>
        </div>

        {/* School / identity banner */}
        <div className="p-4 border-b gold-divider bg-black/20">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gold">
              {profile?.role === 'SUPER_ADMIN' ? 'Platform Management' : 'Active Institution'}
            </span>
            {school && profile?.role !== 'SUPER_ADMIN' && (
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                school.status === 'APPROVED' ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/60'
                : school.status === 'PENDING' ? 'bg-amber-950 text-amber-300 border border-amber-600/60'
                : 'bg-red-950 text-red-300 border border-red-600/60'
              }`}>
                {school.status}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            {profile?.role !== 'SUPER_ADMIN' && school?.logoUrl && (
              <div className="w-9 h-9 rounded-lg bg-black/40 border border-gold/40 p-0.5 shrink-0 overflow-hidden">
                <img src={school.logoUrl} alt={school.name} className="w-full h-full object-cover rounded-md" />
              </div>
            )}
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-white truncate">
                {profile?.role === 'SUPER_ADMIN' ? 'National School Registry' : (school?.name || 'School Dashboard')}
              </p>
              <p className="text-xs text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-gold inline-block" />
                <span className="font-semibold text-gold">{profile?.name}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {items.map((it) => {
            const isActive = (!it.active && location.pathname === it.to) || (location.pathname === '/admin' && it.active === activeTab) || (location.pathname === '/director' && it.active === activeTab);
            return (
              <Link key={it.to} to={it.to}
                className={`group flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                  isActive ? 'nav-active-gold text-white shadow-md shadow-black/30'
                  : 'text-slate-300 hover:bg-white/5 hover:text-slate-100'
                }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-gold' : 'bg-slate-500'}`} />
                {it.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-gold/20 space-y-2">
          <div className="px-2 py-2 text-xs text-slate-400">
            Logged in as <strong className="text-slate-200">{profile?.name}</strong>
            <span className="block text-[10px] mt-0.5 text-slate-500">{profile?.role.replace(/_/g, ' ')}</span>
          </div>
          <button
            onClick={toggleTheme}
            className="w-full text-left text-sm font-bold text-slate-300 bg-white/5 border border-white/10 px-3 py-2 rounded-xl hover:bg-white/10 transition flex items-center justify-between"
          >
            <span>{theme === 'dark' ? '☀️ Light mode' : '🌙 Dark mode'}</span>
            <span className="text-[10px] uppercase tracking-wider text-slate-500">{theme}</span>
          </button>
          <button
            onClick={async () => { await signOut(auth); navigate('/'); }}
            className="block w-full text-left text-sm font-bold text-gold bg-gold/10 border border-gold/40 px-3 py-2 rounded-xl hover:bg-gold/20 transition"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}
