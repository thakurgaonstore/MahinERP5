import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import styles from './AttendanceSystem.module.css';
import { useAuth } from '../context/AuthContext';
import { doc, getDoc, collection, query, where, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getHolidayForDate } from '../utils/holidayHelper';

const AttendanceSystem = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('take'); // 'take' or 'report'
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [showUploadUI, setShowUploadUI] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportType, setReportType] = useState('daily');
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportMonth, setReportMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [reportStudents, setReportStudents] = useState([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [takeDate, setTakeDate] = useState(new Date().toISOString().split('T')[0]);
  const [savingAttendance, setSavingAttendance] = useState(false);
  
  const [students, setStudents] = useState([]);

  const [classes, setClasses] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [importSummary, setImportSummary] = useState(null);
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  // --- Teacher & Staff Attendance State ---
  const [attendanceTarget, setAttendanceTarget] = useState('student'); // 'student' or 'staff'
  const [staffTakeDate, setStaffTakeDate] = useState(new Date().toISOString().split('T')[0]);
  const [staffList, setStaffList] = useState([]);
  const [staffAttendance, setStaffAttendance] = useState([]);
  const [staffLoaded, setStaffLoaded] = useState(false);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [savingStaffAttendance, setSavingStaffAttendance] = useState(false);
  const [staffRoleFilter, setStaffRoleFilter] = useState('All');
  const [staffSearchQuery, setStaffSearchQuery] = useState('');
  const [showStaffUploadUI, setShowStaffUploadUI] = useState(false);
  const [staffImportSummary, setStaffImportSummary] = useState(null);

  // Staff Report States
  const [staffReportType, setStaffReportType] = useState('daily');
  const [staffReportDate, setStaffReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [staffReportMonth, setStaffReportMonth] = useState(new Date().toISOString().slice(0, 7));
  const [staffReportRole, setStaffReportRole] = useState('All');
  const [staffReportList, setStaffReportList] = useState([]);
  const [loadingStaffReport, setLoadingStaffReport] = useState(false);
  const [showStaffReport, setShowStaffReport] = useState(false);
  const [sysConfig, setSysConfig] = useState(null);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setClasses(data.classes || []);
          setCalendarEvents(data.calendarEvents || []);
        }
        const globalSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (globalSnap.exists()) {
          setSysConfig(globalSnap.data());
        }
      } catch (error) {
        console.error("Failed to load settings:", error);
      }
    };
    fetchSettings();
  }, [schoolId]);

  const availableSections = Array.isArray(classes) 
    ? classes.filter(c => (typeof c === 'string' ? c : c.name) === selectedClass).map(c => typeof c === 'object' ? c.section : null).filter(Boolean)
    : [];

  const handleStatusChange = (index, status) => {
    const newStudents = [...students];
    newStudents[index].status = status;
    setStudents(newStudents);
  };

  const markAll = (status) => {
    const newStudents = students.map(s => ({ ...s, status }));
    setStudents(newStudents);
  };

  const handleGenerateReport = async () => {
    if (!selectedClass) return alert("Please select a class to generate report!");
    setLoadingReport(true);
    try {
      // 1. Fetch all students for the selected class/section
      let sq = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', selectedClass));
      if (selectedSection) {
        sq = query(sq, where('aSection', '==', selectedSection));
      }
      const studentSnap = await getDocs(sq);
      const baseStudents = {};
      studentSnap.forEach(doc => {
        const d = doc.data();
        baseStudents[doc.id] = {
          id: doc.id,
          name: d.aNameEn || d.aNameBn || 'Unknown',
          roll: d.aRoll || 'N/A',
          status: 'Not Taken',
          present: 0,
          absent: 0,
          late: 0,
          leave: 0,
          totalDays: 0,
          percentage: 0
        };
      });

      if (reportType === 'daily') {
        const attendanceId = `${reportDate}_${selectedClass}_${selectedSection || 'All'}`;
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'attendance', attendanceId));
        if (docSnap.exists()) {
          const data = docSnap.data();
          (data.records || []).forEach(record => {
            if (baseStudents[record.id]) {
              baseStudents[record.id].status = record.status;
            } else {
              baseStudents[record.id] = record;
            }
          });
        }
        const list = Object.values(baseStudents);
        list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));
        setReportStudents(list);
      } else {
        // Monthly report
        const q = query(
          collection(db, 'schools', schoolId, 'attendance'),
          where('class', '==', selectedClass),
          where('section', '==', selectedSection || ''),
          where('month', '==', reportMonth)
        );
        const querySnapshot = await getDocs(q);
        let totalDays = 0;
        
        querySnapshot.forEach(doc => {
          totalDays++;
          const data = doc.data();
          (data.records || []).forEach(record => {
            if (!baseStudents[record.id]) {
              baseStudents[record.id] = { ...record, present: 0, absent: 0, late: 0, leave: 0 };
            }
            if (record.status === 'Present') baseStudents[record.id].present++;
            if (record.status === 'Absent') baseStudents[record.id].absent++;
            if (record.status === 'Late') baseStudents[record.id].late++;
            if (record.status === 'Leave') baseStudents[record.id].leave++;
          });
        });

        const list = Object.values(baseStudents).map(st => {
          st.totalDays = totalDays;
          st.percentage = totalDays > 0 ? Math.round((st.present / totalDays) * 100) : 0;
          return st;
        });
        
        list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));
        setReportStudents(list);
      }
      setShowReport(true);
    } catch (error) {
      console.error(error);
      alert("Failed to load data for report.");
    }
    setLoadingReport(false);
  };

  const [loadingStudents, setLoadingStudents] = useState(false);

  const handleLoadStudents = async () => {
    if (!selectedClass) return alert("Please select a class first!");
    
    // Holiday Lock Check
    const holiday = getHolidayForDate(takeDate, calendarEvents);
    if (holiday) {
      return alert(`আজ ছুটির দিন (${holiday.title})! ছুটির দিনে কোনো ক্লাসের হাজিরা নেওয়া যাবে না।`);
    }

    setLoadingStudents(true);
    try {
      let q = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', selectedClass));
      if (selectedSection) {
        q = query(q, where('aSection', '==', selectedSection));
      }
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          name: data.aNameEn || data.aNameBn || 'Unknown',
          roll: data.aRoll || 'N/A',
          section: data.aSection || 'N/A',
          regId: data.aRegId || '',
          mobile: data.aMobile || data.guardMobile || '',
          status: 'Present' // Default status
        });
      });
      
      // Sort by roll number if possible
      list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));

      // Check if attendance already exists (e.g. automatically recorded by Biometric Machine)
      try {
        const attendanceId = `${takeDate}_${selectedClass}_${selectedSection || 'All'}`;
        const attSnap = await getDoc(doc(db, 'schools', schoolId, 'attendance', attendanceId));
        if (attSnap.exists()) {
          const attData = attSnap.data();
          const recs = attData.records || [];
          const recMap = new Map();
          recs.forEach(r => {
            if (r.id) recMap.set(String(r.id).trim(), r);
            if (r.roll) recMap.set(String(r.roll).trim(), r);
          });
          list.forEach(st => {
            const found = recMap.get(String(st.id).trim()) || recMap.get(String(st.roll).trim());
            if (found) {
              st.status = found.status || 'Present';
              st.inTime = found.inTime || '';
              st.smsSentToday = found.smsSent || false;
            }
          });
        }
      } catch (attErr) {
        console.warn("Could not check existing attendance:", attErr);
      }
      
      setStudents(list);
      setStudentsLoaded(true);
    } catch (error) {
      console.error("Error loading students:", error);
      alert("Failed to load students!");
    }
    setLoadingStudents(false);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!selectedClass) {
      alert("⚠️ দয়া করে প্রথমে শ্রেণি (Class) সিলেক্ট করুন!");
      e.target.value = '';
      return;
    }

    try {
      let currentStudents = students;
      if (!studentsLoaded || currentStudents.length === 0) {
        let q = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', selectedClass));
        if (selectedSection) {
          q = query(q, where('aSection', '==', selectedSection));
        }
        const querySnapshot = await getDocs(q);
        const list = [];
        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            name: data.aNameEn || data.aNameBn || 'Unknown',
            roll: data.aRoll || 'N/A',
            section: data.aSection || 'N/A',
            regId: data.aRegId || '',
            mobile: data.aMobile || data.guardMobile || '',
            status: 'Absent'
          });
        });
        list.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));
        currentStudents = list;
      }

      if (currentStudents.length === 0) {
        alert("নির্বাচিত শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি!");
        e.target.value = '';
        return;
      }

      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (!rawRows || rawRows.length === 0) {
        alert("ফাইলটিতে কোনো ডাটা পাওয়া যায়নি!");
        e.target.value = '';
        return;
      }

      const presentIds = new Set();
      const inTimes = {};

      rawRows.forEach(row => {
        let rawId = '';
        for (const key of Object.keys(row)) {
          const k = key.trim().toLowerCase();
          if (['regid', 'userid', 'user id', 'id', 'pin', 'emp id', 'employee id', 'enroll id', 'ac-no.', 'roll'].includes(k)) {
            rawId = String(row[key]).trim();
            break;
          }
        }
        if (!rawId && Object.values(row).length > 0) {
          const firstVal = String(Object.values(row)[0]).trim();
          if (/^\d+$/.test(firstVal)) {
            rawId = firstVal;
          }
        }

        if (rawId) {
          presentIds.add(rawId);
          for (const key of Object.keys(row)) {
            const k = key.trim().toLowerCase();
            if (['time', 'intime', 'in time', 'access time', 'clock in', 'punch time'].includes(k)) {
              inTimes[rawId] = String(row[key]).trim();
              break;
            }
          }
        }
      });

      let presentCount = 0;
      let absentCount = 0;

      const updated = currentStudents.map(st => {
        const isPresent = presentIds.has(String(st.regId).trim()) ||
                          presentIds.has(String(st.roll).trim()) ||
                          presentIds.has(String(st.id).trim());

        if (isPresent) {
          presentCount++;
          return { ...st, status: 'Present', inTime: inTimes[st.regId] || inTimes[st.roll] || '' };
        } else {
          absentCount++;
          return { ...st, status: 'Absent' };
        }
      });

      setStudents(updated);
      setStudentsLoaded(true);
      setImportSummary({
        fileName: file.name,
        totalPunches: presentIds.size,
        classTotal: updated.length,
        present: presentCount,
        absent: absentCount
      });

      alert(`✅ ফাইল সফলভাবে প্রসেস করা হয়েছে!\n\nশ্রেণি: ${selectedClass}\nমোট শিক্ষার্থী: ${updated.length} জন\nউপস্থিত: ${presentCount} জন\nঅনুপস্থিত: ${absentCount} জন\n\nনিচের তালিকায় হাজিরা চিহ্নিত হয়েছে। অনুগ্রহ করে যাচাই করে 'Save Attendance' বাটনে ক্লিক করুন।`);
    } catch (err) {
      console.error("File parsing error:", err);
      alert("ফাইল পড়তে সমস্যা হয়েছে। ফাইলটি ভ্যালিড Excel (.xlsx, .xls) বা CSV কিনা চেক করুন।");
    } finally {
      e.target.value = '';
    }
  };

  const [loadingBiometric, setLoadingBiometric] = useState(false);

  const handleLoadBiometricFromCloud = async () => {
    if (!selectedClass) {
      return alert("অনুগ্রহ করে প্রথমে শ্রেণি সিলেক্ট করুন।");
    }

    let currentStudents = students;
    if (!studentsLoaded || currentStudents.length === 0) {
      try {
        const qStudents = query(
          collection(db, 'schools', schoolId, 'students'),
          where('class', '==', selectedClass),
          where('status', '==', 'active')
        );
        const snap = await getDocs(qStudents);
        const docs = snap.docs.map(d => ({
          id: d.id,
          ...d.data(),
          status: 'Absent',
          inTime: ''
        }));
        if (docs.length === 0) {
          return alert(`শ্রেণি ${selectedClass}-এ কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি!`);
        }
        docs.sort((a, b) => parseInt(a.roll) - parseInt(b.roll));
        currentStudents = docs;
        setStudents(docs);
        setStudentsLoaded(true);
      } catch (err) {
        return alert("শিক্ষার্থী তালিকা লোড করা যায়নি: " + err.message);
      }
    }

    setLoadingBiometric(true);
    try {
      const q = query(
        collection(db, 'schools', schoolId, 'attendance'),
        where('date', '==', takeDate)
      );
      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        setLoadingBiometric(false);
        return alert(`⚠️ নির্বাচিত তারিখের (${takeDate}) জন্য কোনো ক্লাউড মেশিন পাঞ্চ রেকর্ড পাওয়া যায়নি!\n\n১. নিশ্চিত করুন যে মেশিনে ইন্টারনেট সংযোগ (Wi-Fi বা LAN) সচল আছে।\n২. মেশিনের Cloud Server Settings-এ সঠিক ক্লাউড সার্ভার অ্যাড্রেস ও পোর্ট দেওয়া আছে কিনা যাচাই করুন।\n৩. শিক্ষার্থীরা মেশিনে পাঞ্চ করেছে কিনা নিশ্চিত হন।`);
      }

      const punchedIds = new Map();
      const punchedSmsSent = new Set();
      querySnap.forEach(docSnap => {
        const d = docSnap.data();
        if (d.userId) {
          const uId = String(d.userId).trim();
          let inTimeStr = '';
          if (d.timestamp) {
            try {
              const dt = new Date(d.timestamp);
              inTimeStr = dt.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
            } catch (e) {
              inTimeStr = String(d.timestamp).split('T')[1]?.slice(0, 5) || '';
            }
          }
          punchedIds.set(uId, inTimeStr);
          if (d.smsSent === true || d.smsSent === 'true') {
            punchedSmsSent.add(uId);
          }
        }
        if (Array.isArray(d.records)) {
          d.records.forEach(r => {
            if (r.smsSent === true || r.smsSent === 'true') {
              if (r.id) punchedSmsSent.add(String(r.id).trim());
              if (r.roll) punchedSmsSent.add(String(r.roll).trim());
              if (r.regId) punchedSmsSent.add(String(r.regId).trim());
            }
          });
        }
      });

      let presentCount = 0;
      let absentCount = 0;

      const updated = currentStudents.map(st => {
        const matchReg = String(st.regId || '').trim();
        const matchRoll = String(st.roll || '').trim();
        const matchDocId = String(st.id || '').trim();

        let punchTime = punchedIds.get(matchReg) || punchedIds.get(matchRoll) || punchedIds.get(matchDocId);
        const isSmsAlreadySent = punchedSmsSent.has(matchReg) || punchedSmsSent.has(matchRoll) || punchedSmsSent.has(matchDocId);

        if (punchTime !== undefined) {
          presentCount++;
          return { ...st, status: 'Present', inTime: punchTime || st.inTime || '', smsSentToday: isSmsAlreadySent };
        } else {
          absentCount++;
          return { ...st, status: 'Absent', smsSentToday: isSmsAlreadySent };
        }
      });

      setStudents(updated);
      alert(`🎉 মেশিন পাঞ্চ সফলভাবে লোড হয়েছে!\n\nতারিখ: ${takeDate}\nশ্রেণি: ${selectedClass}\nমোট শিক্ষার্থী: ${updated.length} জন\nউপস্থিত: ${presentCount} জন\nঅনুপস্থিত: ${absentCount} জন\n\nতালিকায় হাজিরা বসে গেছে। যাচাই করে 'Save Attendance' বাটনে ক্লিক করুন।`);
    } catch (err) {
      console.error("Biometric fetch error:", err);
      alert(`হাজিরা লোড করতে সমস্যা: ${err.message}`);
    } finally {
      setLoadingBiometric(false);
    }
  };

  const handleSaveAttendance = async () => {
    if (!selectedClass || students.length === 0) return alert("No students to save!");

    // Holiday Lock Check
    const holiday = getHolidayForDate(takeDate, calendarEvents);
    if (holiday) {
      return alert(`আজ ছুটির দিন (${holiday.title})! ছুটির দিনে হাজিরা সংরক্ষণ করা সম্ভব নয়।`);
    }

    setSavingAttendance(true);
    try {
      const attendanceId = `${takeDate}_${selectedClass}_${selectedSection || 'All'}`;
      const docRef = doc(db, 'schools', schoolId, 'attendance', attendanceId);
      
      // If attendance already exists, ask confirmation before updating
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const confirmUpdate = window.confirm("আজকের এই ক্লাসের হাজিরা ইতোমধ্যে বিদ্যমান রয়েছে। আপনি কি এটি আপডেট/সংশোধন করতে চান?");
        if (!confirmUpdate) {
          setSavingAttendance(false);
          return;
        }
      }
      
      const records = students.map(st => ({
        id: st.id,
        name: st.name,
        roll: st.roll,
        status: st.status,
        inTime: st.inTime || '',
        smsSent: true
      }));

      await setDoc(docRef, {
        date: takeDate,
        month: takeDate.slice(0, 7),
        class: selectedClass,
        section: selectedSection || '',
        records: records,
        timestamp: new Date()
      });

      // Auto SMS logic with strict Duplicate Protection (ঐদিন ২য় বার মেসেজ যাবে না)
      try {
        const configSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (configSnap.exists()) {
          const config = configSnap.data();
          const { sendSMS } = await import('../utils/smsHelper');
          
          const timeStr = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });

          // Fetch all students who already received an SMS today
          const alreadySentIds = new Set();
          try {
            const punchSnap = await getDocs(query(
              collection(db, 'schools', schoolId, 'attendance'),
              where('date', '==', takeDate)
            ));
            punchSnap.forEach(d => {
              const data = d.data();
              if (data.smsSent === true || data.smsSent === 'true') {
                if (data.userId) alreadySentIds.add(String(data.userId).trim());
              }
              if (Array.isArray(data.records)) {
                data.records.forEach(r => {
                  if (r.smsSent === true || r.smsSent === 'true') {
                    if (r.id) alreadySentIds.add(String(r.id).trim());
                    if (r.roll) alreadySentIds.add(String(r.roll).trim());
                    if (r.regId) alreadySentIds.add(String(r.regId).trim());
                  }
                });
              }
            });
          } catch (e) {
            console.warn("Could not query existing SMS sent list:", e);
          }

          let sentCount = 0;
          let skippedCount = 0;
          const alreadySentPhones = new Set();

          for (const st of students) {
            if (!st.mobile) continue;

            const stId = String(st.id || '').trim();
            const stRegId = String(st.regId || '').trim();
            const stRoll = String(st.roll || '').trim();
            const cleanPhone = String(st.mobile || '').replace(/[^0-9]/g, '');

            // Duplicate Protection: If already received an SMS today, SKIP IT!
            if (st.smsSentToday || alreadySentIds.has(stId) || alreadySentIds.has(stRegId) || alreadySentIds.has(stRoll) || (cleanPhone && alreadySentPhones.has(cleanPhone))) {
              skippedCount++;
              continue;
            }

            if (st.status === 'Present' && config.presentSmsStatus !== 'false' && config.presentSmsText) {
              let msg = config.presentSmsText
                .replace(/\[Name\]/g, st.name)
                .replace(/\[ID\]/g, st.regId)
                .replace(/\[Time\]/g, timeStr);
              sendSMS(schoolId, st.mobile, msg).catch(e => console.error(e));
              alreadySentIds.add(stId);
              alreadySentIds.add(stRegId);
              alreadySentIds.add(stRoll);
              if (cleanPhone) alreadySentPhones.add(cleanPhone);
              sentCount++;
            } else if (st.status === 'Absent' && config.absentSmsStatus !== 'false' && config.absentSmsText) {
              let msg = config.absentSmsText
                .replace(/\[Name\]/g, st.name)
                .replace(/\[ID\]/g, st.regId)
                .replace(/\[Time\]/g, timeStr);
              sendSMS(schoolId, st.mobile, msg).catch(e => console.error(e));
              alreadySentIds.add(stId);
              alreadySentIds.add(stRegId);
              alreadySentIds.add(stRoll);
              if (cleanPhone) alreadySentPhones.add(cleanPhone);
              sentCount++;
            }
          }

          if (skippedCount > 0) {
            console.log(`Duplicate SMS Protection: Skipped ${skippedCount} students who already received SMS today.`);
          }

          const alertMsg = `✅ হাজিরা সফলভাবে ডাটাবেজে সংরক্ষণ করা হয়েছে!\n\n` +
            `শ্রেণি: ${selectedClass}\nমোট শিক্ষার্থী: ${students.length} জন\n` +
            `উপস্থিত: ${students.filter(s => s.status === 'Present').length} জন | অনুপস্থিত: ${students.filter(s => s.status === 'Absent').length} জন\n\n` +
            `📱 SMS হিসাব:\n` +
            `- নতুন SMS পাঠানো হয়েছে: ${sentCount} জন\n` +
            `- আগে পাঠানো থাকায় বাদ দেওয়া হয়েছে: ${skippedCount} জন (ঐদিন ২য় বার মেসেজ যাবে না)`;
          alert(alertMsg);
        }
      } catch (smsErr) {
        console.error("SMS processing failed", smsErr);
      }

      setStudentsLoaded(false); // Reset view
    } catch (error) {
      console.error(error);
      alert("Error saving attendance!");
    }
    setSavingAttendance(false);
  };

  // --- Teacher & Staff Attendance Functions ---
  const fetchStaffMembers = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
      const list = [];
      snap.forEach(d => {
        const data = d.data();
        if (data.status !== 'Inactive') {
          list.push({ id: d.id, ...data });
        }
      });
      list.sort((a, b) => (a.staffId || '').localeCompare(b.staffId || ''));
      return list;
    } catch (err) {
      console.error("Error loading staff members:", err);
      return [];
    }
  };

  const handleLoadStaffAttendance = async (targetDate = staffTakeDate) => {
    setLoadingStaff(true);
    try {
      let allStaff = staffList;
      if (allStaff.length === 0) {
        allStaff = await fetchStaffMembers();
        setStaffList(allStaff);
      }

      if (allStaff.length === 0) {
        alert("কোনো শিক্ষক বা কর্মচারী ডাটাবেজে পাওয়া যায়নি! দয়া করে HR & Payroll মেন্যু থেকে শিক্ষক/কর্মচারী যোগ করুন।");
        setLoadingStaff(false);
        return;
      }

      // Check if already saved for this date
      const attSnap = await getDoc(doc(db, 'schools', schoolId, 'staff_attendance', targetDate));
      if (attSnap.exists()) {
        const savedData = attSnap.data();
        const recordsMap = {};
        (savedData.records || []).forEach(r => {
          recordsMap[r.id || r.staffId] = r;
        });

        const merged = allStaff.map(st => {
          const found = recordsMap[st.id] || recordsMap[st.staffId];
          return {
            id: st.id,
            staffId: st.staffId || st.id,
            nameEn: st.nameEn || '',
            nameBn: st.nameBn || '',
            role: st.role || 'Staff',
            designation: st.designation || '',
            phone: st.phone || '',
            rfid: st.rfid || st.aRfid || '',
            imageUrl: st.imageUrl || '',
            status: found ? found.status : 'Present',
            inTime: found ? (found.inTime || '') : '',
            remarks: found ? (found.remarks || '') : ''
          };
        });
        setStaffAttendance(merged);
      } else {
        const fresh = allStaff.map(st => ({
          id: st.id,
          staffId: st.staffId || st.id,
          nameEn: st.nameEn || '',
          nameBn: st.nameBn || '',
          role: st.role || 'Staff',
          designation: st.designation || '',
          phone: st.phone || '',
          rfid: st.rfid || st.aRfid || '',
          imageUrl: st.imageUrl || '',
          status: 'Present',
          inTime: '',
          remarks: ''
        }));
        setStaffAttendance(fresh);
      }
      setStaffLoaded(true);
    } catch (err) {
      console.error("Failed to load staff attendance:", err);
      alert("স্টাফ তালিকা লোড করতে সমস্যা হয়েছে।");
    } finally {
      setLoadingStaff(false);
    }
  };

  const handleStaffStatusChange = (staffId, status) => {
    setStaffAttendance(prev => prev.map(s => s.id === staffId ? { ...s, status } : s));
  };

  const markAllStaff = (status) => {
    setStaffAttendance(prev => prev.map(s => {
      const matchRole = staffRoleFilter === 'All' || (s.role || '').toLowerCase() === staffRoleFilter.toLowerCase();
      return matchRole ? { ...s, status } : s;
    }));
  };

  const handleStaffInTimeChange = (staffId, inTime) => {
    setStaffAttendance(prev => prev.map(s => s.id === staffId ? { ...s, inTime } : s));
  };

  const handleStaffRemarksChange = (staffId, remarks) => {
    setStaffAttendance(prev => prev.map(s => s.id === staffId ? { ...s, remarks } : s));
  };

  const handleStaffFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      let currentStaff = staffAttendance;
      if (!staffLoaded || currentStaff.length === 0) {
        const allStaff = await fetchStaffMembers();
        if (allStaff.length === 0) {
          alert("কোনো শিক্ষক বা কর্মচারী ডাটাবেজে পাওয়া যায়নি!");
          e.target.value = '';
          return;
        }
        currentStaff = allStaff.map(st => ({
          id: st.id,
          staffId: st.staffId || st.id,
          nameEn: st.nameEn || '',
          nameBn: st.nameBn || '',
          role: st.role || 'Staff',
          designation: st.designation || '',
          phone: st.phone || '',
          rfid: st.rfid || st.aRfid || '',
          imageUrl: st.imageUrl || '',
          status: 'Absent',
          inTime: '',
          remarks: ''
        }));
        setStaffList(allStaff);
      }

      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (!rawRows || rawRows.length === 0) {
        alert("ফাইলটিতে কোনো ডাটা পাওয়া যায়নি!");
        e.target.value = '';
        return;
      }

      const presentIds = new Set();
      const inTimes = {};

      rawRows.forEach(row => {
        let rawId = '';
        for (const key of Object.keys(row)) {
          const k = key.trim().toLowerCase();
          if (['regid', 'userid', 'user id', 'id', 'pin', 'emp id', 'employee id', 'enroll id', 'ac-no.', 'staffid', 'phone', 'mobile'].includes(k)) {
            rawId = String(row[key]).trim();
            break;
          }
        }
        if (!rawId && Object.values(row).length > 0) {
          const firstVal = String(Object.values(row)[0]).trim();
          if (firstVal && firstVal.length <= 15) {
            rawId = firstVal;
          }
        }

        if (rawId) {
          presentIds.add(rawId);
          for (const key of Object.keys(row)) {
            const k = key.trim().toLowerCase();
            if (['time', 'intime', 'in time', 'access time', 'clock in', 'punch time'].includes(k)) {
              inTimes[rawId] = String(row[key]).trim();
              break;
            }
          }
        }
      });

      let presentCount = 0;
      let absentCount = 0;

      const updated = currentStaff.map(st => {
        const matchId = String(st.staffId || '').trim();
        const matchPhone = String(st.phone || '').trim();
        const matchDbId = String(st.id || '').trim();
        const matchRfid = String(st.rfid || st.aRfid || '').trim();

        const isPresent = (matchRfid && presentIds.has(matchRfid)) ||
                          (matchRfid && !isNaN(matchRfid) && presentIds.has(String(parseInt(matchRfid, 10)))) ||
                          presentIds.has(matchId) ||
                          presentIds.has(matchPhone) ||
                          presentIds.has(matchDbId) ||
                          (matchPhone && presentIds.has(matchPhone.slice(-10))) ||
                          (matchId && presentIds.has(matchId.replace(/\D/g, '')));

        if (isPresent) {
          presentCount++;
          const punchKey = (matchRfid && presentIds.has(matchRfid)) ? matchRfid : (presentIds.has(matchId) ? matchId : (presentIds.has(matchPhone) ? matchPhone : matchDbId));
          return {
            ...st,
            status: 'Present',
            inTime: inTimes[punchKey] || st.inTime || 'Present'
          };
        } else {
          absentCount++;
          return {
            ...st,
            status: 'Absent'
          };
        }
      });

      setStaffAttendance(updated);
      setStaffLoaded(true);
      setStaffImportSummary({
        fileName: file.name,
        totalPunches: presentIds.size,
        totalStaff: updated.length,
        present: presentCount,
        absent: absentCount
      });

      alert(`✅ শিক্ষক ও কর্মচারী ফাইল সফলভাবে প্রসেস করা হয়েছে!\n\nমোট স্টাফ: ${updated.length} জন\nউপস্থিত: ${presentCount} জন\nঅনুপস্থিত: ${absentCount} জন\n\nতালিকায় যাচাই করে 'Save Staff Attendance' বাটনে ক্লিক করুন।`);
    } catch (err) {
      console.error("Staff file parsing error:", err);
      alert("ফাইল পড়তে সমস্যা হয়েছে। ফাইলটি ভ্যালিড Excel (.xlsx, .xls), CSV বা TXT কিনা চেক করুন।");
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadStaffBiometricFromCloud = async () => {
    let currentStaff = staffAttendance;
    if (!staffLoaded || currentStaff.length === 0) {
      const allStaff = await fetchStaffMembers();
      if (allStaff.length === 0) return alert("কোনো শিক্ষক বা কর্মচারী ডাটাবেজে পাওয়া যায়নি!");
      currentStaff = allStaff.map(st => ({
        id: st.id,
        staffId: st.staffId || st.id,
        nameEn: st.nameEn || '',
        nameBn: st.nameBn || '',
        role: st.role || 'Staff',
        designation: st.designation || '',
        phone: st.phone || '',
        imageUrl: st.imageUrl || '',
        status: 'Absent',
        inTime: '',
        remarks: ''
      }));
      setStaffList(allStaff);
    }

    setLoadingBiometric(true);
    try {
      const q = query(
        collection(db, 'schools', schoolId, 'attendance'),
        where('date', '==', staffTakeDate)
      );
      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        setLoadingBiometric(false);
        return alert(`⚠️ নির্বাচিত তারিখের (${staffTakeDate}) জন্য কোনো ক্লাউড মেশিন পাঞ্চ রেকর্ড পাওয়া যায়নি!\n\n১. নিশ্চিত করুন যে মেশিনে ইন্টারনেট সংযোগ (Wi-Fi বা LAN) সচল আছে।\n২. মেশিনে স্টাফদের Staff ID বা রোল ঠিকমতো নথিভুক্ত আছে কিনা দেখুন।\n৩. মেশিনের Cloud Server Settings সঠিক দেওয়া আছে কিনা যাচাই করুন।`);
      }

      const punchedIds = new Map();
      querySnap.forEach(docSnap => {
        const d = docSnap.data();
        if (d.userId) {
          const uId = String(d.userId).trim();
          let inTimeStr = '';
          if (d.timestamp) {
            try {
              const dt = new Date(d.timestamp);
              inTimeStr = dt.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
            } catch (e) {
              inTimeStr = String(d.timestamp).split('T')[1]?.slice(0, 5) || '';
            }
          }
          punchedIds.set(uId, inTimeStr);
        }
      });

      let presentCount = 0;
      let absentCount = 0;

      const updated = currentStaff.map(st => {
        const matchStaffId = String(st.staffId || '').trim();
        const matchPhone = String(st.phone || '').trim();
        const matchDocId = String(st.id || '').trim();
        const matchRfid = String(st.rfid || st.aRfid || '').trim();

        let punchTime = (matchRfid ? punchedIds.get(matchRfid) : undefined)
          || punchedIds.get(matchStaffId)
          || punchedIds.get(matchPhone)
          || punchedIds.get(matchDocId);

        if (punchTime === undefined && matchRfid && !isNaN(matchRfid)) {
          punchTime = punchedIds.get(String(parseInt(matchRfid, 10)));
        }
        if (punchTime === undefined && matchStaffId && !isNaN(matchStaffId)) {
          punchTime = punchedIds.get(String(parseInt(matchStaffId, 10)));
        }

        if (punchTime !== undefined) {
          presentCount++;
          return { ...st, status: 'Present', inTime: punchTime || st.inTime || '' };
        } else {
          absentCount++;
          return { ...st, status: 'Absent' };
        }
      });

      setStaffAttendance(updated);
      setStaffLoaded(true);
      alert(`🎉 স্টাফদের মেশিন পাঞ্চ সফলভাবে লোড হয়েছে!\n\nতারিখ: ${staffTakeDate}\nমোট স্টাফ: ${updated.length} জন\nউপস্থিত: ${presentCount} জন\nঅনুপস্থিত: ${absentCount} জন\n\nতালিকায় যাচাই করে 'Save Staff Attendance' বাটনে ক্লিক করুন।`);
    } catch (err) {
      console.error("Staff biometric fetch error:", err);
      alert(`স্টাফদের হাজিরা লোড করতে সমস্যা: ${err.message}`);
    } finally {
      setLoadingBiometric(false);
    }
  };

  const handleSaveStaffAttendance = async () => {
    if (staffAttendance.length === 0) return alert("সংরক্ষণ করার মতো কোনো শিক্ষক/কর্মচারী নেই!");

    // Holiday Check
    const holiday = getHolidayForDate(staffTakeDate, calendarEvents);
    if (holiday) {
      if (!window.confirm(`আজ ছুটির দিন (${holiday.title})! তবুও কি আপনি শিক্ষক/কর্মচারীদের হাজিরা সংরক্ষণ করতে চান?`)) {
        return;
      }
    }

    setSavingStaffAttendance(true);
    try {
      const presentCount = staffAttendance.filter(s => s.status === 'Present').length;
      const absentCount = staffAttendance.filter(s => s.status === 'Absent').length;
      const lateCount = staffAttendance.filter(s => s.status === 'Late').length;
      const leaveCount = staffAttendance.filter(s => s.status === 'Leave').length;

      const records = staffAttendance.map(st => ({
        id: st.id,
        staffId: st.staffId || st.id,
        nameEn: st.nameEn || '',
        nameBn: st.nameBn || '',
        role: st.role || 'Staff',
        designation: st.designation || '',
        phone: st.phone || '',
        imageUrl: st.imageUrl || '',
        status: st.status || 'Present',
        inTime: st.inTime || '',
        remarks: st.remarks || ''
      }));

      const docRef = doc(db, 'schools', schoolId, 'staff_attendance', staffTakeDate);
      await setDoc(docRef, {
        date: staffTakeDate,
        month: staffTakeDate.slice(0, 7),
        year: staffTakeDate.slice(0, 4),
        totalStaff: staffAttendance.length,
        presentCount,
        absentCount,
        lateCount,
        leaveCount,
        records: records,
        updatedAt: new Date().toISOString(),
        savedBy: userProfile?.email || 'admin'
      });

      alert(`✅ ${staffTakeDate} তারিখের শিক্ষক ও কর্মচারীদের হাজিরা সংরক্ষিত হয়েছে!\n\nমোট স্টাফ: ${records.length} জন\nউপস্থিত: ${presentCount} | অনুপস্থিত: ${absentCount} | বিলম্ব: ${lateCount} | ছুটি: ${leaveCount}`);
    } catch (error) {
      console.error("Error saving staff attendance:", error);
      alert("হাজিরা সংরক্ষণ করতে সমস্যা হয়েছে!");
    } finally {
      setSavingStaffAttendance(false);
    }
  };

  const handleGenerateStaffReport = async () => {
    setLoadingStaffReport(true);
    try {
      let allStaff = staffList;
      if (allStaff.length === 0) {
        allStaff = await fetchStaffMembers();
        setStaffList(allStaff);
      }

      if (staffReportRole && staffReportRole !== 'All') {
        allStaff = allStaff.filter(s => (s.role || '').toLowerCase() === staffReportRole.toLowerCase());
      }

      if (staffReportType === 'daily') {
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'staff_attendance', staffReportDate));
        const recordsMap = {};
        if (docSnap.exists()) {
          const data = docSnap.data();
          (data.records || []).forEach(r => {
            recordsMap[r.id || r.staffId] = r;
          });
        }

        const list = allStaff.map(st => {
          const found = recordsMap[st.id] || recordsMap[st.staffId];
          return {
            id: st.id,
            staffId: st.staffId || st.id,
            nameEn: st.nameEn || '',
            nameBn: st.nameBn || '',
            role: st.role || 'Staff',
            designation: st.designation || '',
            phone: st.phone || '',
            status: found ? found.status : 'Not Taken',
            inTime: found ? (found.inTime || '-') : '-',
            remarks: found ? (found.remarks || '-') : '-'
          };
        });

        setStaffReportList(list);
      } else {
        const q = query(
          collection(db, 'schools', schoolId, 'staff_attendance'),
          where('month', '==', staffReportMonth)
        );
        const querySnapshot = await getDocs(q);
        const daysCount = querySnapshot.size;

        const statsMap = {};
        allStaff.forEach(st => {
          statsMap[st.id] = {
            id: st.id,
            staffId: st.staffId || st.id,
            nameEn: st.nameEn || '',
            nameBn: st.nameBn || '',
            role: st.role || 'Staff',
            designation: st.designation || '',
            phone: st.phone || '',
            present: 0,
            absent: 0,
            late: 0,
            leave: 0,
            totalDays: daysCount,
            percentage: 0
          };
        });

        querySnapshot.forEach(docSnap => {
          const data = docSnap.data();
          (data.records || []).forEach(r => {
            const entry = statsMap[r.id] || Object.values(statsMap).find(s => s.staffId === r.staffId);
            if (entry) {
              if (r.status === 'Present') entry.present++;
              else if (r.status === 'Absent') entry.absent++;
              else if (r.status === 'Late') entry.late++;
              else if (r.status === 'Leave') entry.leave++;
            }
          });
        });

        const list = Object.values(statsMap).map(st => {
          st.percentage = daysCount > 0 ? Math.round(((st.present + st.late) / daysCount) * 100) : 0;
          return st;
        });

        setStaffReportList(list);
      }
      setShowStaffReport(true);
    } catch (error) {
      console.error("Staff report error:", error);
      alert("রিপোর্ট তৈরি করতে সমস্যা হয়েছে!");
    } finally {
      setLoadingStaffReport(false);
    }
  };

  const handlePrintStaffReport = () => {
    const sName = sysConfig?.schoolNameEn || sysConfig?.schoolNameBn || userProfile?.schoolName || 'Mahin ERP School';
    const sLogo = sysConfig?.logoUrl || sysConfig?.profileImg || userProfile?.logoUrl || '';
    const sAddress = sysConfig?.address || userProfile?.address || '';
    const title = staffReportType === 'daily' 
      ? `শিক্ষক ও কর্মচারী দৈনিক হাজিরা রিপোর্ট (${staffReportDate})`
      : `শিক্ষক ও কর্মচারী মাসিক হাজিরা সামারি (${staffReportMonth})`;

    const printWindow = window.open('', '_blank');
    const rowsHtml = staffReportList.map((st, idx) => {
      if (staffReportType === 'daily') {
        let statusColor = '#10b981';
        if (st.status === 'Absent') statusColor = '#ef4444';
        if (st.status === 'Late') statusColor = '#f59e0b';
        if (st.status === 'Leave') statusColor = '#3b82f6';
        if (st.status === 'Not Taken') statusColor = '#64748b';

        return `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><b>${st.staffId}</b></td>
          <td>${st.nameEn} ${st.nameBn ? `<br><small style="color:#64748b;">${st.nameBn}</small>` : ''}</td>
          <td>${st.role} - <small>${st.designation || '-'}</small></td>
          <td style="text-align:center; font-weight:bold; color:${statusColor};">${st.status}</td>
          <td style="text-align:center;">${st.inTime || '-'}</td>
          <td>${st.remarks || '-'}</td>
        </tr>`;
      } else {
        return `<tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><b>${st.staffId}</b></td>
          <td>${st.nameEn} ${st.nameBn ? `<br><small style="color:#64748b;">${st.nameBn}</small>` : ''}</td>
          <td>${st.role} - <small>${st.designation || '-'}</small></td>
          <td style="text-align:center; font-weight:bold;">${st.totalDays}</td>
          <td style="text-align:center; color:#10b981; font-weight:bold;">${st.present}</td>
          <td style="text-align:center; color:#ef4444; font-weight:bold;">${st.absent}</td>
          <td style="text-align:center; color:#f59e0b; font-weight:bold;">${st.late}</td>
          <td style="text-align:center; color:#3b82f6; font-weight:bold;">${st.leave}</td>
          <td style="text-align:center; font-weight:bold; background:#f1f5f9;">${st.percentage}%</td>
        </tr>`;
      }
    }).join('');

    const tableHeader = staffReportType === 'daily'
      ? `<tr>
          <th style="width:40px; text-align:center;">#</th>
          <th>Staff ID</th>
          <th>নাম (Name)</th>
          <th>পদবি (Designation)</th>
          <th style="text-align:center;">স্ট্যাটাস</th>
          <th style="text-align:center;">ইন-টাইম</th>
          <th>মন্তব্য</th>
        </tr>`
      : `<tr>
          <th style="width:40px; text-align:center;">#</th>
          <th>Staff ID</th>
          <th>নাম (Name)</th>
          <th>পদবি (Designation)</th>
          <th style="text-align:center;">কার্যদিবস</th>
          <th style="text-align:center;">উপস্থিত</th>
          <th style="text-align:center;">অনুপস্থিত</th>
          <th style="text-align:center;">বিলম্ব</th>
          <th style="text-align:center;">ছুটি</th>
          <th style="text-align:center;">উপস্থিতি %</th>
        </tr>`;

    const html = `<!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${title}</title>
      <style>
        @page { size: A4 portrait; margin: 15mm; }
        body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #0f172a; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .header { text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px; }
        .header h1 { margin: 0; font-size: 22px; color: #0f172a; text-transform: uppercase; }
        .header p { margin: 4px 0; font-size: 13px; color: #475569; }
        .header .title-badge { display: inline-block; background: #eff6ff; color: #1d4ed8; font-weight: bold; padding: 6px 18px; border-radius: 20px; font-size: 14px; margin-top: 8px; border: 1px solid #bfdbfe; }
        .meta { display: flex; justify-content: space-between; font-size: 12px; color: #64748b; margin-bottom: 15px; }
        table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
        th { background-color: #f8fafc; font-weight: bold; color: #1e293b; }
        .sign-container { display: flex; justify-content: space-between; margin-top: 60px; font-size: 13px; font-weight: bold; }
        .sign-box { border-top: 1.5px solid #0f172a; width: 180px; text-align: center; padding-top: 6px; }
      </style>
    </head>
    <body>
      <div class="header">
        ${sLogo ? `<img src="${sLogo}" alt="Logo" style="height:55px; margin-bottom:6px;" />` : ''}
        <h1>${sName}</h1>
        ${sAddress ? `<p>${sAddress}</p>` : ''}
        <div class="title-badge">${title}</div>
      </div>
      <div class="meta">
        <span>ফিল্টার: ${staffReportRole || 'সকল পদবি (All Roles)'}</span>
        <span>প্রিন্টের তারিখ: ${new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
      </div>
      <table>
        <thead>${tableHeader}</thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="sign-container">
        <div class="sign-box">প্রস্তুতকারীর স্বাক্ষর</div>
        <div class="sign-box">হিসাবরক্ষক / ইনচার্জ</div>
        <div class="sign-box">অধ্যক্ষ / প্রধান শিক্ষক</div>
      </div>
      <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
    </body>
    </html>`;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  const availableStaffRoles = Array.from(new Set([
    'Teacher', 'Accountant', 'Staff', 'Admin',
    ...staffList.map(s => s.role).filter(Boolean)
  ]));

  const filteredStaffAttendance = staffAttendance.filter(st => {
    const matchRole = staffRoleFilter === 'All' || (st.role || '').toLowerCase() === staffRoleFilter.toLowerCase();
    const queryStr = staffSearchQuery.trim().toLowerCase();
    const matchQuery = !queryStr || 
      (st.nameEn || '').toLowerCase().includes(queryStr) ||
      (st.nameBn || '').toLowerCase().includes(queryStr) ||
      (st.staffId || '').toLowerCase().includes(queryStr) ||
      (st.phone || '').includes(queryStr);
    return matchRole && matchQuery;
  });

  return (
    <div className={styles.attendanceApp}>
      <div className={styles.header}>
        <h2>📅 Smart Attendance System</h2>
        <div style={{ fontSize: '14px', opacity: 0.9, marginTop: '5px' }}>
          {new Date().toLocaleDateString('bn-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* Target Switcher: Student vs Staff */}
      <div className={styles.targetSwitcher}>
        <button 
          className={`${styles.targetBtn} ${attendanceTarget === 'student' ? styles.targetActive : ''}`}
          onClick={() => setAttendanceTarget('student')}
        >
          👨‍🎓 শিক্ষার্থী হাজিরা (Student Attendance)
        </button>
        <button 
          className={`${styles.targetBtn} ${attendanceTarget === 'staff' ? styles.targetActive : ''}`}
          onClick={() => {
            setAttendanceTarget('staff');
            if (!staffLoaded && staffList.length === 0) {
              handleLoadStaffAttendance();
            }
          }}
        >
          👨‍🏫 শিক্ষক ও কর্মচারী হাজিরা (Teacher & Staff Attendance)
        </button>
      </div>

      {attendanceTarget === 'student' && (
        <div>
          <div className={styles.tabs}>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'take' ? styles.active : ''}`} 
              onClick={() => setActiveTab('take')}
            >
              📝 Take Attendance
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'report' ? styles.active : ''}`} 
              onClick={() => setActiveTab('report')}
            >
              📊 Attendance Report
            </button>
          </div>

      {activeTab === 'take' && (
        <div>
          {!studentsLoaded ? (
            <div className={styles.card}>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>তারিখ (Date)</label>
                  <input type="date" className={styles.formControl} value={takeDate} onChange={e => setTakeDate(e.target.value)} />
                </div>
                <div className={styles.formGroup}>
                  <label>ক্লাস (Class)</label>
                  <select className={styles.formControl} value={selectedClass} onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection(''); }}>
                    <option value="">Select Class</option>
                    {Array.from(new Set(classes.map(c => typeof c === 'string' ? c : c.name))).map((cName, i) => (
                      <option key={i} value={cName}>{cName}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                  <label>সেকশন (Section)</label>
                  <select className={styles.formControl} value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
                    <option value="">All Sections</option>
                    {availableSections.map((sec, i) => (
                      <option key={i} value={sec}>{sec}</option>
                    ))}
                  </select>
                </div>

                {/* Holiday Warning Banner */}
                {(() => {
                  const holiday = getHolidayForDate(takeDate, calendarEvents);
                  if (!holiday) return null;
                  return (
                    <div style={{
                      gridColumn: 'span 2',
                      background: '#fef2f2',
                      border: '1.5px solid #f87171',
                      borderRadius: '10px',
                      padding: '12px 16px',
                      color: '#991b1b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      marginTop: '4px'
                    }}>
                      <span style={{ fontSize: '24px' }}>🚫</span>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: '800' }}>
                          আজ ছুটির দিন: {holiday.title}
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#b91c1c', marginTop: '2px', fontWeight: '500' }}>
                          একাডেমিক ক্যালেন্ডার অনুযায়ী আজ ছুটি থাকায় হাজিরা নেওয়া বন্ধ রয়েছে।
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {(() => {
                const holiday = getHolidayForDate(takeDate, calendarEvents);
                return (
                  <button 
                    className={`${styles.btn} ${styles.btnPrimary}`} 
                    onClick={handleLoadStudents} 
                    disabled={loadingStudents || !!holiday}
                    style={holiday ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.8 } : {}}
                  >
                    {holiday ? `🚫 আজ ছুটির দিন (${holiday.title}) - হাজিরা বন্ধ` : (loadingStudents ? "⏳ Loading..." : "📋 Load Student List (Manual)")}
                  </button>
                );
              })()}

              {/* Dual Mode Enhancements */}
              {/* Dual Mode Enhancements */}
              <div className={styles.dualModeSection}>
                <div className={styles.modeCard} style={{ border: '1.5px solid #38bdf8', background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <h4 style={{ margin: 0, color: '#0369a1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      ☁️ ক্লাউড বায়োমেট্রিক হাজিরা (ADMS)
                    </h4>
                    <span style={{ fontSize: '11px', background: '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: '12px', fontWeight: '700' }}>
                      ১০০% পিসি-মুক্ত (No PC Needed)
                    </span>
                  </div>
                  <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#0c4a6e' }}>
                    স্কুলে কোনো কম্পিউটার অন রাখা ছাড়াই ZKTeco বা Stellar মেশিন থেকে সরাসরি ক্লাউডে রিয়েল-টাইম হাজিরা রেকর্ড ও অটো SMS।
                  </p>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button 
                      className={`${styles.btn} ${styles.btnPrimary}`} 
                      style={{ background: '#0284c7', boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)' }}
                      disabled={loadingBiometric}
                      onClick={handleLoadBiometricFromCloud}
                    >
                      {loadingBiometric ? '⏳ লোড হচ্ছে...' : '⚡ ক্লাউড পাঞ্চ থেকে হাজিরা লোড করুন'}
                    </button>
                    <button 
                      className={styles.btn} 
                      style={{ background: '#0f172a', color: '#fff' }}
                      onClick={() => setShowBiometricModal(true)}
                    >
                      📖 মেশিন কানেকশন গাইড
                    </button>
                  </div>
                </div>
                <div className={styles.modeCard}>
                  <h4>📁 সার্বজনীন হাজিরা ফাইল ইম্পোর্ট (Excel / CSV / RAMS)</h4>
                  <p>RAMS, Stellar, ZKTeco অথবা পেনড্রাইভের লগ ফাইল সরাসরি আপলোড করুন।</p>
                  <button 
                    className={`${styles.btn} ${styles.btnPrimary}`} 
                    style={{ background: 'var(--accent-green)' }}
                    onClick={() => setShowUploadUI(!showUploadUI)}
                  >
                    {showUploadUI ? 'Hide Upload System' : '📂 Open Upload System'}
                  </button>
                </div>
              </div>

              {/* Biometric Setup Modal */}
              {showBiometricModal && (
                <div style={{
                  position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                  background: 'rgba(15, 23, 42, 0.8)', zIndex: 9999,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
                }}>
                  <div style={{
                    background: '#ffffff', borderRadius: '18px', maxWidth: '720px', width: '100%',
                    maxHeight: '92vh', overflowY: 'auto', padding: '26px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
                    position: 'relative', color: '#0f172a'
                  }}>
                    <button 
                      onClick={() => setShowBiometricModal(false)}
                      style={{ position: 'absolute', top: '16px', right: '16px', background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '34px', height: '34px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', color: '#64748b' }}
                    >
                      ✕
                    </button>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                      <span style={{ fontSize: '26px' }}>☁️</span>
                      <div>
                        <h3 style={{ margin: 0, fontSize: '20px', color: '#0f172a', fontWeight: '800' }}>
                          ক্লাউড বায়োমেট্রিক মেশিন কানেকশন নির্দেশিকা (ADMS)
                        </h3>
                        <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#0284c7', fontWeight: '600' }}>
                          Mahin ERP 5 — কম্পিউটার ছাড়াই সরাসরি মেশিন থেকে ক্লাউডে লাইভ হাজিরা ও অটো SMS
                        </p>
                      </div>
                    </div>

                    {/* Quick Highlights Badge */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '14px 0 16px' }}>
                      <span style={{ fontSize: '12px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', padding: '3px 10px', borderRadius: '12px', fontWeight: '700' }}>
                        ✅ কোনো পিসিতে সফটওয়্যার ওপেন রাখা লাগবে না
                      </span>
                      <span style={{ fontSize: '12px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '3px 10px', borderRadius: '12px', fontWeight: '700' }}>
                        ⚡ ফিঙ্গার/ফেস পাঞ্চ করলেই ১ সেকেন্ডে ক্লাউডে জমা
                      </span>
                      <span style={{ fontSize: '12px', background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', padding: '3px 10px', borderRadius: '12px', fontWeight: '700' }}>
                        📱 অভিভাবকের মোবাইলে অটোমেটিক প্রবেশ/প্রস্থান SMS
                      </span>
                    </div>

                    {/* Step-by-Step Instructions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13.5px', lineHeight: '1.6' }}>
                      
                      {/* Step 1 */}
                      <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                        <div style={{ fontWeight: '800', color: '#2563eb', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>১. মেশিনে ইন্টারনেট দিন (Wi-Fi বা LAN কেবল):</span>
                        </div>
                        <p style={{ margin: 0, color: '#334155' }}>
                          মেশিনের পাওয়ার অন করে স্ক্রিনে <code>Menu ➔ Comm. ➔ Wireless Network (Wi-Fi)</code> অথবা পেছনে <code>LAN Cable</code> লাগিয়ে স্কুলের ইন্টারনেটের সাথে যুক্ত করুন। মেশিনের স্ক্রিনের উপরে ইন্টারনেট আইকন চালু হবে।
                        </p>
                      </div>

                      {/* Step 2: Cloud Server ADMS Configuration */}
                      <div style={{ background: '#f0f9ff', border: '1.5px solid #bae6fd', borderRadius: '12px', padding: '14px 16px' }}>
                        <div style={{ fontWeight: '800', color: '#0284c7', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>২. মেশিনের ভেতর ক্লাউড সার্ভার (ADMS) সেটিংস দিন:</span>
                        </div>
                        <p style={{ margin: '0 0 10px', color: '#0f172a' }}>
                          মেশিনের কিপ্যাডে <b>M/OK</b> বা <b>Menu</b> চেপে যান: <code>Comm. (কমিউনিকেশন) ➔ Cloud Server Settings</code> (অথবা ADMS Settings) এবং নিচের মানগুলো হুবহু বসিয়ে সেভ করুন:
                        </p>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '12px' }}>
                          <div>
                            <span style={{ fontSize: '12px', color: '#64748b', display: 'block', fontWeight: '600' }}>Server Mode:</span>
                            <span style={{ fontWeight: '800', color: '#0f172a', fontSize: '14px' }}>ADMS</span>
                          </div>
                          <div>
                            <span style={{ fontSize: '12px', color: '#64748b', display: 'block', fontWeight: '600' }}>Enable Domain Name:</span>
                            <span style={{ fontWeight: '800', color: '#059669', fontSize: '14px' }}>ON (সক্রিয় করুন)</span>
                          </div>
                          <div style={{ gridColumn: 'span 2' }}>
                            <span style={{ fontSize: '12px', color: '#64748b', display: 'block', fontWeight: '600' }}>Server Address / Domain:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                              <code style={{ background: '#f1f5f9', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', color: '#0284c7', fontWeight: '700', flex: 1 }}>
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
                                কপি
                              </button>
                            </div>
                          </div>
                          <div>
                            <span style={{ fontSize: '12px', color: '#64748b', display: 'block', fontWeight: '600' }}>Server Port:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                              <code style={{ background: '#f1f5f9', padding: '4px 8px', borderRadius: '6px', fontSize: '13px', color: '#0f172a', fontWeight: '700' }}>
                                80 (অথবা SSL হলে 443)
                              </code>
                            </div>
                          </div>
                          <div>
                            <span style={{ fontSize: '12px', color: '#64748b', display: 'block', fontWeight: '600' }}>Enable Proxy Server:</span>
                            <span style={{ fontWeight: '800', color: '#dc2626', fontSize: '14px' }}>OFF</span>
                          </div>
                        </div>
                      </div>

                      {/* Step 3 */}
                      <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                        <div style={{ fontWeight: '800', color: '#059669', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>৩. মেশিনের সিরিয়াল নম্বর (Serial Number) যুক্ত করুন:</span>
                        </div>
                        <p style={{ margin: '0 0 8px', color: '#334155' }}>
                          মেশিনের পেছনের স্টিকার থেকে অথবা মেশিনের স্ক্রিনে <code>Menu ➔ System Info ➔ Device Info</code> থেকে <b>Serial Number (SN)</b> কপি করে আপনার সফটওয়্যারের <b>School Settings</b> পেজে বসিয়ে সেভ করে নিন।
                        </p>
                        <a 
                          href="/school-config"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#2563eb', fontWeight: '700', textDecoration: 'none' }}
                        >
                          ⚙️ স্কুল কনফিগারেশন পেজে গিয়ে মেশিন SN সেট করুন ➔
                        </a>
                      </div>

                      {/* Supported Hardware Box */}
                      <div style={{ background: '#fdf4ff', border: '1.5px solid #f0abfc', borderRadius: '12px', padding: '14px 16px' }}>
                        <div style={{ fontWeight: '800', color: '#a21caf', marginBottom: '4px' }}>
                          ⭐ অনুমোদিত ক্লাউড মেশিন মডেল (Recommended Devices):
                        </div>
                        <ul style={{ margin: '6px 0 0', paddingLeft: '20px', color: '#4c1d95', fontSize: '13px' }}>
                          <li><b>ZKTeco SenseFace M2F-LR</b> (ফেস + ফিঙ্গারপ্রিন্ট + কার্ড + ওয়াইফাই + ইনবিল্ট ADMS ক্লাউড)</li>
                          <li><b>ZKTeco MB20 / MB360</b> (ফেস ও ফিঙ্গারপ্রিন্ট সাপোর্টযুক্ত ADMS মেশিন)</li>
                          <li><b>ZKTeco K40 / F22</b> (ফিঙ্গারপ্রিন্ট ও আরএফআইডি কার্ড)</li>
                          <li><b>Stellar FC-01 / WA11F</b> (সরাসরি ওয়াইফাই পুশ সাপোর্ট)</li>
                        </ul>
                      </div>

                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                      <button 
                        onClick={() => setShowBiometricModal(false)}
                        style={{ padding: '10px 22px', background: '#0f172a', color: '#ffffff', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}
                      >
                        বুঝেছি (Got It)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {showUploadUI && (
                <div className={styles.uploadDetails} style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '12px', padding: '20px', marginTop: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <h4 style={{ margin: 0, color: '#0f172a', fontSize: '18px' }}>📂 সার্বজনীন হাজিরা ফাইল ইম্পোর্টার</h4>
                    <span style={{ fontSize: '12px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '4px 10px', borderRadius: '12px', fontWeight: '700' }}>
                      Auto-detects RAMS, Stellar, ZKTeco & Excel
                    </span>
                  </div>

                  {importSummary && (
                    <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '10px', padding: '14px', marginBottom: '15px', color: '#166534' }}>
                      <strong>✅ সর্বশেষ ফাইল প্রসেস রিপোর্ট:</strong>
                      <div style={{ display: 'flex', gap: '20px', marginTop: '6px', fontSize: '13px', fontWeight: '700', flexWrap: 'wrap' }}>
                        <span>ফাইল: {importSummary.fileName}</span>
                        <span>পাওয়া গেছে: {importSummary.totalPunches} টি পাঞ্চ</span>
                        <span>উপস্থিত: {importSummary.present} জন</span>
                        <span>অনুপস্থিত: {importSummary.absent} জন</span>
                      </div>
                    </div>
                  )}
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '15px' }}>
                    <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '10px', border: '2px dashed #3b82f6', textAlign: 'center' }}>
                      <p style={{ fontWeight: '700', marginBottom: '10px', color: '#0f172a', fontSize: '15px' }}>
                        RAMS / Stellar / ZKTeco থেকে ডাউনলোড করা Excel/CSV অথবা পেনড্রাইভের ফাইল নির্বাচন করুন
                      </p>
                      <input 
                        type="file" 
                        accept=".csv, .xlsx, .xls, .txt" 
                        style={{ display: 'none' }} 
                        id="fileUpload" 
                        onChange={handleFileUpload}
                      />
                      <label 
                        htmlFor="fileUpload" 
                        className={`${styles.btn} ${styles.btnPrimary}`} 
                        style={{ background: '#2563eb', color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '12px 28px', fontSize: '15px' }}
                      >
                        📁 ফাইল পছন্দ করুন (Choose Excel / CSV / TXT)
                      </label>
                      <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '10px', marginBottom: 0 }}>
                        সমর্থিত ফরম্যাট: RAMS Export (.xlsx, .csv), পেনড্রাইভের <code>GLG_001.TXT</code>, ZKTeco রিপোর্ট বা সাধারণ এক্সেল শিট
                      </p>
                    </div>
                  </div>

                  <div className={styles.headerExample} style={{ marginTop: '20px' }}>
                    <p style={{ fontWeight: 'bold', color: '#0f172a', marginBottom: '10px' }}>
                      💡 কোন কোন ফাইল এখানে সরাসরি কাজ করবে?
                    </p>
                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '15px', borderRadius: '8px', fontSize: '13.5px', lineHeight: '1.7', color: '#334155' }}>
                      <strong>১. RAMS (Rumy Technologies) এক্সেল/CSV:</strong> স্কুলের শিক্ষকরা <code>rumytechnologies.com/rams</code> থেকে যে রিপোর্ট ডাউনলোড করেন, তা কোনো পরিবর্তন ছাড়াই এখানে সরাসরি আপলোড করা যাবে।<br/>
                      <strong>২. পেনড্রাইভের লগ ফাইল:</strong> মেশিনের সাইডে পেনড্রাইভ লাগিয়ে <code>Down Glog</code> ক্লিক করলে যে <code>GLG_001.TXT</code> বা <code>AGL_001.TXT</code> ফাইলটি তৈরি হয়, সেটিও সরাসরি আপলোড করতে পারবেন।<br/>
                      <strong>৩. সাধারণ এক্সেল শিট:</strong> এক্সেলে কেবল <code>Roll</code> বা <code>RegId</code> অথবা <code>User ID</code> কলাম থাকলেই সিস্টেম স্বয়ংক্রিয়ভাবে শিক্ষার্থীদের সাথে ম্যাচ করে নেবে।
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ paddingBottom: '80px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px', alignItems: 'center' }}>
                <strong style={{ fontSize: '18px' }}>Total: {students.length}</strong>
                <button 
                  onClick={() => markAll('Present')}
                  style={{ background: '#d1fae5', border: '1px solid var(--accent-green)', color: 'var(--accent-green)', fontWeight: 'bold', padding: '8px 15px', borderRadius: '20px', cursor: 'pointer' }}
                >
                  ✅ Mark All Present
                </button>
              </div>

              {students.map((st, idx) => {
                let borderLeftColor = 'var(--border-color)';
                if (st.status === 'Present') borderLeftColor = 'var(--accent-green)';
                if (st.status === 'Absent') borderLeftColor = 'var(--accent-red)';
                if (st.status === 'Late') borderLeftColor = 'var(--accent-orange)';
                if (st.status === 'Leave') borderLeftColor = 'var(--primary-color)';

                return (
                  <div key={st.id} className={styles.studentRow} style={{ borderLeftColor }}>
                    <div className={styles.stInfo}>
                      <div className={styles.stName}>{st.name}</div>
                      <div className={styles.stRoll}>
                        Roll: {st.roll} | Sec: {st.section}
                        {st.inTime && (
                          <span style={{ marginLeft: '10px', color: '#0284c7', fontWeight: 'bold', fontSize: '12px' }}>
                            ⏱️ পাঞ্চ: {st.inTime}
                          </span>
                        )}
                        {st.smsSentToday && (
                          <span style={{ marginLeft: '10px', background: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>
                            ✅ SMS প্রেরিত (আজ আর যাবে না)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={styles.statusToggles}>
                      <div className={`${styles.statusBtn} ${styles.present} ${st.status === 'Present' ? styles.active : ''}`} onClick={() => handleStatusChange(idx, 'Present')}>Present</div>
                      <div className={`${styles.statusBtn} ${styles.absent} ${st.status === 'Absent' ? styles.active : ''}`} onClick={() => handleStatusChange(idx, 'Absent')}>Absent</div>
                      <div className={`${styles.statusBtn} ${styles.late} ${st.status === 'Late' ? styles.active : ''}`} onClick={() => handleStatusChange(idx, 'Late')}>Late</div>
                      <div className={`${styles.statusBtn} ${styles.leave} ${st.status === 'Leave' ? styles.active : ''}`} onClick={() => handleStatusChange(idx, 'Leave')}>Leave</div>
                    </div>
                  </div>
                );
              })}

              {(() => {
                const holiday = getHolidayForDate(takeDate, calendarEvents);
                return (
                  <button 
                    className={`${styles.btn} ${styles.btnSaveAtt}`} 
                    onClick={handleSaveAttendance} 
                    disabled={savingAttendance || !!holiday}
                    style={holiday ? { background: '#94a3b8', cursor: 'not-allowed', opacity: 0.8 } : {}}
                  >
                    {holiday ? `🚫 আজ ছুটির দিন (${holiday.title}) - হাজিরা সেভ বন্ধ` : (savingAttendance ? "⏳ Saving..." : "💾 Save Attendance & Send SMS")}
                  </button>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {activeTab === 'report' && (
        <div className={styles.card}>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Report Type</label>
              <select className={styles.formControl} value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="daily">Daily</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            {reportType === 'daily' ? (
              <div className={styles.formGroup}>
                <label>Select Date</label>
                <input type="date" className={styles.formControl} value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
              </div>
            ) : (
              <div className={styles.formGroup}>
                <label>Select Month</label>
                <input type="month" className={styles.formControl} value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} />
              </div>
            )}
            <div className={styles.formGroup}>
              <label>ক্লাস (Class)</label>
              <select className={styles.formControl} value={selectedClass} onChange={(e) => { setSelectedClass(e.target.value); setSelectedSection(''); }}>
                <option value="">Select Class</option>
                {Array.from(new Set(classes.map(c => typeof c === 'string' ? c : c.name))).map((cName, i) => (
                  <option key={i} value={cName}>{cName}</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>সেকশন (Section)</label>
              <select className={styles.formControl} value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
                <option value="">All Sections</option>
                {availableSections.map((sec, i) => (
                  <option key={i} value={sec}>{sec}</option>
                ))}
              </select>
            </div>
          </div>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleGenerateReport} disabled={loadingReport}>
            {loadingReport ? "⏳ Generating..." : "📊 Generate Report"}
          </button>

          {showReport && (
            <div className="print-section" style={{ marginTop: '30px', padding: '20px', background: 'white', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ marginBottom: '15px', color: '#004d99', textAlign: 'center' }}>Attendance Report: {selectedClass} {selectedSection ? `(${selectedSection})` : ''}</h3>
              <p style={{ textAlign: 'center', marginBottom: '20px', color: '#666' }}>
                {reportType === 'daily' ? `Date: ${new Date(reportDate).toLocaleDateString()}` : `Month: ${reportMonth}`}
              </p>
              
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #cbd5e1' }}>
                    <th style={{ padding: '12px', border: '1px solid #e2e8f0' }}>Roll</th>
                    <th style={{ padding: '12px', border: '1px solid #e2e8f0' }}>Student Name</th>
                    {reportType === 'daily' ? (
                      <>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0' }}>Status</th>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0' }}>Remarks</th>
                      </>
                    ) : (
                      <>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>Present</th>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>Absent</th>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>Leave</th>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>Total Days</th>
                        <th style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>%</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {reportStudents.length > 0 ? reportStudents.map((st, idx) => (
                    <tr key={st.id}>
                      <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>{st.roll}</td>
                      <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>{st.name}</td>
                      {reportType === 'daily' ? (
                        <>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', color: st.status === 'Present' ? 'green' : (st.status === 'Absent' ? 'red' : 'gray'), fontWeight: 'bold' }}>{st.status}</td>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0' }}>-</td>
                        </>
                      ) : (
                        <>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', color: 'green', fontWeight: 'bold', textAlign: 'center' }}>{st.present}</td>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', color: 'red', fontWeight: 'bold', textAlign: 'center' }}>{st.absent}</td>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', color: 'blue', fontWeight: 'bold', textAlign: 'center' }}>{st.leave}</td>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', fontWeight: 'bold', textAlign: 'center' }}>{st.totalDays}</td>
                          <td style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>{st.percentage}%</td>
                        </>
                      )}
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={reportType === 'daily' ? 4 : 7} style={{ padding: '12px', border: '1px solid #e2e8f0', textAlign: 'center' }}>No students found in this class.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              
              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
                <button style={{ padding: '10px 20px', background: '#004d99', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }} onClick={() => window.print()}>
                  🖨️ Print Report
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>
      )}

      {/* ========================================================
          TEACHER & STAFF ATTENDANCE MODULE
          ======================================================== */}
      {attendanceTarget === 'staff' && (
        <div>
          {/* Sub tabs: Take Attendance vs Attendance Report */}
          <div className={styles.tabs}>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'take' ? styles.active : ''}`} 
              onClick={() => setActiveTab('take')}
            >
              📝 শিক্ষক/কর্মচারী হাজিরা গ্রহণ (Take Staff Attendance)
            </button>
            <button 
              className={`${styles.tabBtn} ${activeTab === 'report' ? styles.active : ''}`} 
              onClick={() => setActiveTab('report')}
            >
              📊 শিক্ষক/কর্মচারী হাজিরা রিপোর্ট (Staff Report)
            </button>
          </div>

          {activeTab === 'take' && (
            <div>
              {/* Filter & Controls Card */}
              <div className={styles.card}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <h3 style={{ margin: 0, color: '#0f172a', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    👨‍🏫 শিক্ষক ও কর্মচারী দৈনিক হাজিরা
                  </h3>
                  <span style={{ fontSize: '13px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '4px 12px', borderRadius: '15px', fontWeight: 'bold' }}>
                    মোট সক্রিয় স্টাফ: {staffList.length > 0 ? `${staffList.length} জন` : 'লোড করুন'}
                  </span>
                </div>

                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>তারিখ (Date)</label>
                    <input 
                      type="date" 
                      className={styles.formControl} 
                      value={staffTakeDate} 
                      onChange={e => {
                        const newD = e.target.value;
                        setStaffTakeDate(newD);
                        handleLoadStaffAttendance(newD);
                      }} 
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>পদবি / রোল ফিল্টার (Role Filter)</label>
                    <select 
                      className={styles.formControl} 
                      value={staffRoleFilter} 
                      onChange={e => setStaffRoleFilter(e.target.value)}
                    >
                      <option value="All">সকল শিক্ষক ও কর্মচারী (All Roles)</option>
                      {availableStaffRoles.map((r, i) => (
                        <option key={i} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                    <label>স্টাফ খুঁজুন (Search by Name, ID or Phone)</label>
                    <input 
                      type="text" 
                      className={styles.formControl} 
                      placeholder="নাম, স্টাফ আইডি অথবা মোবাইল নম্বর দিয়ে খুঁজুন..." 
                      value={staffSearchQuery}
                      onChange={e => setStaffSearchQuery(e.target.value)}
                    />
                  </div>

                  {/* Holiday Warning Banner */}
                  {(() => {
                    const holiday = getHolidayForDate(staffTakeDate, calendarEvents);
                    if (!holiday) return null;
                    return (
                      <div style={{
                        gridColumn: 'span 2',
                        background: '#fef2f2',
                        border: '1.5px solid #f87171',
                        borderRadius: '10px',
                        padding: '12px 16px',
                        color: '#991b1b',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        marginTop: '4px'
                      }}>
                        <span style={{ fontSize: '24px' }}>🚫</span>
                        <div>
                          <div style={{ fontSize: '15px', fontWeight: '800' }}>
                            আজ ছুটির দিন: {holiday.title}
                          </div>
                          <div style={{ fontSize: '12.5px', color: '#b91c1c', marginTop: '2px', fontWeight: '500' }}>
                            একাডেমিক ক্যালেন্ডার অনুযায়ী আজ ছুটি রয়েছে। তবে বিশেষ প্রয়োজনে স্টাফ হাজিরা সংরক্ষণ করতে পারবেন।
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {!staffLoaded && (
                  <button 
                    className={`${styles.btn} ${styles.btnPrimary}`} 
                    onClick={() => handleLoadStaffAttendance(staffTakeDate)} 
                    disabled={loadingStaff}
                  >
                    {loadingStaff ? "⏳ লোড হচ্ছে..." : "📋 শিক্ষক ও কর্মচারী তালিকা লোড করুন (Load Staff)"}
                  </button>
                )}

                {/* Dual Mode Biometric & File Importer for Staff */}
                <div className={styles.dualModeSection}>
                  <div className={styles.modeCard} style={{ border: '1.5px solid #38bdf8', background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <h4 style={{ margin: 0, color: '#0369a1', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        ☁️ স্টাফ ক্লাউড বায়োমেট্রিক হাজিরা (ADMS)
                      </h4>
                      <span style={{ fontSize: '11px', background: '#0284c7', color: '#fff', padding: '2px 8px', borderRadius: '12px', fontWeight: '700' }}>
                        ১০০% পিসি-মুক্ত (No PC Needed)
                      </span>
                    </div>
                    <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#0c4a6e' }}>
                      স্কুলে কম্পিউটার অন না রেখেই মেশিনে স্টাফদের Staff ID বা ফোন দিয়ে পাঞ্চ করলে সরাসরি ক্লাউডে হাজিরা রেকর্ড হবে।
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button 
                        className={`${styles.btn} ${styles.btnPrimary}`} 
                        style={{ background: '#0284c7', boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.3)' }}
                        disabled={loadingBiometric}
                        onClick={handleLoadStaffBiometricFromCloud}
                      >
                        {loadingBiometric ? '⏳ লোড হচ্ছে...' : '⚡ ক্লাউড পাঞ্চ থেকে স্টাফদের হাজিরা লোড করুন'}
                      </button>
                      <button 
                        className={styles.btn} 
                        style={{ background: '#0f172a', color: '#fff' }}
                        onClick={() => setShowBiometricModal(true)}
                      >
                        📖 মেশিন কানেকশন গাইড
                      </button>
                    </div>
                  </div>
                  <div className={styles.modeCard}>
                    <h4>📁 শিক্ষক/কর্মচারী হাজিরা ফাইল ইম্পোর্ট (Excel / CSV / RAMS / TXT)</h4>
                    <p>RAMS পোর্টাল বা পেনড্রাইভের লগ ফাইল থেকে এক ক্লিকে সকল স্টাফদের হাজিরা লোড করুন।</p>
                    <button 
                      className={`${styles.btn} ${styles.btnPrimary}`} 
                      style={{ background: 'var(--accent-green)' }}
                      onClick={() => setShowStaffUploadUI(!showStaffUploadUI)}
                    >
                      {showStaffUploadUI ? 'Hide Upload System' : '📂 Open Staff Upload System'}
                    </button>
                  </div>
                </div>

                {/* Staff Upload UI */}
                {showStaffUploadUI && (
                  <div className={styles.uploadDetails} style={{ background: '#ffffff', border: '1.5px solid #cbd5e1', borderRadius: '12px', padding: '20px', marginTop: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                      <h4 style={{ margin: 0, color: '#0f172a', fontSize: '18px' }}>📂 শিক্ষক ও কর্মচারী হাজিরা ফাইল ইম্পোর্টার</h4>
                      <span style={{ fontSize: '12px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '4px 10px', borderRadius: '12px', fontWeight: '700' }}>
                        Auto Matches Staff ID & Phone
                      </span>
                    </div>

                    {staffImportSummary && (
                      <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '10px', padding: '14px', marginBottom: '15px', color: '#166534' }}>
                        <strong>✅ ফাইল প্রসেস রিপোর্ট:</strong>
                        <div style={{ display: 'flex', gap: '20px', marginTop: '6px', fontSize: '13px', fontWeight: '700', flexWrap: 'wrap' }}>
                          <span>ফাইল: {staffImportSummary.fileName}</span>
                          <span>মোট পাঞ্চ: {staffImportSummary.totalPunches} টি</span>
                          <span>উপস্থিত: {staffImportSummary.present} জন</span>
                          <span>অনুপস্থিত: {staffImportSummary.absent} জন</span>
                        </div>
                      </div>
                    )}

                    <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '10px', border: '2px dashed #3b82f6', textAlign: 'center' }}>
                      <p style={{ fontWeight: '700', marginBottom: '10px', color: '#0f172a', fontSize: '15px' }}>
                        RAMS / Stellar / ZKTeco থেকে ডাউনলোড করা Excel/CSV অথবা পেনড্রাইভের GLG_001.TXT ফাইল দিন
                      </p>
                      <input 
                        type="file" 
                        accept=".csv, .xlsx, .xls, .txt" 
                        style={{ display: 'none' }} 
                        id="staffFileUpload" 
                        onChange={handleStaffFileUpload}
                      />
                      <label 
                        htmlFor="staffFileUpload" 
                        className={`${styles.btn} ${styles.btnPrimary}`} 
                        style={{ background: '#2563eb', color: '#ffffff', display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', padding: '12px 28px', fontSize: '15px' }}
                      >
                        📁 স্টাফ ফাইল পছন্দ করুন (Choose Excel / CSV / TXT)
                      </label>
                      <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '10px', marginBottom: 0 }}>
                        সিস্টেম স্বয়ংক্রিয়ভাবে স্টাফ আইডি (Staff ID), এনরোল আইডি অথবা মোবাইল নম্বর মিলিয়ে হাজিরা নিশ্চিত করবে।
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Staff List & Attendance Actions */}
              {staffLoaded && (
                <div style={{ paddingBottom: '90px' }}>
                  {/* Action Bar */}
                  <div style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    marginBottom: '15px', 
                    background: '#ffffff', 
                    padding: '14px 20px', 
                    borderRadius: '10px', 
                    border: '1px solid #cbd5e1', 
                    flexWrap: 'wrap', 
                    gap: '12px' 
                  }}>
                    <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '16px', color: '#0f172a' }}>
                        তালিকায়: {filteredStaffAttendance.length} জন
                      </strong>
                      <span style={{ fontSize: '13px', color: '#059669', fontWeight: 'bold' }}>
                        🟢 উপস্থিত: {filteredStaffAttendance.filter(s => s.status === 'Present').length}
                      </span>
                      <span style={{ fontSize: '13px', color: '#dc2626', fontWeight: 'bold' }}>
                        🔴 অনুপস্থিত: {filteredStaffAttendance.filter(s => s.status === 'Absent').length}
                      </span>
                      <span style={{ fontSize: '13px', color: '#d97706', fontWeight: 'bold' }}>
                        🟠 বিলম্ব: {filteredStaffAttendance.filter(s => s.status === 'Late').length}
                      </span>
                      <span style={{ fontSize: '13px', color: '#2563eb', fontWeight: 'bold' }}>
                        🔵 ছুটি: {filteredStaffAttendance.filter(s => s.status === 'Leave').length}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button 
                        onClick={() => markAllStaff('Present')}
                        style={{ background: '#d1fae5', border: '1px solid #059669', color: '#065f46', fontWeight: 'bold', padding: '8px 16px', borderRadius: '20px', cursor: 'pointer', fontSize: '13px' }}
                      >
                        ✅ সকলকে উপস্থিত দিন
                      </button>
                      <button 
                        onClick={() => markAllStaff('Absent')}
                        style={{ background: '#fee2e2', border: '1px solid #dc2626', color: '#991b1b', fontWeight: 'bold', padding: '8px 16px', borderRadius: '20px', cursor: 'pointer', fontSize: '13px' }}
                      >
                        ❌ সকলকে অনুপস্থিত দিন
                      </button>
                    </div>
                  </div>

                  {/* Staff Attendance Cards */}
                  {filteredStaffAttendance.map((st) => {
                    let borderLeftColor = '#94a3b8';
                    if (st.status === 'Present') borderLeftColor = 'var(--accent-green)';
                    if (st.status === 'Absent') borderLeftColor = 'var(--accent-red)';
                    if (st.status === 'Late') borderLeftColor = 'var(--accent-orange)';
                    if (st.status === 'Leave') borderLeftColor = 'var(--primary-color)';

                    return (
                      <div key={st.id} className={styles.staffRow} style={{ borderLeftColor }}>
                        {/* Avatar & Details */}
                        <div className={styles.staffInfo}>
                          {st.imageUrl ? (
                            <img src={st.imageUrl} alt={st.nameEn} className={styles.staffAvatar} />
                          ) : (
                            <div className={styles.staffAvatar}>
                              {(st.nameEn || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className={styles.staffDetails}>
                            <h4>{st.nameEn} {st.nameBn && <small style={{ color: '#64748b', fontWeight: 'normal' }}>({st.nameBn})</small>}</h4>
                            <div className={styles.staffMeta}>
                              <span className={styles.badgeId}>ID: {st.staffId}</span>
                              {(st.rfid || st.aRfid) && (
                                <span className={styles.badgeId} style={{ background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                                  RFID: {st.rfid || st.aRfid}
                                </span>
                              )}
                              <span className={styles.badgeRole}>{st.role} - {st.designation || 'Staff'}</span>
                              {st.phone && <span>📞 {st.phone}</span>}
                            </div>
                          </div>
                        </div>

                        {/* In-Time & Remarks */}
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', marginBottom: '2px' }}>প্রবেশ সময় (In-Time)</div>
                            <input 
                              type="text" 
                              placeholder="09:00 AM" 
                              className={styles.staffTimeInput}
                              value={st.inTime || ''}
                              onChange={e => handleStaffInTimeChange(st.id, e.target.value)}
                            />
                          </div>

                          <div>
                            <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 'bold', marginBottom: '2px' }}>মন্তব্য (Remarks)</div>
                            <input 
                              type="text" 
                              placeholder="মন্তব্য (ঐচ্ছিক)" 
                              className={styles.staffRemarksInput}
                              value={st.remarks || ''}
                              onChange={e => handleStaffRemarksChange(st.id, e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Status Toggles */}
                        <div className={styles.statusToggles} style={{ minWidth: '280px' }}>
                          <div 
                            className={`${styles.statusBtn} ${styles.present} ${st.status === 'Present' ? styles.active : ''}`} 
                            onClick={() => handleStaffStatusChange(st.id, 'Present')}
                          >
                            উপস্থিত
                          </div>
                          <div 
                            className={`${styles.statusBtn} ${styles.absent} ${st.status === 'Absent' ? styles.active : ''}`} 
                            onClick={() => handleStaffStatusChange(st.id, 'Absent')}
                          >
                            অনুপস্থিত
                          </div>
                          <div 
                            className={`${styles.statusBtn} ${styles.late} ${st.status === 'Late' ? styles.active : ''}`} 
                            onClick={() => handleStaffStatusChange(st.id, 'Late')}
                          >
                            বিলম্ব
                          </div>
                          <div 
                            className={`${styles.statusBtn} ${styles.leave} ${st.status === 'Leave' ? styles.active : ''}`} 
                            onClick={() => handleStaffStatusChange(st.id, 'Leave')}
                          >
                            ছুটি
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {filteredStaffAttendance.length === 0 && (
                    <div style={{ background: '#ffffff', padding: '30px', textAlign: 'center', borderRadius: '10px', border: '1px solid #cbd5e1', color: '#64748b' }}>
                      নির্বাচিত ফিল্টারে কোনো শিক্ষক বা কর্মচারী পাওয়া যায়নি।
                    </div>
                  )}

                  {/* Save Button */}
                  <button 
                    className={`${styles.btn} ${styles.btnSaveAtt}`} 
                    onClick={handleSaveStaffAttendance} 
                    disabled={savingStaffAttendance}
                  >
                    {savingStaffAttendance ? "⏳ সংরক্ষণ হচ্ছে..." : "💾 Save Staff Attendance (হাজিরা ডাটাবেজে সংরক্ষণ করুন)"}
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'report' && (
            <div className={styles.card}>
              <h3 style={{ margin: '0 0 16px', color: '#0f172a', fontSize: '18px' }}>
                📊 শিক্ষক ও কর্মচারী হাজিরা রিপোর্ট
              </h3>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>রিপোর্টের ধরন (Report Type)</label>
                  <select 
                    className={styles.formControl} 
                    value={staffReportType} 
                    onChange={(e) => setStaffReportType(e.target.value)}
                  >
                    <option value="daily">দৈনিক হাজিরা রিপোর্ট (Daily Report)</option>
                    <option value="monthly">মাসিক হাজিরা সামারি (Monthly Summary)</option>
                  </select>
                </div>

                {staffReportType === 'daily' ? (
                  <div className={styles.formGroup}>
                    <label>তারিখ নির্বাচন করুন (Select Date)</label>
                    <input 
                      type="date" 
                      className={styles.formControl} 
                      value={staffReportDate} 
                      onChange={(e) => setStaffReportDate(e.target.value)} 
                    />
                  </div>
                ) : (
                  <div className={styles.formGroup}>
                    <label>মাস নির্বাচন করুন (Select Month)</label>
                    <input 
                      type="month" 
                      className={styles.formControl} 
                      value={staffReportMonth} 
                      onChange={(e) => setStaffReportMonth(e.target.value)} 
                    />
                  </div>
                )}

                <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                  <label>পদবি / রোল ফিল্টার (Role Filter)</label>
                  <select 
                    className={styles.formControl} 
                    value={staffReportRole} 
                    onChange={(e) => setStaffReportRole(e.target.value)}
                  >
                    <option value="All">সকল শিক্ষক ও কর্মচারী (All Roles)</option>
                    {availableStaffRoles.map((r, i) => (
                      <option key={i} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button 
                className={`${styles.btn} ${styles.btnPrimary}`} 
                onClick={handleGenerateStaffReport} 
                disabled={loadingStaffReport}
              >
                {loadingStaffReport ? "⏳ রিপোর্ট তৈরি হচ্ছে..." : "📊 Generate Staff Report (রিপোর্ট তৈরি করুন)"}
              </button>

              {showStaffReport && (
                <div style={{ marginTop: '30px', padding: '20px', background: '#ffffff', borderRadius: '12px', border: '1.5px solid #cbd5e1' }}>
                  <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                    <h3 style={{ margin: '0 0 6px', color: '#1d4ed8', fontSize: '20px' }}>
                      {staffReportType === 'daily' 
                        ? `📅 শিক্ষক ও কর্মচারী দৈনিক হাজিরা শিট` 
                        : `📊 শিক্ষক ও কর্মচারী মাসিক হাজিরা সামারি`}
                    </h3>
                    <p style={{ margin: 0, color: '#64748b', fontSize: '13.5px' }}>
                      {staffReportType === 'daily' ? `তারিখ: ${staffReportDate}` : `মাস: ${staffReportMonth}`} | ফিল্টার: {staffReportRole || 'All'}
                    </p>
                  </div>

                  <div className={styles.tableResponsive} style={{ overflowX: 'auto' }}>
                    <table className={styles.repTable}>
                      <thead>
                        <tr>
                          <th style={{ width: '40px' }}>#</th>
                          <th>Staff ID</th>
                          <th>নাম (Name)</th>
                          <th>পদবি (Designation)</th>
                          {staffReportType === 'daily' ? (
                            <>
                              <th>স্ট্যাটাস</th>
                              <th>ইন-টাইম (In-Time)</th>
                              <th>মন্তব্য (Remarks)</th>
                            </>
                          ) : (
                            <>
                              <th>মোট কার্যদিবস</th>
                              <th>উপস্থিত</th>
                              <th>অনুপস্থিত</th>
                              <th>বিলম্ব</th>
                              <th>ছুটি</th>
                              <th>উপস্থিতি %</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {staffReportList.map((st, idx) => (
                          <tr key={st.id || idx}>
                            <td>{idx + 1}</td>
                            <td><b>{st.staffId}</b></td>
                            <td style={{ textAlign: 'left' }}>
                              <div style={{ fontWeight: 'bold' }}>{st.nameEn}</div>
                              {st.nameBn && <small style={{ color: '#64748b' }}>{st.nameBn}</small>}
                            </td>
                            <td>{st.role} - <small>{st.designation || '-'}</small></td>
                            {staffReportType === 'daily' ? (
                              <>
                                <td>
                                  <span style={{
                                    padding: '4px 10px',
                                    borderRadius: '12px',
                                    fontWeight: 'bold',
                                    fontSize: '12px',
                                    background: st.status === 'Present' ? '#d1fae5' : st.status === 'Absent' ? '#fee2e2' : st.status === 'Late' ? '#fef3c7' : '#e0e7ff',
                                    color: st.status === 'Present' ? '#065f46' : st.status === 'Absent' ? '#991b1b' : st.status === 'Late' ? '#92400e' : '#3730a3'
                                  }}>
                                    {st.status}
                                  </span>
                                </td>
                                <td>{st.inTime || '-'}</td>
                                <td>{st.remarks || '-'}</td>
                              </>
                            ) : (
                              <>
                                <td style={{ fontWeight: 'bold' }}>{st.totalDays}</td>
                                <td style={{ color: '#059669', fontWeight: 'bold' }}>{st.present}</td>
                                <td style={{ color: '#dc2626', fontWeight: 'bold' }}>{st.absent}</td>
                                <td style={{ color: '#d97706', fontWeight: 'bold' }}>{st.late}</td>
                                <td style={{ color: '#2563eb', fontWeight: 'bold' }}>{st.leave}</td>
                                <td style={{ fontWeight: 'bold', background: '#f8fafc' }}>{st.percentage}%</td>
                              </>
                            )}
                          </tr>
                        ))}
                        {staffReportList.length === 0 && (
                          <tr>
                            <td colSpan={staffReportType === 'daily' ? 7 : 10} style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                              কোনো তথ্য পাওয়া যায়নি।
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
                    <button 
                      onClick={handlePrintStaffReport}
                      style={{ padding: '12px 28px', background: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '15px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                    >
                      🖨️ প্রিন্ট করুন (Print Official Report)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AttendanceSystem;
