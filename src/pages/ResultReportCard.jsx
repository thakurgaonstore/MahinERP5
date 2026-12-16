import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where, doc, getDoc, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './ResultReportCard.module.css';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { renderReportCardHtml, ALL_REPORT_TEMPLATES } from '../utils/reportCardTemplates';
import {
  groupMarksByStudent,
  resolveStudentProfileForYear,
  filterAndResolveClassStudentsForYear,
  collectAvailableAcademicYears,
  getUniqueClassNames,
  getSectionsForClass
} from '../utils/academicResultHelper';
import QRCode from 'qrcode';

function calculateGrade(obtained, fullMarks, rules) {
  if (obtained === null || fullMarks <= 0) return { grade: '-', gp: 0 };
  const percent = (obtained / fullMarks) * 100;
  for (const r of rules) {
    if (percent >= Number(r.min || 0)) return { grade: r.grade, gp: Number(r.point || 0) };
  }
  return { grade: 'F', gp: 0 };
}

export function getFinalRemark(res, isBangla, rules) {
  if (!res) return '';
  const grade = (res.finalGrade || '').trim().toUpperCase();
  const gpa = Number(res.finalGPA || 0);
  const rList = (rules && rules.length > 0) ? rules : [];

  // 1. Try finding by exact grade letter first (e.g. 'A+', 'A', 'F', etc.)
  let matched = rList.find(r => (r.grade || '').trim().toUpperCase() === grade);

  // 2. If not matched, try finding by GPA point threshold
  if (!matched && gpa > 0) {
    const sorted = [...rList].sort((a, b) => Number(b.point || 0) - Number(a.point || 0));
    matched = sorted.find(r => gpa >= Number(r.point || 0));
  }

  if (matched) {
    const remark = isBangla
      ? (matched.remarksBn?.trim() || matched.remarksEn?.trim())
      : (matched.remarksEn?.trim() || matched.remarksBn?.trim());
    if (remark) return remark;
  }

  // Graceful standard default fallbacks if not explicitly configured in academic settings
  if (isBangla) {
    if (grade === 'F' || (res.failCount && res.failCount > 0)) return 'অকৃতকার্য';
    if (grade === 'A+' || gpa >= 5) return 'চমৎকার';
    if (grade === 'A' || gpa >= 4) return 'খুব ভালো';
    if (grade === 'A-' || gpa >= 3.5) return 'ভালো';
    if (grade === 'B' || gpa >= 3) return 'সন্তোষজনক';
    if (grade === 'C' || gpa >= 2) return 'চলনসই';
    if (grade === 'D' || gpa >= 1) return 'উন্নতি প্রয়োজন';
    return 'কৃতকার্য';
  } else {
    if (grade === 'F' || (res.failCount && res.failCount > 0)) return 'Fail';
    if (grade === 'A+' || gpa >= 5) return 'Outstanding';
    if (grade === 'A' || gpa >= 4) return 'Very Good';
    if (grade === 'A-' || gpa >= 3.5) return 'Good';
    if (grade === 'B' || gpa >= 3) return 'Satisfactory';
    if (grade === 'C' || gpa >= 2) return 'Average';
    if (grade === 'D' || gpa >= 1) return 'Needs Improvement';
    return 'Pass';
  }
}

export function toBnDigits(val) {
  if (val === null || val === undefined) return '';
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, d => bn[d]);
}

export function getBnOrdinal(n) {
  if (!n || isNaN(n)) return '-';
  const num = parseInt(n, 10);
  if (num === 1) return '১ম';
  if (num === 2) return '২য়';
  if (num === 3) return '৩য়';
  if (num === 4) return '৪র্থ';
  if (num === 5) return '৫ম';
  if (num === 6) return '৬ষ্ঠ';
  if (num === 7) return '৭ম';
  if (num === 8) return '৮ম';
  if (num === 9) return '৯ম';
  if (num === 10) return '১০ম';
  
  const lastTwo = num % 100;
  if (lastTwo >= 11 && lastTwo <= 18) {
    return toBnDigits(num) + 'তম';
  }
  const lastDigit = num % 10;
  if (lastDigit === 1) return toBnDigits(num) + 'ম';
  if (lastDigit === 2 || lastDigit === 3) return toBnDigits(num) + 'য়';
  if (lastDigit === 4) return toBnDigits(num) + 'র্থ';
  if (lastDigit === 5 || lastDigit === 7 || lastDigit === 8 || lastDigit === 9 || lastDigit === 0) return toBnDigits(num) + 'ম';
  if (lastDigit === 6) return toBnDigits(num) + 'ষ্ঠ';
  return toBnDigits(num) + 'তম';
}

