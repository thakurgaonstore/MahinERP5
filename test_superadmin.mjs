import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBoyCl6-ysAGxa7kqDzo8gokUa8ciUSaGE",
  authDomain: "mahinerp1.firebaseapp.com",
  projectId: "mahinerp1",
  storageBucket: "mahinerp1.firebasestorage.app",
  messagingSenderId: "346634673915",
  appId: "1:346634673915:web:732ca7a105bd4f5aca1a5e"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function check() {
  const userRef = doc(db, 'users', '8nsVAEVThFP4valXHxj34NmXsLA2');
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    console.log("Firestore user doc exists:", snap.data());
  } else {
    console.log("Firestore user doc DOES NOT EXIST for 8nsVAEVThFP4valXHxj34NmXsLA2!");
  }
}

check().catch(console.error);
