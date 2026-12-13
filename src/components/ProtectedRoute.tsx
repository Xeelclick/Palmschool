import { ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Role } from '../types';

interface Props {
  roles: Role[];
  children: ReactNode;
}

/** Roles tied to a specific school (blocked when the school is paused).
 *  Platform-level roles (SUPER_ADMIN, ASSISTANT, PARTNER) manage the whole
 *  platform and are never blocked by a single school's status. */
const SCHOOL_ROLES: Role[] = ['DIRECTOR', 'TEACHER', 'FORM_MASTER', 'EXAM_OFFICER', 'ADMIN_OFFICER', 'PARENT'];

/** Full-screen "school paused" notice. */
function SchoolPaused() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md w-full bg-slate-900 border border-amber-500/40 rounded-3xl p-8 shadow-2xl space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-3xl border border-amber-500/40 animate-pulse">⏸️</div>
        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold uppercase tracking-wider">Access paused</span>
          <h1 className="text-xl font-extrabold text-white">This school has been paused for now</h1>
          <p className="text-sm text-slate-400">
            The administrator has temporarily suspended this school. Access for its staff,
            teachers and parents is on hold. Please check back later or contact support.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Gate: must be signed in, approved by admin, have an allowed role, and not
 *  belong to a paused/terminated school. */
export default function ProtectedRoute({ roles, children }: Props) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();
  const [schoolStatus, setSchoolStatus] = useState<string | null>(null);
  const [schoolLoading, setSchoolLoading] = useState(false);

  // If the user belongs to a school, check whether that school is paused/terminated.
  useEffect(() => {
    let active = true;
    const schoolId = profile?.schoolId;
    if (schoolId && SCHOOL_ROLES.includes(profile?.role as Role)) {
      setSchoolLoading(true);
      getDoc(doc(db, 'schools', schoolId))
        .then((snap) => {
          if (!active) return;
          setSchoolStatus(snap.exists() ? ((snap.data() as any).status as string) || null : null);
          setSchoolLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setSchoolStatus(null);
          setSchoolLoading(false);
        });
    } else {
      setSchoolStatus(null);
      setSchoolLoading(false);
    }
    return () => { active = false; };
  }, [profile?.schoolId, profile?.role]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }

  if (!user && !loading) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user && !profile) {
    // Signed in but hasn't completed registration (e.g. an edge case). Send
    // them to login so they choose the proper form-based sign-up flow.
    return <Navigate to="/login" replace />;
  }

  if (profile.status !== 'APPROVED') {
    return <Navigate to="/pending-approval" replace />;
  }

  // Force users who signed in with a temporary password to reset it first.
  if (profile.tempPassword) {
    return <Navigate to="/set-password" replace />;
  }

  if (!roles.includes(profile.role)) {
    return <Navigate to="/" replace />;
  }

  // Block school-affiliated users whose school is paused or terminated.
  if (schoolLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading…
      </div>
    );
  }
  if (schoolStatus === 'SUSPENDED' || schoolStatus === 'TERMINATED') {
    return <SchoolPaused />;
  }

  return <>{children}</>;
}
