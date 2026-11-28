import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDBAbdxDMhTkhDLWE-Ufn1fl8Gljv-o9VY',
  authDomain: 'mahinerp-56ca1.firebaseapp.com',
  projectId: 'mahinerp-56ca1',
  storageBucket: 'mahinerp-56ca1.firebasestorage.app',
  messagingSenderId: '447420348585',
  appId: '1:447420348585:web:9aa413ac98acf065c511b8'
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function cleanUp() {
  console.log('Fetching schools...');
  const snap = await getDocs(collection(db, 'schools'));
  for (const docSnap of snap.docs) {
    const schoolId = docSnap.id;
    console.log('Cleaning up school:', schoolId);

    const marksSnap = await getDocs(collection(db, 'schools/' + schoolId + '/marks'));
    console.log('Found marks to delete:', marksSnap.size);
    for (const mDoc of marksSnap.docs) {
        await deleteDoc(doc(db, 'schools/' + schoolId + '/marks', mDoc.id));
    }

    const subSnap = await getDocs(collection(db, 'schools/' + schoolId + '/subjects'));
    console.log('Found subjects to delete:', subSnap.size);
    for (const sDoc of subSnap.docs) {
        await deleteDoc(doc(db, 'schools/' + schoolId + '/subjects', sDoc.id));
    }
  }
  console.log('Cleanup finished.');
  process.exit(0);
}
cleanUp();
