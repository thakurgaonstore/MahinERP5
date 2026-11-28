import React, { useState, useEffect } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, where, deleteDoc } from 'firebase/firestore';
import { MdAssignment, MdSave, MdCheckCircle } from 'react-icons/md';

const DEFAULT_SUBJECTS = {
  'Play': ['বাংলা', 'ইংরেজি', 'গণিত', 'সাধারণ জ্ঞান', 'আরবি', 'ইসলামিয়াত', 'ওয়ার্ড বুক'],
  'Nursery': ['বাংলা', 'ইংরেজি', 'গণিত', 'সাধারণ জ্ঞান', 'আরবি', 'ইসলামিয়াত', 'ওয়ার্ড বুক'],
  'One': ['বাংলা', 'ইংরেজি', 'গণিত', 'পরিবেশ পরিচিতি', 'ধর্ম'],
  'Two': ['বাংলা', 'ইংরেজি', 'গণিত', 'পরিবেশ পরিচিতি', 'ধর্ম'],
  'Three': ['বাংলা', 'ইংরেজি', 'গণিত', 'বাংলাদেশ ও বিশ্বপরিচয়', 'প্রাথমিক বিজ্ঞান', 'ধর্ম'],
  'Four': ['বাংলা', 'ইংরেজি', 'গণিত', 'বাংলাদেশ ও বিশ্বপরিচয়', 'প্রাথমিক বিজ্ঞান', 'ধর্ম'],
  'Five': ['বাংলা', 'ইংরেজি', 'গণিত', 'বাংলাদেশ ও বিশ্বপরিচয়', 'প্রাথমিক বিজ্ঞান', 'ধর্ম'],
};

