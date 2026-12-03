import { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, deleteDoc, doc, updateDoc, query, where } from 'firebase/firestore';
import { db } from '../../firebase';
import { Subject } from '../../types';

const CATEGORIES = ['GENERAL', 'KINDERGARTEN', 'PRIMARY', 'JUNIOR_SEC', 'SENIOR_SEC'];

export default function SubjectsTab({ schoolId }: { schoolId: string }) {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'subjects'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setSubjects(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Subject))));
  }, [schoolId]);

  useEffect(() => {
    const q = query(collection(db, 'classes'), where('schoolId', '==', schoolId));
    return onSnapshot(q, (snap) => setClasses(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
  }, [schoolId]);

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addDoc(collection(db, 'subjects'), { schoolId, name: name.trim(), code: code.trim() || undefined, category });
    setName(''); setCode('');
    setMsg('Subject added.');
  };

  const toggleClassSubject = async (classId: string, subjectName: string, has: boolean) => {
    const cls = classes.find((c) => c.id === classId);
    const current: string[] = cls?.subjects || [];
    const next = has ? current.filter((s) => s !== subjectName) : [...current, subjectName];
    await updateDoc(doc(db, 'classes', classId), { subjects: next });
  };

  const input = 'w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white';

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="palm-card p-6 space-y-4">
        <h2 className="text-lg font-bold">School subject list</h2>
        <form onSubmit={addSubject} className="space-y-3">
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Subject name (e.g. Mathematics)" required />
          <div className="grid grid-cols-2 gap-3">
            <input className={input} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (e.g. MTH)" />
            <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
            </select>
          </div>
          <button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl py-2.5 text-sm font-bold">Add subject</button>
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        </form>
        <div className="space-y-2 max-h-72 overflow-auto">
          {subjects.map((s) => (
            <div key={s.id} className="flex items-center justify-between border border-slate-200 rounded-xl px-3 py-2 text-sm">
              <div>
                <span className="font-semibold">{s.name}</span>
                {s.code && <span className="text-xs text-slate-400 ml-2">{s.code}</span>}
                <span className="text-[10px] text-slate-400 ml-2 uppercase">{s.category}</span>
              </div>
              <button onClick={() => deleteDoc(doc(db, 'subjects', s.id))} className="text-red-500 text-xs font-bold">Remove</button>
            </div>
          ))}
          {subjects.length === 0 && <p className="text-sm text-slate-400">No subjects yet — add some first.</p>}
        </div>
      </div>

      <div className="palm-card p-6">
        <h2 className="text-lg font-bold mb-1">Class ↔ subject allocation</h2>
        <p className="text-sm text-slate-500 mb-4">Tick the subjects offered in each class. This determines what appears on that class's report sheet.</p>
        <div className="space-y-4">
          {classes.map((c) => {
            const assigned: string[] = c.subjects || [];
            return (
              <div key={c.id} className="border border-slate-200 rounded-2xl p-4">
                <p className="font-semibold mb-2">{c.name}</p>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((s) => {
                    const has = assigned.includes(s.name);
                    return (
                      <button key={s.id} onClick={() => toggleClassSubject(c.id, s.name, has)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                          has ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-white border-slate-300 text-slate-600'
                        }`}>
                        {s.name}
                      </button>
                    );
                  })}
                  {subjects.length === 0 && <span className="text-xs text-slate-400">Add subjects first.</span>}
                </div>
              </div>
            );
          })}
          {classes.length === 0 && <p className="text-sm text-slate-400">Create classes first (Classes tab).</p>}
        </div>
      </div>
    </div>
  );
}
