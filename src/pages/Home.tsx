import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user, profile, claimSuperAdmin } = useAuth();
  const navigate = useNavigate();

  // Auto-redirect signed-in, APPROVED users straight to their role dashboard
  // (admin lands on /admin), so they don't have to click through the landing page.
  // Exception: the owner (xeelclick@gmail.com) stays on Home until they claim the
  // Super Admin banner — after claiming, profile.role becomes SUPER_ADMIN and we redirect.
  useEffect(() => {
    if (user && profile && profile.status === 'APPROVED') {
      const adminNeedsClaim = isAdminEmail && profile.role !== 'SUPER_ADMIN';
      if (!adminNeedsClaim) {
        navigate(dashboardPath, { replace: true });
      }
    }
  }, [user, profile]);

  const isAdminEmail = user?.email?.toLowerCase() === 'xeelclick@gmail.com';
  const isAdmin = profile?.role === 'SUPER_ADMIN';
  const [claiming, setClaiming] = useState(false);
  const [claimedMsg, setClaimedMsg] = useState('');

  const claimAdmin = async () => {
    setClaiming(true);
    setClaimedMsg('');
    try {
      await claimSuperAdmin();
      setClaimedMsg('You are now the Super Admin. Go to dashboard.');
    } catch (e: any) {
      setClaimedMsg(e.message || 'Failed to claim admin.');
    } finally {
      setClaiming(false);
    }
  };

  const dashboardPath = profile?.role === 'SUPER_ADMIN' ? '/admin'
    : profile?.role === 'ASSISTANT' ? '/assistant'
    : profile?.role === 'DIRECTOR' ? '/director'
    : profile?.role === 'TEACHER' ? '/teacher'
    : profile?.role === 'PARENT' ? '/parent'
    : '/partner';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-900">
        <div className="max-w-6xl mx-auto flex items-center justify-between p-5">
          <span className="text-xl font-extrabold tracking-tight">🎓 School Manager</span>
          <div className="flex gap-3">
            {user ? (
              <Link to={dashboardPath} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-bold">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="px-4 py-2 bg-slate-900 border border-slate-800 rounded-xl text-sm font-bold">Log in</Link>
                <Link to="/signup" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-bold">Register</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {user && isAdminEmail && !isAdmin && (
        <div className="max-w-6xl mx-auto px-4 pt-6">
          <div className="flex flex-wrap items-center gap-3 bg-emerald-950 border border-emerald-700/50 rounded-2xl p-4">
            <div className="flex-1 min-w-[220px]">
              <div className="font-extrabold text-emerald-200">Super Admin access detected</div>
              <div className="text-xs text-slate-400 mt-0.5">
                Signed in as <span className="font-semibold text-slate-300">{user?.email}</span>. Claim the owner account to unlock the admin dashboard.
              </div>
              {claimedMsg && <div className="text-xs text-emerald-400 mt-1">{claimedMsg}</div>}
            </div>
            <button
              onClick={claimAdmin}
              disabled={claiming}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-bold rounded-xl"
            >
              {claiming ? 'Setting up…' : 'Become Super Admin'}
            </button>
          </div>
        </div>
      )}


      {/* Hero */}
      <section className="relative pt-20 pb-24 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-emerald-500/10 blur-[120px] rounded-full pointer-events-none" />
        <div className="max-w-5xl mx-auto px-4 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950 border border-emerald-800/60 text-emerald-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Nigerian Schools Management System</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight">
            Smarter Schools. <span className="text-emerald-400">Brighter Futures.</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            The all-in-one management portal for Nigerian schools — student records,
            staff &amp; classes, attendance, CA/Exam scores, report cards, and partner
            referral commissions. From Nursery to Secondary.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <Link to="/signup" className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-bold shadow-xl shadow-emerald-600/30 transition">
              Get Started Free
            </Link>
            <Link to="/login" className="px-8 py-4 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 rounded-2xl text-sm font-bold transition">
              Access Portal
            </Link>
          </div>
        </div>
      </section>

      {/* Who it's for — signup buttons */}
      <section className="py-16 border-t border-slate-900">
        <div className="max-w-6xl mx-auto px-4 space-y-8">
          <h2 className="text-3xl font-black text-center">Join as</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link to="/signup" className="group bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-emerald-600 transition">
              <div className="text-3xl mb-3">🏫</div>
              <div className="font-extrabold">School Director</div>
              <div className="text-xs text-slate-400 mt-1">Start &amp; run a school. Manage classes, staff, students, fees.</div>
              <div className="text-emerald-400 text-sm font-bold mt-4 group-hover:underline">Register a school →</div>
            </Link>
            <Link to="/signup" className="group bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-emerald-600 transition">
              <div className="text-3xl mb-3">👩‍🏫</div>
              <div className="font-extrabold">Staff / Teacher</div>
              <div className="text-xs text-slate-400 mt-1">Mark attendance, record scores, and manage your classroom.</div>
              <div className="text-emerald-400 text-sm font-bold mt-4 group-hover:underline">Join as staff →</div>
            </Link>
            <Link to="/signup" className="group bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-emerald-600 transition">
              <div className="text-3xl mb-3">👨‍👩‍👧</div>
              <div className="font-extrabold">Parent</div>
              <div className="text-xs text-slate-400 mt-1">Track your child's performance, reports, and attendance.</div>
              <div className="text-emerald-400 text-sm font-bold mt-4 group-hover:underline">Register as parent →</div>
            </Link>
            <Link to="/signup" className="group bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-emerald-600 transition">
              <div className="text-3xl mb-3">💼</div>
              <div className="font-extrabold">Partner</div>
              <div className="text-xs text-slate-400 mt-1">Refer schools and earn a guaranteed 15% commission.</div>
              <div className="text-emerald-400 text-sm font-bold mt-4 group-hover:underline">Become a partner →</div>
            </Link>
          </div>
        </div>
      </section>

      {/* About School Manager */}
      <section className="py-16 border-t border-slate-900 bg-slate-925">
        <div className="max-w-6xl mx-auto px-4 space-y-8">
          <div className="text-center space-y-3">
            <div className="text-emerald-400 text-2xl font-black">About School Manager</div>
            <p className="text-slate-400 text-sm max-w-3xl mx-auto leading-relaxed">
              School Manager is an all-in-one digital platform built specifically for Nigerian schools.
              It replaces piles of paper registers, scattered spreadsheets, and manual grading with one
              secure, easy-to-use system — so directors, teachers, and parents can all stay in sync.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-7">
              <div className="text-emerald-400 text-2xl font-black mb-3">Who it's for</div>
              <p className="text-slate-300 leading-relaxed text-sm">
                School directors and administrators who want a clear, complete view of their school;
                teachers and form masters who need fast daily attendance and scoring tools; and parents
                who want to follow their child's progress and results from anywhere.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-7">
              <div className="text-emerald-400 text-2xl font-black mb-3">Why we built it</div>
              <p className="text-slate-300 leading-relaxed text-sm">
                Too many schools still run on inconsistent paper records. We built School Manager to bring
                order, transparency, and modern tools to school operations — with the Nigerian
                20/20/60 grading format, term-based terms, and report sheets built in from day one.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-7">
              <div className="text-emerald-400 text-2xl font-black mb-3">What you get</div>
              <p className="text-slate-300 leading-relaxed text-sm">
                Student &amp; staff records, class and subject management, daily attendance, CA/Exam
                scoring, automated PDF report cards, fee tracking, a parent portal, and secure
                role-based access — plus optional partner referrals earning a guaranteed 15% commission.
              </p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8">
              <div className="text-emerald-400 text-2xl font-black mb-3">Our Mission</div>
              <p className="text-slate-300 leading-relaxed text-sm">
                To make school management simpler, more organized, and accessible through technology.
                We believe school administrators should spend less time managing paperwork and scattered
                records, and more time focusing on what matters most — providing quality education and
                supporting students.
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8">
              <div className="text-emerald-400 text-2xl font-black mb-3">Our Vision</div>
              <p className="text-slate-300 leading-relaxed text-sm">
                A modern school management platform designed with the needs of Nigerian schools in mind.
                Whether it is a small private school or a growing institution, we bring essential tools
                together in one secure, easy-to-use platform — reducing paperwork, organizing information,
                and empowering every school to run more efficiently and deliver better outcomes for students.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Activities / Features */}
      <section className="py-16 border-t border-slate-900">
        <div className="max-w-6xl mx-auto px-4 space-y-8">
          <h2 className="text-3xl font-black text-center">What you can do</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              ['📋', 'Register students & classes', 'Add students with parent details and organize them into classes.'],
              ['🚦', 'Daily roll call', 'Form masters and teachers mark attendance every day.'],
              ['📝', 'CA & Exam grading', '1st & 2nd C/A + Exam scoring with the Nigerian 20/20/60 format.'],
              ['📄', 'PDF report sheets', 'Generate professional report cards your parents can download.'],
              ['💰', 'Fees & subscriptions', 'Track school fees and paid student capacity per term.'],
              ['🤝', 'Partner commissions', 'Referrals earn a guaranteed 15% commission on subscriptions.'],
              ['📨', 'Automated emails', 'Verification, welcome, and approval notifications via email.'],
              ['👨‍👩‍👧', 'Parent portal', "Parents see their child's performance and download results."],
              ['🛡️', 'Secure & role-based', 'Super Admin approval workflows and role-based access control.'],
            ].map(([icon, title, desc]) => (
              <div key={title} className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <div className="text-2xl mb-2">{icon}</div>
                <div className="font-extrabold">{title}</div>
                <div className="text-xs text-slate-400 mt-1 leading-relaxed">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 border-t border-slate-900">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-5">
          <h2 className="text-3xl font-black">Ready to get started?</h2>
          <p className="text-slate-300 text-sm">Create a free account in under two minutes.</p>
          <Link to="/signup" className="inline-block px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-sm font-bold shadow-xl shadow-emerald-600/30 transition">
            Create your account
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} School Manager Nigeria. Powered by Firebase.
      </footer>
    </div>
  );
}
