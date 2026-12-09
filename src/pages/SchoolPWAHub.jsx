import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, limit, getDocs } from 'firebase/firestore';
import { db, defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb } from '../firebase/config';
import { updateSchoolBranding } from '../utils/domainResolver';
import { useStudentAuth } from '../context/StudentAuthContext';
import { useTeacherAuth } from '../context/TeacherAuthContext';
import styles from './SchoolPWAHub.module.css';
import { 
  MdSchool, 
  MdPhoneIphone, 
  MdLockOutline, 
  MdPerson, 
  MdLocationOn, 
  MdCall, 
  MdEmail, 
  MdGetApp, 
  MdCheckCircle, 
  MdCampaign,
  MdArrowForward,
  MdLogout
} from 'react-icons/md';

const SchoolPWAHub = ({ initialSchoolId }) => {
  const { schoolId: routeSchoolId } = useParams();
  const navigate = useNavigate();

  const { currentStudent, loginStudent, logoutStudent } = useStudentAuth();
  const { currentTeacher, loginTeacher, logoutTeacher } = useTeacherAuth();

  const [loading, setLoading] = useState(true);
  const [schoolData, setSchoolData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [notices, setNotices] = useState([]);

  // Active Login Role: 'student' | 'teacher'
  const [role, setRole] = useState('student');

  // Login Form States (NO School Code input - automatically scoped!)
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // PWA Install State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [canInstall, setCanInstall] = useState(false);

  const cleanSchoolId = (routeSchoolId || initialSchoolId || '').trim();

  // Listen for PWA Install Prompt
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setCanInstall(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setCanInstall(false);
      setDeferredPrompt(null);
    }
  };

  // Fetch School Details & Notices
  useEffect(() => {
    const reservedRoutes = ['notices', 'attendance', 'invoices', 'accounts', 'inventory', 'hr', 'homework', 'academic', 'marks', 'result', 'students', 'hostel-fees', 'documents', 'settings', 'notifications', 'website'];
    if (reservedRoutes.includes(cleanSchoolId.toLowerCase())) {
      navigate(`/dashboard/${cleanSchoolId.toLowerCase()}`, { replace: true });
      return;
    }

    const fetchSchool = async () => {
      if (!cleanSchoolId) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      setLoading(true);
      setNotFound(false);

      try {
        // 1. Fetch Root School Doc from Primary Central Registry (defaultDb)
        const rootSnap = await getDoc(doc(defaultDb, 'schools', cleanSchoolId));
        if (!rootSnap.exists()) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const rootData = rootSnap.data();

        // 2. If this school uses a Dedicated Firebase Project, switch active DB
        if (rootData?.databaseType === 'Dedicated' && rootData?.dedicatedFirebaseConfig?.projectId) {
          try {
            const dedicated = getDedicatedTenantFirebase(rootData.dedicatedFirebaseConfig, cleanSchoolId);
            switchActiveTenantDb(dedicated.db, dedicated.auth, cleanSchoolId);
          } catch (connErr) {
            console.warn("Failed to connect to dedicated tenant project:", connErr);
          }
        }

        let merged = { id: rootSnap.id, ...rootData };

        // 3. Fetch Global Settings Doc
        try {
          const globalSnap = await getDoc(doc(defaultDb, 'schools', cleanSchoolId, 'settings', 'global'));
          if (globalSnap.exists()) {
            merged = { ...merged, ...globalSnap.data() };
          }
        } catch (err) {
          console.warn("Global settings not found or permission issue:", err);
        }

        setSchoolData(merged);
        localStorage.setItem('lastSchoolId', cleanSchoolId);

        // 3. Fetch latest 3 public notices
        try {
          const noticesRef = collection(db, 'schools', cleanSchoolId, 'notices');
          const q = query(noticesRef, limit(3));
          const noticesSnap = await getDocs(q);
          const list = [];
          noticesSnap.forEach(d => list.push({ id: d.id, ...d.data() }));
          list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          setNotices(list);
        } catch (e) {
          console.warn("Error fetching notices:", e);
        }

      } catch (error) {
        console.error("Error loading school profile:", error);
        setNotFound(true);
      }
      setLoading(false);
    };

    fetchSchool();
  }, [cleanSchoolId]);

  // Dynamic Browser Tab Title and Favicon
  useEffect(() => {
    if (!schoolData) return;
    const englishName = (schoolData.schoolNameEn || schoolData.schoolName || '').trim();
    const fallbackName = (schoolData.schoolNameBn || '').trim();
    const title = englishName || fallbackName || 'School Portal';
    document.title = title;

    const logo = schoolData.logoUrl || schoolData.logo;
    if (logo) {
      updateSchoolBranding({
        nameEn: englishName,
        nameBn: fallbackName,
        logoUrl: logo
      });
    }
  }, [schoolData]);

  // Handle Login Submit
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!mobile || !password) {
      setLoginError('মোবাইল নম্বর এবং পাসওয়ার্ড পূরণ করুন।');
      return;
    }

    setSubmitting(true);
    setLoginError('');

    try {
      if (role === 'student') {
        const res = await loginStudent(cleanSchoolId, mobile, password);
        if (res.success) {
          navigate('/students');
        } else {
          setLoginError(res.message || 'ভুল মোবাইল নম্বর বা পাসওয়ার্ড!');
        }
      } else {
        const res = await loginTeacher(cleanSchoolId, mobile, password);
        if (res.success) {
          if (res.role === 'Accountant' || res.role === 'Staff' || res.role === 'Admin') {
            navigate('/dashboard');
          } else {
            navigate('/teacher');
          }
        } else {
          setLoginError(res.message || 'ভুল ফোন নম্বর বা পাসওয়ার্ড!');
        }
      }
    } catch (err) {
      console.error("Login failed:", err);
      setLoginError('লগইন প্রক্রিয়ায় ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    }

    setSubmitting(false);
  };

  // State: Loading Screen
  if (loading) {
    return (
      <div className={styles.stateScreen}>
        <div className={styles.stateCard}>
          <div className={styles.stateIcon}>⏳</div>
          <h2 className={styles.stateTitle}>স্কুল লোড হচ্ছে...</h2>
          <p className={styles.stateText}>অনুগ্রহ করে অপেক্ষা করুন, স্কুলের তথ্য প্রস্তুত করা হচ্ছে।</p>
        </div>
      </div>
    );
  }

  // State: School Not Found Screen
  if (notFound || !schoolData) {
    return (
      <div className={styles.stateScreen}>
        <div className={styles.stateCard}>
          <div className={styles.stateIcon}>🏫❌</div>
          <h2 className={styles.stateTitle}>স্কুল পাওয়া যায়নি!</h2>
          <p className={styles.stateText}>
            আপনি যে স্কুল কোডটি (<code>{cleanSchoolId}</code>) প্রদান করেছেন তা আমাদের সিস্টেমে খুঁজে পাওয়া যায়নি।
          </p>
          <a href="/" className={styles.btnAction}>মূল হোমপেজে ফিরে যান</a>
        </div>
      </div>
    );
  }

  const schoolNameBn = schoolData.schoolNameBn || schoolData.schoolName || '';
  const schoolNameEn = schoolData.schoolNameEn || schoolData.schoolName || 'Smart School';
  const logoUrl = schoolData.logoUrl || schoolData.logo || '';
  const address = schoolData.addressBn || schoolData.addressEn || schoolData.address || '';
  const phone = schoolData.phone || schoolData.mobile || '';
  const email = schoolData.email || '';
  const slogan = schoolData.sloganBn || schoolData.sloganEn || '';

  // Check if current user is already logged into THIS school
  const isStudentLoggedIn = currentStudent && (currentStudent.schoolId === cleanSchoolId);
  const isTeacherLoggedIn = currentTeacher && (currentTeacher.schoolId === cleanSchoolId);

  return (
    <div className={styles.hubContainer}>
      <div className={styles.phoneWrapper}>

        {/* 1. School Header Banner */}
        <header className={styles.schoolHeader}>
          <div className={styles.logoWrapper}>
            {logoUrl ? (
              <img src={logoUrl} alt="Logo" className={styles.schoolLogo} />
            ) : (
              <div className={styles.schoolLogoPlaceholder}>🏫</div>
            )}
          </div>
          <h1 className={styles.schoolTitle}>
            {schoolNameBn || schoolNameEn}
          </h1>
          {schoolNameBn && schoolNameEn && (
            <div style={{ fontSize: '13px', opacity: 0.92, marginBottom: '6px', fontWeight: 600 }}>
              {schoolNameEn}
            </div>
          )}
          {slogan && <p className={styles.schoolSubtitle}>{slogan}</p>}
          <div className={styles.verifiedBadge}>
            <MdCheckCircle size={14} color="#86efac" /> ভেরিফাইড ইনস্টিটিউট (Verified)
          </div>
          <div style={{ marginTop: '12px' }}>
            <Link 
              to={`/${cleanSchoolId}/home`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(255, 255, 255, 0.16)',
                color: '#ffffff',
                padding: '6px 14px',
                borderRadius: '20px',
                fontSize: '12.5px',
                fontWeight: 600,
                textDecoration: 'none',
                backdropFilter: 'blur(4px)',
                border: '1px solid rgba(255, 255, 255, 0.25)'
              }}
            >
              🌐 মূল ওয়েবসাইট দেখুন (Visit Website)
            </Link>
          </div>
        </header>

        {/* 2. PWA Install Prompt Banner */}
        {canInstall && (
          <div className={styles.installBanner}>
            <div className={styles.installInfo}>
              <span className={styles.installIcon}>📲</span>
              <div className={styles.installText}>
                <strong>স্কুল অ্যাপ ফোনে ইনস্টল করুন</strong>
                <span>হোমস্ক্রিন থেকে এক ক্লিকে খুলুন</span>
              </div>
            </div>
            <button className={styles.btnInstallApp} onClick={handleInstallApp}>
              <MdGetApp size={16} /> Install
            </button>
          </div>
        )}

        {/* 3. Main Action & Login Area */}
        <div className={styles.contentArea}>

          {/* If already logged in, show direct dashboard access */}
          {isStudentLoggedIn && (
            <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '16px', padding: '20px', marginBottom: '20px', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#15803d', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                🎓 সেশন সক্রিয় রয়েছে
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '18px', color: '#0f172a' }}>
                স্বাগতম, {currentStudent.aNameBn || currentStudent.aNameEn}!
              </h3>
              <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b' }}>
                শ্রেণি: {currentStudent.aClass} | রোল: {currentStudent.aRoll}
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button 
                  onClick={() => navigate('/students')}
                  style={{
                    background: '#15803d',
                    color: 'white',
                    border: 'none',
                    padding: '11px 20px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  স্টুডেন্ট পোর্টালে যান <MdArrowForward />
                </button>
                <button 
                  onClick={logoutStudent}
                  style={{
                    background: '#ffffff',
                    color: '#dc2626',
                    border: '1px solid #fca5a5',
                    padding: '11px 16px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <MdLogout /> লগআউট
                </button>
              </div>
            </div>
          )}

          {isTeacherLoggedIn && !isStudentLoggedIn && (
            <div style={{ background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '16px', padding: '20px', marginBottom: '20px', textAlign: 'center' }}>
              <div style={{ fontSize: '12px', color: '#1e40af', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                {(currentTeacher.role === 'Accountant' || currentTeacher.role === 'Staff') ? '💼 স্টাফ সেশন সক্রিয় রয়েছে' : '👨‍🏫 শিক্ষক সেশন সক্রিয় রয়েছে'}
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '18px', color: '#0f172a' }}>
                স্বাগতম, {currentTeacher.name || currentTeacher.nameBn || 'শিক্ষক'}!
              </h3>
              <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b' }}>
                পদবি: {currentTeacher.designation || currentTeacher.role || 'শিক্ষক'}
              </p>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button 
                  onClick={() => navigate((currentTeacher.role === 'Accountant' || currentTeacher.role === 'Staff' || currentTeacher.role === 'Admin') ? '/dashboard' : '/teacher')}
                  style={{
                    background: '#2563eb',
                    color: 'white',
                    border: 'none',
                    padding: '11px 20px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  {(currentTeacher.role === 'Accountant' || currentTeacher.role === 'Staff' || currentTeacher.role === 'Admin') ? 'ড্যাশবোর্ডে প্রবেশ করুন' : 'টিচার পোর্টালে যান'} <MdArrowForward />
                </button>
                <button 
                  onClick={logoutTeacher}
                  style={{
                    background: '#ffffff',
                    color: '#dc2626',
                    border: '1px solid #fca5a5',
                    padding: '11px 16px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '14px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <MdLogout /> লগআউট
                </button>
              </div>
            </div>
          )}

          {/* Role Switcher Tabs */}
          {!isStudentLoggedIn && !isTeacherLoggedIn && (
            <>
              <div className={styles.roleTabs}>
                <button 
                  className={`${styles.tabBtn} ${role === 'student' ? styles.activeTab : ''}`}
                  onClick={() => { setRole('student'); setLoginError(''); }}
                >
                  <MdPerson size={18} /> শিক্ষার্থী কর্নার
                </button>
                <button 
                  className={`${styles.tabBtn} ${role === 'teacher' ? styles.activeTab : ''}`}
                  onClick={() => { setRole('teacher'); setLoginError(''); }}
                >
                  <MdSchool size={18} /> শিক্ষক ও স্টাফ কর্নার
                </button>
              </div>

              {/* Scoped Login Form - NO School ID needed! */}
              <form onSubmit={handleLoginSubmit} className={styles.loginForm}>
                <div className={styles.formHeader}>
                  <h3>
                    {role === 'student' ? '🎓 শিক্ষার্থী ও অভিভাবক লগইন' : '👨‍🏫 শিক্ষক ও স্টাফ লগইন'}
                  </h3>
                  <p>
                    {role === 'student' 
                      ? 'মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে পোর্টালে প্রবেশ করুন' 
                      : 'শিক্ষক হিসেবে ক্লাসের তথ্য ও মার্ক্স এন্ট্রি করুন'}
                  </p>
                </div>

                {/* Locked School Indicator */}
                <div className={styles.lockedSchoolBadge}>
                  <MdCheckCircle size={16} /> প্রতিষ্ঠান: <strong>{schoolNameBn || schoolNameEn}</strong>
                </div>

                {loginError && (
                  <div className={styles.errorAlert}>
                    <span>⚠️</span> {loginError}
                  </div>
                )}

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>
                    {role === 'student' ? 'রেজিস্টার্ড মোবাইল নম্বর' : 'শিক্ষকের মোবাইল নম্বর'}
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdPhoneIphone className={styles.inputIcon} />
                    <input 
                      type="text" 
                      className={styles.formInput}
                      placeholder="e.g. 01712345678"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className={styles.inputGroup}>
                  <label className={styles.inputLabel}>
                    লগইন পাসওয়ার্ড
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdLockOutline className={styles.inputIcon} />
                    <input 
                      type="password" 
                      className={styles.formInput}
                      placeholder="পাসওয়ার্ড দিন"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className={styles.submitBtn} disabled={submitting}>
                  {submitting ? 'যাচাই করা হচ্ছে...' : '🔐 লগইন করুন'}
                </button>

                <div className={styles.loginHint}>
                  {role === 'student' ? (
                    <>ডিফল্ট পাসওয়ার্ড <code>123456</code> অথবা স্কুল অফিস কর্তৃক প্রদত্ত পাসওয়ার্ড ব্যবহার করুন।</>
                  ) : (
                    <>পাসওয়ার্ড ভুলে গেলে প্রধান শিক্ষক বা অ্যাডমিনের সাথে যোগাযোগ করুন।</>
                  )}
                </div>
              </form>
            </>
          )}

          <div className={styles.sectionDivider} />

          {/* 4. Quick Info & Contact Cards */}
          <div className={styles.quickInfoTitle}>
            <span>📞</span> সরাসরি যোগাযোগ ও অবস্থান
          </div>
          <div className={styles.infoCardsGrid}>
            {phone && (
              <a href={`tel:${phone}`} className={styles.infoCard}>
                <span className={styles.infoCardIcon}>📞</span>
                <span className={styles.infoCardLabel}>হেল্পলাইন</span>
                <span className={styles.infoCardValue}>{phone}</span>
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className={styles.infoCard}>
                <span className={styles.infoCardIcon}>✉️</span>
                <span className={styles.infoCardLabel}>ইমেইল</span>
                <span className={styles.infoCardValue}>{email}</span>
              </a>
            )}
            {address && (
              <div className={styles.infoCard} style={{ gridColumn: phone && email ? 'span 2' : 'span 1' }}>
                <span className={styles.infoCardIcon}>📍</span>
                <span className={styles.infoCardLabel}>ঠিকানা</span>
                <span className={styles.infoCardValue}>{address}</span>
              </div>
            )}
          </div>

          {/* 5. Public Notices Preview */}
          {notices.length > 0 && (
            <div className={styles.noticesSection}>
              <div className={styles.noticesHeader}>
                <h4><MdCampaign size={20} color="#2563eb" /> সাম্প্রতিক নোটিশসমূহ</h4>
              </div>
              {notices.map((n) => (
                <div key={n.id} className={styles.noticeItem}>
                  <div className={styles.noticeTitle}>{n.title}</div>
                  <div className={styles.noticeMeta}>
                    📅 {n.date || (n.createdAt ? new Date(n.createdAt).toLocaleDateString('bn-BD') : '')} {n.category ? `• ${n.category}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}

        </div>

        {/* 6. Mobile App Footer */}
        <footer className={styles.appFooter}>
          <div style={{ marginBottom: '4px' }}>
            {schoolNameBn || schoolNameEn} • All Rights Reserved
          </div>
          <div>
            Powered by <span className={styles.footerBrand}>Mahin ERP Smart App</span>
          </div>
        </footer>

      </div>
    </div>
  );
};

export default SchoolPWAHub;
