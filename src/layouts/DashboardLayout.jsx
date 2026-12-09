import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './DashboardLayout.module.css';
import { useAuth } from '../context/AuthContext';
import { prefetchDashboardRoute, scheduleCoreRoutePrefetch } from '../utils/routePrefetch';

// Importing Icons (Make sure react-icons is installed)
import { 
  MdSpaceDashboard, 
  MdOutlineAccountBalanceWallet,
  MdOutlinePeopleAlt,
  MdOutlineAssignmentTurnedIn,
  MdOutlineReceiptLong,
  MdNotificationsActive,
  MdOutlineSettings,
  MdOutlineGrade,
  MdAssignment,
  MdOutlineWorkHistory,
  MdSchool,
  MdDescription,
  MdOutlineBadge,
  MdInventory,
  MdImage,
  MdMenuBook,
  MdBackup,
  MdCampaign,
  MdLanguage,
  MdEventSeat,
  MdLogout,
  MdSecurity,
  MdLocalLibrary,
  MdDirectionsBus,
  MdHotel,
  MdPostAdd
} from 'react-icons/md';

const DashboardLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, currentUser, userProfile, stopImpersonation } = useAuth();
  const [profileImg, setProfileImg] = useState("https://api.dicebear.com/7.x/avataaars/svg?seed=Admin");
  const [schoolName, setSchoolName] = useState("Loading...");
  const [platformLogo, setPlatformLogo] = useState('/logo-icon.png');
  const [footerCreditText, setFooterCreditText] = useState('Mahin ERP');
  const [footerCreditUrl, setFooterCreditUrl] = useState('https://thakurgaonshop.com');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [enabledModules, setEnabledModules] = useState({});
  const [broadcast, setBroadcast] = useState(null);

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  useEffect(() => {
    const fetchPlatformSettings = async () => {
      try {
        const platSnap = await getDoc(doc(db, 'platform', 'settings'));
        if (platSnap.exists()) {
          const pData = platSnap.data();
          if (pData.logo) setPlatformLogo(pData.logo);
          if (pData.footerCreditText) setFooterCreditText(pData.footerCreditText);
          if (pData.footerCreditUrl) setFooterCreditUrl(pData.footerCreditUrl);
        }
      } catch (err) {
        console.error("Error fetching platform settings", err);
      }
    };
    fetchPlatformSettings();

    const fetchBroadcast = async () => {
      try {
        const bSnap = await getDoc(doc(db, 'platform', 'broadcast'));
        if (bSnap.exists()) {
          const bData = bSnap.data();
          if (bData.isActive) {
            const dismissedId = sessionStorage.getItem('mahin_dismissed_broadcast');
            if (dismissedId !== (bData.id || bData.updatedAt || 'active')) {
              setBroadcast(bData);
            }
          }
        }
      } catch (err) {}
    };
    fetchBroadcast();

    const fetchProfileImg = async () => {
      if (userProfile?.schoolId && userProfile.schoolId !== null) {
        try {
          const docSnap = await getDoc(doc(db, 'schools', userProfile.schoolId, 'settings', 'global'));
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.logoUrl) setProfileImg(data.logoUrl);
            else if (data.profileImg) setProfileImg(data.profileImg);

            const activeName = (data.schoolNameEn && data.schoolNameEn.trim() !== '') 
              ? data.schoolNameEn 
              : (data.schoolNameBn && data.schoolNameBn.trim() !== '') 
                ? data.schoolNameBn 
                : "Mahin ERP School";

            setSchoolName(activeName);
            document.title = activeName;

            const iconLogo = data.logoUrl || data.profileImg;
            if (iconLogo) {
              const iconSelectors = ["link[rel='icon']", "link[rel='shortcut icon']", "link[rel='apple-touch-icon']", "link[rel*='icon']"];
              iconSelectors.forEach(sel => {
                document.querySelectorAll(sel).forEach(el => { el.href = iconLogo; });
              });
            }

            if (data.modules) {
              setEnabledModules(data.modules);
            }
          }

          // Also check root school doc for modules set by super admin
          try {
            const rootSnap = await getDoc(doc(db, 'schools', userProfile.schoolId));
            if (rootSnap.exists() && rootSnap.data().modules) {
              setEnabledModules(prev => ({ ...rootSnap.data().modules, ...prev }));
            }
          } catch (err) {}
        } catch(e) {
          console.error("Error fetching profile image", e);
        }
      } else {
        setSchoolName(userProfile?.role === 'super_admin' ? 'Super Admin' : 'Admin');
      }
    };
    fetchProfileImg();
  }, [userProfile]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/schoolerp');
    } catch (error) {
      console.error("Failed to log out", error);
    }
  };

  // Navigation Links Data with modular feature gating
  const allNavLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: <MdSpaceDashboard /> },
    { name: 'Student Management', path: '/dashboard/students', icon: <MdOutlinePeopleAlt /> },
    { name: 'Admission Form Sales', path: '/dashboard/admission-forms', icon: <MdPostAdd /> },
    { name: 'Attendance', path: '/dashboard/attendance', icon: <MdOutlineAssignmentTurnedIn /> },
    { name: 'Invoices & Fees', path: '/dashboard/invoices', icon: <MdOutlineReceiptLong /> },
    { name: 'Hostel System', path: '/dashboard/hostel', icon: <MdHotel />, moduleKey: 'hostel' },
    { name: 'Library System', path: '/dashboard/library', icon: <MdLocalLibrary />, moduleKey: 'library' },
    { name: 'Transport System', path: '/dashboard/transport', icon: <MdDirectionsBus />, moduleKey: 'transport' },
    { name: 'Accounts', path: '/dashboard/accounts', icon: <MdOutlineAccountBalanceWallet />, moduleKey: 'accounts' },
    { name: 'Inventory', path: '/dashboard/inventory', icon: <MdInventory />, moduleKey: 'inventory' },
    { name: 'HR & Payroll', path: '/dashboard/hr', icon: <MdOutlineWorkHistory />, moduleKey: 'hr' },
    { name: 'Homework', path: '/dashboard/homework', icon: <MdMenuBook />, moduleKey: 'homework' },
    { name: 'Notice Board', path: '/dashboard/notices', icon: <MdCampaign />, moduleKey: 'notices' },
    { name: 'Academic Settings', path: '/dashboard/academic', icon: <MdSchool /> },
    { name: 'Subject & Marks Entry', path: '/dashboard/marks', icon: <MdOutlineGrade /> },
    { name: 'Result & Report', path: '/dashboard/result', icon: <MdAssignment /> },
    { name: 'Admit & ID Cards', path: '/dashboard/admit-id-card', icon: <MdOutlineBadge />, moduleKey: 'admitCard' },
    { name: 'Exam Seat Plan', path: '/dashboard/seat-plan', icon: <MdEventSeat />, moduleKey: 'seatPlan' },
    { name: 'Certificates & Docs', path: '/dashboard/documents', icon: <MdDescription />, moduleKey: 'documents' },
    { name: 'Image Manager', path: '/dashboard/image-manager', icon: <MdImage />, moduleKey: 'imageManager' },
    { name: 'Website CMS', path: '/dashboard/website', icon: <MdLanguage />, moduleKey: 'website' },
    { name: 'Notifications', path: '/dashboard/notifications', icon: <MdNotificationsActive /> },
    { name: 'Settings', path: '/dashboard/settings', icon: <MdOutlineSettings /> },
    { name: 'Data Migration', path: '/dashboard/data-migration', icon: <MdBackup /> },
  ];

  const userRole = (userProfile?.role || '').toLowerCase();
  const isSuperAdmin = userRole === 'super_admin';
  const isSchoolAdmin = userRole === 'school_admin' || userRole === 'admin' || (!userProfile?.isStaff && !userRole);
  const isAccountant = userRole === 'accountant';
  const isStaff = userRole === 'staff';

  const navLinks = allNavLinks.filter(link => {
    if (link.moduleKey && enabledModules[link.moduleKey] === false) {
      return false;
    }

    const subPath = link.path.replace('/dashboard', '').replace('/', '');

    if (isStaff) {
      // Staff can access routine tasks
      const staffAllowedPaths = ['', 'students', 'admission-forms', 'attendance', 'homework', 'notices', 'result', 'admit-id-card', 'seat-plan', 'documents', 'image-manager', 'library', 'transport', 'hostel'];
      return staffAllowedPaths.includes(subPath);
    }

    if (isAccountant) {
      // Accountant has all staff features + Financial operations
      // Restricted: HR (salaries), Academic Settings, System Settings, Website CMS, Data Migration
      const accountantRestrictedPaths = ['hr', 'academic', 'settings', 'website', 'data-migration'];
      return !accountantRestrictedPaths.includes(subPath);
    }

    return true;
  });

  // Background-prefetch core route chunks when idle so first clicks load instantaneously
  useEffect(() => {
    if (!userProfile?.schoolId) return;
    return scheduleCoreRoutePrefetch(navLinks.map(l => l.path));
  }, [userProfile?.schoolId]);

  // Check if current route is restricted for this role
  const currentSubPath = location.pathname.replace('/dashboard', '').replace('/', '');
  const isRouteRestricted = (() => {
    if (isSuperAdmin || isSchoolAdmin) return false;
    if (isStaff) {
      const staffAllowedPaths = ['', 'students', 'admission-forms', 'attendance', 'homework', 'notices', 'result', 'admit-id-card', 'seat-plan', 'documents', 'image-manager', 'library', 'transport', 'hostel'];
      return !staffAllowedPaths.includes(currentSubPath);
    }
    if (isAccountant) {
      const accountantRestrictedPaths = ['hr', 'academic', 'settings', 'website', 'data-migration'];
      return accountantRestrictedPaths.includes(currentSubPath);
    }
    return false;
  })();

  // Map path to page title and icon
  const getPageInfo = () => {
    const currentLink = navLinks.find(link => link.path === location.pathname);
    return currentLink ? { name: currentLink.name, icon: currentLink.icon } : { name: 'Dashboard', icon: <MdSpaceDashboard /> };
  };

  const pageInfo = getPageInfo();

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${isMobileMenuOpen ? styles.sidebarOpen : ''}`}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brandContainer}>
            <img 
              src={platformLogo || '/logo-icon.png'} 
              alt="Logo" 
              className={styles.brandLogo} 
              onError={(e) => { e.target.src = '/logo-icon.png'; }}
            />
            <div className={styles.brandTextGroup}>
              <div className={styles.logo}>Mahin<span>ERP</span></div>
              <span className={styles.brandBadge}>PRO v2.4</span>
            </div>
          </div>
          <button className={styles.closeMenuBtn} onClick={toggleMobileMenu}>&times;</button>
        </div>
        
        <nav className={styles.navLinks}>
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              onMouseEnter={() => prefetchDashboardRoute(link.path)}
              onFocus={() => prefetchDashboardRoute(link.path)}
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) => 
                isActive ? `${styles.navItem} ${styles.active}` : styles.navItem
              }
            >
              <span className={styles.navIcon}>{link.icon}</span>
              <span className={styles.navText}>{link.name}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        {/* Sticky Super Admin Impersonation Notice Bar */}
        {userProfile?.isImpersonating && (
          <div style={{
            background: 'linear-gradient(90deg, #b45309, #d97706)',
            color: '#ffffff',
            padding: '10px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontWeight: 600,
            fontSize: '13.5px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
            zIndex: 1000,
            position: 'sticky',
            top: 0
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '18px' }}>⚡</span>
              <span>
                সুপার অ্যাডমিন ইমপারসোনেশন: আপনি <strong>"{schoolName}"</strong> স্কুলের লাইভ অ্যাডমিন ভিউতে আছেন।
              </span>
            </div>
            <button 
              onClick={() => {
                stopImpersonation();
                navigate('/super-admin/schools');
              }}
              style={{
                background: '#1e293b',
                color: '#f8fafc',
                border: '1px solid rgba(255,255,255,0.25)',
                padding: '6px 14px',
                borderRadius: '6px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }}
            >
              <span>সুপার অ্যাডমিনে ফিরে যান</span> ↩
            </button>
          </div>
        )}

        {/* Topbar */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button className={styles.hamburgerBtn} onClick={toggleMobileMenu} aria-label="Toggle Menu">
              &#9776;
            </button>
            <div className={styles.pageHeaderGroup}>
              <span className={styles.pageTitleIcon}>{pageInfo.icon}</span>
              <div className={styles.pageTitleWrapper}>
                <h2 className={styles.pageTitle}>{pageInfo.name}</h2>
                <span className={styles.pageSubtitle}>ম্যানেজমেন্ট কন্ট্রোল প্যানেল</span>
              </div>
            </div>
          </div>
          
          <div className={styles.topbarRight}>
            {/* Live Security Session Status */}
            <div className={styles.securityPill} title="256-Bit SSL এনক্রিপ্টেড সুরক্ষিত সংযোগ (৬০ মিনিট সক্রিয় সেশন)">
              <span className={styles.secDot}></span>
              <MdSecurity className={styles.secShieldIcon} />
              <span className={styles.secText}>সুরক্ষিত সেশন (৬০ মিনিট)</span>
            </div>

            <button className={styles.iconButton} title="বিজ্ঞপ্তি ও নোটিফিকেশন">
              <MdNotificationsActive />
              <span className={styles.notifBadgeDot}></span>
            </button>
            
            <div className={styles.profile} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className={styles.profileAvatarWrapper} style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', borderRadius: '50%', overflow: 'hidden', position: 'relative' }}>
                <img 
                  src={profileImg} 
                  alt="Profile" 
                  className={styles.profileImg} 
                  width="38"
                  height="38"
                  style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', maxWidth: '38px', maxHeight: '38px', borderRadius: '50%', objectFit: 'cover', display: 'block' }}
                />
                <span className={styles.onlineStatusDot} title="অনলাইন"></span>
              </div>
              <div className={styles.profileInfo}>
                <span className={styles.profileName}>{userProfile?.name || schoolName}</span>
                <span className={styles.profileRole}>
                  {isAccountant ? '💼 হিসাবরক্ষক (Accounts)' :
                   isStaff ? '📋 অফিস সহকারী (Staff)' :
                   isSuperAdmin ? '⚡ Super Admin' :
                   '👑 স্কুল অ্যাডমিন (Admin)'}
                </span>
              </div>
              <button 
                onClick={handleLogout} 
                className={styles.logoutBtn}
                title="সিস্টেম থেকে লগআউট করুন"
                style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', borderRadius: '20px', cursor: 'pointer', flexShrink: 0 }}
              >
                <MdLogout size={16} className={styles.logoutBtnIcon} style={{ fontSize: '16px', minWidth: '16px', minHeight: '16px' }} />
                <span>লগআউট</span>
              </button>
            </div>
          </div>
        </header>

        {/* In-App Global Broadcast Notification */}
        {broadcast && (
          <div style={{
            background: broadcast.type === 'warning' ? '#fef3c7' : broadcast.type === 'danger' ? '#fee2e2' : '#eff6ff',
            border: `1px solid ${broadcast.type === 'warning' ? '#fde047' : broadcast.type === 'danger' ? '#fca5a5' : '#bfdbfe'}`,
            color: broadcast.type === 'warning' ? '#854d0e' : broadcast.type === 'danger' ? '#991b1b' : '#1e40af',
            padding: '12px 20px',
            borderRadius: '10px',
            margin: '16px 20px 0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '14px',
            boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '20px' }}>📢</span>
              <div>
                <strong>{broadcast.title || 'প্ল্যাটফর্ম ঘোষণা'}:</strong> {broadcast.message}
              </div>
            </div>
            <button 
              onClick={() => {
                sessionStorage.setItem('mahin_dismissed_broadcast', broadcast.id || broadcast.updatedAt || 'dismissed');
                setBroadcast(null);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '18px',
                cursor: 'pointer',
                color: 'inherit',
                padding: '0 6px',
                lineHeight: 1
              }}
              title="বিজ্ঞপ্তি বন্ধ করুন"
            >
              ✕
            </button>
          </div>
        )}

        {/* Dynamic Page Content */}
        <div className={styles.contentArea}>
          {isRouteRestricted ? (
            <div style={{ padding: '50px 20px', textAlign: 'center', background: '#ffffff', borderRadius: '16px', margin: '20px', border: '1.5px solid #fee2e2', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔒</div>
              <h3 style={{ fontSize: '20px', color: '#991b1b', margin: '0 0 8px', fontWeight: 700 }}>প্রবেশাধিকার সংরক্ষিত (Access Restricted)</h3>
              <p style={{ color: '#64748b', fontSize: '14px', maxWidth: '480px', margin: '0 auto 20px', lineHeight: 1.6 }}>
                আপনার বর্তমান রোল (<strong>{isAccountant ? 'হিসাবরক্ষক' : isStaff ? 'স্টাফ' : userRole}</strong>) অনুযায়ী এই সেকশনে প্রবেশের অনুমতি নেই।
              </p>
              <button 
                onClick={() => navigate('/dashboard')}
                style={{ padding: '10px 24px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', fontSize: '14px' }}
              >
                ড্যাশবোর্ডে ফিরে যান
              </button>
            </div>
          ) : (
            <Outlet />
          )}

          {/* Client Portal Footer with Tech Credit */}
          <footer style={{
            textAlign: 'center',
            padding: '24px 10px 10px',
            color: '#64748b',
            fontSize: '12.5px',
            marginTop: 'auto',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap'
          }}>
            <span>© {new Date().getFullYear()} {schoolName || 'শিক্ষা প্রতিষ্ঠান'}</span>
            <span style={{ color: '#cbd5e1' }}>•</span>
            <span>
              কারিগরি সহযোগিতায়:{' '}
              <a 
                href={footerCreditUrl || 'https://thakurgaonshop.com'} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}
              >
                {footerCreditText || 'Mahin ERP'}
              </a>
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;