const TeacherHomework = () => {
  const { currentTeacher } = useTeacherAuth();
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [classes, setClasses] = useState([]);
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('All Sections');
  
  const [homeworkData, setHomeworkData] = useState({});
  const [subjectTeachers, setSubjectTeachers] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('');

  useEffect(() => {
    if (currentTeacher?.schoolId) {
      fetchAcademicSettings();
      cleanupOldHomeworks();
    }
  }, [currentTeacher]);

  const cleanupOldHomeworks = async () => {
    try {
      if (!currentTeacher?.schoolId) return;
      const today = new Date();
      const cutoff = new Date(today);
      cutoff.setDate(cutoff.getDate() - 3);
      const cutoffStr = cutoff.toISOString().split('T')[0];

      const q = query(collection(db, 'schools', currentTeacher.schoolId, 'homeworks'), where('date', '<', cutoffStr));
      const snap = await getDocs(q);
      const toDelete = [];
      snap.forEach(d => toDelete.push(d.id));
      for (const id of toDelete) {
        await deleteDoc(doc(db, 'schools', currentTeacher.schoolId, 'homeworks', id));
      }
      if (toDelete.length > 0) {
        console.log(`[Teacher Portal] Cleaned up ${toDelete.length} old homework records.`);
      }
    } catch (error) {
      console.error("Error cleaning up old homeworks in Teacher portal:", error);
    }
  };

  const fetchAcademicSettings = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'academic'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setClasses(data.classes || []);
      }
      
      const q = collection(db, 'schools', currentTeacher.schoolId, 'subjects');
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => {
        list.push(d.data());
      });
      setAssignedSubjects(list);
    } catch (error) {
      console.error("Error fetching academic settings:", error);
    }
  };

  useEffect(() => {
    if (selectedClass && date) {
      fetchHomework(date, selectedClass, selectedSection);
    } else {
      setHomeworkData({});
    }
  }, [date, selectedClass, selectedSection]);

  const fetchHomework = async (d, cls, sec) => {
    setLoading(true);
    setSaveStatus('');
    try {
      const docId = `${d}_${cls}_${sec.replace(/\s+/g, '_')}`;
      const docRef = doc(db, 'schools', currentTeacher.schoolId, 'homeworks', docId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setHomeworkData(data.subjects || {});
        setSubjectTeachers(data.subjectTeachers || {});
      } else {
        setHomeworkData({});
        setSubjectTeachers({});
      }
    } catch (error) {
      console.error("Error fetching homework:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubjectChange = (subject, value) => {
    setHomeworkData(prev => ({
      ...prev,
      [subject]: value
    }));
  };

  const handleSaveHomework = async () => {
    if (!selectedClass || !date) {
      alert('Please select Date and Class.');
      return;
    }
    setSaving(true);
    setSaveStatus('');
    try {
      const docId = `${date}_${selectedClass}_${selectedSection.replace(/\s+/g, '_')}`;
      const docRef = doc(db, 'schools', currentTeacher.schoolId, 'homeworks', docId);
      
      const newSubjectTeachers = { ...subjectTeachers };
      Object.keys(homeworkData).forEach(sub => {
        // If there's content and we don't already have an owner (or we are the owner), claim it
        if (homeworkData[sub] && homeworkData[sub].trim() !== '') {
          if (!newSubjectTeachers[sub]) {
            newSubjectTeachers[sub] = currentTeacher.id;
          }
        }
      });

      await setDoc(docRef, {
        date,
        class: selectedClass,
        section: selectedSection,
        subjects: homeworkData,
        subjectTeachers: newSubjectTeachers,
        updatedAt: serverTimestamp(),
        updatedBy: currentTeacher.id,
        updatedByName: currentTeacher.nameEn
      }, { merge: true });
      
      setSaveStatus('Homework saved successfully!');
      setTimeout(() => setSaveStatus(''), 3000);
    } catch (error) {
      console.error("Error saving homework:", error);
      alert('Failed to save homework.');
    } finally {
      setSaving(false);
    }
  };

  const uniqueClassNames = [...new Set(classes.map(c => typeof c === 'string' ? c : c.name).filter(Boolean))];
  const sectionsForClass = [...new Set(classes.filter(c => c.name === selectedClass).map(c => c.section).filter(Boolean))];

  const dynamicSubjects = assignedSubjects
    .filter(s => s.class === selectedClass)
    .map(s => s.subjectBn || s.subjectEn || s.code)
    .filter(Boolean);

  const subjectsToRender = selectedClass 
    ? (dynamicSubjects.length > 0 ? dynamicSubjects : (DEFAULT_SUBJECTS[selectedClass] || ['Bangla', 'English', 'Math'])) 
    : [];

  return (
    <div style={styles.container}>
      <h2 style={styles.pageTitle}>Submit Homework</h2>

      <div style={styles.card}>
        <div style={styles.formGroup}>
          <label style={styles.label}>Date</label>
          <input 
            type="date" 
            value={date} 
            onChange={(e) => setDate(e.target.value)} 
            style={styles.input}
          />
        </div>

        <div style={styles.row}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Class</label>
            <select 
              value={selectedClass} 
              onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection('All Sections'); }}
              style={styles.input}
            >
              <option value="">Select Class</option>
              {uniqueClassNames.map((c, i) => <option key={i} value={c}>{c}</option>)}
            </select>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Section</label>
            <select 
              value={selectedSection} 
              onChange={(e) => setSelectedSection(e.target.value)}
              style={styles.input}
              disabled={sectionsForClass.length === 0}
            >
              <option value="All Sections">All Sections</option>
              {sectionsForClass.map((s, i) => <option key={i} value={s}>{s}</option>)}
            </select>
          </div>
        </div>
      </div>

      {selectedClass && (
        <div style={styles.card}>
          <h3 style={styles.sectionTitle}>Homework Details</h3>
          
          {loading ? (
            <p style={styles.loadingText}>Loading existing homework...</p>
          ) : (
            <div style={styles.subjectList}>
              {subjectsToRender.map((sub, idx) => {
                const ownerId = subjectTeachers[sub];
                const isLocked = ownerId && ownerId !== currentTeacher.id;
                return (
                  <div key={idx} style={styles.subjectItem}>
                    <label style={styles.subjectLabel}>
                      {sub}
                      {isLocked && <span style={{color: '#ef4444', marginLeft: '6px', fontSize: '11px'}}>(Locked by another teacher)</span>}
                      {!isLocked && ownerId === currentTeacher.id && <span style={{color: '#10b981', marginLeft: '6px', fontSize: '11px'}}>(Your Entry)</span>}
                    </label>
                    <textarea
                      style={{...styles.textarea, backgroundColor: isLocked ? '#f1f5f9' : '#fff'}}
                      placeholder={`Enter homework for ${sub}...`}
                      value={homeworkData[sub] || ''}
                      onChange={(e) => handleSubjectChange(sub, e.target.value)}
                      disabled={isLocked}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {saveStatus && (
            <div style={styles.successBadge}>
              <MdCheckCircle /> {saveStatus}
            </div>
          )}

          <button onClick={handleSaveHomework} disabled={saving || loading} style={styles.saveBtn}>
            <MdSave size={20} /> {saving ? 'Saving...' : 'Save Homework'}
          </button>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    padding: '16px',
    maxWidth: '800px',
    margin: '0 auto'
  },
  pageTitle: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: '16px',
    marginTop: 0
  },
  card: {
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '16px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
    border: '1px solid #f1f5f9',
    marginBottom: '16px'
  },
  row: {
    display: 'flex',
    gap: '12px',
    marginBottom: '8px'
  },
  formGroup: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    marginBottom: '16px'
  },
  label: {
    fontSize: '13px',
    fontWeight: '600',
    color: '#475569'
  },
  input: {
    padding: '12px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: '14px',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box'
  },
  sectionTitle: {
    margin: '0 0 16px 0',
    fontSize: '16px',
    fontWeight: '700',
    color: '#1e293b'
  },
  loadingText: {
    fontSize: '14px',
    color: '#64748b',
    fontStyle: 'italic',
    marginBottom: '16px'
  },
  subjectList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    marginBottom: '20px'
  },
  subjectItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  subjectLabel: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#334155',
    backgroundColor: '#f1f5f9',
    padding: '6px 12px',
    borderRadius: '6px',
    alignSelf: 'flex-start'
  },
  textarea: {
    width: '100%',
    minHeight: '80px',
    padding: '12px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: '14px',
    fontFamily: 'inherit',
    resize: 'vertical',
    outline: 'none',
    boxSizing: 'border-box'
  },
  successBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: '#059669',
    backgroundColor: '#d1fae5',
    padding: '10px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    marginBottom: '16px'
  },
  saveBtn: {
    width: '100%',
    padding: '14px',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  }
};

export default TeacherHomework;
