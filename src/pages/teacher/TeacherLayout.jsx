import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { 
  MdDashboard, 
  MdEventAvailable, 
  MdAssignment, 
  MdMenuBook, 
  MdNotificationsActive, 
  MdChat, 
  MdBeachAccess,
  MdSettings, 
  MdLogout,
  MdMenu,
  MdClose,
  MdSchool
} from 'react-icons/md';

const TeacherLayout = () => {
  const { currentTeacher, logoutTeacher } = useTeacherAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [liveSchoolName, setLiveSchoolName] = useState(currentTeacher?.schoolName || 'School');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [noticesCount, setNoticesCount] = useState(0);

  useEffect(() => {
    if (currentTeacher?.schoolId) {
      import('firebase/firestore').then(({ doc, getDoc }) => {
        import('../../firebase/config').then(({ db }) => {
          getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'global')).then(snap => {
            if (snap.exists() && snap.data().schoolNameEn) {
              setLiveSchoolName(snap.data().schoolNameEn);
            }
          });
        });
      });
    }
  }, [currentTeacher]);

  // Fetch unread messages & notices count
  useEffect(() => {
    if (!currentTeacher?.schoolId) return;

    let isMounted = true;
    import('firebase/firestore').then(({ collection, query, getDocs, limit, orderBy }) => {
      import('../../firebase/config').then(({ db }) => {
        // Fetch recent notices count (limit to recent 20)
        getDocs(query(collection(db, 'schools', currentTeacher.schoolId, 'notices'), limit(20))).then(snap => {
          if (!isMounted) return;
          let count = 0;
          snap.forEach(d => {
            const data = d.data();
            const target = data.target || 'all';
            if (target === 'all' || target === 'teachers' || target === 'staff') {
              count++;
            }
          });
          setNoticesCount(count);
        }).catch(console.error);

        // Fetch unread messages count (limit to recent 30)
        getDocs(query(collection(db, 'schools', currentTeacher.schoolId, 'direct_messages'), limit(30))).then(snap => {
          if (!isMounted) return;
          let unread = 0;
          snap.forEach(d => {
            const m = d.data();
            if (m.read) return;
            const isForThisTeacher = 
              m.recipientType === 'all_teachers' ||
              (
                (m.recipientType === 'teacher' || m.recipientType === 'staff' || !m.recipientType) &&
                (
                  m.recipientId === currentTeacher.id ||
                  (currentTeacher.staffId && m.recipientId === currentTeacher.staffId) ||
                  (currentTeacher.phone && m.recipientPhone === currentTeacher.phone) ||
                  (m.recipientName && (
                    m.recipientName.trim().toLowerCase() === (currentTeacher.nameEn || '').trim().toLowerCase() ||
                    m.recipientName.trim().toLowerCase() === (currentTeacher.nameBn || '').trim().toLowerCase()
                  ))
                )
              );
            if (isForThisTeacher) unread++;
          });
          setUnreadMsgCount(unread);
        }).catch(console.error);
      });
    });

    return () => { isMounted = false; };
  }, [currentTeacher?.schoolId, currentTeacher?.id]);

  // If not authenticated, redirect to unified portal
  useEffect(() => {
    if (!currentTeacher) {
      navigate('/portalerp?tab=teacher', { replace: true });
    }
  }, [currentTeacher, navigate]);

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  if (!currentTeacher) return null;

  // 5 Bottom Tabs (Exact request: হোম, হাজিরা, হোমওয়ার্ক, নোটিশ বোর্ড, ইনবক্স)
  const bottomNavItems = [
    { 
      label: 'হোম', 
      icon: <MdDashboard size={20} />, 
      path: '/teacher', 
      color: '#2563eb',
      gradient: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
      bgLight: '#eff6ff'
    },
    { 
      label: 'হাজিরা', 
      icon: <MdEventAvailable size={20} />, 
      path: '/teacher/attendance', 
      color: '#059669',
      gradient: 'linear-gradient(135deg, #059669, #047857)',
      bgLight: '#ecfdf5'
    },
    { 
      label: 'হোমওয়ার্ক', 
      icon: <MdAssignment size={20} />, 
      path: '/teacher/homework', 
      color: '#7c3aed',
      gradient: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
      bgLight: '#f5f3ff'
    },
    { 
      label: 'নোটিশ', 
      icon: <MdNotificationsActive size={20} />, 
      path: '/teacher/notices', 
      color: '#d97706',
      gradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
      bgLight: '#fef3c7',
      badge: noticesCount
    },
    { 
      label: 'ইনবক্স', 
      icon: <MdChat size={20} />, 
      path: '/teacher/inbox', 
      color: '#0d9488',
      gradient: 'linear-gradient(135deg, #14b8a6, #0d9488)',
      bgLight: '#f0fdfa',
      badge: unreadMsgCount
    }
  ];

  // All Menu Items for the Hamburger Drawer
  const drawerMenuItems = [
    { label: 'হোম ড্যাশবোর্ড', icon: <MdDashboard size={20} />, path: '/teacher', color: '#2563eb' },
    { label: 'শিক্ষার্থী হাজিরা (Attendance)', icon: <MdEventAvailable size={20} />, path: '/teacher/attendance', color: '#059669' },
    { label: 'শ্রেণির হোমওয়ার্ক (Homework)', icon: <MdAssignment size={20} />, path: '/teacher/homework', color: '#7c3aed' },
    { label: 'পরীক্ষার মার্কস এন্ট্রি (Marks)', icon: <MdMenuBook size={20} />, path: '/teacher/marks', color: '#0284c7' },
    { label: 'নোটিশ বোর্ড (Notice Board)', icon: <MdNotificationsActive size={20} />, path: '/teacher/notices', color: '#d97706', badge: noticesCount },
    { label: 'ব্যক্তিগত ইনবক্স (Inbox)', icon: <MdChat size={20} />, path: '/teacher/inbox', color: '#0d9488', badge: unreadMsgCount },
    { label: 'ছুটির আবেদন (Leave)', icon: <MdBeachAccess size={20} />, path: '/teacher/leave', color: '#e11d48' },
    { label: 'পাসওয়ার্ড ও সেটিংস (Settings)', icon: <MdSettings size={20} />, path: '/teacher/settings', color: '#475569' }
  ];

  return (
    <div style={styles.container}>
      {/* Top App Bar */}
      <div style={styles.appBar}>
        <div style={styles.appBarContent}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Hamburger Menu Button */}
            <button 
              onClick={() => setDrawerOpen(true)}
              style={styles.hamburgerBtn}
              aria-label="সকল মেনু খুলুন"
              title="সকল মেনু"
            >
              <MdMenu size={22} />
            </button>

            <div style={styles.avatar}>
              {currentTeacher.photoUrl ? (
                <img src={currentTeacher.photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                currentTeacher.nameEn ? currentTeacher.nameEn.charAt(0).toUpperCase() : 'T'
              )}
            </div>
            <div>
              <div style={styles.title}>
                {liveSchoolName} 
                <span style={styles.schoolBadge}>{currentTeacher.schoolId}</span>
              </div>
              <div style={styles.subtitle}>Welcome, {currentTeacher.nameEn}</div>
            </div>
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Quick Notice Button */}
            <button
              onClick={() => navigate('/teacher/notices')}
              style={{
                ...styles.topBarActionBtn,
                background: location.pathname === '/teacher/notices' ? '#fef3c7' : '#f8fafc',
                color: location.pathname === '/teacher/notices' ? '#d97706' : '#64748b',
                borderColor: location.pathname === '/teacher/notices' ? '#fcd34d' : '#e2e8f0'
              }}
              title="নোটিশ বোর্ড"
            >
              <MdNotificationsActive size={18} />
              {noticesCount > 0 && (
                <span style={styles.topBarBadgeAmber}>
                  {noticesCount}
                </span>
              )}
            </button>

            {/* Quick Inbox Button */}
            <button
              onClick={() => navigate('/teacher/inbox')}
              style={{
                ...styles.topBarActionBtn,
                background: location.pathname === '/teacher/inbox' ? '#ecfdf5' : '#f8fafc',
                color: location.pathname === '/teacher/inbox' ? '#059669' : '#64748b',
                borderColor: location.pathname === '/teacher/inbox' ? '#a7f3d0' : '#e2e8f0'
              }}
              title="ইনবক্স"
            >
              <MdChat size={18} />
              {unreadMsgCount > 0 && (
                <span style={styles.topBarBadgeRed}>
                  {unreadMsgCount}
                </span>
              )}
            </button>

            {/* Logout */}
            <button 
              onClick={() => {
                logoutTeacher();
              }}
              style={styles.logoutBtn}
              title="লগআউট"
            >
              <MdLogout size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div style={styles.mainContent}>
        <Outlet />
      </div>

      {/* Side Drawer Menu for all options */}
      {drawerOpen && (
        <div style={styles.drawerOverlay} onClick={() => setDrawerOpen(false)}>
          <div style={styles.drawerContent} onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header with Teacher Profile */}
            <div style={styles.drawerHeader}>
              <button 
                style={styles.drawerCloseBtn}
                onClick={() => setDrawerOpen(false)}
                aria-label="বন্ধ করুন"
              >
                <MdClose size={20} />
              </button>

              <div style={styles.drawerAvatarWrapper}>
                {currentTeacher.photoUrl ? (
                  <img src={currentTeacher.photoUrl} alt="Teacher" style={styles.drawerAvatarImg} />
                ) : (
                  <div style={styles.drawerAvatarPlaceholder}>
                    {(currentTeacher.nameEn || 'T').charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <h3 style={styles.drawerTeacherName}>
                {currentTeacher.nameEn || currentTeacher.nameBn}
              </h3>
              <p style={styles.drawerTeacherDesignation}>
                {currentTeacher.designation || 'সহকারী শিক্ষক (Teacher)'}
              </p>
              <p style={styles.drawerTeacherMeta}>
                আইডি: <strong>{currentTeacher.staffId || currentTeacher.id}</strong> | স্কুল কোড: <strong>{currentTeacher.schoolId}</strong>
              </p>
            </div>

            {/* All Menus List */}
            <div style={styles.drawerNavList}>
              <div style={styles.drawerSectionHeader}>সকল মেনু ও মডিউল</div>

              {drawerMenuItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <button 
                    key={item.path}
                    onClick={() => {
                      navigate(item.path);
                      setDrawerOpen(false);
                    }}
                    style={{
                      ...styles.drawerNavItem,
                      backgroundColor: isActive ? `${item.color}18` : 'transparent',
                      color: isActive ? item.color : '#334155',
                      fontWeight: isActive ? '800' : '600'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        ...styles.drawerIconBox,
                        backgroundColor: `${item.color}15`,
                        color: item.color
                      }}>
                        {item.icon}
                      </div>
                      <span style={{ fontSize: '14px' }}>{item.label}</span>
                    </div>

                    {item.badge > 0 && (
                      <span style={{
                        ...styles.drawerBadge,
                        backgroundColor: item.color
                      }}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Drawer Footer */}
            <div style={styles.drawerFooter}>
              <button 
                onClick={() => {
                  setDrawerOpen(false);
                  logoutTeacher();
                }}
                style={styles.drawerLogoutBtn}
              >
                <MdLogout size={18} /> লগআউট
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation (Colorful 5 Tabs Android App Style) */}
      <nav style={styles.bottomNav}>
        {bottomNavItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <button 
              key={item.path}
              style={styles.bottomNavItem}
              onClick={() => navigate(item.path)}
            >
              <div style={{
                ...styles.bottomNavIconWrapper,
                background: isActive ? item.gradient : item.bgLight,
                color: isActive ? '#ffffff' : item.color,
                transform: isActive ? 'translateY(-3px) scale(1.06)' : 'none',
                boxShadow: isActive ? `0 4px 14px ${item.color}45` : 'none'
              }}>
                {item.icon}
                {item.badge > 0 && (
                  <span style={styles.bottomNavBadge}>
                    {item.badge}
                  </span>
                )}
              </div>
              <span style={{
                ...styles.bottomNavLabel,
                color: isActive ? item.color : '#64748b',
                fontWeight: isActive ? '800' : '600'
              }}>
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    width: '100vw',
    backgroundColor: '#fafafa',
    overflow: 'hidden',
    fontFamily: "'Inter', sans-serif"
  },
  appBar: {
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    padding: '12px 18px',
    boxShadow: '0 2px 14px rgba(0,0,0,0.04)',
    zIndex: 10,
    borderBottom: '1.5px solid #f1f5f9',
    position: 'sticky',
    top: 0
  },
  appBarContent: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    maxWidth: '800px',
    margin: '0 auto',
    width: '100%'
  },
  hamburgerBtn: {
    width: '38px',
    height: '38px',
    borderRadius: '11px',
    border: '1.5px solid #e0e7ff',
    backgroundColor: '#eff6ff',
    color: '#3b82f6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: '0 2px 6px rgba(59, 130, 246, 0.12)'
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #8b5cf6, #d946ef)',
    color: 'white',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '800',
    fontSize: '17px',
    boxShadow: '0 4px 10px rgba(139, 92, 246, 0.25)',
    overflow: 'hidden',
    border: '2px solid #ffffff'
  },
  title: {
    fontSize: '15px',
    fontWeight: '800',
    color: '#1e293b',
    letterSpacing: '-0.01em',
    display: 'flex',
    alignItems: 'center'
  },
  schoolBadge: {
    fontSize: '10px',
    color: 'white',
    backgroundColor: '#8b5cf6',
    padding: '1px 6px',
    borderRadius: '6px',
    marginLeft: '5px',
    verticalAlign: 'middle',
    fontWeight: 'bold'
  },
  subtitle: {
    fontSize: '12px',
    color: '#8b5cf6',
    fontWeight: '700'
  },
  mainContent: {
    flex: 1,
    overflowY: 'auto',
    WebkitOverflowScrolling: 'touch',
    paddingBottom: '88px'
  },
  topBarActionBtn: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    border: '1.5px solid',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    position: 'relative',
    transition: 'all 0.2s'
  },
  topBarBadgeAmber: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    background: '#f59e0b',
    color: '#ffffff',
    fontSize: '9px',
    fontWeight: '800',
    minWidth: '15px',
    height: '15px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 3px',
    border: '1.5px solid #ffffff'
  },
  topBarBadgeRed: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    background: '#ef4444',
    color: '#ffffff',
    fontSize: '9px',
    fontWeight: '800',
    minWidth: '15px',
    height: '15px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 3px',
    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)',
    border: '1.5px solid #ffffff'
  },
  logoutBtn: {
    background: '#fee2e2',
    border: '1.5px solid #fca5a5',
    borderRadius: '10px',
    color: '#ef4444',
    width: '36px',
    height: '36px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s'
  },

  /* Side Drawer Styles */
  drawerOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    backdropFilter: 'blur(6px)',
    zIndex: 2000,
    display: 'flex',
    animation: 'fadeIn 0.2s ease'
  },
  drawerContent: {
    width: '310px',
    maxWidth: '85%',
    height: '100%',
    backgroundColor: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '10px 0 35px rgba(0, 0, 0, 0.25)',
    zIndex: 2001,
    overflow: 'hidden'
  },
  drawerHeader: {
    background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #d946ef 100%)',
    color: '#ffffff',
    padding: '24px 20px 20px',
    position: 'relative'
  },
  drawerCloseBtn: {
    position: 'absolute',
    top: '14px',
    right: '14px',
    background: 'rgba(255, 255, 255, 0.2)',
    border: 'none',
    color: '#ffffff',
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'all 0.2s'
  },
  drawerAvatarWrapper: {
    width: '60px',
    height: '60px',
    borderRadius: '50%',
    border: '3px solid rgba(255, 255, 255, 0.85)',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
    overflow: 'hidden',
    marginBottom: '12px'
  },
  drawerAvatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover'
  },
  drawerAvatarPlaceholder: {
    width: '100%',
    height: '100%',
    background: 'rgba(255, 255, 255, 0.25)',
    color: '#ffffff',
    fontSize: '26px',
    fontWeight: '800',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  drawerTeacherName: {
    fontSize: '17px',
    fontWeight: '800',
    margin: '0 0 4px',
    lineHeight: '1.3'
  },
  drawerTeacherDesignation: {
    fontSize: '12.5px',
    color: '#f3e8ff',
    fontWeight: '600',
    margin: '0 0 4px'
  },
  drawerTeacherMeta: {
    fontSize: '11px',
    color: '#e9d5ff',
    margin: 0,
    opacity: 0.9
  },
  drawerNavList: {
    flex: 1,
    overflowY: 'auto',
    padding: '12px 10px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  },
  drawerSectionHeader: {
    fontSize: '11px',
    fontWeight: '800',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    padding: '6px 12px'
  },
  drawerNavItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    borderRadius: '12px',
    border: 'none',
    cursor: 'pointer',
    textAlign: 'left',
    width: '100%',
    transition: 'all 0.2s ease',
    boxSizing: 'border-box'
  },
  drawerIconBox: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  drawerBadge: {
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: '800',
    padding: '2px 8px',
    borderRadius: '10px',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)'
  },
  drawerFooter: {
    padding: '14px 16px',
    borderTop: '1px solid #f1f5f9',
    backgroundColor: '#f8fafc'
  },
  drawerLogoutBtn: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '12px',
    border: '1.5px solid #fecaca',
    backgroundColor: '#fff1f2',
    color: '#dc2626',
    fontWeight: '700',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    cursor: 'pointer',
    transition: 'all 0.2s'
  },

  /* Bottom Navigation Styles (5 Tabs Android/iOS App Style) */
  bottomNav: {
    position: 'fixed',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    display: 'flex',
    justifyContent: 'space-around',
    alignItems: 'center',
    padding: '8px 10px 18px 10px', // Extra bottom padding for mobile home indicator
    boxShadow: '0 -10px 30px rgba(15, 23, 42, 0.08)',
    zIndex: 1000,
    borderTop: '1.5px solid #e2e8f0',
    maxWidth: '650px',
    margin: '0 auto',
    borderTopLeftRadius: '24px',
    borderTopRightRadius: '24px'
  },
  bottomNavItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    cursor: 'pointer',
    gap: '3px',
    border: 'none',
    background: 'transparent',
    padding: '3px 0',
    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
    position: 'relative',
    WebkitTapHighlightColor: 'transparent'
  },
  bottomNavIconWrapper: {
    width: '46px',
    height: '32px',
    borderRadius: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    transition: 'all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)'
  },
  bottomNavLabel: {
    fontSize: '11px',
    letterSpacing: '0.01em',
    transition: 'all 0.2s ease'
  },
  bottomNavBadge: {
    position: 'absolute',
    top: '-3px',
    right: '0px',
    background: '#ef4444',
    color: '#ffffff',
    fontSize: '9.5px',
    fontWeight: '800',
    minWidth: '16px',
    height: '16px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 3px',
    border: '2px solid #ffffff',
    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
  }
};

export default TeacherLayout;
