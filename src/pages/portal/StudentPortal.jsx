import React, { useState, useEffect } from 'react';
import { collection, query, where, doc, onSnapshot, getDoc, getDocs, updateDoc, limit } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useStudentAuth } from '../../context/StudentAuthContext';
import {
  groupMarksByStudent,
  getMarksListForStudent,
  resolveStudentProfileForYear,
  filterAndResolveClassStudentsForYear,
  collectAvailableAcademicYears
} from '../../utils/academicResultHelper';
import styles from './StudentPortal.module.css';
import { QRCodeSVG } from 'qrcode.react';
import { 
  MdPerson, 
  MdMenuBook, 
  MdOutlineReceiptLong, 
  MdNotificationsActive, 
  MdMail, 
  MdSettings, 
  MdAssignment, 
  MdLogout,
  MdPrint,
  MdLock,
  MdGetApp,
  MdOutlineCheckCircle,
  MdCalendarToday,
  MdSchedule,
  MdPayment,
  MdContentCopy,
  MdCheck,
  MdWarning,
  MdClose,
  MdMenu,
  MdHome,
  MdChat
} from 'react-icons/md';

// Helper for Grade Calculation based on Rules
function calculateGrade(obtained, fullMarks, rules = []) {
  if (obtained === null || fullMarks <= 0) return { grade: '-', gp: 0 };
  const percent = (obtained / fullMarks) * 100;
  for (const r of rules) {
    if (percent >= Number(r.min || 0)) return { grade: r.grade, gp: Number(r.point || 0) };
  }
  return { grade: 'F', gp: 0 };
}

// Helper for Bangla Rank (Merit Position)
function getBanglaRank(rank) {
  if (!rank) return '—';
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const rankStr = String(rank).split('').map(d => bnDigits[Number(d)] || d).join('');
  if (rank === 1) return `${rankStr}ম (1st)`;
  if (rank === 2) return `${rankStr}য় (2nd)`;
  if (rank === 3) return `${rankStr}য় (3rd)`;
  if (rank === 4) return `${rankStr}র্থ (4th)`;
  return `${rankStr}তম (${rank}th)`;
}

