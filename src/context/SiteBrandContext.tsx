import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import fallbackLogo from '../assets/website-logo.jpg';

interface SiteBrandValue {
  /** Current site logo (data URL from Firestore, or the bundled fallback). */
  logoUrl: string;
  /** True while a logo upload is in progress. */
  uploading: boolean;
  /** Persist a new site logo. Super admin only per Firestore rules. */
  uploadLogo: (dataUrl: string) => Promise<void>;
}

const SiteBrandContext = createContext<SiteBrandValue>({
  logoUrl: fallbackLogo,
  uploading: false,
  uploadLogo: async () => {},
});

export function SiteBrandProvider({ children }: { children: ReactNode }) {
  const [logoUrl, setLogoUrl] = useState<string>(fallbackLogo);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { logoUrl?: string };
          if (data.logoUrl && data.logoUrl.startsWith('data:image')) {
            setLogoUrl(data.logoUrl);
            return;
          }
        }
        setLogoUrl(fallbackLogo);
      },
      () => setLogoUrl(fallbackLogo),
    );
    return unsub;
  }, []);

  const uploadLogo = useCallback(async (dataUrl: string) => {
    setUploading(true);
    try {
      await setDoc(doc(db, 'settings', 'site'), { logoUrl: dataUrl }, { merge: true });
      setLogoUrl(dataUrl);
    } finally {
      setUploading(false);
    }
  }, []);

  return (
    <SiteBrandContext.Provider value={{ logoUrl, uploading, uploadLogo }}>
      {children}
    </SiteBrandContext.Provider>
  );
}

export function useSiteBrand() {
  return useContext(SiteBrandContext);
}
