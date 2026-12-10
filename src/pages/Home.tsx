import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSiteBrand } from '../context/SiteBrandContext';
import appLogo from '../assets/website-logo.jpg';
import {
  School as SchoolIcon, Users, UserRound, ClipboardList, GraduationCap,
  FileText, Wallet, Mail, ShieldCheck, Sparkles, ArrowRight, Sun, Moon,
} from 'lucide-react';

/* African education imagery (Unsplash, free license) */
const HERO_IMG = 'https://images.unsplash.com/photo-1744809482817-9a9d4fc280af?w=1600&q=80&auto=format&fit=crop';
const CLASS_IMG = 'https://images.unsplash.com/photo-1770843093640-c44ae557928b?w=800&q=80&auto=format&fit=crop';
const TEACHER_IMG = 'https://images.unsplash.com/photo-1632215861513-130b66fe97f4?w=800&q=80&auto=format&fit=crop';
const PARENT_IMG = 'https://images.unsplash.com/photo-1666281269793-da06484657e8?w=800&q=80&auto=format&fit=crop';
const STUDENTS_IMG = 'https://images.unsplash.com/photo-1632215863479-201029d93143?w=800&q=80&auto=format&fit=crop';
const GRAD_IMG = 'https://images.unsplash.com/photo-1672840065778-4451fb8c9c7f?w=800&q=80&auto=format&fit=crop';
const CLOUD_IMG = 'https://images.unsplash.com/photo-1666281134747-caa676fc2201?w=800&q=80&auto=format&fit=crop';
const SECURITY_IMG = 'https://images.unsplash.com/photo-1627423894921-c55a18a2de90?w=800&q=80&auto=format&fit=crop';

