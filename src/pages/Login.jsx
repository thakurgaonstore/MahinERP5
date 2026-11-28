import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { db, defaultDb } from '../firebase/config';
import { collection, query, where, getDocs, doc, getDoc, setDoc, limit } from 'firebase/firestore';
import { isCustomDomain, resolveCustomDomain } from '../utils/domainResolver';
import AccessDenied from './AccessDenied';
import styles from './Login.module.css';

// Modern React Icons
import { 
  MdSchool, 
  MdAdminPanelSettings, 
  MdLockOutline, 
  MdEmail, 
  MdPhoneIphone, 
  MdVisibility, 
  MdVisibilityOff, 
  MdCheckCircle, 
  MdArrowForward, 
  MdSecurity, 
  MdSpeed, 
  MdHeadsetMic, 
  MdBadge, 
  MdLocationOn, 
  MdHelpOutline,
  MdReceiptLong,
  MdQrCodeScanner,
  MdAssessment,
  MdDevices
} from 'react-icons/md';

import { 
  FaGraduationCap, 
  FaUserTie, 
  FaShieldHalved, 
  FaPhoneVolume, 
  FaEnvelope, 
  FaBoltLightning 
} from 'react-icons/fa6';

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, signup, loginStaff } = useAuth();

  const isSuperAdminPath = location.pathname === '/mahinerp';
  const isSchoolAdminPath = location.pathname === '/schoolerp';

  const [loginMode, setLoginMode] = useState('admin'); // 'admin' | 'staff'
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [schoolCode, setSchoolCode] = useState(() => localStorage.getItem('lastSchoolId') || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignup, setIsSignup] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const [branding, setBranding] = useState({
    name: 'Mahin ERP Dashboard',
    nameBn: '',
    nameEn: '',
    logo: '',
    address: '',
    eiin: '',
    schoolId: '',
    isCustom: false
  });

  useEffect(() => {
    const fetchBranding = async () => {
      const domain = isCustomDomain();
      if (!domain) {
        const stored = localStorage.getItem('lastSchoolId');
        if (stored) setSchoolCode(stored);
        return;
      }
      
      try {
        let schoolId = '';
        let schoolData = {};

        // 1. Try resolveCustomDomain first
        const tenant = await resolveCustomDomain();
        if (tenant?.schoolId) {
          schoolId = tenant.schoolId;
          schoolData = tenant;
        } else {
          const q = query(collection(defaultDb, 'schools'), where('customDomain', '==', domain), limit(1));
          const snap = await getDocs(q);
          if (!snap.empty) {
            schoolId = snap.docs[0].id;
            schoolData = snap.docs[0].data() || {};
          }
        }

        if (schoolId) {
          // Fetch settings/global & settings/website for complete official branding
          let globalData = {};
          try {
            const gSnap = await getDoc(doc(defaultDb, 'schools', schoolId, 'settings', 'global'));
            if (gSnap.exists()) globalData = gSnap.data();
          } catch(e) {}

          let webData = {};
          try {
            const wSnap = await getDoc(doc(defaultDb, 'schools', schoolId, 'settings', 'website'));
            if (wSnap.exists()) webData = wSnap.data();
          } catch(e) {}

          const nameBn = webData?.header?.schoolNameBn || globalData?.schoolNameBn || schoolData?.schoolNameBn || '';
          const nameEn = webData?.header?.schoolNameEn || globalData?.schoolNameEn || schoolData?.schoolNameEn || '';
          const logo = webData?.logoUrl || webData?.header?.logoUrl || globalData?.logoUrl || globalData?.logo || schoolData?.logoUrl || schoolData?.logo || '';
          const address = globalData?.addressBn || globalData?.addressEn || webData?.footer?.address || schoolData?.address || '';
          const eiin = globalData?.eiin || webData?.eiin || schoolData?.eiin || '';
          const title = nameEn || nameBn || 'স্কুল ড্যাশবোর্ড';

          setBranding({ 
            name: title, 
            nameBn,
            nameEn,
            logo,
            address,
            eiin,
            schoolId,
            isCustom: true 
          });
          setSchoolCode(schoolId);
          localStorage.setItem('lastSchoolId', schoolId);
          document.title = nameEn || `${title} | লগইন`;
          if (logo) {
            const iconSelectors = ["link[rel='icon']", "link[rel='shortcut icon']", "link[rel='apple-touch-icon']", "link[rel*='icon']"];
            iconSelectors.forEach(sel => {
              document.querySelectorAll(sel).forEach(el => { el.href = logo; });
            });
          }
        }
      } catch(e) {
        console.error("Error fetching custom branding in Login:", e);
      }
    };
    fetchBranding();
  }, []);

  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const effectiveCode = (branding.isCustom && branding.schoolId) ? branding.schoolId : schoolCode.trim();
    const effectivePhone = phone.trim();
    const effectivePass = password.trim();

    if (!effectiveCode || !effectivePhone || !effectivePass) {
      setError('স্কুল কোড, মোবাইল নম্বর ও পাসওয়ার্ড পূরণ করুন।');
      return;
    }

    setLoading(true);
    try {
      const res = await loginStaff(effectiveCode, effectivePhone, effectivePass);
      if (res.success) {
        localStorage.setItem('lastSchoolId', effectiveCode);
        navigate('/dashboard');
      } else {
        setError(res.message || 'ভুল মোবাইল নম্বর বা পাসওয়ার্ড!');
      }
    } catch (err) {
      setError('লগইন প্রক্রিয়ায় ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const domEmail = document.querySelector('input[type="email"]')?.value;
    const cleanEmail = (domEmail || email).trim().toLowerCase();
    if (!cleanEmail) {
      setError('পাসওয়ার্ড রিসেট লিংক পেতে প্রথমে আপনার ইমেইল অ্যাড্রেস লিখুন।');
      return;
    }
    setError('');
    setResetMessage('');
    try {
      setResetLoading(true);
      const { sendPasswordResetEmail } = await import('firebase/auth');
      const { auth } = await import('../firebase/config');
      await sendPasswordResetEmail(auth, cleanEmail);
      setResetMessage(`আপনার ইমেইলে (${cleanEmail}) পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে! ইনবক্স অথবা স্প্যাম (Spam) ফোল্ডার চেক করে নতুন পাসওয়ার্ড সেট করুন।`);
    } catch (err) {
      console.error("Password reset error:", err);
      let msg = 'রিসেট লিংক পাঠানো ব্যর্থ হয়েছে।';
      if (err.code === 'auth/user-not-found') {
        msg = 'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি। অনুগ্রহ করে প্রথমে অ্যাকাউন্ট তৈরি (Register) করুন।';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'সঠিক ইমেইল অ্যাড্রেস প্রদান করুন।';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loginMode === 'staff') {
      return handleStaffSubmit(e);
    }
    setError('');
    setResetMessage('');
    
    const domEmail = document.querySelector('input[type="email"]')?.value;
    const cleanEmail = (domEmail || email).trim().toLowerCase();
    const domPassword = document.querySelector('input[name="password"]')?.value || password;
    const effectivePassword = domPassword;
    
    const isSuperAdminEmail = cleanEmail === 'mahin.webservice@gmail.com' || cleanEmail === (import.meta.env.VITE_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();

    try {
      setLoading(true);
      
      // Enforce Super Admin URL restriction
      if (isSuperAdminPath && !isSuperAdminEmail) {
        setError('শুধুমাত্র অনুমোদিত সুপার এডমিন ক্রেডেনশিয়াল দিয়ে এই লিঙ্ক থেকে লগইন করা যাবে।');
        setLoading(false);
        return;
      }

      // Verification before Auth if not Super Admin
      if (!isSuperAdminEmail && !isSuperAdminPath && !isSignup) {
        if (!branding.isCustom && !schoolCode) {
          setError('School Code is required.');
          setLoading(false);
          return;
        }
      }

      if (isSignup) {
        await signup(cleanEmail, effectivePassword);
      } else {
        const userCredential = await login(cleanEmail, effectivePassword);
        
        // Post-login Verification
        if (!isSuperAdminEmail) {
          const user = userCredential.user;
          const domain = isCustomDomain();
          let targetSchoolId = (branding.isCustom && branding.schoolId) ? branding.schoolId : schoolCode.trim();
          
          if (branding.isCustom && domain && !targetSchoolId) {
             const q = query(collection(defaultDb, 'schools'), where('customDomain', '==', domain), limit(1));
             const snap = await getDocs(q);
             if (!snap.empty) {
                targetSchoolId = snap.docs[0].id;
             }
          }
          
          if (targetSchoolId) {
             const schoolRef = doc(defaultDb, 'schools', targetSchoolId);
             const schoolSnap = await getDoc(schoolRef);
             
             const schoolAdminEmail = (schoolSnap.data()?.adminEmail || '').trim().toLowerCase();
             if (!schoolSnap.exists() || schoolAdminEmail !== cleanEmail) {
                const { signOut } = await import('firebase/auth');
                const { auth } = await import('../firebase/config');
                await signOut(auth);
                setError('You are not authorized for this School Code.');
                setLoading(false);
                return;
             }
             
             // Ensure user profile reflects the selected school
             const userRef = doc(db, 'users', user.uid);
             await setDoc(userRef, { schoolId: targetSchoolId }, { merge: true });
             localStorage.setItem('lastSchoolId', targetSchoolId);
          }
        }
      }

      if (isSuperAdminEmail) {
        navigate('/super-admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error("Login attempt error:", err);
      let msg = isSignup ? 'অ্যাকাউন্ট তৈরি করা যায়নি।' : 'লগইন ব্যর্থ হয়েছে। তথ্য যাচাই করুন।';
      if (err.code === 'auth/user-not-found') {
        msg = 'এই ইমেইল দিয়ে কোনো অ্যাকাউন্ট তৈরি করা নেই! অনুগ্রহ করে নিচে "Register Here" এ ক্লিক করে অ্যাকাউন্ট তৈরি করুন।';
      } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন অথবা নিচে "পাসওয়ার্ড রিসেট লিংক পাঠান" এ ক্লিক করুন।';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'ইমেইল অ্যাড্রেসটি সঠিক নয়।';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'অতিরিক্ত ভুল চেষ্টার কারণে সাময়িকভাবে ব্লক করা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন অথবা পাসওয়ার্ড রিসেট করুন।';
      } else if (err.code === 'auth/email-already-in-use') {
        msg = 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট রয়েছে! অনুগ্রহ করে সরাসরি লগইন করুন।';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // If accessed from any unauthorized route, deny access immediately
  if (!isSuperAdminPath && !isSchoolAdminPath) {
    return <AccessDenied />;
  }

  return (
    <div className={styles.loginContainer}>
      <div className={styles.loginWrapper}>
        
        {/* =========================================================
            LEFT COLUMN: INFO & BRANDING & SYSTEM SHOWCASE
            ========================================================= */}
        <div className={styles.infoSide}>
          
          {/* Header Branding */}
          <div className={styles.infoBranding}>
            <div className={styles.infoLogoWrap}>
              {branding.isCustom && branding.logo ? (
                <img src={branding.logo} alt={branding.name} className={styles.infoLogoImg} />
              ) : (
                <span className={styles.infoLogoIcon}>
                  {branding.isCustom ? '🏫' : '🎓'}
                </span>
              )}
            </div>

            <div className={styles.infoTitleBox}>
              <h1>
                {branding.isCustom 
                  ? (branding.nameBn || branding.name) 
                  : (isSuperAdminPath ? 'Mahin ERP Central Core' : 'Mahin Smart School ERP')}
              </h1>
              
              <p className={styles.infoSubTitle}>
                {branding.isCustom 
                  ? (branding.nameEn || 'Smart School Management & Automation')
                  : 'আধুনিক ডিজিটাল শিক্ষাপ্রতিষ্ঠান ব্যবস্থাপনা প্ল্যাটফর্ম'}
              </p>

              {branding.isCustom && branding.address && (
                <div className={styles.infoAddress}>
                  <MdLocationOn /> {branding.address}
                </div>
              )}
            </div>
          </div>

          {/* Badges / Chips */}
          <div className={styles.infoBadgesRow}>
            {branding.isCustom ? (
              <>
                {branding.eiin && (
                  <span className={`${styles.infoChip} ${styles.infoChipHighlight}`}>
                    EIIN: {branding.eiin}
                  </span>
                )}
                <span className={styles.infoChip}>স্কুল কোড: {branding.schoolId}</span>
                <span className={styles.infoChip}>✅ ভেরিফাইড প্রতিষ্ঠান</span>
                <span className={styles.infoChip}>🌐 ক্লাউড কানেক্টেড</span>
              </>
            ) : (
              <>
                <span className={`${styles.infoChip} ${styles.infoChipHighlight}`}>
                  ⚡ v2.5 Enterprise
                </span>
                <span className={styles.infoChip}>🛡️ ২৫৬-বিট এনক্রিপশন</span>
                <span className={styles.infoChip}>☁️ রিয়েল-টাইম ক্লাউড সিঙ্ক</span>
                <span className={styles.infoChip}>📱 PWA মোবাইল ফ্রেন্ডলি</span>
              </>
            )}
          </div>

          {/* Hero Motto */}
          <p className={styles.infoHeroText}>
            {branding.isCustom
              ? 'শিক্ষক, শিক্ষার্থী ও কর্মচারীদের যাবতীয় তথ্য, ডিজিটাল ফি আদায়, বায়োমেট্রিক উপস্থিতি এবং ফলাফল প্রস্তুতি এখন এক প্ল্যাটফর্মে।'
              : 'বিদ্যালয়ের যাবতীয় প্রশাসনিক কাজ, স্টাফ ও শিক্ষক হিসাবরক্ষণ, হাজিরা, অনলাইন এসএমএস ও অটোমেটেড রেজাল্ট — সবকিছু এখন এক ছাতার নিচে।'}
          </p>

          {/* 4 Feature Highlights Grid */}
          <div className={styles.featureGrid}>
            <div className={styles.featureCard}>
              <div className={`${styles.featureIconBox} ${styles.featureIconBlue}`}>
                <MdQrCodeScanner />
              </div>
              <div className={styles.featureContent}>
                <h4>স্মার্ট বায়োমেট্রিক ও SMS</h4>
                <p>হাজিরা দেওয়ার সাথে সাথেই অভিভাবকের ফোনে স্বয়ংক্রিয় এসএমএস পৌঁছে যায়।</p>
              </div>
            </div>

            <div className={styles.featureCard}>
              <div className={`${styles.featureIconBox} ${styles.featureIconEmerald}`}>
                <MdReceiptLong />
              </div>
              <div className={styles.featureContent}>
                <h4>ডিজিটাল ফি ও হিসাবরক্ষণ</h4>
                <p>বকেয়া ট্র্যাকিং, ইনভেন্টরি বাকি হিসাব ও এক ক্লিকে রঙিন মানি রসিদ প্রিন্ট।</p>
              </div>
            </div>

            <div className={styles.featureCard}>
              <div className={`${styles.featureIconBox} ${styles.featureIconPurple}`}>
                <MdAssessment />
              </div>
              <div className={styles.featureContent}>
                <h4>রেজাল্ট ও প্রগ্রেস কার্ড</h4>
                <p>শতভাগ নির্ভুল জিপিএ গ্রেডিং, টেবুলেশন শিট ও আকর্ষণীয় ডিজিটাল রিপোর্ট কার্ড।</p>
              </div>
            </div>

            <div className={styles.featureCard}>
              <div className={`${styles.featureIconBox} ${styles.featureIconAmber}`}>
                <MdDevices />
              </div>
              <div className={styles.featureContent}>
                <h4>মোবাইল ও পিসি ফ্রেন্ডলি</h4>
                <p>স্মার্টফোন, ট্যাবলেট কিংবা ল্যাপটপ — যেকোনো ডিভাইস থেকে স্বাচ্ছন্দ্যে ব্যবহারযোগ্য।</p>
              </div>
            </div>
          </div>

          {/* Trust Stats Bar */}
          <div className={styles.statsRow}>
            <div className={styles.statItem}>
              <div className={styles.statValue}>৫০+</div>
              <div className={styles.statLabel}>সক্রিয় শিক্ষাপ্রতিষ্ঠান</div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <div className={styles.statValue}>৯৯.৯%</div>
              <div className={styles.statLabel}>ক্লাউড আপটাইম</div>
            </div>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <div className={styles.statValue}>২৪/৭</div>
              <div className={styles.statLabel}>কারিগরি সেবা</div>
            </div>
          </div>

          {/* Support / Contact Card */}
          <div className={styles.supportCard}>
            <div className={styles.supportLeft}>
              <div className={styles.supportIcon}>
                <MdHeadsetMic />
              </div>
              <div>
                <div className={styles.supportTextTitle}>সহায়তা বা নতুন সংযোগের জন্য</div>
                <div className={styles.supportTextSub}>হটলাইন অথবা হোয়াটসঅ্যাপে যোগাযোগ করুন</div>
              </div>
            </div>
            <div className={styles.supportLinks}>
              <a href="tel:01811544992" className={styles.supportPhoneBtn}>
                <FaPhoneVolume /> 01811544992
              </a>
            </div>
          </div>

        </div>

        {/* =========================================================
            RIGHT COLUMN: INTERACTIVE LOGIN FORM CARD
            ========================================================= */}
        <div className={styles.formSide}>
          <div className={styles.loginCard}>
            
            {/* Top Bar (Website link or Badge) */}
            <div className={styles.cardTopNav}>
              {branding.isCustom ? (
                <Link to="/" className={styles.backHomeLink}>
                  ← মূল ওয়েবসাইট
                </Link>
              ) : (
                <span className={styles.gatewayBadge}>
                  {isSuperAdminPath ? '👑 সেন্ট্রাল গেটওয়ে' : '🏫 স্কুল ইআরপি সিস্টেম'}
                </span>
              )}

              <span className={styles.gatewayBadge}>
                {isSignup ? 'রেজিস্ট্রেশন' : (loginMode === 'staff' ? '💼 স্টাফ মোড' : '👑 এডমিন মোড')}
              </span>
            </div>

            {/* Header Titles */}
            <div className={styles.cardHeader}>
              <h2>
                {isSignup 
                  ? 'নতুন অ্যাকাউন্ট তৈরি করুন' 
                  : (isSuperAdminPath 
                    ? 'Super Admin Login' 
                    : (loginMode === 'staff' 
                      ? 'হিসাবরক্ষক ও স্টাফ লগইন' 
                      : (branding.isCustom ? `${branding.name} লগইন` : 'স্কুল এডমিন লগইন')))}
              </h2>
              <p>
                {isSignup 
                  ? 'বিদ্যালয়ের প্রধান এডমিন হিসেবে নিবন্ধন করুন' 
                  : isSuperAdminPath 
                    ? 'সেন্ট্রাল প্ল্যাটফর্ম কন্ট্রোল প্যানেলে প্রবেশ করুন' 
                    : loginMode === 'staff'
                      ? 'অফিস স্টাফ বা একাউন্ট্যান্ট হিসেবে ড্যাশবোর্ডে প্রবেশ করুন'
                      : (branding.isCustom ? 'আপনার অ্যাকাউন্টের তথ্য দিয়ে নিরাপদে লগইন করুন' : 'বিদ্যালয়ের এডমিন ড্যাশবোর্ডে প্রবেশ করুন')}
              </p>
            </div>

            {/* Role Switcher Tabs (Only on School ERP Path and not Signup) */}
            {isSchoolAdminPath && !isSignup && (
              <div className={styles.roleTabsContainer}>
                <button
                  type="button"
                  className={`${styles.roleTab} ${loginMode === 'admin' ? styles.roleTabActive : ''}`}
                  onClick={() => { setLoginMode('admin'); setError(''); setResetMessage(''); }}
                >
                  <MdAdminPanelSettings /> স্কুল এডমিন
                </button>
                <button
                  type="button"
                  className={`${styles.roleTab} ${loginMode === 'staff' ? styles.roleTabActive : ''}`}
                  onClick={() => { setLoginMode('staff'); setError(''); setResetMessage(''); }}
                >
                  <FaUserTie /> হিসাবরক্ষক ও স্টাফ
                </button>
              </div>
            )}

            {/* Error Message with Forgot Password Action */}
            {error && (
              <div className={styles.errorMsg}>
                <div className={styles.errorTitleRow}>
                  <span>⚠️</span>
                  <div>{error}</div>
                </div>
                {loginMode === 'admin' && (
                  <button
                    type="button"
                    className={styles.resetBtnInAlert}
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                  >
                    {resetLoading ? '⏳ লিংক পাঠানো হচ্ছে...' : '✉️ এই ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠান'}
                  </button>
                )}
              </div>
            )}

            {/* Success Message */}
            {resetMessage && (
              <div className={styles.successMsg}>
                <MdCheckCircle style={{ fontSize: '18px', flexShrink: 0 }} />
                <div>{resetMessage}</div>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit}>
              
              {/* School Code Input: Only if NOT on a custom domain and NOT super admin */}
              {!branding.isCustom && !isSuperAdminPath && email !== 'mahin.webservice@gmail.com' && (
                <div className={styles.formGroup}>
                  <div className={styles.formLabelRow}>
                    <label className={styles.formLabel}>
                      <MdSchool /> স্কুল কোড (School Code) *
                    </label>
                  </div>
                  <div className={styles.inputWrapper}>
                    <span className={styles.inputIcon}>
                      <MdSchool />
                    </span>
                    <input 
                      type="text" 
                      className={styles.formControl} 
                      placeholder="যেমন: s-001 বা demo"
                      value={schoolCode}
                      onChange={(e) => setSchoolCode(e.target.value)}
                      required
                    />
                  </div>
                  {schoolCode && (
                    <div className={styles.inputHelper}>
                      <span>📌 বর্তমান সক্রিয় কোড: <strong>{schoolCode}</strong></span>
                    </div>
                  )}
                </div>
              )}

              {/* Staff Login: Mobile Number */}
              {loginMode === 'staff' ? (
                <div className={styles.formGroup}>
                  <div className={styles.formLabelRow}>
                    <label className={styles.formLabel}>
                      <MdPhoneIphone /> স্টাফ মোবাইল নম্বর *
                    </label>
                  </div>
                  <div className={styles.inputWrapper}>
                    <span className={styles.inputIcon}>
                      <MdPhoneIphone />
                    </span>
                    <input 
                      type="tel" 
                      className={styles.formControl} 
                      placeholder="যেমন: 01712345678"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>
              ) : (
                /* Admin Login: Email */
                <div className={styles.formGroup}>
                  <div className={styles.formLabelRow}>
                    <label className={styles.formLabel}>
                      <MdEmail /> এডমিন ইমেইল (Email Address) *
                    </label>
                  </div>
                  <div className={styles.inputWrapper}>
                    <span className={styles.inputIcon}>
                      <MdEmail />
                    </span>
                    <input 
                      type="email" 
                      className={styles.formControl} 
                      placeholder="admin@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Password Field */}
              <div className={styles.formGroup}>
                <div className={styles.formLabelRow}>
                  <label className={styles.formLabel}>
                    <MdLockOutline /> {loginMode === 'staff' ? 'পোর্টাল পাসওয়ার্ড *' : 'পাসওয়ার্ড (Password) *'}
                  </label>
                  {loginMode === 'admin' && (
                    <button
                      type="button"
                      className={styles.forgotPassBtn}
                      onClick={handleForgotPassword}
                      disabled={resetLoading}
                    >
                      {resetLoading ? 'পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন?'}
                    </button>
                  )}
                </div>
                
                <div className={styles.inputWrapper}>
                  <span className={styles.inputIcon}>
                    <MdLockOutline />
                  </span>
                  <input 
                    type={showPassword ? "text" : "password"}
                    name="password"
                    className={styles.formControl} 
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className={styles.togglePassBtn}
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex="-1"
                    title={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
                  >
                    {showPassword ? <MdVisibilityOff /> : <MdVisibility />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button type="submit" className={styles.btnLogin} disabled={loading}>
                {loading ? (
                  <span>লগইন যাচাই হচ্ছে...</span>
                ) : (
                  <>
                    <span>
                      {isSignup 
                        ? 'অ্যাকাউন্ট তৈরি করুন' 
                        : (loginMode === 'staff' ? 'স্টাফ ড্যাশবোর্ডে প্রবেশ করুন' : 'নিরাপদে লগইন করুন')}
                    </span>
                    <MdArrowForward style={{ fontSize: '18px' }} />
                  </>
                )}
              </button>
            </form>

            {/* Register / Sign In Switcher */}
            <div className={styles.registerToggleRow}>
              {isSignup ? "ইতিমধ্যে অ্যাকাউন্ট আছে? " : "নতুন শিক্ষাপ্রতিষ্ঠান? "}
              <span 
                className={styles.registerLink}
                onClick={() => { setIsSignup(!isSignup); setError(''); setResetMessage(''); }}
              >
                {isSignup ? 'লগইন করুন' : 'এখানে নিবন্ধন করুন'}
              </span>
            </div>

            {/* Quick Link to Student & Teacher Unified Portal */}
            <div className={styles.portalLinkBox}>
              <div>শিক্ষার্থী অথবা শিক্ষক হিসেবে লগইন করতে চান?</div>
              <Link to="/portalerp" className={styles.portalLinkBtn}>
                👨‍🎓 পোর্টাল লগইনে যান
              </Link>
            </div>

            {/* Bottom Mini Contact */}
            <div className={styles.cardFooterNote}>
              কারিগরি সহায়তায়: <a href="tel:01811544992">01811544992</a> | <a href="mailto:shopthakurgaon@gmail.com">shopthakurgaon@gmail.com</a>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};

export default Login;
