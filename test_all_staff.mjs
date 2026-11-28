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
  const defaultStaffRef = collection(db, 'schools', 'default_school', 'staff');
  const snap1 = await getDocs(defaultStaffRef);
  console.log(`Found ${snap1.size} staff members in default_school`);
  snap1.forEach(doc => {
    const data = doc.data();
    console.log(`- ID: ${doc.id}, Name: ${data.nameEn}, Phone: "${data.phone}", Password: "${data.password}"`);
  });

  const s001StaffRef = collection(db, 'schools', 's-001', 'staff');
  const snap2 = await getDocs(s001StaffRef);
  console.log(`Found ${snap2.size} staff members in s-001`);
  snap2.forEach(doc => {
    const data = doc.data();
    console.log(`- ID: ${doc.id}, Name: ${data.nameEn}, Phone: "${data.phone}", Password: "${data.password}"`);
  });

  process.exit(0);
}

checkStaff().catch(console.error);
