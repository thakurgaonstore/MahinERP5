import { db } from '../firebase/config';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc, updateDoc, query, where } from 'firebase/firestore';

// Define all known subcollections for a school tenant
const SUBCOLLECTIONS = [
  'settings', // global, academic, website, accounts, branding, fees, hr, sms, hostel, notification, admission
  'students',
  'attendance',
  'staff_attendance',
  'staff',
  'employees',
  'invoices',
  'hostel_invoices',
  'transactions',
  'fee_collections',
  'admission_sales',
  'marks',
  'exams',
  'exam_routines',
  'admit_cards',
  'seat_plans',
  'subjects',
  'inventory',
  'inventory_categories',
  'inventory_logs',
  'library_books',
  'library_issues',
  'transport_routes',
  'transport_vehicles',
  'hostel_buildings',
  'hostel_rooms',
  'hostel_students',
  'certificates',
  'images',
  'sms_logs',
  'notices',
  'homeworks',
  'direct_messages',
  'leave_applications',
  'online_admissions',
  'inquiries',
  'website_cms',
  'activity_logs',
  'student_inventory_dues',
  'student_library_dues'
];

/**
 * Deep Deletes a school tenant and all its subcollections.
 */
export const deepDeleteTenant = async (schoolId) => {
  if (!schoolId) throw new Error("School ID required");
  
  // 1. Delete all documents in all subcollections
  for (const subCol of SUBCOLLECTIONS) {
    const querySnapshot = await getDocs(collection(db, 'schools', schoolId, subCol));
    const deletePromises = [];
    querySnapshot.forEach((document) => {
      deletePromises.push(deleteDoc(document.ref));
    });
    // Wait for this subcollection to finish before starting the next to avoid overwhelming the network
    await Promise.all(deletePromises);
  }

  // 2. Delete the root school document
  await deleteDoc(doc(db, 'schools', schoolId));
  return true;
};

/**
 * Exports all data for a specific school tenant into a JSON object.
 */
export const exportTenantData = async (schoolId) => {
  if (!schoolId) throw new Error("School ID required");
  
  const exportData = {
    schoolId,
    timestamp: new Date().toISOString(),
    rootDoc: null,
    subcollections: {}
  };

  // 1. Fetch Root Document
  const rootSnap = await getDoc(doc(db, 'schools', schoolId));
  if (rootSnap.exists()) {
    exportData.rootDoc = rootSnap.data();
  } else {
    throw new Error("School not found!");
  }

  // 2. Fetch all Subcollections
  for (const subCol of SUBCOLLECTIONS) {
    exportData.subcollections[subCol] = {};
    const querySnapshot = await getDocs(collection(db, 'schools', schoolId, subCol));
    querySnapshot.forEach((document) => {
      exportData.subcollections[subCol][document.id] = document.data();
    });
  }

  return exportData;
};

/**
 * Imports tenant data from a parsed JSON object.
 */
export const importTenantData = async (importData) => {
  if (!importData || !importData.schoolId || !importData.rootDoc) {
    throw new Error("Invalid backup file structure.");
  }
  
  const schoolId = importData.schoolId;

  // 1. Restore Root Document
  await setDoc(doc(db, 'schools', schoolId), importData.rootDoc);

  // 2. Restore Subcollections
  if (importData.subcollections) {
    for (const [subColName, docsObj] of Object.entries(importData.subcollections)) {
      const setPromises = [];
      for (const [docId, docData] of Object.entries(docsObj)) {
        setPromises.push(setDoc(doc(db, 'schools', schoolId, subColName, docId), docData));
      }
      await Promise.all(setPromises);
    }
  }

  return schoolId;
};

/**
 * Renames a tenant ID (School Code) by migrating all data to a new ID and updating associated users.
 */
export const renameTenantId = async (oldSchoolId, newSchoolId) => {
  if (!oldSchoolId || !newSchoolId) throw new Error("Both old and new School IDs are required.");
  if (oldSchoolId === newSchoolId) return true;

  // 1. Export Data from Old ID
  const exportData = await exportTenantData(oldSchoolId);
  
  // 2. Change the School ID in the exported data
  exportData.schoolId = newSchoolId;
  
  // 3. Import Data to New ID
  await importTenantData(exportData);
  
  // 4. Update all users associated with this school
  const usersQ = query(collection(db, 'users'), where('schoolId', '==', oldSchoolId));
  const usersSnap = await getDocs(usersQ);
  const userUpdatePromises = [];
  usersSnap.forEach((userDoc) => {
    userUpdatePromises.push(updateDoc(userDoc.ref, { schoolId: newSchoolId }));
  });
  await Promise.all(userUpdatePromises);
  
  // 5. Deep Delete Old Tenant
  await deepDeleteTenant(oldSchoolId);
  
  return true;
};
