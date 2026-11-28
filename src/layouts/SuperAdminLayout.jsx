import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './DashboardLayout.module.css';
import { useAuth } from '../context/AuthContext';

import { 
  MdSpaceDashboard, 
  MdOutlineBusiness,
  MdOutlinePayments,
  MdOutlineSettings,
  MdCloudSync,
  MdLogout,
  MdSms,
  MdCampaign,
  MdManageHistory,
  MdReceiptLong,
  MdPersonAdd
} from 'react-icons/md';

const SuperAdminLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, currentUser, userProfile } = useAuth();
  const [platformLogo, setPlatformLogo] = useState('/logo-icon.png');

  useEffect(() => {
    const fetchPlatformSettings = async () => {
      try {
        const platSnap = await getDoc(doc(db, 'platform', 'settings'));
        if (platSnap.exists() && platSnap.data().logo) {
          setPlatformLogo(platSnap.data().logo);
        }
      } catch (err) {
        console.warn("Could not load platform settings logo in Super Admin Layout:", err);
      }
    };
    fetchPlatformSettings();
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/mahinerp');
    } catch (error) {
      console.error("Failed to log out", error);
    }
  };

  const navLinks = [
    { name: 'Overview', path: '/super-admin', icon: <MdSpaceDashboard /> },
    { name: 'School Clients', path: '/super-admin/schools', icon: <MdOutlineBusiness /> },
    { name: '⚡ Hybrid Cloud & DB', path: '/super-admin/hybrid-cloud', icon: <MdCloudSync /> },
    { name: '☁️ Drive Auto-Backup', path: '/super-admin/backup', icon: <MdCloudSync /> },
    { name: '💬 SMS & Gateway', path: '/super-admin/sms', icon: <MdSms /> },
    { name: '📢 Broadcasts', path: '/super-admin/broadcast', icon: <MdCampaign /> },
    { name: 'Onboard New', path: '/super-admin/onboard', icon: <MdPersonAdd /> },
    { name: 'Subscriptions & SaaS Bill', path: '/super-admin/subscriptions', icon: <MdReceiptLong /> },
    { name: '📋 Audit Logs', path: '/super-admin/logs', icon: <MdManageHistory /> },
    { name: 'Global Settings', path: '/super-admin/settings', icon: <MdOutlineSettings /> },
  ];

  const getPageTitle = () => {
    const currentLink = navLinks.find(link => link.path === location.pathname);
    return currentLink ? currentLink.name : 'Super Admin';
  };

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={styles.brandContainer}>
            <img 
              src={platformLogo || '/logo-icon.png'} 
              alt="Logo" 
              className={styles.brandLogo} 
              onError={(e) => { e.target.src = '/logo-icon.png'; }}
            />
            <div className={styles.logo}>Mahin<span>SaaS</span></div>
          </div>
        </div>
        
        <nav className={styles.navLinks}>
          {navLinks.map((link) => (
            <NavLink
              key={link.path}
              to={link.path}
              className={({ isActive }) => 
                isActive ? `${styles.navItem} ${styles.active}` : styles.navItem
              }
              end={link.path === '/super-admin'}
            >
              <span className={styles.navIcon}>{link.icon}</span>
              <span className={styles.navText}>{link.name}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        <header className={styles.topbar}>
          <h2 className={styles.pageTitle}>{getPageTitle()}</h2>
          
          <div className={styles.topbarRight}>
            <div className={styles.profile} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className={styles.profileAvatarWrapper} style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', borderRadius: '50%', overflow: 'hidden', position: 'relative' }}>
                <img 
                  src="https://api.dicebear.com/7.x/avataaars/svg?seed=SuperAdmin" 
                  alt="Profile" 
                  className={styles.profileImg} 
                  width="38"
                  height="38"
                  style={{ width: '38px', height: '38px', minWidth: '38px', minHeight: '38px', maxWidth: '38px', maxHeight: '38px', borderRadius: '50%', objectFit: 'cover', display: 'block' }}
                />
                <span className={styles.onlineStatusDot} title="অনলাইন"></span>
              </div>
              <div className={styles.profileInfo}>
                <span className={styles.profileName}>{userProfile?.email || 'Owner'}</span>
                <span className={styles.profileRole}>⚡ Super Admin</span>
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

        <div className={styles.contentArea}>
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default SuperAdminLayout;
