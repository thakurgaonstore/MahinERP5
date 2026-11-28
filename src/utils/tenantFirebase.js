import { initializeApp, deleteApp, getApps } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs, limit, query } from 'firebase/firestore';
import { exportTenantData } from './tenantManager';

/**
 * Tests connection to a remote/dedicated Firebase project
 * @param {Object} config - Firebase configuration object { apiKey, projectId, ... }
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export const testDedicatedConnection = async (config) => {
  if (!config || !config.projectId || !config.apiKey) {
    return { success: false, message: 'প্রজেক্ট আইডি (Project ID) এবং এপিআই কি (API Key) বাধ্যতামূলক।' };
  }

  const testAppName = `test_conn_${Date.now()}`;
  let tempApp = null;

  try {
    tempApp = initializeApp(config, testAppName);
    const tempDb = getFirestore(tempApp);
    
    // Quick probe to test connectivity and read capability
    const probeQuery = query(collection(tempDb, '_system_probe_'), limit(1));
    await getDocs(probeQuery);

    return { 
      success: true, 
      message: `✅ সফলভাবে Firebase প্রজেক্ট (${config.projectId}) এর সাথে সংযুক্ত হয়েছে!` 
    };
  } catch (error) {
    console.error("Firebase connection test failed:", error);
    
    // Even if permission is denied, it means network & project ID are valid
    if (error.code === 'permission-denied') {
      return {
        success: true,
        message: `⚠️ প্রজেক্ট সংযুক্ত হয়েছে, তবে Firestore Security Rules চেক করুন (Permission Denied)।`
      };
    }
    
    return {
      success: false,
      message: `❌ সংযোগ ব্যর্থ: ${error.message || 'Firebase Credentials ভুল বা প্রজেক্ট অস্তিত্বহীন।'}`
    };
  } finally {
    if (tempApp) {
      try {
        await deleteApp(tempApp);
      } catch (e) {
        // cleanup ignore
      }
    }
  }
};

/**
 * Seeds a fresh, complete tenant data structure in a dedicated Firestore database.
 * @param {Firestore} targetDb - Target Firestore instance
 * @param {string} schoolId - School Tenant Code (e.g. s-002)
 * @param {Object} schoolData - Basic school profile data
 */
