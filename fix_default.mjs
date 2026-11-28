import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDBAbdxDMhTkhDLWE-Ufn1fl8Gljv-o9VY",
  authDomain: "mahinerp-56ca1.firebaseapp.com",
  projectId: "mahinerp-56ca1",
  storageBucket: "mahinerp-56ca1.firebasestorage.app",
  messagingSenderId: "447420348585",
  appId: "1:447420348585:web:9aa413ac98acf065c511b8"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function fixDefaultSchool() {
  await setDoc(doc(db, 'schools', 'default_school'), {
    schoolName: "Default School",
    adminEmail: "shopthakurgaon@gmail.com",
    createdAt: new Date().toISOString()
  });
  console.log("Fixed default_school");
  process.exit(0);
}

fixDefaultSchool().catch(console.error);
