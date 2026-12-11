import { useState } from 'react';
import { useSiteBrand } from '../context/SiteBrandContext';
import appLogo from '../assets/website-logo.jpg';

const WELCOME_IMG = '/welcome/welcome.jpg';
const SESSION_KEY = 'palmschool_welcome_seen';

export default function WelcomeSplash() {
  const { logoUrl: siteLogoUrl } = useSiteBrand();
  // Show only once per session, before the main landing page.
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(SESSION_KEY);
    } catch {
      return true;
    }
  });

  if (!show) return null;

  const enter = () => {
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch { /* ignore */ }
    setShow(false);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950">
      {/* Full-screen welcome backdrop */}
      <img
        src={WELCOME_IMG}
        alt="Welcome to Palmschool"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-slate-950/20" />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-xl">
        <div className="w-24 h-24 rounded-3xl overflow-hidden bg-white border border-white/30 p-2 shadow-2xl mb-6">
          <img src={siteLogoUrl || appLogo} alt="Palmschool" className="w-full h-full object-contain" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight leading-tight">
          Welcome to <span className="gold-gradient-text">Palmschool</span>
        </h1>
        <p className="mt-4 text-slate-200 text-base sm:text-lg max-w-md leading-relaxed">
          The all-in-one management portal for Nigerian schools — student records, classes,
          attendance, CA/Exam scores, report cards and more.
        </p>
        <button
          onClick={enter}
          className="mt-8 px-8 py-4 btn-gold text-navy-950 rounded-2xl text-sm font-bold shadow-xl gold-glow transition hover:-translate-y-0.5"
        >
          Enter School Manager →
        </button>
      </div>
    </div>
  );
}
