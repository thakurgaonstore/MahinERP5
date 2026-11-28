import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// TODO: Replace with your app's Firebase project configuration
// These values should be placed in a .env file in the root of MahinERP
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBxuDWGlluO5StMqqHTU01Pg0MWiQpDO_Q",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mahinerp5.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mahinerp5",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mahinerp5.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "570442110274",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:570442110274:web:707f9d55f5ec717ef4e4db"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
