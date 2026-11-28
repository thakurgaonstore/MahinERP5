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

const TeacherAuthContext = createContext();

export function useTeacherAuth() {
  return useContext(TeacherAuthContext);
}

export const TeacherAuthProvider = ({ children }) => {
  const [currentTeacher, setCurrentTeacher] = useState(null);
  const [teacherLoading, setTeacherLoading] = useState(true);

  useEffect(() => {
    // Check localStorage on mount
    const storedAuth = localStorage.getItem('teacherAuth');
    if (storedAuth) {
      try {
        const parsedAuth = JSON.parse(storedAuth);
        if (parsedAuth && parsedAuth.id) {
          setCurrentTeacher(parsedAuth);

          // If school has dedicated DB, switch active DB
          if (parsedAuth.schoolId) {
            (async () => {
              try {
                const schoolSnap = await getDoc(doc(defaultDb, 'schools', parsedAuth.schoolId));
                if (schoolSnap.exists()) {
                  const sData = schoolSnap.data();
                  if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
                    const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, parsedAuth.schoolId);
                    switchActiveTenantDb(dedicated.db, dedicated.auth, parsedAuth.schoolId);
                  }
                }
              } catch (e) {
                console.error("Error setting teacher dedicated DB:", e);
              }
            })();
          }
        }
      } catch(e) {
        console.error("Error parsing teacher auth", e);
      }
    }
    setTeacherLoading(false);
  }, []);

  const loginTeacher = async (schoolCode, phone, password) => {
    try {
      const cleanSchoolCode = (schoolCode || '').trim();
      const cleanPhone = (phone || '').trim();
      const cleanPassword = (password || '').trim();

      if (!cleanSchoolCode || !cleanPhone || !cleanPassword) {
        return { success: false, message: 'স্কুল আইডি, ফোন নম্বর ও পাসওয়ার্ড অবশ্যই পূরণ করুন।' };
      }

      // Brute-force protection: Check if user session is currently locked
      const lockoutKey = `tch_${cleanSchoolCode}_${cleanPhone}`;
      const lockoutStatus = checkLoginLockout(lockoutKey);
      if (lockoutStatus.isLocked) {
        return { 
          success: false, 
          message: `⚠️ অতিরিক্ত ভুল প্রচেষ্টার কারণে লগইন সাময়িক লক করা হয়েছে। দয়া করে ${lockoutStatus.remainingSeconds} সেকেন্ড পর আবার চেষ্টা করুন।` 
        };
      }

      // 1. Validate School Code from central registry (defaultDb)
      const schoolRef = doc(defaultDb, 'schools', cleanSchoolCode);
      const schoolSnap = await getDoc(schoolRef);
      if (!schoolSnap.exists()) {
        return { success: false, message: 'ভুল স্কুল কোড! এই কোডের কোনো স্কুল পাওয়া যায়নি।' };
      }
      
      const sData = schoolSnap.data() || {};
      const schoolName = sData.schoolName || sData.schoolNameEn || sData.schoolNameBn || 'School';
      const logoUrl = sData.logoUrl || '';

      // If dedicated, switch active DB
      if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
        try {
          const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, cleanSchoolCode);
          switchActiveTenantDb(dedicated.db, dedicated.auth, cleanSchoolCode);
        } catch (e) {
          console.error("Dedicated DB switch error:", e);
        }
      }

      // 2. Query Staff in that school (Targeted query with limit 1)
      const digits = cleanPhone.replace(/[^0-9]/g, '');
      const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
      const phoneCandidates = [
        cleanPhone,
        digits,
        last10 ? '0' + last10 : null,
        last10 ? '880' + last10 : null,
        last10 ? '+880' + last10 : null,
        last10
      ].filter(Boolean);
      const uniqueCandidates = [...new Set(phoneCandidates)];

      const staffRef = collection(db, 'schools', cleanSchoolCode, 'staff');
      const q = query(staffRef, where('phone', 'in', uniqueCandidates.slice(0, 10)), limit(1));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        recordFailedLogin(lockoutKey);
        return { success: false, message: 'ভুল ফোন নম্বর! কোনো শিক্ষকের তথ্য পাওয়া যায়নি।' };
      }

      // 3. User found
      const teacherDoc = querySnapshot.docs[0];
      const data = teacherDoc.data();
      const teacherData = { id: teacherDoc.id, schoolId: cleanSchoolCode, schoolName, logoUrl, ...data };
      
      if (teacherData.status === 'Inactive') {
        return { success: false, message: 'আপনার একাউন্টটি নিষ্ক্রিয় রয়েছে। অনুগ্রহ করে প্রধান শিক্ষকের সাথে যোগাযোগ করুন।' };
      }

      // 4. Verify password with Cryptographic Hashing + Auto-Migration
      const storedPass = (teacherData.password || '').trim();
      const verification = await verifyPassword(cleanPassword, storedPass);

      if (!verification.matches) {
        const failedResult = recordFailedLogin(lockoutKey);
        if (failedResult.isLocked) {
          return { 
            success: false, 
            message: `⚠️ পরপর ৫ বার ভুল পাসওয়ার্ড দেয়া হয়েছে! নিরাপত্তার স্বার্থে একাউন্ট ৩ মিনিটের জন্য সাময়িক লক করা হয়েছে।` 
          };
        }
        return { success: false, message: 'ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।' };
      }

      // Clear lockout on successful login
      clearLoginLockout(lockoutKey);

      // Auto-migrate legacy plain text password to SHA-256 hash in Firestore
      if (verification.isLegacyPlain) {
        hashPassword(cleanPassword).then(hashed => {
          updateDoc(doc(db, 'schools', cleanSchoolCode, 'staff', teacherDoc.id), {
            password: hashed
          }).catch(err => console.error("Teacher password auto-migration error:", err));
        });
      }

      setCurrentTeacher(teacherData);
      localStorage.setItem('teacherAuth', JSON.stringify(teacherData));
      
      // If this staff member is an Accountant, Staff, or Admin, also sync into staffAuth so Dashboard access works
      if (teacherData.role === 'Accountant' || teacherData.role === 'Staff' || teacherData.role === 'Admin') {
        const staffUser = {
          uid: teacherDoc.id,
          email: data.email || `${data.staffId || teacherDoc.id}@school.local`,
          displayName: data.nameEn || data.name || 'Staff Member',
          phone: data.phone,
          isStaff: true
        };
        const staffProfile = {
          uid: teacherDoc.id,
          schoolId: cleanSchoolCode,
          role: data.role,
          staffId: data.staffId || teacherDoc.id,
          name: data.nameEn || data.name || 'Staff Member',
          nameBn: data.nameBn || '',
          designation: data.designation || data.role,
          phone: data.phone,
          isStaff: true
        };
        localStorage.setItem('staffAuth', JSON.stringify({ staffUser, staffProfile }));
      }
      
      return { success: true, role: teacherData.role };
    } catch (error) {
      console.error("Login error:", error);
      return { success: false, message: 'লগইন করার সময় সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।' };
    }
  };

  const logoutTeacher = () => {
    resetActiveTenantDb();
    setCurrentTeacher(null);
    localStorage.removeItem('teacherAuth');
    window.location.href = '/portalerp?tab=teacher';
  };

  const updateTeacherData = (newData) => {
    const updated = { ...currentTeacher, ...newData };
    setCurrentTeacher(updated);
    localStorage.setItem('teacherAuth', JSON.stringify(updated));
  };

  const value = {
    currentTeacher,
    loginTeacher,
    logoutTeacher,
    updateTeacherData
  };

  return (
    <TeacherAuthContext.Provider value={value}>
      {!teacherLoading && children}
    </TeacherAuthContext.Provider>
  );
};