export const seedTenantStructure = async (targetDb, schoolId, schoolData = {}) => {
  if (!targetDb || !schoolId) throw new Error("Target DB and School ID are required.");

  const cleanId = schoolId.trim().toLowerCase();

  // 1. Root School Document
  await setDoc(doc(targetDb, 'schools', cleanId), {
    schoolNameEn: schoolData.schoolNameEn || 'Model High School',
    schoolNameBn: schoolData.schoolNameBn || 'মডেল হাই স্কুল',
    adminEmail: schoolData.adminEmail || '',
    subscriptionExpiry: schoolData.subscriptionExpiry || '2030-12-31',
    customDomain: (schoolData.customDomain || '').trim().toLowerCase(),
    status: 'Active',
    databaseType: 'Dedicated',
    createdAt: new Date().toISOString()
  }, { merge: true });

  // 2. Global Settings Document
  await setDoc(doc(targetDb, 'schools', cleanId, 'settings', 'global'), {
    schoolNameEn: schoolData.schoolNameEn || 'Model High School',
    schoolNameBn: schoolData.schoolNameBn || 'মডেল হাই স্কুল',
    phone: schoolData.phone || '01700000000',
    email: schoolData.adminEmail || 'info@school.edu',
    addressBn: 'বাংলাদেশ',
    addressEn: 'Bangladesh',
    sloganBn: 'একটি আধুনিক ডিজিটাল শিক্ষা প্রতিষ্ঠান',
    sloganEn: 'A Modern Digital Educational Institution',
    currency: '৳',
    currentSession: '2026',
    reportCardTemplate: schoolData.reportCardTemplate || 'standard',
    modules: {
      hostel: schoolData.modules?.hostel ?? true,
      hr: schoolData.modules?.hr ?? true,
      inventory: schoolData.modules?.inventory ?? true,
      accounts: schoolData.modules?.accounts ?? true,
      homework: schoolData.modules?.homework ?? true,
      notices: schoolData.modules?.notices ?? true
    }
  }, { merge: true });

  // 3. Academic Settings (Classes, Grading, Sessions, Default Exams)
  const defaultClasses = [
    'Play', 'Nursery', 'KG',
    'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
    'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'
  ];

  const defaultGradingRules = [
    { min: 80, grade: 'A+', point: 5.0, remarksEn: 'Outstanding', remarksBn: 'চমৎকার' },
    { min: 70, grade: 'A', point: 4.0, remarksEn: 'Very Good', remarksBn: 'খুব ভালো' },
    { min: 60, grade: 'A-', point: 3.5, remarksEn: 'Good', remarksBn: 'ভালো' },
    { min: 50, grade: 'B', point: 3.0, remarksEn: 'Satisfactory', remarksBn: 'সন্তোষজনক' },
    { min: 40, grade: 'C', point: 2.0, remarksEn: 'Average', remarksBn: 'চলনসই' },
    { min: 33, grade: 'D', point: 1.0, remarksEn: 'Needs Improvement', remarksBn: 'উন্নতি প্রয়োজন' },
    { min: 0, grade: 'F', point: 0.0, remarksEn: 'Fail', remarksBn: 'অকৃতকার্য' }
  ];

  const defaultExams = [
    { name: '1st Term Exam', nameEn: '1st Term Exam', totalMarks: 100 },
    { name: 'Half Yearly Exam', nameEn: 'Half Yearly Exam', totalMarks: 100 },
    { name: 'Annual Exam', nameEn: 'Annual Exam', totalMarks: 100 }
  ];

  await setDoc(doc(targetDb, 'schools', cleanId, 'settings', 'academic'), {
    sessions: ['2025', '2026', '2027'],
    classes: defaultClasses,
    gradingRules: defaultGradingRules,
    exams: defaultExams,
    holidays: []
  }, { merge: true });

  // 4. Website Settings Document
  await setDoc(doc(targetDb, 'schools', cleanId, 'settings', 'website'), {
    header: {
      schoolNameBn: schoolData.schoolNameBn || 'মডেল হাই স্কুল',
      schoolNameEn: schoolData.schoolNameEn || 'Model High School',
      slogan: 'জ্ঞান, প্রযুক্তি ও মূল্যবোধের সমন্বয়ে আলোকিত আগামী গড়ার অঙ্গীকার',
      topPhone: schoolData.phone || '01700000000',
      topEmail: schoolData.adminEmail || 'info@school.edu'
    },
    updatedAt: new Date().toISOString()
  }, { merge: true });

  return { success: true, message: `স্কুল ${cleanId} এর বেস স্ট্রাকচার সফলভাবে তৈরি হয়েছে!` };
};

/**
 * 1-Click Clone / Migration: Copies all data of a tenant from Central DB to a Dedicated DB
 * @param {string} schoolId - Tenant Code to clone
 * @param {Firestore} targetDb - Target Dedicated Firestore instance
 * @param {Function} onProgress - Progress status callback
 */
export const cloneTenantToDedicated = async (schoolId, targetDb, onProgress = () => {}) => {
  if (!schoolId || !targetDb) throw new Error("School ID and Target DB are required");

  onProgress("১/৩: সেন্ট্রাল শেয়ার্ড ডাটাবেস থেকে সকল ডাটা এক্সপোর্ট করা হচ্ছে...");
  const exportData = await exportTenantData(schoolId);

  onProgress("২/৩: ডেডিকেটেড ফায়ারবেসে রুট ডকুমেন্ট রিস্টোর করা হচ্ছে...");
  await setDoc(doc(targetDb, 'schools', schoolId), {
    ...exportData.rootDoc,
    databaseType: 'Dedicated',
    migratedAt: new Date().toISOString()
  });

  onProgress("৩/৩: সাব-কালেকশনসমূহ (শিক্ষার্থী, হাজিরা, হিসাব, মার্কস) ট্রান্সফার করা হচ্ছে...");
  let totalDocs = 0;
  if (exportData.subcollections) {
    for (const [subColName, docsObj] of Object.entries(exportData.subcollections)) {
      const docEntries = Object.entries(docsObj);
      for (const [docId, docData] of docEntries) {
        await setDoc(doc(targetDb, 'schools', schoolId, subColName, docId), docData);
        totalDocs++;
      }
    }
  }

  onProgress(`✅ সফলভাবে সম্পন্ন! সর্বমোট ${totalDocs} টি রেকর্ড ডেডিকেটেড ফায়ারবেসে ট্রান্সফার হয়েছে।`);
  return { success: true, totalDocs };
};
