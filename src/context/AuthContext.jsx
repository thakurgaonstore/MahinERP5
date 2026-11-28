import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { auth, db, defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb, resetActiveTenantDb } from '../firebase/config';
import { verifyPassword } from '../utils/cryptoHelper';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  // Read initial staff session if stored
  const getInitialStaff = () => {
    try {
      const stored = localStorage.getItem('staffAuth');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  };

  // Read initial impersonation session if super admin was viewing a school
  const getInitialImpersonation = () => {
    try {
      const stored = sessionStorage.getItem('impersonationSession') || localStorage.getItem('impersonationSession');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  };

  const getInitialAdmin = () => {
    try {
      const stored = localStorage.getItem('adminProfile');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return null;
  };

  const getInitialAdminUser = () => {
    try {
      const stored = localStorage.getItem('adminUser');
      const last = parseInt(localStorage.getItem('mahin_last_activity') || '0', 10);
      if (stored && last && Date.now() - last < 60 * 60 * 1000) {
        return JSON.parse(stored);
      }
    } catch (e) {}
    return null;
  };

  const initialStaff = getInitialStaff();
  const initialImpersonation = getInitialImpersonation();
  const initialAdmin = getInitialAdmin();
  const initialAdminUser = getInitialAdminUser();
  const [currentUser, setCurrentUser] = useState(initialStaff?.staffUser || initialAdminUser || null);
  const [userProfile, setUserProfile] = useState(
    initialImpersonation?.isImpersonating
      ? {
          role: 'school_admin',
          schoolId: initialImpersonation.schoolId,
          schoolName: initialImpersonation.schoolNameEn,
          isImpersonating: true,
          originalRole: 'super_admin'
        }
      : (initialStaff?.staffProfile || initialAdmin || null)
  );
  const [loading, setLoading] = useState(true);

  // Login function
  const login = (email, password) => {
    sessionStorage.removeItem('impersonationSession');
    localStorage.removeItem('impersonationSession');
    localStorage.removeItem('staffAuth');
    localStorage.removeItem('adminProfile');
    localStorage.removeItem('adminUser');
    localStorage.setItem('mahin_last_activity', Date.now().toString());
    return signInWithEmailAndPassword(auth, email, password);
  };

  // Staff login function (for Accountant, Staff, etc. using School Code + Phone + Password)
  const loginStaff = async (schoolCode, phone, password) => {
    try {
      const cleanSchoolCode = (schoolCode || '').trim();
      const cleanPhone = (phone || '').trim();
      const cleanPassword = (password || '').trim();

      if (!cleanSchoolCode || !cleanPhone || !cleanPassword) {
        return { success: false, message: 'স্কুল আইডি, ফোন নম্বর ও পাসওয়ার্ড অবশ্যই পূরণ করুন।' };
      }

      // 1. Verify school exists in central registry
      const schoolRef = doc(defaultDb, 'schools', cleanSchoolCode);
      const schoolSnap = await getDoc(schoolRef);
      if (!schoolSnap.exists()) {
        return { success: false, message: 'ভুল স্কুল কোড! এই কোডের কোনো স্কুল পাওয়া যায়নি।' };
      }

      const sData = schoolSnap.data() || {};
      if (sData.status === 'Suspended') {
        return { success: false, message: 'এই স্কুলের সেবা সাময়িকভাবে স্থগিত রয়েছে।' };
      }

      // Check dedicated DB
      if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
        try {
          const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, cleanSchoolCode);
          switchActiveTenantDb(dedicated.db, dedicated.auth, cleanSchoolCode);
        } catch (e) {
          console.error("Dedicated DB switch error:", e);
        }
      }

      // 2. Query staff by phone in this school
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
        return { success: false, message: 'ভুল ফোন নম্বর! এই নম্বরে কোনো স্টাফের একাউন্ট পাওয়া যায়নি।' };
      }

      const staffDoc = querySnapshot.docs[0];
      const data = staffDoc.data() || {};

      if (data.status === 'Inactive') {
        return { success: false, message: 'আপনার একাউন্টটি বর্তমানে নিষ্ক্রিয় রয়েছে। প্রধান শিক্ষকের সাথে যোগাযোগ করুন।' };
      }

      // 3. Verify password
      const storedPass = (data.password || '').trim();
      const verification = await verifyPassword(cleanPassword, storedPass);

      if (!verification.matches) {
        return { success: false, message: 'ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।' };
      }

      const staffUser = {
        uid: staffDoc.id,
        email: data.email || `${data.staffId || staffDoc.id}@school.local`,
        displayName: data.nameEn || data.name || 'Staff Member',
        phone: data.phone,
        isStaff: true
      };

      const staffProfile = {
        uid: staffDoc.id,
        schoolId: cleanSchoolCode,
        role: data.role || 'Staff', // 'Accountant' | 'Staff' | 'Teacher' | 'Admin'
        staffId: data.staffId || staffDoc.id,
        name: data.nameEn || data.name || 'Staff Member',
        nameBn: data.nameBn || '',
        designation: data.designation || 'Staff',
        phone: data.phone,
        isStaff: true
      };

      setCurrentUser(staffUser);
      setUserProfile(staffProfile);
      setLoading(false);
      localStorage.removeItem('adminUser');
      localStorage.removeItem('adminProfile');
      localStorage.setItem('mahin_last_activity', Date.now().toString());
      localStorage.setItem('staffAuth', JSON.stringify({ staffUser, staffProfile }));
      localStorage.setItem('lastSchoolId', cleanSchoolCode);

      return { success: true, role: staffProfile.role };
    } catch (error) {
      console.error("Staff login error:", error);
      return { success: false, message: 'লগইন করার সময় নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট পরীক্ষা করুন।' };
    }
  };

  // Signup function
  const signup = (email, password) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  // Logout function
  const logout = async () => {
    resetActiveTenantDb();
    sessionStorage.removeItem('impersonationSession');
    localStorage.removeItem('impersonationSession');
    localStorage.removeItem('staffAuth');
    localStorage.removeItem('adminProfile');
    localStorage.removeItem('adminUser');
    localStorage.removeItem('mahin_last_activity');
    setCurrentUser(null);
    setUserProfile(null);
    try {
      await signOut(auth);
    } catch (e) {}
  };

  // Impersonate a school as Super Admin
  const impersonateSchool = async (schoolId, schoolData = {}) => {
    try {
      const schoolName = schoolData.schoolNameEn || schoolData.schoolNameBn || schoolId;
      const impSession = {
        isImpersonating: true,
        schoolId,
        schoolNameEn: schoolName,
        originalProfile: userProfile || { role: 'super_admin' },
        originalUser: currentUser
      };
      sessionStorage.setItem('impersonationSession', JSON.stringify(impSession));
      localStorage.setItem('impersonationSession', JSON.stringify(impSession));

      // Handle dedicated database switch if applicable
      if (schoolData.databaseType === 'Dedicated' && schoolData.dedicatedFirebaseConfig?.projectId) {
        try {
          const dedicated = getDedicatedTenantFirebase(schoolData.dedicatedFirebaseConfig, schoolId);
          switchActiveTenantDb(dedicated.db, dedicated.auth, schoolId);
        } catch (e) {
          console.error("Dedicated DB switch error during impersonation:", e);
        }
      } else {
        resetActiveTenantDb();
      }

      const newProfile = {
        ...(userProfile || {}),
        role: 'school_admin',
        schoolId: schoolId,
        schoolName: schoolName,
        isImpersonating: true,
        originalRole: 'super_admin'
      };

      setUserProfile(newProfile);
      localStorage.setItem('adminProfile', JSON.stringify(newProfile));
      localStorage.setItem('lastSchoolId', schoolId);
      return { success: true };
    } catch (err) {
      console.error("Failed to impersonate school:", err);
      return { success: false, error: err.message };
    }
  };

  // Exit impersonation and restore Super Admin role
  const stopImpersonation = () => {
    try {
      const stored = sessionStorage.getItem('impersonationSession') || localStorage.getItem('impersonationSession');
      const impData = stored ? JSON.parse(stored) : null;
      sessionStorage.removeItem('impersonationSession');
      localStorage.removeItem('impersonationSession');
      resetActiveTenantDb();

      const originalProfile = impData?.originalProfile || { role: 'super_admin', email: currentUser?.email };
      const restored = {
        ...originalProfile,
        role: 'super_admin',
        isImpersonating: false
      };
      delete restored.isImpersonating;

      setUserProfile(restored);
      localStorage.setItem('adminProfile', JSON.stringify(restored));
      return { success: true };
    } catch (err) {
      console.error("Error stopping impersonation:", err);
      resetActiveTenantDb();
      const fallback = { role: 'super_admin', email: currentUser?.email };
      setUserProfile(fallback);
      localStorage.setItem('adminProfile', JSON.stringify(fallback));
      return { success: false };
    }
  };

  // Listen to auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        localStorage.removeItem('staffAuth');
        localStorage.setItem('adminUser', JSON.stringify({ uid: user.uid, email: user.email, displayName: user.displayName }));
        localStorage.setItem('mahin_last_activity', Date.now().toString());
        setCurrentUser(user);

        // Check if impersonation session is active
        try {
          const impRaw = sessionStorage.getItem('impersonationSession') || localStorage.getItem('impersonationSession');
          if (impRaw) {
            const imp = JSON.parse(impRaw);
            if (imp.isImpersonating && imp.schoolId) {
              const impersonatedProfile = {
                role: 'school_admin',
                schoolId: imp.schoolId,
                schoolName: imp.schoolNameEn,
                isImpersonating: true,
                email: user.email,
                originalRole: 'super_admin'
              };
              setUserProfile(impersonatedProfile);
              localStorage.setItem('adminProfile', JSON.stringify(impersonatedProfile));
              localStorage.setItem('lastSchoolId', imp.schoolId);
              setLoading(false);
              return;
            }
          }
        } catch (e) {}

        // Fetch user profile for role and schoolId from central database
        try {
          const userDocRef = doc(defaultDb, 'users', user.uid);
          const userSnap = await getDoc(userDocRef);
          
          if (userSnap.exists()) {
            const profile = userSnap.data();
            
            // Check suspension & dedicated DB status if not super admin
            if (profile.role !== 'super_admin' && profile.schoolId) {
              try {
                const schoolSnap = await getDoc(doc(defaultDb, 'schools', profile.schoolId));
                if (schoolSnap.exists()) {
                  const sData = schoolSnap.data();
                  if (sData.status === 'Suspended') {
                    await signOut(auth);
                    alert("Your school account is currently SUSPENDED. Please clear dues or contact Super Admin.");
                    localStorage.removeItem('adminProfile');
                    setUserProfile(null);
                    setCurrentUser(null);
                    setLoading(false);
                    return;
                  }

                  // Auto-switch to dedicated Firebase if configured
                  if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
                    try {
                      const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, profile.schoolId);
                      switchActiveTenantDb(dedicated.db, dedicated.auth, profile.schoolId);
                    } catch(err) {
                      console.error("Failed to connect to dedicated tenant DB:", err);
                    }
                  } else {
                    resetActiveTenantDb();
                  }
                }
              } catch(e) {
                console.error("Error checking school config:", e);
              }
            } else {
              resetActiveTenantDb();
            }
            
            setUserProfile(profile);
            localStorage.setItem('adminProfile', JSON.stringify(profile));
            if (profile.schoolId) {
              localStorage.setItem('lastSchoolId', profile.schoolId);
            }
          } else {
            // Helper for Super Admin detection
            const isSuperAdminEmail = (em) => {
              if (!em) return false;
              const clean = em.trim().toLowerCase();
              const envAdmin = (import.meta.env.VITE_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
              return clean === 'mahin.webservice@gmail.com' || (envAdmin && clean === envAdmin);
            };

            // Fallback / First time setup
            let assignedSchoolId = localStorage.getItem('lastSchoolId') || null;
            let role = isSuperAdminEmail(user.email) ? 'super_admin' : 'school_admin';
            
            if (role !== 'super_admin') {
              // Try to find if this email was registered to a school by Super Admin
              try {
                const q = query(collection(defaultDb, 'schools'), where('adminEmail', '==', user.email));
                const querySnapshot = await getDocs(q);
                if (!querySnapshot.empty) {
                  assignedSchoolId = querySnapshot.docs[0].id;
                  
                  // Check if suspended
                  if (querySnapshot.docs[0].data().status === 'Suspended') {
                    await signOut(auth);
                    alert("Your school account is currently SUSPENDED. Please clear dues or contact Super Admin.");
                    localStorage.removeItem('adminProfile');
                    setUserProfile(null);
                    setCurrentUser(null);
                    setLoading(false);
                    return;
                  }
                }
              } catch(e) {
                console.error("Error finding school for user:", e);
              }
            }

            let defaultProfile = {
              email: user.email,
              role: role,
              schoolId: role === 'super_admin' ? null : assignedSchoolId
            };
            setUserProfile(defaultProfile);
            localStorage.setItem('adminProfile', JSON.stringify(defaultProfile));
            if (assignedSchoolId) {
              localStorage.setItem('lastSchoolId', assignedSchoolId);
            }
            try {
              await setDoc(userDocRef, defaultProfile);
            } catch(e) {
              console.warn("Could not save profile doc in users collection:", e);
            }
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
          let cached = null;
          try {
            cached = JSON.parse(localStorage.getItem('adminProfile'));
          } catch(e) {}
          
          if (cached) {
            setUserProfile(cached);
          } else {
            const isSuperAdminEmail = (em) => {
              if (!em) return false;
              const clean = em.trim().toLowerCase();
              const envAdmin = (import.meta.env.VITE_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
              return clean === 'mahin.webservice@gmail.com' || (envAdmin && clean === envAdmin);
            };
            const fallbackRole = isSuperAdminEmail(user.email) ? 'super_admin' : 'school_admin';
            const fallbackSchoolId = localStorage.getItem('lastSchoolId') || null;
            setUserProfile({
              email: user.email,
              role: fallbackRole,
              schoolId: fallbackRole === 'super_admin' ? null : fallbackSchoolId
            });
          }
        }
      } else {
        // Firebase Auth returned null (e.g. Staff / Accountant session)
        const storedStaff = localStorage.getItem('staffAuth');
        if (storedStaff) {
          try {
            const parsed = JSON.parse(storedStaff);
            if (parsed?.staffUser && parsed?.staffProfile) {
              setCurrentUser(parsed.staffUser);
              setUserProfile(parsed.staffProfile);

              // Auto-switch to dedicated Firebase if configured for staff's school
              if (parsed.staffProfile.schoolId) {
                try {
                  const schoolSnap = await getDoc(doc(defaultDb, 'schools', parsed.staffProfile.schoolId));
                  if (schoolSnap.exists()) {
                    const sData = schoolSnap.data() || {};
                    if (sData.status === 'Suspended') {
                      localStorage.removeItem('staffAuth');
                      setCurrentUser(null);
                      setUserProfile(null);
                      alert("Your school account is currently SUSPENDED. Please contact Super Admin.");
                      setLoading(false);
                      return;
                    }
                    if (sData.databaseType === 'Dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
                      const dedicated = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, parsed.staffProfile.schoolId);
                      switchActiveTenantDb(dedicated.db, dedicated.auth, parsed.staffProfile.schoolId);
                    }
                  }
                } catch(e) {
                  console.error("Staff school verification error:", e);
                }
              }

              setLoading(false);
              return;
            }
          } catch(e) {
            console.error("Error restoring staffAuth:", e);
          }
        }

        // Truly logged out or public route visit in another tab
        const isPublicPath = typeof window !== 'undefined' && (
          window.location.pathname === '/' ||
          window.location.pathname.startsWith('/s/') ||
          window.location.pathname.startsWith('/page/') ||
          window.location.pathname === '/home' ||
          window.location.pathname === '/results' ||
          window.location.pathname === '/downloads'
        );

        if (!isPublicPath) {
          setCurrentUser(null);
          setUserProfile(null);
          localStorage.removeItem('adminProfile');
          localStorage.removeItem('adminUser');
        } else {
          // If on a public route, do NOT clear admin credentials so dashboard tabs stay logged in!
          setCurrentUser(null);
          setUserProfile(null);
        }
      }
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return unsubscribe;
  }, []);

  // 60-Minute Session & Inactivity Tracker
  useEffect(() => {
    if (!currentUser) return;

    const SESSION_TIMEOUT_MS = 60 * 60 * 1000; // 60 minutes

    // Helper to stamp current activity
    const recordActivity = () => {
      localStorage.setItem('mahin_last_activity', Date.now().toString());
    };

    const last = parseInt(localStorage.getItem('mahin_last_activity') || '0', 10);
    if (!last || Date.now() - last > SESSION_TIMEOUT_MS) {
      recordActivity();
    }

    let lastRecorded = Date.now();
    const handleUserInteraction = () => {
      const now = Date.now();
      // Throttle writes to localStorage to once every 20 seconds
      if (now - lastRecorded > 20000) {
        lastRecorded = now;
        recordActivity();
      }
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(evt => window.addEventListener(evt, handleUserInteraction, { passive: true }));

    // Periodic check every 30 seconds
    const interval = setInterval(() => {
      const storedLast = parseInt(localStorage.getItem('mahin_last_activity') || '0', 10);
      if (!storedLast) {
        recordActivity();
      } else if (Date.now() - storedLast > SESSION_TIMEOUT_MS) {
        console.warn('[Session] 60-minute inactivity timeout reached. Logging out...');
        logout();
        alert('আপনার সেশনের ৬০ মিনিট নিষ্ক্রিয়তার মেয়াদ শেষ হয়েছে। নিরাপত্তার স্বার্থে পুনরায় লগইন করুন।');
      }
    }, 30000);

    return () => {
      events.forEach(evt => window.removeEventListener(evt, handleUserInteraction));
      clearInterval(interval);
    };
  }, [currentUser]);

  const value = {
    currentUser,
    userProfile,
    loading,
    login,
    loginStaff,
    signup,
    logout,
    impersonateSchool,
    stopImpersonation
  };

  return (
    <AuthContext.Provider value={value}>
      {loading ? (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          background: '#0f172a',
          color: '#94a3b8',
          fontFamily: "'Hind Siliguri', 'Segoe UI', Tahoma, sans-serif"
        }}>
          <div style={{
            width: 44,
            height: 44,
            border: '3.5px solid rgba(255, 255, 255, 0.1)',
            borderTopColor: '#38bdf8',
            borderRadius: '50%',
            animation: 'authSpin 0.8s linear infinite'
          }} />
          <p style={{ marginTop: '16px', color: '#94a3b8', fontSize: '14px', fontWeight: 500, letterSpacing: '0.3px' }}>
            নিরাপদ সংযোগ যাচাই করা হচ্ছে...
          </p>
          <style>{`@keyframes authSpin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
        </div>
      ) : children}
    </AuthContext.Provider>
  );
};
