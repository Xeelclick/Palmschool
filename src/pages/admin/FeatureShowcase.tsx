import { useState } from 'react';
import { Link } from 'react-router-dom';

/* ============================================================================
   Feature Showcase — a client-demo mode for admins.
   Shows every major platform feature with a stylized visual preview so you can
   present the app to prospective schools/clients without touching live data.
   ============================================================================ */

type Preview = React.ReactNode;

interface Feature {
  id: string;
  icon: string;
  title: string;
  tagline: string;
  bullets: string[];
  preview: Preview;
}

/* ---- small reusable mockup bits ---- */
const Bar = ({ w, c = 'bg-slate-300', h = 'h-2' }: { w: string; c?: string; h?: string }) => (
  <div className={`${c} ${h} rounded-full ${w}`} />
);

function MockWindow({ title, children, accent = 'text-gold' }: { title: string; children: React.ReactNode; accent?: string }) {
  return (
    <div className="royal-card overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-200 bg-slate-50">
        <span className="w-2.5 h-2.5 rounded-full bg-red-300" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
        <span className={`ml-2 text-[10px] font-bold uppercase tracking-wider ${accent}`}>{title}</span>
      </div>
      <div className="p-4 space-y-3">{children}</div>
    </div>
  );
}

const FEATURES: Feature[] = [
  {
    id: 'overview',
    icon: '🏫',
    title: 'School Director Dashboard',
    tagline: 'Run the whole school from one command center.',
    bullets: [
      'Live overview of staff, classes, students & capacity',
      'Create classes, assign form teachers & manage subjects',
      'Enroll students with parent & guardian details',
      'Staff approval & duty assignment in one place',
    ],
    preview: (
      <MockWindow title="Director Dashboard">
        <div className="grid grid-cols-3 gap-2">
          {[['Staff', '12'], ['Classes', '8'], ['Students', '210']].map(([l, n]) => (
            <div key={l} className="bg-slate-50 border border-slate-200 rounded-xl p-2 text-center">
              <p className="text-lg font-extrabold text-slate-900">{n}</p>
              <p className="text-[10px] text-slate-500">{l}</p>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] text-slate-400">
            Director • {`{school.name}`}
          </div>
          <div className="px-3 py-1.5 btn-gold rounded-lg text-[11px] text-white">Open</div>
        </div>
        <div className="space-y-1.5">
          <Bar w="w-full" c="bg-slate-200" />
          <Bar w="w-4/5" c="bg-slate-200" />
          <Bar w="w-3/5" c="bg-slate-200" />
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'students',
    icon: '📋',
    title: 'Students & Classes',
    tagline: 'Full enrollment records, classes and admission control.',
    bullets: [
      'Add students with admission numbers, photos & guardians',
      'Organize into classes with form teachers',
      'Hard capacity limit tied to paid subscription',
      'Track status: Active / Graduated / Withdrawn',
    ],
    preview: (
      <MockWindow title="Students">
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-[11px]">
          {[['Chinedu Okoro', 'JSS 2A', 'ADM-0012'], ['Amina Bello', 'SS1 B', 'ADM-0013'], ['Tobi Alade', 'Primary 5', 'ADM-0014']].map(([n, c, a]) => (
            <div key={n} className="flex items-center gap-2 px-2.5 py-2">
              <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center text-[9px] text-slate-500">
                {n[0]}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-slate-800">{n}</p>
                <p className="text-[10px] text-slate-400">{a}</p>
              </div>
              <span className="text-[9px] px-2 py-0.5 bg-slate-100 rounded-full text-slate-500">{c}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg px-2.5 py-1.5 text-[10px]">
          <span>●</span> 208 / 210 paid capacity
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'staff',
    icon: '👩‍🏫',
    title: 'Staff & Teachers',
    tagline: 'Invite staff and assign duties with clear approvals.',
    bullets: [
      'Share an invite link so staff register under the school',
      'Approve / reject staff accounts',
      'Assign roles: Subject Teacher, Form Master & more',
      'See each teacher& assigned classes & subjects',
    ],
    preview: (
      <MockWindow title="Staff">
        <div className="space-y-2">
          {[['Mrs. Ngozi', 'TEACHER', 'textarearoved'], ['Mr. Daniel', 'FORM_MASTER', 'Approved'], ['Mr. Sule', 'TEACHER', 'Pending']].map(([n, r, st]) => (
            <div key={n} className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-2 text-[11px]">
              <div className="flex-1">
                <p className="font-semibold text-slate-800">{n}</p>
                <p className="text-[10px] text-slate-400">{r.replace(/_/g, ' ')}</p>
              </div>
              <span className={`text-[9px] px-2 py-0.5 rounded-full ${st === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {st}
              </span>
            </div>
          ))}
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'attendance',
    icon: '📅',
    title: 'Daily Attendance',
    tagline: 'Fast roll call for form masters & teachers.',
    bullets: [
      'Mark present / absent per class in one view',
      'Per-student attendance history across terms',
      'Works for teachers and form masters',
    ],
    preview: (
      <MockWindow title="Attendance">
        <div className="space-y-1.5 text-[11px]">
          {[['Chinedu Okoro', true], ['Amina Bello', true], ['Tobi Alade', false]].map(([n, present]) => (
            <div key={n as string} className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <span className="flex-1 text-slate-700">{n as string}</span>
              <span className={`text-[10px] font-bold ${present ? 'text-emerald-600' : 'text-red-500'}`}>
                {present ? '✔ Present' : '� Absent'}
              </span>
            </div>
          ))}
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'scores',
    icon: '📝',
    title: 'CA / Exam Scoring',
    tagline: 'Nigerian 20/20/60 grading format built in.',
    bullets: [
      'First & Second C/A + Exam score entry per student',
      'Automatic term totals and Nigerian grading scale',
      'Teachers mark their own subjects/classes',
    ],
    preview: (
      <MockWindow title="Scoring">
        <div className="border border-slate-200 rounded-lg text-[11px] overflow-hidden">
          <div className="grid grid-cols-5 bg-slate-100 text-slate-500 font-semibold px-2 py-1.5">
            {['Name', 'CA1', 'CA2', 'Exam', 'Total'].map((h) => <span key={h}>{h}</span>)}
          </div>
          <div className="divide-y divide-slate-100">
            {[['Chinedu', '18', '17', '52', '87'], ['Amina', '15', '16', '48', '79'], ['Tobi', '12', '11', '35', '58']].map((r) => (
              <div key={r[0]} className="grid grid-cols-5 px-2 py-1.5 text-slate-700">
                {r.map((v, i) => <span key={i} className={i === 4 ? 'font-bold text-emerald-700' : ''}>{v}</span>)}
              </div>
            ))}
          </div>
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'reports',
    icon: '📄',
    title: 'PDF Report Cards',
    tagline: 'Professional A4 report sheets, ready to download.',
    bullets: [
      'Bulk-generate one PDF per student in a class',
      'School logo, motto & details on every sheet',
      'Teacher remarks and subject grades included',
    ],
    preview: (
      <MockWindow title="Report Cards">
        <div className="border border-slate-200 rounded-lg p-3 text-center text-[10px] text-slate-500 space-y-1.5">
          <div className="mx-auto w-8 h-8 rounded-full bg-gold/20 flex items-center justify-center text-base">🏫</div>
          <p className="font-bold text-slate-700">Greenfield Academy</p>
          <p className="text-[9px]">2025/2026 • First Term</p>
          <div className="border-t border-dashed border-slate-300 pt-2 mt-2 space-y-1">
            <div className="flex justify-between"><span>Mathematics</span><span className="font-bold text-emerald-700">87</span></div>
            <div className="flex justify-between"><span>English</span><span className="font-bold text-emerald-700">79</span></div>
            <div className="flex justify-between"><span>Basic Science</span><span className="font-bold text-emerald-700">64</span></div>
          </div>
        </div>
        <div className="px-3 py-1.5 btn-gold rounded-lg text-[11px] text-white text-center">Download PDF</div>
      </MockWindow>
    ),
  },
  {
    id: 'fees',
    icon: '💰',
    title: 'Fees & Subscriptions',
    tagline: 'Track payment evidence and paid student capacity.',
    bullets: [
      'Termly subscription with price per head',
      'Directors submit payment evidence for review',
      'Super Admin approves → grants full school access',
      'Paid capacity caps how many students a school can enroll',
    ],
    preview: (
      <MockWindow title="Subscriptions">
        <div className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 text-[11px]">
          <div>
            <p className="font-semibold text-slate-800">Greenfield Academy</p>
            <p className="text-[10px] text-slate-400">210 students • ₦8,500/head</p>
          </div>
          <span className="text-[9px] px-2 py-1 bg-amber-100 text-amber-700 rounded-full">PENDING</span>
        </div>
        <div className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 text-[11px]">
          <div>
            <p className="font-semibold text-slate-800">Sunrise Schools</p>
            <p className="text-[10px] text-slate-400">95 students • ₦7,000/head</p>
          </div>
          <span className="text-[9px] px-2 py-1 bg-emerald-100 text-emerald-700 rounded-full">APPROVED</span>
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'parent',
    icon: '👨‍👩‍👧',
    title: 'Parent Portal',
    tagline: 'Parents follow their child& progress from anywhere.',
    bullets: [
      'View their child(ren) in one portal',
      'See results, reports, fees & attendance',
      'Secure, per-child access via parent email',
    ],
    preview: (
      <MockWindow title="Parent Portal">
        <div className="flex items-center gap-2.5 border border-slate-200 rounded-xl p-2.5">
          <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-sm">👧</div>
          <div>
            <p className="text-[11px] font-bold text-slate-800">Amina Bello</p>
            <p className="text-[10px] text-slate-400">SS1 B • Biology</p>
          </div>
          <span className="ml-auto text-[10px] px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full">79%</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-center text-[10px]">
          <div className="border border-slate-200 rounded-lg py-2"><p className="font-extrabold text-slate-800">12</p><p className="text-slate-400">Reports</p></div>
          <div className="border border-slate-200 rounded-lg py-2"><p className="font-extrabold text-slate-800">97%</p><p className="text-slate-400">Attendance</p></div>
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'partner',
    icon: '💼',
    title: 'Partner Referrals',
    tagline: 'Earn guaranteed 15% commission on school subscriptions.',
    bullets: [
      'Each partner gets a unique referral link',
      'Referrals auto-attach to the partner',
      '15% commission generated when a referred school subscribes',
      'Partner dashboard tracks earned / pending / paid',
    ],
    preview: (
      <MockWindow title="Partner Dashboard">
        <div className="grid grid-cols-3 gap-2">
          {[['Earned', '₦45,000'], ['Pending', '₦6,750'], ['Paid', '₦38,250']].map(([l, v]) => (
            <div key={l} className="bg-slate-50 border border-slate-200 rounded-xl p-2 text-center">
              <p className="text-[13px] font-extrabold text-emerald-700">{v}</p>
              <p className="text-[9px] text-slate-500">{l}</p>
            </div>
          ))}
        </div>
        <div className="border border-slate-200 rounded-lg px-2.5 py-2 text-[10px] text-slate-500">
          Referral link: <span className="font-mono text-gold">…/signup?ref=PW-8K2M</span>
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'approvals',
    icon: '📨',
    title: 'Admin Approvals',
    tagline: 'You approve every user, school & payment before go-live.',
    bullets: [
      'Review & approve new directors, teachers, parents',
      'Approve / reject school applications',
      'Verify payment evidence and grant capacity',
      'Approved users land straight on their dashboard',
    ],
    preview: (
      <MockWindow title="Approvals">
        <div className="space-y-2">
          {[
            ['Adewale Schools', 'DIRECTOR', 'PENDING'],
            ['Mr. Daniel', 'TEACHER', 'PENDING'],
            ['Mrs. Ngozi', 'TEACHER', 'APPROVED'],
          ].map(([n, r, st]) => (
            <div key={n} className="flex items-center gap-2 border border-slate-200 rounded-lg px-2.5 py-2 text-[11px]">
              <div className="flex-1">
                <p className="font-semibold text-slate-800">{n}</p>
                <p className="text-[10px] text-slate-400">{r}</p>
              </div>
              <span className={`text-[9px] px-2 py-0.5 rounded-full ${st === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {st}
              </span>
              <span className="px-2.5 py-1 btn-gold rounded-lg text-[10px] text-white">Approve</span>
            </div>
          ))}
        </div>
      </MockWindow>
    ),
  },
  {
    id: 'themes',
    icon: '🎨',
    title: 'Light / Dark Theme',
    tagline: 'Every role can switch between light & dark mode.',
    bullets: [
      'Persisted per-user preference (localStorage)',
      'Follows system preference by default',
      'Royal Academic navy + gold identity in both modes',
    ],
    preview: (
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
          <p className="text-[10px] font-bold text-slate-600">☀️ Light</p>
          <Bar w="w-full" c="bg-slate-200" />
          <Bar w="w-2/3" c="bg-slate-200" />
          <div className="px-2 py-1 btn-gold rounded-md text-[9px] text-white text-center">Gold CTA</div>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-900 p-3 space-y-2">
          <p className="text-[10px] font-bold text-gold">🌙 Dark</p>
          <Bar w="w-full" c="bg-slate-700" />
          <Bar w="w-2/3" c="bg-slate-700" />
          <div className="px-2 py-1 btn-gold rounded-md text-[9px] text-white text-center">Gold CTA</div>
        </div>
      </div>
    ),
  },
];

const CATEGORIES = ['All', ...Array.from(new Set(FEATURES.map((f) => {
  if (['overview', 'students', 'staff', 'attendance', 'scores', 'reports'].includes(f.id)) return 'School Ops';
  if (['fees', 'partner', 'approvals'].includes(f.id)) return 'Business & Admin';
  return 'Experience';
})))];

export default function FeatureShowcase() {
  const [cat, setCat] = useState('All');
  const [active, setActive] = useState(FEATURES[0].id);

  const features = cat === 'All' ? FEATURES : FEATURES.filter((f) => {
    const c = ['overview', 'students', 'staff', 'attendance', 'scores', 'reports'].includes(f.id) ? 'School Ops'
      : ['fees', 'partner', 'approvals'].includes(f.id) ? 'Business & Admin' : 'Experience';
    return c === cat;
  });
  const current = FEATURES.find((f) => f.id === active) || FEATURES[0];

  return (
    <div className="royal-bg min-h-screen">
      {/* Header */}
      <div className="royal-sidebar text-white">
        <div className="max-w-6xl mx-auto px-5 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-gold">Client Demo Mode</div>
              <h1 className="text-2xl sm:text-3xl font-black mt-1">School Manager — Features</h1>
              <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                A guided tour of everything the platform does. Use this page to present the app to
                prospective schools — every feature includes a live-style preview.
              </p>
            </div>
            <Link to="/admin" className="px-4 py-2 btn-gold-outline rounded-xl text-sm font-bold">← Back to dashboard</Link>
          </div>

          {/* Category filter */}
          <div className="flex flex-wrap gap-2 mt-6">
            {CATEGORIES.map((c) => (
              <button key={c} onClick={() => { setCat(c); setActive(features[0]?.id || ''); }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                  cat === c ? 'btn-gold text-white' : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                }`}>
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-6xl mx-auto px-5 py-8">
        <div className="grid lg:grid-cols-[300px_1fr] gap-6">
          {/* Feature list */}
          <div className="space-y-2">
            {features.map((f) => (
              <button key={f.id} onClick={() => setActive(f.id)}
                className={`w-full text-left royal-card px-4 py-3 flex items-center gap-3 transition ${
                  active === f.id ? 'ring-2 ring-gold' : 'hover:border-gold/40'
                }`}>
                <span className="text-xl">{f.icon}</span>
                <span>
                  <span className="block text-sm font-bold text-slate-800">{f.title}</span>
                  <span className="block text-[11px] text-slate-500 leading-snug">{f.tagline}</span>
                </span>
              </button>
            ))}
          </div>

          {/* Selected feature detail */}
          <div className="space-y-5">
            <div className="royal-card p-6">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-3xl">{current.icon}</span>
                <div>
                  <h2 className="text-xl font-black text-slate-900">{current.title}</h2>
                  <p className="text-sm text-slate-500">{current.tagline}</p>
                </div>
              </div>
              <ul className="mt-4 space-y-1.5">
                {current.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="text-gold font-bold mt-0.5">✓</span>{b}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Preview</p>
              {current.preview}
            </div>
          </div>
        </div>

        {/* All-features strip */}
        <div className="mt-10">
          <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-3">All features at a glance</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {FEATURES.map((f) => (
              <button key={f.id} onClick={() => setActive(f.id)}
                className="royal-card px-4 py-3 text-left hover:border-gold/40 transition">
                <div className="text-2xl">{f.icon}</div>
                <p className="text-sm font-bold text-slate-800 mt-1">{f.title}</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{f.tagline}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
