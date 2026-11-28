import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { doc, getDoc, collection, query, where, limit, getDocs } from 'firebase/firestore';
import { defaultDb } from '../../firebase/config';
import { isCustomDomain, resolveCustomDomain } from '../../utils/domainResolver';
import { useStudentAuth } from '../../context/StudentAuthContext';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import styles from './PortalERP.module.css';
import { 
  MdSchool, 
  MdPhoneIphone, 
  MdLockOutline, 
  MdPerson, 
  MdArrowBack, 
  MdVisibility, 
  MdVisibilityOff, 
  MdCheckCircle,
  MdArrowForward,
  MdLogout,
  MdErrorOutline,
  MdAdminPanelSettings,
  MdLocationOn
} from 'react-icons/md';

const PortalERP = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { currentStudent, loginStudent, logoutStudent } = useStudentAuth();
  const { currentTeacher, loginTeacher, logoutTeacher } = useTeacherAuth();

  // Tab State: 'student' | 'teacher'
  const initialTab = searchParams.get('tab') === 'teacher' ? 'teacher' : 'student';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Sync tab with URL
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setError('');
  };

  // Domain & School Branding States
  const [isCustom, setIsCustom] = useState(false);
  const [schoolId, setSchoolId] = useState(() => localStorage.getItem('lastSchoolId') || '');
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [brandingLoading, setBrandingLoading] = useState(true);

  // Login Form States
  const [studentMobile, setStudentMobile] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPass, setShowStudentPass] = useState(false);

  const [teacherMobile, setTeacherMobile] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [showTeacherPass, setShowTeacherPass] = useState(false);

  const [schoolCodeInput, setSchoolCodeInput] = useState(() => localStorage.getItem('lastSchoolId') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 1. Resolve Custom Domain or Cached School
  useEffect(() => {
    let isMounted = true;

    const loadSchoolBranding = async () => {
      setBrandingLoading(true);
      const customDom = isCustomDomain();

      let targetId = '';
      if (customDom) {
        setIsCustom(true);
        try {
          const tenant = await resolveCustomDomain();
          if (tenant?.schoolId) {
            targetId = tenant.schoolId;
          } else {
            const q = query(collection(defaultDb, 'schools'), where('customDomain', '==', customDom), limit(1));
            const snap = await getDocs(q);
            if (!snap.empty) {
              targetId = snap.docs[0].id;
            }
          }
        } catch (e) {
          console.error("Custom domain resolution error in PortalERP:", e);
        }
      } else {
        targetId = localStorage.getItem('lastSchoolId') || '';
      }

      if (targetId && isMounted) {
        setSchoolId(targetId);
        setSchoolCodeInput(targetId);

        try {
          // Fetch root doc
          let merged = { id: targetId };
          const rootSnap = await getDoc(doc(defaultDb, 'schools', targetId));
          if (rootSnap.exists()) {
            merged = { ...merged, ...rootSnap.data() };
          }

          // Fetch global settings
          try {
            const globalSnap = await getDoc(doc(defaultDb, 'schools', targetId, 'settings', 'global'));
            if (globalSnap.exists()) {
              merged = { ...merged, ...globalSnap.data() };
            }
          } catch (e) {}

          // Fetch website settings
          try {
            const webSnap = await getDoc(doc(defaultDb, 'schools', targetId, 'settings', 'website'));
            if (webSnap.exists()) {
              const webData = webSnap.data();
              if (webData.header) {
                merged.header = webData.header;
              }
              if (webData.logoUrl) {
                merged.webLogoUrl = webData.logoUrl;
              }
            }
          } catch (e) {}

          if (isMounted) {
            setSchoolInfo(merged);
            const titleName = (merged.schoolNameEn || merged.header?.schoolNameEn || merged.schoolNameBn || 'School Portal').trim();
            document.title = titleName;
            const logo = merged.logoUrl || merged.logo || merged.webLogoUrl;
            if (logo) {
              const iconSelectors = ["link[rel='icon']", "link[rel='shortcut icon']", "link[rel='apple-touch-icon']", "link[rel*='icon']"];
              iconSelectors.forEach(sel => {
                document.querySelectorAll(sel).forEach(el => { el.href = logo; });
              });
            }
          }
        } catch (err) {
          console.warn("Error fetching school branding for portal:", err);
        }
      }

      if (isMounted) {
        setBrandingLoading(false);
      }
    };

    loadSchoolBranding();

    return () => { isMounted = false; };
  }, []);

  // When non-custom domain school code input changes and blurs
  const handleSchoolCodeBlur = async () => {
    const code = schoolCodeInput.trim();
    if (!code || isCustom) return;
    try {
      const snap = await getDoc(doc(defaultDb, 'schools', code));
      if (snap.exists()) {
        const data = snap.data();
        let globalData = {};
        try {
          const gSnap = await getDoc(doc(defaultDb, 'schools', code, 'settings', 'global'));
          if (gSnap.exists()) globalData = gSnap.data();
        } catch (e) {}

        setSchoolId(code);
        setSchoolInfo({ id: code, ...data, ...globalData });
        localStorage.setItem('lastSchoolId', code);
      }
    } catch (e) {}
  };

  // Student Login Handler
  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const effectiveCode = isCustom ? schoolId : schoolCodeInput.trim();
    const effectiveMobile = studentMobile.trim();
    const effectivePass = studentPassword.trim();

    if (!effectiveCode) {
      setError('অনুগ্রহ করে স্কুল কোড (School Code) প্রদান করুন।');
      return;
    }
    if (!effectiveMobile || !effectivePass) {
      setError('মোবাইল নম্বর ও পাসওয়ার্ড উভয়ই পূরণ করুন।');
      return;
    }

    setLoading(true);
    try {
      const res = await loginStudent(effectiveCode, effectiveMobile, effectivePass);
      if (res.success) {
        localStorage.setItem('lastSchoolId', effectiveCode);
        navigate('/students');
      } else {
        setError(res.message || 'ভুল মোবাইল নম্বর বা পাসওয়ার্ড!');
      }
    } catch (err) {
      setError('লগইন প্রক্রিয়ায় ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  // Teacher Login Handler
  const handleTeacherSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const effectiveCode = isCustom ? schoolId : schoolCodeInput.trim();
    const effectiveMobile = teacherMobile.trim();
    const effectivePass = teacherPassword.trim();

    if (!effectiveCode) {
      setError('অনুগ্রহ করে স্কুল কোড (School Code) প্রদান করুন।');
      return;
    }
    if (!effectiveMobile || !effectivePass) {
      setError('মোবাইল নম্বর ও পাসওয়ার্ড উভয়ই পূরণ করুন।');
      return;
    }

    setLoading(true);
    try {
      const res = await loginTeacher(effectiveCode, effectiveMobile, effectivePass);
      if (res.success) {
        localStorage.setItem('lastSchoolId', effectiveCode);
        if (res.role === 'Accountant' || res.role === 'Staff' || res.role === 'Admin') {
          navigate('/dashboard');
        } else {
          navigate('/teacher');
        }
      } else {
        setError(res.message || 'ভুল ফোন নম্বর বা পাসওয়ার্ড!');
      }
    } catch (err) {
      setError('লগইন প্রক্রিয়ায় ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setLoading(false);
    }
  };

  // Computed Branding Helpers
  const schoolNameBn = schoolInfo?.header?.schoolNameBn || schoolInfo?.schoolNameBn || schoolInfo?.schoolName || '';
  const schoolNameEn = schoolInfo?.header?.schoolNameEn || schoolInfo?.schoolNameEn || '';
  const logoUrl = schoolInfo?.webLogoUrl || schoolInfo?.header?.logoUrl || schoolInfo?.logoUrl || schoolInfo?.logo || '';
  const address = schoolInfo?.addressBn || schoolInfo?.addressEn || schoolInfo?.address || '';
  const eiin = schoolInfo?.eiin || '';

  // Determine back home link
  const backHomeUrl = isCustom ? '/' : (schoolId ? `/s/${schoolId}/home` : '/');

  return (
    <div className={styles.portalContainer}>
      {/* Top Bar Navigation */}
      <div className={styles.portalTopBar}>
        <Link to={backHomeUrl} className={styles.backHomeBtn}>
          <MdArrowBack size={16} /> বিদ্যালয়ের ওয়েবসাইট
        </Link>
        <Link to="/schoolerp" className={styles.adminLinkBadge} title="স্কুল এডমিন / স্টাফ লগইন">
          <MdAdminPanelSettings size={16} /> এডমিন লগইন
        </Link>
      </div>

      {/* Main Login Card */}
      <div className={styles.cardWrapper}>
        {/* School / Platform Branding Header */}
        <div className={styles.portalHeader}>
          {logoUrl ? (
            <div className={styles.schoolLogoWrap}>
              <img src={logoUrl} alt="Logo" className={styles.schoolLogoImg} />
            </div>
          ) : (
            <div className={styles.genericEmblem}>
              <MdSchool />
            </div>
          )}

          {schoolNameBn ? (
            <h1 className={styles.schoolNameBn}>{schoolNameBn}</h1>
          ) : (
            <h1 className={styles.schoolNameBn}>স্মার্ট শিক্ষাঙ্গন পোর্টাল</h1>
          )}

          {schoolNameEn && <p className={styles.schoolNameEn}>{schoolNameEn}</p>}
          {!schoolNameBn && !schoolNameEn && (
            <p className={styles.schoolNameEn}>Mahin ERP • Digital Campus Portal</p>
          )}

          {address && (
            <p className={styles.schoolAddress}>
              <MdLocationOn style={{ verticalAlign: 'middle', marginRight: '3px' }} />
              {address}
            </p>
          )}

          <div className={styles.schoolMetaBadges}>
            {eiin && <span className={styles.badge}>EIIN: {eiin}</span>}
            {schoolId && <span className={styles.badge}>কোড: {schoolId}</span>}
            <span className={styles.badge}>
              {activeTab === 'student' ? '👨‍🎓 শিক্ষার্থী পোর্টাল' : '👨‍🏫 শিক্ষক পোর্টাল'}
            </span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className={styles.tabsContainer}>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'student' ? styles.tabBtnActiveStudent : ''}`}
            onClick={() => handleTabChange('student')}
            id="tab-student-btn"
          >
            <MdPerson size={18} /> শিক্ষার্থী পোর্টাল
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${activeTab === 'teacher' ? styles.tabBtnActiveTeacher : ''}`}
            onClick={() => handleTabChange('teacher')}
            id="tab-teacher-btn"
          >
            <MdSchool size={18} /> শিক্ষক পোর্টাল
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className={styles.errorBanner}>
            <MdErrorOutline size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* ════════════ TAB 1: STUDENT PORTAL ════════════ */}
        {activeTab === 'student' && (
          <div>
            {currentStudent ? (
              /* Already Logged In as Student */
              <div className={styles.activeSessionBox}>
                <div className={`${styles.activeAvatar} ${styles.studentAvatar}`}>
                  👨‍🎓
                </div>
                <div className={styles.activeName}>
                  {currentStudent.studentNameBn || currentStudent.studentNameEn || currentStudent.name || 'শিক্ষার্থী'}
                </div>
                <div className={styles.activeSub}>
                  শ্রেণি: {currentStudent.class || currentStudent.studentClass || '-'} | রোল: {currentStudent.roll || currentStudent.studentRoll || '-'} | আইডি: {currentStudent.regId || currentStudent.studentId || '-'}
                </div>
                <div className={styles.sessionActions}>
                  <button 
                    onClick={() => navigate('/students')} 
                    className={`${styles.btnPrimaryEnter} ${styles.btnStudentEnter}`}
                  >
                    ড্যাশবোর্ডে প্রবেশ করুন <MdArrowForward size={18} />
                  </button>
                  <button onClick={logoutStudent} className={styles.btnLogout}>
                    <MdLogout size={16} /> লগআউট করুন
                  </button>
                </div>
              </div>
            ) : (
              /* Student Login Form */
              <form onSubmit={handleStudentSubmit} className={styles.form}>
                {/* School Code Input: Only if NOT on custom domain */}
                {!isCustom && (
                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <MdSchool size={16} /> স্কুল কোড (School Code) *
                    </label>
                    <div className={styles.inputWrapper}>
                      <MdSchool className={styles.inputIcon} />
                      <input
                        type="text"
                        className={styles.input}
                        placeholder="যেমন: s-001"
                        value={schoolCodeInput}
                        onChange={(e) => setSchoolCodeInput(e.target.value)}
                        onBlur={handleSchoolCodeBlur}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* Mobile Number */}
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <MdPhoneIphone size={16} /> রেজিস্টার্ড মোবাইল নম্বর *
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdPhoneIphone className={styles.inputIcon} />
                    <input
                      type="tel"
                      className={styles.input}
                      placeholder="যেমন: 01712345678"
                      value={studentMobile}
                      onChange={(e) => setStudentMobile(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <MdLockOutline size={16} /> পোর্টাল পাসওয়ার্ড *
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdLockOutline className={styles.inputIcon} />
                    <input
                      type={showStudentPass ? 'text' : 'password'}
                      className={styles.input}
                      placeholder="••••••••"
                      value={studentPassword}
                      onChange={(e) => setStudentPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={styles.togglePassBtn}
                      onClick={() => setShowStudentPass(!showStudentPass)}
                      tabIndex="-1"
                    >
                      {showStudentPass ? <MdVisibilityOff /> : <MdVisibility />}
                    </button>
                  </div>
                </div>

                <div className={styles.hintText}>
                  💡 <strong>পরামর্শ:</strong> প্রথমবার লগইন করলে ডিফল্ট পাসওয়ার্ড <code>123456</code> অথবা মোবাইল নম্বরের শেষ ৬ ডিজিট ব্যবহার করুন।
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`${styles.submitBtn} ${styles.submitStudentBtn}`}
                  id="student-login-submit"
                >
                  {loading ? 'যাচাই করা হচ্ছে...' : '👨‍🎓 শিক্ষার্থী পোর্টালে লগইন করুন'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ════════════ TAB 2: TEACHER PORTAL ════════════ */}
        {activeTab === 'teacher' && (
          <div>
            {currentTeacher ? (
              /* Already Logged In as Teacher */
              <div className={styles.activeSessionBox}>
                <div className={`${styles.activeAvatar} ${styles.teacherAvatar}`}>
                  👨‍🏫
                </div>
                <div className={styles.activeName}>
                  {currentTeacher.nameEn || currentTeacher.nameBn || currentTeacher.name || 'শিক্ষক'}
                </div>
                <div className={styles.activeSub}>
                  পদবী: {currentTeacher.designation || 'শিক্ষক'} | আইডি: {currentTeacher.staffId || currentTeacher.id || '-'}
                </div>
                <div className={styles.sessionActions}>
                  <button 
                    onClick={() => {
                      if (currentTeacher.role === 'Accountant' || currentTeacher.role === 'Staff' || currentTeacher.role === 'Admin') {
                        navigate('/dashboard');
                      } else {
                        navigate('/teacher');
                      }
                    }} 
                    className={`${styles.btnPrimaryEnter} ${styles.btnTeacherEnter}`}
                  >
                    শিক্ষক ড্যাশবোর্ডে প্রবেশ করুন <MdArrowForward size={18} />
                  </button>
                  <button onClick={logoutTeacher} className={styles.btnLogout}>
                    <MdLogout size={16} /> লগআউট করুন
                  </button>
                </div>
              </div>
            ) : (
              /* Teacher Login Form */
              <form onSubmit={handleTeacherSubmit} className={styles.form}>
                {/* School Code Input: Only if NOT on custom domain */}
                {!isCustom && (
                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <MdSchool size={16} /> স্কুল কোড (School Code) *
                    </label>
                    <div className={styles.inputWrapper}>
                      <MdSchool className={styles.inputIcon} />
                      <input
                        type="text"
                        className={`${styles.input} ${styles.inputTeacherFocus}`}
                        placeholder="যেমন: s-001"
                        value={schoolCodeInput}
                        onChange={(e) => setSchoolCodeInput(e.target.value)}
                        onBlur={handleSchoolCodeBlur}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* Mobile Number */}
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <MdPhoneIphone size={16} /> শিক্ষকের মোবাইল নম্বর *
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdPhoneIphone className={styles.inputIcon} />
                    <input
                      type="tel"
                      className={`${styles.input} ${styles.inputTeacherFocus}`}
                      placeholder="যেমন: 01712345678"
                      value={teacherMobile}
                      onChange={(e) => setTeacherMobile(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div className={styles.formGroup}>
                  <label className={styles.label}>
                    <MdLockOutline size={16} /> পোর্টাল পাসওয়ার্ড *
                  </label>
                  <div className={styles.inputWrapper}>
                    <MdLockOutline className={styles.inputIcon} />
                    <input
                      type={showTeacherPass ? 'text' : 'password'}
                      className={`${styles.input} ${styles.inputTeacherFocus}`}
                      placeholder="••••••••"
                      value={teacherPassword}
                      onChange={(e) => setTeacherPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={styles.togglePassBtn}
                      onClick={() => setShowTeacherPass(!showTeacherPass)}
                      tabIndex="-1"
                    >
                      {showTeacherPass ? <MdVisibilityOff /> : <MdVisibility />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className={`${styles.submitBtn} ${styles.submitTeacherBtn}`}
                  id="teacher-login-submit"
                >
                  {loading ? 'যাচাই করা হচ্ছে...' : '👨‍🏫 শিক্ষক পোর্টালে লগইন করুন'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Footer Navigation & Helpline */}
      <div className={styles.footerArea}>
        <div className={styles.schoolAdminSection}>
          🏢 প্রধান শিক্ষক, হিসাবরক্ষক বা এডমিন লগইন করতে চান?
          <Link to="/schoolerp" className={styles.schoolAdminLink}>
            স্কুল এডমিন লগইনে যান
          </Link>
        </div>

        <div className={styles.hotlineBox}>
          কারিগরি বা লগইন সহায়তার জন্য যোগাযোগ: 
          মোবাইল: <a href="tel:01811544992">01811544992</a> | 
          ইমেইল: <a href="mailto:shopthakurgaon@gmail.com">shopthakurgaon@gmail.com</a>
        </div>
      </div>
    </div>
  );
};

export default PortalERP;
