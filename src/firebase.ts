import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

// IMPORTANT: Replace with your real Firebase config (from your
// `firebase-applet-config.json` / Firebase console) before deploying.
const firebaseConfig = {
  apiKey: 'AIzaSyAo6buuLdENYw5yg0i1hE6uJrzftxMp-bo',
  authDomain: 'seventh-abacus-468813-r4.firebaseapp.com',
  projectId: 'seventh-abacus-468813-r4',
  storageBucket: 'seventh-abacus-468813-r4.firebasestorage.app',
  messagingSenderId: '870557426653',
  appId: '1:870557426653:web:efa9920ddef19838a44c34',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
