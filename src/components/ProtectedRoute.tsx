import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Role } from '../types';

interface Props {
  roles: Role[];
  children: ReactNode;
}

/** Gate: must be signed in, approved by admin, and have an allowed role. */
export default function ProtectedRoute({ roles, children }: Props) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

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
    // Signed in but hasn't completed their profile (e.g. Google sign-in).
    return <Navigate to="/complete-profile" replace />;
  }

  if (profile.status !== 'APPROVED') {
    return <Navigate to="/pending-approval" replace />;
  }

  if (!roles.includes(profile.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
