import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, doc, getDoc, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { sendSMS, checkSchoolSmsStatus } from '../utils/smsHelper';
import styles from './NotificationSystem.module.css';

const NotificationSystem = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  
  const [targetType, setTargetType] = useState('student');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [classesList, setClassesList] = useState([]);
  const [targetList, setTargetList] = useState([]);
  const [selectedTargets, setSelectedTargets] = useState([]);
  const [targetSearch, setTargetSearch] = useState('');
  const [loadingList, setLoadingList] = useState(false);

  const [selectedChannel, setSelectedChannel] = useState('sms');
  const [message, setMessage] = useState('');
  const [targetsLoaded, setTargetsLoaded] = useState(false);
  
  // Config State
  const [config, setConfig] = useState({
    invoiceSmsText: '',
    presentSmsStatus: 'true',
    absentSmsStatus: 'true',
    invoiceSmsStatus: 'true',
    admissionSmsStatus: 'true',
    presentSmsText: '',
    absentSmsText: '',
    admissionSmsText: '',
    smsGateway: 'bulksmsbd',
    smsApiKey: '',
    senderId: '',
    smsApiUrl: ''
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingGateway, setSavingGateway] = useState(false);

  // SMS Quota & Status State
  const [smsStatus, setSmsStatus] = useState({
    hasOwnApiKey: false,
    ownGateway: 'bulksmsbd',
    ownSenderId: '',
    quota: 5000,
    balance: 5000,
    sentTotal: 0,
    mode: 'platform_central',
    smsDisabled: false
  });
  const [loadingStatus, setLoadingStatus] = useState(false);

  // Test SMS State
  const [testNumber, setTestNumber] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  const fetchSmsStatus = async () => {
    if (!schoolId) return;
    setLoadingStatus(true);
    try {
      const statusData = await checkSchoolSmsStatus(schoolId);
      setSmsStatus(statusData);
    } catch (err) {
      console.warn("Error fetching SMS status:", err);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (docSnap.exists()) {
          setClassesList(docSnap.data().classes || []);
        }
      } catch (err) {
        console.error("Error fetching classes:", err);
      }
    };

    const fetchConfig = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setConfig(prev => ({
            ...prev,
            ...data,
            admissionSmsStatus: data.admissionSmsStatus !== undefined ? data.admissionSmsStatus : 'true',
            admissionSmsText: data.admissionSmsText || '[Name] (ID: [ID]), অভিনন্দন! [School] এ আপনার ভর্তি সম্পন্ন হয়েছে। শ্রেণি: [Class], রোল: [Roll]। ধন্যবাদ।'
          }));
        }
      } catch (err) {
        console.error("Error fetching config:", err);
      }
    };

    if (schoolId) {
      fetchClasses();
      fetchConfig();
      fetchSmsStatus();
    }
  }, [schoolId]);

  const uniqueClasses = [...new Set(classesList.map(c => typeof c === 'string' ? c : (c.name || '')))].filter(Boolean);
  const availableSections = classesList
    .filter(c => (typeof c === 'object' && c.name === selectedClass && c.section))
    .map(c => c.section);

  const handleConfigChange = (e) => {
    const { name, value } = e.target;
    setConfig(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'global'), config, { merge: true });
      alert("✅ নোটিফিকেশন টেমপ্লেট ও সেটিংস সফলভাবে সংরক্ষিত হয়েছে!");
      fetchSmsStatus();
    } catch (error) {
      console.error(error);
      alert("❌ সেটিংস সংরক্ষণ ব্যর্থ হয়েছে: " + error.message);
    }
    setSavingConfig(false);
  };

  const handleSaveGateway = async () => {
    setSavingGateway(true);
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'global'), {
        smsGateway: config.smsGateway || 'bulksmsbd',
        smsApiKey: (config.smsApiKey || '').trim(),
        senderId: (config.senderId || '').trim(),
        smsApiUrl: (config.smsApiUrl || '').trim()
      }, { merge: true });
      alert("✅ নিজস্ব এসএমএস গেটওয়ে সেটিংস সফলভাবে সংরক্ষিত হয়েছে!");
      fetchSmsStatus();
    } catch (error) {
      console.error(error);
      alert("❌ গেটওয়ে সেটিংস সংরক্ষণে ত্রুটি: " + error.message);
    }
    setSavingGateway(false);
  };

  const handleSendTestSMS = async () => {
    if (!testNumber.trim()) {
      alert("অনুগ্রহ করে টেস্ট করার জন্য একটি মোবাইল নম্বর লিখুন!");
      return;
    }
    setSendingTest(true);
    setTestFeedback(null);
    try {
      const testMsg = `[Mahin ERP Test] আপনার স্কুলের এসএমএস গেটওয়ে সফলভাবে কাজ করছে! সময়: ${new Date().toLocaleTimeString('bn-BD')}`;
      const res = await sendSMS(schoolId, testNumber.trim(), testMsg);
      setTestFeedback(res);
      if (res.success) {
        alert(`✅ টেস্ট এসএমএস সফল হয়েছে!\nএসএমএস মোড: ${res.mode === 'client_own' ? 'স্কুল নিজস্ব গেটওয়ে (কোটা অক্ষত)' : 'সেন্ট্রাল প্ল্যাটফর্ম কোটা'}`);
        fetchSmsStatus();
      } else {
        alert(`❌ টেস্ট এসএমএস ব্যর্থ: ${res.message}`);
      }
    } catch (err) {
      setTestFeedback({ success: false, message: err.message });
      alert(`❌ ত্রুটি: ${err.message}`);
    } finally {
      setSendingTest(false);
    }
  };

  const handleInsertTag = (tag) => {
    setMessage(prev => prev + ' ' + tag);
  };

  const loadAudiencesByType = async (typeOverride = targetType) => {
    if (!schoolId) return;
    setLoadingList(true);
    setTargetsLoaded(false);
    setTargetList([]);
    setSelectedTargets([]);
    setTargetSearch('');

    try {
      const audiences = [];
      const seenKeys = new Set();

      const addAudience = (item) => {
        const cleanPhone = String(item.phone || '').trim();
        if (!cleanPhone) return;
        const dedupKey = `${item.role}_${item.regId || item.id}_${cleanPhone}`;
        if (seenKeys.has(dedupKey)) return;
        seenKeys.add(dedupKey);
        audiences.push({ ...item, phone: cleanPhone });
      };

      if (typeOverride === 'student' || typeOverride === 'all') {
        const snap = await getDocs(collection(db, 'schools', schoolId, 'students'));
        snap.forEach(d => {
          const s = d.data();
          if (typeOverride === 'student') {
            if (selectedClass && s.aClass !== selectedClass) return;
            if (selectedSection && s.aSection !== selectedSection) return;
          }
          const ph = s.aMobile || s.guardMobile || s.mobile || s.phone;
          if (ph) {
            addAudience({
              id: d.id,
              name: s.aNameEn || s.aNameBn || 'Student',
              nameBn: s.aNameBn || '',
              role: 'Student',
              details: `Class: ${s.aClass || '-'} | Roll: ${s.aRoll || '-'}`,
              phone: ph,
              regId: s.aRegId || d.id,
              class: s.aClass || '',
              roll: s.aRoll || ''
            });
          }
        });
      }

      if (typeOverride === 'teacher' || typeOverride === 'teacher_only' || typeOverride === 'all') {
        // 1. Primary HR & Payroll collection: 'staff'
        try {
          const staffSnap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
          staffSnap.forEach(d => {
            const e = d.data();
            if (e.status && String(e.status).trim().toLowerCase() === 'inactive') return;
            const roleStr = String(e.role || 'Staff').trim();
            const desigStr = String(e.designation || '').trim();
            if (typeOverride === 'teacher_only') {
              const isTeacher =
                roleStr.toLowerCase().includes('teacher') ||
                desigStr.toLowerCase().includes('teacher') ||
                desigStr.includes('শিক্ষক') ||
                roleStr.includes('শিক্ষক');
              if (!isTeacher) return;
            }
            const ph = e.phone || e.mobile || e.aMobile || '';
            if (ph) {
              addAudience({
                id: d.id,
                name: e.nameEn || e.nameBn || e.name || 'Teacher/Staff',
                nameBn: e.nameBn || '',
                role: roleStr,
                details: `${roleStr}${desigStr ? ` | ${desigStr}` : ''}${e.staffId ? ` | ${e.staffId}` : ''}`,
                phone: ph,
                regId: e.staffId || e.idCardNo || d.id,
                class: roleStr,
                roll: e.staffId || '-'
              });
            }
          });
        } catch (staffErr) {
          console.warn("Staff collection query warning:", staffErr);
        }

        // 2. Fallback legacy 'employees' collection (if any data was entered there)
        try {
          const empSnap = await getDocs(collection(db, 'schools', schoolId, 'employees'));
          empSnap.forEach(d => {
            const e = d.data();
            const roleStr = String(e.role || 'Staff').trim();
            const desigStr = String(e.designation || '').trim();
            if (typeOverride === 'teacher_only') {
              const isTeacher =
                roleStr.toLowerCase().includes('teacher') ||
                desigStr.toLowerCase().includes('teacher') ||
                desigStr.includes('শিক্ষক');
              if (!isTeacher) return;
            }
            const ph = e.phone || e.mobile || '';
            if (ph) {
              addAudience({
                id: d.id,
                name: e.nameEn || e.nameBn || e.name || 'Staff',
                nameBn: e.nameBn || '',
                role: roleStr,
                details: `Desig: ${desigStr || roleStr}`,
                phone: ph,
                regId: e.staffId || e.idCardNo || d.id,
                class: roleStr,
                roll: e.staffId || '-'
              });
            }
          });
        } catch (empErr) {
          // Safe ignore when legacy employees collection/table doesn't exist
        }
      }

      setTargetList(audiences);
      setTargetsLoaded(true);
    } catch (err) {
      console.error(err);
      alert("Failed to load targets: " + err.message);
    }
    setLoadingList(false);
  };

  const handleLoadTargets = () => loadAudiencesByType(targetType);

  const handleTargetTypeChange = (e) => {
    const nextType = e.target.value;
    setTargetType(nextType);
    if (nextType === 'teacher' || nextType === 'teacher_only') {
      loadAudiencesByType(nextType);
    } else {
      setTargetsLoaded(false);
      setTargetList([]);
      setSelectedTargets([]);
    }
  };

  const filteredTargets = targetList.filter((t) => {
    const q = targetSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (t.name || '').toLowerCase().includes(q) ||
      (t.nameBn || '').toLowerCase().includes(q) ||
      (t.phone || '').toLowerCase().includes(q) ||
      (t.details || '').toLowerCase().includes(q) ||
      (t.regId || '').toLowerCase().includes(q)
    );
  });

  const toggleSelectAll = (e) => {
    const visibleIds = filteredTargets.map(t => t.id);
    if (e.target.checked) {
      setSelectedTargets(prev => Array.from(new Set([...prev, ...visibleIds])));
    } else {
      const visSet = new Set(visibleIds);
      setSelectedTargets(prev => prev.filter(id => !visSet.has(id)));
    }
  };

  const toggleTarget = (id) => {
    setSelectedTargets(prev => 
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  };

  const handleSend = async () => {
    if (selectedTargets.length === 0) return alert("Please select at least one audience!");
    if (!message.trim()) return alert("Please write a message!");
    
    if (selectedChannel === 'sms') {
      alert(`বার্তা পাঠানো শুরু হচ্ছে... মোট প্রাপক: ${selectedTargets.length} জন`);
      let sentCount = 0;
      let failCount = 0;
      let lastErrMsg = '';

      for (const targetId of selectedTargets) {
        const target = targetList.find(t => t.id === targetId);
        if (target && target.phone) {
          let finalMessage = message
            .replace(/\[Name\]/g, target.name || '')
            .replace(/\[ID\]/g, target.regId || '')
            .replace(/\[Class\]/g, target.class || '')
            .replace(/\[Roll\]/g, target.roll || '')
            .replace(/\[School\]/g, config.schoolNameBn || config.schoolName || 'আমাদের বিদ্যালয়');

          const res = await sendSMS(schoolId, target.phone, finalMessage);
          if (res.success) {
            sentCount++;
          } else {
            failCount++;
            lastErrMsg = res.message;
          }
        }
      }

      fetchSmsStatus();

      if (failCount === 0) {
        alert(`✅ অভিনন্দন! সফলভাবে ${sentCount} জন প্রাপককে SMS পাঠানো হয়েছে।`);
      } else {
        alert(`⚠️ SMS ফলাফল:\nসফল: ${sentCount} টি\nব্যর্থ: ${failCount} টি\nসর্বশেষ কারণ: ${lastErrMsg}`);
      }
    } else {
      alert(`Sending ${selectedChannel.toUpperCase()} to ${selectedTargets.length} targets...`);
    }

    setMessage('');
    setTargetsLoaded(false);
    setSelectedTargets([]);
  };

  const usesOwnApi = !!(config.smsApiKey && config.smsApiKey.trim() !== '');

  return (
    <div className={styles.notifApp}>
      {/* Top Banner: Real-time SMS Gateway & Balance Status */}
      <div className={styles.statusCard}>
        <div className={styles.statusHeader}>
          <div>
            <h3 style={{ margin: 0, color: '#0f172a', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              📡 এসএমএস গেটওয়ে ও ব্যালেন্স স্ট্যাটাস (SMS Gateway & Live Balance)
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
              আপনার প্রতিষ্ঠানের এসএমএস সার্ভিস মোড ও বর্তমান ব্যালেন্সের রিয়েল-টাইম তথ্য
            </p>
          </div>

          <div>
            {usesOwnApi ? (
              <span className={`${styles.badge} ${styles.badgeOwn}`}>
                🏢 নিজস্ব এপিআই সক্রিয় (School Own Gateway)
              </span>
            ) : (
              <span className={`${styles.badge} ${styles.badgeCentral}`}>
                👑 প্ল্যাটফর্ম সেন্ট্রাল কোটা (Super Admin Managed)
              </span>
            )}
          </div>
        </div>

        {usesOwnApi ? (
          <div className={styles.alertSuccess} style={{ margin: '5px 0' }}>
            <strong>✅ নিজস্ব Bulk SMS একাউন্ট সক্রিয়:</strong> আপনার কনফিগার করা <b>{config.smsGateway || 'BulkSMSBD'}</b> গেটওয়ে থেকে সরাসরি SMS পাঠানো হচ্ছে। প্ল্যাটফর্মের সেন্ট্রাল কোটা থেকে কোনো মেসেজ কাটা হচ্ছে না।
          </div>
        ) : (
          <div>
            <div className={styles.balanceGrid}>
              <div className={styles.balanceBox}>
                <label>নির্ধারিত কোটা (Total Quota)</label>
                <div className={styles.num}>{smsStatus.quota.toLocaleString()} টি</div>
              </div>
              <div className={styles.balanceBox}>
                <label>ব্যবহৃত এসএমএস (Sent)</label>
                <div className={styles.num} style={{ color: '#2563eb' }}>{smsStatus.sentTotal.toLocaleString()} টি</div>
              </div>
              <div className={styles.balanceBox} style={{ background: smsStatus.balance <= 10 ? '#fef2f2' : 'white' }}>
                <label>অবশিষ্ট ব্যালেন্স (Remaining)</label>
                <div className={styles.num} style={{ color: smsStatus.balance <= 10 ? '#dc2626' : '#16a34a' }}>
                  {smsStatus.balance.toLocaleString()} টি
                </div>
              </div>
            </div>

            {smsStatus.balance <= 0 ? (
              <div className={`${styles.alertBox} ${styles.alertDanger}`}>
                ⚠️ <b>আপনার স্কুলের সেন্ট্রাল এসএমএস ব্যালেন্স শেষ হয়ে গেছে (০ টি)!</b> মেসেজ পাঠাতে সুপার এডমিনের সাথে যোগাযোগ করে রিচার্জ নিন অথবা নিচে আপনার নিজস্ব SMS API Key বসান।
              </div>
            ) : smsStatus.balance <= 20 ? (
              <div className={`${styles.alertBox} ${styles.alertWarning}`}>
                ⚠️ <b>সতর্কতা:</b> আপনার সেন্ট্রাল এসএমএস ব্যালেন্স প্রায় শেষ (অবশিষ্ট: {smsStatus.balance} টি)। দ্রুত রিচার্জ করুন।
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* PRIMARY WORKSPACE (Top Side-by-Side): Audience Selector + Message Composer */}
      <div className={styles.gridContainer} style={{ marginBottom: '20px' }}>
        {/* Left Column: Audience Selector (close to Message Composer right beside it) */}
        <div>
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>👥 অডিয়েন্স / প্রাপক নির্বাচন করুন (Audience)</h3>
            
            <div className={styles.formGroup}>
              <label>কাকে পাঠাতে চান?</label>
              <select className={styles.formControl} value={targetType} onChange={handleTargetTypeChange}>
                <option value="student">শিক্ষার্থী ও অভিভাবক (Students)</option>
                <option value="teacher_only">শুধু শিক্ষকগণ (Only Teachers)</option>
                <option value="teacher">শিক্ষক ও সকল স্টাফ (Teachers & Staff)</option>
                <option value="all">সবাইকে — শিক্ষার্থী, শিক্ষক ও স্টাফ (All)</option>
              </select>
            </div>

            {targetType === 'student' && (
              <>
                <div className={styles.formGroup}>
                  <label>ক্লাস (Class)</label>
                  <select className={styles.formControl} value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedSection(''); }}>
                    <option value="">সব ক্লাস (All Classes)</option>
                    {uniqueClasses.map((cls, idx) => <option key={idx} value={cls}>{cls}</option>)}
                  </select>
                </div>
                {availableSections.length > 0 && (
                  <div className={styles.formGroup}>
                    <label>সেকশন (Section)</label>
                    <select className={styles.formControl} value={selectedSection} onChange={e => setSelectedSection(e.target.value)}>
                      <option value="">সব সেকশন</option>
                      {availableSections.map((sec, idx) => <option key={idx} value={sec}>{sec}</option>)}
                    </select>
                  </div>
                )}
              </>
            )}

            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleLoadTargets} disabled={loadingList}>
              {loadingList ? '⏳ লোড হচ্ছে...' : '🔍 লিস্ট লোড করুন'}
            </button>

            {targetsLoaded && (
              <div style={{ marginTop: '14px' }}>
                <input
                  type="text"
                  className={styles.formControl}
                  value={targetSearch}
                  onChange={(e) => setTargetSearch(e.target.value)}
                  placeholder="নাম, আইডি, রোল বা মোবাইল দিয়ে খুঁজুন..."
                  style={{ marginBottom: '8px' }}
                />

                <div className={styles.targetList} style={{ maxHeight: '340px', overflowY: 'auto' }}>
                  <div className={styles.targetItem} style={{ background: '#e2e8f0', fontWeight: 'bold', position: 'sticky', top: 0, zIndex: 2 }}>
                    <input
                      type="checkbox"
                      id="selectAll"
                      checked={filteredTargets.length > 0 && filteredTargets.every(t => selectedTargets.includes(t.id))}
                      onChange={toggleSelectAll}
                    />
                    <label htmlFor="selectAll" style={{ margin: 0, cursor: 'pointer' }}>
                      সবাইকে সিলেক্ট করুন ({filteredTargets.length} জন | নির্বাচিত: {selectedTargets.length})
                    </label>
                  </div>
                  
                  {filteredTargets.length === 0 && (
                    <p style={{ textAlign: 'center', color: '#64748b', padding: '20px 0' }}>কোনো মোবাইল নম্বরযুক্ত ডাটা পাওয়া যায়নি!</p>
                  )}

                  {filteredTargets.map(t => (
                    <div key={t.id} className={styles.targetItem}>
                      <input type="checkbox" id={`chk_${t.id}`} checked={selectedTargets.includes(t.id)} onChange={() => toggleTarget(t.id)} />
                      <label htmlFor={`chk_${t.id}`} style={{ margin: 0, cursor: 'pointer', width: '100%' }}>
                        <b>{t.name}</b>
                        {t.nameBn && t.nameBn !== t.name ? <span style={{ color: '#475569', marginLeft: '4px' }}>({t.nameBn})</span> : null}
                        {t.role !== 'Student' ? (
                          <span style={{ fontSize: '11px', background: '#2563eb', color: 'white', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' }}>
                            {t.role}
                          </span>
                        ) : null}
                        <br/>
                        <small style={{ color: '#64748b' }}>{t.details} | 📞 {t.phone}</small>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Message Composer + Quick Templates (side-by-side with Audience) */}
        <div>
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>✉️ মেসেজ কম্পোজ করুন</h3>
            
            <div className={styles.channelSelector}>
              <button 
                className={`${styles.channelBtn} ${styles.sms} ${selectedChannel === 'sms' ? styles.active : ''}`}
                onClick={() => setSelectedChannel('sms')}
              >📱 SMS</button>
              <button 
                className={`${styles.channelBtn} ${styles.email} ${selectedChannel === 'email' ? styles.active : ''}`}
                onClick={() => setSelectedChannel('email')}
              >📧 Email</button>
            </div>

            <div className={styles.formGroup}>
              <label>Smart Variables (ক্লিক করে মেসেজে যুক্ত করুন)</label>
              <div className={styles.tagChips}>
                <span className={styles.chip} onClick={() => handleInsertTag('[Name]')}>+ [Name]</span>
                <span className={styles.chip} onClick={() => handleInsertTag('[ID]')}>+ [ID]</span>
                <span className={styles.chip} onClick={() => handleInsertTag('[Class]')}>+ [Class]</span>
                <span className={styles.chip} onClick={() => handleInsertTag('[Roll]')}>+ [Roll]</span>
                <span className={styles.chip} onClick={() => handleInsertTag('[School]')}>+ [School]</span>
              </div>
            </div>

            <div className={styles.formGroup}>
              <label>আপনার মেসেজ লিখুন</label>
              <textarea 
                className={styles.formControl} 
                rows="7" 
                placeholder="সম্মানিত অভিভাবক/শিক্ষক, [Name], জরুরি নোটিশ..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              ></textarea>
              <div style={{ textAlign: 'right', fontSize: '12px', color: '#64748b', marginTop: '5px' }}>
                <span>{message.length}</span> characters
              </div>
            </div>

            <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ fontSize: '16px', padding: '15px' }} onClick={handleSend}>
              🚀 মেসেজ পাঠান ({selectedTargets.length} জন)
            </button>
          </div>

          <div className={styles.card}>
            <h3 className={styles.cardTitle}>📋 দ্রুত মেসেজ টেমপ্লেট (Templates)</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              
              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc', position: 'relative' }}>
                <p style={{ margin: 0, fontSize: '13.5px', paddingRight: '50px' }}>
                  সম্মানিত শিক্ষক [Name], আগামীকাল সকাল ১০:০০ টায় জরুরি স্টাফ মিটিং অনুষ্ঠিত হবে। অনুগ্রহ করে উপস্থিত থাকুন।
                </p>
                <button 
                  onClick={() => setMessage('সম্মানিত শিক্ষক [Name], আগামীকাল সকাল ১০:০০ টায় জরুরি স্টাফ মিটিং অনুষ্ঠিত হবে। অনুগ্রহ করে উপস্থিত থাকুন।')}
                  style={{ position: 'absolute', top: '10px', right: '10px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px' }}
                >ব্যবহার</button>
              </div>

              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc', position: 'relative' }}>
                <p style={{ margin: 0, fontSize: '13.5px', paddingRight: '50px' }}>
                  আগামী ২২-১০-২০২৬ তারিখ থেকে বার্ষিক পরীক্ষা শুরু হবে, সকল বকেয়া ফি পরিশোধ করুন।
                </p>
                <button 
                  onClick={() => setMessage('আগামী ২২-১০-২০২৬ তারিখ থেকে বার্ষিক পরীক্ষা শুরু হবে, সকল বকেয়া ফি পরিশোধ করুন।')}
                  style={{ position: 'absolute', top: '10px', right: '10px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px' }}
                >ব্যবহার</button>
              </div>

              <div style={{ padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc', position: 'relative' }}>
                <p style={{ margin: 0, fontSize: '13.5px', paddingRight: '50px' }}>
                  সম্মানিত অভিভাবক, [Name] এর চলতি মাসের বেতন বকেয়া রয়েছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন।
                </p>
                <button 
                  onClick={() => setMessage('সম্মানিত অভিভাবক, [Name] এর চলতি মাসের বেতন বকেয়া রয়েছে। অনুগ্রহ করে দ্রুত পরিশোধ করুন।')}
                  style={{ position: 'absolute', top: '10px', right: '10px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px', padding: '5px 10px', cursor: 'pointer', fontSize: '12px' }}
                >ব্যবহার</button>
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* SETTINGS & TRIGGERS ROW (Below Messaging Workspace) */}
      <div className={styles.gridContainer}>
        {/* Left Column: Notification Templates & Automatic Triggers */}
        <div>
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>⚙️ Notification Templates & Triggers</h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '15px' }}>
              বিভিন্ন মডিউলের স্বয়ংক্রিয় মেসেজ টেমপ্লেট ও স্ট্যাটাস নির্ধারণ করুন।
            </p>

            <div className={styles.formGroup}>
              <label>Present SMS Status (উপস্থিতি মেসেজ)</label>
              <select className={styles.formControl} name="presentSmsStatus" value={config.presentSmsStatus || 'true'} onChange={handleConfigChange}>
                <option value="true">Active (চালু)</option>
                <option value="false">Inactive (বন্ধ)</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>Absent SMS Status (অনুপস্থিতি মেসেজ)</label>
              <select className={styles.formControl} name="absentSmsStatus" value={config.absentSmsStatus || 'true'} onChange={handleConfigChange}>
                <option value="true">Active (চালু)</option>
                <option value="false">Inactive (বন্ধ)</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>Student Invoice (Fee Received) SMS Status (ফি আদায় মেসেজ)</label>
              <select className={styles.formControl} name="invoiceSmsStatus" value={config.invoiceSmsStatus || 'true'} onChange={handleConfigChange}>
                <option value="true">Active (চালু)</option>
                <option value="false">Inactive (বন্ধ)</option>
              </select>
            </div>

            {/* NEW: Student Admission SMS Status */}
            <div className={styles.formGroup}>
              <label style={{ color: '#0369a1' }}>🎓 Student Admission SMS Status (শিক্ষার্থী নতুন ভর্তি মেসেজ)</label>
              <select className={styles.formControl} name="admissionSmsStatus" value={config.admissionSmsStatus || 'true'} onChange={handleConfigChange}>
                <option value="true">Active (চালু - শিক্ষার্থী ভর্তি হলেই মেসেজ যাবে)</option>
                <option value="false">Inactive (বন্ধ)</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>Present SMS Text</label>
              <input type="text" className={styles.formControl} name="presentSmsText" value={config.presentSmsText || ''} onChange={handleConfigChange} placeholder="[Name] (ID: [ID]) আজ [Time] এ স্কুলে উপস্থিত হয়েছে।" />
            </div>

            <div className={styles.formGroup}>
              <label>Absent SMS Text</label>
              <input type="text" className={styles.formControl} name="absentSmsText" value={config.absentSmsText || ''} onChange={handleConfigChange} placeholder="[Name] (ID: [ID]) আজ স্কুলে অনুপস্থিত। অনুগ্রহ করে যোগাযোগ করুন।" />
            </div>

            <div className={styles.formGroup}>
              <label>Student Invoice (Fee Received) SMS Text</label>
              <input type="text" className={styles.formControl} name="invoiceSmsText" value={config.invoiceSmsText || ''} onChange={handleConfigChange} placeholder="[Name] (ID: [ID]), আপনার ফি ৳[Amount] গ্রহণ করা হয়েছে।" />
            </div>

            {/* NEW: Student Admission SMS Text */}
            <div className={styles.formGroup}>
              <label style={{ color: '#0369a1' }}>🎓 Student Admission SMS Text (ভর্তি নিশ্চিতকরণ মেসেজ)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                name="admissionSmsText" 
                value={config.admissionSmsText || ''} 
                onChange={handleConfigChange} 
                placeholder="[Name] (ID: [ID]), অভিনন্দন! [School] এ আপনার ভর্তি সম্পন্ন হয়েছে। শ্রেণি: [Class], রোল: [Roll]। ধন্যবাদ।" 
              />
              <small style={{ color: '#64748b', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                ভেরিয়েবল ব্যবহার করুন: <code>[Name]</code>, <code>[ID]</code>, <code>[Class]</code>, <code>[Roll]</code>, <code>[School]</code>
              </small>
            </div>

            <button className={`${styles.btn} ${styles.btnPrimary}`} style={{marginTop: '10px'}} onClick={handleSaveConfig} disabled={savingConfig}>
              {savingConfig ? '⏳ সংরক্ষণ হচ্ছে...' : '💾 Save Settings (টেমপ্লেট সংরক্ষণ করুন)'}
            </button>
          </div>
        </div>

        {/* Right Column: Dedicated School Custom SMS API Key Settings */}
        <div>
          <div className={`${styles.card} ${styles.gatewayCard}`}>
            <h3 className={styles.cardTitle} style={{ color: '#047857', borderBottomColor: '#a7f3d0' }}>
              🔑 নিজস্ব এসএমএস গেটওয়ে সেটিংস (School Custom SMS API)
            </h3>
            
            <div className={styles.alertSuccess} style={{ fontSize: '13px', marginBottom: '15px' }}>
              💡 <b>নিজস্ব Bulk SMS একাউন্ট রয়েছে?</b><br/>
              যদি আপনার নিজস্ব Bulk SMS প্রোভাইডারের (BulkSMSBD, Greenweb, MimSMS ইত্যাদি) একাউন্ট থাকে, তবে নিচে আপনার API Key ও Sender ID দিন। তখন আপনার একাউন্ট থেকে সরাসরি SMS যাবে এবং প্ল্যাটফর্ম কোটা থেকে কোনো SMS কাটা হবে না।<br/>
              <b>ফাঁকা রাখলে:</b> সুপার এডমিন থেকে বরাদ্দকৃত ব্যালেন্স ব্যবহার করে সেন্ট্রাল গেটওয়ে দিয়ে SMS পাঠানো হবে।
            </div>

            <div className={styles.formGroup}>
              <label>এসএমএস গেটওয়ে প্রোভাইডার (SMS Provider)</label>
              <select className={styles.formControl} name="smsGateway" value={config.smsGateway || 'bulksmsbd'} onChange={handleConfigChange}>
                <option value="bulksmsbd">BulkSMSBD.net (সুপারিশকৃত)</option>
                <option value="greenweb">Greenweb (greenweb.com.bd)</option>
                <option value="mimsms">MimSMS (mimsms.com)</option>
                <option value="custom_http">কাস্টম HTTP API (URL ভিত্তিক)</option>
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>এসএমএস এপিআই কী (SMS API Key / Token)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                name="smsApiKey" 
                value={config.smsApiKey || ''} 
                onChange={handleConfigChange} 
                placeholder="উদাহরণ: 445167... বা আপনার API Token দিন" 
              />
              <small style={{ color: '#64748b', fontSize: '11px', display: 'block', marginTop: '3px' }}>
                সেন্ট্রাল সুপার এডমিন কোটা ব্যবহার করতে এটি ফাঁকা রাখুন।
              </small>
            </div>

            <div className={styles.formGroup}>
              <label>অনুমোদিত সেন্ডার আইডি (Sender ID / Masking - ঐচ্ছিক)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                name="senderId" 
                value={config.senderId || ''} 
                onChange={handleConfigChange} 
                placeholder="উদাহরণ: 88096... অথবা নন-মাস্কিং এর জন্য ফাঁকা রাখুন" 
              />
            </div>

            <div className={styles.formGroup}>
              <label>কাস্টম এপিআই ইউআরএল (API Endpoint URL - ঐচ্ছিক)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                name="smsApiUrl" 
                value={config.smsApiUrl || ''} 
                onChange={handleConfigChange} 
                placeholder="ডিফল্ট URL ব্যবহার করতে ফাঁকা রাখুন" 
              />
            </div>

            <button 
              className={styles.btn} 
              style={{ background: '#059669', color: 'white' }} 
              onClick={handleSaveGateway} 
              disabled={savingGateway}
            >
              {savingGateway ? '⏳ সংরক্ষণ হচ্ছে...' : '💾 সেভ করুন (Save SMS Gateway)'}
            </button>

            {/* Instant SMS Testing Tool */}
            <div className={styles.testSmsBox}>
              <h4 style={{ margin: '0 0 5px 0', fontSize: '14px', color: '#1e293b' }}>
                🧪 ইনস্ট্যান্ট টেস্ট এসএমএস (Test SMS Dispatch)
              </h4>
              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                আপনার সেভ করা সেটিংস দিয়ে একটি টেস্ট মেসেজ পাঠিয়ে এখনই যাচাই করুন।
              </p>
              
              <div className={styles.testRow}>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={testNumber} 
                  onChange={(e) => setTestNumber(e.target.value)} 
                  placeholder="মোবাইল নম্বর (যেমন 01700000000)" 
                />
                <button 
                  className={styles.btnTest} 
                  onClick={handleSendTestSMS} 
                  disabled={sendingTest}
                >
                  {sendingTest ? '⏳ যাচ্ছে...' : '🚀 টেস্ট SMS পাঠান'}
                </button>
              </div>

              {testFeedback && (
                <div className={`${styles.alertBox} ${testFeedback.success ? styles.alertSuccess : styles.alertDanger}`}>
                  {testFeedback.success ? '✅ টেস্ট এসএমএস সফল হয়েছে!' : `❌ ব্যর্থ: ${testFeedback.message}`}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationSystem;
