import { getApp, getApps, initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY || "demo-api-key",
  authDomain:
    import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "family-travels-wilby720.firebaseapp.com",
  projectId:
    import.meta.env.PUBLIC_FIREBASE_PROJECT_ID || "family-travels-wilby720",
  storageBucket:
    import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "family-travels-wilby720.firebasestorage.app",
  messagingSenderId:
    import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "683117904107",
  appId:
    import.meta.env.PUBLIC_FIREBASE_APP_ID ||
    "1:683117904107:web:743d59ccf0cebc0eb0beae",
};

export const isEmulatorMode =
  import.meta.env.DEV && import.meta.env.PUBLIC_USE_EMULATORS === "true";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

declare global {
  var __familyTravelsEmulatorsConnected: boolean | undefined;
}

if (isEmulatorMode && typeof window !== "undefined" && !globalThis.__familyTravelsEmulatorsConnected) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  globalThis.__familyTravelsEmulatorsConnected = true;
}
