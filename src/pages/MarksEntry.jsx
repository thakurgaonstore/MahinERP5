import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, setDoc, query, where, getDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './MarksEntry.module.css';
import { useAuth } from '../context/AuthContext';
import {
  groupMarksByStudent,
  filterAndResolveClassStudentsForYear,
  collectAvailableAcademicYears,
  getUniqueClassNames,
  getSectionsForClass
} from '../utils/academicResultHelper';

const MarksEntry = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [activeTab, setActiveTab] = useState('subject'); // 'subject' or 'marks'
  
  // Academic Data
  const [classesList, setClassesList] = useState([]);
  const [academicSubjects, setAcademicSubjects] = useState([]);
  const [examsList, setExamsList] = useState([]);
  const [availableYears, setAvailableYears] = useState([new Date().getFullYear().toString()]);
  const [schoolInfo, setSchoolInfo] = useState({});
  const [teachersList, setTeachersList] = useState([]);
  
  // -- Subject Settings State --
  const [subjects, setSubjects] = useState([]);
  const [subForm, setSubForm] = useState({
    class: '', subjectBn: '', subjectEn: '', code: '', teacher: '',
    writtenFull: '100', vivaFull: '0', practicalFull: '0', is4thSubject: false, examMarks: {}
  });
  const [subLoading, setSubLoading] = useState(false);

  // -- Marks Entry State --
  const [marksForm, setMarksForm] = useState({
    year: new Date().getFullYear().toString(),
    class: '', section: '', term: '', subjectCode: ''
  });
  const [marksSubjects, setMarksSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [subjectSearchQuery, setSubjectSearchQuery] = useState('');
  const [subjectClassFilter, setSubjectClassFilter] = useState('');
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [subConfig, setSubConfig] = useState({});
  const [marksLoading, setMarksLoading] = useState(false);

  // Fetch Academic Classes and School Info on Load
  useEffect(() => {
    fetchClasses();
    fetchSchoolInfo();
    fetchTeachers();
  }, []);

  // Fetch Subjects when tab is subject, or when marks class changes
  useEffect(() => {
    if (activeTab === 'subject') {
      fetchAllSubjects();
    } else if (activeTab === 'marks') {
      if (marksForm.class) {
        fetchSubjectsForClass(marksForm.class);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    if (marksForm.class && activeTab === 'marks') {
      fetchSubjectsForClass(marksForm.class);
    }
  }, [marksForm.class]);

  const fetchSchoolInfo = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (docSnap.exists()) {
        setSchoolInfo(docSnap.data());
      }
    } catch (e) {
      console.error("Error fetching school info", e);
    }
  };

  const fetchTeachers = async () => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'staff'), where('role', '==', 'Teacher'));
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach(d => list.push({ id: d.id, ...d.data() }));
      setTeachersList(list);
    } catch (e) {
      console.error("Error fetching teachers", e);
    }
  };

  const fetchClasses = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
      let list = [];
      let subList = [];
      let eList = [];
      let acadYears = [];
      let currYear = '';
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.classes) list = data.classes;
        if (data.subjects) subList = data.subjects;
        if (data.exams) eList = data.exams;
        if (Array.isArray(data.academicYears)) acadYears = data.academicYears;
        if (data.currentYear) currYear = String(data.currentYear);
      }
      setClassesList(list);
      setAcademicSubjects(subList);
      setExamsList(eList);
      const yearsPool = collectAvailableAcademicYears({
        academicSettingsYears: acadYears,
        currentYear: currYear || new Date().getFullYear().toString()
      });
      if (yearsPool.length > 0) setAvailableYears(yearsPool);
      const uniqueNames = getUniqueClassNames(list);
      if (uniqueNames.length > 0) {
        setSubForm(prev => ({ ...prev, class: uniqueNames[0] }));
        setMarksForm(prev => ({
          ...prev,
          class: uniqueNames[0],
          year: currYear || prev.year
        }));
      } else if (currYear) {
        setMarksForm(prev => ({ ...prev, year: currYear }));
      }
      if (eList.length > 0) {
        setMarksForm(prev => ({ ...prev, term: eList[0].nameEn || eList[0].name }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchAllSubjects = async () => {
    try {
      const q = await getDocs(collection(db, 'schools', schoolId, 'subjects'));
      const list = [];
      q.forEach(d => list.push({ id: d.id, ...d.data() }));
      setSubjects(list);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSubjectsForClass = async (className) => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'subjects'), where('class', '==', className));
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach(d => list.push({ id: d.id, ...d.data() }));
      setMarksSubjects(list);
      if (list.length > 0) {
        setMarksForm(prev => ({ ...prev, subjectCode: list[0].code }));
      } else {
        setMarksForm(prev => ({ ...prev, subjectCode: '' }));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSubChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    
    if (name.startsWith('examMarks_')) {
      const examName = name.replace('examMarks_', '');
      setSubForm({ ...subForm, examMarks: { ...subForm.examMarks, [examName]: value } });
      return;
    }

    // If selecting a predefined subject, auto-fill details
    if (name === 'selectedAcademicSubject') {
      const selectedSub = academicSubjects.find(s => s.code === value && s.className === subForm.class);
      if (selectedSub) {
        setSubForm({
          ...subForm,
          subjectEn: selectedSub.nameEn || '',
          subjectBn: selectedSub.nameBn || '',
          code: selectedSub.code || ''
        });
      }
      return;
    }

    setSubForm({ ...subForm, [name]: val });
  };

  const handleSaveSubject = async () => {
    if (!subForm.class || !subForm.subjectEn || !subForm.code) return alert("Class, Subject (EN) and Code are required!");
    setSubLoading(true);
    try {
      if (subForm.id) {
         await updateDoc(doc(db, 'schools', schoolId, 'subjects', subForm.id), subForm);
         alert("Subject updated successfully!");
      } else {
         await addDoc(collection(db, 'schools', schoolId, 'subjects'), subForm);
         alert("Subject saved successfully!");
      }
      setSubForm({ class: subForm.class, subjectBn: '', subjectEn: '', code: '', teacher: '', is4thSubject: false, writtenFull: '100', vivaFull: '0', practicalFull: '0', examMarks: {} });
      fetchAllSubjects();
    } catch (e) {
      console.error(e);
      alert("Error saving subject");
    }
    setSubLoading(false);
  };

  const handleMarksChange = (e) => {
    const { name, value } = e.target;
    if (name === 'class') {
      setMarksForm(prev => ({ ...prev, class: value, section: '' }));
      setStudentsLoaded(false);
    } else {
      setMarksForm(prev => ({ ...prev, [name]: value }));
    }
  };

  
  const handleEditSubject = (sub) => {
    setSubForm({
      id: sub.id,
      class: sub.class || '',
      subjectBn: sub.subjectBn || '',
      subjectEn: sub.subjectEn || '',
      code: sub.code || '',
      teacher: sub.teacher || '',
      writtenFull: sub.writtenFull || '100',
      vivaFull: sub.vivaFull || '0',
      practicalFull: sub.practicalFull || '0',
      is4thSubject: sub.is4thSubject || false,
      examMarks: sub.examMarks || {}
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSubject = async (id) => {
    if (!window.confirm("Are you sure you want to delete this subject?")) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'subjects', id));
      const newSubs = subjects.filter(s => s.id !== id);
      setSubjects(newSubs);
      alert("Subject deleted successfully!");
    } catch(e) { console.error(e); }
  };

  const handleLoadStudents = async () => {
    if (!marksForm.class || !marksForm.subjectCode) return alert("Class and Subject must be selected!");
    setMarksLoading(true);
    try {
      // Fetch config
      const cfg = {};
      marksSubjects.forEach(s => {
         cfg[s.code] = s;
      });
      setSubConfig(cfg);

      // 1. Fetch Existing Marks for this year/term/subject first so promoted/past-year students can be matched cleanly
      const marksMap = {};
      const markDocs = [];
      const qM = query(collection(db, 'schools', schoolId, 'marks'), 
        where('year', '==', marksForm.year),
        where('term', '==', marksForm.term),
        where('subjectCode', '==', marksForm.subjectCode)
      );
      const mSnap = await getDocs(qM);
      mSnap.forEach(d => {
        const md = { id: d.id, ...d.data() };
        marksMap[md.studentRegId] = md;
        markDocs.push(md);
      });

      // 2. Fetch Students and resolve each student's class/section/roll for `marksForm.year`
      const stSnap = await getDocs(collection(db, 'schools', schoolId, 'students'));
      const allStudents = [];
      stSnap.forEach(d => allStudents.push({ id: d.id, ...d.data() }));

      const marksByKey = groupMarksByStudent(markDocs);
      const stList = filterAndResolveClassStudentsForYear(
        allStudents,
        marksForm.class,
        marksForm.section,
        marksForm.year,
        marksByKey,
        { allowEmptySection: false }
      );

      // 3. Map students with marks
      const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
      const validComponents = eObj?.components || [];

      const mapped = stList.map(s => {
        const m = marksMap[s.aRegId] || {};
        
        const config = cfg[marksForm.subjectCode] || subConfig[marksForm.subjectCode] || {};
        let initialTotal = 0;
        
        if (Number(config.writtenFull || 100) > 0) initialTotal += (Number(m.writtenMarks) || 0);
        if (Number(config.vivaFull || 0) > 0) initialTotal += (Number(m.vivaMarks) || 0);
        if (Number(config.practicalFull || 0) > 0) initialTotal += (Number(m.practicalMarks) || 0);

        if (m.components) {
            validComponents.forEach(c => {
                if (m.components[c]) initialTotal += (Number(m.components[c].obtainedMarks) || 0);
            });
        }

        return {
          id: s.id,
          regId: s.aRegId,
          name: s.aNameEn,
          roll: s.aRoll,
          written: m.writtenMarks || '',
          viva: m.vivaMarks || '',
          practical: m.practicalMarks || '',
          components: m.components || {},
          total: initialTotal || ''
        };
      });

      // Sort by roll
      mapped.sort((a, b) => parseInt(a.roll || 0) - parseInt(b.roll || 0));

      setStudents(mapped);
      setStudentsLoaded(true);
    } catch (e) {
      console.error(e);
      alert("Error loading students");
    }
    setMarksLoading(false);
  };

  const handleSaveMarks = async () => {
    setMarksLoading(true);
    try {
      const subjectDetails = marksSubjects.find(s => s.code === marksForm.subjectCode);
      
      for (const st of students) {
        const docId = `${st.regId}_${marksForm.year}_${marksForm.term}_${marksForm.subjectCode}`;
        const w = Number(st.written) || 0;
        const v = Number(st.viva) || 0;
        const p = Number(st.practical) || 0;
        
        const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
        const validComponents = eObj?.components || [];
        const config = subConfig[marksForm.subjectCode] || {};

        // Sum valid component marks + main term marks based on config
        let total = 0;
        if (Number(config.writtenFull || 100) > 0) total += w;
        if (Number(config.vivaFull || 0) > 0) total += v;
        if (Number(config.practicalFull || 0) > 0) total += p;

        if (st.components) {
            validComponents.forEach(c => {
                if(st.components[c]) total += (Number(st.components[c].obtainedMarks) || 0);
            });
        }
        
        const markData = {
          studentRegId: st.regId,
          studentName: st.name,
          class: marksForm.class,
          section: marksForm.section,
          year: marksForm.year,
          term: marksForm.term,
          subjectCode: marksForm.subjectCode,
          subjectEn: subjectDetails ? subjectDetails.subjectEn : '',
          writtenMarks: w,
          vivaMarks: v,
          practicalMarks: p,
          components: st.components || {},
          obtainedMarks: total
        };
        
        await setDoc(doc(db, 'schools', schoolId, 'marks', docId), markData);
      }
      alert("✅ সকল মার্কস সেভ করা হয়েছে।");
    } catch (e) {
      console.error(e);
      alert("Error saving marks");
    }
    setMarksLoading(false);
  };

  const printMarksSheet = () => {
    if (!students || students.length === 0) return alert("প্রথমে শিক্ষার্থী তালিকা লোড করুন!");
    const subjectDetails = marksSubjects.find(s => s.code === marksForm.subjectCode) || {};
    const teacherName = subjectDetails ? subjectDetails.teacher : '';
    const subjectName = subjectDetails ? (subjectDetails.subjectEn || subjectDetails.subjectBn) : '';
    const subjectNameBn = subjectDetails ? subjectDetails.subjectBn : '';
    
    const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
    const examNameBn = eObj?.nameBn || marksForm.term;
    const examNameEn = eObj?.nameEn || marksForm.term;
    const validComponents = eObj?.components || [];
    const config = subConfig[marksForm.subjectCode] || subjectDetails || {};

    const wFm = Number(config.writtenFull || 100);
    const vFm = Number(config.vivaFull || 0);
    const pFm = Number(config.practicalFull || 0);

    const sName = schoolInfo.schoolNameBn || schoolInfo.schoolNameEn || userProfile?.schoolName || 'School Name';
    const sLogo = schoolInfo.logoUrl || userProfile?.logoUrl || '';
    const sAddress = schoolInfo.addressBn || schoolInfo.addressEn || userProfile?.address || '';
    const today = new Date().toLocaleDateString('en-GB');

    // Dynamic Sub-Exam / Component columns
    const subExamColumns = [];
    validComponents.forEach(c => {
      const cFmStr = config.examMarks?.[`${marksForm.term}_${c}`];
      if (cFmStr && Number(cFmStr) > 0) {
        subExamColumns.push({ name: c, fm: Number(cFmStr) });
      } else {
        const hasMarks = students.some(st => st.components?.[c]?.obtainedMarks !== undefined && st.components?.[c]?.obtainedMarks !== '');
        if (hasMarks) {
          subExamColumns.push({ name: c, fm: null });
        }
      }
    });

    let headerThs = '';
    subExamColumns.forEach(sc => {
      headerThs += `<th style="text-align: center; min-width: 65px;">${sc.name}${sc.fm ? `<br/><span style="font-size:11px; font-weight:normal;">(${sc.fm})</span>` : ''}</th>`;
    });
    if (wFm > 0) headerThs += `<th style="text-align: center; min-width: 65px;">Written<br/><span style="font-size:11px; font-weight:normal;">(${wFm})</span></th>`;
    if (vFm > 0) headerThs += `<th style="text-align: center; min-width: 65px;">Viva/MCQ<br/><span style="font-size:11px; font-weight:normal;">(${vFm})</span></th>`;
    if (pFm > 0) headerThs += `<th style="text-align: center; min-width: 65px;">Practical<br/><span style="font-size:11px; font-weight:normal;">(${pFm})</span></th>`;
    headerThs += `<th style="text-align: center; width: 75px;">Total<br/><span style="font-size:11px; font-weight:normal;">(মোট)</span></th>`;

    let rows = '';
    students.forEach(st => {
      let compTds = '';
      subExamColumns.forEach(sc => {
        const val = st.components?.[sc.name]?.obtainedMarks;
        compTds += `<td style="text-align: center; font-weight: 600;">${val !== undefined && val !== null && val !== '' ? val : '-'}</td>`;
      });

      rows += `
        <tr>
          <td style="text-align: center; font-weight: bold;">${st.roll}</td>
          <td style="text-align: left; font-weight: 600;">${st.name}</td>
          <td style="text-align: center; color: #475569;">${st.regId || '-'}</td>
          ${compTds}
          ${wFm > 0 ? `<td style="text-align: center;">${st.written !== undefined && st.written !== '' ? st.written : '-'}</td>` : ''}
          ${vFm > 0 ? `<td style="text-align: center;">${st.viva !== undefined && st.viva !== '' ? st.viva : '-'}</td>` : ''}
          ${pFm > 0 ? `<td style="text-align: center;">${st.practical !== undefined && st.practical !== '' ? st.practical : '-'}</td>` : ''}
          <td style="text-align: center; font-weight: bold; color: #1e3a8a; font-size: 13.5px;">${st.total !== undefined ? st.total : '-'}</td>
        </tr>
      `;
    });

    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Marks Sheet - ${marksForm.class} ${subjectName}</title>
        <style>
            @page { size: A4 portrait; margin: 12mm; }
            body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; -webkit-print-color-adjust: exact; print-color-adjust: exact;}
            .header { text-align: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 10px; margin-bottom: 16px; }
            .info-grid { display: flex; justify-content: space-between; margin-bottom: 16px; font-size: 13.5px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; }
            table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-bottom: 25px; }
            th, td { border: 1px solid #475569; padding: 7px 6px; }
            th { background-color: #f1f5f9; color: #0f172a; text-align: center; font-weight: bold; }
            .sign-area { display: flex; justify-content: space-between; margin-top: 50px; font-size: 12.5px; font-weight: bold; padding: 0 20px; }
            .sign-box { border-top: 1.5px solid #0f172a; width: 180px; text-align: center; padding-top: 5px; }
            .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.12; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            .watermark img { width: 100%; height: 100%; object-fit: contain; }
        </style>
    </head>
    <body>
        ${sLogo ? `<div class="watermark"><img src="${sLogo}" alt="Watermark" /></div>` : ''}
        <div class="header">
            ${sLogo ? `<img src="${sLogo}" alt="Logo" style="height:55px; margin-bottom:6px;" />` : ''}
            <h1 style="margin: 0; font-size: 22px; color: #0f172a; text-transform: uppercase;">${sName}</h1>
            ${sAddress ? `<p style="margin: 3px 0; font-size: 12px; color: #475569;">${sAddress}</p>` : ''}
            <div style="margin-top: 6px; font-size: 15px; font-weight: bold; color: #1e3a8a; text-transform: uppercase;">
              MARKS SHEET - ${examNameBn} ${examNameEn && examNameEn !== examNameBn ? `(${examNameEn})` : ''} (${marksForm.year})
            </div>
            ${subExamColumns.length > 0 ? `
              <div style="font-size: 12px; color: #047857; margin-top: 3px; font-weight: 600;">
                অন্তর্ভুক্ত সাব-পরীক্ষা (Sub-Exams): ${subExamColumns.map(c => `${c.name}${c.fm ? ` (${c.fm})` : ''}`).join(', ')}
              </div>
            ` : ''}
        </div>
        <div class="info-grid">
            <div>
                <b>Class:</b> ${marksForm.class} <br>
                <b>Section:</b> ${marksForm.section || 'All'} <br>
                <b>Subject:</b> ${subjectName} ${subjectNameBn && subjectNameBn !== subjectName ? `(${subjectNameBn})` : ''} (${marksForm.subjectCode})
            </div>
            <div style="text-align: right;">
                <b>Subject Teacher:</b> ${teacherName || '_________________'} <br>
                <b>Total Students:</b> ${students.length} জন <br>
                <b>Print Date:</b> ${today}
            </div>
        </div>
        <table>
            <thead>
                <tr>
                    <th style="width: 50px; text-align: center;">Roll</th>
                    <th style="text-align: left; padding-left: 8px;">Student Name</th>
                    <th style="width: 80px; text-align: center;">Student ID</th>
                    ${headerThs}
                </tr>
            </thead>
            <tbody>
                ${rows.length > 0 ? rows : '<tr><td colspan="8" style="text-align: center;">No students found</td></tr>'}
            </tbody>
        </table>
        <div class="sign-area">
            <div class="sign-box">Subject Teacher</div>
            <div class="sign-box">Principal / Head</div>
        </div>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
    </body>
    </html>
    `;

    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
  };

  const printBlankMarksSheet = () => {
    if (!students || students.length === 0) return alert("প্রথমে শিক্ষার্থী তালিকা লোড করুন!");
    const subjectDetails = marksSubjects.find(s => s.code === marksForm.subjectCode) || {};
    const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
    const validComponents = eObj?.components || [];
    const config = subConfig[marksForm.subjectCode] || subjectDetails || {};

    const wFm = Number(config.writtenFull || 100);
    const vFm = Number(config.vivaFull || 0);
    const pFm = Number(config.practicalFull || 0);

    const sName = schoolInfo.schoolNameBn || schoolInfo.schoolNameEn || userProfile?.schoolName || 'বিদ্যালয়ের নাম';
    const sAddress = schoolInfo.addressBn || schoolInfo.addressEn || userProfile?.address || '';
    const sLogo = schoolInfo.logoUrl || userProfile?.logoUrl || '';

    // Sub-exam / components list
    const subExamColumns = [];
    validComponents.forEach(c => {
      const cFmStr = config.examMarks?.[`${marksForm.term}_${c}`];
      if (cFmStr && Number(cFmStr) > 0) {
        subExamColumns.push({ name: c, fm: Number(cFmStr) });
      } else {
        subExamColumns.push({ name: c, fm: '-' });
      }
    });

    let headerThs = '';
    if (subExamColumns.length > 0) {
      subExamColumns.forEach(sc => {
        headerThs += `<th style="width: 75px; text-align:center;">${sc.name}<br/><span style="font-size:11px; font-weight:normal;">(${sc.fm !== '-' ? sc.fm : 'নম্বর'})</span></th>`;
      });
    }
    if (wFm > 0) headerThs += `<th style="width: 75px; text-align:center;">লিখিত / CQ<br/><span style="font-size:11px; font-weight:normal;">(${wFm})</span></th>`;
    if (vFm > 0) headerThs += `<th style="width: 70px; text-align:center;">নৈর্ব্যক্তিক / MCQ<br/><span style="font-size:11px; font-weight:normal;">(${vFm})</span></th>`;
    if (pFm > 0) headerThs += `<th style="width: 75px; text-align:center;">ব্যবহারিক / Viva<br/><span style="font-size:11px; font-weight:normal;">(${pFm})</span></th>`;
    headerThs += `<th style="width: 80px; text-align:center;">মোট নম্বর<br/><span style="font-size:11px; font-weight:normal;">(Total)</span></th>`;
    headerThs += `<th style="width: 70px; text-align:center;">প্রাপ্ত গ্রেড</th>`;
    headerThs += `<th style="width: 85px; text-align:center;">মন্তব্য</th>`;

    let rowsHTML = '';
    students.forEach((st, idx) => {
      rowsHTML += `
      <tr>
        <td style="text-align:center; font-weight:bold;">${idx + 1}</td>
        <td style="text-align:center; font-weight:bold; font-size:14px;">${st.roll}</td>
        <td style="text-align:center;">${st.regId || '-'}</td>
        <td style="font-weight:600; padding-left:8px;">${st.name}</td>
        ${subExamColumns.map(() => '<td style="text-align:center;">&nbsp;</td>').join('')}
        ${wFm > 0 ? '<td style="text-align:center;">&nbsp;</td>' : ''}
        ${vFm > 0 ? '<td style="text-align:center;">&nbsp;</td>' : ''}
        ${pFm > 0 ? '<td style="text-align:center;">&nbsp;</td>' : ''}
        <td style="text-align:center;">&nbsp;</td>
        <td style="text-align:center;">&nbsp;</td>
        <td style="text-align:center;">&nbsp;</td>
      </tr>`;
    });

    const fullHTML = `<!DOCTYPE html><html><head><title>Blank Mark Sheet - ${subjectDetails.subjectEn || ''}</title>
    <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: 'Tiro Bangla', sans-serif; margin: 0; padding: 10px; color: #0f172a; }
      .sheet-box { width: 100%; box-sizing: border-box; }
      .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 12px; position: relative; }
      .logo { height: 55px; position: absolute; left: 0; top: 0; }
      .school-name { font-size: 22px; font-weight: bold; margin: 0; text-transform: uppercase; }
      .school-address { font-size: 13px; color: #475569; margin: 2px 0; }
      .sheet-badge { display: inline-block; background: #0f172a; color: #fff; font-size: 15px; font-weight: bold; padding: 4px 22px; border-radius: 4px; margin-top: 6px; letter-spacing: 0.5px; }
      .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 15px; margin: 10px 0; background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; font-size: 13px; }
      .meta-item b { color: #0f172a; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th, td { border: 1px solid #475569; padding: 5px 6px; font-size: 12px; height: 26px; }
      th { background: #f1f5f9; color: #0f172a; font-weight: bold; }
      .footer { display: flex; justify-content: space-between; margin-top: 45px; padding: 0 30px; }
      .sig-line { border-top: 1.5px solid #0f172a; width: 180px; text-align: center; padding-top: 5px; font-size: 12.5px; font-weight: bold; }
      .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.12; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .watermark img { width: 100%; height: 100%; object-fit: contain; }
    </style></head><body>
      <div class="sheet-box">
        ${sLogo ? `<div class="watermark"><img src="${sLogo}" alt="Watermark" /></div>` : ''}
        <div class="header">
          ${sLogo ? `<img src="${sLogo}" class="logo" />` : ''}
          <div class="school-name">${sName}</div>
          <div class="school-address">${sAddress}</div>
          <div class="sheet-badge">নম্বর গ্রহণ ও মূল্যায়ন শিট (BLANK MARK SHEET)</div>
        </div>

        <div class="meta-grid">
          <div class="meta-item">পরীক্ষার নাম: <b>${marksForm.term}</b></div>
          <div class="meta-item">শিক্ষাবর্ষ: <b>${marksForm.year}</b></div>
          <div class="meta-item">শ্রেণি ও শাখা: <b>${marksForm.class} ${marksForm.section ? `(${marksForm.section})` : ''}</b></div>
          <div class="meta-item">বিষয়: <b>${subjectDetails.subjectBn || subjectDetails.subjectEn || ''} (${subjectDetails.code || ''})</b></div>
          <div class="meta-item">বিষয় শিক্ষক: <b>${subjectDetails.teacher || 'সকল'}</b></div>
          <div class="meta-item">মোট পরীক্ষার্থী: <b>${students.length} জন</b></div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px; text-align:center;">ক্রমিক</th>
              <th style="width: 50px; text-align:center;">রোল নং</th>
              <th style="width: 85px; text-align:center;">আইডি নং</th>
              <th style="text-align:left; padding-left:8px;">শিক্ষার্থীর নাম</th>
              ${headerThs}
            </tr>
          </thead>
          <tbody>${rowsHTML}</tbody>
        </table>

        <div class="footer">
          <div>
            <div style="font-size:12px; margin-bottom:25px;">তারিখ: ____________________</div>
            <div class="sig-line">পরীক্ষক / বিষয় শিক্ষকের স্বাক্ষর</div>
          </div>
          <div style="display:flex; flex-direction:column; justify-content:flex-end;">
            <div class="sig-line">অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর ও সিল</div>
          </div>
        </div>
      </div>
      <script>setTimeout(() => window.print(), 700);</script>
    </body></html>`;

    const w = window.open('', '_blank');
    if (!w) alert("পপ-আপ উইন্ডো ব্লক করা আছে, অনুগ্রহ করে ব্রাউজার থেকে অনুমতি দিন।");
    else { w.document.write(fullHTML); w.document.close(); }
  };

  // Get deduplicated class names and aggregate all sections across class rows (e.g. Play-A & Play-B)
  const uniqueClassNames = getUniqueClassNames(classesList);
  const activeSections = getSectionsForClass(classesList, marksForm.class);

  return (
    <div className={styles.marksApp}>
      <div className={styles.tabs} style={{ marginTop: '10px' }}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'subject' ? styles.active : ''}`}
          onClick={() => setActiveTab('subject')}
        >
          সাবজেক্ট সেটিংস (Exam Config)
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'marks' ? styles.active : ''}`}
          onClick={() => setActiveTab('marks')}
        >
          মার্কস এন্ট্রি (Marks Input)
        </button>
      </div>

      {activeTab === 'subject' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📚 সাবজেক্ট এন্ট্রি (Bilingual)</h3>
          <p style={{ fontSize: '13px', color: '#475569', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '8px 12px', borderRadius: '8px', marginBottom: '16px' }}>
            ℹ️ প্রতিটি ক্লাসের জন্য সাবজেক্ট একবার সেট করলে তা ঐ ক্লাসের <b>সকল সেকশনের (যেমন: A, B)</b> জন্য প্রযোজ্য হবে; মার্ক এন্ট্রির সময় সেকশন অনুযায়ী শিক্ষার্থী তালিকা আলাদা হবে।
          </p>
          
          <div className={styles.formGrid} style={{ gridTemplateColumns: 'repeat(5, 1fr)', gap: '15px' }}>
            <div className={styles.formGroup}>
              <label>Class *</label>
              <select className={styles.formControl} name="class" value={subForm.class} onChange={handleSubChange}>
                {uniqueClassNames.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Subject Code</label>
              <input type="text" className={styles.formControl} name="code" value={subForm.code} onChange={handleSubChange} placeholder="101" />
            </div>
            <div className={styles.formGroup}>
              <label>Subject Name (EN) *</label>
              <input type="text" className={styles.formControl} name="subjectEn" value={subForm.subjectEn} onChange={handleSubChange} placeholder="Mathematics" />
            </div>
            <div className={styles.formGroup}>
              <label>Subject Name (BN)</label>
              <input type="text" className={styles.formControl} name="subjectBn" value={subForm.subjectBn} onChange={handleSubChange} placeholder="গণিত" />
            </div>
            <div className={styles.formGroup}>
              <label>Teacher Name</label>
              <select className={styles.formControl} name="teacher" value={subForm.teacher} onChange={handleSubChange}>
                <option value="">-- Select Teacher --</option>
                {teachersList.map(t => <option key={t.id} value={t.nameEn || t.nameBn || t.name}>{t.nameEn || t.nameBn || t.name}</option>)}
              </select>
            </div>
          </div>

          <div style={{ marginTop: '30px', padding: '20px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc' }}>
             <h4 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', marginBottom: '15px', textTransform: 'uppercase' }}>
               Main Term (Written + Viva + Practical) Full Marks
             </h4>
             <div className={styles.formGrid} style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '15px', alignItems: 'end' }}>
               <div className={styles.formGroup}>
                 <label>WRITTEN FULL</label>
                 <input type="number" className={styles.formControl} name="writtenFull" value={subForm.writtenFull} onChange={handleSubChange} />
               </div>
               <div className={styles.formGroup}>
                 <label>VIVA FULL</label>
                 <input type="number" className={styles.formControl} name="vivaFull" value={subForm.vivaFull} onChange={handleSubChange} />
               </div>
               <div className={styles.formGroup}>
                 <label>PRACTICAL FULL</label>
                 <input type="number" className={styles.formControl} name="practicalFull" value={subForm.practicalFull} onChange={handleSubChange} />
               </div>
               <div className={styles.formGroup} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                 <input type="checkbox" id="is4th" name="is4thSubject" checked={subForm.is4thSubject} onChange={handleSubChange} style={{ width: '18px', height: '18px' }} />
                 <label htmlFor="is4th" style={{ margin: 0, fontWeight: 'bold' }}>Is 4th Subject?</label>
               </div>
             </div>
          </div>

          <div style={{ marginTop: '20px', padding: '20px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#f8fafc' }}>
             <h4 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', marginBottom: '15px', textTransform: 'uppercase' }}>
               Component (Sub-Exams) Full Marks
             </h4>
             <div className={styles.formGrid} style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px' }}>
                {examsList.map(e => (
                  <React.Fragment key={e.id}>
                    {(e.components || []).map(comp => (
                      <div className={styles.formGroup} key={comp}>
                        <label style={{ fontSize: '11px', textTransform: 'uppercase' }}>{e.nameEn || e.name} {comp}</label>
                        <input type="number" className={styles.formControl} name={`examMarks_${e.nameEn || e.name}_${comp}`} value={subForm.examMarks?.[`${e.nameEn || e.name}_${comp}`] || ''} placeholder="e.g. 10" onChange={handleSubChange} />
                      </div>
                    ))}
                  </React.Fragment>
                ))}
             </div>
          </div>

          <div style={{ marginTop: '20px' }}>
             <button className={`${styles.btn} ${styles.btnGreen}`} onClick={handleSaveSubject} disabled={subLoading}>
               {subLoading ? '⏳ Saving...' : '💾 সেভ করুন'}
             </button>
          </div>

          {/* Table to show saved subjects */}
          <div style={{ marginTop: '30px', padding: '15px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className={styles.formGroup} style={{ margin: 0, flex: '1 1 200px' }}>
              <label style={{ fontSize: '12px' }}>Class Filter</label>
              <select className={styles.formControl} value={subjectClassFilter} onChange={e => setSubjectClassFilter(e.target.value)}>
                <option value="">-- All Classes --</option>
                {uniqueClassNames.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className={styles.formGroup} style={{ margin: 0, flex: '2 1 300px' }}>
              <label style={{ fontSize: '12px' }}>Search Subject (Code/Name)</label>
              <input type="text" className={styles.formControl} placeholder="Type Subject Name or Code..." value={subjectSearchQuery} onChange={e => setSubjectSearchQuery(e.target.value)} />
            </div>
          </div>
          
          <div style={{ marginTop: '20px', overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>শ্রেণি (Class)</th>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>বিষয় (Subject)</th>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>লিখিত (Written)</th>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>মৌখিক (Viva)</th>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>ব্যবহারিক (Practical)</th>
                  {examsList.map(e => (
                    <React.Fragment key={e.id}>
                      {(e.components || []).map(comp => (
                        <th key={comp} style={{ textTransform:'uppercase', fontSize:'11.5px', color: '#0f172a', fontWeight: '800', padding: '14px 16px' }}>
                          {e.nameEn || e.name}<br/>
                          <span style={{ color: '#2563eb' }}>{comp}</span>
                        </th>
                      ))}
                    </React.Fragment>
                  ))}
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>৪র্থ বিষয়?</th>
                  <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800', textAlign: 'right' }}>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {subjects.length === 0 ? (
                  <tr>
                    <td colSpan="15" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                      কোনো বিষয় এখনো যুক্ত করা হয়নি।
                    </td>
                  </tr>
                ) : null}
                {subjects.filter(s => {
                  if (subjectClassFilter && s.class !== subjectClassFilter) return false;
                  if (subjectSearchQuery) {
                    const q = subjectSearchQuery.toLowerCase();
                    return (s.subjectEn && s.subjectEn.toLowerCase().includes(q)) || 
                           (s.subjectBn && s.subjectBn.toLowerCase().includes(q)) || 
                           (s.code && s.code.toLowerCase().includes(q));
                  }
                  return true;
                }).map(s => (
                  <tr 
                    key={s.id} 
                    style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={e => e.currentTarget.style.background = '#ffffff'}
                  >
                    <td style={{ padding: '14px 16px', fontWeight: '800', color: '#0f172a', fontSize: '14.5px' }}>
                      <span style={{ display: 'inline-block', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '3px 10px', borderRadius: '6px' }}>
                        {s.class}
                      </span>
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: '700', color: '#0f172a', fontSize: '14.5px' }}>
                      <div>{s.subjectEn}</div>
                      {s.subjectBn && <div style={{ fontSize: '12.5px', color: '#64748b', fontWeight: '500' }}>{s.subjectBn}</div>}
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: '700', color: '#0f172a' }}>{s.writtenFull || '-'}</td>
                    <td style={{ padding: '14px 16px', fontWeight: '600', color: '#0f172a' }}>{s.vivaFull || '-'}</td>
                    <td style={{ padding: '14px 16px', fontWeight: '600', color: '#0f172a' }}>{s.practicalFull || '-'}</td>
                    
                    {examsList.map(e => (
                      <React.Fragment key={e.id}>
                        {(e.components || []).map(comp => (
                          <td key={comp} style={{ padding: '14px 16px', fontWeight: '600', color: '#0f172a' }}>
                            {s.examMarks?.[`${e.nameEn || e.name}_${comp}`] || '-'}
                          </td>
                        ))}
                      </React.Fragment>
                    ))}
                    <td style={{ padding: '14px 16px' }}>
                      {s.is4thSubject ? (
                        <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '3px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: '700' }}>
                          ✅ হ্যাঁ
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>-</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button onClick={() => handleEditSubject(s)} style={{ background: '#2563eb', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>এডিট</button>
                        <button onClick={() => handleDeleteSubject(s.id)} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>ডিলিট</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {activeTab === 'marks' && (
        <div className={styles.card} style={{ background: 'transparent', boxShadow: 'none', padding: 0, borderTop: 'none' }}>
          
          <div className={styles.filterBar}>
            <div className={styles.formGroup}>
              <label>Academic Year</label>
              <input type="text" list="marksYearOptions" className={styles.formControl} name="year" value={marksForm.year} onChange={handleMarksChange} />
              <datalist id="marksYearOptions">
                {availableYears.map(y => <option key={y} value={y} />)}
              </datalist>
            </div>
            <div className={styles.formGroup}>
              <label>Exam Term</label>
              <select className={styles.formControl} name="term" value={marksForm.term} onChange={handleMarksChange}>
                {examsList.length > 0 ? (
                  examsList.map(e => (
                    <option key={e.id} value={e.nameEn || e.name}>{e.nameBn || e.name}</option>
                  ))
                ) : (
                  <>
                    <option value="1st Term">১ম সাময়িক</option>
                    <option value="2nd Term">২য় সাময়িক</option>
                    <option value="Final Term">বার্ষিক পরীক্ষা</option>
                  </>
                )}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Class</label>
              <select className={styles.formControl} name="class" value={marksForm.class} onChange={handleMarksChange}>
                {uniqueClassNames.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Section</label>
              <select className={styles.formControl} name="section" value={marksForm.section} onChange={handleMarksChange}>
                <option value="">-- All --</option>
                {activeSections.map((sec, idx) => (
                  <option key={idx} value={sec}>{sec}</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Subject</label>
              <select className={styles.formControl} name="subjectCode" value={marksForm.subjectCode} onChange={handleMarksChange}>
                {marksSubjects.length === 0 && <option value="">No subjects found</option>}
                {marksSubjects.map(s => (
                  <option key={s.id} value={s.code}>{s.subjectEn} ({s.code})</option>
                ))}
              </select>
            </div>
            
            <button className={styles.searchBtn} onClick={handleLoadStudents} disabled={marksLoading}>
              {marksLoading ? '⏳ Loading...' : 'Search Students'}
            </button>
          </div>

          {studentsLoaded && (
            <div className={styles.card} style={{ padding: '20px' }}>
              {students.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>No students found for this selection.</p>
              ) : (
                <>
                  <div className={styles.summaryHeader}>
                    <div className={styles.studentCount}>Student List ({students.length})</div>
                    <div className={styles.summaryText}>
                      {(() => {
                         const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
                         const config = subConfig[marksForm.subjectCode] || {};
                         const subName = marksSubjects.find(s => s.code === marksForm.subjectCode)?.subjectEn || '';
                         
                         let totalFm = 0;
                         const wFm = Number(config.writtenFull || 100);
                         const vFm = Number(config.vivaFull || 0);
                         const pFm = Number(config.practicalFull || 0);
                         const mainFm = wFm + vFm + pFm;
                         totalFm += mainFm;
                         
                         return (
                           <>
                             <span>Subject: {subName}</span>
                             {eObj?.components?.map(c => {
                                const cFmStr = config.examMarks?.[`${marksForm.term}_${c}`];
                                if (!cFmStr || Number(cFmStr) <= 0) return null;
                                const cFm = Number(cFmStr);
                                totalFm += cFm;
                                return <span key={c}>{c}: {cFm}</span>
                             })}
                             {wFm > 0 && <span>Written: {wFm}</span>}
                             {vFm > 0 && <span>Viva: {vFm}</span>}
                             {pFm > 0 && <span>Practical: {pFm}</span>}
                             <strong className={styles.totalMark}>Total = {totalFm}</strong>
                           </>
                         )
                      })()}
                    </div>
                  </div>
                  
                  <div className={styles.blueHeaderTable}>
                    <table>
                      <thead>
                        <tr>
                          <th rowSpan="2" style={{ width: '60px' }}>Roll</th>
                          <th rowSpan="2" style={{ width: '100px' }}>Student ID</th>
                          <th rowSpan="2" style={{ textAlign: 'left' }}>Student Name</th>
                          {examsList.find(e => (e.nameEn || e.name) === marksForm.term)?.components?.map(comp => {
                             const cFmStr = subConfig[marksForm.subjectCode]?.examMarks?.[`${marksForm.term}_${comp}`];
                             if (!cFmStr || Number(cFmStr) <= 0) return null;
                             const cFm = Number(cFmStr);
                             return <th key={comp} rowSpan="2">{comp} ({cFm})</th>
                          })}
                          {(() => {
                             const config = subConfig[marksForm.subjectCode] || {};
                             const wFm = Number(config.writtenFull || 100);
                             const vFm = Number(config.vivaFull || 0);
                             const pFm = Number(config.practicalFull || 0);
                             const mainFm = wFm + vFm + pFm;
                             const cols = (wFm > 0 ? 1 : 0) + (vFm > 0 ? 1 : 0) + (pFm > 0 ? 1 : 0);
                             if (cols === 0) return null;
                             return (
                               <th colSpan={cols}>{marksForm.term} ({mainFm})</th>
                             )
                          })()}
                          <th rowSpan="2" style={{ width: '80px' }}>Total</th>
                        </tr>
                        <tr>
                          {(() => {
                             const config = subConfig[marksForm.subjectCode] || {};
                             const wFm = Number(config.writtenFull || 100);
                             const vFm = Number(config.vivaFull || 0);
                             const pFm = Number(config.practicalFull || 0);
                             return (
                               <>
                                 {wFm > 0 && <th style={{ background: '#1e3a8a' }}>Written ({wFm})</th>}
                                 {vFm > 0 && <th style={{ background: '#1e3a8a' }}>Viva ({vFm})</th>}
                                 {pFm > 0 && <th style={{ background: '#1e3a8a' }}>Practical ({pFm})</th>}
                               </>
                             )
                          })()}
                        </tr>
                      </thead>
                      <tbody>
                        {students.map((s, index) => {
                          const eObj = examsList.find(e => (e.nameEn || e.name) === marksForm.term);
                          const validComponents = eObj?.components || [];
                          
                          const recalculateTotal = (st) => {
                             const config = subConfig[marksForm.subjectCode] || {};
                             let t = 0;
                             if (Number(config.writtenFull || 100) > 0) t += (Number(st.written)||0);
                             if (Number(config.vivaFull || 0) > 0) t += (Number(st.viva)||0);
                             if (Number(config.practicalFull || 0) > 0) t += (Number(st.practical)||0);
                             
                             if (st.components) {
                                validComponents.forEach(c => {
                                  if(st.components[c]) t += (Number(st.components[c].obtainedMarks)||0);
                                });
                             }
                             return t;
                          };

                          return (
                          <tr key={s.id}>
                            <td style={{ textAlign: 'center' }}>{s.roll}</td>
                            <td style={{ fontSize: '11px', color: '#64748b', textAlign: 'center' }}>{s.regId}</td>
                            <td style={{ textAlign: 'left', fontWeight: 'bold' }}>{s.name}</td>
                            {validComponents.map(comp => {
                              const cFmStr = subConfig[marksForm.subjectCode]?.examMarks?.[`${marksForm.term}_${comp}`];
                              if (!cFmStr || Number(cFmStr) <= 0) return null;
                              return (
                              <td key={comp} style={{ textAlign: 'center' }}>
                                <input 
                                    type="number" 
                                    className={styles.obtainedInput} 
                                    value={s.components?.[comp]?.obtainedMarks || ''}
                                    onChange={(e) => {
                                      const newSt = [...students];
                                      if(!newSt[index].components) newSt[index].components = {};
                                      newSt[index].components[comp] = { obtainedMarks: Number(e.target.value) };
                                      newSt[index].total = recalculateTotal(newSt[index]);
                                      setStudents(newSt);
                                    }}
                                  />
                              </td>
                              );
                            })}
                            {Number(subConfig[marksForm.subjectCode]?.writtenFull || 100) > 0 && <td style={{ textAlign: 'center' }}>
                                  <input 
                                    type="number" 
                                    className={styles.obtainedInput} 
                                    value={s.written}
                                    onChange={(e) => {
                                      const newSt = [...students];
                                      newSt[index].written = e.target.value;
                                      newSt[index].total = recalculateTotal(newSt[index]);
                                      setStudents(newSt);
                                    }}
                                  />
                            </td>}
                            {Number(subConfig[marksForm.subjectCode]?.vivaFull || 0) > 0 && <td style={{ textAlign: 'center' }}>
                                  <input 
                                    type="number" 
                                    className={styles.obtainedInput} 
                                    value={s.viva}
                                    onChange={(e) => {
                                      const newSt = [...students];
                                      newSt[index].viva = e.target.value;
                                      newSt[index].total = recalculateTotal(newSt[index]);
                                      setStudents(newSt);
                                    }}
                                  />
                            </td>}
                            {Number(subConfig[marksForm.subjectCode]?.practicalFull || 0) > 0 && <td style={{ textAlign: 'center' }}>
                                  <input 
                                    type="number" 
                                    className={styles.obtainedInput} 
                                    value={s.practical}
                                    onChange={(e) => {
                                      const newSt = [...students];
                                      newSt[index].practical = e.target.value;
                                      newSt[index].total = recalculateTotal(newSt[index]);
                                      setStudents(newSt);
                                    }}
                                  />
                            </td>}
                            <td style={{textAlign:'center', fontWeight:'bold', fontSize:'16px', color:'#059669'}}>{s.total}</td>
                          </tr>
                        )})}
                      </tbody>
                    </table>
                  </div>
                  <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                    <button 
                      className={styles.searchBtn} 
                      onClick={printBlankMarksSheet}
                      disabled={marksLoading}
                      style={{ background: '#0284c7', padding: '10px 20px', color: 'white', fontWeight: 'bold' }}
                    >
                      📝 ফাঁকা মার্কশিট প্রিন্ট
                    </button>
                    <button 
                      className={styles.searchBtn} 
                      onClick={printMarksSheet}
                      disabled={marksLoading}
                      style={{ background: '#10b981', padding: '10px 20px' }}
                    >
                      🖨️ মার্কসহ শিট প্রিন্ট
                    </button>
                    <button 
                      className={styles.searchBtn} 
                      onClick={handleSaveMarks}
                      disabled={marksLoading}
                      style={{ background: '#059669', padding: '10px 20px' }}
                    >
                      {marksLoading ? '⏳ Saving...' : '💾 সকল মার্কস সেভ করুন'}
                    </button>
                  </div>
                  <div style={{ clear: 'both' }}></div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MarksEntry;
