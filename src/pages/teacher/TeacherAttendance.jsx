import React, { useState, useEffect } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, query, where, getDocs, setDoc } from 'firebase/firestore';
import { MdCheckCircle, MdCancel, MdQueryBuilder, MdEventNote, MdSave } from 'react-icons/md';
import { getHolidayForDate } from '../../utils/holidayHelper';

const TeacherAttendance = () => {
  const { currentTeacher } = useTeacherAuth();
  const [classes, setClasses] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [takeDate, setTakeDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (currentTeacher) {
      fetchClasses();
    }
  }, [currentTeacher]);

  const fetchClasses = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'academic'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setClasses(data.classes || []);
        setCalendarEvents(data.calendarEvents || []);
      }
    } catch (error) {
      console.error("Failed to load classes:", error);
    }
  };

  const availableSections = Array.isArray(classes) 
    ? classes.filter(c => (typeof c === 'string' ? c : c.name) === selectedClass).map(c => typeof c === 'object' ? c.section : null).filter(Boolean)
    : [];

  const handleLoadStudents = async () => {
    if (!selectedClass) return alert("Please select a class first!");
    
    // Holiday Lock Check
    const holiday = getHolidayForDate(takeDate, calendarEvents);
    if (holiday) {
      return alert(`আজ ছুটির দিন (${holiday.title})! ছুটির দিনে কোনো ক্লাসের হাজিরা নেওয়া যাবে না।`);
    }

    setLoading(true);
    setLoaded(false);
    try {
      let q = query(collection(db, 'schools', currentTeacher.schoolId, 'students'), where('aClass', '==', selectedClass));
      if (selectedSection) {
        q = query(q, where('aSection', '==', selectedSection));
      }
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach((d) => {
        const data = d.data();
        list.push({
          id: d.id,
          name: data.aNameEn || data.aNameBn || 'Unknown',
          roll: data.aRoll || 'N/A',
          status: 'Present' // default
        });
      });
      list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));

      // Check if attendance already exists
      const attendanceId = `${takeDate}_${selectedClass}_${selectedSection || 'All'}`;
      const existingSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'attendance', attendanceId));
      if (existingSnap.exists()) {
        const data = existingSnap.data();
        // If someone else took the attendance, prevent this teacher from editing it
        if (data.takenBy && data.takenBy !== currentTeacher.id) {
          alert(`আজকে এই ক্লাসের হাজিরা নেয়া হয়েছে। (Taken by: ${data.takenByName || 'Another Teacher'})`);
          setLoading(false);
          return;
        } else if (data.takenBy === currentTeacher.id) {
          // It's their own attendance
          alert("আপনি ইতিমধ্যে এই ক্লাসের হাজিরা নিয়েছেন! আপনি চাইলে এখন এটি আপডেট করতে পারবেন।");
        }

        const records = data.records || [];
        const recordMap = {};
        records.forEach(r => recordMap[r.id] = r.status);
        list.forEach(st => {
          if (recordMap[st.id]) st.status = recordMap[st.id];
        });
      }

      setStudents(list);
      setLoaded(true);
    } catch (error) {
      console.error(error);
      alert("Failed to load students!");
    }
    setLoading(false);
  };

  const handleStatusChange = (index, status) => {
    const newStudents = [...students];
    newStudents[index].status = status;
    setStudents(newStudents);
  };

  const markAll = (status) => {
    const newStudents = students.map(s => ({ ...s, status }));
    setStudents(newStudents);
  };

  const handleSaveAttendance = async () => {
    if (!selectedClass || students.length === 0) return alert("No students to save!");

    // Holiday Lock Check
    const holiday = getHolidayForDate(takeDate, calendarEvents);
    if (holiday) {
      alert(`আজ ছুটির দিন (${holiday.title})! ছুটির দিনে হাজিরা সেভ করা যাবে না।`);
      return;
    }

    setSaving(true);
    try {
      const attendanceId = `${takeDate}_${selectedClass}_${selectedSection || 'All'}`;
      const docRef = doc(db, 'schools', currentTeacher.schoolId, 'attendance', attendanceId);
      
      const records = students.map(st => ({
        id: st.id,
        name: st.name,
        roll: st.roll,
        status: st.status
      }));

      await setDoc(docRef, {
        date: takeDate,
        month: takeDate.slice(0, 7),
        class: selectedClass,
        section: selectedSection || '',
        records: records,
        timestamp: new Date(),
        takenBy: currentTeacher.id,
        takenByName: currentTeacher.nameEn
      });

      alert("Attendance saved successfully!");
    } catch (error) {
      console.error("Error saving attendance", error);
      alert("Failed to save attendance.");
    }
    setSaving(false);
  };

  const uniqueClassNames = [...new Set(classes.map(c => typeof c === 'string' ? c : c.name))];

  return (
    <div style={styles.container}>
      <h2 style={styles.pageTitle}>Take Attendance</h2>

      <div style={styles.card}>
        <div style={styles.formGroup}>
          <label style={styles.label}>Date</label>
          <input 
            type="date" 
            value={takeDate} 
            onChange={(e) => setTakeDate(e.target.value)} 
            style={styles.input}
          />
        </div>

        {/* Holiday Warning Banner */}
        {(() => {
          const holiday = getHolidayForDate(takeDate, calendarEvents);
          if (!holiday) return null;
          return (
            <div style={{
              background: '#fef2f2',
              border: '1.5px solid #f87171',
              borderRadius: '12px',
              padding: '12px 16px',
              color: '#991b1b',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '16px'
            }}>
              <span style={{ fontSize: '24px' }}>🚫</span>
              <div>
                <div style={{ fontSize: '15px', fontWeight: '800' }}>
                  আজ ছুটির দিন: {holiday.title}
                </div>
                <div style={{ fontSize: '12px', color: '#b91c1c', marginTop: '2px', fontWeight: '500' }}>
                  একাডেমিক ক্যালেন্ডার অনুযায়ী আজ ছুটি থাকায় হাজিরা নেওয়া যাবে না।
                </div>
              </div>
            </div>
          );
        })()}

        <div style={styles.row}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Class</label>
            <select 
              value={selectedClass} 
              onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection(''); setLoaded(false); }}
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
              onChange={(e) => { setSelectedSection(e.target.value); setLoaded(false); }}
              style={styles.input}
              disabled={availableSections.length === 0}
            >
              <option value="">Select (Optional)</option>
              {availableSections.map((s, i) => <option key={i} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {(() => {
          const holiday = getHolidayForDate(takeDate, calendarEvents);
          return (
            <button 
              onClick={handleLoadStudents} 
              disabled={loading || !!holiday} 
              style={{
                ...styles.primaryBtn,
                ...(holiday ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.8 } : {})
              }}
            >
              {holiday ? `🚫 আজ ছুটির দিন (${holiday.title}) - হাজিরা বন্ধ` : (loading ? 'Loading...' : 'Load Students')}
            </button>
          );
        })()}
      </div>

      {loaded && (
        <div style={styles.card}>
          <div style={styles.listHeader}>
            <div style={{display: 'flex', gap: '8px'}}>
              <button onClick={() => markAll('Present')} style={{...styles.filterBtn, color: '#16a34a', backgroundColor: '#dcfce7'}}>All Present</button>
              <button onClick={() => markAll('Absent')} style={{...styles.filterBtn, color: '#dc2626', backgroundColor: '#fee2e2'}}>All Absent</button>
            </div>
            <div style={{fontSize: '13px', color: '#64748b'}}>Total: {students.length}</div>
          </div>

          <div style={styles.studentList}>
            {students.map((st, idx) => (
              <div key={st.id} style={styles.studentRow}>
                <div style={styles.studentInfo}>
                  <div style={styles.rollBadge}>{st.roll}</div>
                  <div style={styles.studentName}>{st.name}</div>
                </div>
                <div style={styles.actionGroup}>
                  <button 
                    onClick={() => handleStatusChange(idx, 'Present')}
                    style={{...styles.statusBtn, ...(st.status === 'Present' ? styles.activePresent : {})}}
                  >
                    <MdCheckCircle size={18} /> Present
                  </button>
                  <button 
                    onClick={() => handleStatusChange(idx, 'Absent')}
                    style={{...styles.statusBtn, ...(st.status === 'Absent' ? styles.activeAbsent : {})}}
                  >
                    <MdCancel size={18} /> Absent
                  </button>
                  <button 
                    onClick={() => handleStatusChange(idx, 'Late')}
                    style={{...styles.statusBtn, ...(st.status === 'Late' ? styles.activeLate : {})}}
                  >
                    <MdQueryBuilder size={18} /> Late
                  </button>
                  <button 
                    onClick={() => handleStatusChange(idx, 'Leave')}
                    style={{...styles.statusBtn, ...(st.status === 'Leave' ? styles.activeLeave : {})}}
                  >
                    <MdEventNote size={18} /> Leave
                  </button>
                </div>
              </div>
            ))}
          </div>

          {(() => {
            const holiday = getHolidayForDate(takeDate, calendarEvents);
            return (
              <button 
                onClick={handleSaveAttendance} 
                disabled={saving || !!holiday} 
                style={{
                  ...styles.saveBtn,
                  ...(holiday ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.8 } : {})
                }}
              >
                <MdSave size={20} /> {holiday ? `🚫 আজ ছুটির দিন (${holiday.title}) - হাজিরা বন্ধ` : (saving ? 'Saving...' : 'Save Attendance')}
              </button>
            );
          })()}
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
    marginBottom: '16px'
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
  primaryBtn: {
    width: '100%',
    padding: '14px',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  listHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    paddingBottom: '12px',
    borderBottom: '1px solid #f1f5f9'
  },
  filterBtn: {
    padding: '6px 12px',
    border: 'none',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  studentList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    marginBottom: '20px'
  },
  studentRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    padding: '12px',
    backgroundColor: '#f8fafc',
    borderRadius: '12px',
    border: '1px solid #e2e8f0'
  },
  studentInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  rollBadge: {
    backgroundColor: '#e2e8f0',
    color: '#475569',
    padding: '4px 8px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: 'bold',
    minWidth: '24px',
    textAlign: 'center'
  },
  studentName: {
    fontSize: '15px',
    fontWeight: '600',
    color: '#1e293b'
  },
  actionGroup: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'space-between'
  },
  statusBtn: {
    flex: 1,
    padding: '8px 0',
    border: '1px solid #cbd5e1',
    backgroundColor: 'white',
    borderRadius: '8px',
    fontSize: '11px',
    fontWeight: 'bold',
    color: '#94a3b8',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '2px',
    transition: 'all 0.2s'
  },
  activePresent: { backgroundColor: '#16a34a', color: 'white', borderColor: '#16a34a' },
  activeAbsent: { backgroundColor: '#dc2626', color: 'white', borderColor: '#dc2626' },
  activeLate: { backgroundColor: '#d97706', color: 'white', borderColor: '#d97706' },
  activeLeave: { backgroundColor: '#4f46e5', color: 'white', borderColor: '#4f46e5' },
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

export default TeacherAttendance;
