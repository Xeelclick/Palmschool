import { useEffect, useState } from 'react';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { School, AcademicTermConfig } from '../../types';

const TERMS = ['First Term', 'Second Term', 'Third Term'];

const EMPTY: AcademicTermConfig = {
  currentSession: '',
  currentTerm: 'First Term',
  termStartDate: '',
  termEndDate: '',
  nextTermResumptionDate: '',
  midTermBreakStart: '',
  midTermBreakEnd: '',
  workingDaysInTerm: 0,
  holidays: [],
};

export default function AcademicTermsTab({ schoolId }: { schoolId: string }) {
  const [school, setSchool] = useState<School | null>(null);
  const [cfg, setCfg] = useState<AcademicTermConfig>(EMPTY);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return onSnapshot(doc(db, 'schools', schoolId), (snap) => {
      if (snap.exists()) {
        const s = { id: snap.id, ...snap.data() } as School;
        setSchool(s);
        setCfg(s.termConfig || EMPTY);
      }
    });
  }, [schoolId]);

  const set = (k: keyof AcademicTermConfig, v: string | number) => setCfg((c) => ({ ...c, [k]: v }));

  const addHoliday = () => {
    if (!title.trim() || !date) return;
    setCfg((c) => ({ ...c, holidays: [...(c.holidays || []), { name: title.trim(), date }] }));
    setTitle(''); setDate('');
  };

  const save = async () => {
    if (!school) return;
    setBusy(true); setMsg(null);
    try {
      await updateDoc(doc(db, 'schools', schoolId), { termConfig: cfg });
      setMsg({ ok: true, text: 'Academic calendar saved. The next-term resumption date will show on report cards.' });
    } catch { setMsg({ ok: false, text: 'Could not save calendar.' }); }
    finally { setBusy(false); }
  };

  const input = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white';

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="palm-card p-6 space-y-4">
        <h2 className="text-lg font-bold">Academic term & session</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-slate-500">Academic session <input className={input} value={cfg.currentSession || ''} onChange={(e) => set('currentSession', e.target.value)} placeholder="2025/2026" /></label>
          <label className="text-xs text-slate-500">Current term
            <select className={input} value={cfg.currentTerm || 'First Term'} onChange={(e) => set('currentTerm', e.target.value)}>
              {TERMS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="text-xs text-slate-500">Term opening date <input type="date" className={input} value={cfg.termStartDate || ''} onChange={(e) => set('termStartDate', e.target.value)} /></label>
          <label className="text-xs text-slate-500">Vacation / closing date <input type="date" className={input} value={cfg.termEndDate || ''} onChange={(e) => set('termEndDate', e.target.value)} /></label>
        </div>
        <div className="space-y-3 pt-1 border-t border-slate-100">
          <p className="text-sm font-semibold">Next term resumption (shown on report cards)</p>
          <input type="date" className={input} value={cfg.nextTermResumptionDate || ''} onChange={(e) => set('nextTermResumptionDate', e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-500">Mid-term break start <input type="date" className={input} value={cfg.midTermBreakStart || ''} onChange={(e) => set('midTermBreakStart', e.target.value)} /></label>
            <label className="text-xs text-slate-500">Mid-term break end <input type="date" className={input} value={cfg.midTermBreakEnd || ''} onChange={(e) => set('midTermBreakEnd', e.target.value)} /></label>
          </div>
          <label className="text-xs text-slate-500 block">Working school days this term <input type="number" className={input} value={cfg.workingDaysInTerm || 0} onChange={(e) => set('workingDaysInTerm', Number(e.target.value) || 0)} /></label>
        </div>
        <button onClick={save} disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold disabled:opacity-40">
          {busy ? 'Saving…' : 'Save academic calendar'}
        </button>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-600'}`}>{msg.text}</p>}
      </div>

      <div className="palm-card p-6 space-y-4">
        <h2 className="text-lg font-bold">National & religious holidays</h2>
        <p className="text-sm text-slate-500">Add public holidays (e.g. Independence Day, Eid-el-Kabir). These are excluded from attendance ratios.</p>
        <div className="flex gap-2">
          <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday name" />
          <input type="date" className={input + ' w-40'} value={date} onChange={(e) => setDate(e.target.value)} />
          <button onClick={addHoliday} className="px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-bold shrink-0">Add</button>
        </div>
        <div className="space-y-2">
          {(cfg.holidays || []).map((h, i) => (
            <div key={i} className="flex items-center justify-between border border-slate-200 rounded-xl px-3 py-2 text-sm">
              <span>{h.name}</span>
              <span className="text-slate-500">{h.date}</span>
              <button onClick={() => setCfg((c) => ({ ...c, holidays: (c.holidays || []).filter((_, j) => j !== i) }))}
                className="text-red-500 text-xs font-bold">Remove</button>
            </div>
          ))}
          {(cfg.holidays || []).length === 0 && <p className="text-sm text-slate-400">No holidays added yet.</p>}
        </div>
        <div className="bg-slate-50 rounded-xl p-4 text-sm">
          <p className="text-slate-500">Session: <strong>{cfg.currentSession || '—'}</strong></p>
          <p className="text-slate-500">Term: <strong>{cfg.currentTerm}</strong></p>
          <p className="text-slate-500">Working days: <strong>{cfg.workingDaysInTerm || 0}</strong></p>
        </div>
      </div>
    </div>
  );
}