export function getEnOrdinal(n) {
  if (!n || isNaN(n)) return '-';
  const num = parseInt(n, 10);
  const s = ["th", "st", "nd", "rd"];
  const v = num % 100;
  return num + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default function ResultReportCard() {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  
  const [tab, setTab] = useState('report'); // 'report', 'progress', 'collective'

  const [schoolInfo, setSchoolInfo] = useState({});
  const [classesList, setClassesList] = useState([]);
  const [exams, setExams] = useState([]);
  const [gradingRules, setGradingRules] = useState([]);

  // Selections
  const [selYear, setSelYear] = useState(new Date().getFullYear().toString());
  const [availableYears, setAvailableYears] = useState([new Date().getFullYear().toString()]);
  const [selExam, setSelExam] = useState('');
  
  const [cClass, setCClass] = useState('');
  const [cSection, setCSection] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [printHeader, setPrintHeader] = useState(true);
  const [printFooter, setPrintFooter] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState('classic'); // 'classic' | 'modern' | 'madrasa' | 'creative' | 'standard'

  // Progress Report specific features
  const [printSubjectPosition, setPrintSubjectPosition] = useState(true);
  const [printAttendance, setPrintAttendance] = useState(true);
  const [printBwMode, setPrintBwMode] = useState(false);
  const [attWorkingDays, setAttWorkingDays] = useState('');
  const [attPresentDays, setAttPresentDays] = useState('');
  const [attStartDate, setAttStartDate] = useState('');
  const [attEndDate, setAttEndDate] = useState('');
  const [attLoading, setAttLoading] = useState(false);

  useEffect(() => {
    if (schoolId) {
      fetchConfigs();
    }
  }, [schoolId]);

  // Load saved attendance config per exam and year
  useEffect(() => {
    if (schoolId && selExam && selYear) {
      try {
        const saved = localStorage.getItem(`att_cfg_${schoolId}_${selExam}_${selYear}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.workingDays) setAttWorkingDays(parsed.workingDays);
          if (parsed.startDate) setAttStartDate(parsed.startDate);
          if (parsed.endDate) setAttEndDate(parsed.endDate);
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, [schoolId, selExam, selYear]);

  const handleWorkingDaysChange = (val) => {
    setAttWorkingDays(val);
    try {
      const saved = localStorage.getItem(`att_cfg_${schoolId}_${selExam}_${selYear}`) || '{}';
      const parsed = JSON.parse(saved);
      parsed.workingDays = val;
      localStorage.setItem(`att_cfg_${schoolId}_${selExam}_${selYear}`, JSON.stringify(parsed));
    } catch (e) {}
  };

  const handleAutoCalculateAttendance = async (targetStudent = selectedStudent) => {
    if (!schoolId) return;
    const st = targetStudent || selectedStudent;
    if (!st) {
      toast.error('দয়া করে প্রথমে একজন স্টুডেন্ট সিলেক্ট করুন!');
      return;
    }
    if (!attStartDate || !attEndDate) {
      toast.error('টার্ম শুরুর এবং শেষের তারিখ দিন (যেমন: 2026-05-01 থেকে 2026-07-31)!');
      return;
    }
    try {
      setAttLoading(true);
      const effSt = resolveStudentProfileForYear(st, selYear);
      const attRef = collection(db, 'schools', schoolId, 'attendance');
      const q = query(attRef, where('class', '==', effSt.aClass));
      const snap = await getDocs(q);
      
      let workDates = new Set();
      let presentCount = 0;

      snap.forEach(docSnap => {
        const d = docSnap.data();
        if (d.date && d.date >= attStartDate && d.date <= attEndDate) {
          if (!d.section || d.section === 'All' || d.section === (effSt.aSection || '')) {
            workDates.add(d.date);
            const rec = (d.records || []).find(
              r => r.id === st.id || String(r.roll) === String(effSt.aRoll) || String(r.roll) === String(st.aRoll)
            );
            if (rec && (rec.status === 'Present' || rec.status === 'Late' || rec.status === 'p')) {
              presentCount++;
            }
          }
        }
      });

      const totalWork = workDates.size;
      if (totalWork > 0) {
        setAttWorkingDays(String(totalWork));
      }
      setAttPresentDays(String(presentCount));
      
      localStorage.setItem(`att_cfg_${schoolId}_${selExam}_${selYear}`, JSON.stringify({
        workingDays: totalWork > 0 ? String(totalWork) : attWorkingDays,
        startDate: attStartDate,
        endDate: attEndDate
      }));

      if (totalWork === 0) {
        toast('উক্ত তারিখে কোনো ডিজিটাল হাজিরা রেকর্ড পাওয়া যায়নি। আপনি সরাসরি কার্যদিবস ও উপস্থিতির সংখ্যা লিখতে পারেন।', { icon: 'ℹ️' });
      } else {
        toast.success(`অটো হিসাব সম্পন্ন! কার্যদিবস: ${totalWork} দিন, উপস্থিতি: ${presentCount} দিন।`);
      }
    } catch (err) {
      console.error('Error auto calculating attendance:', err);
      toast.error('হাজিরা লোড করতে সমস্যা হয়েছে!');
    } finally {
      setAttLoading(false);
    }
  };

  const fetchConfigs = async () => {
    if (!schoolId) return;
    try {
      let mergedInfo = {};
      const rootSchoolSnap = await getDoc(doc(db, 'schools', schoolId));
      if (rootSchoolSnap.exists()) {
        mergedInfo = { ...rootSchoolSnap.data() };
      }

      const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (schoolSnap.exists()) {
        mergedInfo = { ...mergedInfo, ...schoolSnap.data() };
      }
      if (mergedInfo.reportCardTemplate) {
        setSelectedTemplate(mergedInfo.reportCardTemplate);
      }
      setSchoolInfo(mergedInfo);

      let loadedClasses = [];
      let loadedExams = [];

      const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
      if (acadSnap.exists()) {
        const data = acadSnap.data();
        if (data.classes && data.classes.length > 0) loadedClasses = data.classes;
        if (data.exams && data.exams.length > 0) loadedExams = data.exams;
        if (data.gradingRules) {
            const sortedRules = [...data.gradingRules].sort((a, b) => Number(b.min) - Number(a.min));
            setGradingRules(sortedRules);
        }
        const yearsPool = collectAvailableAcademicYears({
          academicSettingsYears: Array.isArray(data.academicYears) ? data.academicYears : [],
          currentYear: data.currentYear || new Date().getFullYear().toString()
        });
        if (yearsPool.length > 0) setAvailableYears(yearsPool);
        if (data.currentYear) {
          setSelYear(String(data.currentYear));
        }
      }

      // Fallback 1: Extract unique classes from students collection
      if (!loadedClasses || loadedClasses.length === 0) {
        try {
          const stSnap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(250)));
          const classMap = new Map();
          stSnap.forEach(d => {
            const s = d.data();
            if (s.aClass) {
              if (!classMap.has(s.aClass)) classMap.set(s.aClass, new Set());
              if (s.aSection) classMap.get(s.aClass).add(s.aSection);
            }
          });
          if (classMap.size > 0) {
            loadedClasses = Array.from(classMap.entries()).map(([cName, secSet]) => ({
              name: cName,
              section: Array.from(secSet).join(',')
            }));
          }
        } catch (err) {
          console.error("Error reading students for class fallback:", err);
        }
      }

      // Fallback 2: Standard classes if still empty
      if (!loadedClasses || loadedClasses.length === 0) {
        const defaultNames = ['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];
        loadedClasses = defaultNames.map(name => ({ name, section: 'A,B' }));
      }
      setClassesList(loadedClasses);

      // Fallback for exams if empty
      if (!loadedExams || loadedExams.length === 0) {
        loadedExams = [
          { id: 'term1', name: '১ম সাময়িক পরীক্ষা', nameEn: '1st Term Examination' },
          { id: 'term2', name: '২য় সাময়িক পরীক্ষা', nameEn: '2nd Term Examination' },
          { id: 'final', name: 'বার্ষিক পরীক্ষা', nameEn: 'Final Examination' },
          { id: 'half_yearly', name: 'অর্ধবার্ষিক পরীক্ষা', nameEn: 'Half Yearly Examination' },
          { id: 'test', name: 'নির্বাচনী পরীক্ষা', nameEn: 'Test Examination' }
        ];
      }
      setExams(loadedExams);
      if (loadedExams.length > 0 && !selExam) {
        setSelExam(loadedExams[0].nameEn || loadedExams[0].name);
      }
    } catch (e) {
      console.error("Error fetching config:", e);
    }
  };

  const availableTemplates = ALL_REPORT_TEMPLATES.filter(t => {
    if (!schoolInfo?.enabledTemplates) return true;
    return schoolInfo.enabledTemplates[t.id] !== false;
  });

  useEffect(() => {
    if (availableTemplates.length > 0 && !availableTemplates.some(t => t.id === selectedTemplate)) {
      setSelectedTemplate(availableTemplates[0].id);
    }
  }, [availableTemplates, selectedTemplate]);

  const handleSearch = async () => {
    if (!searchQuery.trim() && !classFilter) { 
      toast.error('কিছু লিখে বা Class সিলেক্ট করে খুঁজুন!'); 
      return; 
    }
    
    try {
      const qSt = query(collection(db, 'schools', schoolId, 'students'));
      const snap = await getDocs(qSt);
      let found = [];
      const sq = searchQuery.toLowerCase().trim();
      const cfNorm = classFilter.trim().toLowerCase();

      snap.forEach(d => {
        const raw = { id: d.id, ...d.data() };
        const resolved = resolveStudentProfileForYear(raw, selYear);
        const matchesClass = !cfNorm || (resolved.aClass || '').trim().toLowerCase() === cfNorm || (raw.aClass || '').trim().toLowerCase() === cfNorm;
        if (!matchesClass) return;

        if (
          !sq ||
          raw.aNameEn?.toLowerCase().includes(sq) ||
          raw.aNameBn?.includes(sq) ||
          raw.aRegId?.toLowerCase().includes(sq) ||
          String(raw.aRoll || '') === sq ||
          String(resolved.aRoll || '') === sq
        ) {
          found.push(raw);
        }
      });

      if (found.length === 0) {
        toast.error("কোনো Student পাওয়া যায়নি!");
        setSelectedStudent(null);
      } else if (found.length === 1) {
        selectStudent(found[0]);
        toast.success(`শিক্ষার্থী ${found[0].aNameEn || found[0].aNameBn} নির্বাচিত হয়েছে`);
      } else {
        setSearchResults(found);
        setShowResults(true);
      }
    } catch (error) {
      console.error(error);
      toast.error("অনুসন্ধানে ত্রুটি দেখা দিয়েছে!");
    }
  };

  const selectStudent = (s) => {
    setSelectedStudent(s);
    setShowResults(false);
    setSearchResults([]);
    setCClass(s.aClass || '');
    setCSection(s.aSection || '');
    if (attStartDate && attEndDate) {
      handleAutoCalculateAttendance(s);
    } else {
      setAttPresentDays('');
    }
  };

  const getFullSchoolInfo = () => {
    const sNameBn = schoolInfo.schoolNameBn || schoolInfo.schoolNameEn || schoolInfo.schoolName || userProfile?.schoolName || '';
    const sNameEn = schoolInfo.schoolNameEn || schoolInfo.schoolNameBn || schoolInfo.schoolName || userProfile?.schoolName || '';
    const sAddressBn = schoolInfo.addressBn || schoolInfo.addressEn || schoolInfo.address || userProfile?.address || '';
    const sAddressEn = schoolInfo.addressEn || schoolInfo.addressBn || schoolInfo.address || userProfile?.address || '';
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || userProfile?.logoUrl || '';

    return { 
      schoolName: sNameEn || sNameBn || 'School Name', 
      schoolNameBn: sNameBn || sNameEn || 'বিদ্যালয়ের নাম', 
      logo: sLogo, 
      address_bn: sAddressBn || sAddressEn || 'বাংলাদেশ', 
      address_en: sAddressEn || sAddressBn || 'Bangladesh',
      fourth_sub_min_gp: 2.0 // Configurable if needed
    };
  };

  const computeClassResults = async (className, sectionName, examTerm, year) => {
    try {
      // 1. Fetch Marks for this exam & year first so promoted/past-year students can be resolved accurately
      let marks = [];
      try {
        const qMarks = query(
            collection(db, 'schools', schoolId, 'marks'), 
            where('term', '==', examTerm),
            where('year', '==', year),
            where('class', '==', className)
        );
        const snapMarks = await getDocs(qMarks);
        snapMarks.forEach(d => marks.push({ id: d.id, ...d.data() }));
      } catch (err) {
        console.warn("Class-specific marks query fallback:", err);
      }

      // If no marks found with class filter (e.g. legacy data without class field), fallback to term+year
      if (marks.length === 0) {
        const qMarksFallback = query(
            collection(db, 'schools', schoolId, 'marks'), 
            where('term', '==', examTerm),
            where('year', '==', year)
        );
        const snapMarksFallback = await getDocs(qMarksFallback);
        snapMarksFallback.forEach(d => {
          const md = d.data();
          if (!md.class || String(md.class).trim().toLowerCase() === String(className).trim().toLowerCase()) {
            marks.push({ id: d.id, ...md });
          }
        });
      }

      const marksByKey = groupMarksByStudent(marks);

      // 2. Fetch Students and resolve each student's class/section/roll for the requested academic year
      const snapStudents = await getDocs(collection(db, 'schools', schoolId, 'students'));
      const allStudents = [];
      snapStudents.forEach(d => allStudents.push({ id: d.id, ...d.data() }));

      const classmates = filterAndResolveClassStudentsForYear(
        allStudents,
        className,
        sectionName,
        year,
        marksByKey,
        { allowEmptySection: false }
      );
      if (classmates.length === 0) return null;

      // 3. Fetch Subjects for the target year's class
      let qSub = query(collection(db, 'schools', schoolId, 'subjects'), where('class', '==', className));
      const snapSub = await getDocs(qSub);
      let subjects = [];
      snapSub.forEach(d => subjects.push({ id: d.id, ...d.data() }));

      // Process marks
      const marksByStudent = {};
      marks.forEach(m => {
          // m.studentRegId matching to student.aRegId
          if (!marksByStudent[m.studentRegId]) marksByStudent[m.studentRegId] = {};
          marksByStudent[m.studentRegId][m.subjectCode] = m;
      });

      const examObj = exams.find(e => (e.nameEn || e.name) === examTerm);
      const hasComponents = examObj?.components && examObj.components.length > 0;
      const rules = gradingRules;

      const highest = {};
      subjects.forEach(sub => {
          let max = 0;
          classmates.forEach(s => {
              const m = marksByStudent[s.aRegId]?.[sub.code];
              if (m) {
                  let total = 0;
                  if (hasComponents) {
                      examObj.components.forEach(comp => {
                         const compObj = m.components?.[comp];
                         const compMark = compObj ? (typeof compObj === 'object' ? compObj.obtainedMarks : compObj) : 0;
                         total += Number(compMark || 0);
                      });
                  }
                  const w = Number(m.writtenMarks || 0);
                  const v = Number(m.vivaMarks || 0);
                  const p = Number(m.practicalMarks || 0);
                  total += w + v + p;
                  if (total > max) max = total;
              }
          });
          highest[sub.code] = max;
      });

      const fourthSubMinGp = 2.0;

      const results = classmates.map(s => {
          let totalMarks = 0, totalMainGP = 0, failCount = 0;
          const mainSubjectResults = [];
          let fourthSubjectResult = null;

          subjects.forEach(sub => {
              const m = marksByStudent[s.aRegId]?.[sub.code];
              let fullMarks = 0;
              let obtained = null;
              let hasEntry = false;

              let compFullSum = 0;
              let compObtainedSum = 0;
              let hasCompEntry = false;

              if (hasComponents) {
                  examObj.components.forEach(comp => {
                      const compFull = Number(sub.examMarks?.[`${examTerm}_${comp}`] || 0);
                      compFullSum += compFull;
                      const compObj = m?.components?.[comp];
                      const compVal = compObj ? (typeof compObj === 'object' ? compObj.obtainedMarks : compObj) : undefined;
                      if (compVal !== undefined && compVal !== '') {
                          hasCompEntry = true;
                          compObtainedSum += Number(compVal);
                      }
                  });
              }

              const mainFull = (Number(sub.writtenFull) || 0) + (Number(sub.vivaFull) || 0) + (Number(sub.practicalFull) || 0);
              let mainObtained = 0;
              let hasMainEntry = false;

              if (m && (m.writtenMarks || m.vivaMarks || m.practicalMarks)) {
                  hasMainEntry = true;
                  const w = Number(m.writtenMarks || 0);
                  const v = Number(m.vivaMarks || 0);
                  const p = Number(m.practicalMarks || 0);
                  mainObtained = w + v + p;
              }

              fullMarks = compFullSum + mainFull;
              hasEntry = hasCompEntry || hasMainEntry;

              if (hasEntry) {
                  obtained = compObtainedSum + mainObtained;
              }

              const gradeInfo = calculateGrade(obtained, fullMarks, rules);
              const isFourth = sub.is4thSubject === true;

              const subResult = {
                  id: sub.code, nameBn: sub.subjectBn, nameEn: sub.subjectEn || sub.subjectBn,
                  fullMarks, obtained, highest: highest[sub.code], grade: gradeInfo.grade, gp: gradeInfo.gp,
                  componentMarks: m?.components || {},
                  subjectObj: sub,
                  mainObtained: hasMainEntry ? mainObtained : null,
                  mainFull
              };

              if (obtained !== null) {
                  totalMarks += obtained;
              }

              if (isFourth) {
                  fourthSubjectResult = subResult;
              } else {
                  mainSubjectResults.push(subResult);
                  if (gradeInfo.grade === 'F' && obtained !== null) failCount++;
                  if (obtained !== null) totalMainGP += gradeInfo.gp;
              }
          });

          let finalGPA = 0, finalGrade = 'F', gpaWithout4th = 0;
          let gpAbove2 = 0;

          if (mainSubjectResults.length > 0) {
              if (failCount === 0) {
                  gpaWithout4th = Number((totalMainGP / mainSubjectResults.length).toFixed(2));
                  if (gpaWithout4th > 5.0) gpaWithout4th = 5.0;

                  let totalGPWith4th = totalMainGP;
                  if (fourthSubjectResult && fourthSubjectResult.gp > fourthSubMinGp && gpaWithout4th < 5.0) {
                      gpAbove2 = fourthSubjectResult.gp - fourthSubMinGp;
                      totalGPWith4th += gpAbove2;
                  }

                  finalGPA = Number((totalGPWith4th / mainSubjectResults.length).toFixed(2));
                  if (finalGPA > 5.0) finalGPA = 5.0;

                  for (const r of rules) {
                      if (finalGPA >= Number(r.point)) { finalGrade = r.grade; break; }
                  }
              } else {
                  gpaWithout4th = 0;
                  finalGPA = 0;
                  finalGrade = 'F';
              }
          }

          return { student: s, mainSubjectResults, fourthSubjectResult, totalMarks, finalGPA, finalGrade, failCount, gpaWithout4th, gpAbove2 };
      });

      results.sort((a, b) => (a.failCount !== b.failCount ? a.failCount - b.failCount : b.totalMarks - a.totalMarks));
      results.forEach((r, i) => r.rank = i + 1);
      results.sort((a, b) => Number(a.student.aRoll || 0) - Number(b.student.aRoll || 0));

      // Calculate subject-wise merit position across classmates
      subjects.forEach(sub => {
        const subScores = [];
        results.forEach(r => {
          const allSubs = [...r.mainSubjectResults];
          if (r.fourthSubjectResult) allSubs.push(r.fourthSubjectResult);
          const targetSub = allSubs.find(m => m.id === sub.code);
          if (targetSub && targetSub.obtained !== null && targetSub.obtained !== undefined) {
            subScores.push({
              targetSub,
              obtained: Number(targetSub.obtained)
            });
          }
        });

        // Sort marks descending
        subScores.sort((a, b) => b.obtained - a.obtained);

        let currentRank = 1;
        for (let i = 0; i < subScores.length; i++) {
          if (i > 0 && subScores[i].obtained < subScores[i - 1].obtained) {
            currentRank = i + 1;
          }
          subScores[i].targetSub.subjectPosition = currentRank;
        }
      });

      return { results, subjects, gradeRules: rules };
    } catch (error) {
      console.error(error);
      return null;
    }
  };

  const resolveSelectedStudentForYear = async (student, year, examTerm) => {
    let yearMarks = [];
    if (student?.aRegId && year) {
      try {
        const qMy = query(
          collection(db, 'schools', schoolId, 'marks'),
          where('studentRegId', '==', student.aRegId),
          where('year', '==', String(year))
        );
        const mySnap = await getDocs(qMy);
        mySnap.forEach(d => yearMarks.push({ id: d.id, ...d.data() }));
        if (examTerm) {
          const termSpecific = yearMarks.filter(m => String(m.term || '').trim().toLowerCase() === String(examTerm).trim().toLowerCase());
          if (termSpecific.length > 0) yearMarks = termSpecific;
        }
      } catch (err) {
        console.warn("Student year-marks lookup fallback:", err);
      }
    }
    const resolved = resolveStudentProfileForYear(student, year, yearMarks);
    return {
      ...student,
      aClass: resolved.aClass,
      aSection: resolved.aSection,
      aRoll: resolved.aRoll,
      aYear: resolved.aYear
    };
  };

  const printReportCard = async (lang) => {
    if (!selectedStudent) return;
    if (!selYear || !selExam) { alert("Please select Year and Exam Term"); return; }
    
    setGenLoading(true);
    const info = getFullSchoolInfo();
    const targetStudent = await resolveSelectedStudentForYear(selectedStudent, selYear, selExam);
    const data = await computeClassResults(targetStudent.aClass || '', targetStudent.aSection || '', selExam, selYear);
    setGenLoading(false);
    
    if (!data) { alert('এই Class-এর কোনো ডাটা পাওয়া যায়নি!'); return; }

    const myResult = data.results.find((r) => r.student.id === selectedStudent.id);
    if (!myResult) { alert('এই Student-এর Result Status পাওয়া যায়নি!'); return; }
    const effectiveStudent = myResult.student || targetStudent;

    const isBn = lang === 'bn';
    const examObj = exams.find(e => (e.nameEn || e.name) === selExam || (e.nameBn || e.name) === selExam || e.id === selExam);
    
    // Resolve localized exam name
    let localizedExamName = '';
    if (isBn) {
      if (examObj?.nameBn) {
        localizedExamName = examObj.nameBn;
      } else {
        const raw = (examObj?.nameEn || examObj?.name || selExam || '').trim();
        if (/1st\s*term/i.test(raw)) localizedExamName = '১ম সাময়িক পরীক্ষা';
        else if (/2nd\s*term/i.test(raw)) localizedExamName = '২য় সাময়িক পরীক্ষা';
        else if (/3rd\s*term/i.test(raw)) localizedExamName = '৩য় সাময়িক পরীক্ষা';
        else if (/final|annual/i.test(raw)) localizedExamName = 'বার্ষিক পরীক্ষা';
        else if (/half\s*yearly/i.test(raw)) localizedExamName = 'অর্ধ-বার্ষিক পরীক্ষা';
        else if (/pre-?test/i.test(raw)) localizedExamName = 'প্রাক-নির্বাচনী পরীক্ষা';
        else if (/test/i.test(raw)) localizedExamName = 'নির্বাচনী পরীক্ষা';
        else localizedExamName = raw;
      }
    } else {
      localizedExamName = examObj?.nameEn || examObj?.name || selExam;
    }
    const examName = localizedExamName;
    const yearObj = selYear;

    const L = {
      title: isBn ? 'রিপোর্ট কার্ড' : 'REPORT CARD',
      name: isBn ? 'শিক্ষার্থীর নাম:' : 'Student Name:', 
      fName: isBn ? 'পিতার নাম:' : "Father's Name:", 
      mName: isBn ? 'মাতার নাম:' : "Mother's Name:",
      class: isBn ? 'শ্রেণি:' : 'Class:', 
      roll: isBn ? 'রোল নং:' : 'Roll No.:', 
      term: isBn ? 'পরীক্ষা:' : 'Examination:',
      sl: isBn ? 'ক্রমিক' : 'Sl. No.',
      sub: isBn ? 'বিষয়ের নাম' : 'Subject Name', 
      fm: isBn ? 'পূর্ণমান' : 'Full Marks', 
      hm: isBn ? 'সর্বোচ্চ' : 'Highest', 
      om: isBn ? 'প্রাপ্ত নম্বর' : 'Obtained',
      lg: isBn ? 'লেটার গ্রেড' : 'Letter Grade', 
      gp: isBn ? 'গ্রেড পয়েন্ট' : 'Grade Point',
      gpaW: isBn ? 'জিপিএ (৪র্থ বিষয় ছাড়া)' : 'GPA (Without 4th subject)',
      gpa: isBn ? 'জিপিএ (৪র্থ বিষয় সহ)' : 'GPA (With 4th subject)',
      addsub: isBn ? 'ঐচ্ছিক বিষয়:' : 'Additional Subject:', 
      gpAbove2: isBn ? `জিপিএ (${info.fourth_sub_min_gp} এর উপরে)` : `GPA above ${info.fourth_sub_min_gp}`,
      totalMarks: isBn ? 'মোট নম্বর' : 'Total Marks',
      finalGpa: isBn ? 'ফাইনাল জিপিএ' : 'Final GPA',
      rank: isBn ? 'মেধা স্থান' : 'Merit Position', 
      tSig: isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher', 
      cSig: isBn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller',
      pSig: isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Principal / Headmaster',
      remark: isBn ? 'ফলাফল ও মন্তব্য' : 'Remarks',
      reg: isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No:',
    };

    const finalRemark = getFinalRemark(myResult, isBn, data.gradeRules);
    const isPassed = myResult.finalGrade !== 'F' && (myResult.failCount || 0) === 0;
    const hasAnyFourthSubject = data.results.some(r => r.fourthSubjectResult !== null);

    let rows = '';
    myResult.mainSubjectResults.forEach((m, idx) => {
      const subName = isBn ? (m.nameBn || m.nameEn) : m.nameEn;
      rows += `<tr>
        <td style="text-align:center;font-weight:bold;">${idx + 1}</td>
        <td style="font-weight:600;">${subName}</td>
        <td style="text-align:center;">${m.fullMarks}</td>
        <td style="text-align:center;font-weight:600;">${m.obtained ?? '-'}</td>
        <td style="text-align:center;">${m.highest ?? '-'}</td>
        <td style="text-align:center;font-weight:bold;color:${m.grade === 'F' ? '#dc2626' : '#1e3a8a'};">${m.grade}</td>
        <td style="text-align:center;font-weight:bold;">${Number(m.gp || 0).toFixed(2)}</td>`;
      
      if (idx === 0) {
        if (hasAnyFourthSubject) {
          rows += `
          <td rowspan="${myResult.fourthSubjectResult ? myResult.mainSubjectResults.length + 1 : myResult.mainSubjectResults.length}" style="text-align:center;font-weight:bold;font-size:15px;background:#f8fafc;">${myResult.gpaWithout4th.toFixed(2)}</td>
          <td rowspan="${myResult.fourthSubjectResult ? myResult.mainSubjectResults.length + 1 : myResult.mainSubjectResults.length}" style="text-align:center;font-weight:bold;font-size:16px;color:#1e3a8a;background:#eff6ff;">${myResult.finalGPA.toFixed(2)}</td>`;
        } else {
          rows += `
          <td rowspan="${myResult.mainSubjectResults.length}" style="text-align:center;font-weight:bold;font-size:16px;color:#1e3a8a;background:#eff6ff;">${myResult.finalGPA.toFixed(2)}</td>`;
        }
      }
      rows += `</tr>`;
    });

    if (hasAnyFourthSubject && myResult.fourthSubjectResult) {
      const fm = myResult.fourthSubjectResult;
      const subName = isBn ? (fm.nameBn || fm.nameEn) : fm.nameEn;
      rows += `
      <tr>
        <td colspan="9" style="font-weight:bold;font-style:italic;background:#f1f5f9;padding:6px 10px;color:#475569;">${L.addsub}</td>
      </tr>
      <tr>
        <td style="text-align:center;font-weight:bold;">${myResult.mainSubjectResults.length + 1}</td>
        <td style="font-weight:600;">${subName}</td>
        <td style="text-align:center;">${fm.fullMarks}</td>
        <td style="text-align:center;font-weight:600;">${fm.obtained ?? '-'}</td>
        <td style="text-align:center;">${fm.highest ?? '-'}</td>
        <td style="text-align:center;font-weight:bold;color:${fm.grade === 'F' ? '#dc2626' : '#1e3a8a'};">${fm.grade}</td>
        <td style="text-align:center;font-weight:bold;">${Number(fm.gp || 0).toFixed(2)}</td>
        <td style="text-align:center;font-weight:bold;font-size:11px;background:#f8fafc;color:#64748b;">${L.gpAbove2}</td>
        <td style="text-align:center;font-weight:bold;font-size:15px;color:#0284c7;">${myResult.gpAbove2.toFixed(2)}</td>
      </tr>`;
    } else if (hasAnyFourthSubject && !myResult.fourthSubjectResult) {
       rows += `
       <tr>
         <td colspan="9" style="font-weight:bold;font-style:italic;background:#f1f5f9;padding:6px 10px;color:#475569;">${L.addsub}</td>
       </tr>
       <tr>
         <td style="text-align:center;font-weight:bold;">${myResult.mainSubjectResults.length + 1}</td>
         <td>-</td>
         <td style="text-align:center;">-</td>
         <td style="text-align:center;">-</td>
         <td style="text-align:center;">-</td>
         <td style="text-align:center;font-weight:bold;">-</td>
         <td style="text-align:center;font-weight:bold;">-</td>
         <td style="text-align:center;font-weight:bold;font-size:11px;background:#f8fafc;color:#64748b;">${L.gpAbove2}</td>
         <td style="text-align:center;font-weight:bold;font-size:15px;">-</td>
       </tr>`;
    }

    let gradeTableRows = '';
    data.gradeRules.forEach((g) => { 
      gradeTableRows += `<tr><td style="font-weight:bold;">${g.grade}</td><td>${g.min}-${g.max || 100}</td><td style="font-weight:600;">${g.point}</td></tr>`;
    });

    let qrDataUrl = '';
    try {
      const verifyUrl = `${(typeof window !== 'undefined' ? window.location.origin : 'https://mahinerp1.web.app')}/s/${schoolId}?verify=${selectedStudent.aRegId || selectedStudent.id}`;
      qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 140, margin: 1 });
    } catch (e) {
      console.error("Error creating QR Code:", e);
    }

    const html = renderReportCardHtml({
      template: selectedTemplate,
      info,
      selectedStudent: effectiveStudent,
      myResult,
      examName,
      selYear,
      isBn,
      L,
      rows,
      gradeTableRows,
      finalRemark,
      isPassed,
      printHeader,
      printFooter,
      schoolId,
      qrDataUrl
    });

    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  const printProgressReport = async (lang) => {
    if (!selectedStudent) return;
    if (!selYear || !selExam) { alert("Please select Year and Exam Term"); return; }
    
    const examObj = exams.find(e => (e.nameEn || e.name) === selExam);
    if (!examObj?.components || examObj.components.length === 0) {
      alert('This exam does not have any components (e.g. 1st Monthly, 2nd Monthly) configured! Please set them up in Academic Setup first.');
      return;
    }

    setGenLoading(true);
    const info = getFullSchoolInfo();
    const targetStudent = await resolveSelectedStudentForYear(selectedStudent, selYear, selExam);
    const data = await computeClassResults(targetStudent.aClass || '', targetStudent.aSection || '', selExam, selYear);
    setGenLoading(false);
    if (!data) { alert('এই Class-এর কোনো ডাটা পাওয়া যায়নি!'); return; }

    const myResult = data.results.find((r) => r.student.id === selectedStudent.id);
    if (!myResult) { alert('এই Student-এর Result Status পাওয়া যায়নি!'); return; }
    const effectiveStudent = myResult.student || targetStudent;

    const isBn = lang === 'bn';
    const examName = selExam;

    const L = {
      title: isBn ? 'প্রগ্রেস রিপোর্ট (Progress Report)' : 'PROGRESS REPORT',
      name: isBn ? 'Name:' : 'Name of Student:', fName: isBn ? 'পিতার Name:' : "Father's Name:", mName: isBn ? 'মাতার Name:' : "Mother's Name:",
      class: isBn ? 'শ্রেণি:' : 'Class:', roll: isBn ? 'Roll:' : 'Roll No.:', term: isBn ? 'Exam:' : 'Examination:',
      sl: 'Sl. No.', sub: isBn ? 'বিষয়ের Name' : 'Name of Subjects', total: isBn ? 'মোট নম্বর' : 'Total Marks',
      lg: isBn ? 'লেটার Grade' : 'Letter Grade', gp: isBn ? 'Grade পয়েন্ট' : 'Grade Point',
      totalMarks: isBn ? 'মোট নম্বর' : 'Total Marks',
      finalGpa: isBn ? 'ফাইনাল জিপিএ' : 'Final GPA',
      rank: isBn ? 'মেধা স্থান' : 'Merit Position', 
      remark: isBn ? 'মন্তব্য' : 'Remarks',
      tSig: isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher', pSig: isBn ? 'অধ্যক্ষ' : 'Principal',
      addsub: isBn ? 'ঐচ্ছিক বিষয়:' : 'Additional Subject:', gpAbove2: isBn ? `GPA (${info.fourth_sub_min_gp} এর উপরে)` : `GPA above ${info.fourth_sub_min_gp}`
    };

    // Collect all valid components
    const validComps = examObj.components;
    const extraCol = printSubjectPosition ? 1 : 0;

    const headerBg = printBwMode ? '#000000' : '#1e3a8a';
    const headerColor = '#ffffff';
    const thStyle = `background-color:${headerBg} !important; color:${headerColor} !important; font-weight:800; text-align:center; font-size:11.5px; border:1.5px solid #0f172a !important; padding:6px 4px; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;`;

    let ths = `<th style="width:50px; ${thStyle}">${L.sl}</th><th style="${thStyle}">${L.sub}</th>`;
    validComps.forEach(c => {
      ths += `<th style="${thStyle}">${c}</th>`;
    });
    ths += `<th style="${thStyle}">${examName}</th>`;
    ths += `<th style="${thStyle}">${L.total}</th><th style="${thStyle}">${L.lg}</th><th style="${thStyle}">${L.gp}</th>`;
    if (printSubjectPosition) {
      ths += `<th style="width:80px; min-width:75px; ${thStyle}">${isBn ? 'সাবজেক্ট পজিশন' : 'Subject Position'}</th>`;
    }

    const hasAnyFourthSubject = data.results.some(r => r.fourthSubjectResult !== null);

    const renderRow = (m, idx) => {
      const subName = isBn ? (m.nameBn || m.nameEn) : m.nameEn;
      let row = `<tr>
        <td style="text-align:center;font-weight:bold;">${idx}</td>
        <td>${subName}</td>`;
      
      validComps.forEach(c => {
        const compFull = Number(m.subjectObj.examMarks?.[`${selExam}_${c}`] || 0);
        if (compFull > 0) {
          const compObj = m.componentMarks?.[c];
          const mark = compObj ? (typeof compObj === 'object' ? compObj.obtainedMarks : compObj) : undefined;
          row += `<td style="text-align:center;">${mark !== undefined && mark !== '' ? mark : '-'}/${compFull}</td>`;
        } else {
          row += `<td style="text-align:center; background:#f8fafc;">-</td>`;
        }
      });
      
      if (m.mainFull > 0) {
        row += `<td style="text-align:center;">${m.mainObtained !== null ? m.mainObtained : '-'}/${m.mainFull}</td>`;
      } else {
        row += `<td style="text-align:center; background:#f8fafc;">-</td>`;
      }
      
      let posHtml = '';
      if (printSubjectPosition) {
        let posStr = '-';
        if (m.subjectPosition && m.obtained !== null && m.obtained !== undefined) {
          posStr = isBn ? getBnOrdinal(m.subjectPosition) : getEnOrdinal(m.subjectPosition);
        }
        posHtml = `<td style="text-align:center;font-weight:bold;color:#1e40af;background:#f0f9ff;">${posStr}</td>`;
      }

      row += `
        <td style="text-align:center;font-weight:bold;">${m.obtained ?? '-'}</td>
        <td style="text-align:center;font-weight:bold;">${m.grade}</td>
        <td style="text-align:center;font-weight:bold;">${m.gp}</td>
        ${posHtml}
      </tr>`;
      return row;
    };

    let rows = '';
    myResult.mainSubjectResults.forEach((m, idx) => {
      rows += renderRow(m, idx + 1);
    });

    if (hasAnyFourthSubject && myResult.fourthSubjectResult) {
      const fm = myResult.fourthSubjectResult;
      rows += `<tr><td colspan="${validComps.length + 6 + extraCol}" style="font-weight:bold;font-style:italic;background:#f8fafc;padding:5px 10px;">${L.addsub}</td></tr>`;
      rows += renderRow(fm, myResult.mainSubjectResults.length + 1);
    }

    const finalRemark = getFinalRemark(myResult, isBn, data.gradeRules);
    const isPassed = myResult.finalGrade !== 'F' && (myResult.failCount || 0) === 0;

    let gradeWithout4th = 'F';
    for (const r of data.gradeRules) {
      if (myResult.gpaWithout4th >= Number(r.point)) {
        gradeWithout4th = r.grade;
        break;
      }
    }

    if (hasAnyFourthSubject) {
      rows += `
      <tr>
        <td colspan="${validComps.length + 4 + extraCol}" style="text-align:right;font-weight:bold;padding-right:15px;background:#f8fafc;color:#475569;">${L.gpaW || 'GPA (Without 4th)'}</td>
        <td colspan="2" style="text-align:center;font-weight:bold;color:#475569;background:#f8fafc;font-size:13.5px;">${myResult.gpaWithout4th.toFixed(2)} <span style="font-size:11px;">(${gradeWithout4th})</span></td>
      </tr>
      <tr>
        <td colspan="${validComps.length + 4 + extraCol}" style="text-align:right;font-weight:bold;padding-right:15px;background:#eff6ff;color:#1e3a8a;">${L.gpa || 'GPA (With 4th)'}</td>
        <td colspan="2" style="text-align:center;font-weight:bold;color:#1e3a8a;background:#eff6ff;font-size:14px;">${myResult.finalGPA.toFixed(2)} <span style="font-size:11px;">(${myResult.finalGrade})</span></td>
      </tr>`;
    } else {
      rows += `
      <tr>
        <td colspan="${validComps.length + 4 + extraCol}" style="text-align:right;font-weight:bold;padding-right:15px;background:#eff6ff;color:#1e3a8a;">Final GPA</td>
        <td colspan="2" style="text-align:center;font-weight:bold;color:#1e3a8a;background:#eff6ff;font-size:14px;">${myResult.finalGPA.toFixed(2)} <span style="font-size:11px;">(${myResult.finalGrade})</span></td>
      </tr>`;
    }

    let gradeTableRows = '';
    data.gradeRules.forEach((g) => { 
      gradeTableRows += `<tr><td style="font-weight:bold;">${g.grade}</td><td>${g.min}-${g.max || 100}</td><td style="font-weight:600;">${g.point}</td></tr>`;
    });

    // Attendance data resolution
    let curWorkingDays = attWorkingDays;
    let curPresentDays = attPresentDays;
    if (printAttendance && (!curPresentDays || curPresentDays === '') && attStartDate && attEndDate && effectiveStudent) {
      try {
        const attRef = collection(db, 'schools', schoolId, 'attendance');
        const q = query(attRef, where('class', '==', effectiveStudent.aClass));
        const snap = await getDocs(q);
        let workDates = new Set();
        let presentCount = 0;
        snap.forEach(docSnap => {
          const d = docSnap.data();
          if (d.date && d.date >= attStartDate && d.date <= attEndDate) {
            if (!d.section || d.section === 'All' || d.section === (effectiveStudent.aSection || '')) {
              workDates.add(d.date);
              const rec = (d.records || []).find(r => r.id === effectiveStudent.id || String(r.roll) === String(effectiveStudent.aRoll));
              if (rec && (rec.status === 'Present' || rec.status === 'Late' || rec.status === 'p')) {
                presentCount++;
              }
            }
          }
        });
        if (workDates.size > 0) {
          curWorkingDays = String(workDates.size);
          curPresentDays = String(presentCount);
        }
      } catch (e) {
        console.error('Error auto fetching student attendance on print:', e);
      }
    }

    const toBn = (val, bn) => bn ? toBnDigits(val) : String(val);
    const fontClass = isBn ? 'bn-font' : 'en-font';

    const numWorkingDays = Number(curWorkingDays || 0);
    const numPresentDays = Number(curPresentDays || 0);
    const attPercent = numWorkingDays > 0 ? (numPresentDays / numWorkingDays) * 100 : 0;

    let attRemarkText = '';
    let attRatingLabel = '';
    let attRemarkBg = '#f0fdf4';
    let attRemarkColor = '#166534';
    let attRemarkTitleColor = '#14532d';
    let attPillBg = '#dcfce7';
    let attPillBorder = '#86efac';

    if (attPercent >= 80) {
      attRemarkText = isBn 
        ? 'উপস্থিতি ভাল, ভবিষ্যতে এভাবে চালিয়ে যাও।' 
        : 'Good attendance, keep it up in the future.';
      attRatingLabel = isBn ? 'চমৎকার' : 'Excellent';
      attRemarkBg = '#f0fdf4';
      attRemarkColor = '#166534';
      attRemarkTitleColor = '#14532d';
      attPillBg = '#dcfce7';
      attPillBorder = '#86efac';
    } else if (attPercent >= 70) {
      attRemarkText = isBn 
        ? 'সন্তোষজনক উপস্থিতি, ভবিষ্যতে আরো ভাল করতে হবে।' 
        : 'Satisfactory attendance, need to be better in the future.';
      attRatingLabel = isBn ? 'সন্তোষজনক' : 'Satisfactory';
      attRemarkBg = '#f0f9ff';
      attRemarkColor = '#0369a1';
      attRemarkTitleColor = '#075985';
      attPillBg = '#e0f2fe';
      attPillBorder = '#7dd3fc';
    } else if (attPercent >= 50) {
      attRemarkText = isBn 
        ? 'ভাল উপস্থিতি, তবে আরো নিয়মিত হওয়ার চেস্টা করতে হবে।' 
        : 'Fair attendance, must try to be more regular.';
      attRatingLabel = isBn ? 'চলনসই' : 'Fair';
      attRemarkBg = '#fffbeb';
      attRemarkColor = '#b45309';
      attRemarkTitleColor = '#92400e';
      attPillBg = '#fef3c7';
      attPillBorder = '#fde68a';
    } else if (attPercent >= 30) {
      attRemarkText = isBn 
        ? 'উপস্থিতি ভাল নয়, নিয়মিত হওয়ার চেস্টা করতে হবে।' 
        : 'Poor attendance, must try to be more regular.';
      attRatingLabel = isBn ? 'উন্নতি প্রয়োজন' : 'Needs Improvement';
      attRemarkBg = '#fff7ed';
      attRemarkColor = '#c2410c';
      attRemarkTitleColor = '#9a3412';
      attPillBg = '#ffedd5';
      attPillBorder = '#fed7aa';
    } else {
      attRemarkText = isBn 
        ? 'উপস্থিতি খুব খারাপ, নিয়মিত হওয়ার চেস্টা করতে হবে।' 
        : 'Very poor attendance, must try to be regular.';
      attRatingLabel = isBn ? 'অসন্তোষজনক' : 'Critical';
      attRemarkBg = '#fef2f2';
      attRemarkColor = '#b91c1c';
      attRemarkTitleColor = '#991b1b';
      attPillBg = '#fee2e2';
      attPillBorder = '#fca5a5';
    }

    if (printBwMode) {
      attRemarkBg = '#ffffff';
      attRemarkColor = '#000000';
      attRemarkTitleColor = '#000000';
      attPillBg = '#f1f5f9';
      attPillBorder = '#000000';
    }

    const html = `<!DOCTYPE html><html><head><title>Progress Report - ${selectedStudent.aRoll || selectedStudent.aRegId}</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Playfair+Display:wght@400;700&display=swap" rel="stylesheet">
      <style>
        * { margin:0; padding:0; box-sizing:border-box; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        body { font-family:'Segoe UI',Arial,sans-serif; background:white; padding:15px; color:#1e293b; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .bn-font { font-family:'Tiro Bangla',serif !important; }
        .en-font { font-family:'Playfair Display',serif !important; }
        .card { padding:26px 30px; border-radius:12px; max-width:860px; margin:0 auto; border:14px solid transparent; border-image: url('https://img.freepik.com/free-vector/border-certificate-vintage-design_11557-4183.jpg?w=800') 30 round; position:relative; background:#fff; }
        .watermark { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%); display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0; opacity:0.15; width:340px; height:340px; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .watermark-logo { width:100%; height:100%; object-fit:contain; ${printBwMode ? 'filter:grayscale(100%);' : ''} -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .header { text-align:center; padding-bottom:8px; margin-bottom:8px; position:relative; z-index:1; }
        .header img { height:68px; margin-bottom:4px; object-fit:contain; }
        .header h1 { margin:0 0 3px 0; color:#1e3a8a; font-size:23px; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; }
        .header p { margin:0; font-weight:600; font-size:12.5px; color:#64748b; }
        .exam-title { text-align:center; font-size:16px; font-weight:700; color:#1e40af; margin-bottom:8px; position:relative; z-index:1; }
        .title { text-align:center; font-weight:800; font-size:16.5px; text-decoration:underline; text-transform:uppercase; margin-bottom:14px; position:relative; z-index:1; color:#0f172a; }
        
        .top-section { display:flex; justify-content:space-between; gap:16px; margin-bottom:16px; position:relative; z-index:1; font-size:13px; }
        .info-table { width:100%; border-collapse:collapse; }
        .info-table td { padding:3.5px 0; border:none; vertical-align:top; }
        .info-table td.label { width:135px; font-weight:600; color:#475569; }
        .info-table td.colon { width:10px; color:#64748b; font-weight:bold; }
        .info-table td.val { font-weight:700; color:#0f172a; border-bottom:1px dashed #cbd5e1; padding-left:4px; }
        
        .grade-table-wrap { font-size:10px; margin-left:auto; width:210px; border-collapse:collapse; text-align:center; border:1.5px solid #0f172a !important; border-radius:4px; overflow:hidden; }
        .grade-table-wrap th, .grade-table-wrap td { border:1px solid #334155 !important; padding:2px 4px; }
        .grade-table-wrap th { background-color:${headerBg} !important; color:${headerColor} !important; font-weight:800; font-size:9.5px; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .grade-table-wrap tr:nth-child(even) td { background:#f8fafc; }
        
        .main-table { width:100%; border-collapse:collapse; position:relative; z-index:1; font-size:12px; margin-bottom:18px; border:1.5px solid #0f172a !important; }
        .main-table th, .main-table td { border:1px solid #334155 !important; padding:5px 5px; word-break:break-word; }
        .main-table thead tr { background-color:${headerBg} !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .main-table th { 
          background-color:${headerBg} !important; 
          color:${headerColor} !important; 
          font-weight:800 !important; 
          text-align:center; 
          font-size:11.5px; 
          border:1.5px solid #0f172a !important; 
          padding:6px 4px;
          -webkit-print-color-adjust:exact !important; 
          print-color-adjust:exact !important; 
        }
        .main-table tbody tr:nth-child(even) td { background:#f8fafc; }
        
        .footer-boxes { display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; position:relative; z-index:1; margin-top:14px; margin-bottom:26px; }
        .stat-box { border-radius:8px; background:#ffffff; overflow:hidden; display:flex; flex-direction:column; text-align:center; box-shadow:0 1px 3px rgba(0,0,0,0.06); -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .stat-box .stat-label { color:#ffffff; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; padding:6px 4px; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .stat-box .stat-val { padding:8px 4px; font-size:19px; font-weight:800; line-height:1.2; display:flex; align-items:center; justify-content:center; flex:1; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        
        .stat-box.card-blue { border:2px solid ${printBwMode ? '#000000' : '#2563eb'}; background:${printBwMode ? '#ffffff' : '#eff6ff'}; }
        .stat-box.card-blue .stat-label { background:${printBwMode ? '#000000' : '#2563eb'}; border-bottom:1.5px solid #000000; }
        .stat-box.card-blue .stat-val { color:${printBwMode ? '#000000' : '#1e40af'}; }

        .stat-box.card-gpa { border:2px solid ${printBwMode ? '#000000' : '#7c3aed'}; background:${printBwMode ? '#ffffff' : '#faf5ff'}; }
        .stat-box.card-gpa .stat-label { background:${printBwMode ? '#000000' : '#7c3aed'}; border-bottom:1.5px solid #000000; }
        .stat-box.card-gpa .stat-val { color:${printBwMode ? '#000000' : '#6d28d9'}; }

        .stat-box.card-rank { border:2px solid ${printBwMode ? '#000000' : '#0284c7'}; background:${printBwMode ? '#ffffff' : '#f0f9ff'}; }
        .stat-box.card-rank .stat-label { background:${printBwMode ? '#000000' : '#0284c7'}; border-bottom:1.5px solid #000000; }
        .stat-box.card-rank .stat-val { color:${printBwMode ? '#000000' : '#0369a1'}; }

        .stat-box.card-pass { border:2px solid ${printBwMode ? '#000000' : '#059669'}; background:${printBwMode ? '#ffffff' : '#f0fdf4'}; }
        .stat-box.card-pass .stat-label { background:${printBwMode ? '#000000' : '#059669'}; border-bottom:1.5px solid #000000; }
        .stat-box.card-pass .stat-val { color:${printBwMode ? '#000000' : '#15803d'}; }

        .stat-box.card-fail { border:2px solid ${printBwMode ? '#000000' : '#dc2626'}; background:${printBwMode ? '#ffffff' : '#fef2f2'}; }
        .stat-box.card-fail .stat-label { background:${printBwMode ? '#000000' : '#dc2626'}; border-bottom:1.5px solid #000000; }
        .stat-box.card-fail .stat-val { color:${printBwMode ? '#000000' : '#b91c1c'}; }
        
        .signatures { margin-top:40px; display:flex; justify-content:space-between; position:relative; z-index:1; padding:0 30px; }
        .sig { border-top:1.5px solid #475569; width:180px; text-align:center; font-weight:700; padding-top:5px; font-size:12.5px; color:#334155; }
        
        @media print { 
          @page { size:A4 portrait; margin:7mm; } 
          body { padding:0; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
          * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
          .main-table th { 
            background-color:${headerBg} !important; 
            color:${headerColor} !important; 
            border:1.5px solid #0f172a !important; 
            -webkit-print-color-adjust:exact !important; 
            print-color-adjust:exact !important; 
          }
          .grade-table-wrap th { 
            background-color:${headerBg} !important; 
            color:${headerColor} !important; 
            border:1.5px solid #0f172a !important; 
            -webkit-print-color-adjust:exact !important; 
            print-color-adjust:exact !important; 
          }
        }
      </style></head><body>
        <div class="card ${fontClass}">
          <div class="watermark">
            ${info.logo ? `<img src="${info.logo}" class="watermark-logo" alt="Watermark Logo" />` : ''}
          </div>
          
          <div class="header" style="display:flex; justify-content:center; align-items:center; position:relative; min-height:75px; ${printHeader ? '' : 'visibility:hidden;'}">
            <div style="position:absolute; left:0;">
              ${info.logo ? `<img src="${info.logo}" style="max-height:75px; max-width:130px; object-fit:contain;">` : ''}
            </div>
            <div style="flex:1; text-align:center; padding: 0 130px;">
              <h1 style="white-space:nowrap; margin:0 0 3px 0;">${isBn ? info.schoolNameBn : info.schoolName}</h1>
              <p style="margin:0;">${isBn ? info.address_bn : info.address_en}</p>
            </div>
          </div>
          
          <div class="exam-title">${examName} - ${selYear}</div>
          
          <div class="top-section">
            <div style="flex:1;">
              <div style="margin-bottom:8px; font-size:12.5px; color:#475569;">ID No. <b style="color:#0f172a;">${selectedStudent.aRegId || selectedStudent.id}</b></div>
              <div class="title">${L.title}</div>
              <table class="info-table">
                <tr><td class="label">${L.name}</td><td class="colon">:</td><td class="val">${isBn ? (selectedStudent.aNameBn || selectedStudent.aNameEn) : (selectedStudent.aNameEn || selectedStudent.aNameBn)}</td></tr>
                <tr><td class="label">${L.fName}</td><td class="colon">:</td><td class="val">${isBn ? (selectedStudent.aFatherBn || selectedStudent.aFatherEn || '-') : (selectedStudent.aFatherEn || selectedStudent.aFatherBn || '-')}</td></tr>
                <tr><td class="label">${L.mName}</td><td class="colon">:</td><td class="val">${isBn ? (selectedStudent.aMotherBn || selectedStudent.aMotherEn || '-') : (selectedStudent.aMotherEn || selectedStudent.aMotherBn || '-')}</td></tr>
                <tr><td class="label">${L.class}</td><td class="colon">:</td><td class="val">${effectiveStudent.aClass}${effectiveStudent.aSection ? ` (${effectiveStudent.aSection})` : ''}</td></tr>
                <tr><td class="label">${L.roll}</td><td class="colon">:</td><td class="val">${effectiveStudent.aRoll}</td></tr>
              </table>
            </div>
            
            <div style="margin-left:16px; margin-top:-10px; display:flex; flex-direction:column; align-items:flex-end;">
              ${(selectedStudent.photoUrl || selectedStudent.imageUrl || selectedStudent.profileImg || selectedStudent.image || selectedStudent.photo) ? `<div style="margin-bottom:8px;"><img src="${selectedStudent.photoUrl || selectedStudent.imageUrl || selectedStudent.profileImg || selectedStudent.image || selectedStudent.photo}" style="height:85px; width:75px; object-fit:cover; border:2px solid #1e3a8a; border-radius:4px; padding:1px;"></div>` : '<div style="height:85px; width:75px; border:1.5px solid #cbd5e1; border-radius:4px; margin-bottom:8px; display:flex; align-items:center; justify-content:center; font-size:10px; color:#94a3b8; background:#f8fafc;">Photo</div>'}
              <table class="grade-table-wrap">
                <tr><th>Letter Grade</th><th>Class Interval</th><th>Grade Point</th></tr>
                ${gradeTableRows}
              </table>
            </div>
          </div>
          
          <table class="main-table">
            <thead>
              <tr>${ths}</tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
          
          ${printAttendance && (curWorkingDays || curPresentDays) ? `
          <div style="margin-top:-8px; margin-bottom:14px; background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:8px; overflow:hidden; position:relative; z-index:1; font-size:12px;">
            <div style="padding:6px 14px; display:flex; justify-content:space-between; align-items:center; color:#334155; border-bottom:1px solid #e2e8f0;">
              <div>
                <span style="font-weight:700; color:#1e293b;">📅 ${isBn ? 'টার্মকালীন উপস্থিতি:' : 'Term Attendance:'}</span>
                <span style="margin-left:14px;">${isBn ? 'মোট কার্যদিবস' : 'Total Working Days'}: <b style="color:#0f172a;">${toBn(curWorkingDays || '0', isBn)}</b> ${isBn ? 'দিন' : 'days'}</span>
                <span style="margin-left:14px;">${isBn ? 'উপস্থিতি' : 'Present'}: <b style="color:#16a34a;">${toBn(curPresentDays || '0', isBn)}</b> ${isBn ? 'দিন' : 'days'}</span>
                <span style="margin-left:14px;">${isBn ? 'অনুপস্থিতি' : 'Absent'}: <b style="color:#dc2626;">${toBn(Math.max(0, (Number(curWorkingDays || 0) - Number(curPresentDays || 0))).toString(), isBn)}</b> ${isBn ? 'দিন' : 'days'}</span>
              </div>
              <div style="font-weight:700; color:#0369a1; background:#e0f2fe; padding:2px 10px; border-radius:12px; font-size:11.5px; border:1px solid #bae6fd;">
                ${isBn ? 'উপস্থিতির হার' : 'Attendance Rate'}: ${toBn(attPercent.toFixed(1), isBn)}%
              </div>
            </div>
            <div style="padding:6px 14px; background:${attRemarkBg}; display:flex; align-items:center; justify-content:space-between; font-size:11.5px; color:${attRemarkColor}; font-weight:600; -webkit-print-color-adjust:exact; print-color-adjust:exact;">
              <div>
                <strong style="color:${attRemarkTitleColor};">💬 ${isBn ? 'উপস্থিতি মন্তব্য:' : 'Attendance Remarks:'}</strong>
                <span style="margin-left:8px; color:${attRemarkColor};">${attRemarkText}</span>
              </div>
              <span style="font-size:10.5px; padding:2px 10px; border-radius:10px; background:${attPillBg}; border:1px solid ${attPillBorder}; color:${attRemarkTitleColor}; font-weight:700; white-space:nowrap; -webkit-print-color-adjust:exact; print-color-adjust:exact;">${attRatingLabel}</span>
            </div>
          </div>
          ` : ''}

          <div class="footer-boxes">
             <div class="stat-box card-blue">
                <div class="stat-label">${L.totalMarks}</div>
                <div class="stat-val">${myResult.totalMarks}</div>
             </div>
             <div class="stat-box card-gpa">
                <div class="stat-label">${L.finalGpa}</div>
                <div class="stat-val">${myResult.finalGPA.toFixed(2)} <span style="font-size:13px; font-weight:700; color:${isPassed ? '#15803d' : '#dc2626'}; margin-left:4px;">(${myResult.finalGrade})</span></div>
             </div>
             <div class="stat-box card-rank">
                <div class="stat-label">${L.rank}</div>
                <div class="stat-val">${myResult.rank}</div>
             </div>
             <div class="stat-box ${isPassed ? 'card-pass' : 'card-fail'}">
                <div class="stat-label">${L.remark}</div>
                <div class="stat-val" style="font-size:14.5px; font-weight:800; word-break:break-word;">${finalRemark || '-'}</div>
             </div>
          </div>

          <div class="signatures" style="${printFooter ? '' : 'visibility:hidden;'}">
            <div class="sig">${L.tSig}</div>
            <div class="sig">${L.pSig}</div>
          </div>
        </div>
        <script>setTimeout(()=>window.print(),800);</script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  const printCollectiveResult = async () => {
    if (!cClass) { alert('Class সিলেক্ট করুন!'); return; }
    if (!selYear || !selExam) { alert("Please select Year and Exam Term"); return; }
    
    setGenLoading(true);
    const info = getFullSchoolInfo();
    const data = await computeClassResults(cClass, cSection, selExam, selYear);
    setGenLoading(false);
    
    if (!data) { alert('কোনো ডাটা পাওয়া যায়নি!'); return; }

    let ths = `<th style="width:45px;">Roll</th><th style="text-align:left;min-width:140px;">Name</th>`;
    data.subjects.forEach((s) => { ths += `<th>${s.subjectBn || s.subjectEn}</th>` });
    ths += `<th style="width:60px;">Total</th><th style="width:75px;">GPA (w/o 4th)</th><th style="width:65px;">Final GPA</th><th style="width:55px;">Grade</th><th style="width:50px;">Rank</th>`;

    const trs = data.results.map((r) => {
      let row = `<tr><td style="text-align:center;font-weight:bold;">${r.student.aRoll}</td><td style="font-weight:600;">${r.student.aNameEn || r.student.aNameBn}</td>`;
      data.subjects.forEach((s) => {
        const isFourth = r.fourthSubjectResult?.id === s.code;
        const m = isFourth ? r.fourthSubjectResult : r.mainSubjectResults.find(x => x.id === s.code);
        if (m) {
            row += `<td style="text-align:center;${isFourth ? 'background:#f8fafc;' : ''}">${m.obtained ?? '-'}<br><small style="color:${m.grade === 'F' ? '#dc2626' : '#2563eb'};font-weight:bold;">(${m.grade})${isFourth ? ' [4th]' : ''}</small></td>`;
        } else {
            row += `<td style="text-align:center;color:#94a3b8;">-</td>`;
        }
      });
      row += `<td style="text-align:center;font-weight:bold;">${r.totalMarks}</td>
              <td style="text-align:center;font-weight:bold;color:#64748b;">${r.gpaWithout4th}</td>
              <td style="text-align:center;font-weight:bold;color:#1e40af;background:#eff6ff;">${r.finalGPA}</td>
              <td style="text-align:center;font-weight:bold;color:${r.finalGrade === 'F' ? '#dc2626' : '#15803d'};">${r.finalGrade}</td>
              <td style="text-align:center;font-weight:bold;color:#0284c7;">${r.rank}</td></tr>`;
      return row;
    }).join('');

    const html = `<!DOCTYPE html><html><head><title>Collective Result - ${cClass} (${selExam})</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&display=swap" rel="stylesheet">
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:'Tiro Bangla', Arial, sans-serif; padding:15px; background:white; color:#1e293b; }
        .header { display:flex; align-items:center; justify-content:center; gap: 16px; margin-bottom:12px; border-bottom:2px solid #e2e8f0; padding-bottom:10px; }
        .header img { height:55px; object-fit:contain; }
        .header-text { text-align:left; }
        .header-text h1 { margin:0 0 2px 0; color:#1e3a8a; font-size:22px; font-weight:800; }
        .header-text h3 { margin:0; font-size: 14px; color:#475569; }
        .info-bar { display:flex; justify-content:space-between; font-weight:700; margin-bottom:12px; background:linear-gradient(135deg, #f1f5f9, #e2e8f0); padding:9px 14px; border-radius:8px; font-size:13px; color:#334155; }
        table { width:100%; border-collapse:collapse; font-size:11px; table-layout:auto; }
        th, td { border:1px solid #cbd5e1; padding:5px 4px; word-break:break-word; }
        th { background:#1e3a8a; color:white; text-align:center; font-size:10.5px; font-weight:700; line-height:1.2; }
        tr:nth-child(even) td { background:#f8fafc; }
        .footer-signatures { margin-top:35px; display:flex; justify-content:space-between; page-break-inside:avoid; padding:0 30px; }
        .signature-box { border-top:1.5px solid #475569; padding-top:6px; width:180px; text-align:center; font-weight:700; font-size:12px; color:#334155; }
        .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 320px; height: 320px; opacity: 0.08; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .watermark img { width: 100%; height: 100%; object-fit: contain; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        @media print { 
          @page { size:A4 landscape; margin:8mm; } 
          table { page-break-inside:auto; }
          tr { page-break-inside:avoid; page-break-after:auto; }
          thead { display:table-header-group; }
          body { padding:0; }
        }
      </style></head><body>
        <div class="watermark">${info.logo ? `<img src="${info.logo}" alt="Watermark" />` : ''}</div>
        <div class="header" style="position: relative; z-index: 1;">
          ${info.logo ? `<div><img src="${info.logo}"></div>` : ''}
          <div class="header-text">
            <h1>${info.schoolNameBn}</h1>
            <h3>${selExam} - ${selYear} (সম্মিলিত রেজাল্ট শিট)</h3>
          </div>
        </div>
        <div class="info-bar"><span>শ্রেণি: ${cClass} | শাখা: ${cSection || 'সব শাখা'}</span><span>মোট পরীক্ষার্থী: ${data.results.length} জন</span></div>
        <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
        <div class="footer-signatures"><div class="signature-box">শ্রেণি শিক্ষকের স্বাক্ষর</div><div class="signature-box">অধ্যক্ষের স্বাক্ষর</div></div>
        <script>setTimeout(()=>window.print(),800);</script>
      </body></html>`;

    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
  };

  return (
    <div className={styles.container}>
      {/* Modern Header Banner */}
      <div style={{
        background: '#ffffff',
        border: '1.5px solid #e2e8f0',
        borderLeft: '6px solid #2563eb',
        borderRadius: '16px',
        padding: '20px 26px',
        marginBottom: '24px',
        boxShadow: '0 4px 15px -3px rgba(0, 0, 0, 0.05)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '15px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            background: '#eff6ff',
            border: '1.5px solid #bfdbfe',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '24px'
          }}>
            📋
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#1e3a8a', letterSpacing: '0.2px' }}>
              Results & Academic Reports
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#475569', fontWeight: '500' }}>
              রিপোর্ট কার্ড, প্রগ্রেস রিপোর্ট এবং সম্মিলিত রেজাল্ট শিট প্রিন্ট ও ডাউনলোড করুন
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button 
            type="button" 
            onClick={() => { fetchConfigs(); toast.success('ডাটা সফলভাবে রিফ্রেশ হয়েছে!'); }}
            style={{ 
              background: '#eff6ff', 
              color: '#1d4ed8', 
              border: '1.5px solid #bfdbfe', 
              padding: '6px 14px', 
              borderRadius: '20px', 
              cursor: 'pointer', 
              fontWeight: '700', 
              fontSize: '12.5px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            🔄 ডাটা রিফ্রেশ
          </button>
          <span style={{
            background: '#f8fafc',
            color: '#1e3a8a',
            border: '1.5px solid #cbd5e1',
            padding: '7px 16px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: '700',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            🎓 Year: {selYear}
          </span>
        </div>
      </div>

      {/* Student Search Section */}
      <div style={{
        background: 'white',
        padding: '20px 24px',
        borderRadius: '14px',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.04)',
        border: '1px solid #e2e8f0',
        marginBottom: '22px'
      }}>
        <div style={{ fontSize: '14px', fontWeight: '700', color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>🔍</span> শিক্ষার্থী অনুসন্ধান করুন (Search Student)
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '240px', position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input 
              type="text" 
              placeholder="Student ID, Name বা Roll লিখুন..." 
              value={searchQuery} 
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
              onClick={(e) => e.target.focus()}
              autoComplete="off"
              style={{
                width: '100%',
                padding: '11px 42px 11px 16px',
                border: '1.5px solid #cbd5e1',
                borderRadius: '8px',
                fontSize: '14px',
                outline: 'none',
                background: '#ffffff',
                transition: 'border 0.2s',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedStudent(null);
                  setSearchResults([]);
                  setShowResults(false);
                }}
                style={{
                  position: 'absolute',
                  right: '10px',
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '24px',
                  height: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748b',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 'bold'
                }}
                title="মুছুন / Clear"
              >
                ✕
              </button>
            )}
          </div>
          <select 
            value={classFilter} 
            onChange={(e) => setClassFilter(e.target.value)}
            style={{
              width: '180px',
              padding: '11px 14px',
              border: '1.5px solid #cbd5e1',
              borderRadius: '8px',
              fontSize: '14px',
              outline: 'none',
              background: 'white'
            }}
          >
            <option value="">সকল ক্লাস (All Class)</option>
            {classesList.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
          <button 
            onClick={handleSearch}
            style={{
              background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
              color: 'white',
              border: 'none',
              padding: '11px 22px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '700',
              fontSize: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
              transition: 'all 0.2s'
            }}
          >
            খুঁজুন
          </button>
          {selectedStudent && (
            <button 
              onClick={() => {
                setSelectedStudent(null);
                setSearchQuery('');
                setSearchResults([]);
                setShowResults(false);
              }}
              style={{
                background: '#f8fafc',
                color: '#475569',
                border: '1.5px solid #cbd5e1',
                padding: '10px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '13px'
              }}
              title="নতুন শিক্ষার্থী দেখতে রিসেট করুন"
            >
              🔄 নতুন সার্চ
            </button>
          )}
        </div>

        {showResults && searchResults.length > 0 && (
          <div style={{
            marginTop: '16px',
            border: '1.5px solid #e2e8f0',
            borderRadius: '10px',
            overflow: 'hidden',
            maxHeight: '320px',
            overflowY: 'auto'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0' }}>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '700', color: '#475569' }}>ID</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '700', color: '#475569' }}>Name</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '700', color: '#475569' }}>Class</th>
                  <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: '700', color: '#475569' }}>Roll</th>
                  <th style={{ padding: '10px 14px', textAlign: 'center', fontWeight: '700', color: '#475569' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {searchResults.map((s) => {
                  const sEff = resolveStudentProfileForYear(s, selYear);
                  return (
                  <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 14px', color: '#64748b' }}>{s.aRegId || s.id}</td>
                    <td style={{ padding: '10px 14px', fontWeight: '700', color: '#1e293b' }}>{s.aNameEn || s.aNameBn}</td>
                    <td style={{ padding: '10px 14px', color: '#475569' }}>
                      {sEff.aClass} {sEff.aSection ? `(${sEff.aSection})` : ''}
                      {sEff.resolvedFromHistory && <span style={{ marginLeft: '6px', fontSize: '11px', color: '#2563eb', fontWeight: '600' }}>({selYear})</span>}
                    </td>
                    <td style={{ padding: '10px 14px', fontWeight: '600' }}>{sEff.aRoll}</td>
                    <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                      <button 
                        onClick={() => selectStudent(s)} 
                        style={{
                          background: '#2563eb',
                          color: 'white',
                          border: 'none',
                          padding: '6px 14px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          fontWeight: '700'
                        }}
                      >
                        Select ✓
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '20px',
        background: '#f1f5f9',
        padding: '6px',
        borderRadius: '12px',
        width: 'fit-content',
        flexWrap: 'wrap'
      }}>
        <button 
          onClick={() => setTab('report')} 
          style={{
            padding: '10px 20px',
            background: tab === 'report' ? '#2563eb' : 'transparent',
            color: tab === 'report' ? 'white' : '#64748b',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '14px',
            boxShadow: tab === 'report' ? '0 4px 10px rgba(37, 99, 235, 0.25)' : 'none',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          📄 ব্যক্তিগত রিপোর্ট কার্ড
        </button>
        <button 
          onClick={() => setTab('progress')} 
          style={{
            padding: '10px 20px',
            background: tab === 'progress' ? '#2563eb' : 'transparent',
            color: tab === 'progress' ? 'white' : '#64748b',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '14px',
            boxShadow: tab === 'progress' ? '0 4px 10px rgba(37, 99, 235, 0.25)' : 'none',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          📊 প্রগ্রেস রিপোর্ট
        </button>
        <button 
          onClick={() => setTab('collective')} 
          style={{
            padding: '10px 20px',
            background: tab === 'collective' ? '#2563eb' : 'transparent',
            color: tab === 'collective' ? 'white' : '#64748b',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '14px',
            boxShadow: tab === 'collective' ? '0 4px 10px rgba(37, 99, 235, 0.25)' : 'none',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          📑 সম্মিলিত রেজাল্ট শিট
        </button>
      </div>

      {/* Action Card */}
      <div style={{
        background: 'white',
        padding: '26px 28px',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        borderTop: '5px solid #2563eb',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)'
      }}>
        
        {/* Collective Filter */}
        {tab === 'collective' && (
           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '22px' }}>
              <div>
                 <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>Class সিলেক্ট করুন *</label>
                 <select value={cClass} onChange={(e) => { setCClass(e.target.value); setCSection(''); }} style={{ width: '100%', padding: '11px 14px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: 'white' }}>
                    <option value="">Select Class</option>
                    {getUniqueClassNames(classesList).map(name => <option key={name} value={name}>{name}</option>)}
                 </select>
              </div>
              <div>
                 <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>Section সিলেক্ট করুন (Optional)</label>
                 <select value={cSection} onChange={(e) => setCSection(e.target.value)} style={{ width: '100%', padding: '11px 14px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: 'white' }}>
                    <option value="">সব Section</option>
                    {cClass && getSectionsForClass(classesList, cClass).map(sec => <option key={sec} value={sec}>{sec}</option>)}
                 </select>
              </div>
           </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '22px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>একাডেমিক বছর (Year)</label>
            <select value={selYear} onChange={(e) => setSelYear(e.target.value)} style={{ width: '100%', padding: '11px 14px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: 'white' }}>
              {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#334155', marginBottom: '6px' }}>পরীক্ষা (Exam Term)</label>
            <select value={selExam} onChange={(e) => setSelExam(e.target.value)} style={{ width: '100%', padding: '11px 14px', border: '1.5px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', background: 'white' }}>
              <option value="">Select Exam</option>
              {exams.map(e => <option key={e.id || e.name} value={e.nameEn || e.name}>{e.nameEn || e.name}</option>)}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '24px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '600', color: '#1e293b' }}>
            <input type="checkbox" checked={printHeader} onChange={(e) => setPrintHeader(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: 'pointer' }} />
            🏫 স্কুলের হেডার (লোগো ও নাম) প্রিন্ট করুন
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '600', color: '#1e293b' }}>
            <input type="checkbox" checked={printFooter} onChange={(e) => setPrintFooter(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: '#2563eb', cursor: 'pointer' }} />
            ✍️ ফুটার (শিক্ষক ও অধ্যক্ষের স্বাক্ষর) প্রিন্ট করুন
          </label>
        </div>

        {/* Progress Report Specific Options */}
        {tab === 'progress' && (
          <div style={{
            background: 'linear-gradient(to right, #f0f9ff, #f8fafc)',
            border: '1.5px solid #bae6fd',
            borderRadius: '12px',
            padding: '16px 20px',
            marginBottom: '24px'
          }}>
            <div style={{ fontWeight: '700', fontSize: '14px', color: '#0369a1', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              ⚙️ প্রগ্রেস রিপোর্ট কাস্টমাইজেশন অপশন
            </div>
            
            <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center', marginBottom: printAttendance ? '14px' : '0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '600', color: '#0f172a' }}>
                <input 
                  type="checkbox" 
                  checked={printSubjectPosition} 
                  onChange={(e) => setPrintSubjectPosition(e.target.checked)} 
                  style={{ width: '18px', height: '18px', accentColor: '#0284c7', cursor: 'pointer' }} 
                />
                🏆 বিষয়ভিত্তিক মেধাক্রম (Subject Position - ১ম, ২য়, ৩য়) কলাম দেখান
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '600', color: '#0f172a' }}>
                <input 
                  type="checkbox" 
                  checked={printAttendance} 
                  onChange={(e) => setPrintAttendance(e.target.checked)} 
                  style={{ width: '18px', height: '18px', accentColor: '#0284c7', cursor: 'pointer' }} 
                />
                📅 টার্মকালীন উপস্থিতি (Attendance Summary) দেখান
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13.5px', fontWeight: '600', color: '#0f172a' }}>
                <input 
                  type="checkbox" 
                  checked={printBwMode} 
                  onChange={(e) => setPrintBwMode(e.target.checked)} 
                  style={{ width: '18px', height: '18px', accentColor: '#0f172a', cursor: 'pointer' }} 
                />
                ⬛ সাদা-কালো প্রিন্ট মোড (B&W / Monochrome - ফটোকপির জন্য উপযোগী)
              </label>
            </div>

            {/* Attendance Inputs Box */}
            {printAttendance && (
              <div style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '8px',
                padding: '14px 16px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '14px',
                alignItems: 'flex-end',
                marginTop: '10px'
              }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                    টার্ম শুরুর তারিখ (Start Date)
                  </label>
                  <input 
                    type="date" 
                    value={attStartDate} 
                    onChange={(e) => setAttStartDate(e.target.value)} 
                    style={{ padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} 
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                    টার্ম শেষের তারিখ (End Date)
                  </label>
                  <input 
                    type="date" 
                    value={attEndDate} 
                    onChange={(e) => setAttEndDate(e.target.value)} 
                    style={{ padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px' }} 
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleAutoCalculateAttendance()}
                  disabled={attLoading || !selectedStudent}
                  style={{
                    padding: '8px 14px',
                    background: '#0284c7',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12.5px',
                    fontWeight: '600',
                    cursor: attLoading || !selectedStudent ? 'not-allowed' : 'pointer',
                    opacity: attLoading || !selectedStudent ? 0.6 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  title={!selectedStudent ? 'প্রথমে স্টুডেন্ট সিলেক্ট করুন' : 'ডাটাবেস থেকে হাজিরা হিসাব করুন'}
                >
                  {attLoading ? '⏳ লোড হচ্ছে...' : '🔄 অটো হিসাব করুন'}
                </button>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginLeft: 'auto', flexWrap: 'wrap' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                      মোট কার্যদিবস
                    </label>
                    <input 
                      type="number" 
                      placeholder="যেমন: 85" 
                      value={attWorkingDays} 
                      onChange={(e) => handleWorkingDaysChange(e.target.value)} 
                      style={{ width: '100px', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '700' }} 
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                      উপস্থিত দিন
                    </label>
                    <input 
                      type="number" 
                      placeholder="যেমন: 82" 
                      value={attPresentDays} 
                      onChange={(e) => setAttPresentDays(e.target.value)} 
                      style={{ width: '100px', padding: '7px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '13px', fontWeight: '700', color: '#16a34a' }} 
                    />
                  </div>

                  {attWorkingDays && Number(attWorkingDays) > 0 && (
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#0369a1', background: '#e0f2fe', padding: '6px 10px', borderRadius: '6px', height: 'fit-content' }}>
                      হার: {((Number(attPresentDays || 0) / Number(attWorkingDays)) * 100).toFixed(1)}%
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '20px', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            {(tab === 'report' || tab === 'progress') && !selectedStudent && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#fef2f2', border: '1px solid #fca5a5', padding: '8px 14px', borderRadius: '8px', color: '#dc2626', fontWeight: '600', fontSize: '13.5px' }}>
                <span>⚠️</span> উপরে সার্চ করে একজন স্টুডেন্ট সিলেক্ট করুন!
              </div>
            )}
            {(tab === 'report' || tab === 'progress') && selectedStudent && (() => {
              const effSel = resolveStudentProfileForYear(selectedStudent, selYear);
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', background: '#f0fdf4', border: '1px solid #86efac', padding: '8px 14px', borderRadius: '8px', color: '#15803d', fontWeight: '700', fontSize: '13.5px' }}>
                  <span>✅</span> Selected: <span style={{ color: '#0f172a' }}>{selectedStudent.aNameEn || selectedStudent.aNameBn}</span> (Roll: {effSel.aRoll}, Class: {effSel.aClass}{effSel.resolvedFromHistory ? ` — ${selYear} শিক্ষাবর্ষ` : ''})
                </div>
              );
            })()}
            {genLoading && (
              <span style={{ color: '#d97706', fontWeight: '700', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                ⏳ Data loading...
              </span>
            )}
          </div>
          
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            {tab === 'report' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <label style={{ fontSize: '13px', fontWeight: '700', color: '#334155' }}>🎨 ডিজাইন টেমপ্লেট:</label>
                  <select 
                    value={selectedTemplate} 
                    onChange={(e) => setSelectedTemplate(e.target.value)}
                    style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #94a3b8', fontSize: '13px', fontWeight: '600', color: '#0f172a', background: '#fff', cursor: 'pointer' }}
                  >
                    {(availableTemplates.length > 0 ? availableTemplates : ALL_REPORT_TEMPLATES).map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <button 
                  onClick={() => printReportCard('bn')} 
                  disabled={!selectedStudent || genLoading} 
                  style={{ 
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                    color: 'white', 
                    border: 'none', 
                    padding: '12px 22px', 
                    borderRadius: '8px', 
                    cursor: !selectedStudent || genLoading ? 'not-allowed' : 'pointer', 
                    fontWeight: '700', 
                    fontSize: '14px', 
                    opacity: !selectedStudent || genLoading ? 0.5 : 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    transition: 'all 0.2s'
                  }}
                >
                  🖨️ বাংলায় প্রিন্ট (রিপোর্ট)
                </button>
                <button 
                  onClick={() => printReportCard('en')} 
                  disabled={!selectedStudent || genLoading} 
                  style={{ 
                    background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', 
                    color: 'white', 
                    border: 'none', 
                    padding: '12px 22px', 
                    borderRadius: '8px', 
                    cursor: !selectedStudent || genLoading ? 'not-allowed' : 'pointer', 
                    fontWeight: '700', 
                    fontSize: '14px', 
                    opacity: !selectedStudent || genLoading ? 0.5 : 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
                    transition: 'all 0.2s'
                  }}
                >
                  🖨️ English Print (Report)
                </button>
              </>
            )}

            {tab === 'progress' && (
              <>
                <button 
                  onClick={() => printProgressReport('bn')} 
                  disabled={!selectedStudent || genLoading} 
                  style={{ 
                    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                    color: 'white', 
                    border: 'none', 
                    padding: '12px 22px', 
                    borderRadius: '8px', 
                    cursor: !selectedStudent || genLoading ? 'not-allowed' : 'pointer', 
                    fontWeight: '700', 
                    fontSize: '14px', 
                    opacity: !selectedStudent || genLoading ? 0.5 : 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                    transition: 'all 0.2s'
                  }}
                >
                  🖨️ বাংলায় প্রিন্ট (প্রগ্রেস)
                </button>
                <button 
                  onClick={() => printProgressReport('en')} 
                  disabled={!selectedStudent || genLoading} 
                  style={{ 
                    background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', 
                    color: 'white', 
                    border: 'none', 
                    padding: '12px 22px', 
                    borderRadius: '8px', 
                    cursor: !selectedStudent || genLoading ? 'not-allowed' : 'pointer', 
                    fontWeight: '700', 
                    fontSize: '14px', 
                    opacity: !selectedStudent || genLoading ? 0.5 : 1, 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
                    transition: 'all 0.2s'
                  }}
                >
                  🖨️ English Print (Progress)
                </button>
              </>
            )}

            {tab === 'collective' && (
              <button 
                onClick={printCollectiveResult} 
                disabled={genLoading || !cClass} 
                style={{ 
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', 
                  color: 'white', 
                  border: 'none', 
                  padding: '12px 26px', 
                  borderRadius: '8px', 
                  cursor: genLoading || !cClass ? 'not-allowed' : 'pointer', 
                  fontWeight: '700', 
                  fontSize: '14px', 
                  opacity: genLoading || !cClass ? 0.5 : 1, 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(99, 102, 241, 0.25)',
                  transition: 'all 0.2s'
                }}
              >
                🖨️ প্রিন্ট সম্মিলিত রেজাল্ট শিট
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
