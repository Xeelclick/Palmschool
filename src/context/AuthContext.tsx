import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, User, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { doc, onSnapshot, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      setProfile(snap.exists() ? (snap.data() as UserProfile) : null);
    });
    return unsub;
  }, [user]);

  const createUser = async (opts) => {
    const { createUserWithEmailAndPassword } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, opts.email, opts.password);
    await setDoc(doc(db, 'users', cred.user.uid), {
      uid: cred.user.uid,
      name: opts.name,
      email: opts.email,
      phone: opts.phone || '',
      role: opts.role,
      // Parents auto-activate (they only see their own children).
      status: (opts.role === 'PARENT' ? 'APPROVED' : 'PENDING') as UserStatus,
      schoolName: opts.schoolName || '',
      schoolCode: opts.schoolCode || '',
      referredBy: opts.referredBy || '',
      referralCode: opts.referralCode || '',
      schoolId: opts.schoolId || '',
      earnings: opts.role === 'PARTNER' ? { pending: 0, totalEarned: 0, paidOut: 0 } : undefined,
      createdAt: serverTimestamp(),
    });
  };

  const googleSignIn = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    // On first Google sign-in, auto-create a real member profile so the user
    // is saved as a registered member (role: PARENT by default; can be upgraded
    // by a Super Admin later).
    const uid = cred.user.uid;
    const existing = await getDoc(doc(db, 'users', uid));
    if (!existing.exists()) {
      await setDoc(doc(db, 'users', uid), {
        uid,
        name: cred.user.displayName || cred.user.email?.split('@')[0] || 'User',
        email: cred.user.email || '',
        phone: '',
        role: 'PARENT',
        status: 'APPROVED',
        schoolName: '',
        schoolCode: '',
        schoolId: '',
        referredBy: '',
        referralCode: '',
        createdAt: serverTimestamp(),
      });
    }
  };

  // For Google sign-in users who have no profile yet: complete their setup.
  const completeProfile = async (opts: { role: Role; schoolName?: string; referredBy?: string; schoolId?: string; schoolCode?: string }) => {
    if (!user) throw new Error('Not signed in.');
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'User',
      email: user.email || '',
      role: opts.role,
      status: 'PENDING' as UserStatus,
      schoolName: opts.schoolName || '',
      schoolCode: opts.schoolCode || '',
      schoolId: opts.schoolId || '',
      referredBy: opts.referredBy || '',
      referralCode: opts.role === 'PARTNER' ? 'PW-' + Math.random().toString(36).slice(2, 8).toUpperCase() : '',
      earnings: opts.role === 'PARTNER' ? { pending: 0, totalEarned: 0, paidOut: 0 } : undefined,
      createdAt: serverTimestamp(),
    });
  };

  // Promote the signed-in account to Super Admin. Only allowed when the
  // account's email matches the designated admin email (checked in the UI);
  // Firestore rules only let a user write their own profile, so this can't be
  // used to change anyone else's role.
  const claimSuperAdmin = async () => {
    if (!user) throw new Error('Not signed in.');
    await setDoc(doc(db, 'users', user.uid), {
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
    });
  };

  const needsProfile = Boolean(user) && !profile && !loading;

  return (
    <AuthContext.Provider value={{ user, profile, loading, needsProfile, createUser, googleSignIn, completeProfile, claimSuperAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
