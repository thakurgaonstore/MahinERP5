import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, deleteDoc, query, orderBy, where, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import styles from './NoticeManager.module.css';
import { 
  MdCampaign, 
  MdMail, 
  MdSend, 
  MdDelete, 
  MdPeople, 
  MdSchool, 
  MdNotificationsActive,
  MdOutlineCheckCircle,
  MdAttachFile,
  MdImage,
  MdPictureAsPdf,
  MdClose,
  MdPrint,
  MdCloudUpload
} from 'react-icons/md';
import { FaFilePdf, FaDownload } from 'react-icons/fa';
import { uploadImageSmart } from '../utils/imageUploadHelper';
import { printOfficialNotice, getNoticeBadgeTitle } from '../utils/printNoticeHelper';

const NoticeManager = () => {
  const { userProfile, currentUser } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('notices'); // 'notices' or 'messages'
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  // Broadcast Notice Form State
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    target: 'students', // 'students', 'teachers', 'all'
    category: 'সাধারণ',
    content: ''
  });
  const [noticesList, setNoticesList] = useState([]);

  // Attachment state for Notice
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState('');
  const [attachmentType, setAttachmentType] = useState('');
  const [schoolInfo, setSchoolInfo] = useState({});

  // Direct Message Form State
  const [msgForm, setMsgForm] = useState({
    recipientType: 'student', // 'student' or 'teacher'
    classFilter: '',
    selectedRecipient: null,
    title: '',
    message: ''
  });
  const [studentsList, setStudentsList] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [classesList, setClassesList] = useState([]);
  const [sentMessages, setSentMessages] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');

  useEffect(() => {
    if (schoolId) {
      fetchClasses();
      fetchNotices();
      fetchSentMessages();
      fetchStudentsAndStaff();
      fetchSchoolInfo();
    }
  }, [schoolId]);

  const fetchSchoolInfo = async () => {
    try {
      let rootObj = {};
      try {
        const rootSnap = await getDoc(doc(db, 'schools', schoolId));
        if (rootSnap.exists()) rootObj = rootSnap.data();
      } catch (e) {}

      let globObj = {};
      try {
        const globSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (globSnap.exists()) globObj = globSnap.data();
      } catch (e) {}

      setSchoolInfo({
        nameBn: globObj.schoolNameBn || rootObj.schoolNameBn || '',
        nameEn: globObj.schoolNameEn || rootObj.schoolNameEn || '',
        logoUrl: globObj.logoUrl || rootObj.logoUrl || '',
        eiin: globObj.eiin || '',
        schoolCode: globObj.schoolCode || '',
        address: globObj.addressBn || rootObj.address || '',
        phone: globObj.phone || '',
        email: globObj.email || ''
      });
    } catch (e) {
      console.warn("Could not fetch school info:", e);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert("ফাইল সাইজ ১৫MB এর কম হতে হবে।");
      return;
    }

    const isImg = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImg && !isPdf) {
      alert("শুধুমাত্র ছবি (JPG, PNG, WebP) অথবা পিডিএফ (PDF) ফাইল আপলোড করা যাবে।");
      return;
    }

    setAttachmentFile(file);
    setAttachmentType(isImg ? 'image' : 'pdf');

    if (isImg) {
      const reader = new FileReader();
      reader.onload = (ev) => setAttachmentPreview(ev.target.result);
      reader.readAsDataURL(file);
    } else {
      setAttachmentPreview('');
    }
  };

  const handleRemoveAttachment = () => {
    setAttachmentFile(null);
    setAttachmentPreview('');
    setAttachmentType('');
  };

  const fetchClasses = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'settings', 'academic'));
      if (!snap.empty) {
        setClassesList(snap.docs[0].data()?.classes || []);
      }
    } catch (e) {
      // Fallback: fetch academic settings directly
      try {
        const { getDoc } = await import('firebase/firestore');
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (docSnap.exists()) {
          setClassesList(docSnap.data()?.classes || []);
        }
      } catch (err) {
        console.error("Error fetching classes:", err);
      }
    }
  };

  const fetchNotices = async () => {
    setFetching(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'notices'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setNoticesList(list);
    } catch (e) {
      console.error("Error fetching notices:", e);
    }
    setFetching(false);
  };

  const fetchSentMessages = async () => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'direct_messages'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setSentMessages(list);
    } catch (e) {
      console.error("Error fetching direct messages:", e);
    }
  };

  const fetchStudentsAndStaff = async () => {
    try {
      // Fetch students
      const sSnap = await getDocs(collection(db, 'schools', schoolId, 'students'));
      const sList = [];
      sSnap.forEach(d => sList.push({ id: d.id, ...d.data() }));
      setStudentsList(sList);

      // Fetch staff
      const stSnap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
      const stList = [];
      stSnap.forEach(d => stList.push({ id: d.id, ...d.data() }));
      setStaffList(stList);
    } catch (e) {
      console.error("Error fetching students/staff:", e);
    }
  };

  // Submit Broadcast Notice
  const handlePublishNotice = async (e) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.content.trim()) {
      return alert("অনুগ্রহ করে নোটিশের শিরোনাম ও বিস্তারিত লিখুন!");
    }

    setLoading(true);
    try {
      let attachmentUrl = '';
      let savedAttachmentType = '';
      let savedAttachmentName = '';
      let savedPublicId = '';
      let savedProvider = '';

      if (attachmentFile) {
        const upRes = await uploadImageSmart(attachmentFile, {
          schoolId,
          folder: 'notices',
          fileName: `notice_${Date.now()}`
        });

        if (upRes.success && upRes.url) {
          attachmentUrl = upRes.url;
          savedAttachmentType = attachmentType || (attachmentFile.type.startsWith('image/') ? 'image' : 'pdf');
          savedAttachmentName = attachmentFile.name;
          savedPublicId = upRes.publicId || '';
          savedProvider = upRes.provider || 'cloudinary';
        } else {
          alert("❌ ফাইল আপলোড ব্যর্থ হয়েছে: " + (upRes.error || 'সমস্যা দেখা দিয়েছে'));
          setLoading(false);
          return;
        }
      }

      const todayStr = new Date().toLocaleDateString('bn-BD', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const newNotice = {
        title: noticeForm.title.trim(),
        target: noticeForm.target,
        category: noticeForm.category,
        content: noticeForm.content.trim(),
        date: todayStr,
        createdAt: Date.now(),
        author: currentUser?.email || 'School Admin',
        ...(attachmentUrl ? {
          attachmentUrl,
          attachmentType: savedAttachmentType,
          attachmentName: savedAttachmentName,
          attachmentPublicId: savedPublicId,
          attachmentProvider: savedProvider
        } : {})
      };

      await addDoc(collection(db, 'schools', schoolId, 'notices'), newNotice);
      alert("✅ নোটিশ সফলভাবে প্রকাশ করা হয়েছে!");
      setNoticeForm({
        title: '',
        target: 'students',
        category: 'সাধারণ',
        content: ''
      });
      handleRemoveAttachment();
      fetchNotices();
    } catch (err) {
      console.error(err);
      alert("❌ নোটিশ প্রকাশ করতে ব্যর্থ হয়েছে।");
    }
    setLoading(false);
  };

  const handleDeleteNotice = async (noticeOrId) => {
    const id = typeof noticeOrId === 'object' ? noticeOrId.id : noticeOrId;
    const targetNotice = typeof noticeOrId === 'object' ? noticeOrId : noticesList.find(n => n.id === id);

    const hasAttachment = targetNotice?.attachmentUrl;
    const confirmMsg = hasAttachment
      ? `আপনি কি নিশ্চিতভাবে এই নোটিশটি ডিলিট করতে চান?\n\n(নোটিশটি এবং এর সাথে সংযুক্ত ${targetNotice?.attachmentType === 'pdf' ? 'পিডিএফ (PDF)' : 'ছবি'} ফাইল সম্পূর্ণভাবে ডাটাবেস থেকে মুছে ফেলা হবে।)`
      : "আপনি কি নিশ্চিতভাবে এই নোটিশটি ডিলিট করতে চান?";

    if (!window.confirm(confirmMsg)) return;

    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'notices', id));
      setNoticesList(prev => prev.filter(n => n.id !== id));
      alert("✅ নোটিশটি এবং এর সকল রেকর্ড ডাটাবেস থেকে সম্পূর্ণ ডিলিট করা হয়েছে।");
    } catch (e) {
      console.error(e);
      alert("❌ নোটিশ ডিলিট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।");
    }
  };

  // Submit Direct Message
  const handleSendDirectMessage = async (e) => {
    e.preventDefault();
    if (!msgForm.selectedRecipient) {
      return alert("অনুগ্রহ করে একজন প্রাপক নির্বাচন করুন!");
    }
    if (!msgForm.title.trim() || !msgForm.message.trim()) {
      return alert("বার্তা বিষয় এবং বিস্তারিত লিখুন!");
    }

    setLoading(true);
    try {
      const todayStr = new Date().toLocaleString('bn-BD', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });

      const recipient = msgForm.selectedRecipient;
      const directMsg = {
        recipientType: msgForm.recipientType,
        recipientId: recipient.id,
        recipientName: recipient.aNameEn || recipient.nameEn || recipient.name || 'User',
        recipientRegId: recipient.aRegId || recipient.idCardNo || '',
        recipientClass: recipient.aClass || '',
        recipientRoll: recipient.aRoll || '',
        recipientPhone: recipient.aMobile || recipient.phone || '',
        title: msgForm.title.trim(),
        message: msgForm.message.trim(),
        date: todayStr,
        createdAt: Date.now(),
        read: false,
        sender: 'School Admin'
      };

      await addDoc(collection(db, 'schools', schoolId, 'direct_messages'), directMsg);
      alert(`✅ ${directMsg.recipientName}-এর ইনবক্সে বার্তা পাঠানো হয়েছে!`);

      setMsgForm({
        recipientType: 'student',
        classFilter: '',
        selectedRecipient: null,
        title: '',
        message: ''
      });
      setStudentSearch('');
      fetchSentMessages();
    } catch (err) {
      console.error(err);
      alert("❌ বার্তা পাঠাতে সমস্যা হয়েছে।");
    }
    setLoading(false);
  };

  const handleDeleteMessage = async (id) => {
    if (!window.confirm("আপনি কি নিশ্চিতভাবে এই বার্তাটি ডিলিট করতে চান?")) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'direct_messages', id));
      setSentMessages(prev => prev.filter(m => m.id !== id));
      alert("বার্তা ডিলিট করা হয়েছে।");
    } catch (e) {
      console.error(e);
      alert("ডিলিট করতে সমস্যা হয়েছে।");
    }
  };

  // Filter students by class and search
  const filteredStudents = studentsList.filter(s => {
    if (msgForm.classFilter && s.aClass !== msgForm.classFilter) return false;
    if (studentSearch.trim()) {
      const q = studentSearch.toLowerCase().trim();
      const nEn = (s.aNameEn || '').toLowerCase();
      const nBn = (s.aNameBn || '').toLowerCase();
      const roll = (s.aRoll || '').toString();
      const reg = (s.aRegId || '').toLowerCase();
      const mob = (s.aMobile || '').toString();
      return nEn.includes(q) || nBn.includes(q) || roll.includes(q) || reg.includes(q) || mob.includes(q);
    }
    return true;
  });

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>
          <MdCampaign style={{ color: '#2563eb', fontSize: '32px' }} />
          নোটিশ বোর্ড ও বার্তা ব্যবস্থাপনা
        </h1>
        <p className={styles.subtitle}>
          সকল শিক্ষার্থী বা শিক্ষকগণের নোটিশবোর্ডে ঘোষণা দিন এবং শিক্ষার্থীদের ব্যক্তিগত ইনবক্সে মেসেজ পাঠান।
        </p>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'notices' ? styles.active : ''}`}
          onClick={() => setActiveTab('notices')}
        >
          <MdCampaign /> সার্বজনীন নোটিশ বোর্ড ({noticesList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'messages' ? styles.active : ''}`}
          onClick={() => setActiveTab('messages')}
        >
          <MdMail /> ব্যক্তিগত ইনবক্স বার্তা ({sentMessages.length})
        </button>
      </div>

      {/* TAB 1: BROADCAST NOTICES */}
      {activeTab === 'notices' && (
        <div className={styles.grid}>
          {/* Create Notice Form */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>📢 নতুন নোটিশ প্রকাশ করুন</h3>
            <form onSubmit={handlePublishNotice}>
              <div className={styles.formGroup}>
                <label>নোটিশের শিরোনাম *</label>
                <input 
                  type="text"
                  className={styles.formControl}
                  placeholder="যেমন: পবিত্র রমজান উপলক্ষে ছুটি"
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>কাদের জন্য নোটিশ? *</label>
                <select 
                  className={styles.formControl}
                  value={noticeForm.target}
                  onChange={(e) => setNoticeForm({ ...noticeForm, target: e.target.value })}
                >
                  <option value="students">🎓 শুধুমাত্র শিক্ষার্থীদের জন্য (Student Portal)</option>
                  <option value="teachers">👨‍🏫 শুধুমাত্র শিক্ষক ও স্টাফদের জন্য</option>
                  <option value="all">🌐 সবার জন্য (সকল শিক্ষার্থী ও শিক্ষক)</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>ক্যাটেগরি</label>
                <select 
                  className={styles.formControl}
                  value={noticeForm.category}
                  onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}
                >
                  <option value="সাধারণ">সাধারণ নোটিশ</option>
                  <option value="ছুটি">ছুটি সংক্রান্ত</option>
                  <option value="পরীক্ষা">পরীক্ষা সংক্রান্ত</option>
                  <option value="ফি সংক্রান্ত">ফি ও বকেয়া সংক্রান্ত</option>
                  <option value="জরুরি">জরুরি ঘোষণা</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>বিস্তারিত নোটিশ *</label>
                <textarea 
                  className={styles.formControl}
                  placeholder="নোটিশের সম্পূর্ণ বিবরণ এখানে লিখুন..."
                  value={noticeForm.content}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
                  rows="5"
                  required
                ></textarea>
              </div>

              {/* Attachment File Input (Image / PDF) */}
              <div className={styles.formGroup}>
                <label>সংযুক্ত ফাইল (ছবি অথবা পিডিএফ - ঐচ্ছিক)</label>
                <div style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '12px',
                  padding: '16px',
                  textAlign: 'center',
                  background: '#f8fafc',
                  transition: 'all 0.2s'
                }}>
                  {attachmentFile ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: '#ffffff', padding: '10px 14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                        {attachmentType === 'image' ? (
                          attachmentPreview ? (
                            <img src={attachmentPreview} alt="Preview" style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                          ) : (
                            <MdImage style={{ fontSize: '28px', color: '#0284c7' }} />
                          )
                        ) : (
                          <FaFilePdf style={{ fontSize: '28px', color: '#ef4444' }} />
                        )}
                        <div style={{ textAlign: 'left', overflow: 'hidden' }}>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '240px' }}>
                            {attachmentFile.name}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {(attachmentFile.size / 1024).toFixed(1)} KB • {attachmentType === 'image' ? 'ছবি' : 'পিডিএফ ডকুমেন্ট'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveAttachment}
                        style={{ background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}
                        title="ফাইল মুছে ফেলুন"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#ffffff', border: '1px solid #cbd5e1', padding: '8px 18px', borderRadius: '8px', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                        <MdCloudUpload style={{ fontSize: '20px', color: '#0284c7' }} /> ফাইল নির্বাচন করুন (ছবি / PDF)
                        <input 
                          type="file" 
                          accept="image/*,.pdf,application/pdf" 
                          style={{ display: 'none' }}
                          onChange={handleFileSelect}
                        />
                      </label>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>
                        PNG, JPG, WebP অথবা PDF ফাইল (সর্বোচ্চ ১৫MB)
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <button type="submit" className={styles.btnPrimary} disabled={loading}>
                <MdSend /> {loading ? 'প্রকাশ হচ্ছে...' : 'নোটিশ প্রকাশ করুন'}
              </button>
            </form>
          </div>

          {/* Notices List */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>📋 প্রকাশিত সকল নোটিশ</h3>
            {fetching ? (
              <p style={{ color: '#64748b' }}>লোড হচ্ছে...</p>
            ) : noticesList.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>📭</div>
                <p>এখনও কোনো নোটিশ প্রকাশ করা হয়নি।</p>
              </div>
            ) : (
              noticesList.map(n => (
                <div key={n.id} className={styles.itemCard}>
                  <div className={styles.itemHeader}>
                    <div>
                      <h4 className={styles.itemTitle}>{n.title}</h4>
                      <div className={styles.itemMeta}>
                        <span>📅 {n.date || 'আজকে'}</span>
                        <span className={`${styles.badge} ${
                          n.target === 'students' ? styles.badgeStudents : 
                          n.target === 'teachers' ? styles.badgeTeachers : styles.badgeAll
                        }`}>
                          {n.target === 'students' ? 'শিক্ষার্থী' : n.target === 'teachers' ? 'শিক্ষক' : 'সকলের জন্য'}
                        </span>
                        <span className={`${styles.badge} ${n.category === 'জরুরি' ? styles.badgeUrgent : styles.badgeGeneral}`}>
                          {getNoticeBadgeTitle(n.category)}
                        </span>
                        {n.attachmentUrl && (
                          <span style={{ fontSize: '11px', background: '#e0f2fe', color: '#0284c7', padding: '2px 8px', borderRadius: '10px', fontWeight: 600 }}>
                            {n.attachmentType === 'pdf' || (n.attachmentUrl && n.attachmentUrl.toLowerCase().includes('.pdf')) ? 'পিডিএফ সংযুক্ত' : 'ছবি সংযুক্ত'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={styles.itemBody}>{n.content}</div>

                  {/* Attachment in Notice Card */}
                  {n.attachmentUrl && (
                    <div style={{ marginTop: '10px', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                        {n.attachmentType === 'image' || (!n.attachmentType && !n.attachmentUrl.toLowerCase().includes('.pdf')) ? (
                          <>
                            <MdImage style={{ fontSize: '22px', color: '#0284c7' }} />
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>সংযুক্ত ছবি</span>
                          </>
                        ) : (
                          <>
                            <FaFilePdf style={{ fontSize: '22px', color: '#ef4444' }} />
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>{n.attachmentName || 'সংযুক্ত পিডিএফ ডকুমেন্ট'}</span>
                          </>
                        )}
                      </div>
                      <a 
                        href={n.attachmentUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        style={{ fontSize: '12px', color: '#0284c7', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <FaDownload /> ওপেন / ডাউনলোড
                      </a>
                    </div>
                  )}

                  <div className={styles.itemActions}>
                    <button 
                      type="button" 
                      onClick={() => printOfficialNotice({ notice: n, schoolInfo })} 
                      style={{ background: '#e0f2fe', color: '#0369a1', border: 'none', padding: '6px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                      title="অফিশিয়াল প্যাডে নোটিশ প্রিন্ট করুন"
                    >
                      <MdPrint /> প্রিন্ট নোটিশ
                    </button>
                    <button onClick={() => handleDeleteNotice(n)} className={styles.btnDelete}>
                      <MdDelete /> ডিলিট করুন
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DIRECT MESSAGES */}
      {activeTab === 'messages' && (
        <div className={styles.grid}>
          {/* Send Message Form */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>📩 ব্যক্তিগত বার্তা পাঠান</h3>
            <form onSubmit={handleSendDirectMessage}>
              <div className={styles.formGroup}>
                <label>প্রাপকের ধরন *</label>
                <select 
                  className={styles.formControl}
                  value={msgForm.recipientType}
                  onChange={(e) => {
                    setMsgForm({ 
                      ...msgForm, 
                      recipientType: e.target.value,
                      selectedRecipient: null 
                    });
                  }}
                >
                  <option value="student">🎓 নির্দিষ্ট শিক্ষার্থী (Student Inbox)</option>
                  <option value="teacher">👨‍🏫 নির্দিষ্ট শিক্ষক/স্টাফ</option>
                </select>
              </div>

              {/* Student Selection */}
              {msgForm.recipientType === 'student' && (
                <>
                  <div className={styles.formGroup}>
                    <label>ক্লাস ফিল্টার (ঐচ্ছিক)</label>
                    <select 
                      className={styles.formControl}
                      value={msgForm.classFilter}
                      onChange={(e) => setMsgForm({ ...msgForm, classFilter: e.target.value })}
                    >
                      <option value="">সকল ক্লাস</option>
                      {classesList.map((c, i) => (
                        <option key={i} value={c.name || c}>{c.name || c}</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>শিক্ষার্থী খুঁজুন ও সিলেক্ট করুন *</label>
                    <input 
                      type="text"
                      className={styles.formControl}
                      placeholder="নাম, রোল, আইডি বা মোবাইল লিখুন..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                    />
                    
                    {/* Search Results Picker */}
                    <div className={styles.studentSearchResult}>
                      {filteredStudents.length === 0 ? (
                        <div style={{ padding: '10px', color: '#94a3b8', fontSize: '13px' }}>কোনো শিক্ষার্থী পাওয়া যায়নি</div>
                      ) : (
                        filteredStudents.slice(0, 30).map(s => {
                          const isSel = msgForm.selectedRecipient?.id === s.id;
                          return (
                            <div 
                              key={s.id} 
                              className={`${styles.studentOption} ${isSel ? styles.selected : ''}`}
                              onClick={() => setMsgForm({ ...msgForm, selectedRecipient: s })}
                            >
                              <span>
                                {isSel ? '✅ ' : '👤 '}
                                <strong>{s.aNameEn}</strong> {s.aNameBn ? `(${s.aNameBn})` : ''} - শ্রেণি: {s.aClass} (রোল: {s.aRoll})
                              </span>
                              <span style={{ color: '#64748b' }}>{s.aRegId || s.aMobile}</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Teacher Selection */}
              {msgForm.recipientType === 'teacher' && (
                <div className={styles.formGroup}>
                  <label>শিক্ষক/স্টাফ নির্বাচন করুন *</label>
                  <select 
                    className={styles.formControl}
                    value={msgForm.selectedRecipient?.id || ''}
                    onChange={(e) => {
                      const t = staffList.find(item => item.id === e.target.value);
                      setMsgForm({ ...msgForm, selectedRecipient: t || null });
                    }}
                    required
                  >
                    <option value="">শিক্ষক/স্টাফ নির্বাচন করুন</option>
                    {staffList.map(st => (
                      <option key={st.id} value={st.id}>
                        {st.nameEn || st.name} ({st.designation || 'Staff'}) - {st.phone}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Selected Target Display */}
              {msgForm.selectedRecipient && (
                <div style={{
                  padding: '10px 14px',
                  background: '#dbeafe',
                  borderRadius: '10px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  color: '#1e40af',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <MdOutlineCheckCircle style={{ fontSize: '18px' }} />
                  <span>
                    নির্বাচিত: <strong>{msgForm.selectedRecipient.aNameEn || msgForm.selectedRecipient.nameEn || msgForm.selectedRecipient.name}</strong> 
                    {msgForm.selectedRecipient.aRoll ? ` (রোল: ${msgForm.selectedRecipient.aRoll}, শ্রেণি: ${msgForm.selectedRecipient.aClass})` : ''}
                  </span>
                </div>
              )}

              <div className={styles.formGroup}>
                <label>বার্তার বিষয় (Subject) *</label>
                <input 
                  type="text"
                  className={styles.formControl}
                  placeholder="যেমন: জরুরি বকেয়া ফি পরিশোধের নোটিশ"
                  value={msgForm.title}
                  onChange={(e) => setMsgForm({ ...msgForm, title: e.target.value })}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>বার্তার বিবরণ (Message) *</label>
                <textarea 
                  className={styles.formControl}
                  placeholder="শিক্ষার্থীর জন্য আপনার ব্যক্তিগত নির্দেশনা বা বার্তা লিখুন..."
                  value={msgForm.message}
                  onChange={(e) => setMsgForm({ ...msgForm, message: e.target.value })}
                  rows="4"
                  required
                ></textarea>
              </div>

              <button type="submit" className={styles.btnPrimary} disabled={loading || !msgForm.selectedRecipient}>
                <MdSend /> {loading ? 'পাঠানো হচ্ছে...' : 'ইনবক্সে বার্তা পাঠান'}
              </button>
            </form>
          </div>

          {/* Sent Messages History */}
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>📤 প্রেরিত বার্তার ইতিহাস</h3>
            {sentMessages.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>✉️</div>
                <p>এখনও কোনো ব্যক্তিগত বার্তা পাঠানো হয়নি।</p>
              </div>
            ) : (
              sentMessages.map(m => (
                <div key={m.id} className={styles.itemCard}>
                  <div className={styles.itemHeader}>
                    <div>
                      <h4 className={styles.itemTitle}>{m.title}</h4>
                      <div className={styles.itemMeta}>
                        <span>👤 প্রাপক: <strong>{m.recipientName}</strong></span>
                        {m.recipientClass && <span>(শ্রেণি: {m.recipientClass}, রোল: {m.recipientRoll})</span>}
                        <span>📅 {m.date}</span>
                      </div>
                    </div>
                  </div>
                  <div className={styles.itemBody}>{m.message}</div>
                  <div className={styles.itemActions}>
                    <button onClick={() => handleDeleteMessage(m.id)} className={styles.btnDelete}>
                      <MdDelete /> ডিলিট করুন
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NoticeManager;
