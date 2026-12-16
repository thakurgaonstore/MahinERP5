import React, { useState, useEffect } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, query, where, getDocs, setDoc } from 'firebase/firestore';
import { MdSave, MdCheckCircle } from 'react-icons/md';
import {
  groupMarksByStudent,
  filterAndResolveClassStudentsForYear,
  collectAvailableAcademicYears,
  getSectionsForClass
} from '../../utils/academicResultHelper';

const TeacherMarks = () => {
  const { currentTeacher } = useTeacherAuth();
  
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [examsList, setExamsList] = useState([]);
  const [academicClasses, setAcademicClasses] = useState([]);
  const [availableYears, setAvailableYears] = useState([new Date().getFullYear().toString()]);
  const [currentAcademicYear, setCurrentAcademicYear] = useState('');
  
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (currentTeacher) {
      fetchAssignedSubjects();
      fetchAcademicSettings();
    }
  }, [currentTeacher]);

  const fetchAssignedSubjects = async () => {
    try {
      const q = collection(db, 'schools', currentTeacher.schoolId, 'subjects');
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => {
        const s = d.data();
        if (s.teacher === currentTeacher.nameEn || s.teacher === currentTeacher.nameBn || s.teacher === currentTeacher.id) {
          list.push({ id: d.id, ...s });
        }
      });
      setAssignedSubjects(list);
      if (list.length > 0) setSelectedSubjectId(list[0].id);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchAcademicSettings = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'academic'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setExamsList(data.exams || []);
        setAcademicClasses(data.classes || []);
        if (data.exams && data.exams.length > 0) {
          setSelectedTerm(data.exams[0].nameEn || data.exams[0].name);
        }
        const currYear = data.currentYear ? String(data.currentYear).trim() : '';
        const yearsPool = collectAvailableAcademicYears({
          academicSettingsYears: Array.isArray(data.academicYears) ? data.academicYears : [],
          currentYear: currYear
        });
        const finalYears = yearsPool.length > 0
          ? yearsPool
          : [currYear || new Date().getFullYear().toString()];
        setAvailableYears(finalYears);
        setCurrentAcademicYear(currYear || finalYears[0]);
        setSelectedYear(currYear || finalYears[0]);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleLoadStudents = async () => {
    if (!selectedSubjectId || !selectedTerm) return alert("Select Subject and Term");
    
    setLoading(true);
    setLoaded(false);
    
    const subjectObj = assignedSubjects.find(s => s.id === selectedSubjectId);
    if (!subjectObj) {
      setLoading(false);
      return;
    }
    
    const className = subjectObj.class;
    const subjectCode = subjectObj.code;
    const targetYear = String(selectedYear || currentAcademicYear || new Date().getFullYear()).trim();
    
    try {
      // 1. Fetch existing marks for this class, subject, term & selected academic year
      const marksQ = query(
        collection(db, 'schools', currentTeacher.schoolId, 'marks'),
        where('class', '==', className),
        where('subjectCode', '==', subjectCode),
        where('term', '==', selectedTerm),
        where('year', '==', targetYear)
      );
      const marksSnap = await getDocs(marksQ);
      const existingMarks = {};
      const markDocs = [];
      marksSnap.forEach(d => {
        const md = { id: d.id, ...d.data() };
        existingMarks[md.studentRegId] = md;
        markDocs.push(md);
      });

      // 2. Fetch school students & resolve for `targetYear`
      const snap = await getDocs(collection(db, 'schools', currentTeacher.schoolId, 'students'));
      const allStudents = [];
      snap.forEach((d) => allStudents.push({ id: d.id, ...d.data() }));

      const marksByKey = groupMarksByStudent(markDocs);
      const resolvedStudents = filterAndResolveClassStudentsForYear(
        allStudents,
        className,
        selectedSection,
        targetYear,
        marksByKey,
        { allowEmptySection: false }
      );

      const list = [];
      const eObj = examsList.find(e => (e.nameEn || e.name) === selectedTerm);
      const validComponents = eObj?.components || [];

      resolvedStudents.forEach((data) => {
        const regId = data.aRegId || data.id;
        const eMark = existingMarks[regId] || {};
        
        let initialTotal = 0;
        if (Number(subjectObj.writtenFull || 100) > 0) initialTotal += (Number(eMark.writtenMarks) || 0);
        if (Number(subjectObj.vivaFull || 0) > 0) initialTotal += (Number(eMark.vivaMarks) || 0);
        if (Number(subjectObj.practicalFull || 0) > 0) initialTotal += (Number(eMark.practicalMarks) || 0);

        if (eMark.components) {
            validComponents.forEach(c => {
                if (eMark.components[c]) initialTotal += (Number(eMark.components[c].obtainedMarks) || 0);
            });
        }
        
        list.push({
          id: data.id,
          regId: regId,
          name: data.aNameEn || data.aNameBn || 'Unknown',
          roll: data.aRoll || 'N/A',
          written: eMark.writtenMarks || '',
          viva: eMark.vivaMarks || '',
          practical: eMark.practicalMarks || '',
          components: eMark.components || {},
          total: initialTotal || ''
        });
      });
      
      list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));
      setStudents(list);
      setLoaded(true);
    } catch (error) {
      console.error(error);
      alert("Failed to load students.");
    }
    setLoading(false);
  };

  const handleMarkChange = (index, field, value) => {
    const newStudents = [...students];
    newStudents[index][field] = value;
    setStudents(newStudents);
  };

  const handleSaveMarks = async () => {
    if (students.length === 0) return;
    setSaving(true);
    
    const subjectObj = assignedSubjects.find(s => s.id === selectedSubjectId);
    if (!subjectObj) {
      setSaving(false);
      return;
    }
    const className = subjectObj.class;
    const subjectCode = subjectObj.code;
    const year = String(selectedYear || currentAcademicYear || new Date().getFullYear()).trim();

    try {
      for (const st of students) {
        const docId = `${st.regId}_${year}_${selectedTerm}_${subjectCode}`;
        const w = Number(st.written) || 0;
        const v = Number(st.viva) || 0;
        const p = Number(st.practical) || 0;
        
        const eObj = examsList.find(e => (e.nameEn || e.name) === selectedTerm);
        const validComponents = eObj?.components || [];
        
        let total = 0;
        if (Number(subjectObj.writtenFull || 100) > 0) total += w;
        if (Number(subjectObj.vivaFull || 0) > 0) total += v;
        if (Number(subjectObj.practicalFull || 0) > 0) total += p;

        if (st.components) {
            validComponents.forEach(c => {
                if(st.components[c]) total += (Number(st.components[c].obtainedMarks) || 0);
            });
        }

        const markData = {
          studentRegId: st.regId,
          studentName: st.name,
          class: className,
          section: selectedSection,
          year: year,
          term: selectedTerm,
          subjectCode: subjectCode,
          subjectEn: subjectObj.subjectEn,
          writtenMarks: w,
          vivaMarks: v,
          practicalMarks: p,
          components: st.components || {},
          obtainedMarks: total,
          updatedByTeacher: currentTeacher.id
        };
        
        await setDoc(doc(db, 'schools', currentTeacher.schoolId, 'marks', docId), markData, { merge: true });
      }
      alert("✅ Marks saved successfully!");
    } catch (error) {
      console.error(error);
      alert("Failed to save marks.");
    }
    setSaving(false);
  };

  const selectedSubjectObj = assignedSubjects.find(s => s.id === selectedSubjectId);
  
  const availableSections = getSectionsForClass(academicClasses, selectedSubjectObj?.class);

  return (
    <div style={styles.container}>
      <h2 style={styles.pageTitle}>Marks Entry</h2>

      <div style={styles.card}>
        {assignedSubjects.length === 0 ? (
          <p style={{color: '#dc2626'}}>No subjects assigned to you.</p>
        ) : (
          <>
            <div style={styles.formGroup}>
              <label style={styles.label}>Subject</label>
              <select 
                value={selectedSubjectId} 
                onChange={(e) => { setSelectedSubjectId(e.target.value); setSelectedSection(''); setLoaded(false); }}
                style={styles.input}
              >
                {assignedSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.subjectEn} ({sub.class})
                  </option>
                ))}
              </select>
            </div>

            <div style={styles.row}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Academic Year</label>
                <select 
                  value={selectedYear} 
                  onChange={(e) => { setSelectedYear(e.target.value); setLoaded(false); }}
                  style={styles.input}
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}{yr === currentAcademicYear ? ' (চলমান)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Term/Exam</label>
                <select 
                  value={selectedTerm} 
                  onChange={(e) => { setSelectedTerm(e.target.value); setLoaded(false); }}
                  style={styles.input}
                >
                  <option value="">Select Term</option>
                  {examsList.map((e, i) => (
                    <option key={i} value={e.nameEn || e.name}>{e.nameEn || e.name}</option>
                  ))}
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
                  <option value="">All Sections</option>
                  {availableSections.map((s, i) => <option key={i} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            {currentAcademicYear && selectedYear !== currentAcademicYear && (
              <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', padding: '10px 12px', borderRadius: '8px', fontSize: '12.5px', fontWeight: '600', marginBottom: '12px' }}>
                ⚠️ সতর্কতা: স্কুলের বর্তমান চলমান শিক্ষাবর্ষ <b>{currentAcademicYear}</b>, আপনি বর্তমানে <b>{selectedYear}</b> সিলেক্ট করেছেন।
              </div>
            )}

            <button onClick={handleLoadStudents} disabled={loading} style={styles.primaryBtn}>
              {loading ? 'Loading...' : 'Load Students'}
            </button>
          </>
        )}
      </div>

      {loaded && students.length === 0 && (
        <div style={styles.card}>
          <p style={{ textAlign: 'center', color: '#64748b', margin: '10px 0' }}>
            নির্বাচিত ক্লাস, সেকশন ও শিক্ষাবর্ষ (<b>{selectedYear}</b>) অনুযায়ী কোনো শিক্ষার্থী পাওয়া যায়নি।
          </p>
        </div>
      )}

      {loaded && students.length > 0 && (
        <div style={styles.card}>
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th rowSpan="2" style={{...styles.th, textAlign: 'center'}}>Roll</th>
                  <th rowSpan="2" style={{...styles.th, textAlign: 'left'}}>Student Name</th>
                  {examsList.find(e => (e.nameEn || e.name) === selectedTerm)?.components?.map(comp => {
                     const cFmStr = selectedSubjectObj?.examMarks?.[`${selectedTerm}_${comp}`];
                     if (!cFmStr || Number(cFmStr) <= 0) return null;
                     const cFm = Number(cFmStr);
                     return <th key={comp} rowSpan="2" style={{...styles.th, textAlign: 'center'}}>{comp} ({cFm})</th>
                  })}
                  {(() => {
                     const wFm = Number(selectedSubjectObj?.writtenFull || 100);
                     const vFm = Number(selectedSubjectObj?.vivaFull || 0);
                     const pFm = Number(selectedSubjectObj?.practicalFull || 0);
                     const mainFm = wFm + vFm + pFm;
                     const cols = (wFm > 0 ? 1 : 0) + (vFm > 0 ? 1 : 0) + (pFm > 0 ? 1 : 0);
                     if (cols === 0) return null;
                     return (
                       <th colSpan={cols} style={{...styles.th, textAlign: 'center'}}>{selectedTerm} ({mainFm})</th>
                     )
                  })()}
                  <th rowSpan="2" style={{...styles.th, textAlign: 'center'}}>Total</th>
                </tr>
                <tr>
                  {(() => {
                     const wFm = Number(selectedSubjectObj?.writtenFull || 100);
                     const vFm = Number(selectedSubjectObj?.vivaFull || 0);
                     const pFm = Number(selectedSubjectObj?.practicalFull || 0);
                     return (
                       <>
                         {wFm > 0 && <th style={{...styles.th, textAlign: 'center', background: '#e2e8f0'}}>Written ({wFm})</th>}
                         {vFm > 0 && <th style={{...styles.th, textAlign: 'center', background: '#e2e8f0'}}>Viva ({vFm})</th>}
                         {pFm > 0 && <th style={{...styles.th, textAlign: 'center', background: '#e2e8f0'}}>Prac ({pFm})</th>}
                       </>
                     )
                  })()}
                </tr>
              </thead>
              <tbody>
                {students.map((st, idx) => {
                  const eObj = examsList.find(e => (e.nameEn || e.name) === selectedTerm);
                  const validComponents = eObj?.components || [];
                  
                  const recalculateTotal = (studentData) => {
                     let t = 0;
                     if (Number(selectedSubjectObj?.writtenFull || 100) > 0) t += (Number(studentData.written)||0);
                     if (Number(selectedSubjectObj?.vivaFull || 0) > 0) t += (Number(studentData.viva)||0);
                     if (Number(selectedSubjectObj?.practicalFull || 0) > 0) t += (Number(studentData.practical)||0);
                     
                     if (studentData.components) {
                        validComponents.forEach(c => {
                          if(studentData.components[c]) t += (Number(studentData.components[c].obtainedMarks)||0);
                        });
                     }
                     return t;
                  };

                  return (
                  <tr key={st.id} style={styles.tr}>
                    <td style={{...styles.td, textAlign: 'center', fontWeight: 'bold'}}>{st.roll}</td>
                    <td style={{...styles.td, textAlign: 'left'}}>{st.name}</td>
                    
                    {validComponents.map(comp => {
                      const cFmStr = selectedSubjectObj?.examMarks?.[`${selectedTerm}_${comp}`];
                      if (!cFmStr || Number(cFmStr) <= 0) return null;
                      return (
                      <td key={comp} style={{...styles.td, textAlign: 'center'}}>
                        <input 
                            type="number" 
                            style={styles.markInput}
                            value={st.components?.[comp]?.obtainedMarks || ''}
                            onChange={(e) => {
                              const newSt = [...students];
                              if(!newSt[idx].components) newSt[idx].components = {};
                              newSt[idx].components[comp] = { obtainedMarks: Number(e.target.value) };
                              newSt[idx].total = recalculateTotal(newSt[idx]);
                              setStudents(newSt);
                            }}
                          />
                      </td>
                      );
                    })}

                    {Number(selectedSubjectObj?.writtenFull || 100) > 0 && <td style={{...styles.td, textAlign: 'center'}}>
                      <input 
                        type="number" 
                        value={st.written} 
                        onChange={(e) => {
                          const newSt = [...students];
                          newSt[idx].written = e.target.value;
                          newSt[idx].total = recalculateTotal(newSt[idx]);
                          setStudents(newSt);
                        }}
                        style={styles.markInput}
                      />
                    </td>}
                    {Number(selectedSubjectObj?.vivaFull || 0) > 0 && <td style={{...styles.td, textAlign: 'center'}}>
                      <input 
                        type="number" 
                        value={st.viva} 
                        onChange={(e) => {
                          const newSt = [...students];
                          newSt[idx].viva = e.target.value;
                          newSt[idx].total = recalculateTotal(newSt[idx]);
                          setStudents(newSt);
                        }}
                        style={styles.markInput}
                      />
                    </td>}
                    {Number(selectedSubjectObj?.practicalFull || 0) > 0 && <td style={{...styles.td, textAlign: 'center'}}>
                      <input 
                        type="number" 
                        value={st.practical} 
                        onChange={(e) => {
                          const newSt = [...students];
                          newSt[idx].practical = e.target.value;
                          newSt[idx].total = recalculateTotal(newSt[idx]);
                          setStudents(newSt);
                        }}
                        style={styles.markInput}
                      />
                    </td>}
                    <td style={{...styles.td, textAlign: 'center', fontWeight: 'bold', color: '#059669', fontSize: '16px'}}>
                      {st.total}
                    </td>
                  </tr>
                )})}
              </tbody>
            </table>
          </div>

          <button onClick={handleSaveMarks} disabled={saving} style={styles.saveBtn}>
            <MdSave size={20} /> {saving ? 'Saving Marks...' : 'Save Marks'}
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
  tableWrapper: {
    overflowX: 'auto',
    marginBottom: '16px'
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    minWidth: '400px'
  },
  th: {
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontWeight: '800',
    padding: '12px 10px',
    textAlign: 'left',
    fontSize: '13px',
    borderBottom: '2px solid #cbd5e1'
  },
  td: {
    padding: '10px 8px',
    borderBottom: '1px solid #e2e8f0',
    fontSize: '14px',
    color: '#0f172a',
    fontWeight: '600'
  },
  tr: {
    transition: 'background-color 0.2s'
  },
  markInput: {
    width: '100%',
    maxWidth: '64px',
    padding: '8px',
    borderRadius: '6px',
    border: '1.5px solid #cbd5e1',
    textAlign: 'center',
    outline: 'none',
    fontSize: '14px',
    color: '#0f172a',
    fontWeight: '700',
    backgroundColor: '#ffffff'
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

export default TeacherMarks;
