import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';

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

async function checkUser() {
  const usersRef = collection(db, 'users');
  const q1 = query(usersRef, where('email', '==', 'shopthakurgaon@gmail.com'));
  const snap1 = await getDocs(q1);
  snap1.forEach(doc => {
    console.log(`shopthakurgaon@gmail.com is in school: ${doc.data().schoolId}`);
  });

  const q2 = query(usersRef, where('email', '==', 'shopdinajpur@gmail.com'));
  const snap2 = await getDocs(q2);
  snap2.forEach(doc => {
    console.log(`shopdinajpur@gmail.com is in school: ${doc.data().schoolId}`);
  });
  process.exit(0);
}

checkUser().catch(console.error);
