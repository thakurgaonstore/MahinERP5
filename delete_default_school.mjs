import { initializeApp } from 'firebase/app';
import { getFirestore, doc, deleteDoc, getDocs, collection, getDoc, updateDoc } from 'firebase/firestore';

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

const SUBCOLLECTIONS = [
  'settings', 'students', 'attendance', 'staff', 'invoices', 
  'transactions', 'marks', 'subjects', 'inventory', 'images', 'sms_logs', 'employees'
];

async function deleteDefaultSchool() {
  const schoolId = 'default_school';
  console.log('Deleting school:', schoolId);
  
  for (const subCol of SUBCOLLECTIONS) {
    const querySnapshot = await getDocs(collection(db, 'schools', schoolId, subCol));
    const deletePromises = [];
    querySnapshot.forEach((document) => {
      deletePromises.push(deleteDoc(document.ref));
    });
    await Promise.all(deletePromises);
    console.log(`Deleted subcollection: ${subCol}`);
  }

  await deleteDoc(doc(db, 'schools', schoolId));
  console.log('Deleted root document');
  
  // Also clean up users assigned to this school
  const usersSnap = await getDocs(collection(db, 'users'));
  for (const userDoc of usersSnap.docs) {
    if (userDoc.data().schoolId === schoolId) {
      await deleteDoc(userDoc.ref);
      console.log(`Deleted user profile for ${userDoc.id}`);
    }
  }

  console.log('Done!');
  process.exit(0);
}

deleteDefaultSchool().catch(console.error);
