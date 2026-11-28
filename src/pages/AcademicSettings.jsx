import React, { useState, useEffect, useMemo } from 'react';
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './SchoolClientConfig.module.css';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';

const AcademicSettings = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [activeTab, setActiveTab] = useState('academic_year');
  const [loading, setLoading] = useState(true);

  // Data Arrays
  const [classes, setClasses] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [gradingRules, setGradingRules] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [currentYear, setCurrentYear] = useState('');

  // Form States
  const [classForm, setClassForm] = useState({ name: '', section: '', tuitionFee: '', admissionFee: '' });
  const [editingClassId, setEditingClassId] = useState(null);
  const [editClassModal, setEditClassModal] = useState({
    isOpen: false,
    id: null,
    name: '',
    section: '',
    tuitionFee: '',
    admissionFee: ''
  });
  const [calendarForm, setCalendarForm] = useState({ title: '', date: '', endDate: '', isRange: false, type: 'Holiday' });
  const [gradingForm, setGradingForm] = useState({ min: '', max: '', grade: '', point: '', remarksEn: '', remarksBn: '' });
  const [editingGradeId, setEditingGradeId] = useState(null);
  const [yearInput, setYearInput] = useState('');
  
  const [exams, setExams] = useState([]);
  const [examForm, setExamForm] = useState({ nameEn: '', nameBn: '', components: '' });
  
  const [routines, setRoutines] = useState([]);
  const [routineForm, setRoutineForm] = useState({ class: '', section: '', day: 'Saturday', periods: [] });
  const daysOfWeek = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  // Teachers and Subjects state for Class Routine Selection
  const [teachersList, setTeachersList] = useState([]);
  const [subjectsList, setSubjectsList] = useState([]);
  const [routineFilterClass, setRoutineFilterClass] = useState('');
  const [routineFilterDay, setRoutineFilterDay] = useState('');

  // School Profile State for Printing & Branding
  const [schoolInfo, setSchoolInfo] = useState({});

  // Exam Routine States
  const [examRoutines, setExamRoutines] = useState([]);
  const [examRoutineForm, setExamRoutineForm] = useState({
    id: '',
    examCategory: 'main', // 'main' | 'sub'
    mainExamName: '',
    subExamName: '',
    customSubExam: '',
    examName: '',
    className: '',
    section: '',
    academicYear: '',
    instructions: '১. পরীক্ষা শুরুর ১৫ মিনিট পূর্বে পরীক্ষা হলে উপস্থিত হতে হবে।\n২. পরীক্ষার হলে কোনো প্রকার মোবাইল বা অননুমোদিত সরঞ্জাম আনা সম্পূর্ণ নিষিদ্ধ।\n৩. প্রবেশপত্র ও প্রয়োজনীয় শিক্ষা উপকরণ সাথে রাখতে হবে।',
    schedules: [
      { id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }
    ]
  });

  useEffect(() => {
    if (schoolId) {
      fetchAcademicData();
    }
  }, [schoolId]);

  const fetchAcademicData = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      // Fetch school root & global settings for accurate branding (name, logo, address, phone)
      let mergedInfo = {};
      try {
        const rootSchoolSnap = await getDoc(doc(db, 'schools', schoolId));
        if (rootSchoolSnap.exists()) {
          mergedInfo = { ...rootSchoolSnap.data() };
        }
        const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (schoolSnap.exists()) {
          mergedInfo = { ...mergedInfo, ...schoolSnap.data() };
        }
        setSchoolInfo(mergedInfo);
      } catch (err) {
        console.error("Error fetching school profile:", err);
      }

      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        const loadedClasses = (data.classes || []).map((c, idx) => {
          if (typeof c === 'string') {
            return { id: `cls_${idx}_${c}`, name: c, section: '', tuitionFee: 0, admissionFee: 0 };
          }
          return {
            ...c,
            id: c.id || `cls_${idx}_${c.name || 'class'}_${c.section || ''}`
          };
        });
        setClasses(loadedClasses);
        setCalendarEvents(data.calendarEvents || []);
        const rules = (data.gradingRules || []).map((g, idx) => ({
          ...g,
          id: g.id || `gr_${idx}_${Date.now()}`
        }));
        setGradingRules(rules);
        setAcademicYears(data.academicYears || []);
        setCurrentYear(data.currentYear || '');
        setExams(data.exams || []);
        setRoutines(data.routines || []);
        setExamRoutines(data.examRoutines || []);
      }

      // Fetch Staff / Teachers
      try {
        const staffSnap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
        const tList = [];
        staffSnap.forEach(d => tList.push({ id: d.id, ...d.data() }));
        tList.sort((a, b) => (a.nameEn || a.nameBn || a.name || '').localeCompare(b.nameEn || b.nameBn || b.name || ''));
        setTeachersList(tList);
      } catch (err) {
        console.error("Error fetching teachers in AcademicSettings:", err);
      }

      // Fetch Subjects
      try {
        const subSnap = await getDocs(collection(db, 'schools', schoolId, 'subjects'));
        const sList = [];
        subSnap.forEach(d => sList.push({ id: d.id, ...d.data() }));
        setSubjectsList(sList);
      } catch (err) {
        console.error("Error fetching subjects in AcademicSettings:", err);
      }
    } catch (error) {
      console.error("Error fetching academic data:", error);
    }
    setLoading(false);
  };

  const saveData = async (newClasses, newCalendarEvents, newGradingRules, newAcademicYears, newCurrentYear, newExams, newRoutines, newExamRoutines) => {
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'academic'), {
        classes: newClasses || classes,
        calendarEvents: newCalendarEvents || calendarEvents,
        gradingRules: newGradingRules || gradingRules,
        academicYears: newAcademicYears || academicYears,
        currentYear: newCurrentYear !== undefined ? newCurrentYear : currentYear,
        exams: newExams || exams,
        routines: newRoutines || routines,
        examRoutines: newExamRoutines || examRoutines
      });
    } catch (error) {
      console.error("Error saving data:", error);
      alert("Failed to save to database");
    }
  };

  // Exam Routine Handlers
  const getDayNameFromDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const bnDays = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
    const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayIdx = d.getDay();
    return `${bnDays[dayIdx]} (${enDays[dayIdx]})`;
  };

  const handleAddScheduleRow = () => {
    setExamRoutineForm(prev => ({
      ...prev,
      schedules: [
        ...prev.schedules,
        { id: Date.now().toString(), date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }
      ]
    }));
  };

  const handleRemoveScheduleRow = (index) => {
    setExamRoutineForm(prev => {
      const updated = prev.schedules.filter((_, i) => i !== index);
      return { 
        ...prev, 
        schedules: updated.length > 0 ? updated : [{ id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }] 
      };
    });
  };

  const handleScheduleChange = (index, field, value) => {
    setExamRoutineForm(prev => {
      const updated = [...prev.schedules];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'date') {
        updated[index].day = getDayNameFromDate(value);
      }
      return { ...prev, schedules: updated };
    });
  };

  const handleSaveExamRoutine = () => {
    if (!examRoutineForm.mainExamName || !examRoutineForm.className) {
      return alert("মূল পরীক্ষা এবং শ্রেণি নির্বাচন বাধ্যতামূলক!");
    }

    // Determine final exam name based on Category
    let finalExamName = examRoutineForm.mainExamName;
    if (examRoutineForm.examCategory === 'sub') {
      const subName = examRoutineForm.subExamName === 'custom' 
        ? (examRoutineForm.customSubExam || 'উপ-পরীক্ষা') 
        : (examRoutineForm.subExamName || 'উপ-পরীক্ষা');
      finalExamName = `${examRoutineForm.mainExamName} - ${subName}`;
    }

    const validSchedules = examRoutineForm.schedules.filter(s => s.subject && s.subject.trim() !== '');
    if (validSchedules.length === 0) {
      return alert("কমপক্ষে একটি বিষয়ের পরীক্ষার শিডিউল যুক্ত করুন!");
    }

    const routineId = examRoutineForm.id || `${Date.now()}`;
    const newRoutineItem = {
      ...examRoutineForm,
      id: routineId,
      examName: finalExamName,
      academicYear: examRoutineForm.academicYear || currentYear || new Date().getFullYear().toString(),
      schedules: validSchedules
    };

    let updatedList = examRoutines.filter(r => r.id !== routineId);
    updatedList.unshift(newRoutineItem);
    setExamRoutines(updatedList);
    saveData(null, null, null, null, undefined, null, null, updatedList);
    alert("পরীক্ষার রুটিন সফলভাবে সংরক্ষিত হয়েছে!");
    
    // Reset form
    setExamRoutineForm({
      id: '',
      examCategory: 'main',
      mainExamName: '',
      subExamName: '',
      customSubExam: '',
      examName: '',
      className: '',
      section: '',
      academicYear: currentYear || '',
      instructions: '১. পরীক্ষা শুরুর ১৫ মিনিট পূর্বে পরীক্ষা হলে উপস্থিত হতে হবে।\n২. পরীক্ষার হলে কোনো প্রকার মোবাইল বা অননুমোদিত সরঞ্জাম আনা সম্পূর্ণ নিষিদ্ধ।\n৩. প্রবেশপত্র ও প্রয়োজনীয় শিক্ষা উপকরণ সাথে রাখতে হবে।',
      schedules: [
        { id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }
      ]
    });
  };

  const handleEditExamRoutine = (routine) => {
    setExamRoutineForm({
      id: routine.id,
      examCategory: routine.examCategory || (routine.subExamName ? 'sub' : 'main'),
      mainExamName: routine.mainExamName || routine.examName || '',
      subExamName: routine.subExamName || '',
      customSubExam: routine.customSubExam || '',
      examName: routine.examName || '',
      className: routine.className || '',
      section: routine.section || '',
      academicYear: routine.academicYear || currentYear || '',
      instructions: routine.instructions || '',
      schedules: (routine.schedules && routine.schedules.length > 0) ? routine.schedules : [
        { id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }
      ]
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteExamRoutine = (id) => {
    if (!window.confirm("আপনি কি নিশ্চিত এই পরীক্ষার রুটিনটি মুছে ফেলতে চান?")) return;
    const updatedList = examRoutines.filter(r => r.id !== id);
    setExamRoutines(updatedList);
    saveData(null, null, null, null, undefined, null, null, updatedList);
  };

  const handlePrintExamRoutine = async (routine) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("পপ-আপ উইন্ডো ব্লক করা আছে, অনুগ্রহ করে ব্রাউজার থেকে অনুমতি দিন।");
    
    let currentSchool = { ...schoolInfo };
    if ((!currentSchool.schoolName && !currentSchool.schoolNameBn) && schoolId) {
      try {
        const rootSchoolSnap = await getDoc(doc(db, 'schools', schoolId));
        if (rootSchoolSnap.exists()) currentSchool = { ...currentSchool, ...rootSchoolSnap.data() };
        const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (schoolSnap.exists()) currentSchool = { ...currentSchool, ...schoolSnap.data() };
      } catch (err) {
        console.error("Error fetching school profile for print:", err);
      }
    }

    const schoolNameBn = currentSchool.schoolNameBn || currentSchool.schoolName || userProfile?.schoolNameBn || userProfile?.schoolName || '';
    const schoolNameEn = currentSchool.schoolNameEn || currentSchool.schoolName || userProfile?.schoolNameEn || userProfile?.schoolName || '';
    const displaySchoolName = schoolNameBn || schoolNameEn || 'শিক্ষা প্রতিষ্ঠান';
    const schoolAddress = currentSchool.addressBn || currentSchool.addressEn || currentSchool.address || userProfile?.address || '';
    const schoolPhone = currentSchool.phone || currentSchool.mobile || currentSchool.contactNumber || userProfile?.phone || '';
    const schoolEmail = currentSchool.email || userProfile?.email || '';
    const schoolLogo = currentSchool.logoUrl || currentSchool.logo || userProfile?.logoUrl || '';
    const schoolEiin = currentSchool.eiin || userProfile?.eiin || '';

    const rowsHtml = (routine.schedules || []).map((s, idx) => {
      const subjects = (s.subject || '').split('\n').map(x => x.trim()).filter(Boolean);
      const times = (s.time || '').split('\n').map(x => x.trim()).filter(Boolean);
      const rooms = (s.room || '').split('\n').map(x => x.trim()).filter(Boolean);

      const subHtml = subjects.length > 0 
        ? subjects.map((sub, i) => `<div style="padding: ${subjects.length > 1 ? '5px 0' : '0'}; ${i < subjects.length - 1 ? 'border-bottom: 1px dashed #cbd5e1;' : ''}">${subjects.length > 1 ? `<span style="display: inline-block; width: 22px; font-weight: 800; color: #1e3a8a;">${i + 1}.</span>` : ''}${sub}</div>`).join('')
        : '-';

      const timeHtml = times.length > 0
        ? times.map((t, i) => `<div style="padding: ${times.length > 1 ? '5px 0' : '0'}; ${i < times.length - 1 ? 'border-bottom: 1px dashed #cbd5e1;' : ''}">${times.length > 1 ? `<span style="display: inline-block; width: 22px; font-weight: 800; color: #047857;">${i + 1}.</span>` : ''}${t}</div>`).join('')
        : (s.time || '-');

      const roomHtml = rooms.length > 0
        ? rooms.map((r, i) => `<div style="padding: ${rooms.length > 1 ? '5px 0' : '0'}; ${i < rooms.length - 1 ? 'border-bottom: 1px dashed #cbd5e1;' : ''}">${rooms.length > 1 ? `<span style="display: inline-block; width: 22px; font-weight: 800; color: #475569;">${i + 1}.</span>` : ''}${r}</div>`).join('')
        : (s.room || '-');

      return `
        <tr>
          <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; vertical-align: middle;">${idx + 1}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; vertical-align: middle;">${s.date ? new Date(s.date).toLocaleDateString('en-GB') : '-'}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; vertical-align: middle;">${s.day || '-'}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e3a8a; vertical-align: middle;">${subHtml}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; color: #047857; font-weight: 600; vertical-align: middle;">${timeHtml}</td>
          <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; vertical-align: middle;">${roomHtml}</td>
        </tr>
      `;
    }).join('');

    const secText = routine.section ? `(শাখা: ${routine.section})` : '';
    const instHtml = routine.instructions ? `
      <div class="instructions">
        <strong>পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:</strong><br/>
        ${routine.instructions}
      </div>
    ` : '';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Exam Routine - ${routine.examName} (${routine.className})</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 25px; color: #1e293b; line-height: 1.5; margin: 0; }
          .header-container { display: flex; align-items: center; justify-content: center; gap: 16px; border-bottom: 2px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 20px; }
          .header-logo { height: 70px; width: 70px; object-fit: contain; }
          .header-text { text-align: center; }
          .title { font-size: 24px; font-weight: 800; color: #1e3a8a; margin: 0 0 4px 0; letter-spacing: -0.5px; }
          .title-en { font-size: 15px; color: #334155; margin: 0 0 4px 0; font-weight: 600; }
          .sub { font-size: 13px; color: #64748b; margin: 0; }
          .meta-box { display: flex; justify-content: space-between; background: #f8fafc; padding: 12px 16px; border: 1.5px solid #e2e8f0; border-radius: 8px; margin-bottom: 20px; font-size: 13.5px; font-weight: 600; flex-wrap: wrap; gap: 8px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
          th { background: #f1f5f9; padding: 10px; border: 1px solid #cbd5e1; text-align: left; font-weight: bold; color: #1e293b; }
          .instructions { background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 14px; font-size: 12px; color: #78350f; margin-bottom: 40px; white-space: pre-line; }
          .footer { display: flex; justify-content: space-between; margin-top: 50px; font-size: 13px; font-weight: bold; }
          .sig-line { border-top: 1.5px dashed #64748b; width: 180px; text-align: center; padding-top: 6px; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .watermark img { width: 100%; height: 100%; object-fit: contain; }
          .main-content { position: relative; z-index: 1; }
          @media print {
            .no-print { display: none !important; }
            body { padding: 10px; }
          }
        </style>
      </head>
      <body>
        <div class="watermark">${schoolLogo ? `<img src="${schoolLogo}" alt="Logo Watermark" />` : ''}</div>
        <div class="main-content">
        <div class="no-print" style="text-align: right; margin-bottom: 15px;">
          <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 10px 24px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 14px;">🖨️ প্রিন্ট / ডাউনলোড করুন</button>
        </div>
        
        <div class="header-container">
          ${schoolLogo ? `<img src="${schoolLogo}" alt="Logo" class="header-logo" />` : ''}
          <div class="header-text">
            <h1 class="title">${displaySchoolName}</h1>
            ${schoolNameEn && schoolNameBn && schoolNameEn !== schoolNameBn ? `<div class="title-en">${schoolNameEn}</div>` : ''}
            <p class="sub">${schoolAddress}${schoolPhone ? ' | ফোন: ' + schoolPhone : ''}${schoolEmail ? ' | ইমেইল: ' + schoolEmail : ''}${schoolEiin ? ' | EIIN: ' + schoolEiin : ''}</p>
            <div style="margin-top: 6px; font-size: 15px; font-weight: bold; color: #0284c7; text-decoration: underline;">পরীক্ষার সময়সূচি ও রুটিন (Exam Routine)</div>
          </div>
        </div>

        <div class="meta-box">
          <div><strong>পরীক্ষা:</strong> ${routine.examName}</div>
          <div><strong>শ্রেণি:</strong> ${routine.className} ${secText}</div>
          <div><strong>শিক্ষাবর্ষ:</strong> ${routine.academicYear || currentYear}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 45px; text-align: center;">ক্র.</th>
              <th>তারিখ</th>
              <th>বার</th>
              <th>বিষয় (Subject)</th>
              <th>সময় (Time)</th>
              <th style="text-align: center;">কক্ষ নং</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
        ${instHtml}
        <div class="footer">
          <div class="sig-line">পরীক্ষা নিয়ন্ত্রক</div>
          <div class="sig-line">অধ্যক্ষ / প্রধান শিক্ষক</div>
        </div>
        </div>
      </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Calendar Handlers
  const handleAddCalendarEvent = () => {
    if (!calendarForm.title || !calendarForm.date) return alert("ইভেন্টের নাম এবং তারিখ অবশ্যই পূরণ করুন!");
    
    const startDate = calendarForm.date;
    const endDate = calendarForm.isRange && calendarForm.endDate ? calendarForm.endDate : calendarForm.date;

    if (calendarForm.isRange && calendarForm.endDate && calendarForm.endDate < calendarForm.date) {
      return alert("শেষের তারিখ অবশ্যই শুরুর তারিখের সমান বা পরবর্তী হতে হবে!");
    }

    const id = Date.now().toString();
    const eventObj = {
      id,
      title: calendarForm.title.trim(),
      date: startDate,
      startDate: startDate,
      endDate: endDate,
      isRange: startDate !== endDate,
      type: calendarForm.type
    };

    const newList = [...calendarEvents, eventObj];
    setCalendarEvents(newList);
    setCalendarForm({ title: '', date: '', endDate: '', isRange: false, type: 'Holiday' });
    saveData(null, newList, null, null, undefined, null, null);
  };
  const handleDeleteCalendarEvent = (id) => {
    const newList = calendarEvents.filter(e => e.id !== id);
    setCalendarEvents(newList);
    saveData(null, newList, null, null, undefined, null, null);
  };

  // Routine Handlers
  const handleAddPeriod = () => {
    setRoutineForm(prev => ({
      ...prev,
      periods: [
        ...prev.periods,
        { time: '', subject: '', teacher: '', teacherId: '', staffId: '', room: '' }
      ]
    }));
  };

  const handlePeriodChange = (index, field, value) => {
    const newPeriods = [...routineForm.periods];
    newPeriods[index][field] = value;

    if (field === 'teacher') {
      const selectedTeacher = teachersList.find(t => 
        (t.nameEn && t.nameEn === value) || 
        (t.nameBn && t.nameBn === value) || 
        (t.name && t.name === value) ||
        t.id === value
      );
      if (selectedTeacher) {
        newPeriods[index].teacherId = selectedTeacher.id;
        newPeriods[index].staffId = selectedTeacher.staffId || '';
        newPeriods[index].teacher = selectedTeacher.nameEn || selectedTeacher.nameBn || selectedTeacher.name;
      }
    }

    setRoutineForm({ ...routineForm, periods: newPeriods });
  };

  const handleSubjectChangeForPeriod = (index, value) => {
    const newPeriods = [...routineForm.periods];
    newPeriods[index].subject = value;

    // If subject in subjectsList has an assigned teacher and period.teacher is empty, auto-fill it!
    if (!newPeriods[index].teacher) {
      const foundSub = subjectsList.find(s => 
        (s.subjectEn && s.subjectEn.toLowerCase() === value.toLowerCase()) || 
        (s.subjectBn && s.subjectBn === value) ||
        (s.nameEn && s.nameEn.toLowerCase() === value.toLowerCase())
      );
      if (foundSub?.teacher) {
        newPeriods[index].teacher = foundSub.teacher;
        const foundTeacher = teachersList.find(t => 
          t.nameEn === foundSub.teacher || 
          t.nameBn === foundSub.teacher || 
          t.name === foundSub.teacher || 
          t.id === foundSub.teacher
        );
        if (foundTeacher) {
          newPeriods[index].teacherId = foundTeacher.id;
          newPeriods[index].staffId = foundTeacher.staffId || '';
        }
      }
    }

    setRoutineForm({ ...routineForm, periods: newPeriods });
  };

  const handleRemovePeriod = (index) => {
    const newPeriods = routineForm.periods.filter((_, i) => i !== index);
    setRoutineForm({ ...routineForm, periods: newPeriods });
  };

  const handleSelectRoutineDay = (dayName) => {
    const existing = routines.find(r => 
      r.class === routineForm.class && 
      (r.section || '') === (routineForm.section || '') && 
      r.day === dayName
    );
    if (existing) {
      setRoutineForm({
        class: existing.class,
        section: existing.section || '',
        day: existing.day,
        periods: existing.periods || []
      });
    } else {
      setRoutineForm(prev => ({
        ...prev,
        day: dayName,
        periods: prev.periods.length > 0 ? prev.periods : []
      }));
    }
  };

  const handleSaveRoutine = () => {
    if (!routineForm.class || !routineForm.day) return alert("শ্রেণি এবং বার অবশ্যই পূরণ করুন!");
    const id = `${routineForm.class}_${routineForm.section || 'All'}_${routineForm.day}`;
    let newList = routines.filter(r => r.id !== id);
    newList.push({ id, ...routineForm });
    setRoutines(newList);
    alert("✅ শ্রেণি রুটিন সফলভাবে সংরক্ষিত হয়েছে!");
    saveData(null, null, null, null, undefined, null, newList);
  };

  const handleDeleteRoutine = (id) => {
    if (!window.confirm("আপনি কি নিশ্চিত এই রুটিনটি মুছে ফেলতে চান?")) return;
    const newList = routines.filter(r => r.id !== id);
    setRoutines(newList);
    saveData(null, null, null, null, undefined, null, newList);
  };

  const handlePrintClassRoutine = (routine) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("পপ-আপ উইন্ডো ব্লক করা আছে, ব্রাউজারে অনুমতি দিন।");

    const schName = schoolInfo.schoolNameBn || schoolInfo.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান';
    const schNameEn = schoolInfo.schoolNameEn || '';
    const schAddress = schoolInfo.addressBn || schoolInfo.addressEn || userProfile?.address || '';
    const schPhone = schoolInfo.phone || schoolInfo.mobile || userProfile?.phone || '';
    const schLogo = schoolInfo.logoUrl || userProfile?.logoUrl || '';

    const rowsHtml = (routine.periods || []).map((p, idx) => `
      <tr>
        <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold;">${idx + 1}</td>
        <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; color: #047857; font-weight: bold;">${p.time || '-'}</td>
        <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e3a8a;">${p.subject || '-'}</td>
        <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: 600;">${p.teacher || '-'}</td>
        <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center;">${p.room ? `<span style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 4px; font-weight: bold;">${p.room}</span>` : '-'}</td>
      </tr>
    `).join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Class Routine - ${routine.class}</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 20px; color: #1e293b; line-height: 1.4; margin: 0; }
          .header-container { display: flex; align-items: center; justify-content: center; gap: 16px; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 16px; }
          .header-logo { height: 65px; width: 65px; object-fit: contain; }
          .header-text { text-align: center; }
          .title { font-size: 22px; font-weight: 800; color: #1e3a8a; margin: 0; }
          .sub { font-size: 12px; color: #64748b; margin: 2px 0 0 0; }
          .badge { display: inline-block; margin-top: 6px; font-size: 13px; font-weight: 800; color: #0284c7; background: #e0f2fe; padding: 3px 14px; border-radius: 16px; }
          .meta-box { display: flex; justify-content: space-between; background: #f8fafc; padding: 10px 16px; border: 1px solid #cbd5e1; border-radius: 8px; margin: 16px 0; font-size: 13px; font-weight: 600; flex-wrap: wrap; gap: 8px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
          th { background: #f1f5f9; padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: #0f172a; }
          .footer { display: flex; justify-content: space-between; margin-top: 55px; font-size: 13px; font-weight: bold; }
          .sig-line { border-top: 1.5px dashed #64748b; width: 180px; text-align: center; padding-top: 6px; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .watermark img { width: 100%; height: 100%; object-fit: contain; }
          .routine-wrap { position: relative; z-index: 1; }
          @media print { .no-print { display: none !important; } body { padding: 5px; } }
        </style>
      </head>
      <body>
        <div class="watermark">${schLogo ? `<img src="${schLogo}" alt="Logo Watermark" />` : ''}</div>
        <div class="routine-wrap">
        <div class="no-print" style="text-align: right; margin-bottom: 12px;">
          <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 9px 22px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 13px;">🖨️ প্রিন্ট / সেভ করুন</button>
        </div>
        <div class="header-container">
          ${schLogo ? `<img src="${schLogo}" alt="Logo" class="header-logo" />` : ''}
          <div class="header-text">
            <h1 class="title">${schName}</h1>
            ${schNameEn && schNameEn !== schName ? `<div style="font-size: 13px; color: #475569; font-weight: 600;">${schNameEn}</div>` : ''}
            <p class="sub">${schAddress}${schPhone ? ' | ফোন: ' + schPhone : ''}</p>
            <div class="badge">দৈনিক শ্রেণি পাঠদান সময়সূচি (Daily Class Routine)</div>
          </div>
        </div>
        <div class="meta-box">
          <div><strong>শ্রেণি:</strong> ${routine.class} ${routine.section ? `( শাখা: ${routine.section})` : ''}</div>
          <div><strong>বার (Day):</strong> <span style="color: #0369a1; font-weight: bold;">${routine.day}</span></div>
          <div><strong>শিক্ষাবর্ষ:</strong> ${currentYear || new Date().getFullYear()}</div>
          <div><strong>মোট পিরিয়ড:</strong> ${(routine.periods || []).length} টি</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width: 50px;">ক্র.</th>
              <th style="width: 140px;">সময়সূচি</th>
              <th>বিষয় (Subject)</th>
              <th>দায়িত্বপ্রাপ্ত শিক্ষক (Teacher)</th>
              <th style="width: 90px;">কক্ষ নং</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="5" style="text-align:center; padding: 15px;">কোনো পিরিয়ড সংরক্ষিত নেই।</td></tr>'}
          </tbody>
        </table>
        <div class="footer">
          <div class="sig-line">শ্রেণি শিক্ষকের স্বাক্ষর</div>
          <div class="sig-line">আহ্বায়ক, রুটিন কমিটি</div>
          <div class="sig-line">প্রধান শিক্ষক / অধ্যক্ষের স্বাক্ষর</div>
        </div>
        </div>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Class Handlers
  const handleAddClass = () => {
    if (!classForm.name || !classForm.name.trim()) return alert("শ্রেণির নাম অবশ্যই দিতে হবে!");
    
    if (editingClassId) {
      // Update existing class from top form
      const updatedList = classes.map(c => {
        if (c.id === editingClassId) {
          return {
            ...c,
            name: classForm.name.trim(),
            section: (classForm.section || '').trim(),
            tuitionFee: Number(classForm.tuitionFee) || 0,
            admissionFee: Number(classForm.admissionFee) || 0
          };
        }
        return c;
      });
      setClasses(updatedList);
      setClassForm({ name: '', section: '', tuitionFee: '', admissionFee: '' });
      setEditingClassId(null);
      saveData(updatedList, null, null);
      alert("✅ শ্রেণির তথ্য সফলভাবে আপডেট করা হয়েছে!");
      return;
    }

    const newItem = { 
      id: Date.now().toString(), 
      name: classForm.name.trim(),
      section: (classForm.section || '').trim(),
      tuitionFee: Number(classForm.tuitionFee) || 0,
      admissionFee: Number(classForm.admissionFee) || 0
    };
    const newList = [...classes, newItem];
    setClasses(newList);
    setClassForm({ name: '', section: '', tuitionFee: '', admissionFee: '' });
    saveData(newList, null, null);
    alert("শ্রেণি ও ফিক্সড ফি সফলভাবে যোগ করা হয়েছে!");
  };

  const handleEditClass = (c) => {
    setEditingClassId(c.id);
    setClassForm({
      name: c.name || '',
      section: c.section || '',
      tuitionFee: c.tuitionFee !== undefined ? c.tuitionFee : '',
      admissionFee: c.admissionFee !== undefined ? c.admissionFee : ''
    });
    const formEl = document.getElementById('class-section-form-section');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleCancelEditClass = () => {
    setEditingClassId(null);
    setClassForm({ name: '', section: '', tuitionFee: '', admissionFee: '' });
  };

  const handleOpenEditModal = (c) => {
    setEditClassModal({
      isOpen: true,
      id: c.id,
      name: c.name || '',
      section: c.section || '',
      tuitionFee: c.tuitionFee !== undefined ? c.tuitionFee : '',
      admissionFee: c.admissionFee !== undefined ? c.admissionFee : ''
    });
  };

  const handleCloseEditModal = () => {
    setEditClassModal({
      isOpen: false,
      id: null,
      name: '',
      section: '',
      tuitionFee: '',
      admissionFee: ''
    });
  };

  const handleSaveClassEditModal = () => {
    if (!editClassModal.name || !editClassModal.name.trim()) {
      return alert("শ্রেণির নাম অবশ্যই দিতে হবে!");
    }

    const updatedList = classes.map(c => {
      if (c.id === editClassModal.id) {
        return {
          ...c,
          name: editClassModal.name.trim(),
          section: (editClassModal.section || '').trim(),
          tuitionFee: Number(editClassModal.tuitionFee) || 0,
          admissionFee: Number(editClassModal.admissionFee) || 0
        };
      }
      return c;
    });

    setClasses(updatedList);
    saveData(updatedList, null, null);
    handleCloseEditModal();
    alert("✅ শ্রেণির তথ্য সফলভাবে আপডেট করা হয়েছে!");
  };

  const handleDeleteClass = (id) => {
    if (!window.confirm("আপনি কি নিশ্চিত যে এই শ্রেণিটি মুছে ফেলতে চান?")) return;
    const newList = classes.filter(c => c.id !== id);
    setClasses(newList);
    if (editingClassId === id) {
      handleCancelEditClass();
    }
    saveData(newList, null, null);
  };

  const handleUpdateClassFee = (id, field, value) => {
    const num = Number(value) || 0;
    const newList = classes.map(c => c.id === id ? { ...c, [field]: num } : c);
    setClasses(newList);
    saveData(newList, null, null);
  };

  // Subject Handlers
  const handleAddSubject = () => {
    if (!subjectForm.className || !subjectForm.nameEn) return alert("Class and Subject Name are required!");
    const newItem = { id: Date.now().toString(), ...subjectForm };
    const newList = [...subjects, newItem];
    setSubjects(newList);
    setSubjectForm({ className: '', code: '', nameEn: '', nameBn: '' });
    saveData(null, newList, null);
  };
  const handleDeleteSubject = (id) => {
    const newList = subjects.filter(s => s.id !== id);
    setSubjects(newList);
    saveData(null, newList, null);
  };

  // Grading Handlers
  const handleAddGrade = () => {
    if (!gradingForm.grade || gradingForm.point === '') {
      return toast.error("Grade এবং Point দেওয়া বাধ্যতামূলক!");
    }
    
    if (editingGradeId) {
      const updatedList = gradingRules.map(g => {
        if (g.id === editingGradeId) {
          return {
            ...g,
            min: gradingForm.min !== '' ? Number(gradingForm.min) : 0,
            max: gradingForm.max !== '' ? Number(gradingForm.max) : 100,
            grade: String(gradingForm.grade).trim(),
            point: Number(gradingForm.point),
            remarksEn: String(gradingForm.remarksEn || '').trim(),
            remarksBn: String(gradingForm.remarksBn || '').trim()
          };
        }
        return g;
      });
      setGradingRules(updatedList);
      setEditingGradeId(null);
      setGradingForm({ min: '', max: '', grade: '', point: '', remarksEn: '', remarksBn: '' });
      saveData(null, null, updatedList);
      toast.success("গ্রেড রুল সফলভাবে আপডেট হয়েছে!");
    } else {
      const newItem = {
        id: Date.now().toString(),
        min: gradingForm.min !== '' ? Number(gradingForm.min) : 0,
        max: gradingForm.max !== '' ? Number(gradingForm.max) : 100,
        grade: String(gradingForm.grade).trim(),
        point: Number(gradingForm.point),
        remarksEn: String(gradingForm.remarksEn || '').trim(),
        remarksBn: String(gradingForm.remarksBn || '').trim()
      };
      const newList = [...gradingRules, newItem];
      setGradingRules(newList);
      setGradingForm({ min: '', max: '', grade: '', point: '', remarksEn: '', remarksBn: '' });
      saveData(null, null, newList);
      toast.success("নতুন গ্রেড রুল সফলভাবে যোগ হয়েছে!");
    }
  };

  const handleEditGrade = (rule) => {
    setEditingGradeId(rule.id);
    setGradingForm({
      min: rule.min ?? '',
      max: rule.max ?? '',
      grade: rule.grade ?? '',
      point: rule.point ?? '',
      remarksEn: rule.remarksEn ?? '',
      remarksBn: rule.remarksBn ?? ''
    });
    const formEl = document.getElementById('gradingFormContainer');
    if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCancelEditGrade = () => {
    setEditingGradeId(null);
    setGradingForm({ min: '', max: '', grade: '', point: '', remarksEn: '', remarksBn: '' });
  };

  const handleDeleteGrade = (id) => {
    if (!window.confirm("আপনি কি নিশ্চিত এই গ্রেড রুলটি মুছে ফেলতে চান?")) return;
    const newList = gradingRules.filter(g => g.id !== id);
    setGradingRules(newList);
    if (editingGradeId === id) {
      handleCancelEditGrade();
    }
    saveData(null, null, newList);
    toast.success("গ্রেড রুল মুছে ফেলা হয়েছে!");
  };

  // Academic Year Handlers
  const handleAddYear = () => {
    if (!yearInput) return alert("Enter an academic year!");
    if (academicYears.includes(yearInput)) return alert("Year already exists!");
    const newList = [...academicYears, yearInput];
    setAcademicYears(newList);
    setYearInput('');
    if (!currentYear) {
      setCurrentYear(yearInput);
      saveData(null, null, null, newList, yearInput);
    } else {
      saveData(null, null, null, newList, undefined);
    }
  };
  const handleDeleteYear = (y) => {
    const newList = academicYears.filter(item => item !== y);
    setAcademicYears(newList);
    if (currentYear === y) {
      setCurrentYear('');
      saveData(null, null, null, newList, '');
    } else {
      saveData(null, null, null, newList, undefined);
    }
  };
  const handleSetCurrentYear = (y) => {
    setCurrentYear(y);
    saveData(null, null, null, null, y);
  };

  // Exam Handlers
  const handleEditExam = (e) => {
    setExamForm({
      id: e.id,
      nameEn: e.nameEn || e.name || '',
      nameBn: e.nameBn || e.name || '',
      components: e.components ? e.components.join(', ') : ''
    });
  };

  const handleAddExam = () => {
    if (!examForm.nameEn || !examForm.nameBn) return alert("Both English and Bengali Exam names are required!");
    const comps = examForm.components ? examForm.components.split(',').map(c => c.trim()).filter(c => c) : [];
    
    let newList;
    if (examForm.id) {
       newList = exams.map(e => e.id === examForm.id ? { ...e, nameEn: examForm.nameEn, nameBn: examForm.nameBn, components: comps } : e);
    } else {
       newList = [...exams, { id: Date.now().toString(), nameEn: examForm.nameEn, nameBn: examForm.nameBn, components: comps }];
    }
    
    setExams(newList);
    setExamForm({ nameEn: '', nameBn: '', components: '' });
    saveData(null, null, null, null, undefined, newList);
  };
  const handleDeleteExam = (id) => {
    const newList = exams.filter(e => e.id !== id);
    setExams(newList);
    saveData(null, null, null, null, undefined, newList);
  };

  if (loading) return <div style={{ padding: '40px' }}>Loading Academic Data...</div>;

  return (
    <div className={styles.configContainer}>
      {/* Academic Tables Clean & Readable Theme */}
      <style>{`
        .academicTable {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        .academicTable thead tr,
        .academicTable tr.tableHeaderRow {
          background: #f8fafc !important;
          border-bottom: 2px solid #cbd5e1 !important;
        }
        .academicTable th {
          background: #f8fafc !important;
          background-color: #f8fafc !important;
          color: #0f172a !important;
          font-weight: 800 !important;
          font-size: 13px !important;
          text-transform: uppercase !important;
          letter-spacing: 0.5px !important;
          border: none !important;
          border-bottom: 2px solid #cbd5e1 !important;
        }
        .academicTable td {
          color: #1e293b !important;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: middle;
        }
        .academicTable tbody tr:hover td {
          background: #f8fafc;
        }
      `}</style>
      <div className={styles.tabNav} style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '24px', 
        overflowX: 'auto',
        background: '#ffffff',
        padding: '10px 14px',
        borderRadius: '16px',
        border: '1.5px solid #e2e8f0',
        boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.05)'
      }}>
        {[
          { id: 'academic_year', label: '📅 Academic Year', sub: 'শিক্ষাবর্ষ' },
          { id: 'academic', label: '🏫 Classes & Sections', sub: 'শ্রেণি ও শাখা' },
          { id: 'calendar', label: '📆 Academic Calendar', sub: 'ছুটি ও ইভেন্ট' },
          { id: 'grading', label: '💯 Grading System', sub: 'গ্রেডিং পদ্ধতি' },
          { id: 'routine', label: '📋 Class Routine', sub: 'ক্লাস রুটিন' },
          { id: 'exam_routine', label: '📝 Exam Routine', sub: 'পরীক্ষার রুটিন' },
          { id: 'exams', label: '⚙️ Exam Setup', sub: 'পরীক্ষা সেটাপ' }
        ].map(tab => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '12px 20px',
                borderRadius: '12px',
                border: isActive ? 'none' : '1.5px solid #cbd5e1',
                background: isActive 
                  ? 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)' 
                  : '#ffffff',
                color: isActive ? '#ffffff' : '#0f172a',
                fontWeight: '800',
                fontSize: '13.5px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: isActive ? '0 4px 14px rgba(37, 99, 235, 0.35)' : 'none',
                transition: 'all 0.15s ease',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '2px'
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = '#f8fafc';
                  e.currentTarget.style.borderColor = '#94a3b8';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = '#ffffff';
                  e.currentTarget.style.borderColor = '#cbd5e1';
                }
              }}
            >
              <span>{tab.label}</span>
              <span style={{ fontSize: '11px', fontWeight: '600', opacity: isActive ? 0.9 : 0.65 }}>
                {tab.sub}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === 'academic_year' && (
        <div className={styles.card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', borderBottom: '1.5px solid #f1f5f9', paddingBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 className={styles.cardTitle} style={{ margin: 0, fontSize: '19px', color: '#0f172a', fontWeight: '800' }}>
                📅 শিক্ষাবর্ষ ব্যবস্থাপনা (Manage Academic Year)
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                নতুন শিক্ষাবর্ষ যোগ করুন এবং বর্তমান চলমান বর্ষ নির্বাচন করুন
              </p>
            </div>
            {currentYear && (
              <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: '800' }}>
                চলমান বছর: {currentYear}
              </span>
            )}
          </div>

          <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px', marginBottom: '24px' }}>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className={styles.formGroup} style={{ flex: '1 1 240px', margin: 0 }}>
                <label style={{ fontSize: '13.5px', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                  শিক্ষাবর্ষ (Academic Year) *
                </label>
                <input 
                  type="text" 
                  style={{ background: '#ffffff', color: '#0f172a', fontWeight: '700', fontSize: '15px', border: '1.5px solid #cbd5e1' }}
                  placeholder="যেমন: 2026 বা 2026-2027" 
                  value={yearInput} 
                  onChange={(e) => setYearInput(e.target.value)} 
                />
              </div>
              <button 
                className={styles.btnPrimary} 
                style={{ flex: '0 0 auto', width: 'auto', padding: '12px 28px', marginTop: 0, fontWeight: '800', fontSize: '14.5px', display: 'flex', alignItems: 'center', gap: '8px' }} 
                onClick={handleAddYear}
              >
                ➕ শিক্ষাবর্ষ যোগ করুন
              </button>
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '500px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>শিক্ষাবর্ষ (Year)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>অবস্থা (Status)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>অ্যাকশন (Action)</th>
                </tr>
              </thead>
              <tbody>
                {academicYears.map(y => (
                  <tr 
                    key={y} 
                    style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '16px' }}>
                      📅 {y}
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      {currentYear === y ? (
                        <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '6px 14px', borderRadius: '20px', fontSize: '12.5px', fontWeight: '800', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          ✓ চলমান শিক্ষাবর্ষ (Current)
                        </span>
                      ) : (
                        <button 
                          onClick={() => handleSetCurrentYear(y)} 
                          style={{ background: '#f1f5f9', color: '#1e293b', border: '1.5px solid #cbd5e1', padding: '6px 14px', borderRadius: '20px', cursor: 'pointer', fontSize: '12.5px', fontWeight: '700', transition: 'all 0.15s' }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#e2e8f0'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#f1f5f9'; }}
                        >
                          চলমান বর্ষ হিসেবে নির্বাচন করুন
                        </button>
                      )}
                    </td>
                    <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                      <button 
                        onClick={() => handleDeleteYear(y)} 
                        style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        🗑️ মুছুন
                      </button>
                    </td>
                  </tr>
                ))}
                {academicYears.length === 0 && (
                  <tr>
                    <td colSpan="3" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
                      কোনো শিক্ষাবর্ষ এখনো যোগ করা হয়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'academic' && (
        <div className={styles.card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', borderBottom: '1.5px solid #f1f5f9', paddingBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h3 className={styles.cardTitle} style={{ margin: 0, fontSize: '19px', color: '#0f172a', fontWeight: '800' }}>
                🏫 শ্রেণি ও শাখা ব্যবস্থাপনা (Manage Classes & Sections)
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                আপনার স্কুলের সকল শ্রেণি ও সেকশন যুক্ত ও পরিচালনা করুন
              </p>
            </div>
            <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: '800' }}>
              মোট শ্রেণি: {classes.length} টি
            </span>
          </div>

          <div id="class-section-form-section" style={{ background: editingClassId ? '#eff6ff' : '#f8fafc', border: editingClassId ? '2px solid #3b82f6' : '1.5px solid #e2e8f0', borderRadius: '12px', padding: '18px 20px', marginBottom: '24px', transition: 'all 0.2s' }}>
            {editingClassId && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '10px', borderBottom: '1.5px dashed #bfdbfe', flexWrap: 'wrap', gap: '8px' }}>
                <span style={{ color: '#1d4ed8', fontWeight: '800', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  ✏️ আপনি <u>{classForm.name || 'শ্রেণি'}</u> সম্পাদনা (Edit Mode) করছেন
                </span>
                <button 
                  onClick={handleCancelEditClass}
                  style={{ background: '#e2e8f0', color: '#475569', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '12.5px', cursor: 'pointer', fontWeight: '700' }}
                >
                  ✕ বাতিল করুন
                </button>
              </div>
            )}
            <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className={styles.formGroup} style={{ flex: '1 1 200px', margin: 0 }}>
                <label style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                  শ্রেণির নাম (Class Name) *
                </label>
                <input 
                  type="text" 
                  style={{ background: '#ffffff', color: '#0f172a', fontWeight: '700', fontSize: '14.5px', border: '1.5px solid #cbd5e1' }}
                  placeholder="যেমন: Play বা Class 1" 
                  value={classForm.name} 
                  onChange={(e) => setClassForm({...classForm, name: e.target.value})} 
                />
              </div>
              <div className={styles.formGroup} style={{ flex: '1 1 180px', margin: 0 }}>
                <label style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                  শাখা / সেকশন (Section - ঐচ্ছিক)
                </label>
                <input 
                  type="text" 
                  style={{ background: '#ffffff', color: '#0f172a', fontWeight: '700', fontSize: '14.5px', border: '1.5px solid #cbd5e1' }}
                  placeholder="যেমন: A, B বা ক, খ" 
                  value={classForm.section} 
                  onChange={(e) => setClassForm({...classForm, section: e.target.value})} 
                />
              </div>
              <div className={styles.formGroup} style={{ flex: '1 1 170px', margin: 0 }}>
                <label style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                  মাসিক টিউশন ফি (৳)
                </label>
                <input 
                  type="number" 
                  style={{ background: '#ffffff', color: '#0f172a', fontWeight: '700', fontSize: '14.5px', border: '1.5px solid #cbd5e1' }}
                  placeholder="যেমন: 1200" 
                  value={classForm.tuitionFee} 
                  onChange={(e) => setClassForm({...classForm, tuitionFee: e.target.value})} 
                />
              </div>
              <div className={styles.formGroup} style={{ flex: '1 1 170px', margin: 0 }}>
                <label style={{ fontSize: '13px', fontWeight: '700', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                  ভর্তি ফি (৳ - ঐচ্ছিক)
                </label>
                <input 
                  type="number" 
                  style={{ background: '#ffffff', color: '#0f172a', fontWeight: '700', fontSize: '14.5px', border: '1.5px solid #cbd5e1' }}
                  placeholder="যেমন: 5000" 
                  value={classForm.admissionFee} 
                  onChange={(e) => setClassForm({...classForm, admissionFee: e.target.value})} 
                />
              </div>
              <div style={{ display: 'flex', gap: '8px', flex: '0 0 auto' }}>
                <button 
                  className={styles.btnPrimary} 
                  style={{ 
                    width: 'auto', 
                    padding: '12px 24px', 
                    marginTop: 0, 
                    fontWeight: '800', 
                    fontSize: '14px', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    background: editingClassId ? '#2563eb' : undefined
                  }} 
                  onClick={handleAddClass}
                >
                  {editingClassId ? '💾 শ্রেণি তথ্য আপডেট করুন' : '➕ শ্রেণি ও ফি যোগ করুন'}
                </button>
                {editingClassId && (
                  <button
                    onClick={handleCancelEditClass}
                    style={{
                      padding: '12px 18px',
                      borderRadius: '8px',
                      border: '1.5px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#475569',
                      fontWeight: '700',
                      cursor: 'pointer',
                      fontSize: '14px'
                    }}
                  >
                    বাতিল
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '650px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    শ্রেণি (Class)
                  </th>
                  <th style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                     শাখা (Section)
                  </th>
                  <th style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    ফিক্সড মাসিক বেতন (Tuition)
                  </th>
                  <th style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    ফিক্সড ভর্তি ফি (Admission)
                  </th>
                  <th style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>
                    অ্যাকশন (Action)
                  </th>
                </tr>
              </thead>
              <tbody>
                {classes.map((c, idx) => (
                  <tr 
                    key={c.id || idx} 
                    style={{ borderBottom: '1px solid #f1f5f9', background: editingClassId === c.id ? '#eff6ff' : 'transparent', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => { if (editingClassId !== c.id) e.currentTarget.style.background = '#f8fafc'; }}
                    onMouseLeave={(e) => { if (editingClassId !== c.id) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <td style={{ padding: '14px 18px', color: '#0f172a', fontWeight: '800', fontSize: '15px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '14px', border: '1px solid #bfdbfe' }}>
                          🏫
                        </span>
                        <span style={{ color: '#0f172a', fontWeight: '800' }}>{c.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      {c.section ? (
                        <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '20px', fontSize: '12.5px', fontWeight: '800', border: '1px solid #bae6fd', display: 'inline-block' }}>
                          সেকশন: {c.section}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b', fontSize: '12.5px', fontStyle: 'italic', fontWeight: '500' }}>
                          শাখা নেই (General)
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: '700', color: '#16a34a' }}>৳</span>
                        <input 
                          type="number" 
                          defaultValue={c.tuitionFee || 0} 
                          onBlur={(e) => handleUpdateClassFee(c.id, 'tuitionFee', e.target.value)}
                          title="ক্লিক করে সরাসরি ফি পরিবর্তন করতে পারেন"
                          style={{ width: '95px', padding: '5px 8px', borderRadius: '6px', border: '1.5px solid #cbd5e1', fontWeight: '800', color: '#0f172a', fontSize: '13.5px' }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: '700', color: '#2563eb' }}>৳</span>
                        <input 
                          type="number" 
                          defaultValue={c.admissionFee || 0} 
                          onBlur={(e) => handleUpdateClassFee(c.id, 'admissionFee', e.target.value)}
                          title="ক্লিক করে সরাসরি ফি পরিবর্তন করতে পারেন"
                          style={{ width: '95px', padding: '5px 8px', borderRadius: '6px', border: '1.5px solid #cbd5e1', fontWeight: '800', color: '#0f172a', fontSize: '13.5px' }}
                        />
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => handleOpenEditModal(c)} 
                          style={{ 
                            background: '#eff6ff', 
                            color: '#1d4ed8', 
                            border: '1px solid #bfdbfe', 
                            padding: '6px 14px', 
                            borderRadius: '8px', 
                            cursor: 'pointer', 
                            fontWeight: '700', 
                            fontSize: '12.5px', 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '5px', 
                            transition: 'all 0.15s' 
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#2563eb'; e.currentTarget.style.color = '#ffffff'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#eff6ff'; e.currentTarget.style.color = '#1d4ed8'; }}
                          title="শ্রেণির নাম, শাখা ও ফি সংশোধন করুন"
                        >
                          ✏️ এডিট
                        </button>
                        <button 
                          onClick={() => handleDeleteClass(c.id)} 
                          style={{ 
                            background: '#fee2e2', 
                            color: '#dc2626', 
                            border: '1px solid #fca5a5', 
                            padding: '6px 14px', 
                            borderRadius: '8px', 
                            cursor: 'pointer', 
                            fontWeight: '700', 
                            fontSize: '12.5px', 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '5px', 
                            transition: 'all 0.15s' 
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#dc2626'; e.currentTarget.style.color = '#ffffff'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#fee2e2'; e.currentTarget.style.color = '#dc2626'; }}
                          title="শ্রেণি মুছে ফেলুন"
                        >
                          🗑️ মুছুন
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {classes.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
                      <div style={{ fontSize: '32px', marginBottom: '8px' }}>📂</div>
                      <strong style={{ color: '#0f172a', fontSize: '15px' }}>কোনো শ্রেণি বা সেকশন এখনো যোগ করা হয়নি।</strong>
                      <div style={{ marginTop: '4px', color: '#64748b' }}>উপরে নাম, টিউশন ফি ও ভর্তি ফি লিখে "➕ শ্রেণি ও ফি যোগ করুন" বাটনে ক্লিক করুন।</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Edit Class Modal Popup */}
          {editClassModal.isOpen && (
            <div style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: '20px'
            }}>
              <div style={{
                background: '#ffffff',
                borderRadius: '16px',
                width: '100%',
                maxWidth: '520px',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                border: '1.5px solid #e2e8f0',
                overflow: 'hidden',
                animation: 'fadeIn 0.2s ease-out'
              }}>
                {/* Modal Header */}
                <div style={{
                  background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
                  color: '#ffffff',
                  padding: '18px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '22px' }}>🏫</span>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>
                        শ্রেণি ও শাখা তথ্য এডিট করুন
                      </h3>
                      <span style={{ fontSize: '12px', opacity: 0.9 }}>
                        শ্রেণির নাম, শাখা ও ফি সংশোধন করুন
                      </span>
                    </div>
                  </div>
                  <button 
                    onClick={handleCloseEditModal}
                    style={{
                      background: 'rgba(255,255,255,0.2)',
                      border: 'none',
                      color: '#ffffff',
                      borderRadius: '50%',
                      width: '32px',
                      height: '32px',
                      fontSize: '16px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >✕</button>
                </div>

                {/* Modal Body */}
                <div style={{ padding: '24px' }}>
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '13.5px', fontWeight: '700', color: '#1e293b', marginBottom: '6px' }}>
                      শ্রেণির নাম (Class Name) *
                    </label>
                    <input 
                      type="text"
                      value={editClassModal.name}
                      onChange={(e) => setEditClassModal({ ...editClassModal, name: e.target.value })}
                      placeholder="যেমন: Play বা Class 1"
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '14.5px',
                        fontWeight: '700',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '13.5px', fontWeight: '700', color: '#1e293b', marginBottom: '6px' }}>
                      শাখা / সেকশন (Section - ঐচ্ছিক)
                    </label>
                    <input 
                      type="text"
                      value={editClassModal.section}
                      onChange={(e) => setEditClassModal({ ...editClassModal, section: e.target.value })}
                      placeholder="যেমন: A, B বা ক, খ"
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        fontSize: '14.5px',
                        fontWeight: '700',
                        color: '#0f172a',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '22px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#1e293b', marginBottom: '6px' }}>
                        মাসিক টিউশন ফি (৳)
                      </label>
                      <input 
                        type="number"
                        value={editClassModal.tuitionFee}
                        onChange={(e) => setEditClassModal({ ...editClassModal, tuitionFee: e.target.value })}
                        placeholder="যেমন: 1200"
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '14.5px',
                          fontWeight: '700',
                          color: '#0f172a',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#1e293b', marginBottom: '6px' }}>
                        ভর্তি ফি (৳ - ঐচ্ছিক)
                      </label>
                      <input 
                        type="number"
                        value={editClassModal.admissionFee}
                        onChange={(e) => setEditClassModal({ ...editClassModal, admissionFee: e.target.value })}
                        placeholder="যেমন: 5000"
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          borderRadius: '8px',
                          border: '1.5px solid #cbd5e1',
                          fontSize: '14.5px',
                          fontWeight: '700',
                          color: '#0f172a',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  {/* Modal Footer Buttons */}
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                    <button
                      onClick={handleCloseEditModal}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        border: '1.5px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#475569',
                        fontWeight: '700',
                        cursor: 'pointer',
                        fontSize: '14px'
                      }}
                    >
                      ❌ বাতিল
                    </button>
                    <button
                      onClick={handleSaveClassEditModal}
                      style={{
                        padding: '10px 24px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontWeight: '800',
                        cursor: 'pointer',
                        fontSize: '14px',
                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
                      }}
                    >
                      💾 পরিবর্তন সংরক্ষণ করুন
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📅 Academic Calendar Setup</h3>

          <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '16px 18px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className={styles.formGroup} style={{ flex: '1 1 220px', margin: 0 }}>
                <label>Event Title (ছুটি বা ইভেন্টের নাম) *</label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  placeholder="e.g. Eid-ul-Fitr / গ্রীষ্মকালীন ছুটি / Parent Meeting" 
                  value={calendarForm.title} 
                  onChange={(e) => setCalendarForm({...calendarForm, title: e.target.value})} 
                />
              </div>

              <div className={styles.formGroup} style={{ flex: '1 1 140px', margin: 0 }}>
                <label>{calendarForm.isRange ? 'শুরুর তারিখ (Start Date) *' : 'তারিখ (Date) *'}</label>
                <input 
                  type="date" 
                  className={styles.formControl} 
                  value={calendarForm.date} 
                  onChange={(e) => setCalendarForm({...calendarForm, date: e.target.value})} 
                />
              </div>

              {calendarForm.isRange && (
                <div className={styles.formGroup} style={{ flex: '1 1 140px', margin: 0 }}>
                  <label>শেষের তারিখ (End Date) *</label>
                  <input 
                    type="date" 
                    className={styles.formControl} 
                    min={calendarForm.date}
                    value={calendarForm.endDate || ''} 
                    onChange={(e) => setCalendarForm({...calendarForm, endDate: e.target.value})} 
                  />
                </div>
              )}

              <div className={styles.formGroup} style={{ flex: '1 1 130px', margin: 0 }}>
                <label>Event Type (ধরন)</label>
                <select className={styles.formControl} value={calendarForm.type} onChange={(e) => setCalendarForm({...calendarForm, type: e.target.value})}>
                  <option value="Holiday">Holiday (ছুটি)</option>
                  <option value="Exam">Exam (পরীক্ষা)</option>
                  <option value="Event">Event (অনুষ্ঠান)</option>
                </select>
              </div>

              <button 
                className={styles.btnPrimary} 
                style={{ flex: '0 0 auto', width: 'auto', padding: '11px 24px', marginTop: 0, height: '42px' }} 
                onClick={handleAddCalendarEvent}
              >
                ➕ Add Event
              </button>
            </div>

            {/* Date Range Toggle & Summary */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '12px', paddingTop: '10px', borderTop: '1px dashed #cbd5e1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '700', color: '#1e3a8a' }}>
                <input 
                  type="checkbox" 
                  checked={calendarForm.isRange || false} 
                  onChange={(e) => setCalendarForm(prev => ({ 
                    ...prev, 
                    isRange: e.target.checked, 
                    endDate: e.target.checked ? (prev.endDate || prev.date) : '' 
                  }))} 
                  style={{ width: '16px', height: '16px', accentColor: '#2563eb', cursor: 'pointer' }}
                />
                📅 টানা কয়েকদিনের ছুটি বা তারিখ রেঞ্জ (Date Range)
              </label>

              {calendarForm.isRange && calendarForm.date && calendarForm.endDate && calendarForm.endDate >= calendarForm.date && (
                <span style={{ fontSize: '12.5px', color: '#059669', background: '#dcfce7', padding: '3px 10px', borderRadius: '12px', fontWeight: '700' }}>
                  ✅ মোট দিন: {Math.round((new Date(calendarForm.endDate) - new Date(calendarForm.date)) / (1000 * 60 * 60 * 24)) + 1} দিন
                </span>
              )}
            </div>
          </div>
          
          <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>তারিখ (Date)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ইভেন্ট / ছুটির বিবরণ (Title)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>ধরন (Type)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>অ্যাকশন (Action)</th>
                </tr>
              </thead>
              <tbody>
                {calendarEvents.length === 0 && <tr><td colSpan="4" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>ক্যালেন্ডারে কোনো ইভেন্ট এখনো যুক্ত করা হয়নি।</td></tr>}
                {calendarEvents.sort((a,b) => new Date(a.startDate || a.date) - new Date(b.startDate || b.date)).map(e => {
                  const isMultiDay = e.startDate && e.endDate && e.startDate !== e.endDate;
                  const countDays = isMultiDay 
                    ? Math.round((new Date(e.endDate) - new Date(e.startDate)) / (1000 * 60 * 60 * 24)) + 1 
                    : 1;

                  return (
                    <tr 
                      key={e.id} 
                      style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                      onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                    >
                      <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '14px' }}>
                        {isMultiDay ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ color: '#1e3a8a', fontWeight: '800' }}>{new Date(e.startDate).toLocaleDateString('en-GB')} – {new Date(e.endDate).toLocaleDateString('en-GB')}</span>
                            <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '10px', fontWeight: 'bold' }}>
                              {countDays} দিন
                            </span>
                          </div>
                        ) : (
                          new Date(e.date || e.startDate).toLocaleDateString('en-GB')
                        )}
                      </td>
                      <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '700', fontSize: '14.5px' }}>{e.title}</td>
                      <td style={{ padding: '16px 20px' }}>
                        <span style={{ 
                          background: e.type === 'Holiday' ? '#fee2e2' : e.type === 'Exam' ? '#eff6ff' : '#ecfdf5', 
                          color: e.type === 'Holiday' ? '#b91c1c' : e.type === 'Exam' ? '#1d4ed8' : '#047857', 
                          border: e.type === 'Holiday' ? '1px solid #fca5a5' : e.type === 'Exam' ? '1px solid #bfdbfe' : '1px solid #a7f3d0',
                          padding: '5px 12px', borderRadius: '20px', fontSize: '12.5px', fontWeight: '800' 
                        }}>{e.type}</span>
                      </td>
                      <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                        <button onClick={() => handleDeleteCalendarEvent(e.id)} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: '700' }}>🗑️ Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'exams' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📝 Exam Configuration</h3>
          
          <div style={{ padding: '20px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '20px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', marginBottom: '15px', textTransform: 'uppercase' }}>
              {examForm.id ? '✏️ Edit Exam Setup' : '➕ Add New Exam Setup'}
            </h4>
            <div className={styles.formGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px' }}>Exam Name (English) *</label>
                <input type="text" className={styles.formControl} placeholder="e.g. Half Yearly Exam" value={examForm.nameEn} onChange={(e) => setExamForm({...examForm, nameEn: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px' }}>Exam Name (Bengali) *</label>
                <input type="text" className={styles.formControl} placeholder="e.g. অর্ধবার্ষিক পরীক্ষা" value={examForm.nameBn} onChange={(e) => setExamForm({...examForm, nameBn: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px' }}>Sub-exams (Comma separated)</label>
                <input type="text" className={styles.formControl} placeholder="e.g. 1st Monthly, 2nd Monthly" value={examForm.components} onChange={(e) => setExamForm({...examForm, components: e.target.value})} />
              </div>
            </div>
            
            <div style={{ marginTop: '15px', display: 'flex', gap: '10px' }}>
              <button className={styles.btnPrimary} style={{ marginTop: 0, padding: '10px 20px', width: 'auto' }} onClick={handleAddExam}>
                {examForm.id ? '💾 Update Exam' : '💾 Save Exam'}
              </button>
              {examForm.id && (
                <button style={{ background: '#94a3b8', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }} onClick={() => setExamForm({nameEn:'', nameBn:'', components:''})}>
                  Cancel Edit
                </button>
              )}
            </div>
          </div>
          
          <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '600px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '16px 20px', fontSize: '13px', textTransform: 'uppercase', color: '#0f172a', fontWeight: '800', letterSpacing: '0.5px' }}>Exam Name (EN)</th>
                  <th style={{ padding: '16px 20px', fontSize: '13px', textTransform: 'uppercase', color: '#0f172a', fontWeight: '800', letterSpacing: '0.5px' }}>Exam Name (BN)</th>
                  <th style={{ padding: '16px 20px', fontSize: '13px', textTransform: 'uppercase', color: '#0f172a', fontWeight: '800', letterSpacing: '0.5px' }}>Sub-exams</th>
                  <th style={{ padding: '16px 20px', fontSize: '13px', textTransform: 'uppercase', color: '#0f172a', fontWeight: '800', letterSpacing: '0.5px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {exams.length === 0 && <tr><td colSpan="4" style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>No exams configured yet.</td></tr>}
                {exams.map(e => (
                  <tr 
                    key={e.id} 
                    style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '15px' }}>{e.nameEn || e.name}</td>
                    <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '700', fontSize: '15px' }}>{e.nameBn || e.name}</td>
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                         {(e.components || []).map(c => (
                           <span key={c} style={{ background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', border: '1px solid #bae6fd' }}>{c}</span>
                         ))}
                         {(!e.components || e.components.length === 0) && <span style={{ color: '#94a3b8', fontSize: '13px' }}>None</span>}
                      </div>
                    </td>
                    <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button onClick={() => handleEditExam(e)} style={{ background: '#f59e0b', color: 'white', border: 'none', padding: '7px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>✏️ Edit</button>
                        <button onClick={() => handleDeleteExam(e.id)} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '7px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}>🗑️ Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'grading' && (
        <div className={styles.card} id="gradingFormContainer">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <h3 className={styles.cardTitle} style={{ margin: 0 }}>
              💯 Grading System Configuration
            </h3>
            {editingGradeId && (
              <span style={{ 
                background: '#eff6ff', 
                color: '#1d4ed8', 
                border: '1px solid #bfdbfe',
                padding: '4px 12px', 
                borderRadius: '20px', 
                fontSize: '13px', 
                fontWeight: 'bold',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                ✏️ সম্পাদনা মোড (Edit Mode) চালু আছে
              </span>
            )}
          </div>

          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Marks Range (Min - Max)</label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input type="number" placeholder="Min (e.g. 80)" value={gradingForm.min} onChange={(e) => setGradingForm({...gradingForm, min: e.target.value})} />
                <input type="number" placeholder="Max (e.g. 100)" value={gradingForm.max} onChange={(e) => setGradingForm({...gradingForm, max: e.target.value})} />
              </div>
            </div>
            <div className={styles.formGroup}><label>Grade Letter</label><input type="text" placeholder="e.g. A+" value={gradingForm.grade} onChange={(e) => setGradingForm({...gradingForm, grade: e.target.value})} /></div>
            <div className={styles.formGroup}><label>Grade Point (GPA)</label><input type="number" step="0.01" placeholder="e.g. 5.00" value={gradingForm.point} onChange={(e) => setGradingForm({...gradingForm, point: e.target.value})} /></div>
            <div className={styles.formGroup}><label>Remarks (English)</label><input type="text" placeholder="e.g. Outstanding / Excellent" value={gradingForm.remarksEn} onChange={(e) => setGradingForm({...gradingForm, remarksEn: e.target.value})} /></div>
            <div className={styles.formGroup}><label>Remarks (Bangla)</label><input type="text" placeholder="e.g. চমৎকার / অসাধারণ" value={gradingForm.remarksBn} onChange={(e) => setGradingForm({...gradingForm, remarksBn: e.target.value})} /></div>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
            <button 
              className={styles.btnPrimary} 
              onClick={handleAddGrade}
              style={editingGradeId ? { background: '#2563eb', display: 'flex', alignItems: 'center', gap: '6px' } : {}}
            >
              {editingGradeId ? '💾 Update Grade Rule (আপডেট করুন)' : '➕ Add Grade Rule'}
            </button>
            {editingGradeId && (
              <button 
                onClick={handleCancelEditGrade} 
                style={{ 
                  background: '#64748b', 
                  color: 'white', 
                  border: 'none', 
                  padding: '10px 18px', 
                  borderRadius: '8px', 
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                ✕ Cancel (বাতিল)
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
            <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Range</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Grade</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Point</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Remarks (EN)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Remarks (BN)</th>
                  <th style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {gradingRules.map(g => (
                  <tr 
                    key={g.id} 
                    style={{ borderBottom: '1px solid #f1f5f9', background: editingGradeId === g.id ? '#eff6ff' : 'transparent', transition: 'background 0.15s ease' }}
                    onMouseEnter={(e) => { if (editingGradeId !== g.id) e.currentTarget.style.background = '#f8fafc'; }}
                    onMouseLeave={(e) => { if (editingGradeId !== g.id) e.currentTarget.style.background = 'transparent'; }}
                  >
                    <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '14.5px' }}>{g.min} - {g.max !== undefined && g.max !== '' ? g.max : '100'}</td>
                    <td style={{ padding: '16px 20px' }}>
                      <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '4px 12px', borderRadius: '6px', fontWeight: '800', fontSize: '14px' }}>
                        {g.grade}
                      </span>
                    </td>
                    <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '800', fontSize: '14.5px' }}>{g.point}</td>
                    <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '600', fontSize: '14px' }}>{g.remarksEn || '-'}</td>
                    <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '600', fontSize: '14px' }}>{g.remarksBn || '-'}</td>
                    <td style={{ padding: '16px 20px', textAlign: 'center' }}>
                      <div style={{ display: 'inline-flex', gap: '8px' }}>
                        <button 
                          onClick={() => handleEditGrade(g)} 
                          style={{ 
                            background: '#3b82f6', 
                            color: 'white', 
                            border: 'none', 
                            padding: '7px 14px', 
                            borderRadius: '6px', 
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '13px'
                          }}
                        >
                          ✏️ Edit
                        </button>
                        <button 
                          onClick={() => handleDeleteGrade(g.id)} 
                          style={{ 
                            background: '#fee2e2', 
                            color: '#dc2626', 
                            border: '1px solid #fca5a5', 
                            padding: '7px 14px', 
                            borderRadius: '6px', 
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontWeight: '600',
                            fontSize: '13px'
                          }}
                        >
                          🗑️ Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {gradingRules.length === 0 && <tr><td colSpan="6" style={{ padding: '15px', textAlign: 'center' }}>No grade rules added yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'routine' && (
        <div>
          {/* Header Banner */}
          <div style={{
            background: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
            borderRadius: '16px',
            padding: '20px 24px',
            color: 'white',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            boxShadow: '0 4px 14px rgba(37,99,235,0.18)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '46px', height: '46px', borderRadius: '12px',
                backgroundColor: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(10px)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px'
              }}>
                🕒
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: '800' }}>শ্রেণি রুটিন ও সময়সূচি ব্যবস্থাপনা</h3>
                <p style={{ margin: '3px 0 0 0', fontSize: '13px', color: '#e0f2fe' }}>
                  শ্রেণি, শাখা ও বার অনুযায়ী বিষয়ভিত্তিক পিরিয়ড ও শিক্ষক নির্ধারণ করুন। এখানে ড্রপডাউন থেকে শিক্ষক নির্বাচন করলে শিক্ষক পোর্টালে তার নিজস্ব ক্লাস সূচি সরাসরি প্রদর্শিত হবে।
                </p>
              </div>
            </div>
            <div style={{ fontSize: '12.5px', fontWeight: '800', background: 'rgba(255,255,255,0.25)', padding: '6px 14px', borderRadius: '20px' }}>
              সংরক্ষিত রুটিন: {routines.length} টি
            </div>
          </div>

          {/* Routine Builder Card */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '18px',
            border: '1.5px solid #e2e8f0',
            padding: '24px',
            marginBottom: '28px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
          }}>
            {/* Top Selectors: Class, Section, Day */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
              background: '#f8fafc',
              padding: '16px 20px',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              marginBottom: '16px'
            }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#334155', marginBottom: '6px' }}>
                  🏫 শ্রেণি (Class) *
                </label>
                <select 
                  className={styles.formControl} 
                  value={routineForm.class} 
                  onChange={e => setRoutineForm({...routineForm, class: e.target.value})}
                  style={{ margin: 0, backgroundColor: 'white', fontWeight: '600' }}
                >
                  <option value="">-- শ্রেণি নির্বাচন করুন --</option>
                  {classes.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#334155', marginBottom: '6px' }}>
                  👥 শাখা (Section)
                </label>
                <select 
                  className={styles.formControl} 
                  value={routineForm.section} 
                  onChange={e => setRoutineForm({...routineForm, section: e.target.value})}
                  style={{ margin: 0, backgroundColor: 'white', fontWeight: '600' }}
                >
                  <option value="">-- সকল শাখা / All Sections --</option>
                  {classes.find(c => c.name === routineForm.class)?.section?.split(',').map(s => (
                    <option key={s.trim()} value={s.trim()}>{s.trim()}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '800', color: '#334155', marginBottom: '6px' }}>
                  📅 বার (Day of Week) *
                </label>
                <select 
                  className={styles.formControl} 
                  value={routineForm.day} 
                  onChange={e => handleSelectRoutineDay(e.target.value)}
                  style={{ margin: 0, backgroundColor: 'white', fontWeight: '700', color: '#0369a1' }}
                >
                  {daysOfWeek.map(d => {
                    const bnDays = {
                      Saturday: 'শনিবার (Saturday)',
                      Sunday: 'রবিবার (Sunday)',
                      Monday: 'সোমবার (Monday)',
                      Tuesday: 'মঙ্গলবার (Tuesday)',
                      Wednesday: 'বুধবার (Wednesday)',
                      Thursday: 'বৃহস্পতিবার (Thursday)',
                      Friday: 'শুক্রবার (Friday)'
                    };
                    return <option key={d} value={d}>{bnDays[d] || d}</option>;
                  })}
                </select>
              </div>
            </div>

            {/* Quick Day Switcher Pills */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ fontSize: '11.5px', fontWeight: '800', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                সপ্তাহের বার নির্বাচন করুন (Quick Day Switcher):
              </div>
              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
                {daysOfWeek.map(d => {
                  const isSelected = routineForm.day === d;
                  const bnShort = {
                    Saturday: 'শনিবার',
                    Sunday: 'রবিবার',
                    Monday: 'সোমবার',
                    Tuesday: 'মঙ্গলবার',
                    Wednesday: 'বুধবার',
                    Thursday: 'বৃহস্পতিবার',
                    Friday: 'শুক্রবার'
                  };
                  // Check if routine exists for this class & day
                  const hasSaved = routines.some(r => r.class === routineForm.class && (!routineForm.section || r.section === routineForm.section) && r.day === d);

                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleSelectRoutineDay(d)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: '10px',
                        border: isSelected ? 'none' : '1px solid #cbd5e1',
                        background: isSelected ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : '#f8fafc',
                        color: isSelected ? 'white' : '#334155',
                        fontWeight: isSelected ? '800' : '600',
                        fontSize: '12.5px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: isSelected ? '0 3px 8px rgba(37,99,235,0.3)' : 'none',
                        transition: 'all 0.2s'
                      }}
                    >
                      <span>{bnShort[d] || d}</span>
                      {hasSaved && (
                        <span style={{
                          width: '7px', height: '7px', borderRadius: '50%',
                          backgroundColor: isSelected ? '#a7f3d0' : '#10b981',
                          display: 'inline-block'
                        }} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Periods Header & List */}
            <div style={{ borderTop: '1.5px dashed #e2e8f0', paddingTop: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#1e293b' }}>
                    📚 পিরিয়ড ও ক্লাসের সময়সূচি ({routineForm.periods.length} টি পিরিয়ড)
                  </h4>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                    প্রতিটি পিরিয়ডের সময়, বিষয়, দায়িত্বপ্রাপ্ত শিক্ষক এবং কক্ষ নম্বর দিন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddPeriod}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px',
                    background: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #bfdbfe',
                    padding: '8px 16px', borderRadius: '10px', fontWeight: '700', fontSize: '12.5px',
                    cursor: 'pointer', transition: 'all 0.2s'
                  }}
                >
                  ➕ নতুন পিরিয়ড যোগ করুন
                </button>
              </div>

              {/* Empty state if no periods */}
              {routineForm.periods.length === 0 ? (
                <div style={{
                  textAlign: 'center', padding: '36px 20px', borderRadius: '14px',
                  border: '1.5px dashed #cbd5e1', backgroundColor: '#fafafa', color: '#64748b',
                  marginBottom: '20px'
                }}>
                  <div style={{ fontSize: '36px', marginBottom: '6px' }}>🕒</div>
                  <div style={{ fontWeight: '800', color: '#334155', fontSize: '15px' }}>
                    {routineForm.class ? `${routineForm.class} (${routineForm.day}) এর কোনো পিরিয়ড যোগ করা হয়নি` : 'কোনো পিরিয়ড যোগ করা হয়নি'}
                  </div>
                  <p style={{ fontSize: '12.5px', color: '#94a3b8', margin: '4px 0 14px 0' }}>
                    উপরে "➕ নতুন পিরিয়ড যোগ করুন" বাটনে ক্লিক করে ক্লাসের সময় ও শিক্ষক নির্বাচন করুন।
                  </p>
                  <button
                    type="button"
                    onClick={handleAddPeriod}
                    style={{
                      background: '#2563eb', color: 'white', border: 'none',
                      padding: '9px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '13px',
                      cursor: 'pointer', boxShadow: '0 2px 6px rgba(37,99,235,0.3)'
                    }}
                  >
                    ➕ ১ম পিরিয়ড যুক্ত করুন
                  </button>
                </div>
              ) : (
                /* Period Cards */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
                  {routineForm.periods.map((p, idx) => (
                    <div 
                      key={idx} 
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #bfdbfe',
                        borderLeft: '5px solid #2563eb',
                        borderRadius: '14px',
                        padding: '14px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                        boxShadow: '0 4px 12px rgba(37,99,235,0.06)'
                      }}
                    >
                      {/* Period Badge */}
                      <div style={{
                        width: '80px', padding: '8px 10px', borderRadius: '10px',
                        backgroundColor: '#eff6ff', color: '#1d4ed8', fontWeight: '800',
                        border: '1.5px solid #bfdbfe',
                        fontSize: '12px', textAlign: 'center', flexShrink: 0
                      }}>
                        পিরিয়ড {idx + 1}
                      </div>

                      {/* Time Input */}
                      <div style={{ flex: '1 1 150px', minWidth: '140px' }}>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                          ⏰ সময় (Time)
                        </label>
                        <input 
                          type="text" 
                          className={styles.formControl} 
                          placeholder="যেমন: 10:00 - 10:45 AM" 
                          value={p.time} 
                          onChange={e => handlePeriodChange(idx, 'time', e.target.value)} 
                          style={{ margin: 0, padding: '9px 12px', fontSize: '13px', backgroundColor: 'white' }} 
                        />
                      </div>

                      {/* Subject with Datalist */}
                      <div style={{ flex: '1.2 1 170px', minWidth: '160px' }}>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                          📖 বিষয় (Subject)
                        </label>
                        <input 
                          type="text" 
                          list={`sub-datalist-${idx}`}
                          className={styles.formControl} 
                          placeholder="বিষয় নির্বাচন বা লিখুন" 
                          value={p.subject} 
                          onChange={e => handleSubjectChangeForPeriod(idx, e.target.value)} 
                          style={{ margin: 0, padding: '9px 12px', fontSize: '13px', backgroundColor: 'white' }} 
                        />
                        <datalist id={`sub-datalist-${idx}`}>
                          {subjectsList
                            .filter(s => !routineForm.class || !s.class || s.class.toLowerCase() === routineForm.class.toLowerCase())
                            .map(s => (
                              <option key={s.id} value={s.subjectBn || s.subjectEn}>
                                {s.subjectEn} {s.code ? `(${s.code})` : ''}
                              </option>
                            ))
                          }
                        </datalist>
                      </div>

                      {/* Teacher Select Dropdown (Guaranteed match for Teacher Portal) */}
                      <div style={{ flex: '1.6 1 210px', minWidth: '190px' }}>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '800', color: '#1e40af', marginBottom: '4px' }}>
                          🧑‍🏫 শিক্ষক (Teacher) *
                        </label>
                        <select 
                          className={styles.formControl} 
                          value={p.teacher || ''} 
                          onChange={e => handlePeriodChange(idx, 'teacher', e.target.value)}
                          style={{
                            margin: 0, padding: '9px 12px', fontSize: '13px',
                            backgroundColor: '#ffffff',
                            border: p.teacher ? '1.5px solid #2563eb' : '1.5px solid #cbd5e1',
                            fontWeight: p.teacher ? '700' : '500',
                            color: p.teacher ? '#0f172a' : '#64748b'
                          }}
                        >
                          <option value="">-- শিক্ষক নির্বাচন করুন --</option>
                          {teachersList.map(t => {
                            const name = t.nameEn || t.nameBn || t.name || 'শিক্ষক';
                            const id = t.staffId || t.id;
                            const desig = t.designation || '';
                            return (
                              <option key={t.id} value={name}>
                                {name} {desig ? `(${desig})` : ''} {id ? `[ID: ${id}]` : ''}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Room Input */}
                      <div style={{ flex: '0.8 1 90px', minWidth: '85px' }}>
                        <label style={{ display: 'block', fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '4px' }}>
                          📍 কক্ষ (Room)
                        </label>
                        <input 
                          type="text" 
                          className={styles.formControl} 
                          placeholder="যেমন: ১০২" 
                          value={p.room || ''} 
                          onChange={e => handlePeriodChange(idx, 'room', e.target.value)} 
                          style={{ margin: 0, padding: '9px 12px', fontSize: '13px', backgroundColor: 'white' }} 
                        />
                      </div>

                      {/* Delete Period Button */}
                      <div style={{ paddingTop: '18px' }}>
                        <button 
                          type="button"
                          onClick={() => handleRemovePeriod(idx)} 
                          title="এই পিরিয়ডটি মুছুন"
                          style={{
                            background: '#fee2e2', color: '#ef4444', border: '1px solid #fca5a5',
                            width: '38px', height: '38px', borderRadius: '10px', display: 'flex',
                            alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                            fontSize: '15px', transition: 'all 0.2s'
                          }}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons Row */}
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button 
                  type="button"
                  onClick={handleAddPeriod} 
                  style={{
                    background: '#eff6ff', color: '#2563eb', border: '1.5px solid #bfdbfe',
                    padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontWeight: '700',
                    fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px'
                  }}
                >
                  ➕ পিরিয়ড যোগ করুন
                </button>
                <button 
                  type="button"
                  onClick={handleSaveRoutine} 
                  style={{
                    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
                    color: 'white', border: 'none', padding: '11px 26px', borderRadius: '10px',
                    cursor: 'pointer', fontWeight: '800', fontSize: '14px',
                    boxShadow: '0 4px 12px rgba(16,185,129,0.3)', display: 'flex', alignItems: 'center', gap: '8px'
                  }}
                >
                  💾 রুটিন সংরক্ষণ করুন
                </button>
                <button 
                  type="button"
                  onClick={() => setRoutineForm({ class: routineForm.class, section: routineForm.section, day: 'Saturday', periods: [] })}
                  style={{
                    background: '#f1f5f9', color: '#64748b', border: '1px solid #cbd5e1',
                    padding: '10px 16px', borderRadius: '10px', cursor: 'pointer', fontWeight: '600',
                    fontSize: '13px'
                  }}
                >
                  🔄 ফর্ম ক্লিয়ার
                </button>
              </div>
            </div>
          </div>
          
          {/* Saved Routines Explorer */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '18px',
            border: '1.5px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#1e293b' }}>
                  📋 সংরক্ষিত ক্লাস রুটিন তালিকা ({routines.length} টি)
                </h4>
                <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#64748b' }}>
                  সংরক্ষিত রুটিনসমূহ দেখুন, প্রয়োজন অনুযায়ী এডিট বা প্রিন্ট করুন।
                </p>
              </div>

              {/* Filters */}
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <select 
                  className={styles.formControl}
                  value={routineFilterClass}
                  onChange={e => setRoutineFilterClass(e.target.value)}
                  style={{ margin: 0, fontSize: '12.5px', padding: '6px 12px', minWidth: '140px' }}
                >
                  <option value="">-- সকল শ্রেণি --</option>
                  {classes.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
                <select 
                  className={styles.formControl}
                  value={routineFilterDay}
                  onChange={e => setRoutineFilterDay(e.target.value)}
                  style={{ margin: 0, fontSize: '12.5px', padding: '6px 12px', minWidth: '130px' }}
                >
                  <option value="">-- সকল বার --</option>
                  {daysOfWeek.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
              <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '750px', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>শ্রেণি ও শাখা</th>
                    <th style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '130px' }}>বার (Day)</th>
                    <th style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>পিরিয়ড ও শিক্ষক সূচি</th>
                    <th style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px', width: '180px', textAlign: 'center' }}>অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {routines.length === 0 && (
                    <tr>
                      <td colSpan="4" style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>
                        কোনো রুটিন এখনো সংরক্ষিত নেই।
                      </td>
                    </tr>
                  )}
                  {routines
                    .filter(r => {
                      if (routineFilterClass && r.class !== routineFilterClass) return false;
                      if (routineFilterDay && r.day !== routineFilterDay) return false;
                      return true;
                    })
                    .map(r => (
                      <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                          <span style={{
                            display: 'inline-block', backgroundColor: '#eff6ff', color: '#1d4ed8',
                            fontWeight: '800', padding: '4px 10px', borderRadius: '8px', border: '1px solid #bfdbfe'
                          }}>
                            {r.class} {r.section ? `(${r.section})` : ''}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                          <span style={{
                            display: 'inline-block', backgroundColor: '#f0fdf4', color: '#15803d',
                            fontWeight: '800', padding: '4px 10px', borderRadius: '8px', border: '1px solid #bbf7d0'
                          }}>
                            {r.day}
                          </span>
                        </td>
                        <td style={{ padding: '14px 16px', verticalAlign: 'top' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            {(r.periods || []).map((p, i) => (
                              <div 
                                key={i} 
                                style={{
                                  fontSize: '12px', background: '#f8fafc', padding: '6px 12px',
                                  borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex',
                                  alignItems: 'center', gap: '8px', flexWrap: 'wrap'
                                }}
                              >
                                <span style={{ color: '#047857', fontWeight: '800' }}>⏰ {p.time || `পিরিয়ড ${i+1}`}</span>
                                <span>•</span>
                                <span style={{ color: '#1e3a8a', fontWeight: '800' }}>📖 {p.subject}</span>
                                <span>•</span>
                                <span style={{ color: '#6d28d9', fontWeight: '600' }}>🧑‍🏫 {p.teacher || 'অনির্ধারিত'}</span>
                                {p.room && (
                                  <>
                                    <span>•</span>
                                    <span style={{ color: '#0369a1', fontWeight: '600', backgroundColor: '#e0f2fe', padding: '1px 6px', borderRadius: '4px' }}>
                                      📍 রুম: {p.room}
                                    </span>
                                  </>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px', verticalAlign: 'top', textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <button 
                              type="button"
                              onClick={() => {
                                setRoutineForm({ class: r.class, section: r.section || '', day: r.day, periods: r.periods || [] });
                                window.scrollTo({ top: 150, behavior: 'smooth' });
                              }} 
                              style={{
                                background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a',
                                padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '700'
                              }}
                              title="এডিট করুন"
                            >
                              ✏️ Edit
                            </button>
                            <button 
                              type="button"
                              onClick={() => handlePrintClassRoutine(r)} 
                              style={{
                                background: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #bfdbfe',
                                padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '700'
                              }}
                              title="ক্লাস রুটিন প্রিন্ট করুন"
                            >
                              🖨️ Print
                            </button>
                            <button 
                              type="button"
                              onClick={() => handleDeleteRoutine(r.id)} 
                              style={{
                                background: '#fee2e2', color: '#ef4444', border: '1px solid #fca5a5',
                                padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '700'
                              }}
                              title="মুছে ফেলুন"
                            >
                              🗑️ Del
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'exam_routine' && (
        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
            <h3 className={styles.cardTitle} style={{ margin: 0 }}>📝 Manage Exam Routine / Schedule</h3>
            {examRoutineForm.id && (
              <button 
                onClick={() => setExamRoutineForm({
                  id: '',
                  examName: '',
                  className: '',
                  section: '',
                  academicYear: currentYear || '',
                  instructions: '১. পরীক্ষা শুরুর ১৫ মিনিট পূর্বে পরীক্ষা হলে উপস্থিত হতে হবে।\n২. পরীক্ষার হলে কোনো প্রকার মোবাইল বা অননুমোদিত সরঞ্জাম আনা সম্পূর্ণ নিষিদ্ধ।\n৩. প্রবেশপত্র ও প্রয়োজনীয় শিক্ষা উপকরণ সাথে রাখতে হবে।',
                  schedules: [{ id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }]
                })}
                style={{ background: '#64748b', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold' }}
              >
                ➕ Create New Routine (নতুন রুটিন তৈরি)
              </button>
            )}
          </div>

          {/* Builder Form Card */}
          <div style={{ padding: '24px', background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', marginBottom: '30px' }}>
            <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#1e293b', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⚙️ {examRoutineForm.id ? 'রুটিন সম্পাদনা করুন (Edit Routine)' : 'নতুন পরীক্ষার রুটিন তৈরি করুন (Create Exam Routine)'}
            </h4>
            
            <div className={styles.formGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 700 }}>মূল পরীক্ষা (Main Exam / Term) *</label>
                {exams.length > 0 ? (
                  <select 
                    className={styles.formControl} 
                    value={examRoutineForm.mainExamName} 
                    onChange={e => {
                      const sel = e.target.value;
                      setExamRoutineForm(prev => ({
                        ...prev,
                        mainExamName: sel,
                        subExamName: '',
                        customSubExam: ''
                      }));
                    }}
                  >
                    <option value="">-- মূল পরীক্ষা নির্বাচন করুন --</option>
                    {exams.map(e => (
                      <option key={e.id || e.nameEn} value={e.nameBn || e.nameEn || e.name}>
                        {e.nameBn || e.nameEn || e.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    placeholder="e.g. ১ম সাময়িক পরীক্ষা ২০২৬" 
                    value={examRoutineForm.mainExamName} 
                    onChange={e => setExamRoutineForm(prev => ({ ...prev, mainExamName: e.target.value }))} 
                  />
                )}
              </div>

              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 700 }}>রুটিনের ধরন (Exam Type) *</label>
                <select 
                  className={styles.formControl}
                  value={examRoutineForm.examCategory}
                  onChange={e => {
                    const cat = e.target.value;
                    setExamRoutineForm(prev => ({
                      ...prev,
                      examCategory: cat,
                      subExamName: cat === 'main' ? '' : prev.subExamName
                    }));
                  }}
                >
                  <option value="main">📌 মূল পরীক্ষা (Main Term Full Exam)</option>
                  <option value="sub">📝 উপ-পরীক্ষা / সাব-এক্সাম (Sub-exam / Class Test)</option>
                </select>
              </div>

              {examRoutineForm.examCategory === 'sub' && (
                <div className={styles.formGroup} style={{ margin: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: 700 }}>উপ-পরীক্ষা নির্বাচন (Select Sub-exam) *</label>
                  {(() => {
                    const chosenExam = exams.find(e => (e.nameBn || e.nameEn || e.name) === examRoutineForm.mainExamName);
                    const comps = chosenExam?.components || [];
                    return (
                      <select
                        className={styles.formControl}
                        value={examRoutineForm.subExamName}
                        onChange={e => setExamRoutineForm(prev => ({ ...prev, subExamName: e.target.value }))}
                      >
                        <option value="">-- উপ-পরীক্ষা নির্বাচন করুন --</option>
                        {comps.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                        <option value="custom">➕ কাস্টম উপ-পরীক্ষা (নতুন নাম লিখুন)</option>
                      </select>
                    );
                  })()}
                </div>
              )}

              {examRoutineForm.examCategory === 'sub' && (examRoutineForm.subExamName === 'custom' || !(exams.find(e => (e.nameBn || e.nameEn || e.name) === examRoutineForm.mainExamName)?.components?.length)) && (
                <div className={styles.formGroup} style={{ margin: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: 700 }}>কাস্টম উপ-পরীক্ষার নাম *</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    placeholder="e.g. ১ম ক্লাস টেস্ট / মাসিক পরীক্ষা" 
                    value={examRoutineForm.customSubExam} 
                    onChange={e => setExamRoutineForm(prev => ({ ...prev, customSubExam: e.target.value }))}
                  />
                </div>
              )}

              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 700 }}>শ্রেণি (Class) *</label>
                <select 
                  className={styles.formControl} 
                  value={examRoutineForm.className} 
                  onChange={e => setExamRoutineForm(prev => ({ ...prev, className: e.target.value }))}
                >
                  <option value="">-- শ্রেণি নির্বাচন করুন --</option>
                  {classes.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>

              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 700 }}>শাখা (Section)</label>
                <select 
                  className={styles.formControl} 
                  value={examRoutineForm.section} 
                  onChange={e => setExamRoutineForm(prev => ({ ...prev, section: e.target.value }))}
                >
                  <option value="">সকল শাখা (All Sections)</option>
                  {classes.find(c => c.name === examRoutineForm.className)?.section?.split(',').map(s => (
                    <option key={s.trim()} value={s.trim()}>{s.trim()}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup} style={{ margin: 0 }}>
                <label style={{ fontSize: '12px', fontWeight: 700 }}>শিক্ষাবর্ষ (Academic Year)</label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  placeholder="e.g. 2026" 
                  value={examRoutineForm.academicYear || currentYear} 
                  onChange={e => setExamRoutineForm(prev => ({ ...prev, academicYear: e.target.value }))} 
                />
              </div>
            </div>

            {/* Helper Tip for Multiple Exams on Same Day */}
            <div style={{ background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', fontSize: '13px', color: '#1e40af', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '20px' }}>💡</span>
              <div>
                <strong>একই দিনে একাধিক পরীক্ষা পদ্ধতি:</strong> একই দিনে ২টি বা ৩টি পরীক্ষা হলে বিষয় ও সময়ের ঘরে এন্টার (Enter) দিয়ে প্রতি লাইনে একটি করে বিষয় ও সময় লিখুন (যেমন: ১ম লাইনে 'বাংলা ১ম পত্র', ২য় লাইনে 'বাংলা ২য় পত্র')। রুটিন টেবিল ও প্রিন্ট কপিতে একই সারিতে প্রতিটি পরীক্ষা আলাদা লাইনে সুন্দরভাবে সজ্জিত হয়ে আসবে।
              </div>
            </div>

            {/* Routine Schedule Timetable Builder */}
            <div style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                <label style={{ fontSize: '13px', fontWeight: 800, color: '#334155' }}>
                  📅 বিষয় ও সময়সূচি বিবরণী (Exam Timetable Schedules)
                </label>
                <button 
                  type="button"
                  onClick={handleAddScheduleRow} 
                  style={{ background: '#2563eb', color: 'white', border: 'none', padding: '6px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                >
                  ➕ Add Row (আরেকটি বিষয় যোগ করুন)
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {examRoutineForm.schedules.map((item, idx) => (
                  <div key={item.id || idx} style={{ display: 'grid', gridTemplateColumns: 'minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(180px, 2fr) minmax(170px, 1.8fr) minmax(100px, 0.8fr) 40px', gap: '10px', background: 'white', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', alignItems: 'start' }}>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px', fontWeight: 600 }}>তারিখ (Date) *</span>
                      <input 
                        type="date" 
                        className={styles.formControl} 
                        value={item.date} 
                        onChange={e => handleScheduleChange(idx, 'date', e.target.value)} 
                        style={{ padding: '8px', fontSize: '12px' }}
                      />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px', fontWeight: 600 }}>বার (Day)</span>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        placeholder="অটো আসবে" 
                        value={item.day} 
                        onChange={e => handleScheduleChange(idx, 'day', e.target.value)} 
                        style={{ padding: '8px', fontSize: '12px' }}
                      />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px', fontWeight: 600 }}>বিষয় (প্রতি লাইনে একটি) *</span>
                      <textarea 
                        rows={2}
                        className={styles.formControl} 
                        placeholder="বাংলা ১ম পত্র&#10;বাংলা ২য় পত্র" 
                        value={item.subject} 
                        onChange={e => handleScheduleChange(idx, 'subject', e.target.value)} 
                        style={{ padding: '8px', fontSize: '12px', fontWeight: 600, resize: 'vertical' }}
                      />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px', fontWeight: 600 }}>সময় (প্রতি লাইনে সময়)</span>
                      <textarea 
                        rows={2}
                        className={styles.formControl} 
                        placeholder="10:00 AM - 11:30 AM&#10;12:00 PM - 01:30 PM" 
                        value={item.time} 
                        onChange={e => handleScheduleChange(idx, 'time', e.target.value)} 
                        style={{ padding: '8px', fontSize: '12px', resize: 'vertical' }}
                      />
                    </div>
                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px', fontWeight: 600 }}>কক্ষ/হল (Room)</span>
                      <textarea 
                        rows={2}
                        className={styles.formControl} 
                        placeholder="১০১&#10;১০২" 
                        value={item.room} 
                        onChange={e => handleScheduleChange(idx, 'room', e.target.value)} 
                        style={{ padding: '8px', fontSize: '12px', resize: 'vertical' }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: '20px' }}>
                      <button 
                        type="button"
                        onClick={() => handleRemoveScheduleRow(idx)} 
                        title="Remove Row"
                        style={{ background: '#fee2e2', color: '#ef4444', border: '1px solid #fecaca', borderRadius: '6px', width: '34px', height: '34px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}
                      >
                        ❌
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Instructions box */}
            <div style={{ marginTop: '20px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px' }}>
                পরীক্ষার্থীদের জন্য সাধারণ নির্দেশনাবলী (General Instructions)
              </label>
              <textarea 
                rows="3" 
                className={styles.formControl} 
                value={examRoutineForm.instructions} 
                onChange={e => setExamRoutineForm({ ...examRoutineForm, instructions: e.target.value })}
                placeholder="পরীক্ষার নিয়মাবলী ও নির্দেশনাবলী এখানে লিখুন..."
                style={{ width: '100%', padding: '10px', fontSize: '13px', lineHeight: 1.5 }}
              />
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
              <button 
                onClick={handleSaveExamRoutine} 
                className={styles.btnPrimary} 
                style={{ marginTop: 0, padding: '12px 30px', width: 'auto', fontWeight: 800 }}
              >
                💾 {examRoutineForm.id ? 'আপডেট করুন (Update Routine)' : 'রুটিন সংরক্ষণ করুন (Save Routine)'}
              </button>
              {examRoutineForm.id && (
                <button 
                  onClick={() => setExamRoutineForm({
                    id: '',
                    examName: '',
                    className: '',
                    section: '',
                    academicYear: currentYear || '',
                    instructions: '১. পরীক্ষা শুরুর ১৫ মিনিট পূর্বে পরীক্ষা হলে উপস্থিত হতে হবে।\n২. পরীক্ষার হলে কোনো প্রকার মোবাইল বা অননুমোদিত সরঞ্জাম আনা সম্পূর্ণ নিষিদ্ধ।\n৩. প্রবেশপত্র ও প্রয়োজনীয় শিক্ষা উপকরণ সাথে রাখতে হবে।',
                    schedules: [{ id: '1', date: '', day: '', time: '10:00 AM - 01:00 PM', subject: '', room: '' }]
                  })}
                  style={{ background: '#e2e8f0', color: '#475569', border: 'none', padding: '12px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 600 }}
                >
                  বাতিল করুন (Cancel)
                </button>
              )}
            </div>
          </div>

          {/* Saved Exam Routines List */}
          <div style={{ marginTop: '20px' }}>
            <h4 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '14px', color: '#0f172a' }}>
              📋 সংরক্ষিত পরীক্ষার রুটিনসমূহ ({examRoutines.length})
            </h4>
            
            {examRoutines.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px', background: '#f8fafc', borderRadius: '12px', border: '1.5px solid #e2e8f0', color: '#64748b' }}>
                এখনো কোনো পরীক্ষার রুটিন যুক্ত করা হয়নি। উপরের ফর্ম ব্যবহার করে পরীক্ষার রুটিন তৈরি করুন।
              </div>
            ) : (
              <div style={{ overflowX: 'auto', border: '1.5px solid #e2e8f0', borderRadius: '12px', background: '#ffffff' }}>
                <table className="academicTable" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                      <th style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>পরীক্ষার নাম (Exam)</th>
                      <th style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>শ্রেণি ও শাখা (Class & Sec)</th>
                      <th style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>মোট বিষয় (Subjects)</th>
                      <th style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>তারিখ বিস্তার (Date Range)</th>
                      <th style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>অ্যাকশন (Action)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examRoutines.map(r => {
                      const sortedDates = [...(r.schedules || [])].filter(s => s.date).sort((a,b) => new Date(a.date) - new Date(b.date));
                      const dateRange = sortedDates.length > 0 
                        ? `${new Date(sortedDates[0].date).toLocaleDateString('en-GB')} হতে ${new Date(sortedDates[sortedDates.length - 1].date).toLocaleDateString('en-GB')}`
                        : 'তারিখ নির্ধারিত নেই';

                      return (
                        <tr 
                          key={r.id} 
                          style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                          onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                          onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                        >
                          <td style={{ padding: '16px 20px', fontWeight: '800', color: '#0f172a' }}>
                            <div style={{ fontSize: '14.5px', color: '#0f172a', fontWeight: '800' }}>{r.examName}</div>
                            {r.examCategory === 'sub' || (r.subExamName && r.subExamName !== 'main') ? (
                              <span style={{ background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 800, display: 'inline-block', marginTop: '4px', border: '1px solid #fde68a' }}>
                                📝 উপ-পরীক্ষা (Sub-exam)
                              </span>
                            ) : (
                              <span style={{ background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 800, display: 'inline-block', marginTop: '4px', border: '1px solid #bbf7d0' }}>
                                📌 মূল টার্ম পরীক্ষা
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '16px 20px', color: '#0f172a', fontWeight: '700' }}>
                            <span style={{ fontWeight: 800, color: '#0f172a' }}>{r.className}</span> {r.section ? `(${r.section})` : '<সকল শাখা>'}
                          </td>
                          <td style={{ padding: '16px 20px' }}>
                            <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '5px 12px', borderRadius: '20px', fontSize: '12.5px', fontWeight: 800, border: '1px solid #bae6fd' }}>
                              {r.schedules ? r.schedules.length : 0} টি বিষয়
                            </span>
                          </td>
                          <td style={{ padding: '16px 20px', fontSize: '13px', color: '#0f172a', fontWeight: '600' }}>
                            {dateRange}
                          </td>
                          <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button 
                                onClick={() => handlePrintExamRoutine(r)} 
                                style={{ background: '#2563eb', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                              >
                                🖨️ প্রিন্ট / দেখুন
                              </button>
                              <button 
                                onClick={() => handleEditExamRoutine(r)} 
                                style={{ background: '#f59e0b', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                              >
                                ✏️ এডিট
                              </button>
                              <button 
                                onClick={() => handleDeleteExamRoutine(r.id)} 
                                style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 'bold' }}
                              >
                                🗑️ ডিলিট
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AcademicSettings;
