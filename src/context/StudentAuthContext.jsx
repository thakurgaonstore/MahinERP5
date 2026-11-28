import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb, resetActiveTenantDb } from '../firebase/config';
import { collection, query, where, getDocs, doc, getDoc, updateDoc, limit } from 'firebase/firestore';
import { 
  hashPassword, 
  verifyPassword, 
  checkLoginLockout, 
  recordFailedLogin, 
  clearLoginLockout 
} from '../utils/cryptoHelper';

const StudentAuthContext = createContext();

export function useStudentAuth() {
  return useContext(StudentAuthContext);
}

export const StudentAuthProvider = ({ children }) => {
  const [currentStudent, setCurrentStudent] = useState(null);
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [studentLoading, setStudentLoading] = useState(true);

  useEffect(() => {
    // Restore session from localStorage on mount
    const stored = localStorage.getItem('studentAuth');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.id && parsed.schoolId) {
          setCurrentStudent(parsed);
          // Also fetch school details & switch DB if dedicated
          (async () => {
            try {
              let merged = {};
              const rootSnap = await getDoc(doc(defaultDb, 'schools', parsed.schoolId));
              if (rootSnap.exists()) {
                const sData = rootSnap.data();
                if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
                  try {
                    const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, parsed.schoolId);
                    switchActiveTenantDb(dedicated.db, dedicated.auth, parsed.schoolId);
                  } catch (e) {
                    console.error("Dedicated DB switch error:", e);
                  }
                }
                merged = { ...sData };
              }
              const globalSnap = await getDoc(doc(db, 'schools', parsed.schoolId, 'settings', 'global'));
              if (globalSnap.exists()) merged = { ...merged, ...globalSnap.data() };
              setSchoolInfo(merged);
            } catch (err) {
              console.error("Error fetching school global info:", err);
            }
          })();
        }
      } catch (err) {
        console.error("Error parsing stored studentAuth:", err);
      }
    }
    setStudentLoading(false);
  }, []);

  const loginStudent = async (schoolCode, mobile, password) => {
    try {
      const cleanSchoolCode = (schoolCode || '').trim();
      const cleanMobile = (mobile || '').trim();
      const cleanPassword = (password || '').trim();

      if (!cleanSchoolCode || !cleanMobile || !cleanPassword) {
        return { success: false, message: 'স্কুল আইডি, মোবাইল এবং পাসওয়ার্ড অবশ্যই দিতে হবে।' };
      }

      // Brute-force protection: Check if user session is currently locked
      const lockoutKey = `st_${cleanSchoolCode}_${cleanMobile}`;
      const lockoutStatus = checkLoginLockout(lockoutKey);
      if (lockoutStatus.isLocked) {
        return { 
          success: false, 
          message: `⚠️ অতিরিক্ত ভুল পাসওয়ার্ড দেওয়ার কারণে লগইন লক করা হয়েছে। দয়া করে ${lockoutStatus.remainingSeconds} সেকেন্ড পর আবার চেষ্টা করুন।` 
        };
      }

      // 1. Verify school exists in central registry (defaultDb)
      const schoolDocRef = doc(defaultDb, 'schools', cleanSchoolCode);
      const schoolDocSnap = await getDoc(schoolDocRef);
      if (!schoolDocSnap.exists()) {
        return { success: false, message: 'ভুল স্কুল কোড! এই কোডের কোনো স্কুল পাওয়া যায়নি।' };
      }

      const schoolData = schoolDocSnap.data() || {};
      const schoolName = schoolData.schoolName || schoolData.schoolNameEn || schoolData.schoolNameBn || 'School Portal';
      const logoUrl = schoolData.logoUrl || '';

      // Auto-switch to dedicated Firebase if this school is configured as Dedicated
      if (schoolData.databaseType === 'Dedicated' && schoolData.dedicatedFirebaseConfig?.projectId) {
        try {
          const dedicated = getDedicatedTenantFirebase(schoolData.dedicatedFirebaseConfig, cleanSchoolCode);
          switchActiveTenantDb(dedicated.db, dedicated.auth, cleanSchoolCode);
        } catch (e) {
          console.error("Dedicated DB switch error:", e);
        }
      }

      // 2. Fetch global settings for branding if available (1 document read)
      let mergedInfo = { ...schoolData };
      try {
        const globalSnap = await getDoc(doc(db, 'schools', cleanSchoolCode, 'settings', 'global'));
        if (globalSnap.exists()) {
          mergedInfo = { ...mergedInfo, ...globalSnap.data() };
        }
      } catch (e) {
        console.error("Error fetching global settings:", e);
      }
      setSchoolInfo(mergedInfo);

      // 3. Ultra-fast targeted query (Max 1 document read instead of entire school scan!)
      const studentsRef = collection(db, 'schools', cleanSchoolCode, 'students');
      
      const digits = cleanMobile.replace(/[^0-9]/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
      const phoneCandidates = [
        cleanMobile,
        digits,
        last10 ? '0' + last10 : null,
        last10 ? '880' + last10 : null,
        last10 ? '+880' + last10 : null,
        last10
      ].filter(Boolean);
      const uniqueCandidates = [...new Set(phoneCandidates)];

      let foundDoc = null;

      // Primary check: aMobile with limit(1)
      if (uniqueCandidates.length > 0) {
        const q1 = query(studentsRef, where('aMobile', 'in', uniqueCandidates.slice(0, 10)), limit(1));
        const snap1 = await getDocs(q1);
        if (!snap1.empty) {
          const d = snap1.docs[0];
          foundDoc = { id: d.id, ...d.data() };
        }
      }

      // Secondary check: guardMobile with limit(1)
      if (!foundDoc && uniqueCandidates.length > 0) {
        const q2 = query(studentsRef, where('guardMobile', 'in', uniqueCandidates.slice(0, 10)), limit(1));
        const snap2 = await getDocs(q2);
        if (!snap2.empty) {
          const d = snap2.docs[0];
          foundDoc = { id: d.id, ...d.data() };
        }
      }

      // Tertiary check: aRegId / Student ID card
      if (!foundDoc) {
        const q3 = query(studentsRef, where('aRegId', '==', cleanMobile), limit(1));
        const snap3 = await getDocs(q3);
        if (!snap3.empty) {
          const d = snap3.docs[0];
          foundDoc = { id: d.id, ...d.data() };
        }
      }

      // Quaternary check: idCardNo
      if (!foundDoc) {
        const q4 = query(studentsRef, where('idCardNo', '==', cleanMobile), limit(1));
        const snap4 = await getDocs(q4);
        if (!snap4.empty) {
          const d = snap4.docs[0];
          foundDoc = { id: d.id, ...d.data() };
        }
      }

      if (!foundDoc) {
        recordFailedLogin(lockoutKey);
        return { success: false, message: 'এই মোবাইল নম্বর বা আইডি কার্ডের কোনো শিক্ষার্থী পাওয়া যায়নি।' };
      }

      // 4. Verify password with Cryptographic Hashing + Backwards Compatibility
      const savedPass = (foundDoc.aPassword || foundDoc.password || '').trim();
      const defaultPass = last10.slice(-6) || '123456';

      let passMatches = false;
      let shouldMigrateToHash = false;

      if (savedPass) {
        const verification = await verifyPassword(cleanPassword, savedPass);
        passMatches = verification.matches;
        if (verification.isLegacyPlain) {
          shouldMigrateToHash = true;
        }
      } else {
        // Allow fallback default password if admin hasn't explicitly set one yet
        passMatches = (cleanPassword === '123456' || cleanPassword === defaultPass);
        if (passMatches) {
          shouldMigrateToHash = true;
        }
      }

      if (!passMatches) {
        const failedResult = recordFailedLogin(lockoutKey);
        if (failedResult.isLocked) {
          return { 
            success: false, 
            message: `⚠️ পরপর ৫ বার ভুল পাসওয়ার্ড দেয়া হয়েছে! নিরাপত্তার জন্য একাউন্ট ৩ মিনিটের জন্য সাময়িক লক করা হয়েছে।` 
          };
        }
        return { 
          success: false, 
          message: `ভুল পাসওয়ার্ড! (যদি প্রথমবার লগইন করেন, তবে ডিফল্ট পাসওয়ার্ড 123456 বা মোবাইল নম্বরের শেষ ৬ ডিজিট চেষ্টা করুন)` 
        };
      }

      // Clear any lockout on successful password match
      clearLoginLockout(lockoutKey);

      // 5. Seamless Self-Migration: Automatically upgrade plain password to SHA-256 hash in Firestore
      if (shouldMigrateToHash) {
        hashPassword(cleanPassword).then(hashed => {
          updateDoc(doc(db, 'schools', cleanSchoolCode, 'students', foundDoc.id), {
            aPassword: hashed
          }).catch(err => console.error("Password auto-hash migration error:", err));
        });
      }

      // 6. Auth Success Session Persistence
      const sessionData = {
        id: foundDoc.id,
        schoolId: cleanSchoolCode,
        schoolName,
        logoUrl,
        ...foundDoc
      };

      setCurrentStudent(sessionData);
      localStorage.setItem('studentAuth', JSON.stringify(sessionData));

      return { success: true };
    } catch (error) {
      console.error("Student login error:", error);
      return { success: false, message: 'লগইন করার সময় ত্রুটি ঘটেছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।' };
    }
  };

  const logoutStudent = () => {
    resetActiveTenantDb();
    setCurrentStudent(null);
    localStorage.removeItem('studentAuth');
    window.location.href = '/portalerp?tab=student';
  };

  const changePassword = async (newPassword) => {
    if (!currentStudent || !currentStudent.id || !currentStudent.schoolId) {
      return { success: false, message: 'সেশন পাওয়া যায়নি। পুনরায় লগইন করুন।' };
    }

    try {
      const studentDocRef = doc(db, 'schools', currentStudent.schoolId, 'students', currentStudent.id);
      const hashed = await hashPassword(newPassword);
      await updateDoc(studentDocRef, {
        aPassword: hashed
      });

      const updated = { ...currentStudent, aPassword: hashed };
      setCurrentStudent(updated);
      localStorage.setItem('studentAuth', JSON.stringify(updated));

      return { success: true, message: 'পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে।' };
    } catch (error) {
      console.error("Change password error:", error);
      return { success: false, message: 'পাসওয়ার্ড আপডেট করতে সমস্যা হয়েছে।' };
    }
  };

  const refreshStudentData = async () => {
    if (!currentStudent || !currentStudent.id || !currentStudent.schoolId) return;
    try {
      const snap = await getDoc(doc(db, 'schools', currentStudent.schoolId, 'students', currentStudent.id));
      if (snap.exists()) {
        const updated = { ...currentStudent, ...snap.data() };
        setCurrentStudent(updated);
        localStorage.setItem('studentAuth', JSON.stringify(updated));
      }
    } catch (e) {
      console.error("Error refreshing student data:", e);
    }
  };

  const value = {
    currentStudent,
    schoolInfo,
    studentLoading,
    loginStudent,
    logoutStudent,
    changePassword,
    refreshStudentData
  };

  return (
    <StudentAuthContext.Provider value={value}>
      {!studentLoading && children}
    </StudentAuthContext.Provider>
  );
};
