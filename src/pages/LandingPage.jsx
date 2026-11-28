import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './LandingPage.module.css';

// React Icons
import { 
  FaGraduationCap, 
  FaArrowUpRightFromSquare, 
  FaArrowRight, 
  FaRightToBracket, 
  FaUserGraduate, 
  FaShieldHalved,
  FaGlobe,
  FaPhone
} from 'react-icons/fa6';

const LandingPage = () => {
  const navigate = useNavigate();

  const [platformSettings, setPlatformSettings] = useState({
    title: 'Mahin ERP 5 — স্মার্ট এডুকেশন ক্লাউড',
    heroBadge: '✨ সর্বাধুনিক বায়োমেট্রিক ও স্কুল ক্লাউড প্ল্যাটফর্ম',
    heroSubtitle: 'শিক্ষা প্রতিষ্ঠানের সার্বিক অটোমেশন, ডিজিটাল হাজিরা এবং স্মার্ট পোর্টাল ব্যবস্থাপনা।',
    landingCardMessage: 'বিস্তারিত ফিচার, ডেমো ও সকল তথ্যের জন্য নিচের লিঙ্কে ভিজিট করুন:',
    landingRedirectUrl: 'https://thakurgaonshop.com',
    landingRedirectText: 'বিস্তারিত জানতে এখানে ক্লিক করুন',
    footerCreditText: 'Mahin ERP Systems',
    footerCreditUrl: 'https://thakurgaonshop.com',
    supportPhone: '01717289689',
    logo: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'platform', 'settings'));
        if (snap.exists()) {
          const data = snap.data();
          setPlatformSettings(prev => ({
            ...prev,
            ...data,
            landingRedirectUrl: data.landingRedirectUrl || data.landingUrl || prev.landingRedirectUrl,
            landingRedirectText: data.landingRedirectText || prev.landingRedirectText,
            footerCreditText: data.footerCreditText || prev.footerCreditText,
            footerCreditUrl: data.footerCreditUrl || prev.footerCreditUrl
          }));
        }
      } catch (err) {
        console.error('Failed to load platform settings:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  return (
    <div className={styles.landingContainer}>
      {/* Background Neon Glow Orbs */}
      <div className={styles.glowOrbTop}></div>
      <div className={styles.glowOrbBottom}></div>

      {/* Main Center Content */}
      <div className={styles.cardWrapper}>
        <div className={styles.infoCard}>
          
          {/* Header Badge */}
          <div className={styles.badgeWrap}>
            <span className={styles.glowBadge}>
              <FaGraduationCap className={styles.badgeIcon} />
              {platformSettings.heroBadge || '✨ স্মার্ট ক্লাউড সিস্টেম'}
            </span>
          </div>

          {/* Logo or Platform Icon */}
          <div className={styles.logoBox}>
            {platformSettings.logo ? (
              <img src={platformSettings.logo} alt="Mahin ERP" className={styles.platformLogo} />
            ) : (
              <div className={styles.iconAvatar}>
                <FaGraduationCap size={44} />
              </div>
            )}
          </div>

          {/* Title & Subtitle */}
          <h1 className={styles.cardTitle}>
            {platformSettings.title || 'Mahin ERP 5'}
          </h1>
          <p className={styles.cardSubtitle}>
            {platformSettings.heroSubtitle || 'শিক্ষা প্রতিষ্ঠানের সার্বিক অটোমেশন ও স্মার্ট পোর্টাল সলিউশন।'}
          </p>

          <div className={styles.divider}></div>

          {/* Redirect Info Section */}
          <div className={styles.redirectSection}>
            <p className={styles.redirectNotice}>
              {platformSettings.landingCardMessage || 'বিস্তারিত তথ্যের জন্য নিচের অফিশিয়াল লিঙ্কে ভিজিট করুন:'}
            </p>

            {/* Main Redirect Button */}
            <a 
              href={platformSettings.landingRedirectUrl || 'https://thakurgaonshop.com'} 
              target="_blank" 
              rel="noopener noreferrer"
              className={styles.primaryRedirectBtn}
            >
              <span>{platformSettings.landingRedirectText || 'বিস্তারিত জানতে এখানে ক্লিক করুন'}</span>
              <FaArrowUpRightFromSquare className={styles.btnArrow} />
            </a>
          </div>

          {/* Quick Login Portals */}
          <div className={styles.portalActions}>
            <button 
              onClick={() => navigate('/login')} 
              className={styles.loginBtn}
            >
              <FaRightToBracket />
              <span>সফটওয়্যার লগইন (Login)</span>
            </button>

            <button 
              onClick={() => navigate('/portalerp')} 
              className={styles.studentPortalBtn}
            >
              <FaUserGraduate />
              <span>স্টুডেন্ট ও টিচার পোর্টাল</span>
            </button>
          </div>

          {/* Support Phone / Help */}
          {platformSettings.supportPhone && (
            <div className={styles.supportBar}>
              <FaPhone size={13} />
              <span>সহায়তার জন্য কল করুন: <strong>{platformSettings.supportPhone}</strong></span>
            </div>
          )}

          {/* Card Footer Credit */}
          <div className={styles.cardFooter}>
            <span>© {new Date().getFullYear()} সর্বস্বত্ব সংরক্ষিত</span>
            <span className={styles.dotSep}>•</span>
            <span>
              কারিগরি সহযোগিতায়:{' '}
              <a 
                href={platformSettings.footerCreditUrl || 'https://thakurgaonshop.com'}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.creditLink}
              >
                {platformSettings.footerCreditText || 'Mahin ERP'}
              </a>
            </span>
          </div>

        </div>

        {/* Super Admin Backdoor Link (Subtle) */}
        <div className={styles.subtleAdminLink}>
          <button onClick={() => navigate('/super-admin')} className={styles.adminKeyBtn}>
            <FaShieldHalved size={12} />
            <span>সুপার অ্যাডমিন গেটওয়ে</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
