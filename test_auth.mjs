import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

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

async function checkStaff() {
  const staffRef = collection(db, 'schools', 'default_school', 'staff');
  const snap = await getDocs(staffRef);
  console.log(`Found ${snap.size} staff members in default_school`);
  snap.forEach(doc => {
    const data = doc.data();
    console.log(`- ID: ${doc.id}, Name: ${data.nameEn}, Phone: "${data.phone}", Password: "${data.password}"`);
  });
  process.exit(0);
}

checkStaff().catch(console.error);
