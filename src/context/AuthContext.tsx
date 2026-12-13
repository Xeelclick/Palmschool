import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, User, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { UserProfile, Role, UserStatus } from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  needsProfile: boolean;
  createUser: (opts: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    role: Role;
    schoolName?: string;
    schoolCode?: string;
    referredBy?: string;
    referralCode?: string;
    schoolId?: string;
  }) => Promise<void>;
  googleSignIn: () => Promise<void>;
  completeProfile: (opts: { role: Role; schoolName?: string; referredBy?: string; schoolId?: string; schoolCode?: string }) => Promise<void>;
  claimSuperAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({} as AuthContextValue);

const googleProvider = new GoogleAuthProvider();

// Strip undefined values recursively so Firestore never rejects a write with
// "Unsupported field value: undefined" (belt-and-suspenders on top of the
// conditional-spread fixes).
function sanitize(obj: any): any {
  if (Array.isArray(obj)) return obj.map(sanitize);
  if (obj && typeof obj === 'object') {
    const out: any = {};
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (v !== undefined) out[k] = sanitize(v);
    }
    return out;
  }
  return obj;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);

  // Auth resolving alone does not finish loading: for a signed-in user we also
  // wait for their profile document, otherwise a hard refresh briefly sees
  // user set + profile null and ProtectedRoute sends them to login to register.
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      // Signed out (or auth not resolved yet): finished loading once auth settles.
      setLoading(!authReady);
      return;
    }
    // Signed in: wait for the profile snapshot before flagging loaded.
    setLoading(true);
    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
      setLoading(false);
    });
    return unsub;
  }, [user, authReady]);

  const createUser = async (opts) => {
    const { createUserWithEmailAndPassword } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, opts.email, opts.password);
    await setDoc(doc(db, 'users', cred.user.uid), sanitize({
      uid: cred.user.uid,
      name: opts.name,
      email: opts.email,
      phone: opts.phone || '',
      role: opts.role,
      // Teachers & parents join an approved school and need no further approval;
      // directors/creators wait for admin approval.
      status: (opts.role === 'TEACHER' || opts.role === 'PARENT' ? 'APPROVED' : 'PENDING') as UserStatus,
      schoolName: opts.schoolName || '',
      schoolCode: opts.schoolCode || '',
      referredBy: opts.referredBy || '',
      referralCode: opts.referralCode || '',
      schoolId: opts.schoolId || '',
      ...(opts.role === 'PARTNER' ? { earnings: { pending: 0, totalEarned: 0, paidOut: 0 } } : {}),
      createdAt: serverTimestamp(),
    }));
  };

  const googleSignIn = async () => {
    // Sign in only — do NOT auto-create a profile here. New Google users have
    // no profile yet, so ProtectedRoute sends them to login/registration.
    // they pick their role (parent / staff / director) and enter their school
    // invite code before an account is created.
    await signInWithPopup(auth, googleProvider);
  };

  // For Google sign-in users who have no profile yet: complete their setup.
  const completeProfile = async (opts: { role: Role; schoolName?: string; referredBy?: string; schoolId?: string; schoolCode?: string }) => {
    if (!user) throw new Error('Not signed in.');
    await setDoc(doc(db, 'users', user.uid), sanitize({
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'User',
      email: user.email || '',
      role: opts.role,
      // Teachers & parents join an approved school and need no further approval;
      // directors/creators wait for admin approval.
      status: (opts.role === 'TEACHER' || opts.role === 'PARENT' ? 'APPROVED' : 'PENDING') as UserStatus,
      schoolName: opts.schoolName || '',
      schoolCode: opts.schoolCode || '',
      schoolId: opts.schoolId || '',
      referredBy: opts.referredBy || '',
      referralCode: opts.role === 'PARTNER' ? 'PW-' + Math.random().toString(36).slice(2, 8).toUpperCase() : '',
      ...(opts.role === 'PARTNER' ? { earnings: { pending: 0, totalEarned: 0, paidOut: 0 } } : {}),
      createdAt: serverTimestamp(),
    }));
  };

  // Promote the signed-in account to Super Admin. Only allowed when the
  // account's email matches the designated admin email (checked in the UI);
  // Firestore rules only let a user write their own profile, so this can't be
  // used to change anyone else's role.
  const claimSuperAdmin = async () => {
    if (!user) throw new Error('Not signed in.');
    await setDoc(doc(db, 'users', user.uid), sanitize({
      uid: user.uid,
      name: profile?.name || user.displayName || user.email?.split('@')[0] || 'Admin',
      email: user.email || '',
      phone: profile?.phone || '',
      role: 'SUPER_ADMIN' as Role,
      status: 'APPROVED' as UserStatus,
      schoolName: profile?.schoolName || '',
      schoolCode: profile?.schoolCode || '',
      schoolId: profile?.schoolId || '',
      referredBy: profile?.referredBy || '',
      referralCode: profile?.referralCode || '',
      createdAt: profile?.createdAt || serverTimestamp(),
    }));
  };

  const needsProfile = Boolean(user) && !profile && !loading;

  return (
    <AuthContext.Provider value={{ user, profile, loading, needsProfile, createUser, googleSignIn, completeProfile, claimSuperAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
