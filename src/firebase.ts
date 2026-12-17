import { initializeApp } from "firebase/app";
import { browserSessionPersistence, getAuth, setPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Public Firebase web configuration for the shared StudyFlow service.
// These values are intentionally included in the client so that a fresh
// clone, downloaded copy, or Codespace can use the same backend without
// requiring each user to create their own Firebase project or .env.local.
// Optional VITE_* variables can override these defaults for maintainers.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCy7Lge77r4tQcVRh8MuHR-YOdR8zT1DSY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "studyflow-bf0e9.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "studyflow-bf0e9",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "studyflow-bf0e9.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "174720698562",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:174720698562:web:980eb978b2178b6e47935b",
};

export const configured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);
const app = configured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
// Keep sign-in only for this browser tab session. Closing the tab/browser
// clears the session; the user must sign in again when opening StudyFlow.
export const authPersistenceReady = auth
  ? setPersistence(auth, browserSessionPersistence)
  : Promise.resolve();
export const db = app ? getFirestore(app) : null;