const StudentPortal = () => {
  const { 
    currentStudent, 
    schoolInfo, 
    loginStudent, 
    logoutStudent, 
    changePassword 
  } = useStudentAuth();

  // PWA Install Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [canInstall, setCanInstall] = useState(false);

  // Login Form States
  const [loginSchoolCode, setLoginSchoolCode] = useState(() => localStorage.getItem('lastSchoolId') || 'mahinschool');
  const [loginMobile, setLoginMobile] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  // If not logged in, redirect to unified portal
  useEffect(() => {
    if (!currentStudent) {
      window.location.href = '/portalerp?tab=student';
    }
  }, [currentStudent]);

  // Active Tab & Navigation Drawer
  const [activeTab, setActiveTab] = useState('profile'); // profile, invoices, attendance, routine, homework, notices, results, inbox, settings
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Computed Class Result & Merit Position Data
  const [classResultData, setClassResultData] = useState(null);

  // Global School Settings (Payment settings, etc.)
  const [globalSettings, setGlobalSettings] = useState(null);

  // Online Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState(null);
  const [copiedField, setCopiedField] = useState('');

  // Attendance State
  const [selectedAttendanceMonth, setSelectedAttendanceMonth] = useState(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [attendanceSummary, setAttendanceSummary] = useState({
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    percent: 0
  });
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  // Routine State
  const [activeRoutineType, setActiveRoutineType] = useState('class'); // 'class' | 'exam'
  const [examRoutineFilter, setExamRoutineFilter] = useState('all'); // 'all' | 'main' | 'sub'
  const [selectedRoutineDay, setSelectedRoutineDay] = useState(() => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const d = new Date().getDay();
    return days[d] || 'Saturday';
  });

  // State to hold QR string for DOM rendering
  const [activeQrData, setActiveQrData] = useState('MahinERPSchool');

  // Invoices & Dues State
  const [invoices, setInvoices] = useState([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [academicSettings, setAcademicSettings] = useState(null);

  // Homework State
  const todayIso = new Date().toISOString().split('T')[0];
  const [selectedHwDate, setSelectedHwDate] = useState(todayIso);
  const [homeworkData, setHomeworkData] = useState({});
  const [hwLoading, setHwLoading] = useState(false);

  // Notice Board State
  const [notices, setNotices] = useState([]);
  const [noticesLoading, setNoticesLoading] = useState(true);

  // Exam Results State
  const [examsList, setExamsList] = useState([]);
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedResultYear, setSelectedResultYear] = useState(() => String(currentStudent?.aYear || new Date().getFullYear()));
  const [resultYearsList, setResultYearsList] = useState([]);
  const [studentMarks, setStudentMarks] = useState([]);
  const [subjectsList, setSubjectsList] = useState([]);
  const [resultsLoading, setResultsLoading] = useState(false);

  // Inbox Messages State
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(true);

  // Settings / Password Change State
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [passMsg, setPassMsg] = useState({ type: '', text: '' });
  const [passLoading, setPassLoading] = useState(false);

  // Helper date generators for Homework
  const getDateDaysAgo = (days) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString().split('T')[0];
  };

  const yesterdayIso = getDateDaysAgo(1);
  const twoDaysAgoIso = getDateDaysAgo(2);

  // =========================================
  // PWA INSTALL PROMPT LISTENER
  // =========================================
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setCanInstall(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setCanInstall(false);
      setDeferredPrompt(null);
    }
  };

  // =========================================
  // REAL-TIME FIRESTORE LISTENERS
  // =========================================
  useEffect(() => {
    if (!currentStudent?.schoolId) return;

    // 1. Real-time Invoices Listener
    const qInvoices = query(
      collection(db, 'schools', currentStudent.schoolId, 'invoices'),
      where('studentRegId', '==', currentStudent.aRegId)
    );
    const unsubInvoices = onSnapshot(qInvoices, (snap) => {
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.invoiceId || 0) - (a.invoiceId || 0));
      setInvoices(list);
      setInvoicesLoading(false);
    }, (err) => {
      console.error("Realtime invoices error:", err);
      setInvoicesLoading(false);
    });

    // 2. Real-time Notices Listener (Limited to recent 25 to save reads and prevent quota exhaustion)
    const qNotices = query(collection(db, 'schools', currentStudent.schoolId, 'notices'), limit(25));
    const unsubNotices = onSnapshot(qNotices, (snap) => {
      const list = [];
      snap.forEach(d => {
        const data = d.data();
        if (data.target === 'students' || data.target === 'all' || !data.target) {
          list.push({ id: d.id, ...data });
        }
      });
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setNotices(list);
      setNoticesLoading(false);
    }, (err) => {
      console.error("Realtime notices error:", err);
      setNoticesLoading(false);
    });

    // 3. Real-time Direct Messages Listener (Targeted query: saves reads and protects student privacy)
    const studentIdentKeys = [
      currentStudent.id,
      currentStudent.aRegId,
      currentStudent.aMobile
    ].filter(Boolean);

    const qMessages = query(
      collection(db, 'schools', currentStudent.schoolId, 'direct_messages'),
      where('recipientId', 'in', studentIdentKeys)
    );
    const unsubMessages = onSnapshot(qMessages, (snap) => {
      const list = [];
      snap.forEach(d => {
        list.push({ id: d.id, ...d.data() });
      });
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setMessages(list);
      setMessagesLoading(false);
    }, (err) => {
      console.error("Realtime messages error:", err);
      setMessagesLoading(false);
    });

    // 4. Real-time Academic Settings Listener
    const unsubAcademic = onSnapshot(doc(db, 'schools', currentStudent.schoolId, 'settings', 'academic'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setAcademicSettings(data);
        if (data.exams && data.exams.length > 0) {
          setExamsList(data.exams);
          setSelectedExam(prev => prev || (data.exams[0].nameEn || data.exams[0].name));
        }
      }
    });

    // 5. Real-time Student Profile Listener (Admin updates reflect immediately!)
    const unsubStudent = onSnapshot(doc(db, 'schools', currentStudent.schoolId, 'students', currentStudent.id), (snap) => {
      if (snap.exists()) {
        const freshData = snap.data();
        const updated = { ...currentStudent, ...freshData };
        localStorage.setItem('studentAuth', JSON.stringify(updated));
      }
    });

    // 6. Real-time Global Settings Listener (Payment settings, notices, numbers)
    const unsubGlobal = onSnapshot(doc(db, 'schools', currentStudent.schoolId, 'settings', 'global'), (snap) => {
      if (snap.exists()) {
        setGlobalSettings(snap.data());
      }
    });

    return () => {
      unsubInvoices();
      unsubNotices();
      unsubMessages();
      unsubAcademic();
      unsubStudent();
      unsubGlobal();
    };
  }, [currentStudent?.schoolId, currentStudent?.aRegId, currentStudent?.id]);

  // Real-time Attendance Listener for Student's Class
  useEffect(() => {
    if (!currentStudent?.schoolId || !currentStudent?.aClass) return;
    setAttendanceLoading(true);

    // Query ONLY the selected month for this class (prevents downloading years of past attendance!)
    const qAtt = query(
      collection(db, 'schools', currentStudent.schoolId, 'attendance'),
      where('class', '==', currentStudent.aClass),
      where('month', '==', selectedAttendanceMonth)
    );

    const unsubAtt = onSnapshot(qAtt, (snap) => {
      const allDocs = [];
      snap.forEach(d => allDocs.push({ id: d.id, ...d.data() }));

      // Filter docs belonging to selectedAttendanceMonth
      const monthDocs = allDocs.filter(d => {
        if (d.month && d.month === selectedAttendanceMonth) return true;
        if (d.date && d.date.startsWith(selectedAttendanceMonth)) return true;
        return false;
      });

      let pres = 0, abs = 0, late = 0, leave = 0, total = 0;
      const daysMap = {};

      monthDocs.forEach(docData => {
        const stRec = (docData.records || []).find(r => 
          r.id === currentStudent.id || 
          r.studentId === currentStudent.id || 
          String(r.roll) === String(currentStudent.aRoll)
        );

        if (stRec) {
          total++;
          const status = stRec.status || 'Present';
          if (status === 'Present') pres++;
          else if (status === 'Absent') abs++;
          else if (status === 'Late') late++;
          else if (status === 'Leave') leave++;

          const dayDate = docData.date;
          if (dayDate) daysMap[dayDate] = status;
        }
      });

      setAttendanceRecords(daysMap);
      setAttendanceSummary({
        total,
        present: pres,
        absent: abs,
        late,
        leave,
        percent: total > 0 ? Math.round((pres / total) * 100) : 0
      });
      setAttendanceLoading(false);
    }, (err) => {
      console.error("Realtime attendance error:", err);
      setAttendanceLoading(false);
    });

    return () => unsubAtt();
  }, [currentStudent?.schoolId, currentStudent?.aClass, currentStudent?.id, currentStudent?.aRoll, selectedAttendanceMonth]);

  // Real-time Homework Listener for Selected Date
  useEffect(() => {
    if (!currentStudent?.schoolId || !currentStudent?.aClass) return;
    setHwLoading(true);

    const cls = currentStudent.aClass;
    const sec = (currentStudent.aSection || 'All Sections').replace(/\s+/g, '_');
    const docId = `${selectedHwDate}_${cls}_${sec}`;
    const docRef = doc(db, 'schools', currentStudent.schoolId, 'homeworks', docId);

    const unsubHw = onSnapshot(docRef, async (snap) => {
      if (snap.exists()) {
        setHomeworkData(snap.data().subjects || {});
        setHwLoading(false);
      } else {
        // Fallback check for All_Sections
        const allSecRef = doc(db, 'schools', currentStudent.schoolId, 'homeworks', `${selectedHwDate}_${cls}_All_Sections`);
        const allSnap = await getDoc(allSecRef);
        if (allSnap.exists()) {
          setHomeworkData(allSnap.data().subjects || {});
        } else {
          setHomeworkData({});
        }
        setHwLoading(false);
      }
    }, (err) => {
      console.error("Realtime homework error:", err);
      setHomeworkData({});
      setHwLoading(false);
    });

    return () => unsubHw();
  }, [selectedHwDate, currentStudent?.schoolId, currentStudent?.aClass, currentStudent?.aSection]);

  // Populate available academic years for Result lookup (from academic settings, student history, and saved marks)
  useEffect(() => {
    if (!currentStudent?.schoolId) return;
    let active = true;

    const loadAvailableYears = async () => {
      let markYearsDocs = [];
      if (currentStudent.aRegId) {
        try {
          const qMyMarks = query(
            collection(db, 'schools', currentStudent.schoolId, 'marks'),
            where('studentRegId', '==', currentStudent.aRegId)
          );
          const snap = await getDocs(qMyMarks);
          snap.forEach(d => markYearsDocs.push(d.data()));
        } catch (err) {
          console.warn("Could not load marks years for student:", err);
        }
      }

      const years = collectAvailableAcademicYears({
        academicSettingsYears: academicSettings?.academicYears || [],
        currentYear: academicSettings?.currentYear || new Date().getFullYear().toString(),
        student: currentStudent,
        marksDocs: markYearsDocs
      });

      if (active) {
        setResultYearsList(years);
        if (years.length > 0 && (!selectedResultYear || !years.includes(String(selectedResultYear)))) {
          const preferred = String(academicSettings?.currentYear || currentStudent?.aYear || years[0]);
          setSelectedResultYear(years.includes(preferred) ? preferred : years[0]);
        }
      }
    };

    loadAvailableYears();
    return () => { active = false; };
  }, [currentStudent?.schoolId, currentStudent?.aRegId, currentStudent?.aYear, academicSettings]);

  // Real-time Exam Results, Combined Marks & Merit Position Listener (Year + Academic History aware)
  useEffect(() => {
    if (!currentStudent?.schoolId || !selectedExam) return;
    setResultsLoading(true);

    let isMounted = true;

    const fetchAndComputeResults = async () => {
      try {
        const schoolId = currentStudent.schoolId;
        const targetYear = String(selectedResultYear || currentStudent.aYear || new Date().getFullYear()).trim();

        // 1. Fetch Marks for this Exam Term and target Academic Year
        const qMarks = query(
          collection(db, 'schools', schoolId, 'marks'),
          where('term', '==', selectedExam)
        );
        const snapMarks = await getDocs(qMarks);
        const marks = [];
        snapMarks.forEach(d => {
          const m = d.data();
          if (!targetYear || !m.year || String(m.year).trim() === targetYear) {
            marks.push({ id: d.id, ...m });
          }
        });

        const marksByKey = groupMarksByStudent(marks);
        const myMarks = getMarksListForStudent(currentStudent, marksByKey);
        if (isMounted) setStudentMarks(myMarks);

        // 2. Resolve this student's class, section & roll for `targetYear` (from academicHistory / marks)
        const effStudent = resolveStudentProfileForYear(currentStudent, targetYear, myMarks);
        const className = effStudent.aClass || currentStudent.aClass;
        const sectionName = effStudent.aSection || '';
        if (!className) {
          if (isMounted) {
            setClassResultData(null);
            setResultsLoading(false);
          }
          return;
        }

        // 3. Fetch Classmates for Merit Ranking resolved for `targetYear`
        const snapSt = await getDocs(collection(db, 'schools', schoolId, 'students'));
        const allStudents = [];
        snapSt.forEach(d => allStudents.push({ id: d.id, ...d.data() }));

        let classmates = filterAndResolveClassStudentsForYear(
          allStudents,
          className,
          sectionName,
          targetYear,
          marksByKey,
          { allowEmptySection: true }
        );
        if (classmates.length === 0 && sectionName) {
          classmates = filterAndResolveClassStudentsForYear(
            allStudents,
            className,
            '',
            targetYear,
            marksByKey,
            { allowEmptySection: true }
          );
        }

        // 4. Fetch Subjects for the resolved Class
        const qSub = query(collection(db, 'schools', schoolId, 'subjects'), where('class', '==', className));
        const snapSub = await getDocs(qSub);
        const subjects = [];
        snapSub.forEach(d => subjects.push({ id: d.id, ...d.data() }));
        if (isMounted) setSubjectsList(subjects);

        const marksByStudent = {};
        marks.forEach(m => {
          if (m.class && String(m.class).trim().toLowerCase() !== String(className).trim().toLowerCase()) return;
          const reg = m.studentRegId;
          if (reg) {
            if (!marksByStudent[reg]) marksByStudent[reg] = {};
            marksByStudent[reg][m.subjectCode] = m;
          }
        });

        const rules = academicSettings?.gradingRules || [];
        const examsList = academicSettings?.exams || [];
        const examObj = examsList.find(e => (e.nameEn || e.name) === selectedExam);
        const hasComponents = examObj?.components && examObj.components.length > 0;

        const results = classmates.map(s => {
          let totalMarks = 0, totalFullMarks = 0, totalMainGP = 0, failCount = 0;
          let hasAnyMarks = false;
          const subjectRows = [];
          let fourthSubResult = null;

          subjects.forEach(sub => {
            const m = marksByStudent[s.aRegId]?.[sub.code] || marksByStudent[s.id]?.[sub.code];
            let compFullSum = 0;
            let compObtainedSum = 0;
            let hasCompEntry = false;
            const compMarks = {};

            if (hasComponents) {
              examObj.components.forEach(comp => {
                const compFull = Number(sub.examMarks?.[`${selectedExam}_${comp}`] || 0);
                compFullSum += compFull;
                const compObj = m?.components?.[comp];
                const compVal = compObj ? (typeof compObj === 'object' ? compObj.obtainedMarks : compObj) : undefined;
                if (compVal !== undefined && compVal !== '') {
                  hasCompEntry = true;
                  compObtainedSum += Number(compVal);
                  compMarks[comp] = { mark: Number(compVal), full: compFull };
                } else {
                  compMarks[comp] = { mark: null, full: compFull };
                }
              });
            }

            const mainFull = (Number(sub.writtenFull) || 0) + (Number(sub.vivaFull) || 0) + (Number(sub.practicalFull) || 0);
            let mainObtained = 0;
            let hasMainEntry = false;

            if (m && (m.writtenMarks !== undefined || m.vivaMarks !== undefined || m.practicalMarks !== undefined)) {
              hasMainEntry = true;
              const w = Number(m.writtenMarks || 0);
              const v = Number(m.vivaMarks || 0);
              const p = Number(m.practicalMarks || 0);
              mainObtained = w + v + p;
            }

            const fullMarks = (compFullSum + mainFull) || Number(sub.fullMarks || 100);
            const hasEntry = hasCompEntry || hasMainEntry || (m?.obtainedMarks !== undefined && m.obtainedMarks !== null && m.obtainedMarks !== '');
            
            let obtained = null;
            if (hasEntry) {
              hasAnyMarks = true;
              if (m?.obtainedMarks !== undefined && m.obtainedMarks !== null && m.obtainedMarks !== '') {
                obtained = Number(m.obtainedMarks);
              } else {
                obtained = compObtainedSum + mainObtained;
              }
            }

            const gr = calculateGrade(obtained, fullMarks, rules);
            const isFourth = sub.is4thSubject === true;
            const subName = sub.subjectBn || sub.subjectEn || sub.nameBn || sub.nameEn || sub.name || `বিষয় ${sub.code}`;

            const subItem = {
              code: sub.code,
              name: subName,
              full: fullMarks,
              obtained,
              grade: gr.grade,
              gp: gr.gp,
              isFourth,
              compMarks,
              mainObtained: hasMainEntry ? mainObtained : null,
              mainFull: mainFull > 0 ? mainFull : null,
              writtenMarks: m?.writtenMarks !== undefined ? Number(m.writtenMarks) : null,
              vivaMarks: m?.vivaMarks !== undefined ? Number(m.vivaMarks) : null,
              practicalMarks: m?.practicalMarks !== undefined ? Number(m.practicalMarks) : null
            };

            if (isFourth) {
              fourthSubResult = subItem;
            } else {
              subjectRows.push(subItem);
              if (obtained !== null) {
                totalMarks += obtained;
                totalFullMarks += fullMarks;
                totalMainGP += gr.gp;
                if (gr.grade === 'F') failCount++;
              }
            }
          });

          if (fourthSubResult && fourthSubResult.obtained !== null) {
            totalMarks += fourthSubResult.obtained;
            totalFullMarks += fourthSubResult.full;
          }

          const mainCount = subjectRows.filter(sr => sr.obtained !== null).length;
          let finalGPA = 0, finalGrade = 'F';

          if (mainCount > 0) {
            if (failCount === 0) {
              let totalGPWith4th = totalMainGP;
              if (fourthSubResult && fourthSubResult.gp > 2.0) {
                totalGPWith4th += (fourthSubResult.gp - 2.0);
              }
              finalGPA = Number((totalGPWith4th / mainCount).toFixed(2));
              if (finalGPA > 5.0) finalGPA = 5.0;

              for (const r of rules) {
                if (finalGPA >= Number(r.point)) { finalGrade = r.grade; break; }
              }
            } else {
              finalGPA = 0.00;
              finalGrade = 'F';
            }
          }

          const allSubjects = fourthSubResult ? [...subjectRows, fourthSubResult] : subjectRows;

          return {
            student: s,
            hasAnyMarks,
            subjectRows: allSubjects,
            totalMarks,
            totalFullMarks,
            finalGPA,
            finalGrade,
            failCount
          };
        });

        // Sort for Merit Position
        // Students with marks first; passed students (failCount === 0) before failed; higher GPA; higher Total Marks
        results.sort((a, b) => {
          if (a.hasAnyMarks !== b.hasAnyMarks) return a.hasAnyMarks ? -1 : 1;
          if (a.failCount !== b.failCount) return a.failCount - b.failCount;
          if (b.finalGPA !== a.finalGPA) return b.finalGPA - a.finalGPA;
          return b.totalMarks - a.totalMarks;
        });

        let currentRank = 1;
        results.forEach(r => {
          if (r.hasAnyMarks && r.failCount === 0) {
            r.rank = currentRank++;
          } else {
            r.rank = null;
          }
        });

        // Find current student
        const myRes = results.find(r => 
          r.student.id === currentStudent.id || 
          r.student.aRegId === currentStudent.aRegId ||
          (r.student.aRoll && String(r.student.aRoll) === String(effStudent.aRoll))
        );

        if (isMounted) {
          if (myRes) {
            myRes.validComponents = hasComponents ? examObj.components : [];
            myRes.examName = selectedExam;
            myRes.examYear = targetYear;
            myRes.resolvedStudent = myRes.student || { ...currentStudent, ...effStudent };
          }
          setClassResultData(myRes || null);
          setResultsLoading(false);
        }
      } catch (err) {
        console.error("Error computing exam results:", err);
        if (isMounted) setResultsLoading(false);
      }
    };

    fetchAndComputeResults();

    return () => { isMounted = false; };
  }, [selectedExam, selectedResultYear, currentStudent?.schoolId, currentStudent?.aClass, currentStudent?.aSection, currentStudent?.aRegId, currentStudent?.id, academicSettings]);

  // Mark Message Read
  const handleMarkMessageRead = async (msgId) => {
    try {
      await updateDoc(doc(db, 'schools', currentStudent.schoolId, 'direct_messages', msgId), {
        read: true
      });
    } catch (e) {
      console.error(e);
    }
  };

  // =========================================
  // ACTIONS: LOGIN & PASSWORD CHANGE
  // =========================================
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    const res = await loginStudent(loginSchoolCode, loginMobile, loginPassword);
    if (!res.success) {
      setLoginError(res.message);
    }
    setLoginLoading(false);
  };

  const handleChangePasswordSubmit = async (e) => {
    e.preventDefault();
    setPassMsg({ type: '', text: '' });

    const actualPass = (currentStudent.aPassword || '123456').trim();
    if (currentPassInput.trim() !== actualPass) {
      setPassMsg({ type: 'error', text: 'বর্তমান পাসওয়ার্ড সঠিক নয়!' });
      return;
    }

    if (newPassInput.length < 4) {
      setPassMsg({ type: 'error', text: 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' });
      return;
    }

    if (newPassInput !== confirmPassInput) {
      setPassMsg({ type: 'error', text: 'নতুন পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মিলছে না।' });
      return;
    }

    setPassLoading(true);
    const res = await changePassword(newPassInput.trim());
    if (res.success) {
      setPassMsg({ type: 'success', text: '✅ পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে!' });
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmPassInput('');
    } else {
      setPassMsg({ type: 'error', text: res.message });
    }
    setPassLoading(false);
  };

  // =========================================
  // CALCULATIONS: DUES & INVOICES
  // =========================================
  const calculateDues = () => {
    const allMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const curMonthIdx = new Date().getMonth(); // 0 to 11
    const passedMonths = allMonths.slice(0, curMonthIdx + 1);

    const paidTuitionMonths = invoices.filter(inv => Number(inv.details?.Tuition) > 0).map(inv => inv.month);
    const unpaidTuitionMonths = passedMonths.filter(m => !paidTuitionMonths.includes(m));

    const allExams = (academicSettings?.exams || []).map(e => e.nameEn || e.name);
    const paidExams = invoices.filter(inv => Number(inv.details?.Exam) > 0).map(inv => inv.details?.ExamName);
    const unpaidExams = allExams.filter(e => e && !paidExams.includes(e));

    const hasPaidAdmission = invoices.some(inv => Number(inv.details?.Admission) > 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0);

    return {
      totalPaid,
      unpaidTuitionMonths,
      unpaidExams,
      hasPaidAdmission
    };
  };

  const duesInfo = calculateDues();
  const unreadMessagesCount = messages.filter(m => !m.read).length;

  // =========================================
  // OFFICIAL DUAL-COPY INVOICE PRINT (Office & Student Copy)
  // Matches exact layout from InvoiceFeeCollection.jsx (dual-copy A4, QR Code, Signatures)
  // =========================================
  const handlePrintOfficialInvoice = (inv, lang = 'en') => {
    const isBn = lang === 'bn';
    let rows = ''; 
    let total = 0;

    const keys = [
      { k: 'Admission', l: isBn ? 'ভর্তি ফি' : 'Admission Fee' }, 
      { k: 'Tuition', l: isBn ? 'মাসিক বেতন' : 'Tuition Fee' }, 
      { k: 'Exam', l: isBn ? 'পরীক্ষা ফি' : 'Exam Fee' }, 
      { k: 'Late', l: isBn ? 'বিলম্ব ফি' : 'Late Fee' }, 
      { k: 'Other', l: isBn ? 'অন্যান্য' : 'Other Fee' }
    ];
    
    keys.forEach(f => {
      if (inv.details && Number(inv.details[f.k]) > 0) { 
        total += Number(inv.details[f.k]); 
        rows += `<tr><td style="padding:5px; border-bottom:1px solid #eee;">${f.l}</td><td style="text-align:right; font-weight:bold; padding:5px; border-bottom:1px solid #eee;">${inv.details[f.k]}</td></tr>`; 
      }
    });

    const qrString = `Inv:${inv.invoiceId}\nName:${currentStudent.aNameEn || currentStudent.aNameBn}\nRoll:${currentStudent.aRoll}\nTotal:${total}`;
    setActiveQrData(qrString);

    // Retrieve the inline SVG QR Code directly from the DOM for 0-second offline rendering
    const qrElem = document.getElementById('portal-invoice-qr-svg');
    let qrSvgMarkup = '';
    if (qrElem) {
      qrSvgMarkup = new XMLSerializer().serializeToString(qrElem);
    } else {
      qrSvgMarkup = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrString)}" style="width: 50px; height: 50px;" alt="QR Code" />`;
    }

    const schoolName = isBn ? (schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || schoolInfo?.schoolName || '') : (schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || schoolInfo?.schoolName || '');
    const schoolAddress = isBn ? (schoolInfo?.addressBn || schoolInfo?.addressEn || '') : (schoolInfo?.addressEn || schoolInfo?.addressBn || '');
    const logoUrl = schoolInfo?.logoUrl || '';

    function makeCopy(type) {
      const officeCopy = isBn ? 'অফিস কপি' : 'Office Copy';
      const studentCopy = isBn ? 'শিক্ষার্থী কপি' : 'Student Copy';
      
      const lblName = isBn ? 'নাম' : 'Name';
      const lblInvoice = isBn ? 'ইনভয়েস' : 'Invoice';
      const lblDate = isBn ? 'তারিখ' : 'Date';
      const lblClass = isBn ? 'ক্লাস' : 'Class';
      const lblRoll = isBn ? 'রোল' : 'Roll';
      const lblMonth = isBn ? 'মাস' : 'Month';
      const lblDesc = isBn ? 'বিবরণ' : 'Description';
      const lblAmount = isBn ? 'টাকা' : 'Amount';
      const lblTotal = isBn ? 'সর্বমোট' : 'Total';
      const lblAccounts = 'Accounts';
      const lblAuthority = isBn ? 'কর্তৃপক্ষ' : 'Authority';
      
      const stName = isBn ? (currentStudent.aNameBn || currentStudent.aNameEn) : (currentStudent.aNameEn || currentStudent.aNameBn);

      // Determine Accounts Name and ID
      let cName = inv.collectedByName || '';
      let cId = inv.collectedById || inv.collectedByStaffId || '';

      if (!cName && inv.collectedBy) {
        cName = inv.collectedBy;
      }

      // Strip any existing role or ID brackets from name
      let cleanName = String(cName || '')
        .replace(/\s*\((Accountant|Accounts|Staff|Admin|Teacher|school_admin|super_admin)\)/gi, '')
        .replace(/\s*\(ID:[^)]+\)/gi, '')
        .replace(/\s*\([A-Za-z0-9_-]+\)/gi, '')
        .trim();

      let cleanId = String(cId || '')
        .replace(/^ID:\s*/i, '')
        .replace(/[()]/g, '')
        .trim();

      let accountsNameWithId = '';
      if (cleanName && cleanId) {
        accountsNameWithId = `${cleanName} (ID:${cleanId})`;
      } else if (cleanName) {
        accountsNameWithId = cleanName;
      } else if (cleanId) {
        accountsNameWithId = `(ID:${cleanId})`;
      } else {
        accountsNameWithId = 'Accounts';
      }

      const rLower = String(inv.collectedByRole || 'Accounts').toLowerCase();
      const roleTitle = rLower.includes('account') ? 'Accountant' : (rLower.includes('staff') ? 'Staff' : 'Accounts');

      return `
      <div style="width: 100%; height: 148mm; padding: 8mm 12mm; position: relative; box-sizing: border-box; ${type === 'school' ? 'border-bottom: 2px dashed #000;' : ''}">
          <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:240px; height:240px; opacity:0.14; pointer-events:none; z-index:0; display:flex; align-items:center; justify-content:center; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;">${logoUrl ? `<img src="${logoUrl}" style="width:100%; height:100%; object-fit:contain;" alt="Watermark" />` : ''}</div>
          <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%) rotate(-45deg); font-size:60px; color:rgba(44,62,80,0.04); font-weight:900; z-index:0;">PAID</div>
          <div style="position:absolute; top:8mm; right:12mm; background:#3498db; color:white; padding:3px 10px; border-radius:15px; font-size:10px; font-weight:bold; z-index:2;">${type === 'school' ? officeCopy : studentCopy}</div>
          <div style="display:flex; align-items:center; border-bottom:2px solid #3498db; padding-bottom:8px; margin-bottom:10px; position:relative; z-index:1;">
              ${logoUrl ? `<img src="${logoUrl}" style="width:50px; height:50px; object-fit:contain; margin-right:10px;">` : ''}
              <div><h2 style="margin:0; font-size:20px; color:#2c3e50;">${schoolName}</h2><p style="margin:0; font-size:10px; color:#666;">${schoolAddress}</p></div>
          </div>
          <div style="display:grid; grid-template-columns: 1.2fr 0.8fr; gap:5px 15px; background:#f8f9fa; padding:8px; border-radius:6px; border:1px solid #eee; margin-bottom:10px; font-size:11px; position:relative; z-index:1;">
              <div style="grid-column: span 2; border-bottom:1px dashed #ccc; padding-bottom:3px;"><b style="color:#3498db;">${lblName}:</b> ${stName}</div>
              <div><b style="color:#3498db;">${lblInvoice}:</b> #${inv.invoiceId}</div>
              <div><b style="color:#3498db;">${lblDate}:</b> ${inv.date}</div>
              <div><b style="color:#3498db;">${lblClass}:</b> ${currentStudent.aClass} | ${currentStudent.aSection || '-'}</div>
              <div><b style="color:#3498db;">${lblRoll}:</b> ${currentStudent.aRoll}</div>
              <div style="grid-column: span 2; color:#3498db; font-weight:bold; margin-top:3px;">${lblMonth}: ${inv.month} ${inv.year}</div>
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:11px; position:relative; z-index:1;">
              <thead><tr><th style="background:#2c3e50; color:white; padding:5px; text-align:left;">${lblDesc}</th><th style="background:#2c3e50; color:white; padding:5px; text-align:right;">${lblAmount}</th></tr></thead>
              <tbody>${rows}<tr style="background:#eaf2f8; border-top:1px solid #3498db; font-weight:bold;"><td style="padding:5px;">${lblTotal}</td><td style="text-align:right; padding:5px;">৳ ${total}</td></tr></tbody>
          </table>

          <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:15px; position:relative; z-index:1;">
              <div style="text-align:center; padding:4px; border:1px solid #ddd; border-radius:4px; background:white;">
                  <div style="width: 50px; height: 50px; display:flex; align-items:center; justify-content:center;">
                    ${qrSvgMarkup}
                  </div>
                  <div style="font-size:7px; color:#666; font-weight:bold; margin-top:2px;">SCAN TO VERIFY</div>
              </div>
              <div style="display:flex; gap: 40px; align-items:flex-end;">
                  <div style="min-width:130px; text-align:center;">
                      <div style="height:25px;"></div>
                      <div style="border-top:1px solid #777; padding-top:4px;">
                          <div style="font-size:10px; font-weight:bold; color:#2c3e50; white-space:nowrap;">${accountsNameWithId}</div>
                          <div style="font-size:9px; font-weight:600; color:#555; margin-top:2px;">${roleTitle}</div>
                      </div>
                  </div>
                  <div style="min-width:130px; text-align:center;">
                      <div style="height:25px;"></div>
                      <div style="border-top:1px solid #777; padding-top:4px;">
                          <div style="font-size:10px; font-weight:bold; color:#2c3e50; white-space:nowrap;">${lblAuthority}</div>
                          <div style="font-size:9px; font-weight:600; color:transparent; margin-top:2px;">&nbsp;</div>
                      </div>
                  </div>
              </div>
          </div>
      </div>`;
    }

    const html = `<!DOCTYPE html><html><head><title>INVOICE_${inv.invoiceId}</title><style>@page { size: A4 portrait; margin: 0; } body { margin: 0; padding: 0; font-family: sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }</style></head><body><div style="width: 210mm; margin: 0 auto; background: white;">${makeCopy('school')}${makeCopy('student')}</div><script>setTimeout(() => window.print(), 350);</script></body></html>`;
    const w = window.open('','_blank'); 
    if (w) { w.document.write(html); w.document.close(); }
  };

  // =========================================
  // OFFICIAL REPORT CARD PRINT
  // Exact design from ResultReportCard.jsx with "প্রিন্ট কপির জন্য স্কুলে যোগাযোগ করুন"
  // =========================================
  const handlePrintOfficialReportCard = (lang = 'en') => {
    const isBn = lang === 'bn';
    const rules = academicSettings?.gradingRules || [];
    let totalObtained = 0;
    let totalFull = 0;
    let totalGp = 0;
    let subjectCount = 0;
    let isFail = false;

    let rowsHtml = '';
    let idx = 1;

    subjectsList.forEach(sub => {
      const m = studentMarks.find(mark => mark.subjectCode === sub.code);
      const w = Number(m?.writtenMarks || 0);
      const v = Number(m?.vivaMarks || 0);
      const p = Number(m?.practicalMarks || 0);
      const total = m ? (w + v + p) : null;
      const full = Number(sub.fullMarks || 100);

      if (total !== null) {
        totalObtained += total;
        totalFull += full;
        subjectCount++;
        const gr = calculateGrade(total, full, rules);
        totalGp += gr.gp;
        if (gr.grade === 'F') isFail = true;

        const subTitle = isBn ? (sub.nameBn || sub.nameEn || sub.name) : (sub.nameEn || sub.nameBn || sub.name);

        rowsHtml += `<tr>
          <td style="text-align:center; font-weight:bold;">${idx++}</td>
          <td>${subTitle}</td>
          <td style="text-align:center;">${full}</td>
          <td style="text-align:center;">${total}</td>
          <td style="text-align:center;">-</td>
          <td style="text-align:center; font-weight:bold; color:${gr.grade === 'F' ? '#dc2626' : '#1e293b'};">${gr.grade}</td>
          <td style="text-align:center; font-weight:bold;">${gr.gp.toFixed(2)}</td>
        </tr>`;
      }
    });

    const gpaNum = subjectCount > 0 ? (isFail ? 0.00 : totalGp / subjectCount) : 0.00;
    const finalGPA = gpaNum.toFixed(2);
    const finalGrade = isFail ? 'F' : (gpaNum >= 5 ? 'A+' : gpaNum >= 4 ? 'A' : gpaNum >= 3.5 ? 'A-' : gpaNum >= 3 ? 'B' : gpaNum >= 2 ? 'C' : gpaNum >= 1 ? 'D' : 'F');
    
    let matchedRule = rules.find(r => (r.grade || '').trim().toUpperCase() === finalGrade);
    if (!matchedRule && gpaNum > 0) {
      const sorted = [...rules].sort((a, b) => Number(b.point || 0) - Number(a.point || 0));
      matchedRule = sorted.find(r => gpaNum >= Number(r.point || 0));
    }
    let finalRemark = '';
    if (matchedRule) {
      finalRemark = isBn ? (matchedRule.remarksBn?.trim() || matchedRule.remarksEn?.trim()) : (matchedRule.remarksEn?.trim() || matchedRule.remarksBn?.trim());
    }
    if (!finalRemark) {
      if (isBn) {
        if (finalGrade === 'F' || isFail) finalRemark = 'অকৃতকার্য';
        else if (finalGrade === 'A+' || gpaNum >= 5) finalRemark = 'চমৎকার';
        else if (finalGrade === 'A' || gpaNum >= 4) finalRemark = 'খুব ভালো';
        else if (finalGrade === 'A-' || gpaNum >= 3.5) finalRemark = 'ভালো';
        else if (finalGrade === 'B' || gpaNum >= 3) finalRemark = 'সন্তোষজনক';
        else if (finalGrade === 'C' || gpaNum >= 2) finalRemark = 'চলনসই';
        else if (finalGrade === 'D' || gpaNum >= 1) finalRemark = 'উন্নতি প্রয়োজন';
        else finalRemark = 'কৃতকার্য';
      } else {
        if (finalGrade === 'F' || isFail) finalRemark = 'Fail';
        else if (finalGrade === 'A+' || gpaNum >= 5) finalRemark = 'Outstanding';
        else if (finalGrade === 'A' || gpaNum >= 4) finalRemark = 'Very Good';
        else if (finalGrade === 'A-' || gpaNum >= 3.5) finalRemark = 'Good';
        else if (finalGrade === 'B' || gpaNum >= 3) finalRemark = 'Satisfactory';
        else if (finalGrade === 'C' || gpaNum >= 2) finalRemark = 'Average';
        else if (finalGrade === 'D' || gpaNum >= 1) finalRemark = 'Needs Improvement';
        else finalRemark = 'Pass';
      }
    }

    let gradeTableRows = '';
    rules.forEach((g) => { 
      gradeTableRows += `<tr><td>${g.grade}</td><td>${g.min}-${g.max || 100}</td><td>${g.point}</td></tr>`;
    });

    const L = {
      title: isBn ? 'একাডেমিক ট্রান্সক্রিপ্ট' : 'ACADEMIC TRANSCRIPT',
      name: isBn ? 'শিক্ষার্থীর নাম:' : 'Name of Student:', 
      fName: isBn ? 'পিতার নাম:' : "Father's Name:", 
      mName: isBn ? 'মাতার নাম:' : "Mother's Name:",
      class: isBn ? 'শ্রেণি:' : 'Class:', 
      roll: isBn ? 'রোল নং:' : 'Roll No.:', 
      term: isBn ? 'পরীক্ষা:' : 'Examination:',
      sl: 'Sl. No.',
      sub: isBn ? 'বিষয়ের নাম' : 'Name of Subjects', 
      fm: isBn ? 'পূর্ণমান' : 'Full Marks', 
      om: isBn ? 'প্রাপ্ত নম্বর' : 'Obtained Marks', 
      hm: isBn ? 'সর্বোচ্চ' : 'Highest', 
      lg: isBn ? 'লেটার গ্রেড' : 'Letter Grade', 
      gp: isBn ? 'গ্রেড পয়েন্ট' : 'Grade Point',
      tSig: isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher', 
      pSig: isBn ? 'অধ্যক্ষ / প্রধান শিক্ষক' : 'Principal / Headmaster',
      remark: isBn ? 'ফলাফল' : 'Remarks',
      rank: isBn ? 'মেধা স্থান' : 'Merit Position'
    };

    const schoolName = isBn ? (schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || schoolInfo?.schoolName || '') : (schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || schoolInfo?.schoolName || '');
    const schoolAddress = isBn ? (schoolInfo?.addressBn || schoolInfo?.addressEn || '') : (schoolInfo?.addressEn || schoolInfo?.addressBn || '');
    const logoUrl = schoolInfo?.logoUrl || '';

    const effPrintStudent = classResultData?.resolvedStudent || currentStudent;
    const printYear = classResultData?.examYear || selectedResultYear || effPrintStudent.aYear || new Date().getFullYear();

    const html = `<!DOCTYPE html><html><head><title>ReportCard_${effPrintStudent.aRoll}_${selectedExam}</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Playfair+Display:wght@400;700&display=swap" rel="stylesheet">
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family: ${isBn ? "'Tiro Bangla', serif" : "'Segoe UI', Arial, sans-serif"}; background:white; padding:20px; }
        .watermark { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0; opacity:0.085; width:100%; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .watermark-logo { width:280px; height:280px; max-width:80%; max-height:320px; object-fit:contain; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .watermark-text { font-size:55px; font-weight:800; color:#1e3a8a; text-align:center; transform:rotate(-30deg); white-space:nowrap; opacity:0.05; }
        .header { text-align:center; padding-bottom:8px; margin-bottom:8px; position:relative; z-index:1; }
        .header img { height:60px; margin-bottom:4px; object-fit:contain; }
        .header h1 { margin:0 0 4px 0; color:#1e293b; font-size:22px; text-transform:uppercase; letter-spacing:1px; }
        .header p { margin:0; font-size:12px; color:#64748b; }
        .exam-title { text-align:center; font-size:17px; font-weight:bold; margin: 10px 0 6px; color:#1e40af; }
        .title { text-align:center; font-weight:bold; font-size:16px; text-decoration:underline; text-transform:uppercase; margin-bottom:14px; }
        
        .top-section { display:flex; justify-content:space-between; margin-bottom:14px; position:relative; z-index:1; font-size:13px; }
        .info-table { width:100%; border-collapse:collapse; }
        .info-table td { padding:3px 0; border:none; vertical-align:top; }
        .info-table td.label { width:130px; color:#475569; }
        .info-table td.colon { width:10px; }
        .info-table td.val { font-weight:bold; color:#0f172a; border-bottom: 1px dotted #cbd5e1; }
        
        .grade-table-wrap { font-size:10px; margin-left:auto; width:200px; border-collapse:collapse; text-align:center; border:1px solid #333; }
        .grade-table-wrap th, .grade-table-wrap td { border:1px solid #333; padding:2px; }
        .grade-table-wrap th { background:#f1f5f9; font-weight:bold; }
        
        .main-table { width:100%; border-collapse:collapse; position:relative; z-index:1; font-size:13px; margin-bottom:16px; }
        .main-table th, .main-table td { border:1px solid #333; padding:6px 8px; }
        .main-table th { font-weight:bold; background-color: #f8fafc; }
        
        .footer-boxes { display:grid; grid-template-columns:repeat(3, 1fr); gap:12px; position:relative; z-index:1; margin-top:10px; margin-bottom:20px; }
        .stat-box { border-radius:10px; padding:10px 14px; text-align:center; border:1.5px solid #e2e8f0; background:#f8fafc; box-shadow:0 1px 3px rgba(0,0,0,0.05); display:flex; flex-direction:column; justify-content:center; }
        .stat-box .stat-label { font-size:11px; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px; }
        .stat-box .stat-val { font-size:18px; font-weight:800; color:#1e293b; line-height:1.2; }
        .stat-box.highlight-blue { border-color:#93c5fd; background:#eff6ff; }
        .stat-box.highlight-blue .stat-val { color:#1d4ed8; }
        .stat-box.highlight-purple { border-color:#c4b5fd; background:#f5f3ff; }
        .stat-box.highlight-purple .stat-val { color:#6d28d9; }
        .stat-box.highlight-green { border-color:#86efac; background:#f0fdf4; }
        .stat-box.highlight-green .stat-val { color:#15803d; }
        .stat-box.highlight-red { border-color:#fca5a5; background:#fef2f2; }
        .stat-box.highlight-red .stat-val { color:#b91c1c; }
        
        .notice-banner { text-align:center; margin-top:15px; padding:10px 15px; background:#fffbeb; border:1.5px dashed #f59e0b; border-radius:6px; font-size:12px; font-weight:bold; color:#b45309; position:relative; z-index:1; }

        .signatures { margin-top:35px; display:flex; justify-content:space-between; position:relative; z-index:1; padding:0 30px; }
        .sig { border-top:1px solid #333; width:180px; text-align:center; font-weight:bold; padding-top:4px; font-size:13px; }
        
        @media print { @page { size:A4 portrait; margin:6mm; } body{padding:0;} }
      </style></head><body>
        <div class="card">
          <div class="watermark">
            ${logoUrl ? `<img src="${logoUrl}" class="watermark-logo" alt="Watermark Logo" />` : `<div class="watermark-text">${schoolName}</div>`}
          </div>
          
          <div class="header">
            ${logoUrl ? `<img src="${logoUrl}" style="height:60px; margin-bottom:4px;"><br>` : ''}
            <h1>${schoolName}</h1>
            <p>${schoolAddress}</p>
          </div>
          
          <div class="exam-title">${selectedExam || 'Annual Examination'} - ${printYear}</div>
          <div class="title">${L.title}</div>
          
          <div class="top-section">
            <div style="flex:1;">
              <div style="margin-bottom:8px; font-size:12px; color:#64748b;">ID No: <b>${effPrintStudent.aRegId || effPrintStudent.id}</b></div>
              <table class="info-table">
                <tr><td class="label">${L.name}</td><td class="colon">:</td><td class="val">${isBn ? (effPrintStudent.aNameBn || effPrintStudent.aNameEn) : (effPrintStudent.aNameEn || effPrintStudent.aNameBn)}</td></tr>
                <tr><td class="label">${L.fName}</td><td class="colon">:</td><td class="val">${isBn ? (effPrintStudent.aFatherBn || effPrintStudent.aFatherEn || '-') : (effPrintStudent.aFatherEn || effPrintStudent.aFatherBn || '-')}</td></tr>
                <tr><td class="label">${L.mName}</td><td class="colon">:</td><td class="val">${isBn ? (effPrintStudent.aMotherBn || effPrintStudent.aMotherEn || '-') : (effPrintStudent.aMotherEn || effPrintStudent.aMotherBn || '-')}</td></tr>
                <tr><td class="label">${L.class}</td><td class="colon">:</td><td class="val">${effPrintStudent.aClass} ${effPrintStudent.aSection ? `(${effPrintStudent.aSection})` : ''}</td></tr>
                <tr><td class="label">${L.roll}</td><td class="colon">:</td><td class="val">${effPrintStudent.aRoll}</td></tr>
              </table>
            </div>
            
            <div style="margin-left:16px; display:flex; flex-direction:column; align-items:flex-end;">
              ${(currentStudent.photoUrl || currentStudent.imageUrl || currentStudent.profileImg || currentStudent.image || currentStudent.photo) ? `<div style="margin-bottom:8px;"><img src="${currentStudent.photoUrl || currentStudent.imageUrl || currentStudent.profileImg || currentStudent.image || currentStudent.photo}" style="height:80px; width:70px; object-fit:cover; border:2px solid #333; padding:1px;"></div>` : ''}
              <table class="grade-table-wrap">
                <tr><th>Letter Grade</th><th>Interval</th><th>Point</th></tr>
                ${gradeTableRows}
              </table>
            </div>
          </div>
          
          <table class="main-table">
            <thead>
              <tr>
                <th style="width:40px;">${L.sl}</th>
                <th>${L.sub}</th>
                <th style="width:65px;">${L.fm}</th>
                <th style="width:65px;">${L.om}</th>
                <th style="width:65px;">${L.hm}</th>
                <th style="width:80px;">${L.lg}</th>
                <th style="width:80px;">${L.gp}</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          
          <div class="footer-boxes">
             <div class="stat-box highlight-blue">
                <div class="stat-label">Total Marks</div>
                <div class="stat-val">${totalObtained}</div>
             </div>
             <div class="stat-box highlight-purple">
                <div class="stat-label">GPA</div>
                <div class="stat-val">${finalGPA} <span style="font-size:12.5px; font-weight:700; color:${!isFail && finalGrade !== 'F' ? '#15803d' : '#b91c1c'};">(${finalGrade})</span></div>
             </div>
             <div class="stat-box ${!isFail && finalGrade !== 'F' ? 'highlight-green' : 'highlight-red'}">
                <div class="stat-label">${L.remark}</div>
                <div class="stat-val" style="font-size:14px; font-weight:800; word-break:break-word;">${finalRemark}</div>
             </div>
          </div>

          <!-- Notice explicitly requested by user -->
          <div class="notice-banner">
            ⚠️ এটি অনলাইন কপি। প্রাতিষ্ঠানিক সিল ও স্বাক্ষরিত অফিশিয়াল প্রিন্ট কপির জন্য স্কুলে যোগাযোগ করুন।
          </div>

          <div class="signatures">
            <div class="sig">${L.tSig}</div>
            <div class="sig">${L.pSig}</div>
          </div>
        </div>
        <script>setTimeout(() => window.print(), 400);</script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  // =========================================
  // OFFICIAL STUDENT EXAM ROUTINE PRINT
  // =========================================
  const handlePrintStudentExamRoutine = async (routine) => {
    let currentSchool = { ...schoolInfo };
    if ((!currentSchool.schoolName && !currentSchool.schoolNameBn) && currentStudent?.schoolId) {
      try {
        const rootSnap = await getDoc(doc(db, 'schools', currentStudent.schoolId));
        if (rootSnap.exists()) currentSchool = { ...currentSchool, ...rootSnap.data() };
        const globalSnap = await getDoc(doc(db, 'schools', currentStudent.schoolId, 'settings', 'global'));
        if (globalSnap.exists()) currentSchool = { ...currentSchool, ...globalSnap.data() };
      } catch (err) {
        console.error("Error fetching school profile for student print:", err);
      }
    }

    const schoolNameBn = currentSchool?.schoolNameBn || currentSchool?.schoolName || '';
    const schoolNameEn = currentSchool?.schoolNameEn || currentSchool?.schoolName || '';
    const displaySchoolName = schoolNameBn || schoolNameEn || 'শিক্ষা প্রতিষ্ঠান';
    const schoolAddress = currentSchool?.addressBn || currentSchool?.addressEn || currentSchool?.address || '';
    const schoolPhone = currentSchool?.phone || currentSchool?.mobile || currentSchool?.contactNumber || '';
    const schoolEmail = currentSchool?.email || '';
    const schoolLogo = currentSchool?.logoUrl || currentSchool?.logo || '';
    const schoolEiin = currentSchool?.eiin || '';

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
          <td style="padding: 10px; border: 1px solid #333; text-align: center; font-weight: bold; vertical-align: middle;">${idx + 1}</td>
          <td style="padding: 10px; border: 1px solid #333; font-weight: bold; vertical-align: middle;">${s.date ? new Date(s.date).toLocaleDateString('en-GB') : '-'}</td>
          <td style="padding: 10px; border: 1px solid #333; vertical-align: middle;">${s.day || '-'}</td>
          <td style="padding: 10px; border: 1px solid #333; font-weight: bold; color: #1e3a8a; vertical-align: middle;">${subHtml}</td>
          <td style="padding: 10px; border: 1px solid #333; color: #047857; font-weight: bold; vertical-align: middle;">${timeHtml}</td>
          <td style="padding: 10px; border: 1px solid #333; text-align: center; vertical-align: middle;">${roomHtml}</td>
        </tr>
      `;
    }).join('');

    const html = `<!DOCTYPE html><html><head><title>Exam Routine - ${routine.examName}</title>
      <style>
        @page { size: A4 portrait; margin: 15mm; }
        body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; margin: 0; padding: 20px; line-height: 1.5; }
        .sheet { border: 2px solid #1e3a8a; border-radius: 10px; padding: 25px; position: relative; }
        .header-container { display: flex; align-items: center; justify-content: center; gap: 16px; border-bottom: 2px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 16px; text-align: center; }
        .header-logo { height: 70px; width: 70px; object-fit: contain; }
        .header-text { text-align: center; }
        .title { margin: 0 0 4px 0; color: #1e3a8a; font-size: 24px; font-weight: 800; text-transform: uppercase; letter-spacing: -0.5px; }
        .title-en { margin: 0 0 4px 0; color: #475569; font-size: 14px; font-weight: 600; }
        .sub { margin: 0; font-size: 13px; color: #64748b; }
        .exam-title-badge { text-align: center; font-size: 17px; font-weight: 800; color: #0369a1; margin: 12px 0 16px 0; text-decoration: underline; }
        
        .student-meta { display: flex; justify-content: space-between; background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 10px 14px; font-size: 13.5px; margin-bottom: 20px; font-weight: 600; flex-wrap: wrap; gap: 8px; }
        
        table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
        th { background: #f1f5f9; padding: 10px; border: 1px solid #333; font-weight: bold; text-align: left; }
        
        .instructions { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 12px 14px; font-size: 12px; color: #78350f; margin-bottom: 35px; white-space: pre-line; line-height: 1.5; }
        
        .footer { display: flex; justify-content: space-between; margin-top: 50px; font-size: 13px; font-weight: bold; }
        .sig { border-top: 1.5px dashed #475569; width: 180px; text-align: center; padding-top: 6px; }
        .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .watermark img { width: 100%; height: 100%; object-fit: contain; }
        .sheet { position: relative; z-index: 1; }
        @media print {
          .no-print { display: none !important; }
          body { padding: 10px; }
        }
      </style>
    </head>
    <body>
      <div class="watermark">${schoolLogo ? `<img src="${schoolLogo}" alt="Watermark" />` : ''}</div>
      <div class="no-print" style="text-align: right; margin-bottom: 15px;">
        <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 10px 24px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 14px;">🖨️ প্রিন্ট / ডাউনলোড করুন</button>
      </div>

      <div class="sheet">
        <div class="header-container">
          ${schoolLogo ? `<img src="${schoolLogo}" alt="Logo" class="header-logo" />` : ''}
          <div class="header-text">
            <h1 class="title">${displaySchoolName}</h1>
            ${schoolNameEn && schoolNameBn && schoolNameEn !== schoolNameBn ? `<div class="title-en">${schoolNameEn}</div>` : ''}
            <p class="sub">${schoolAddress}${schoolPhone ? ' | ফোন: ' + schoolPhone : ''}${schoolEmail ? ' | ইমেইল: ' + schoolEmail : ''}${schoolEiin ? ' | EIIN: ' + schoolEiin : ''}</p>
          </div>
        </div>

        <div class="exam-title-badge">পরীক্ষার সময়সূচি / Exam Routine - ${routine.examName}</div>

        <div class="student-meta">
          <div>শিক্ষার্থী: <strong>${currentStudent.aNameBn || currentStudent.aNameEn}</strong> (রোল: ${currentStudent.aRoll})</div>
          <div>শ্রেণি: <strong>${currentStudent.aClass}</strong> ${currentStudent.aSection ? `(শাখা: ${currentStudent.aSection})` : ''}</div>
          <div>শিক্ষাবর্ষ: <strong>${routine.academicYear || currentStudent.aYear || new Date().getFullYear()}</strong></div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px; text-align: center;">ক্র.</th>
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

        ${routine.instructions ? `
          <div class="instructions">
            <strong>পরীক্ষার্থীদের জন্য বিশেষ নিয়মাবলী ও নির্দেশনা:</strong><br/>
            ${routine.instructions}
          </div>
        ` : ''}

        <div class="footer">
          <div class="sig">পরীক্ষা নিয়ন্ত্রক</div>
          <div class="sig">অধ্যক্ষ / প্রধান শিক্ষক</div>
        </div>
      </div>
      <script>setTimeout(() => window.print(), 350);</script>
    </body></html>`;

    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  // =========================================
  // VIEW: LOGIN SCREEN (IF NOT LOGGED IN)
  // =========================================
  if (!currentStudent) {
    return (
      <div className={styles.loginContainer}>
        <div className={styles.loginCard}>
          <div className={styles.loginLogo}>🎓</div>
          <h1 className={styles.loginTitle}>শিক্ষার্থী ও অভিভাবক পোর্টাল</h1>
          <p className={styles.loginSubtitle}>Student & Parent Access Portal</p>

          {canInstall && (
            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
              <button className={styles.btnInstall} onClick={handleInstallApp}>
                <MdGetApp /> 📲 হোম স্ক্রিনে অ্যাপ ইনস্টল করুন
              </button>
            </div>
          )}

          {loginError && <div className={styles.loginError}>{loginError}</div>}

          <form onSubmit={handleLoginSubmit}>
            <div className={styles.formGroup}>
              <label>স্কুল আইডি / কোড (School Code) *</label>
              <input 
                type="text"
                className={styles.formControl}
                placeholder="e.g. mahinschool"
                value={loginSchoolCode}
                onChange={(e) => setLoginSchoolCode(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>মোবাইল নম্বর (Student / Guardian Mobile) *</label>
              <input 
                type="text"
                className={styles.formControl}
                placeholder="e.g. 01712345678"
                value={loginMobile}
                onChange={(e) => setLoginMobile(e.target.value)}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label>লগইন পাসওয়ার্ড (Password) *</label>
              <input 
                type="password"
                className={styles.formControl}
                placeholder="পাসওয়ার্ড লিখুন"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className={styles.btnLogin} disabled={loginLoading}>
              {loginLoading ? 'লগইন হচ্ছে...' : '🔐 পোর্টালে প্রবেশ করুন'}
            </button>
          </form>

          <div className={styles.loginHelp}>
            * প্রথমবার লগইন করতে পাসওয়ার্ড জানা না থাকলে অ্যাডমিনের দেওয়া পাসওয়ার্ড অথবা ডিফল্ট <code>123456</code> দিয়ে চেষ্টা করুন।
          </div>
        </div>
      </div>
    );
  }

  // =========================================
  // VIEW: LOGGED IN PORTAL DASHBOARD
  // =========================================
  return (
    <div className={styles.portalLayout}>
      {/* Top Navigation Bar */}
      <header className={styles.topNav}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button 
            className={styles.hamburgerBtn}
            onClick={() => setDrawerOpen(true)}
            title="সকল মেনু"
            aria-label="Open Menu"
          >
            <MdMenu size={24} />
          </button>
          <div className={styles.brand}>
            {schoolInfo?.logoUrl ? (
              <img src={schoolInfo.logoUrl} alt="Logo" className={styles.brandLogo} />
            ) : (
              <div className={styles.userPhotoPlaceholder}>🏫</div>
            )}
            <div className={styles.brandInfo}>
              <h2>{schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || schoolInfo?.schoolName || 'Mahin ERP School'}</h2>
              <span>🎓 Student Portal</span>
            </div>
          </div>
        </div>

        <div className={styles.userMenu}>
          {/* PWA Install Button on Navbar */}
          {canInstall && (
            <button className={styles.btnInstall} onClick={handleInstallApp} title="Install App">
              <MdGetApp /> 📲 অ্যাপ ইনস্টল করুন
            </button>
          )}

          <div className={styles.userBadge}>
            {currentStudent.photoUrl ? (
              <img src={currentStudent.photoUrl} alt="Student" className={styles.userPhoto} />
            ) : (
              <div className={styles.userPhotoPlaceholder}>
                {(currentStudent.aNameEn || 'S').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className={styles.userName}>{currentStudent.aNameEn || currentStudent.aNameBn}</p>
              <p className={styles.userMeta}>শ্রেণি: {currentStudent.aClass} | রোল: {currentStudent.aRoll}</p>
            </div>
          </div>
          <button className={styles.btnLogout} onClick={logoutStudent}>
            <MdLogout /> লগআউট
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className={styles.mainContainer}>

        {/* =========================================
            TAB 1: PROFILE TAB
            ========================================= */}
        {activeTab === 'profile' && (
          <div>
            <div className={styles.profileHeaderCard}>
              {currentStudent.photoUrl ? (
                <img src={currentStudent.photoUrl} alt="Photo" className={styles.profileAvatarLarge} />
              ) : (
                <div className={styles.profileAvatarPlaceholder}>
                  {(currentStudent.aNameEn || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <div className={styles.profileInfoText}>
                <h2>{currentStudent.aNameEn} {currentStudent.aNameBn ? `(${currentStudent.aNameBn})` : ''}</h2>
                <div className={styles.profileBadges}>
                  <span className={styles.profileBadge}>শ্রেণি: {currentStudent.aClass}</span>
                  <span className={styles.profileBadge}>শাখা: {currentStudent.aSection || 'A'}</span>
                  <span className={styles.profileBadge}>রোল নম্বর: {currentStudent.aRoll}</span>
                  <span className={styles.profileBadge}>আইডি: {currentStudent.aRegId}</span>
                  <span className={styles.profileBadge}>সেশন: {currentStudent.aYear || new Date().getFullYear()}</span>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <h3 className={styles.cardTitle}><MdPerson style={{ color: '#2563eb' }} /> বিস্তারিত শিক্ষার্থী তথ্য</h3>
              </div>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <label>পিতার নাম (Father's Name)</label>
                  <span>{currentStudent.aFatherEn || currentStudent.aFatherBn || '-'}</span>
                </div>
                <div className={styles.infoItem}>
                  <label>মাতার নাম (Mother's Name)</label>
                  <span>{currentStudent.aMotherEn || currentStudent.aMotherBn || '-'}</span>
                </div>
                <div className={styles.infoItem}>
                  <label>যোগাযোগ মোবাইল (Mobile)</label>
                  <span>{currentStudent.aMobile || currentStudent.guardMobile || '-'}</span>
                </div>
                <div className={styles.infoItem}>
                  <label>জন্ম তারিখ (Date of Birth)</label>
                  <span>{currentStudent.aDob || '-'}</span>
                </div>
                <div className={styles.infoItem}>
                  <label>রক্তের গ্রুপ (Blood Group)</label>
                  <span>{currentStudent.aBlood || '-'}</span>
                </div>
                <div className={styles.infoItem}>
                  <label>ধর্ম (Religion)</label>
                  <span>{currentStudent.aReligion || '-'}</span>
                </div>
                <div className={styles.infoItem} style={{ gridColumn: 'span 2' }}>
                  <label>বর্তমান ঠিকানা (Address)</label>
                  <span>{currentStudent.aAddress || currentStudent.aAddressEn || '-'}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================
            TAB 2: INVOICES & DUES TAB
            ========================================= */}
        {activeTab === 'invoices' && (
          <div>
            {/* Top Summary Stats */}
            <div className={styles.statsRow}>
              <div className={styles.statCard}>
                <div className={styles.statLabel}>এই বছরের মোট পরিশোধ</div>
                <div className={`${styles.statVal} ${styles.green}`}>৳ {duesInfo.totalPaid.toLocaleString()}</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statLabel}>মোট পরিশোধিত ইনভয়েস</div>
                <div className={styles.statVal}>{invoices.length} টি</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statLabel}>বকেয়া বেতন মাস</div>
                <div className={`${styles.statVal} ${duesInfo.unpaidTuitionMonths.length > 0 ? styles.red : styles.green}`}>
                  {duesInfo.unpaidTuitionMonths.length} মাস
                </div>
              </div>
            </div>

            {/* Dues Alert Box */}
            {(duesInfo.unpaidTuitionMonths.length > 0 || duesInfo.unpaidExams.length > 0 || !duesInfo.hasPaidAdmission) && (
              <div className={styles.dueBox}>
                <h4 className={styles.dueTitle}>⚠️ বর্তমান বকেয়া বিবরণী (Due Details)</h4>
                {duesInfo.unpaidTuitionMonths.length > 0 && (
                  <div style={{ marginBottom: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: '#881337', marginRight: '6px' }}>
                      বেতন বকেয়া মাসসমূহ:
                    </span>
                    <div className={styles.dueChips} style={{ display: 'inline-flex', marginTop: '4px' }}>
                      {duesInfo.unpaidTuitionMonths.map((m, i) => (
                        <span key={i} className={styles.dueChip}>{m}</span>
                      ))}
                    </div>
                  </div>
                )}
                {duesInfo.unpaidExams.length > 0 && (
                  <div style={{ marginBottom: '8px' }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: '#881337', marginRight: '6px' }}>
                      বকেয়া পরীক্ষা ফি:
                    </span>
                    <div className={styles.dueChips} style={{ display: 'inline-flex', marginTop: '4px' }}>
                      {duesInfo.unpaidExams.map((ex, i) => (
                        <span key={i} className={styles.dueChip}>{ex}</span>
                      ))}
                    </div>
                  </div>
                )}
                {!duesInfo.hasPaidAdmission && (
                  <div style={{ fontSize: '13px', color: '#be123c', fontWeight: '600' }}>
                    • সেশন / ভর্তি ফি এখনও অপরিশোধিত হিসেবে রেকর্ড রয়েছে।
                  </div>
                )}
                <div style={{ marginTop: '12px' }}>
                  <button 
                    className={styles.btnAction} 
                    style={{ background: '#f59e0b', color: '#1e293b', fontWeight: 800, padding: '8px 16px', display: 'inline-flex', alignItems: 'center', gap: '6px' }} 
                    onClick={() => { setPaymentModalInvoice(null); setShowPaymentModal(true); }}
                  >
                    <MdPayment size={18} /> 💳 অনলাইনে ফি পরিশোধ করুন / নির্দেশিকা
                  </button>
                </div>
              </div>
            )}

            {/* Invoices List Table */}
            <div className={styles.card}>
              <div className={styles.cardHeader} style={{ flexWrap: 'wrap', gap: '10px' }}>
                <h3 className={styles.cardTitle}>
                  <MdOutlineReceiptLong style={{ color: '#2563eb' }} /> পরিশোধিত ইনভয়েস তালিকা
                </h3>
                <button 
                  className={styles.btnAction} 
                  style={{ background: '#f8fafc', color: '#2563eb', border: '1.5px solid #2563eb', fontWeight: 700, padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }} 
                  onClick={() => { setPaymentModalInvoice(null); setShowPaymentModal(true); }}
                >
                  <MdPayment size={16} /> 💳 ফি পরিশোধের নিয়মাবলী
                </button>
              </div>

              {invoicesLoading ? (
                <p>লোড হচ্ছে...</p>
              ) : invoices.length === 0 ? (
                <div className={styles.emptyBox}>
                  <div className={styles.emptyIcon}>💳</div>
                  <p>এই শিক্ষার্থীর কোনো ইনভয়েস পাওয়া যায়নি।</p>
                </div>
              ) : (
                <div className={styles.tableWrapper}>
                  <table className={styles.portalTable}>
                    <thead>
                      <tr>
                        <th>ইনভয়েস নং</th>
                        <th>তারিখ</th>
                        <th>মাস / বিবরণ</th>
                        <th>ফি উপাদানসমূহ</th>
                        <th>মোট টাকা</th>
                        <th style={{ textAlign: 'center' }}>স্ট্যাটাস</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map(inv => (
                        <tr key={inv.id}>
                          <td><strong>#{inv.invoiceId}</strong></td>
                          <td>{inv.date}</td>
                          <td>{inv.month} {inv.year}</td>
                          <td>
                            {inv.details && Object.entries(inv.details)
                              .filter(([k, v]) => Number(v) > 0 && k !== 'ExamName')
                              .map(([k, v]) => `${k}: ৳${v}`).join(', ') || 'ফি'}
                          </td>
                          <td style={{ fontWeight: '700', color: '#16a34a' }}>৳ {inv.totalAmount}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ 
                              display: 'inline-flex', 
                              alignItems: 'center', 
                              gap: '4px', 
                              background: '#dcfce7', 
                              color: '#15803d', 
                              padding: '5px 12px', 
                              borderRadius: '20px', 
                              fontSize: '12px', 
                              fontWeight: 700 
                            }}>
                              ✓ পরিশোধিত
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Office Notice for Invoice Print Copy */}
                  <div className={styles.officeNoticeBox} style={{ marginTop: '16px' }}>
                    <div className={styles.officeNoticeIcon}>🏛️</div>
                    <div className={styles.officeNoticeText}>
                      <h4>অফিসিয়াল মানি রিসিট ও প্রিন্ট কপি</h4>
                      <p>ইনভয়েসের অফিসিয়াল সিলযুক্ত প্রিন্ট বা রসিদ কপির জন্য অনুগ্রহ করে সরাসরি বিদ্যালয় অফিসে যোগাযোগ করুন।</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================
            TAB 3: HOMEWORK TAB
            ========================================= */}
        {activeTab === 'homework' && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <MdMenuBook style={{ color: '#2563eb' }} /> শ্রেণির হোমওয়ার্ক ও ডায়রি
              </h3>
            </div>

            {/* Date Switcher: Today, Yesterday, 2 Days Ago, Custom */}
            <div className={styles.dateSwitcher}>
              <button 
                className={`${styles.dateBtn} ${selectedHwDate === todayIso ? styles.active : ''}`}
                onClick={() => setSelectedHwDate(todayIso)}
              >
                📅 আজকের হোমওয়ার্ক
              </button>
              <button 
                className={`${styles.dateBtn} ${selectedHwDate === yesterdayIso ? styles.active : ''}`}
                onClick={() => setSelectedHwDate(yesterdayIso)}
              >
                📅 গতকালের ({yesterdayIso})
              </button>
              <button 
                className={`${styles.dateBtn} ${selectedHwDate === twoDaysAgoIso ? styles.active : ''}`}
                onClick={() => setSelectedHwDate(twoDaysAgoIso)}
              >
                📅 ২ দিন আগের ({twoDaysAgoIso})
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' }}>
                <span style={{ fontSize: '13px', color: '#64748b' }}>অন্য তারিখ:</span>
                <input 
                  type="date" 
                  className={styles.datePickerControl}
                  value={selectedHwDate}
                  onChange={(e) => setSelectedHwDate(e.target.value)}
                />
              </div>
            </div>

            {/* Homework Display */}
            {hwLoading ? (
              <p>হোমওয়ার্ক লোড হচ্ছে...</p>
            ) : Object.keys(homeworkData).length === 0 ? (
              <div className={styles.emptyBox}>
                <div className={styles.emptyIcon}>📖</div>
                <h4>{selectedHwDate} তারিখে কোনো হোমওয়ার্ক এন্ট্রি নেই</h4>
                <p>শিক্ষক এখনও এই তারিখের জন্য হোমওয়ার্ক প্রদান করেননি।</p>
              </div>
            ) : (
              <div className={styles.hwGrid}>
                {Object.entries(homeworkData).map(([subject, task], idx) => (
                  <div key={idx} className={styles.hwCard}>
                    <h4 className={styles.hwSubject}>📚 {subject}</h4>
                    <div className={styles.hwTask}>{task || 'কোনো কাজ নেই'}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =========================================
            TAB 4: NOTICE BOARD TAB
            ========================================= */}
        {activeTab === 'notices' && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <MdNotificationsActive style={{ color: '#2563eb' }} /> নোটিশ বোর্ড
              </h3>
            </div>

            {noticesLoading ? (
              <p>নোটিশ লোড হচ্ছে...</p>
            ) : notices.length === 0 ? (
              <div className={styles.emptyBox}>
                <div className={styles.emptyIcon}>📢</div>
                <p>বর্তমানে কোনো সার্বজনীন নোটিশ নেই।</p>
              </div>
            ) : (
              notices.map(n => (
                <div key={n.id} className={styles.noticeCard}>
                  <div className={styles.noticeHeader}>
                    <h4 className={styles.noticeTitle}>{n.title}</h4>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span className={styles.dueChip} style={{ background: '#eff6ff', color: '#1e40af', borderColor: '#bfdbfe' }}>
                        {n.category || 'সাধারণ'}
                      </span>
                      <span style={{ fontSize: '12px', color: '#64748b' }}>📅 {n.date || 'আজকে'}</span>
                    </div>
                  </div>
                  <div className={styles.noticeContent}>{n.content}</div>
                </div>
              ))
            )}
          </div>
        )}

        {/* =========================================
            TAB 5: EXAM RESULTS TAB
            ========================================= */}
        {activeTab === 'results' && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <MdAssignment style={{ color: '#2563eb' }} /> পরীক্ষার ফলাফল ও মার্কশীট
              </h3>
              
              {/* Year & Exam Selection Dropdowns */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {resultYearsList.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: '600' }}>শিক্ষাবর্ষ:</label>
                    <select
                      className={styles.formControl}
                      style={{ width: 'auto' }}
                      value={selectedResultYear}
                      onChange={(e) => setSelectedResultYear(e.target.value)}
                    >
                      {resultYearsList.map((yr) => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>
                )}
                {examsList.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: '600' }}>পরীক্ষা:</label>
                    <select 
                      className={styles.formControl}
                      style={{ width: 'auto' }}
                      value={selectedExam}
                      onChange={(e) => setSelectedExam(e.target.value)}
                    >
                      {examsList.map((ex, i) => (
                        <option key={i} value={ex.nameEn || ex.name}>{ex.nameEn || ex.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {resultsLoading ? (
              <p style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>⏳ পরীক্ষার ফলাফল ও মেধা তালিকা প্রস্তুত হচ্ছে...</p>
            ) : (!classResultData || classResultData.subjectRows.every(r => r.obtained === null)) ? (
              <div className={styles.emptyBox}>
                <div className={styles.emptyIcon}>📊</div>
                <h4>{selectedExam || 'পরীক্ষার'} ফলাফল এখনও এন্ট্রি করা হয়নি</h4>
                <p>স্কুল কর্তৃপক্ষ নম্বর আপলোড করলে এখানে বিস্তারিত ফলাফল দেখতে পাবেন।</p>
              </div>
            ) : (
              <div>
                {/* Summary Cards */}
                <div className={styles.resultSummaryCard}>
                  <div className={styles.resultSummaryItem}>
                    <h4>সর্বমোট নম্বর</h4>
                    <span>{classResultData.totalMarks} / {classResultData.totalFullMarks}</span>
                  </div>
                  <div className={styles.resultSummaryItem}>
                    <h4>প্রাপ্ত জিপিএ (GPA)</h4>
                    <span style={{ color: classResultData.failCount > 0 ? '#dc2626' : '#16a34a' }}>
                      {classResultData.finalGPA.toFixed(2)}
                    </span>
                  </div>
                  <div className={styles.resultSummaryItem}>
                    <h4>ফলাফল গ্রেড</h4>
                    <span style={{ color: classResultData.failCount > 0 ? '#dc2626' : '#16a34a' }}>
                      {classResultData.finalGrade}
                    </span>
                  </div>
                  <div className={styles.resultSummaryItem}>
                    <h4>মেধা স্থান (Merit)</h4>
                    <span style={{ color: classResultData.rank ? '#2563eb' : '#dc2626' }}>
                      {classResultData.rank ? getBanglaRank(classResultData.rank) : (classResultData.failCount > 0 ? '— (অকৃতকার্য)' : '—')}
                    </span>
                  </div>
                  <div className={styles.resultSummaryItem}>
                    <h4>ফলাফল স্ট্যাটাস</h4>
                    <span style={{ color: classResultData.failCount > 0 ? '#dc2626' : '#16a34a' }}>
                      {classResultData.failCount > 0 ? 'FAILED' : 'PASSED'}
                    </span>
                  </div>
                </div>

                {/* Marks Table (Sub-exam breakdown if configured, or clean total display) */}
                <div className={styles.tableWrapper}>
                  {(() => {
                    const validComps = classResultData.validComponents || [];
                    const hasComponentsMode = validComps.length > 0;
                    const hasAnyMain = classResultData.subjectRows.some(r => r.mainFull > 0 || r.mainObtained !== null);

                    return (
                      <table className={styles.portalTable}>
                        <thead>
                          <tr>
                            <th style={{ width: '45px', textAlign: 'center' }}>নং</th>
                            <th>বিষয়ের নাম</th>
                            {hasComponentsMode && validComps.map(c => (
                              <th key={c} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                                {c}
                              </th>
                            ))}
                            {hasComponentsMode && hasAnyMain && (
                              <th style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                                মূল পরীক্ষা
                              </th>
                            )}
                            <th style={{ width: '90px', textAlign: 'center' }}>পূর্ণমান</th>
                            <th style={{ width: '100px', textAlign: 'center' }}>প্রাপ্ত নম্বর</th>
                            <th style={{ width: '85px', textAlign: 'center' }}>গ্রেড</th>
                            <th style={{ width: '85px', textAlign: 'center' }}>পয়েন্ট (GP)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {classResultData.subjectRows.filter(r => r.obtained !== null).map((row, idx) => (
                            <tr key={idx}>
                              <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{idx + 1}</td>
                              <td>
                                <strong>{row.name}</strong>
                                {row.isFourth && (
                                  <span style={{ fontSize: '11px', color: '#7c3aed', marginLeft: '6px', fontWeight: 'bold', background: '#ede9fe', padding: '2px 7px', borderRadius: '4px' }}>
                                    ৪র্থ বিষয়
                                  </span>
                                )}
                                {!hasComponentsMode && (row.writtenMarks !== null || row.vivaMarks !== null || row.practicalMarks !== null) && (
                                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                    {row.writtenMarks !== null && <span>লিখিত: {row.writtenMarks}</span>}
                                    {row.vivaMarks !== null && <span>মৌখিক: {row.vivaMarks}</span>}
                                    {row.practicalMarks !== null && <span>ব্যবহারিক: {row.practicalMarks}</span>}
                                  </div>
                                )}
                              </td>

                              {hasComponentsMode && validComps.map(c => {
                                const cInfo = row.compMarks?.[c];
                                const mark = cInfo?.mark;
                                const full = cInfo?.full;
                                return (
                                  <td key={c} style={{ textAlign: 'center' }}>
                                    {full > 0 ? (
                                      <span>
                                        <strong style={{ color: mark !== null ? '#0f172a' : '#94a3b8' }}>
                                          {mark !== null ? mark : '-'}
                                        </strong>
                                        <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '2px' }}>/{full}</span>
                                      </span>
                                    ) : (
                                      <span style={{ color: '#94a3b8' }}>{mark !== null ? mark : '-'}</span>
                                    )}
                                  </td>
                                );
                              })}

                              {hasComponentsMode && hasAnyMain && (
                                <td style={{ textAlign: 'center' }}>
                                  {row.mainFull > 0 ? (
                                    <span>
                                      <strong>{row.mainObtained !== null ? row.mainObtained : '-'}</strong>
                                      <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '2px' }}>/{row.mainFull}</span>
                                    </span>
                                  ) : (
                                    <span style={{ color: '#cbd5e1' }}>-</span>
                                  )}
                                </td>
                              )}

                              <td style={{ textAlign: 'center' }}>{row.full}</td>
                              <td style={{ textAlign: 'center', fontWeight: '700', color: row.grade === 'F' ? '#dc2626' : '#0f766e', fontSize: '15px' }}>
                                {row.obtained}
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <span className={styles.badge} style={{ background: row.grade === 'F' ? '#fee2e2' : '#dcfce7', color: row.grade === 'F' ? '#991b1b' : '#166534' }}>
                                  {row.grade}
                                </span>
                              </td>
                              <td style={{ textAlign: 'center', fontWeight: '700' }}>
                                {row.gp.toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    );
                  })()}
                </div>

                {/* Office Notice (প্রিন্ট বা ডাউনলোড অপশন বাদ দিয়ে অফিসিয়াল নির্দেশিকা) */}
                <div className={styles.officeNoticeBox}>
                  <div className={styles.officeNoticeIcon}>🏛️</div>
                  <div className={styles.officeNoticeText}>
                    <h4>অফিসিয়াল মার্কশীট ও প্রশংসাপত্র</h4>
                    <p>মার্কশীট প্রিন্ট কপির জন্য অনুগ্রহ করে সরাসরি স্কুল অফিসে যোগাযোগ করুন।</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================
            TAB 6: INBOX TAB
            ========================================= */}
        {activeTab === 'inbox' && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <MdMail style={{ color: '#2563eb' }} /> ব্যক্তিগত বার্তা (Inbox)
              </h3>
            </div>

            {messagesLoading ? (
              <p>বার্তা লোড হচ্ছে...</p>
            ) : messages.length === 0 ? (
              <div className={styles.emptyBox}>
                <div className={styles.emptyIcon}>✉️</div>
                <h4>আপনার ইনবক্সে কোনো বার্তা নেই</h4>
                <p>স্কুল কর্তৃপক্ষ কোনো ব্যক্তিগত নোটিশ বা মেসেজ দিলে এখানে দেখতে পাবেন।</p>
              </div>
            ) : (
              messages.map(m => (
                <div key={m.id} className={`${styles.inboxItem} ${!m.read ? styles.unread : ''}`}>
                  <div className={styles.inboxHeader}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={styles.inboxSubject}>{m.title}</span>
                      {!m.read && <span className={styles.unreadDot}></span>}
                    </div>
                    <span className={styles.inboxDate}>{m.date}</span>
                  </div>
                  <div className={styles.inboxBody}>{m.message}</div>
                  {!m.read && (
                    <div style={{ textAlign: 'right', marginTop: '8px' }}>
                      <button 
                        className={styles.btnAction}
                        onClick={() => handleMarkMessageRead(m.id)}
                      >
                        পড়া হয়েছে চিহ্নিত করুন
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* =========================================
            TAB 7: SETTINGS & PASSWORD CHANGE TAB
            ========================================= */}
        {activeTab === 'settings' && (
          <div className={styles.card} style={{ maxWidth: '500px', margin: '0 auto' }}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>
                <MdLock style={{ color: '#2563eb' }} /> পাসওয়ার্ড পরিবর্তন করুন
              </h3>
            </div>

            {passMsg.text && (
              <div className={passMsg.type === 'success' ? styles.badgeAll : styles.loginError} style={{ padding: '12px', marginBottom: '16px', borderRadius: '8px' }}>
                {passMsg.text}
              </div>
            )}

            <form onSubmit={handleChangePasswordSubmit}>
              <div className={styles.formGroup}>
                <label>বর্তমান পাসওয়ার্ড (Current Password) *</label>
                <input 
                  type="password"
                  className={styles.formControl}
                  placeholder="বর্তমান পাসওয়ার্ড দিন"
                  value={currentPassInput}
                  onChange={(e) => setCurrentPassInput(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>নতুন পাসওয়ার্ড (New Password) *</label>
                <input 
                  type="password"
                  className={styles.formControl}
                  placeholder="কমপক্ষে ৪ অক্ষরের নতুন পাসওয়ার্ড"
                  value={newPassInput}
                  onChange={(e) => setNewPassInput(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>নতুন পাসওয়ার্ড নিশ্চিত করুন (Confirm Password) *</label>
                <input 
                  type="password"
                  className={styles.formControl}
                  placeholder="পুনরায় নতুন পাসওয়ার্ড লিখুন"
                  value={confirmPassInput}
                  onChange={(e) => setConfirmPassInput(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className={styles.btnLogin} disabled={passLoading}>
                {passLoading ? 'সংরক্ষণ হচ্ছে...' : '💾 পাসওয়ার্ড সংরক্ষণ করুন'}
              </button>
            </form>
          </div>
        )}

        {/* =========================================
            TAB: ATTENDANCE CALENDAR
            ========================================= */}
        {activeTab === 'attendance' && (
          <div className={styles.card}>
            <div className={styles.attendanceHeader}>
              <h3 className={styles.cardTitle} style={{ margin: 0 }}>
                <MdCalendarToday style={{ color: '#2563eb' }} /> ডিজিটাল হাজিরা ক্যালেন্ডার
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>মাস নির্বাচন:</label>
                <input 
                  type="month" 
                  className={styles.monthSelect}
                  value={selectedAttendanceMonth}
                  onChange={(e) => setSelectedAttendanceMonth(e.target.value)}
                />
              </div>
            </div>

            {/* Attendance Summary Cards with Holiday Count */}
            {(() => {
              const [yearStr, monthStr] = selectedAttendanceMonth.split('-');
              const year = parseInt(yearStr, 10);
              const month = parseInt(monthStr, 10);
              const totalDaysInMonth = new Date(year, month, 0).getDate();

              // Calculate total holidays in this month (Fridays + Academic Calendar holidays)
              let holidayCount = 0;
              for (let d = 1; d <= totalDaysInMonth; d++) {
                const dayOfWeek = new Date(year, month - 1, d).getDay();
                const dStr = String(d).padStart(2, '0');
                const dIso = `${yearStr}-${monthStr}-${dStr}`;
                const isFri = dayOfWeek === 5;
                const isAcadHoliday = (academicSettings?.calendarEvents || []).some(
                  e => e.date === dIso && (e.type === 'Holiday' || e.type === 'ছুটি' || !e.type)
                );
                if (isFri || isAcadHoliday) holidayCount++;
              }

              return (
                <div className={styles.attSummaryGrid}>
                  <div className={`${styles.attSummaryCard} ${styles.attCardTotal}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#0284c7' }}>{totalDaysInMonth}</div>
                    <div className={styles.attSummaryLabel}>মাসের মোট দিন</div>
                  </div>
                  <div className={`${styles.attSummaryCard} ${styles.attCardPresent}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#16a34a' }}>
                      {attendanceSummary.present} <span style={{ fontSize: '13px', fontWeight: 600 }}>({attendanceSummary.percent}%)</span>
                    </div>
                    <div className={styles.attSummaryLabel}>উপস্থিত দিন</div>
                  </div>
                  <div className={`${styles.attSummaryCard} ${styles.attCardAbsent}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#dc2626' }}>{attendanceSummary.absent}</div>
                    <div className={styles.attSummaryLabel}>অনুপস্থিত দিন</div>
                  </div>
                  <div className={`${styles.attSummaryCard} ${styles.attCardHoliday}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#e11d48' }}>{holidayCount}</div>
                    <div className={styles.attSummaryLabel}>মোট ছুটি (Holidays)</div>
                  </div>
                  <div className={`${styles.attSummaryCard} ${styles.attCardLate}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#d97706' }}>{attendanceSummary.late}</div>
                    <div className={styles.attSummaryLabel}>দেরি (Late)</div>
                  </div>
                  <div className={`${styles.attSummaryCard} ${styles.attCardLeave}`}>
                    <div className={styles.attSummaryVal} style={{ color: '#7c3aed' }}>{attendanceSummary.leave}</div>
                    <div className={styles.attSummaryLabel}>আবেদন ছুটি (Leave)</div>
                  </div>
                </div>
              );
            })()}

            {/* Monthly Calendar Grid */}
            {attendanceLoading ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                ⏳ হাজিরা তথ্য লোড হচ্ছে...
              </div>
            ) : (
              <div>
                {(() => {
                  const [yearStr, monthStr] = selectedAttendanceMonth.split('-');
                  const year = parseInt(yearStr, 10);
                  const month = parseInt(monthStr, 10);
                  const totalDays = new Date(year, month, 0).getDate();
                  const firstDayIndex = new Date(year, month - 1, 1).getDay(); // 0 = Sun, 6 = Sat

                  const dayNames = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
                  const emptyPrefixSlots = Array.from({ length: firstDayIndex });
                  const daysArray = Array.from({ length: totalDays }, (_, i) => i + 1);

                  return (
                    <div>
                      <div className={styles.calendarGrid}>
                        {dayNames.map((d, i) => (
                          <div 
                            key={i} 
                            className={`${styles.calendarDayHeader} ${i === 5 ? styles.calendarDayHeaderFriday : ''}`}
                          >
                            {d}
                          </div>
                        ))}

                        {emptyPrefixSlots.map((_, i) => (
                          <div key={`empty-${i}`} style={{ background: 'transparent' }} />
                        ))}

                        {daysArray.map((dayNum) => {
                          const dayStr = String(dayNum).padStart(2, '0');
                          const dateIso = `${yearStr}-${monthStr}-${dayStr}`;
                          const dayOfWeek = new Date(year, month - 1, dayNum).getDay();
                          const isFriday = dayOfWeek === 5;
                          const isToday = dateIso === todayIso;

                          // Admin Academic Calendar holiday / event check
                          const academicHoliday = (academicSettings?.calendarEvents || []).find(e => 
                            e.date === dateIso && (e.type === 'Holiday' || e.type === 'ছুটি' || !e.type)
                          );
                          const academicEvent = !academicHoliday && (academicSettings?.calendarEvents || []).find(e => e.date === dateIso);

                          const isHoliday = isFriday || !!academicHoliday;
                          const holidayLabel = academicHoliday ? academicHoliday.title : (isFriday ? 'সাপ্তাহিক ছুটি' : '');

                          const status = attendanceRecords[dateIso];

                          // Determine cell CSS class
                          let cellClass = styles.calendarDayCell;
                          if (isHoliday) {
                            cellClass += ` ${styles.cellHoliday}`;
                          } else if (status === 'Present') {
                            cellClass += ` ${styles.cellPresent}`;
                          } else if (status === 'Absent') {
                            cellClass += ` ${styles.cellAbsent}`;
                          } else if (status === 'Late') {
                            cellClass += ` ${styles.cellLate}`;
                          } else if (status === 'Leave') {
                            cellClass += ` ${styles.cellLeave}`;
                          }

                          if (isToday) {
                            cellClass += ` ${styles.cellToday}`;
                          }

                          return (
                            <div key={dateIso} className={cellClass}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span className={styles.calendarDayNumber}>
                                  {dayNum}
                                </span>
                                {isToday && (
                                  <span style={{ fontSize: '9px', fontWeight: 800, background: '#2563eb', color: 'white', padding: '1px 5px', borderRadius: '4px' }}>
                                    আজ
                                  </span>
                                )}
                              </div>

                              {isHoliday ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                  <span className={styles.holidayBadge} title={holidayLabel}>
                                    🏖️ {holidayLabel}
                                  </span>
                                  {status && (
                                    <span className={`${styles.calendarDayStatus} ${
                                      status === 'Present' ? styles.statusPresent :
                                      status === 'Absent' ? styles.statusAbsent :
                                      status === 'Late' ? styles.statusLate :
                                      status === 'Leave' ? styles.statusLeave : ''
                                    }`}>
                                      {status === 'Present' ? '✓ উপস্থিত' : status === 'Absent' ? '✕ অনুপস্থিত' : status === 'Late' ? '⏱️ লেট' : '📝 ছুটি'}
                                    </span>
                                  )}
                                </div>
                              ) : status ? (
                                <span className={`${styles.calendarDayStatus} ${
                                  status === 'Present' ? styles.statusPresent :
                                  status === 'Absent' ? styles.statusAbsent :
                                  status === 'Late' ? styles.statusLate :
                                  status === 'Leave' ? styles.statusLeave : ''
                                }`}>
                                  {status === 'Present' ? '✓ উপস্থিত' : status === 'Absent' ? '✕ অনুপস্থিত' : status === 'Late' ? '⏱️ লেট' : status === 'Leave' ? '📝 ছুটি' : status}
                                </span>
                              ) : academicEvent ? (
                                <span style={{ fontSize: '10px', color: '#0369a1', background: '#e0f2fe', padding: '2px 4px', borderRadius: '4px', textAlign: 'center', lineHeight: 1.2 }}>
                                  📌 {academicEvent.title}
                                </span>
                              ) : (
                                <span style={{ fontSize: '10px', color: '#cbd5e1', textAlign: 'center' }}>-</span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Legend */}
                      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginTop: '22px', fontSize: '12px', justifyContent: 'center', background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '14px', height: '14px', borderRadius: '4px', background: '#fff1f2', border: '1.5px solid #fecdd3' }}></span>
                          <strong>🏖️ ছুটি (শুক্রবার ও ক্যালেন্ডার ছুটি)</strong>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '14px', height: '14px', borderRadius: '4px', background: '#f0fdf4', border: '1.5px solid #bbf7d0' }}></span>
                          <strong>✓ উপস্থিত (Present)</strong>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '14px', height: '14px', borderRadius: '4px', background: '#fef2f2', border: '1.5px solid #fecaca' }}></span>
                          <strong>✕ অনুপস্থিত (Absent)</strong>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '14px', height: '14px', borderRadius: '4px', background: '#fffbeb', border: '1.5px solid #fde68a' }}></span>
                          <strong>⏱️ লেট (Late)</strong>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span style={{ width: '14px', height: '14px', borderRadius: '4px', background: '#f5f3ff', border: '1.5px solid #ddd6fe' }}></span>
                          <strong>📝 ছুটি (Leave)</strong>
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* =========================================
            TAB: CLASS & EXAM ROUTINE
            ========================================= */}
        {activeTab === 'routine' && (
          <div className={styles.card}>
            <div className={styles.cardHeader} style={{ flexWrap: 'wrap', gap: '10px' }}>
              <h3 className={styles.cardTitle}>
                <MdSchedule style={{ color: '#2563eb' }} /> ক্লাস রুটিন ও পরীক্ষার সময়সূচি
              </h3>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button 
                  className={`${styles.routineTabBtn} ${activeRoutineType === 'class' ? styles.routineTabBtnActive : ''}`}
                  onClick={() => setActiveRoutineType('class')}
                >
                  🕒 ক্লাস রুটিন
                </button>
                <button 
                  className={`${styles.routineTabBtn} ${activeRoutineType === 'exam' ? styles.routineTabBtnActive : ''}`}
                  onClick={() => setActiveRoutineType('exam')}
                >
                  📝 পরীক্ষার তালিকা ও সূচি
                </button>
              </div>
            </div>

            {activeRoutineType === 'class' ? (
              <div>
                {(() => {
                  const days = [
                    { key: 'Saturday', bn: 'শনিবার' },
                    { key: 'Sunday', bn: 'রবিবার' },
                    { key: 'Monday', bn: 'সোমবার' },
                    { key: 'Tuesday', bn: 'মঙ্গলবার' },
                    { key: 'Wednesday', bn: 'বুধবার' },
                    { key: 'Thursday', bn: 'বৃহস্পতিবার' },
                    { key: 'Friday', bn: 'শুক্রবার (ছুটি)' }
                  ];

                  const routinesList = academicSettings?.routines || [];
                  const myClassRoutines = routinesList.filter(r => 
                    r.class === currentStudent.aClass && 
                    (!r.section || r.section === currentStudent.aSection || r.section === 'All' || !currentStudent.aSection)
                  );

                  const currentDayRoutine = myClassRoutines.find(r => r.day === selectedRoutineDay);
                  const periods = currentDayRoutine?.periods || [];

                  return (
                    <div>
                      <div className={styles.routineTabs}>
                        {days.map(d => (
                          <button 
                            key={d.key}
                            className={`${styles.routineTabBtn} ${selectedRoutineDay === d.key ? styles.routineTabBtnActive : ''}`}
                            onClick={() => setSelectedRoutineDay(d.key)}
                          >
                            {d.bn}
                          </button>
                        ))}
                      </div>

                      {selectedRoutineDay === 'Friday' ? (
                        <div className={styles.emptyBox}>
                          <div className={styles.emptyIcon}>🕌</div>
                          <p>শুক্রবার সাপ্তাহিক সাধারণ ছুটি।</p>
                        </div>
                      ) : periods.length === 0 ? (
                        <div className={styles.emptyBox}>
                          <div className={styles.emptyIcon}>📅</div>
                          <p>{selectedRoutineDay}-এর জন্য এই শ্রেণির কোনো রুটিন সংরক্ষিত নেই।</p>
                        </div>
                      ) : (
                        <div className={styles.periodTimeline}>
                          {periods.map((p, idx) => (
                            <div key={idx} className={styles.periodCard}>
                              <div>
                                <span className={styles.periodTime}>⏰ {p.time || `পিরিয়ড ${idx + 1}`}</span>
                                <div className={styles.periodSubject} style={{ marginTop: '6px' }}>{p.subject || 'সাধারণ পাঠ'}</div>
                              </div>
                              <div className={styles.periodTeacher}>
                                👨‍🏫 {p.teacher ? `শিক্ষক: ${p.teacher}` : 'শিক্ষক নির্ধারিত নেই'}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div>
                <div style={{ marginBottom: '16px', color: '#64748b', fontSize: '13px' }}>
                  চলতি শিক্ষাবর্ষের অনুমোদিত পরীক্ষার সময়সূচি ও রুটিন (Exam Routine):
                </div>

                {(() => {
                  const allExamRoutines = academicSettings?.examRoutines || [];
                  const rawMyRoutines = allExamRoutines.filter(r => 
                    r.className === currentStudent.aClass &&
                    (!r.section || r.section === 'All' || r.section === currentStudent.aSection || !currentStudent.aSection)
                  );

                  const mainCount = rawMyRoutines.filter(r => r.examCategory !== 'sub' && (!r.subExamName || r.subExamName === 'main')).length;
                  const subCount = rawMyRoutines.filter(r => r.examCategory === 'sub' || (r.subExamName && r.subExamName !== 'main')).length;

                  let filteredRoutines = rawMyRoutines;
                  if (examRoutineFilter === 'main') {
                    filteredRoutines = rawMyRoutines.filter(r => r.examCategory !== 'sub' && (!r.subExamName || r.subExamName === 'main'));
                  } else if (examRoutineFilter === 'sub') {
                    filteredRoutines = rawMyRoutines.filter(r => r.examCategory === 'sub' || (r.subExamName && r.subExamName !== 'main'));
                  }

                  if (rawMyRoutines.length > 0) {
                    return (
                      <div>
                        {/* Routine Filter Pills */}
                        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
                          <button
                            onClick={() => setExamRoutineFilter('all')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: '8px',
                              border: 'none',
                              fontSize: '13px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: examRoutineFilter === 'all' ? '#1e3a8a' : '#f1f5f9',
                              color: examRoutineFilter === 'all' ? '#ffffff' : '#475569',
                              boxShadow: examRoutineFilter === 'all' ? '0 2px 8px rgba(30, 58, 138, 0.25)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            📋 সকল রুটিন ({rawMyRoutines.length})
                          </button>
                          <button
                            onClick={() => setExamRoutineFilter('main')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: '8px',
                              border: 'none',
                              fontSize: '13px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: examRoutineFilter === 'main' ? '#1e3a8a' : '#f1f5f9',
                              color: examRoutineFilter === 'main' ? '#ffffff' : '#475569',
                              boxShadow: examRoutineFilter === 'main' ? '0 2px 8px rgba(30, 58, 138, 0.25)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            📌 মূল পরীক্ষা ({mainCount})
                          </button>
                          <button
                            onClick={() => setExamRoutineFilter('sub')}
                            style={{
                              padding: '8px 16px',
                              borderRadius: '8px',
                              border: 'none',
                              fontSize: '13px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: examRoutineFilter === 'sub' ? '#1e3a8a' : '#f1f5f9',
                              color: examRoutineFilter === 'sub' ? '#ffffff' : '#475569',
                              boxShadow: examRoutineFilter === 'sub' ? '0 2px 8px rgba(30, 58, 138, 0.25)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            📝 উপ-পরীক্ষা / CT ({subCount})
                          </button>
                        </div>

                        {filteredRoutines.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '30px', background: '#f8fafc', borderRadius: '12px', color: '#64748b', border: '1px dashed #cbd5e1' }}>
                            এই ফিল্টারে কোনো পরীক্ষার রুটিন পাওয়া যায়নি।
                          </div>
                        ) : (
                          filteredRoutines.map((routine) => {
                            const isSub = routine.examCategory === 'sub' || (routine.subExamName && routine.subExamName !== 'main');
                            return (
                              <div key={routine.id} className={styles.examRoutineCard}>
                                <div className={styles.examRoutineHeader}>
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                      <h4 className={styles.examRoutineTitle}>
                                        📝 {routine.examName}
                                      </h4>
                                      {isSub ? (
                                        <span style={{ background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a', fontSize: '11px', padding: '2px 8px', borderRadius: '4px', fontWeight: 800 }}>
                                          📝 উপ-পরীক্ষা (Sub-exam)
                                        </span>
                                      ) : (
                                        <span style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', fontSize: '11px', padding: '2px 8px', borderRadius: '4px', fontWeight: 800 }}>
                                          📌 মূল টার্ম পরীক্ষা
                                        </span>
                                      )}
                                    </div>
                                    <div className={styles.examRoutineMeta}>
                                      <span className={styles.examRoutineMetaTag}>শ্রেণি: {routine.className}</span>
                                      <span className={styles.examRoutineMetaTag}>শাখা: {routine.section || 'সকল শাখা'}</span>
                                      <span className={styles.examRoutineMetaTag}>শিক্ষাবর্ষ: {routine.academicYear || currentStudent.aYear || new Date().getFullYear()}</span>
                                    </div>
                                  </div>
                                  <button 
                                    onClick={() => handlePrintStudentExamRoutine(routine)}
                                    style={{ background: 'white', color: '#1e3a8a', border: 'none', padding: '8px 18px', borderRadius: '6px', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
                                  >
                                    🖨️ রুটিন প্রিন্ট করুন
                                  </button>
                                </div>

                                <div style={{ overflowX: 'auto' }}>
                                  <table className={styles.examTable}>
                                    <thead>
                                      <tr>
                                        <th style={{ width: '45px', textAlign: 'center' }}>ক্র.</th>
                                        <th>তারিখ ও বার (Date & Day)</th>
                                        <th>বিষয় (Subject)</th>
                                        <th>সময় (Time)</th>
                                        <th style={{ textAlign: 'center' }}>কক্ষ/হল (Room)</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(routine.schedules || []).map((s, sIdx) => {
                                        const subjects = (s.subject || '').split('\n').map(x => x.trim()).filter(Boolean);
                                        const times = (s.time || '').split('\n').map(x => x.trim()).filter(Boolean);
                                        const rooms = (s.room || '').split('\n').map(x => x.trim()).filter(Boolean);

                                        return (
                                          <tr key={s.id || sIdx}>
                                            <td style={{ textAlign: 'center', fontWeight: 800, color: '#64748b', verticalAlign: 'middle' }}>{sIdx + 1}</td>
                                            <td style={{ verticalAlign: 'middle' }}>
                                              <div className={styles.examDateBadge}>
                                                {s.date ? new Date(s.date).toLocaleDateString('en-GB') : '-'}
                                              </div>
                                              <div className={styles.examDayBadge}>{s.day || '-'}</div>
                                            </td>
                                            <td style={{ verticalAlign: 'middle' }}>
                                              {subjects.length > 0 ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                  {subjects.map((sub, i) => (
                                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                      {subjects.length > 1 && (
                                                        <span style={{ fontSize: '11px', background: '#3b82f6', color: 'white', borderRadius: '50%', width: '20px', height: '20px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>
                                                          {i + 1}
                                                        </span>
                                                      )}
                                                      <span className={styles.examSubjectBadge}>
                                                        {sub}
                                                      </span>
                                                    </div>
                                                  ))}
                                                </div>
                                              ) : '-'}
                                            </td>
                                            <td style={{ verticalAlign: 'middle' }}>
                                              {times.length > 0 ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                  {times.map((t, i) => (
                                                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                      {times.length > 1 && (
                                                        <span style={{ fontSize: '11px', background: '#10b981', color: 'white', borderRadius: '50%', width: '20px', height: '20px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, flexShrink: 0 }}>
                                                          {i + 1}
                                                        </span>
                                                      )}
                                                      <span className={styles.examTimeBadge}>
                                                        ⏰ {t}
                                                      </span>
                                                    </div>
                                                  ))}
                                                </div>
                                              ) : (
                                                <span className={styles.examTimeBadge}>⏰ নির্ধারিত নয়</span>
                                              )}
                                            </td>
                                            <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                                              {rooms.length > 0 ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
                                                  {rooms.map((r, i) => (
                                                    <span key={i} className={styles.examRoomBadge}>
                                                      {rooms.length > 1 ? `${i + 1}: ` : ''}কক্ষ {r}
                                                    </span>
                                                  ))}
                                                </div>
                                              ) : (
                                                <span className={styles.examRoomBadge}>-</span>
                                              )}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>

                                {routine.instructions && (
                                  <div style={{ padding: '0 20px 20px 20px' }}>
                                    <div className={styles.examInstructionsBox}>
                                      <div className={styles.examInstructionsTitle}>
                                        📌 পরীক্ষার্থীদের জন্য সাধারণ নির্দেশনাবলী:
                                      </div>
                                      <div className={styles.examInstructionsText}>
                                        {routine.instructions}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    );
                  }

                  // Fallback: If no specific routine is saved for this class yet
                  const exams = academicSettings?.exams || [];
                  if (exams.length === 0) {
                    return (
                      <div className={styles.emptyBox}>
                        <div className={styles.emptyIcon}>📝</div>
                        <p>এখনো কোনো পরীক্ষার শিডিউল বা রুটিন যুক্ত করা হয়নি।</p>
                      </div>
                    );
                  }

                  return (
                    <div>
                      <div style={{ padding: '16px 20px', background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: '12px', marginBottom: '20px', color: '#1e40af', fontSize: '13.5px' }}>
                        ℹ️ <strong>আপনার শ্রেণি ({currentStudent.aClass})-এর জন্য পরীক্ষার রুটিন প্রস্তুত হচ্ছে।</strong> বর্তমানে অনুমোদিত পরীক্ষাসমূহ:
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
                        {exams.map((ex, idx) => (
                          <div key={ex.id || idx} style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                            <div style={{ fontSize: '16px', fontWeight: 800, color: '#1e293b', marginBottom: '6px' }}>
                              {ex.nameBn || ex.nameEn || ex.name}
                            </div>
                            <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px' }}>
                              {ex.nameEn && ex.nameBn ? ex.nameEn : 'Term Examination'}
                            </div>
                            {ex.components && ex.components.length > 0 && (
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                                {ex.components.map((c, ci) => (
                                  <span key={ci} style={{ background: '#eff6ff', color: '#2563eb', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>
                                    {c}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div style={{ fontSize: '12px', color: '#059669', fontWeight: 600 }}>
                              ✅ অনুমোদিত পরীক্ষা (রুটিন প্রক্রিয়াধীন)
                            </div>
                          </div>
                        ))}
                      </div>

                      <div style={{ marginTop: '20px', padding: '12px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '13px', color: '#475569' }}>
                        📢 <strong>বিজ্ঞপ্তি:</strong> স্কুল অ্যাডমিন থেকে আপনার শ্রেণির রুটিন প্রকাশ করার সাথে সাথে এখানে পূর্ণাঙ্গ সময়সূচি দেখা যাবে।
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* =========================================
            ONLINE PAYMENT MODAL
            ========================================= */}
        {showPaymentModal && (
          <div className={styles.modalOverlay} onClick={() => setShowPaymentModal(false)}>
            <div className={styles.modalBox} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MdPayment size={22} color="#2563eb" /> অনলাইন ফি পরিশোধ
                </h3>
                <button onClick={() => setShowPaymentModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                  <MdClose size={22} />
                </button>
              </div>

              {paymentModalInvoice && (
                <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>ইনভয়েস নং #{paymentModalInvoice.invoiceId}</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b' }}>{paymentModalInvoice.month} {paymentModalInvoice.year}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>পরিশোধযোগ্য টাকা</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#dc2626' }}>৳ {paymentModalInvoice.totalAmount || paymentModalInvoice.amount || 0}</div>
                  </div>
                </div>
              )}

              {/* Notice configured from School Settings */}
              <div className={styles.paymentNoticeAlert}>
                <div className={styles.paymentNoticeTitle}>
                  <MdWarning size={18} /> অনলাইন অটোমেটিক পেমেন্ট সংক্রান্ত নোটিশ
                </div>
                <p className={styles.paymentNoticeText}>
                  {globalSettings?.paymentNotice || 'এখন অনলাইন পেমেন্ট নেয়া সাময়িকভাবে বন্ধ আছে, অফিসে যোগাযোগ করুন। আমাদের বিকাশ/নগদ/রকেট একাউন্ট এ সেন্ড মানি করতে পারেন।'}
                </p>
              </div>

              {/* Mobile Banking Numbers with 1-click Copy */}
              <div className={styles.mobileBankingList}>
                <div className={styles.mobileBankingItem}>
                  <div className={styles.bankBrand}>
                    <div className={`${styles.bankIcon} ${styles.bankBkash}`}>bK</div>
                    <div className={styles.bankDetails}>
                      <h4>বিকাশ (bKash)</h4>
                      <p>{globalSettings?.bkashNumber || '০১৭XXXXXXXX (Personal)'}</p>
                    </div>
                  </div>
                  <button 
                    className={styles.btnCopy}
                    onClick={() => {
                      navigator.clipboard?.writeText(globalSettings?.bkashNumber || '017XXXXXXXX');
                      setCopiedField('bkash');
                      setTimeout(() => setCopiedField(''), 2000);
                    }}
                  >
                    {copiedField === 'bkash' ? <><MdCheck color="#16a34a" /> কপি হয়েছে</> : <><MdContentCopy /> নম্বর কপি</>}
                  </button>
                </div>

                <div className={styles.mobileBankingItem}>
                  <div className={styles.bankBrand}>
                    <div className={`${styles.bankIcon} ${styles.bankNagad}`}>নগদ</div>
                    <div className={styles.bankDetails}>
                      <h4>নগদ (Nagad)</h4>
                      <p>{globalSettings?.nagadNumber || '০১৮XXXXXXXX (Personal)'}</p>
                    </div>
                  </div>
                  <button 
                    className={styles.btnCopy}
                    onClick={() => {
                      navigator.clipboard?.writeText(globalSettings?.nagadNumber || '018XXXXXXXX');
                      setCopiedField('nagad');
                      setTimeout(() => setCopiedField(''), 2000);
                    }}
                  >
                    {copiedField === 'nagad' ? <><MdCheck color="#16a34a" /> কপি হয়েছে</> : <><MdContentCopy /> নম্বর কপি</>}
                  </button>
                </div>

                <div className={styles.mobileBankingItem}>
                  <div className={styles.bankBrand}>
                    <div className={`${styles.bankIcon} ${styles.bankRocket}`}>রকেট</div>
                    <div className={styles.bankDetails}>
                      <h4>রকেট (Rocket)</h4>
                      <p>{globalSettings?.rocketNumber || '০১৯XXXXXXXX'}</p>
                    </div>
                  </div>
                  <button 
                    className={styles.btnCopy}
                    onClick={() => {
                      navigator.clipboard?.writeText(globalSettings?.rocketNumber || '019XXXXXXXX');
                      setCopiedField('rocket');
                      setTimeout(() => setCopiedField(''), 2000);
                    }}
                  >
                    {copiedField === 'rocket' ? <><MdCheck color="#16a34a" /> কপি হয়েছে</> : <><MdContentCopy /> নম্বর কপি</>}
                  </button>
                </div>
              </div>

              {/* Instructions */}
              <div className={styles.payInstructionBox}>
                <strong>📌 পেমেন্ট নির্দেশিকা:</strong>
                <p style={{ margin: '4px 0 0' }}>
                  {globalSettings?.paymentInstruction || 'সেন্ড মানি করার পর রেফারেন্সে শিক্ষার্থীর রোল নং ও ইনভয়েস আইডি লিখুন এবং ট্রানজেকশন আইডিটি অফিসে জমা দিন।'}
                </p>
              </div>

              <button 
                onClick={() => setShowPaymentModal(false)}
                style={{ width: '100%', marginTop: '16px', padding: '10px', background: '#334155', color: 'white', border: 'none', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        )}

        {/* Hidden SVG element for 100% reliable offline QR code generation */}
        <div style={{ position: 'fixed', top: '-9999px', left: '-9999px', opacity: 0, pointerEvents: 'none' }}>
          <QRCodeSVG id="portal-invoice-qr-svg" value={activeQrData} size={80} level="M" />
        </div>
        {/* Hamburger Drawer Menu */}
        {drawerOpen && (
          <div className={styles.drawerOverlay} onClick={() => setDrawerOpen(false)}>
            <div className={styles.drawerContent} onClick={(e) => e.stopPropagation()}>
              <div className={styles.drawerHeader}>
                <button 
                  className={styles.drawerCloseBtn} 
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                >
                  <MdClose size={20} />
                </button>
                
                {currentStudent.photoUrl ? (
                  <img src={currentStudent.photoUrl} alt="Student" className={styles.drawerAvatar} />
                ) : (
                  <div className={styles.drawerAvatarPlaceholder}>
                    {(currentStudent.aNameEn || 'S').charAt(0).toUpperCase()}
                  </div>
                )}

                <h3 className={styles.drawerStudentName}>
                  {currentStudent.aNameEn || currentStudent.aNameBn}
                </h3>
                <p className={styles.drawerStudentMeta}>
                  শ্রেণি: {currentStudent.aClass} | শাখা: {currentStudent.aSection || 'A'}
                </p>
                <p className={styles.drawerStudentMeta}>
                  রোল: {currentStudent.aRoll} | আইডি: {currentStudent.aRegId || currentStudent.id}
                </p>
              </div>

              <div className={styles.drawerNavList}>
                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'profile' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('profile'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconProfile}`}>
                      <MdHome />
                    </div>
                    <span>হোম (প্রোফাইল)</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'invoices' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('invoices'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconInvoice}`}>
                      <MdOutlineReceiptLong />
                    </div>
                    <span>ফি ও ইনভয়েস</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'attendance' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('attendance'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconAttendance}`}>
                      <MdCalendarToday />
                    </div>
                    <span>ডিজিটাল হাজিরা</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'routine' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('routine'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconRoutine}`}>
                      <MdSchedule />
                    </div>
                    <span>রুটিন ও সময়সূচি</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'homework' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('homework'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconHomework}`}>
                      <MdMenuBook />
                    </div>
                    <span>হোমওয়ার্ক</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'notices' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('notices'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconNotice}`}>
                      <MdNotificationsActive />
                    </div>
                    <span>নোটিশ বোর্ড</span>
                  </div>
                  {notices.length > 0 && <span className={styles.drawerBadge}>{notices.length}</span>}
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'results' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('results'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconResults}`}>
                      <MdAssignment />
                    </div>
                    <span>পরীক্ষার ফলাফল</span>
                  </div>
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'inbox' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('inbox'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconInbox}`}>
                      <MdChat />
                    </div>
                    <span>ইনবক্স</span>
                  </div>
                  {unreadMessagesCount > 0 && <span className={styles.drawerBadge}>{unreadMessagesCount}</span>}
                </button>

                <button 
                  className={`${styles.drawerNavItem} ${activeTab === 'settings' ? styles.active : ''}`}
                  onClick={() => { setActiveTab('settings'); setDrawerOpen(false); }}
                >
                  <div className={styles.drawerItemContent}>
                    <div className={`${styles.drawerIconBox} ${styles.iconSettings}`}>
                      <MdSettings />
                    </div>
                    <span>পাসওয়ার্ড পরিবর্তন</span>
                  </div>
                </button>
              </div>

              <div className={styles.drawerFooter}>
                <button 
                  className={styles.drawerLogoutBtn}
                  onClick={() => {
                    setDrawerOpen(false);
                    logoutStudent();
                  }}
                >
                  <MdLogout size={18} /> লগআউট
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Fixed Bottom Navigation for Android App Look */}
      <nav className={styles.bottomNav}>
        <button 
          className={`${styles.bottomNavItem} ${styles.navHome} ${activeTab === 'profile' ? styles.active : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <div className={styles.bottomNavIconWrapper}>
            <MdHome size={22} />
          </div>
          <span className={styles.bottomNavLabel}>হোম</span>
        </button>

        <button 
          className={`${styles.bottomNavItem} ${styles.navHomework} ${activeTab === 'homework' ? styles.active : ''}`}
          onClick={() => setActiveTab('homework')}
        >
          <div className={styles.bottomNavIconWrapper}>
            <MdMenuBook size={22} />
          </div>
          <span className={styles.bottomNavLabel}>হোমওয়ার্ক</span>
        </button>

        <button 
          className={`${styles.bottomNavItem} ${styles.navNotices} ${activeTab === 'notices' ? styles.active : ''}`}
          onClick={() => setActiveTab('notices')}
        >
          <div className={styles.bottomNavIconWrapper}>
            <MdNotificationsActive size={22} />
            {notices.length > 0 && <span className={styles.bottomNavBadge}>{notices.length}</span>}
          </div>
          <span className={styles.bottomNavLabel}>নোটিশ</span>
        </button>

        <button 
          className={`${styles.bottomNavItem} ${styles.navInbox} ${activeTab === 'inbox' ? styles.active : ''}`}
          onClick={() => setActiveTab('inbox')}
        >
          <div className={styles.bottomNavIconWrapper}>
            <MdChat size={22} />
            {unreadMessagesCount > 0 && <span className={styles.bottomNavBadge}>{unreadMessagesCount}</span>}
          </div>
          <span className={styles.bottomNavLabel}>ইনবক্স</span>
        </button>
      </nav>
    </div>
  );
};

export default StudentPortal;
