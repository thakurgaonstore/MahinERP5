import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp, 
  collection, 
  query, 
  where, 
  getDocs, 
  deleteDoc,
  limit
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import styles from './HomeworkManager.module.css';

// React Icons
import { 
  MdEdit, 
  MdPrint, 
  MdMenuBook, 
  MdAdd, 
  MdContentCopy, 
  MdClear, 
  MdCheckCircle, 
  MdSchool, 
  MdCalendarToday, 
  MdClass, 
  MdLayers,
  MdArrowForward,
  MdSave
} from 'react-icons/md';

// Helper to get day name in Bengali
const getDayNameBn = (dateString) => {
  if (!dateString) return '';
  const days = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const date = new Date(dateString);
  return days[date.getDay()] || '';
};

// Helper to format date to DD-MM-YYYY in Bengali / English
const formatDateBn = (dateString) => {
  if (!dateString) return '';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateString;
};

const HomeworkManager = () => {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' or 'print'
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('All Sections');
  
  const [homeworkData, setHomeworkData] = useState({});
  const [customSubjects, setCustomSubjects] = useState([]);
  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [showAddSubject, setShowAddSubject] = useState(false);
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');
  
  // Dynamic Academic Data
  const [academicClasses, setAcademicClasses] = useState([]);
  const [academicSubjects, setAcademicSubjects] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState({});
  const [loadingAcademic, setLoadingAcademic] = useState(true);

  // Fetch Academic Settings & Classes dynamically
  useEffect(() => {
    const fetchAcademicSettings = async () => {
      if (!schoolId) return;
      setLoadingAcademic(true);
      try {
        // 1. Fetch School Global info for Printing header
        try {
          const sDoc = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
          if (sDoc.exists()) setSchoolInfo(sDoc.data());
        } catch (e) {}

        // 2. Fetch Classes from settings/academic
        let dynamicClassList = [];
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (Array.isArray(data.classes)) {
            dynamicClassList = [...data.classes];
          }
        }
        
        // 3. Fallback: only if no classes in settings/academic, inspect registered students
        if (dynamicClassList.length === 0) {
          try {
            const stdSnap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(200)));
            const studentClasses = new Set();
            stdSnap.forEach(d => {
              const st = d.data();
              if (st.aClass) studentClasses.add(st.aClass.trim());
              if (st.className) studentClasses.add(st.className.trim());
            });
            studentClasses.forEach(cName => {
              if (!dynamicClassList.some(c => (typeof c === 'string' ? c : c.name) === cName)) {
                dynamicClassList.push({ id: `std_${cName}`, name: cName, section: 'A' });
              }
            });
          } catch (err) {
            console.warn("Could not check student classes:", err);
          }
        }

        setAcademicClasses(dynamicClassList);
        
        // 4. Fetch Subjects
        const q = collection(db, 'schools', schoolId, 'subjects');
        const snap = await getDocs(q);
        const list = [];
        snap.forEach(d => list.push(d.data()));
        setAcademicSubjects(list);
      } catch (error) {
        console.error("Error fetching academic settings/subjects:", error);
      } finally {
        setLoadingAcademic(false);
      }
    };

    const cleanupOldHomeworks = async () => {
      try {
        if (!schoolId) return;
        const today = new Date();
        const cutoff = new Date(today);
        cutoff.setDate(cutoff.getDate() - 7); // keep 7 days
        const cutoffStr = cutoff.toISOString().split('T')[0];

        const q = query(collection(db, 'schools', schoolId, 'homeworks'), where('date', '<', cutoffStr));
        const snap = await getDocs(q);
        
        const toDelete = [];
        snap.forEach(d => toDelete.push(d.id));
        for (const id of toDelete) {
          await deleteDoc(doc(db, 'schools', schoolId, 'homeworks', id));
        }
      } catch (error) {
        console.error("Error cleaning up old homeworks:", error);
      }
    };

    fetchAcademicSettings();
    cleanupOldHomeworks();
  }, [schoolId]);

  // Fetch homework when Date, Class, or Section changes
  useEffect(() => {
    if (selectedClass && date) {
      fetchHomework(date, selectedClass, selectedSection);
    } else {
      setHomeworkData({});
      setCustomSubjects([]);
    }
  }, [date, selectedClass, selectedSection]);

  const fetchHomework = async (d, cls, sec) => {
    setIsLoading(true);
    setSaveStatus('');
    try {
      const cleanSec = (sec || 'All Sections').replace(/\s+/g, '_');
      const docId = `${d}_${cls}_${cleanSec}`;
      const docRef = doc(db, 'schools', schoolId, 'homeworks', docId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        const savedSubjects = data.subjects || {};
        setHomeworkData(savedSubjects);
        // Extract any subjects that might not be in default list
        const extraKeys = Object.keys(savedSubjects);
        setCustomSubjects(extraKeys);
      } else {
        setHomeworkData({});
      }
    } catch (error) {
      console.error("Error fetching homework:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubjectChange = (subject, value) => {
    setHomeworkData(prev => ({
      ...prev,
      [subject]: value
    }));
  };

  const handleAddCustomSubject = (e) => {
    e.preventDefault();
    const cleanSub = newSubjectInput.trim();
    if (!cleanSub) return;
    if (!subjectsToRender.includes(cleanSub)) {
      setCustomSubjects(prev => [...prev, cleanSub]);
    }
    setNewSubjectInput('');
    setShowAddSubject(false);
  };

  const handleCopyYesterday = async () => {
    if (!selectedClass || !date) return;
    try {
      setIsLoading(true);
      const cur = new Date(date);
      cur.setDate(cur.getDate() - 1);
      const yDate = cur.toISOString().split('T')[0];
      const cleanSec = (selectedSection || 'All Sections').replace(/\s+/g, '_');
      const docId = `${yDate}_${selectedClass}_${cleanSec}`;
      
      const docRef = doc(db, 'schools', schoolId, 'homeworks', docId);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const yData = docSnap.data().subjects || {};
        setHomeworkData(yData);
        setCustomSubjects(Object.keys(yData));
        setSaveStatus(`✅ গতকালকের (${formatDateBn(yDate)}) কাজ সফলভাবে কপি করা হয়েছে!`);
        setTimeout(() => setSaveStatus(''), 4000);
      } else {
        alert(`গতকালকের (${formatDateBn(yDate)}) কোনো সংরক্ষিত হোমওয়ার্ক পাওয়া যায়নি।`);
      }
    } catch (e) {
      console.error("Error copying yesterday homework:", e);
      alert("গতকালকের কাজ কপি করতে সমস্যা হয়েছে।");
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearAll = () => {
    if (window.confirm("আপনি কি আজকের সব বিষয়ের কাজ খালি করতে চান?")) {
      setHomeworkData({});
    }
  };

  const handleSaveHomework = async () => {
    if (!selectedClass || !date) {
      alert('অনুগ্রহ করে তারিখ এবং শ্রেণি নির্বাচন করুন।');
      return;
    }
    setIsSaving(true);
    setSaveStatus('সংরক্ষণ হচ্ছে...');
    try {
      const cleanSec = (selectedSection || 'All Sections').replace(/\s+/g, '_');
      const docId = `${date}_${selectedClass}_${cleanSec}`;
      const docRef = doc(db, 'schools', schoolId, 'homeworks', docId);
      
      await setDoc(docRef, {
        date,
        class: selectedClass,
        section: selectedSection,
        subjects: homeworkData,
        schoolId,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      setSaveStatus('✅ হোমওয়ার্ক সফলভাবে সংরক্ষিত হয়েছে!');
      setTimeout(() => setSaveStatus(''), 4000);
    } catch (error) {
      console.error("Error saving homework:", error);
      setSaveStatus('❌ সংরক্ষণে সমস্যা হয়েছে।');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = (copies) => {
    const hasData = Object.values(homeworkData).some(v => (v || '').trim() !== '');
    if (!hasData) {
      alert('প্রিন্ট করার মতো কোনো বিষয়ের কাজ এখনো এন্ট্রি করা হয়নি!');
      return;
    }

    const dObj = new Date(date);
    const dayName = getDayNameBn(date);
    const classLabel = selectedClass + (selectedSection && selectedSection !== 'All Sections' ? ` (শাখা: ${selectedSection})` : '');
    const formattedDate = formatDateBn(date);
    const schoolName = schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || userProfile?.schoolNameBn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান';

    const slips = Array(copies).fill(0).map(() => {
      const rows = subjectsToRender.map(subName => {
        const hwText = homeworkData[subName] || '';
        if (!hwText.trim()) return '';
        return `
          <tr>
            <td class="cs">${subName}</td>
            <td class="ch">${hwText}</td>
          </tr>
        `;
      }).filter(Boolean).join('');

      return `
        <div class="c">
          <div class="ct">
            <div class="ct-left">
              <span class="sch-title">${schoolName}</span>
              <span class="cls-title">শ্রেণি: <strong>${classLabel}</strong></span>
            </div>
            <div class="ct-right">
              <span>দৈনিক ডায়েরি</span>
              <span class="date-txt">তারিখ: ${formattedDate} (${dayName})</span>
            </div>
          </div>
          <table class="ctbl">
            <thead>
              <tr>
                <th style="width: 28mm;">বিষয়</th>
                <th>আজকের শ্রেণির পড়া ও বাড়ির কাজ</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          <div class="c-footer">
            <span>অভিভাবকের স্বাক্ষর: _________________</span>
            <span>শ্রেণি শিক্ষকের স্বাক্ষর: _________________</span>
          </div>
        </div>
      `;
    }).join('');

    const layoutClass = (copies === 8) ? 'print-8' : 'print-6';

    const html = `<!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>দৈনিক ডায়েরি - ${classLabel} (${formattedDate})</title>
      <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 portrait; margin: 5mm; }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: 'Hind Siliguri', sans-serif; width: 200mm; height: 287mm; background: white; margin: 0 auto; color: #000; }
        #g { width: 100%; height: 100%; display: grid; gap: 4mm; }
        .print-6 { grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(3, 1fr); }
        .print-8 { grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(4, 1fr); }
        .c { border: 1.5px solid #000; display: flex; flex-direction: column; background: white; page-break-inside: avoid; overflow: hidden; border-radius: 4px; padding: 1px; }
        .ct { background: #f1f5f9 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; color: #000; padding: 4px 6px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #000; font-size: 11px; }
        .ct-left { display: flex; flex-direction: column; text-align: left; }
        .ct-right { display: flex; flex-direction: column; text-align: right; }
        .sch-title { font-size: 12px; font-weight: 700; color: #0f172a; }
        .cls-title { font-size: 11px; }
        .date-txt { font-weight: 600; }
        .ctbl { width: 100%; border-collapse: collapse; table-layout: fixed; flex-grow: 1; }
        .ctbl th { border-bottom: 1px solid #000; padding: 2px 4px; font-size: 10px; background: #fafafa !important; -webkit-print-color-adjust: exact; }
        .ctbl td { border-bottom: 1px dotted #475569; padding: 3px 5px; font-size: 11px; line-height: 1.3; vertical-align: middle; }
        .ctbl tr:last-child td { border-bottom: none; }
        .cs { width: 28mm; font-weight: 700; text-align: center; border-right: 1.5px solid #000; background: #fdfdfd; }
        .ch { padding-left: 6px; word-break: break-word; }
        .c-footer { display: flex; justify-content: space-between; padding: 4px 6px; font-size: 9.5px; border-top: 1px dashed #64748b; background: #fafafa; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style>
    </head>
    <body>
      <div id="g" class="${layoutClass}">${slips}</div>
      <script>setTimeout(() => { window.print(); }, 600);</script>
    </body>
    </html>`;

    const w = window.open('', '_blank');
    if (w) { 
      w.document.write(html); 
      w.document.close(); 
    }
  };

  // 100% Dynamic Classes from settings and database
  const uniqueClassNames = Array.from(new Set(
    academicClasses
      .map(c => (typeof c === 'string' ? c : c?.name))
      .filter(Boolean)
  ));

  // Dynamic sections matching currently selected class
  const sectionsForClass = Array.from(new Set(
    academicClasses
      .filter(c => (typeof c === 'string' ? c : c?.name) === selectedClass)
      .map(c => (typeof c === 'object' ? c?.section : ''))
      .filter(Boolean)
  ));

  // Dynamic subjects matching selected class
  const classSubjects = academicSubjects
    .filter(s => s.class === selectedClass)
    .map(s => s.subjectBn || s.subjectEn || s.name || s.nameBn || s.code)
    .filter(Boolean);

  // Combine academic subjects + custom subjects + default fallbacks
  const mergedSubjects = Array.from(new Set([
    ...classSubjects,
    ...customSubjects
  ]));

  const subjectsToRender = mergedSubjects.length > 0 
    ? mergedSubjects 
    : (selectedClass ? ['বাংলা', 'ইংরেজি', 'গণিত', 'সাধারণ জ্ঞান'] : []);

  // Quick date change helpers
  const handleQuickDate = (offsetDays) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    setDate(d.toISOString().split('T')[0]);
  };

  return (
    <div className={styles.container}>
      
      {/* 1. Sleek Modern Header Row (Replaces the old bulky banner) */}
      <div className={styles.headerBar}>
        <div className={styles.headerInfo}>
          <div className={styles.headerIconWrapper}>
            <MdMenuBook className={styles.headerMainIcon} />
          </div>
          <div>
            <h1 className={styles.headerTitle}>দৈনিক হোমওয়ার্ক ও ডায়েরি</h1>
            <p className={styles.headerSubtitle}>
              শ্রেণিভিত্তিক শ্রেণির পড়া ও বাড়ির কাজ এন্ট্রি করুন এবং শিক্ষার্থীদের জন্য প্রিন্টেবল A4 ডায়েরি স্লিপ তৈরি করুন
            </p>
          </div>
        </div>

        {/* Segmented Tab Switcher */}
        <div className={styles.tabSwitcher}>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'entry' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('entry')}
          >
            <MdEdit className={styles.tabIcon} />
            <span>হোমওয়ার্ক এন্ট্রি</span>
          </button>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'print' ? styles.activeTab : ''}`}
            onClick={() => setActiveTab('print')}
          >
            <MdPrint className={styles.tabIcon} />
            <span>ডায়েরি প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* 2. Dynamic Class Absence Warning Banner (If no classes exist yet) */}
      {uniqueClassNames.length === 0 && !loadingAcademic && (
        <div className={styles.noClassAlertCard}>
          <div className={styles.noClassAlertIcon}>🏫</div>
          <div className={styles.noClassAlertContent}>
            <h3>আপনার প্রতিষ্ঠানে এখনো কোনো শ্রেণি যোগ করা হয়নি</h3>
            <p>
              হোমওয়ার্ক ও ডায়েরি তৈরি করার জন্য প্রথমে <strong>একাডেমিক সেটিংস</strong> থেকে আপনার প্রতিষ্ঠানের শ্রেণি ও বিষয়সমূহ যুক্ত করুন।
            </p>
            <button 
              onClick={() => navigate('/dashboard/academic-settings')} 
              className={styles.btnGoToAcademic}
            >
              <MdSchool /> ➕ একাডেমিক সেটিংসে শ্রেণি যুক্ত করুন
              <MdArrowForward style={{ marginLeft: '6px' }} />
            </button>
          </div>
        </div>
      )}

      {/* 3. Modern Filter Card */}
      <div className={styles.filterCard}>
        <div className={styles.filterGrid}>
          
          {/* Date Picker */}
          <div className={styles.filterItem}>
            <div className={styles.filterLabelRow}>
              <label><MdCalendarToday /> তারিখ (Date)</label>
              <div className={styles.quickDateLinks}>
                <span onClick={() => handleQuickDate(0)} className={date === new Date().toISOString().split('T')[0] ? styles.quickDateActive : ''}>আজ</span>
                <span onClick={() => handleQuickDate(1)}>আগামীকাল</span>
                <span onClick={() => handleQuickDate(-1)}>গতকাল</span>
              </div>
            </div>
            <input 
              type="date" 
              value={date} 
              onChange={(e) => setDate(e.target.value)} 
              className={styles.inputControl}
            />
            <small className={styles.daySubtext}>{getDayNameBn(date)}, {formatDateBn(date)}</small>
          </div>

          {/* Class Selector (100% Dynamic) */}
          <div className={styles.filterItem}>
            <label><MdClass /> শ্রেণি (Class) *</label>
            <select 
              value={selectedClass} 
              onChange={(e) => {
                setSelectedClass(e.target.value);
                setSelectedSection('All Sections');
              }}
              className={`${styles.inputControl} ${!selectedClass ? styles.selectPending : ''}`}
            >
              <option value="">-- শ্রেণি নির্বাচন করুন --</option>
              {uniqueClassNames.length === 0 ? (
                <option value="" disabled>⚠️ কোনো শ্রেণি যুক্ত করা হয়নি</option>
              ) : (
                uniqueClassNames.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))
              )}
            </select>
            {uniqueClassNames.length > 0 ? (
              <small className={styles.helperText}>মোট {uniqueClassNames.length} টি শ্রেণি সংরক্ষিত আছে</small>
            ) : (
              <small style={{ color: '#dc2626' }}>প্রথমে শ্রেণি যোগ করতে হবে</small>
            )}
          </div>

          {/* Section Selector */}
          <div className={styles.filterItem}>
            <label><MdLayers /> শাখা (Section - ঐচ্ছিক)</label>
            <select 
              value={selectedSection} 
              onChange={(e) => setSelectedSection(e.target.value)}
              className={styles.inputControl}
            >
              <option value="All Sections">সকল শাখা (All Sections)</option>
              {sectionsForClass.map(sec => (
                <option key={sec} value={sec}>{sec}</option>
              ))}
            </select>
            <small className={styles.helperText}>নির্দিষ্ট শাখার জন্য আলাদা ডায়েরি তৈরি করতে পারেন</small>
          </div>

        </div>
      </div>

      {/* 4. Homework Entry Tab */}
      {activeTab === 'entry' && (
        <div className={styles.tabContentArea}>
          {!selectedClass ? (
            <div className={styles.emptyPromptCard}>
              <div className={styles.emptyPromptIcon}>🎯</div>
              <h3>কোনো শ্রেণি নির্বাচিত করা হয়নি</h3>
              <p>উপরে তারিখ ও শ্রেণি নির্বাচন করলে বিষয়ভিত্তিক হোমওয়ার্ক এন্ট্রি করার অপশন প্রদর্শিত হবে।</p>
            </div>
          ) : (
            <div className={styles.entrySectionCard}>
              
              {/* Entry Toolbar */}
              <div className={styles.entryHeaderRow}>
                <div>
                  <h2 className={styles.entryTitle}>
                    {selectedClass} {selectedSection && selectedSection !== 'All Sections' ? `(শাখা: ${selectedSection})` : ''} — হোমওয়ার্ক এন্ট্রি
                  </h2>
                  <span className={styles.entryDateBadge}>
                    📅 {getDayNameBn(date)}, {formatDateBn(date)} | মোট বিষয়: {subjectsToRender.length} টি
                  </span>
                </div>

                <div className={styles.entryActionButtons}>
                  <button 
                    onClick={handleCopyYesterday} 
                    className={styles.btnSecondary} 
                    title="গতকালকের সংরক্ষিত কাজ আজকের জন্য কপি করুন"
                    disabled={isLoading}
                  >
                    <MdContentCopy /> গতকালের কাজ কপি
                  </button>

                  <button 
                    onClick={() => setShowAddSubject(!showAddSubject)} 
                    className={styles.btnSecondary}
                    title="তালিকায় নতুন কোনো বিষয় যুক্ত করুন"
                  >
                    <MdAdd /> নতুন বিষয় যোগ
                  </button>

                  <button 
                    onClick={handleClearAll} 
                    className={styles.btnGhost} 
                    title="সব বিষয়ের ইনপুট খালি করুন"
                  >
                    <MdClear /> সব খালি
                  </button>
                </div>
              </div>

              {/* Add Custom Subject Inline Form */}
              {showAddSubject && (
                <form onSubmit={handleAddCustomSubject} className={styles.inlineAddSubjectForm}>
                  <input 
                    type="text" 
                    placeholder="বিষয়ের নাম লিখুন (যেমন: আরবি, কুরআন, হাদিস, কম্পিউটার)..." 
                    value={newSubjectInput}
                    onChange={(e) => setNewSubjectInput(e.target.value)}
                    className={styles.inputControl}
                    autoFocus
                  />
                  <button type="submit" className={styles.btnSavePrimary}>যুক্ত করুন</button>
                  <button type="button" onClick={() => setShowAddSubject(false)} className={styles.btnGhost}>বাতিল</button>
                </form>
              )}

              {/* Loading Indicator */}
              {isLoading && (
                <div className={styles.loadingBox}>
                  <span className={styles.spinner}></span>
                  <span>তথ্য লোড করা হচ্ছে...</span>
                </div>
              )}

              {/* Subjects List Grid */}
              <div className={styles.subjectsGrid}>
                {subjectsToRender.map((subject, index) => (
                  <div key={subject} className={styles.subjectCard}>
                    <div className={styles.subjectCardHeader}>
                      <div className={styles.subjectNameBadge}>
                        <span className={styles.subjectNumber}>{index + 1}</span>
                        <strong>{subject}</strong>
                      </div>
                      <span className={styles.charCount}>
                        {(homeworkData[subject] || '').length} অক্ষর
                      </span>
                    </div>
                    <textarea 
                      value={homeworkData[subject] || ''} 
                      onChange={(e) => handleSubjectChange(subject, e.target.value)}
                      placeholder={`${subject} বিষয়ের আজকের পাঠ, বাড়ির কাজ বা পড়া এখানে লিখুন...`}
                      rows={3}
                      className={styles.subjectTextarea}
                    />
                  </div>
                ))}
              </div>

              {/* Bottom Sticky Action Bar */}
              <div className={styles.bottomActionBar}>
                <div className={styles.bottomStatusText}>
                  {saveStatus && <span className={styles.saveStatusPill}>{saveStatus}</span>}
                </div>
                <button 
                  onClick={handleSaveHomework} 
                  disabled={isSaving || isLoading}
                  className={styles.btnSavePrimaryLarge}
                >
                  <MdSave size={20} />
                  <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'হোমওয়ার্ক সংরক্ষণ করুন (Save)'}</span>
                </button>
              </div>

            </div>
          )}
        </div>
      )}

      {/* 5. Print Diary Tab */}
      {activeTab === 'print' && (
        <div className={styles.tabContentArea}>
          {!selectedClass ? (
            <div className={styles.emptyPromptCard}>
              <div className={styles.emptyPromptIcon}>🖨️</div>
              <h3>প্রিন্ট করতে শ্রেণি নির্বাচন করুন</h3>
              <p>উপরে তারিখ ও শ্রেণি নির্বাচন করলে এখানে A4 প্রিন্ট শীট ও প্রিন্ট বাটন সক্রিয় হবে।</p>
            </div>
          ) : (
            <div className={styles.printSectionCard}>
              
              <div className={styles.printHeaderInfo}>
                <h2>🖨️ A4 ডায়েরি স্লিপ প্রিন্টার</h2>
                <p>
                  একটি A4 পেজে একসাথে ৬টি বা ৮টি একই ডায়েরি স্লিপ প্রিন্ট করে কেটে শিক্ষার্থীদের মধ্যে বিতরণ করতে পারবেন।
                </p>
              </div>

              {/* Print Action Buttons */}
              <div className={styles.printButtonRow}>
                <button 
                  onClick={() => handlePrint(6)} 
                  className={`${styles.printActionBtn} ${styles.btnGreen}`}
                >
                  <MdPrint size={24} />
                  <div>
                    <div className={styles.printBtnTitle}>৬ কপি প্রিন্ট (A4 আদর্শ সাইজ)</div>
                    <div className={styles.printBtnSub}>বড় ফন্ট, প্রাথমিক ও কিন্ডারগার্টেনের জন্য সেরা</div>
                  </div>
                </button>

                <button 
                  onClick={() => handlePrint(8)} 
                  className={`${styles.printActionBtn} ${styles.btnIndigo}`}
                >
                  <MdPrint size={24} />
                  <div>
                    <div className={styles.printBtnTitle}>৮ কপি প্রিন্ট (A4 কমপ্যাক্ট সাইজ)</div>
                    <div className={styles.printBtnSub}>কাগজ সাশ্রয়ী, ২×৪ গ্রিডে ৮টি স্লিপ তৈরি হবে</div>
                  </div>
                </button>
              </div>

              {/* Live Slip Preview */}
              <div className={styles.slipPreviewContainer}>
                <div className={styles.previewHeaderLabel}>
                  🔍 স্লিপ প্রিভিউ (১টি স্লিপ যেমন প্রিন্ট হবে):
                </div>

                <div className={styles.previewSlipBox}>
                  <div className={styles.previewSlipHeader}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '15px' }}>
                        {schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান'}
                      </div>
                      <div style={{ fontSize: '13px', color: '#334155' }}>
                        শ্রেণি: <strong>{selectedClass}</strong> {selectedSection && selectedSection !== 'All Sections' ? `(শাখা: ${selectedSection})` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 800, color: '#0284c7' }}>দৈনিক ডায়েরি</div>
                      <div style={{ fontSize: '12px' }}>{formatDateBn(date)} ({getDayNameBn(date)})</div>
                    </div>
                  </div>

                  <table className={styles.previewTable}>
                    <thead>
                      <tr>
                        <th style={{ width: '25%' }}>বিষয়</th>
                        <th>শ্রেণির পড়া ও বাড়ির কাজ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {subjectsToRender.map(sub => {
                        const val = homeworkData[sub] || '';
                        if (!val.trim()) return null;
                        return (
                          <tr key={sub}>
                            <td className={styles.previewSubCell}>{sub}</td>
                            <td className={styles.previewContentCell}>{val}</td>
                          </tr>
                        );
                      })}
                      {!Object.values(homeworkData).some(v => (v || '').trim() !== '') && (
                        <tr>
                          <td colSpan={2} style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
                            আজকের তারিখে কোনো বাড়ির কাজ এন্ট্রি করা নেই। হোমওয়ার্ক এন্ট্রি ট্যাবে গিয়ে কাজ লিখুন।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  <div className={styles.previewFooter}>
                    <span>অভিভাবকের স্বাক্ষর: _________________</span>
                    <span>শ্রেণি শিক্ষকের স্বাক্ষর: _________________</span>
                  </div>
                </div>

              </div>

            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default HomeworkManager;
