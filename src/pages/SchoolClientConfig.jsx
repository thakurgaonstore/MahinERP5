import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { updatePassword } from 'firebase/auth';
import { db, auth } from '../firebase/config';
import styles from './SchoolClientConfig.module.css';
import { useAuth } from '../context/AuthContext';
import { ALL_REPORT_TEMPLATES } from '../utils/reportCardTemplates';

const SchoolClientConfig = () => {
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [initialPassword, setInitialPassword] = useState('');
  const [config, setConfig] = useState({
    schoolNameBn: '', schoolNameEn: '', addressBn: '', addressEn: '',
    sloganBn: '', sloganEn: '', phone: '', whatsappNumber: '', email: '', website: '',
    principalBn: '', principalEn: '', principalSign: '',
    headmasterBn: '', headmasterEn: '', headmasterSign: '',
    accountsBn: '', accountsEn: '', accountsSign: '',
    authorityBn: '', authorityEn: '', authoritySign: '',
    logoUrl: '', marksheetBg: '', certBg: '', testBg: '', admitBg: '', idCardBg: '', idCardBackBg: '', profileImg: '',
    smsGateway: '', smsApiUrl: '', senderId: '', smsApiKey: '',
    paymentGateway: 'SSLCommerz', storeId: '', apiKey: '',
    onlinePaymentEnabled: 'false',
    paymentNotice: 'এখন অনলাইন পেমেন্ট নেয়া সাময়িকভাবে বন্ধ আছে, অফিসে যোগাযোগ করুন। আমাদের বিকাশ/নগদ/রকেট একাউন্ট এ সেন্ড মানি করতে পারেন।',
    bkashNumber: '',
    nagadNumber: '',
    rocketNumber: '',
    paymentInstruction: 'সেন্ড মানি করার পর রেফারেন্সে শিক্ষার্থীর রোল নং ও ইনভয়েস আইডি লিখুন এবং ট্রানজেকশন আইডিটি অফিসে জমা দিন।',
    invoiceSmsText: '[Name] (ID: [ID]), আপনার [Month] মাসের ফি ৳[Amount] গ্রহণ করা হয়েছে। ধন্যবাদ।',
    presentSmsStatus: 'true', absentSmsStatus: 'true', invoiceSmsStatus: 'true', presentSmsText: '[Name] (ID: [ID]) আজ [Time] এ স্কুলে উপস্থিত হয়েছে। ধন্যবাদ।', absentSmsText: '[Name] (ID: [ID]) আজ স্কুলে অনুপস্থিত। অনুগ্রহ করে যোগাযোগ করুন।',
    machineApiKey: '', deviceSerialNumber: '', deviceModel: '', currency: '৳', currentSession: '2026-2027',
    cloudinaryCloudName: '',
    cloudinaryUploadPreset: '',
    reportCardTemplate: 'classic',
    customDomain: '',
    enabledTemplates: { classic: true, modern: true, madrasa: true, creative: true, standard: true },
    modules: { hostel: true, accounts: true, inventory: true, hr: true, homework: true, notices: true }
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const docRef = doc(db, 'schools', schoolId, 'settings', 'global');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setInitialPassword(data.adminPassword || '');
        setConfig(prev => ({
          ...prev,
          ...data,
          enabledTemplates: data.enabledTemplates || { classic: true, modern: true, madrasa: true, creative: true, standard: true },
          modules: { ...(prev.modules || {}), ...(data.modules || {}) }
        }));
      }
    } catch (error) {
      console.error("Error fetching config:", error);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleanCustomDomain = (config.customDomain || '').toLowerCase().trim();
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'global'), {
        ...config,
        customDomain: cleanCustomDomain
      }, { merge: true });

      // Synchronize root school document for custom domain resolving & branding
      await setDoc(doc(db, 'schools', schoolId), {
        customDomain: cleanCustomDomain,
        schoolNameBn: config.schoolNameBn || '',
        schoolNameEn: config.schoolNameEn || '',
        logoUrl: config.logoUrl || ''
      }, { merge: true });

      // Synchronize website settings for WhatsApp number
      if (config.whatsappNumber !== undefined) {
        await setDoc(doc(db, 'schools', schoolId, 'settings', 'website'), {
          whatsappNumber: (config.whatsappNumber || '').trim()
        }, { merge: true });
      }

      let passwordNotice = '';
      // If admin password was modified, update Firebase Authentication credentials
      if (currentUser && config.adminPassword && config.adminPassword.trim() && config.adminPassword.trim() !== initialPassword) {
        if (config.adminPassword.trim().length < 6) {
          alert("পাসওয়ার্ড অবশ্যই কমপক্ষে ৬ অক্ষরের হতে হবে।");
          setSaving(false);
          return;
        }
        try {
          await updatePassword(currentUser, config.adminPassword.trim());
          setInitialPassword(config.adminPassword.trim());
          passwordNotice = "\n✅ এডমিন লগইন পাসওয়ার্ড সফলভাবে ফায়ারবেস অথেনটিকেশনে আপডেট হয়েছে।";
        } catch (authErr) {
          console.warn("Auth password update notice:", authErr);
          if (authErr.code === 'auth/requires-recent-login') {
            passwordNotice = "\n\n⚠️ দ্রষ্টব্য: নিরাপত্তার স্বার্থে পাসওয়ার্ড পরিবর্তনের জন্য সাম্প্রতিক লগইন আবশ্যক। অনুগ্রহ করে লগআউট করে পুনরায় লগইন করার পর পাসওয়ার্ড পরিবর্তন করুন।";
          } else {
            passwordNotice = `\n\n⚠️ পাসওয়ার্ড অথেনটিকেশনে আপডেট হয়নি: ${authErr.message}`;
          }
        }
      }

      alert("কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে!" + passwordNotice);
    } catch (error) {
      console.error("Error saving config:", error);
      alert("কনফিগারেশন সংরক্ষণে সমস্যা হয়েছে।");
    }
    setSaving(false);
  };

  const handleChange = (e) => {
    setConfig({ ...config, [e.target.name]: e.target.value });
  };

  const handleModuleToggle = (moduleKey) => {
    setConfig(prev => ({
      ...prev,
      modules: {
        ...(prev.modules || {}),
        [moduleKey]: prev.modules?.[moduleKey] === false ? true : false
      }
    }));
  };

  if (loading) {
    return (
      <div style={{ padding: '60px 20px', textAlign: 'center', color: '#64748b' }}>
        <div style={{ fontSize: '32px', marginBottom: '12px' }}>⏳</div>
        <div style={{ fontSize: '16px', fontWeight: '600' }}>স্কুল কনফিগারেশন লোড হচ্ছে...</div>
      </div>
    );
  }

  return (
    <div className={styles.configContainer}>
      
      {/* Top Action Header Bar */}
      <div className={styles.topActionBar}>
        <div className={styles.topActionLeft}>
          <div className={styles.topHeaderIcon}>⚙️</div>
          <div>
            <h1 className={styles.topHeaderTitle}>প্রতিষ্ঠান কনফিগারেশন ও সেটিংস</h1>
            <p className={styles.topHeaderSubtitle}>
              প্রতিষ্ঠান আইডি: <strong style={{ color: '#2563eb' }}>{schoolId || 'N/A'}</strong> — নাম, লোগো, স্বাক্ষর, ক্লাউড স্টোরেজ, এসএমএস ও অন্যান্য সেটিংস
            </p>
          </div>
        </div>
        <button className={styles.btnTopSave} onClick={handleSave} disabled={saving}>
          {saving ? '⏳ সংরক্ষণ হচ্ছে...' : '💾 পরিবর্তন সংরক্ষণ করুন'}
        </button>
      </div>

      {/* 1. Basic Information (Dual Language) */}
      <div className={`${styles.card} ${styles.cardBlue}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconBlue}`}>🏫</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>মৌলিক তথ্য (Basic Information - Dual Language)</h3>
            <p className={styles.cardSubtitle}>প্রতিষ্ঠানের বাংলা ও ইংরেজি নাম, ঠিকানা, স্লোগান এবং যোগাযোগের তথ্য</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>প্রতিষ্ঠানের নাম (বাংলা)</label>
            <input type="text" name="schoolNameBn" value={config.schoolNameBn} onChange={handleChange} placeholder="যেমন: ঠাকুরগাঁও মডেল স্কুল" />
          </div>
          <div className={styles.formGroup}>
            <label>School Name (English)</label>
            <input type="text" name="schoolNameEn" value={config.schoolNameEn} onChange={handleChange} placeholder="e.g. Thakurgaon Model School" />
          </div>
          <div className={styles.formGroup}>
            <label>ঠিকানা (বাংলা)</label>
            <input type="text" name="addressBn" value={config.addressBn} onChange={handleChange} placeholder="যেমন: ঠাকুরগাঁও রোড, ঠাকুরগাঁও" />
          </div>
          <div className={styles.formGroup}>
            <label>Address (English)</label>
            <input type="text" name="addressEn" value={config.addressEn} onChange={handleChange} placeholder="e.g. Thakurgaon Road, Thakurgaon" />
          </div>
          <div className={styles.formGroup}>
            <label>স্লোগান (বাংলা)</label>
            <input type="text" name="sloganBn" value={config.sloganBn} onChange={handleChange} placeholder="যেমন: একটি আধুনিক দ্বীনি শিক্ষা প্রতিষ্ঠান" />
          </div>
          <div className={styles.formGroup}>
            <label>Slogan (English)</label>
            <input type="text" name="sloganEn" value={config.sloganEn} onChange={handleChange} placeholder="e.g. A Modern Educational Institute" />
          </div>
          <div className={styles.formGroup}>
            <label>অফিসিয়াল ফোন নম্বর</label>
            <input type="text" name="phone" value={config.phone} onChange={handleChange} placeholder="017XXXXXXXX" />
          </div>
          <div className={styles.formGroup}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontWeight: 600 }}>
              <span>💬</span> অফিসিয়াল WhatsApp নম্বর
            </label>
            <input 
              type="text" 
              name="whatsappNumber" 
              value={config.whatsappNumber || ''} 
              onChange={handleChange} 
              placeholder="017XXXXXXXX বা 88017XXXXXXXX" 
            />
          </div>
          <div className={styles.formGroup}>
            <label>অফিসিয়াল ইমেইল</label>
            <input type="email" name="email" value={config.email} onChange={handleChange} placeholder="school@example.com" />
          </div>
          <div className={styles.formGroup}>
            <label>ওয়েবসাইট লিংক</label>
            <input type="text" name="website" value={config.website} onChange={handleChange} placeholder="www.example.com" />
          </div>
        </div>
      </div>

      {/* 2. Cloudinary Image Storage */}
      <div className={`${styles.card} ${styles.cardGreen}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconGreen}`}>☁️</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>ক্লাউড ইমেজ ও ফাইল স্টোরেজ (Cloudinary Image Storage)</h3>
            <p className={styles.cardSubtitle}>ছবি ও ডকুমেন্টস স্বয়ংক্রিয়ভাবে অপ্টিমাইজ হয়ে ক্লাউডে সংরক্ষিত হওয়ার কনফিগারেশন</p>
          </div>
        </div>

        {/* Active Cloud Status Banner */}
        <div className={styles.cloudStatusBanner}>
          <div className={styles.cloudStatusIcon}>⚡</div>
          <div className={styles.cloudStatusText}>
            <strong>সেন্ট্রাল ক্লাউড স্টোরেজ স্বয়ংক্রিয়ভাবে সক্রিয় আছে:</strong> আপনার প্রতিষ্ঠানের প্রতিটি ছবি ও নথি স্বয়ংক্রিয়ভাবে ব্রাউজারে উচ্চ-মানের WebP ফরম্যাটে অপ্টিমাইজ (৩০-৫০ KB) হয়ে ক্লাউডে <code>mahin_erp/{schoolId || 'school'}/...</code> ফোল্ডারে সুশৃঙ্খলভাবে সংরক্ষিত হবে। ডিফল্টভাবে এখানে কোনো সেটিংস পরিবর্তনের প্রয়োজন নেই।
          </div>
        </div>

        {/* Optional Custom Cloudinary Box */}
        <div className={styles.cloudOptionalBox}>
          <div className={styles.cloudOptionalHeader} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>💡</span>
              <strong style={{ fontSize: '13.5px' }}>নিজস্ব Cloudinary একাউন্ট ব্যবহার (ঐচ্ছিক / Optional)</strong>
            </div>
            <span style={{ 
              fontSize: '11px', 
              fontWeight: 'bold', 
              padding: '2px 8px', 
              borderRadius: '12px',
              background: config.cloudinaryCloudName ? '#dbeafe' : '#dcfce7',
              color: config.cloudinaryCloudName ? '#1e40af' : '#15803d'
            }}>
              {config.cloudinaryCloudName ? '🔵 নিজস্ব ক্লাউডিনারি সক্রিয়' : '🟢 সুপার এডমিন সেন্ট্রাল ক্লাউডিনারি সক্রিয় (ডিফল্ট)'}
            </span>
          </div>
          <p className={styles.cloudOptionalDesc} style={{ margin: '8px 0 12px', lineHeight: '1.5' }}>
            ডিফল্টভাবে সুপার এডমিনের সেন্ট্রাল ক্লাউডিনারি অ্যাকাউন্ট সক্রিয় রয়েছে। কোনো প্রতিষ্ঠান যদি সেন্ট্রাল ক্লাউডের পরিবর্তে সম্পূর্ণ নিজস্ব আলাদা Cloudinary একাউন্টে ফাইল ও ছবি সংরক্ষণ করতে চায়, তবে শুধু নিচে তাদের Cloud Name এবং Unsigned Upload Preset দিন। অন্যথায় এই ২টি ঘর ফাঁকা রাখুন (ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে সুপার এডমিনের সেন্ট্রাল স্টোরেজ চলবে)।
          </p>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Cloudinary Cloud Name (ঐচ্ছিক / নিজস্ব)</label>
              <input 
                type="text" 
                name="cloudinaryCloudName" 
                value={config.cloudinaryCloudName || ''} 
                onChange={handleChange} 
                placeholder="ফাঁকা রাখলে সুপার এডমিনের সেন্ট্রাল অ্যাকাউন্ট চলবে" 
              />
            </div>
            <div className={styles.formGroup}>
              <label>Cloudinary Unsigned Upload Preset (ঐচ্ছিক / নিজস্ব)</label>
              <input 
                type="text" 
                name="cloudinaryUploadPreset" 
                value={config.cloudinaryUploadPreset || ''} 
                onChange={handleChange} 
                placeholder="ফাঁকা রাখলে সুপার এডমিনের সেন্ট্রাল অ্যাকাউন্ট চলবে" 
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3. Signatures & Staff (Dual Language) */}
      <div className={`${styles.card} ${styles.cardPurple}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconPurple}`}>✍️</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>স্বাক্ষর ও দায়িত্বপ্রাপ্তদের তথ্য (Signatures & Staff)</h3>
            <p className={styles.cardSubtitle}>অধ্যক্ষ, প্রধান শিক্ষক ও হিসাব কর্মকর্তার নাম এবং সনদ/মার্কশিটের ডিজিটাল স্বাক্ষর লিংক</p>
          </div>
        </div>

        {/* Principal Section */}
        <div className={styles.subSection}>
          <div className={styles.subSectionTitle}>
            <span>🎓</span> <strong>অধ্যক্ষ / প্রিন্সিপাল (Principal)</strong>
          </div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>প্রিন্সিপালের নাম (বাংলা)</label>
              <input type="text" name="principalBn" value={config.principalBn} onChange={handleChange} placeholder="যেমন: মাও: মোহাম্মদ আলী" />
            </div>
            <div className={styles.formGroup}>
              <label>Principal Name (English)</label>
              <input type="text" name="principalEn" value={config.principalEn} onChange={handleChange} placeholder="e.g. Mawlana Mohammad Ali" />
            </div>
            <div className={styles.formGroup}>
              <label>প্রিন্সিপাল স্বাক্ষর ইমেজ URL</label>
              <input type="text" name="principalSign" value={config.principalSign} onChange={handleChange} placeholder="https://res.cloudinary.com/..." />
            </div>
          </div>
        </div>

        {/* Headmaster Section */}
        <div className={styles.subSection}>
          <div className={styles.subSectionTitle}>
            <span>👨‍🏫</span> <strong>প্রধান শিক্ষক / সহকারী প্রধান শিক্ষক (Headmaster)</strong>
          </div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>প্রধান শিক্ষকের নাম (বাংলা)</label>
              <input type="text" name="headmasterBn" value={config.headmasterBn} onChange={handleChange} placeholder="যেমন: তাসরিন জাহান" />
            </div>
            <div className={styles.formGroup}>
              <label>Headmaster Name (English)</label>
              <input type="text" name="headmasterEn" value={config.headmasterEn} onChange={handleChange} placeholder="e.g. Tasrin Jahan" />
            </div>
            <div className={styles.formGroup}>
              <label>প্রধান শিক্ষক স্বাক্ষর ইমেজ URL</label>
              <input type="text" name="headmasterSign" value={config.headmasterSign} onChange={handleChange} placeholder="https://res.cloudinary.com/..." />
            </div>
          </div>
        </div>

        {/* Accounts Section */}
        <div className={styles.subSection}>
          <div className={styles.subSectionTitle}>
            <span>💼</span> <strong>হিসাব কর্মকর্তা / ক্যাশিয়ার (Accounts Officer)</strong>
          </div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>হিসাব কর্মকর্তার নাম (বাংলা)</label>
              <input type="text" name="accountsBn" value={config.accountsBn} onChange={handleChange} placeholder="যেমন: তালহা জুবায়ের" />
            </div>
            <div className={styles.formGroup}>
              <label>Accounts Name (English)</label>
              <input type="text" name="accountsEn" value={config.accountsEn} onChange={handleChange} placeholder="e.g. Talha Zubayer" />
            </div>
            <div className={styles.formGroup}>
              <label>হিসাব কর্মকর্তা স্বাক্ষর ইমেজ URL</label>
              <input type="text" name="accountsSign" value={config.accountsSign} onChange={handleChange} placeholder="https://res.cloudinary.com/..." />
            </div>
          </div>
        </div>

        {/* Authority / Authorized Sign Section */}
        <div className={styles.subSection} style={{ marginBottom: 0 }}>
          <div className={styles.subSectionTitle}>
            <span>🖋️</span> <strong>কর্তৃপক্ষ / অনুমোদিত স্বাক্ষরকারী (Authorized Signatory - ID Card & Documents)</strong>
          </div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>কর্তৃপক্ষের পদবি / নাম (বাংলা)</label>
              <input type="text" name="authorityBn" value={config.authorityBn || ''} onChange={handleChange} placeholder="যেমন: সভাপতি / পরিচালক / কর্তৃপক্ষ" />
            </div>
            <div className={styles.formGroup}>
              <label>Authority Title / Name (English)</label>
              <input type="text" name="authorityEn" value={config.authorityEn || ''} onChange={handleChange} placeholder="e.g. Chairman / Director / Authority" />
            </div>
            <div className={styles.formGroup}>
              <label>কর্তৃপক্ষের স্বাক্ষর ইমেজ URL (Authority Sign URL)</label>
              <input type="text" name="authoritySign" value={config.authoritySign || ''} onChange={handleChange} placeholder="https://res.cloudinary.com/..." />
            </div>
          </div>
        </div>
      </div>

      {/* 4. Backgrounds & Logo URLs */}
      <div className={`${styles.card} ${styles.cardCyan}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconCyan}`}>🖼️</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>লোগো ও ব্যাকগ্রাউন্ড টেমপ্লেট (Backgrounds & Logo URLs)</h3>
            <p className={styles.cardSubtitle}>মার্কশিট, সার্টিফিকেট, প্রশংসাপত্র, প্রবেশপত্র ও আইডি কার্ডের ব্যাকগ্রাউন্ড ফ্রেম</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>প্রতিষ্ঠানের লোগো URL (Logo URL)</label>
            <input type="text" name="logoUrl" value={config.logoUrl} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>প্রোফাইল ইমেজ URL (Profile Image)</label>
            <input type="text" name="profileImg" value={config.profileImg || ''} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>মার্কশিট ব্যাকগ্রাউন্ড URL (Marksheet BG)</label>
            <input type="text" name="marksheetBg" value={config.marksheetBg} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>সার্টিফিকেট ব্যাকগ্রাউন্ড URL (Certificate BG)</label>
            <input type="text" name="certBg" value={config.certBg} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>প্রশংসাপত্র ব্যাকগ্রাউন্ড URL (Testimonial BG)</label>
            <input type="text" name="testBg" value={config.testBg} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>অ্যাডমিট কার্ড ব্যাকগ্রাউন্ড URL (Admit Card BG)</label>
            <input type="text" name="admitBg" value={config.admitBg} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>আইডি কার্ড ব্যাকগ্রাউন্ড URL (ID Card Front BG)</label>
            <input type="text" name="idCardBg" value={config.idCardBg} onChange={handleChange} placeholder="https://..." />
          </div>
          <div className={styles.formGroup}>
            <label>আইডি কার্ড ব্যাক সাইড ব্যাকগ্রাউন্ড URL (ID Card Back BG - ঐচ্ছিক)</label>
            <input type="text" name="idCardBackBg" value={config.idCardBackBg || ''} onChange={handleChange} placeholder="https://... (খালি রাখলে ফ্রন্ট ব্যাকগ্রাউন্ড ব্যবহৃত হবে)" />
          </div>
        </div>
      </div>

      {/* 5. SMS Gateway Setting */}
      <div className={`${styles.card} ${styles.cardAmber}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconAmber}`}>📱</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>এসএমএস গেটওয়ে সেটিংস (SMS Gateway Setting)</h3>
            <p className={styles.cardSubtitle}>উপস্থিতি, ফি কালেকশন ও নোটিশ স্বয়ংক্রিয়ভাবে অভিভাবকদের মোবাইলে পাঠানোর কনফিগারেশন</p>
          </div>
        </div>

        {/* Dynamic SMS Service Mode Indicator */}
        <div style={{
          background: (config.smsApiKey && config.smsApiKey.trim() !== '') ? '#f0fdf4' : '#eff6ff',
          border: (config.smsApiKey && config.smsApiKey.trim() !== '') ? '1.5px solid #86efac' : '1.5px solid #bfdbfe',
          borderRadius: '12px',
          padding: '14px 18px',
          marginBottom: '16px'
        }}>
          {(config.smsApiKey && config.smsApiKey.trim() !== '') ? (
            <div style={{ color: '#15803d', fontSize: '13.5px' }}>
              <div style={{ fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                🏢 সক্রিয় মোড: আপনার নিজস্ব বাল্ক এসএমএস অ্যাকাউন্ট (Client-Owned API)
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#166534', lineHeight: 1.5 }}>
                আপনার দেওয়া নিজস্ব API Key ও Sender ID ব্যবহার করে সরাসরি আপনার বাল্ক এসএমএস অ্যাকাউন্ট থেকে মেসেজ যাবে। এক্ষেত্রে প্ল্যাটফর্মের কেন্দ্রীয় কোটা ব্যালেন্সের কোনো প্রয়োজন নেই।
              </p>
            </div>
          ) : (
            <div style={{ color: '#1d4ed8', fontSize: '13.5px' }}>
              <div style={{ fontWeight: 800, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                👑 সক্রিয় মোড: প্ল্যাটফর্ম সেন্ট্রাল এসএমএস গেটওয়ে (Mahin ERP Managed SMS)
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#1e40af', lineHeight: 1.5 }}>
                নিচের API Key ঘরটি ফাঁকা রয়েছে। আপনার স্কুলের জন্য মহিন ইআরপি সেন্ট্রাল মাস্টার গেটওয়ে স্বয়ংক্রিয়ভাবে সক্রিয় রয়েছে। আপনার ক্রয়কৃত এসএমএস কোটা ব্যালেন্স থেকে অভিভাবকদের কাছে সকল স্বয়ংক্রিয় মেসেজ পাঠানো হবে।
              </p>
            </div>
          )}
        </div>

        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>SMS Gateway Partner</label>
            <select 
              name="smsGateway" 
              value={config.smsGateway || 'bulksmsbd'} 
              onChange={(e) => {
                const val = e.target.value;
                let defaultUrl = config.smsApiUrl;
                if (val === 'bulksmsbd') defaultUrl = 'https://bulksmsbd.net/api/smsapi';
                if (val === 'greenweb') defaultUrl = 'https://api.greenweb.com.bd/api.php';
                if (val === 'mimsms') defaultUrl = 'https://api.mimsms.com/api/SmsSending/Send';
                setConfig(prev => ({
                  ...prev,
                  smsGateway: val,
                  smsApiUrl: defaultUrl
                }));
              }}
            >
              <option value="bulksmsbd">BulkSMSBD (bulksmsbd.net)</option>
              <option value="greenweb">Greenweb (greenweb.com.bd)</option>
              <option value="mimsms">MimSMS (mimsms.com)</option>
              <option value="generic">কাস্টম / অন্যান্য গেটওয়ে</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label>SMS API Key / Token</label>
            <input type="text" name="smsApiKey" value={config.smsApiKey || ''} onChange={handleChange} placeholder="আপনার SMS API Key বা Token লিখুন" />
            <p style={{ fontSize: '11px', color: '#64748b', margin: '4px 0 0' }}>💡 নিজস্ব বাল্ক অ্যাকাউন্ট না থাকলে এবং সুপার এডমিন থেকে এসএমএস নিলে এই ঘরটি ফাঁকা রাখুন।</p>
          </div>
          <div className={styles.formGroup}>
            <label>Sender ID (Approved Masking / Non-Masking)</label>
            <input type="text" name="senderId" value={config.senderId} onChange={handleChange} placeholder="যেমন: 88096489050 বা APPROVED_ID" />
          </div>
          <div className={styles.formGroup}>
            <label>SMS API Endpoint URL</label>
            <input type="text" name="smsApiUrl" value={config.smsApiUrl} onChange={handleChange} placeholder="https://api.greenweb.com.bd/api.php" />
          </div>
        </div>
      </div>

      {/* 6. Payment Gateway & Mobile Banking */}
      <div className={`${styles.card} ${styles.cardIndigo}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconIndigo}`}>💳</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>পেমেন্ট গেটওয়ে ও মোবাইল ব্যাংকিং (Payment Gateway)</h3>
            <p className={styles.cardSubtitle}>অনলাইন পেমেন্ট এবং বিকাশ, নগদ ও রকেটে ফি আদায়ের কনফিগারেশন</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>অনলাইন পেমেন্ট মোড (Online Payment Mode)</label>
            <select name="onlinePaymentEnabled" value={config.onlinePaymentEnabled || 'false'} onChange={handleChange}>
              <option value="false">❌ বন্ধ (অফিসে যোগাযোগ ও সেন্ড মানি নির্দেশনা দেখাবে)</option>
              <option value="true">✅ চালু (অটোমেটিক পেমেন্ট গেটওয়ে সক্রিয়)</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label>Payment Gateway Partner</label>
            <select name="paymentGateway" value={config.paymentGateway || 'bKash'} onChange={handleChange}>
              <option value="bKash">bKash (বিকাশ মার্চেন্ট PGW)</option>
              <option value="SSLCommerz">SSLCommerz (কার্ড, বিকাশ, নগদ, রকেট)</option>
              <option value="Shurjopay">Shurjopay (সূর্যপে SPG)</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label>{config.paymentGateway === 'SSLCommerz' ? 'Store ID' : (config.paymentGateway === 'bKash' ? 'bKash App Key' : 'Merchant Username')}</label>
            <input type="text" name="storeId" value={config.storeId || ''} onChange={handleChange} placeholder="Store ID / App Key / Username" />
          </div>
          <div className={styles.formGroup}>
            <label>{config.paymentGateway === 'SSLCommerz' ? 'Store Password' : (config.paymentGateway === 'bKash' ? 'bKash App Secret' : 'Merchant Password')}</label>
            <input type="text" name="apiKey" value={config.apiKey || ''} onChange={handleChange} placeholder="Store Password / App Secret / Password" />
          </div>
          
          <div className={styles.formGroup}>
            <label>বিকাশ নম্বর (bKash Personal / Merchant)</label>
            <input type="text" name="bkashNumber" value={config.bkashNumber || ''} onChange={handleChange} placeholder="যেমন: 017XXXXXXXX (Personal)" />
          </div>
          <div className={styles.formGroup}>
            <label>নগদ নম্বর (Nagad Personal / Merchant)</label>
            <input type="text" name="nagadNumber" value={config.nagadNumber || ''} onChange={handleChange} placeholder="যেমন: 018XXXXXXXX (Personal)" />
          </div>
          <div className={styles.formGroup}>
            <label>রকেট নম্বর (Rocket Personal / Merchant)</label>
            <input type="text" name="rocketNumber" value={config.rocketNumber || ''} onChange={handleChange} placeholder="যেমন: 019XXXXXXXX" />
          </div>
          
          <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
            <label>পেমেন্ট নোটিশ (স্টুডেন্ট পোর্টালে অভিভাবকরা দেখতে পাবেন)</label>
            <textarea 
              name="paymentNotice" 
              rows={2} 
              value={config.paymentNotice || ''} 
              onChange={handleChange} 
              placeholder="এখন অনলাইন পেমেন্ট সাময়িকভাবে বন্ধ আছে, অফিসে যোগাযোগ করুন। আমাদের বিকাশ/নগদ/রকেট একাউন্ট এ সেন্ড মানি করতে পারেন।" 
            />
          </div>
          <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
            <label>পেমেন্ট নির্দেশিকা (Instructions for Parents)</label>
            <textarea 
              name="paymentInstruction" 
              rows={2} 
              value={config.paymentInstruction || ''} 
              onChange={handleChange} 
              placeholder="সেন্ড মানি করার পর রেফারেন্সে শিক্ষার্থীর রোল নং ও ইনভয়েস আইডি লিখুন এবং ট্রানজেকশন আইডিটি অফিসে জমা দিন।" 
            />
          </div>
        </div>
      </div>

      {/* 7. Customization & Modules */}
      <div className={`${styles.card} ${styles.cardPink}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconPink}`}>🎨</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>কাস্টমাইজেশন ও মডিউল সেটিংস (Customization)</h3>
            <p className={styles.cardSubtitle}>রিপোর্ট কার্ড ডিজাইন, কাস্টম ডোমেইন ও প্রতিষ্ঠানের সক্রিয় মডিউলসমূহ নির্বাচন</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>ডিফল্ট রিপোর্ট কার্ড ডিজাইন টেমপ্লেট</label>
            <select 
              name="reportCardTemplate" 
              value={config.reportCardTemplate || 'classic'} 
              onChange={handleChange}
            >
              {ALL_REPORT_TEMPLATES.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label>কাস্টম ডোমেইন (Custom Domain)</label>
            <input 
              type="text" 
              name="customDomain" 
              value={config.customDomain || ''} 
              onChange={handleChange} 
              placeholder="যেমন: school.edu.bd" 
            />
          </div>
        </div>

        {/* Enabled Report Card Templates Checklist */}
        <div style={{ marginTop: '22px', padding: '18px 20px', background: '#f8fafc', borderRadius: '12px', border: '1.5px solid #cbd5e1' }}>
          <label style={{ display: 'block', fontWeight: '800', marginBottom: '6px', color: '#0f172a', fontSize: '14px' }}>
            📜 সক্রিয় রিপোর্ট কার্ড ডিজাইন (ড্রপডাউনে যে ডিজাইনগুলো রাখতে চান টিক দিন):
          </label>
          <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 14px 0' }}>
            আপনার প্রতিষ্ঠানের সাথে সামঞ্জস্যপূর্ণ ডিজাইনগুলোতে টিক দিয়ে রাখুন। শুধুমাত্র টিক দেওয়া ডিজাইনগুলোই রিপোর্ট কার্ড পেজের ড্রপডাউনে প্রদর্শিত হবে।
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
            {ALL_REPORT_TEMPLATES.map(t => {
              const isChecked = config.enabledTemplates?.[t.id] ?? true;
              return (
                <label 
                  key={t.id} 
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '12px', 
                    padding: '12px 14px', 
                    background: isChecked ? '#f0fdf4' : '#ffffff', 
                    border: isChecked ? '1.5px solid #86efac' : '1.5px solid #cbd5e1', 
                    borderRadius: '9px', 
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <input 
                    type="checkbox" 
                    checked={isChecked} 
                    onChange={(e) => {
                      const current = config.enabledTemplates || { classic: true, modern: true, madrasa: true, creative: true, standard: true };
                      const updated = { ...current, [t.id]: e.target.checked };
                      if (!Object.values(updated).some(Boolean)) {
                        alert('কমপক্ষে একটি রিপোর্ট কার্ড ডিজাইন সক্রিয় রাখতে হবে!');
                        return;
                      }
                      setConfig(prev => ({ ...prev, enabledTemplates: updated }));
                    }} 
                    style={{ width: '18px', height: '18px', accentColor: '#166534', cursor: 'pointer' }}
                  />
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: isChecked ? '800' : '600', color: isChecked ? '#166534' : '#334155' }}>{t.name}</div>
                    <small style={{ fontSize: '11.5px', color: '#64748b' }}>{t.desc}</small>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div style={{ marginTop: '22px' }}>
          <label style={{ display: 'block', fontWeight: '800', marginBottom: '8px', color: '#0f172a', fontSize: '14px' }}>
            🧩 সক্রিয় মডিউলসমূহ (অপ্রয়োজনীয় মডিউল আনচেক করলে মেন্যুতে লুকানো থাকবে):
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            {[
              { key: 'hostel', label: '🏠 হোস্টেল ম্যানেজমেন্ট' },
              { key: 'accounts', label: '💰 হিসাব ও লেজার (Accounts)' },
              { key: 'inventory', label: '📦 ইনভেন্টরি ও সম্পদ' },
              { key: 'hr', label: '👥 শিক্ষক ও স্টাফ বেতন (HR)' },
              { key: 'homework', label: '📚 ডিজিটাল হোমওয়ার্ক' },
              { key: 'notices', label: '📢 ডিজিটাল নোটিশ বোর্ড' }
            ].map(m => (
              <label 
                key={m.key} 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '10px', 
                  padding: '12px 14px', 
                  background: config.modules?.[m.key] !== false ? '#eff6ff' : '#ffffff',
                  border: `1.5px solid ${config.modules?.[m.key] !== false ? '#93c5fd' : '#cbd5e1'}`,
                  borderRadius: '9px', 
                  cursor: 'pointer',
                  fontWeight: '700',
                  fontSize: '13.5px',
                  color: config.modules?.[m.key] !== false ? '#1e3a8a' : '#64748b',
                  transition: 'all 0.2s ease'
                }}
              >
                <input 
                  type="checkbox" 
                  checked={config.modules?.[m.key] !== false} 
                  onChange={() => handleModuleToggle(m.key)} 
                  style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: 'pointer' }}
                />
                {m.label}
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* 8. Cloud Biometric Machine Settings (ADMS / PC-Free) */}
      <div className={`${styles.card} ${styles.cardCyan}`} style={{ border: '2px solid #38bdf8' }}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconCyan}`}>☁️</div>
          <div className={styles.cardHeaderInfo}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3 className={styles.cardTitle}>ক্লাউড বায়োমেট্রিক মেশিন কানেকশন (Cloud ADMS Device Settings)</h3>
              <span style={{ fontSize: '11px', background: '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: '12px', fontWeight: '700' }}>
                ১০০% পিসি-মুক্ত (No PC Needed)
              </span>
            </div>
            <p className={styles.cardSubtitle}>স্কুলে কোনো কম্পিউটার চালু না রেখেই ZKTeco বা Stellar মেশিন থেকে সরাসরি ক্লাউডে হাজিরা ও অটো SMS</p>
          </div>
        </div>

        <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '12px', padding: '16px', marginBottom: '20px' }}>
          <h4 style={{ margin: '0 0 8px', color: '#0369a1', fontSize: '15px', fontWeight: '800' }}>
            📋 মেশিনের স্ক্রিনে ক্লাউড সার্ভার সেটিংস দিন (ZKTeco ADMS Setup):
          </h4>
          <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#334155' }}>
            মেশিনে Wi-Fi বা ল্যান কেবল কানেক্ট করে মেন্যু থেকে <code>Comm. ➔ Cloud Server Settings</code> (বা ADMS সেটিংস)-এ যান এবং নিচের মানগুলো দিন:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600', display: 'block' }}>Server Mode:</span>
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>ADMS</strong>
            </div>
            <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600', display: 'block' }}>Enable Domain Name:</span>
              <strong style={{ fontSize: '14px', color: '#059669' }}>ON (সক্রিয় করুন)</strong>
            </div>
            <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', gridColumn: 'span 2' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600', display: 'block' }}>Server Address / Domain:</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <code style={{ fontSize: '13px', color: '#0284c7', fontWeight: '700', background: '#f1f5f9', padding: '3px 8px', borderRadius: '4px', flex: 1 }}>
                  mahinerp-school.shopthakurgaon.workers.dev
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText('mahinerp-school.shopthakurgaon.workers.dev');
                    alert('✅ Server Address কপি হয়েছে!');
                  }}
                  style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer', fontWeight: '700' }}
                >
                  কপি করুন
                </button>
              </div>
            </div>
            <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600', display: 'block' }}>Server Port:</span>
              <strong style={{ fontSize: '14px', color: '#0f172a' }}>80 (SSL হলে 443)</strong>
            </div>
            <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: '600', display: 'block' }}>Enable Proxy Server:</span>
              <strong style={{ fontSize: '14px', color: '#dc2626' }}>OFF</strong>
            </div>
          </div>
        </div>

        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>মেশিনের সিরিয়াল নম্বর (Device Serial Number - SN)</label>
            <input 
              type="text" 
              name="deviceSerialNumber" 
              value={config.deviceSerialNumber || ''} 
              onChange={handleChange} 
              placeholder="যেমন: CKTL2345678 (মেশিনের পেছনের স্টিকার থেকে)" 
            />
            <small style={{ color: '#0284c7', fontSize: '11px', display: 'block', marginTop: '4px', fontWeight: '500' }}>
              🔍 মেশিনের পেছনে থাকা স্টিকার অথবা Menu ➔ System Info ➔ Device Info থেকে SN নম্বরটি এখানে দিন।
            </small>
          </div>

          <div className={styles.formGroup}>
            <label>মেশিন মডেল / ব্র্যান্ড (Device Model)</label>
            <input 
              type="text" 
              name="deviceModel" 
              value={config.deviceModel || ''} 
              onChange={handleChange} 
              placeholder="যেমন: ZKTeco SenseFace M2F-LR / MB20 / K40" 
            />
            <small style={{ color: '#64748b', fontSize: '11px', display: 'block', marginTop: '4px' }}>
              ⭐ সমর্থিত মডেল: ZKTeco SenseFace M2F-LR, MB20, MB360, K40 ADMS, Stellar FC-01
            </small>
          </div>

          <div className={styles.formGroup}>
            <label>Machine API Key (ঐচ্ছিক ব্যাকআপ কি)</label>
            <input type="text" name="machineApiKey" value={config.machineApiKey || ''} onChange={handleChange} placeholder="আপনার ইচ্ছামত সিক্রেট কি" />
            <small style={{ color: '#64748b', fontSize: '11px', display: 'block', marginTop: '4px' }}>
              🔒 অতিরিক্ত নিরাপত্তার জন্য যেকোনো গোপন কোড দিতে পারেন।
            </small>
          </div>
        </div>
      </div>

      {/* 9. Core System Options */}
      <div className={`${styles.card} ${styles.cardSlate}`}>
        <div className={styles.cardHeader}>
          <div className={`${styles.cardIconCircle} ${styles.iconSlate}`}>⚙️</div>
          <div className={styles.cardHeaderInfo}>
            <h3 className={styles.cardTitle}>সিস্টেম ও সিকিউরিটি অপশন (Core System & Security)</h3>
            <p className={styles.cardSubtitle}>মুদ্রা প্রতীক, চলতি সেশন এবং প্রধান এডমিন লগইন ক্রেডেনশিয়াল</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>মুদ্রা প্রতীক (Currency Symbol)</label>
            <input type="text" name="currency" value={config.currency} onChange={handleChange} placeholder="৳" />
          </div>
          <div className={styles.formGroup}>
            <label>চলতি শিক্ষাবর্ষ (Current Academic Session)</label>
            <input type="text" name="currentSession" value={config.currentSession} onChange={handleChange} placeholder="2026-2027" />
          </div>
          
          <div className={styles.formGroup}>
            <label>এডমিন লগইন ইমেইল (Admin Login Email)</label>
            <input type="email" name="adminEmail" value={config.adminEmail || ''} onChange={handleChange} placeholder="admin@school.com" />
          </div>
          <div className={styles.formGroup}>
            <label>এডমিন পাসওয়ার্ড (Admin Login Password)</label>
            <input type="text" name="adminPassword" value={config.adminPassword || ''} onChange={handleChange} placeholder="নতুন পাসওয়ার্ড (যেমন: 101@2026)" />
            <small style={{ color: '#2563eb', fontSize: '11px', display: 'block', marginTop: '4px', fontWeight: '500' }}>
              🔑 নতুন পাসওয়ার্ড পরিবর্তন করতে চাইলে এখানে লিখে নিচের সংরক্ষণ বাটনে চাপুন (ন্যূনতম ৬ অক্ষর)।
            </small>
          </div>
        </div>
      </div>

      {/* Bottom Large Primary Save Button */}
      <button className={styles.btnPrimary} onClick={handleSave} disabled={saving}>
        {saving ? '⏳ কনফিগারেশন সংরক্ষণ করা হচ্ছে...' : '💾 সমস্ত কনফিগারেশন সংরক্ষণ করুন'}
      </button>

    </div>
  );
};

export default SchoolClientConfig;