export default function Home() {
  const { user, profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { logoUrl: siteLogoUrl } = useSiteBrand();
  const navigate = useNavigate();

  useEffect(() => {
    if (user && profile && profile.status === 'APPROVED') {
      navigate(dashboardPath, { replace: true });
    }
  }, [user, profile]);

  const dashboardPath = profile?.role === 'SUPER_ADMIN' ? '/admin'
    : profile?.role === 'ASSISTANT' ? '/assistant'
    : profile?.role === 'DIRECTOR' ? '/director'
    : profile?.role === 'TEACHER' ? '/teacher'
    : profile?.role === 'PARENT' ? '/parent'
    : '/partner';

  const joinCards = [
    {
      icon: SchoolIcon, title: 'School Director', desc: 'Start & run a school. Manage classes, staff, students, fees.', img: CLASS_IMG,
    },
    {
      icon: Users, title: 'Staff / Teacher', desc: 'Mark attendance, record scores, and manage your classroom.', img: TEACHER_IMG,
    },
    {
      icon: UserRound, title: 'Parent', desc: "Track your child's performance, reports, and attendance.", img: PARENT_IMG,
    },
  ];

  const features = [
    { icon: ClipboardList, title: 'Register students & classes', desc: 'Add students with parent details and organize them into classes.', img: STUDENTS_IMG },
    { icon: GraduationCap, title: 'CA & Exam grading', desc: '1st & 2nd C/A + Exam scoring with the Nigerian 20/20/60 format.', img: CLOUD_IMG },
    { icon: FileText, title: 'PDF report sheets', desc: 'Generate professional report cards your parents can download.', img: GRAD_IMG },
    { icon: Wallet, title: 'Fees & payments', desc: 'Manage school fees and student fee records for each class.', img: CLOUD_IMG },
    { icon: Mail, title: 'Automated emails', desc: 'Verification, welcome, and approval notifications via email.', img: TEACHER_IMG },
    { icon: UserRound, title: 'Parent portal', desc: "Parents see their child's performance and download results.", img: PARENT_IMG },
    { icon: ShieldCheck, title: 'Secure & role-based', desc: 'Super Admin approval workflows and role-based access control.', img: SECURITY_IMG },
  ];

  return (
    <div className="min-h-screen royal-bg text-slate-800 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-5 py-3.5">
          <span className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl overflow-hidden bg-white border border-slate-200 dark:border-white/20 p-0.5 shadow-lg">
              <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              School <span className="text-gold">Manager</span>
            </span>
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/20 transition"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {user ? (
              <Link to={dashboardPath} className="px-5 py-2.5 btn-gold text-navy-950 rounded-xl text-sm font-bold shadow-lg gold-glow">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="px-5 py-2.5 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm font-bold hover:bg-slate-200 dark:hover:bg-white/10 transition">
                  Log in
                </Link>
                <Link to="/signup" className="px-5 py-2.5 btn-gold text-navy-950 rounded-xl text-sm font-bold shadow-lg gold-glow">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {user && (
        <div className="max-w-7xl mx-auto px-4 pt-6">
          <div className="flex flex-wrap items-center gap-3 royal-card p-4">
            <div className="flex-1 min-w-[220px]">
              <div className="font-extrabold text-emerald-700 dark:text-emerald-300">Welcome back</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Signed in as <span className="font-semibold">{user?.email}</span>
              </div>
            </div>
            <Link to={dashboardPath} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl">
              Go to dashboard
            </Link>
          </div>
        </div>
      )}

      {/* Hero — cinematic backdrop */}
      <section className="relative pt-10 pb-14 overflow-hidden">
        <div className="absolute inset-0">
          <img src={HERO_IMG} alt="" className="w-full h-full object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-t from-current via-current to-current" style={{ background: 'linear-gradient(to top, var(--ivory) 0%, rgba(10,22,40,0.72) 40%, rgba(10,22,40,0.45) 100%)' }} />
        </div>
        <div className="relative max-w-5xl mx-auto px-4 text-center md:text-left md:flex md:items-center md:justify-between gap-8">
          <div className="space-y-6 flex-1">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-gold/40 text-gold text-xs font-semibold backdrop-blur">
              <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
              <span>Nigerian Schools Management System</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.05] text-white">
              Smarter Schools.<br />
              <span className="gold-gradient-text">Brighter Futures.</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-100 max-w-xl leading-relaxed">
              The all-in-one management portal for Nigerian schools — student records, staff &amp;
              classes, attendance, CA/Exam scores, report cards, and secure role-based access.
              From Nursery to Secondary.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to="/signup" className="px-8 py-4 btn-gold text-navy-950 rounded-2xl text-sm font-bold shadow-xl gold-glow inline-flex items-center gap-2">
                Get Started Free <ArrowRight size={16} />
              </Link>
              <Link to="/login" className="px-8 py-4 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-2xl text-sm font-bold backdrop-blur transition inline-flex items-center gap-2">
                Access Portal
              </Link>
            </div>
            <div className="flex items-center gap-6 pt-2 text-slate-200">
              <div><span className="text-2xl font-black text-white">500+</span> <span className="text-xs block">Schools</span></div>
              <div><span className="text-2xl font-black text-white">50k+</span> <span className="text-xs block">Students</span></div>
              <div><span className="text-2xl font-black text-white">98%</span> <span className="text-xs block">Satisfaction</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* Join as — cover cards */}
      <section className="py-14 border-t border-slate-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-black text-slate-900 dark:text-white">Join as</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Pick the role that fits you best</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {joinCards.map((c) => (
              <Link key={c.title} to="/signup" className="group relative overflow-hidden rounded-2xl border border-white/10 h-64 flex items-end transition-all duration-300 hover:border-gold/50 hover:shadow-2xl hover:shadow-gold/10 hover:-translate-y-1">
                <img src={c.img} alt={c.title} className="absolute inset-0 w-full h-full object-cover transition-all duration-500 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
                <div className="relative p-5 space-y-2">
                  <div className="w-11 h-11 rounded-xl gold-gradient-icon flex items-center justify-center shadow-lg">
                    <c.icon size={22} strokeWidth={2.2} />
                  </div>
                  <div className="font-extrabold text-lg text-white">{c.title}</div>
                  <div className="text-xs text-slate-200 leading-relaxed">{c.desc}</div>
                  <div className="text-gold text-sm font-bold inline-flex items-center gap-1.5">
                    Get started <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* About — Mission & Vision */}
      <section className="py-14 border-t border-slate-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 space-y-10">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 text-gold font-black text-sm uppercase tracking-wider">
              <Sparkles size={18} /> About Palmschool
            </div>
            <p className="text-slate-500 dark:text-slate-400 text-sm max-w-3xl mx-auto leading-relaxed">
              Palmschool is an all-in-one digital platform built specifically for Nigerian schools.
              It replaces piles of paper registers, scattered spreadsheets, and manual grading with one
              secure, easy-to-use system — so directors, teachers, and parents can all stay in sync.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="royal-card p-8 hover:border-gold/30 transition">
              <div className="text-gold text-2xl font-black mb-3">Our Mission</div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm">
                To make school management simpler, more organized, and accessible through technology.
                We believe school administrators should spend less time managing paperwork and scattered
                records, and more time focusing on what matters most — providing quality education and
                supporting students.
              </p>
            </div>
            <div className="royal-card p-8 hover:border-gold/30 transition">
              <div className="text-gold text-2xl font-black mb-3">Our Vision</div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-sm">
                A modern school management platform designed with the needs of Nigerian schools in mind.
                Whether it is a small private school or a growing institution, we bring essential tools
                together in one secure, easy-to-use platform — reducing paperwork, organizing information,
                and empowering every school to run more efficiently and deliver better outcomes for students.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features — artwork cards */}
      <section className="py-14 border-t border-slate-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 space-y-8">
          <h2 className="text-3xl font-black text-center text-slate-900 dark:text-white">What you can do</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f) => (
              <div key={f.title} className="royal-card overflow-hidden group">
                <div className="relative h-40 overflow-hidden">
                  <img src={f.img} alt={f.title} className="w-full h-full object-cover transition-all duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute bottom-3 left-4 w-10 h-10 rounded-lg gold-gradient-icon flex items-center justify-center shadow-lg">
                    <f.icon size={18} strokeWidth={2.4} />
                  </div>
                </div>
                <div className="p-5 space-y-1.5">
                  <div className="font-extrabold text-slate-900 dark:text-white">{f.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 border-t border-slate-200 dark:border-white/5">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">Ready to get started?</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Create a free account in under two minutes.</p>
          <Link to="/signup" className="inline-flex items-center gap-2 px-8 py-4 btn-gold text-navy-950 rounded-2xl text-sm font-bold shadow-xl gold-glow transition hover:-translate-y-0.5">
            Create your account <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 py-10 text-center text-xs text-slate-500 dark:text-slate-500">
        <div className="flex flex-col items-center gap-3">
          <span className="w-12 h-12 rounded-xl overflow-hidden bg-white border border-slate-200 dark:border-slate-800 p-1">
            <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
          </span>
          <span>© {new Date().getFullYear()} Palmschool Nigeria.</span>
        </div>
      </footer>
    </div>
  );
}
