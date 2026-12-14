import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, getDoc, limit } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { MdSearch, MdPrint, MdRefresh, MdSchool, MdCheckCircle, MdCancel, MdInfo, MdAccountBalance } from 'react-icons/md';
import {
  groupMarksByStudent,
  getMarksListForStudent,
  resolveStudentProfileForYear,
  wasStudentEnrolledInYear,
  filterAndResolveClassStudentsForYear
} from '../../utils/academicResultHelper';
import styles from './GovtWebsiteTheme.module.css';

// Default Bangladesh Standard 7-tier Grading Rules
const DEFAULT_GRADING_RULES = [
  { min: 80, max: 100, grade: 'A+', point: 5.0, remarksEn: 'Outstanding', remarksBn: 'অসাধারণ' },
  { min: 70, max: 79, grade: 'A', point: 4.0, remarksEn: 'Excellent', remarksBn: 'চমৎকার' },
  { min: 60, max: 69, grade: 'A-', point: 3.5, remarksEn: 'Very Good', remarksBn: 'খুব ভালো' },
  { min: 50, max: 59, grade: 'B', point: 3.0, remarksEn: 'Good', remarksBn: 'ভাল' },
  { min: 40, max: 49, grade: 'C', point: 2.0, remarksEn: 'Satisfactory', remarksBn: 'সন্তোষজনক' },
  { min: 33, max: 39, grade: 'D', point: 1.0, remarksEn: 'Needs Improvement', remarksBn: 'উন্নতির প্রয়োজন' },
  { min: 0, max: 32, grade: 'F', point: 0.0, remarksEn: 'Fail', remarksBn: 'অনুত্তীর্ণ' }
];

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
  const lastDigit = num % 10;
  if (lastDigit === 1) return toBnDigits(num) + 'ম';
  if (lastDigit === 2 || lastDigit === 3) return toBnDigits(num) + 'য়';
  if (lastDigit === 4) return toBnDigits(num) + 'র্থ';
  return toBnDigits(num) + 'তম';
}

export function getEnOrdinal(n) {
  if (!n || isNaN(n)) return '-';
  const num = parseInt(n, 10);
  const s = ["th", "st", "nd", "rd"];
  const v = num % 100;
  return num + (s[(v - 20) % 10] || s[v] || s[0]);
}

function calculateGrade(obtained, fullMarks, rules) {
  if (obtained === null || fullMarks <= 0) return { grade: '-', gp: 0 };
  const percent = (obtained / fullMarks) * 100;
  for (const r of rules) {
    if (percent >= Number(r.min || 0)) {
      return { grade: r.grade, gp: Number(r.point !== undefined ? r.point : (r.gp || 0)) };
    }
  }
  return { grade: 'F', gp: 0 };
}

export function getFinalRemark(finalGPA, finalGrade, failCount, isBn, rules) {
  const grade = (finalGrade || '').trim().toUpperCase();
  const gpa = Number(finalGPA || 0);
  const rList = (rules && rules.length > 0) ? rules : DEFAULT_GRADING_RULES;

  if (failCount > 0 || grade === 'F') {
    return isBn ? 'অনুত্তীর্ণ' : 'Fail';
  }

  let matched = rList.find(r => (r.grade || '').trim().toUpperCase() === grade);
  if (!matched && gpa > 0) {
    const sorted = [...rList].sort((a, b) => Number(b.point || 0) - Number(a.point || 0));
    matched = sorted.find(r => gpa >= Number(r.point || 0));
  }

  if (matched) {
    const remark = isBn
      ? (matched.remarksBn?.trim() || matched.remarksEn?.trim())
      : (matched.remarksEn?.trim() || matched.remarksBn?.trim());
    if (remark) return remark;
  }

  if (isBn) {
    if (gpa >= 5) return 'অসাধারণ';
    if (gpa >= 4) return 'খুব ভালো';
    if (gpa >= 3.5) return 'ভালো';
    if (gpa >= 3) return 'সন্তোষজনক';
    return 'চলনসই';
  } else {
    if (gpa >= 5) return 'Outstanding';
    if (gpa >= 4) return 'Very Good';
    if (gpa >= 3.5) return 'Good';
    if (gpa >= 3) return 'Satisfactory';
    return 'Pass';
  }
}

const DynamicResultSearch = ({ 
  schoolId, 
  schoolNameBn: propNameBn, 
  schoolNameEn: propNameEn, 
  logoUrl: propLogo, 
  eiin: propEiin,
  schoolCode: propCode,
  address: propAddress,
  phone: propPhone,
  email: propEmail,
  isGovt = true 
}) => {
  // Dynamic options loaded from school database
  const [years, setYears] = useState([]);
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [gradingRules, setGradingRules] = useState(DEFAULT_GRADING_RULES);
  const [schoolInfo, setSchoolInfo] = useState({
    nameBn: propNameBn || '',
    nameEn: propNameEn || '',
    logoUrl: propLogo || '',
    eiin: propEiin || '',
    schoolCode: propCode || '',
    address: propAddress || '',
    phone: propPhone || '',
    email: propEmail || ''
  });
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Form selections
  const [resYear, setResYear] = useState('');
  const [resTerm, setResTerm] = useState('');
  const [resClass, setResClass] = useState('');
  const [resRoll, setResRoll] = useState('');

  // Search Results State
  const [resLoading, setResLoading] = useState(false);
  const [resData, setResData] = useState(null);
  const [resError, setResError] = useState('');
  const [resSearched, setResSearched] = useState(false);

  // Sync props to schoolInfo or fetch fallback from schools/{schoolId}
  useEffect(() => {
    if (!schoolId) return;

    const fetchSchoolInfo = async () => {
      try {
        const sSnap = await getDoc(doc(db, 'schools', schoolId));
        if (sSnap.exists()) {
          const sData = sSnap.data();
          setSchoolInfo(prev => ({
            nameBn: propNameBn || sData.schoolNameBn || sData.nameBn || prev.nameBn || 'বিদ্যালয়ের নাম',
            nameEn: propNameEn || sData.schoolNameEn || sData.nameEn || prev.nameEn || '',
            logoUrl: propLogo || sData.logoUrl || sData.logo || prev.logoUrl || '',
            eiin: propEiin || sData.eiin || prev.eiin || '',
            schoolCode: propCode || sData.schoolCode || prev.schoolCode || '',
            address: propAddress || sData.address_bn || sData.address || sData.addressEn || prev.address || '',
            phone: propPhone || sData.phone || prev.phone || '',
            email: propEmail || sData.email || sData.adminEmail || prev.email || ''
          }));
        }
      } catch (err) {
        console.warn("Could not fetch school branding:", err);
      }
    };

    fetchSchoolInfo();
  }, [schoolId, propNameBn, propNameEn, propLogo, propEiin, propCode, propAddress, propPhone, propEmail]);

  // Fetch dynamic classes, exams, years, and grading rules from school database
  useEffect(() => {
    if (!schoolId) return;

    const fetchAcademicSettings = async () => {
      setLoadingConfig(true);
      try {
        const classSet = new Set();
        const yearSet = new Set();
        const examMap = new Map(); // key: examName -> { id, name, nameEn, components }
        let currentActiveYear = '';

        // 1. Fetch from schools/{schoolId}/settings/academic
        try {
          const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
          if (acadSnap.exists()) {
            const data = acadSnap.data();
            
            // Classes
            if (Array.isArray(data.classes)) {
              data.classes.forEach(c => {
                const name = typeof c === 'object' ? (c.name || c.className || c.nameBn || c.nameEn || '') : String(c);
                if (name && name.trim()) classSet.add(name.trim());
              });
            }

            // Exams
            if (Array.isArray(data.exams)) {
              data.exams.forEach(e => {
                const eName = (e.nameEn || e.name || e.nameBn || '').trim();
                const eNameBn = (e.nameBn || e.name || '').trim();
                if (eName || eNameBn) {
                  const key = (eName || eNameBn).toLowerCase();
                  examMap.set(key, {
                    id: e.id || eName,
                    name: eName || eNameBn,
                    nameEn: e.nameEn || eName,
                    nameBn: eNameBn,
                    components: Array.isArray(e.components) ? e.components : []
                  });
                }
              });
            }

            // Academic Years
            if (Array.isArray(data.academicYears)) {
              data.academicYears.forEach(y => {
                const yVal = typeof y === 'object' ? String(y.year || '') : String(y);
                if (yVal && yVal.trim()) yearSet.add(yVal.trim());
              });
            }

            if (data.currentYear) {
              const cy = String(data.currentYear).trim();
              if (cy) {
                currentActiveYear = cy;
                yearSet.add(cy);
              }
            }

            // Grading rules
            if (Array.isArray(data.gradingRules) && data.gradingRules.length > 0) {
              const sortedRules = [...data.gradingRules].sort((a, b) => Number(b.min) - Number(a.min));
              setGradingRules(sortedRules);
            }
          }
        } catch (acadErr) {
          console.warn("Could not load academic settings doc:", acadErr);
        }

        // 2. Query marks collection to collect any real saved years, terms, and classes
        try {
          const marksSnap = await getDocs(query(collection(db, 'schools', schoolId, 'marks'), limit(300)));
          marksSnap.forEach(d => {
            const m = d.data();
            if (m.year) {
              const yStr = String(m.year).trim();
              if (yStr) yearSet.add(yStr);
            }
            if (m.term) {
              const tStr = String(m.term).trim();
              if (tStr && !examMap.has(tStr.toLowerCase())) {
                examMap.set(tStr.toLowerCase(), {
                  id: `mark_term_${tStr}`,
                  name: tStr,
                  nameEn: tStr,
                  nameBn: tStr,
                  components: []
                });
              }
            }
            if (m.class) {
              const cStr = String(m.class).trim();
              if (cStr) classSet.add(cStr);
            }
          });
        } catch (marksErr) {
          console.warn("Marks collection inspection error for options:", marksErr);
        }

        // 3. Query students collection to collect any registered student classes & history years
        try {
          const stSnap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(300)));
          stSnap.forEach(d => {
            const s = d.data();
            if (s.aClass) {
              const scStr = String(s.aClass).trim();
              if (scStr) classSet.add(scStr);
            }
            if (s.aYear) {
              const syStr = String(s.aYear).trim();
              if (syStr) yearSet.add(syStr);
            }
            if (Array.isArray(s.academicHistory)) {
              s.academicHistory.forEach(h => {
                if (h?.fromClass && String(h.fromClass).trim()) classSet.add(String(h.fromClass).trim());
                if (h?.fromYear && String(h.fromYear).trim()) yearSet.add(String(h.fromYear).trim());
              });
            }
          });
        } catch (stErr) {
          console.warn("Students collection inspection error for classes:", stErr);
        }

        // Convert sets to sorted arrays
        const loadedYears = Array.from(yearSet).sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
        const loadedExams = Array.from(examMap.values());
        const loadedClasses = Array.from(classSet).sort((a, b) => a.localeCompare(b, 'bn'));

        setYears(loadedYears);
        setExams(loadedExams);
        setClasses(loadedClasses);

        // Initial Selected Values
        const initialYear = (currentActiveYear && loadedYears.includes(currentActiveYear))
          ? currentActiveYear
          : (loadedYears[0] || '2026');
        setResYear(initialYear);
        setResTerm(loadedExams[0]?.name || '1st Term');
        setResClass(''); // Default to 'সকল শ্রেণি'
      } catch (err) {
        console.error("Error loading dynamic academic options for result search:", err);
      } finally {
        setLoadingConfig(false);
      }
    };

    fetchAcademicSettings();
  }, [schoolId]);

  // Execute Search & Compute Result Summary
  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    const cleanRoll = resRoll.trim();
    if (!cleanRoll) {
      setResError('অনুগ্রহ করে শিক্ষার্থীর রোল অথবা রেজিস্ট্রেশন নম্বর লিখুন');
      return;
    }

    setResLoading(true);
    setResError('');
    setResData(null);
    setResSearched(true);

    try {
      // 1. Fetch Academic Settings for exam components & grading rules
      let acadExams = exams;
      let rules = gradingRules;
      try {
        const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (acadSnap.exists()) {
          const acadData = acadSnap.data();
          if (Array.isArray(acadData.exams) && acadData.exams.length > 0) {
            acadExams = acadData.exams;
          }
          if (Array.isArray(acadData.gradingRules) && acadData.gradingRules.length > 0) {
            rules = [...acadData.gradingRules].sort((a, b) => Number(b.min) - Number(a.min));
          }
        }
      } catch (aErr) {
        console.warn("Could not reload academic settings:", aErr);
      }

      // Match exam object
      const selectedExamObj = acadExams.find(
        e => (e.nameEn && e.nameEn.toLowerCase() === resTerm.toLowerCase()) ||
             (e.name && e.name.toLowerCase() === resTerm.toLowerCase()) ||
             (e.nameBn && e.nameBn.toLowerCase() === resTerm.toLowerCase()) ||
             (e.id === resTerm)
      ) || { name: resTerm, nameEn: resTerm, components: [] };

      const examTerm = selectedExamObj.nameEn || selectedExamObj.name || resTerm;
      const validComps = Array.isArray(selectedExamObj.components) ? selectedExamObj.components : [];
      const hasComponents = validComps.length > 0;

      // 2. Fetch Marks for this school, year & exam first so promoted students can be resolved to their historical class/roll
      const yearTermMarkDocs = [];
      try {
        const marksSnap = await getDocs(collection(db, 'schools', schoolId, 'marks'));
        marksSnap.forEach(d => {
          const m = d.data();
          const yMatch = String(m.year || '').trim() === String(resYear).trim();
          const tName = String(m.term || '').trim().toLowerCase();
          const termMatch = !resTerm || 
            tName === String(resTerm).trim().toLowerCase() ||
            tName === String(selectedExamObj.name || '').trim().toLowerCase() ||
            tName === String(selectedExamObj.nameEn || '').trim().toLowerCase() ||
            tName === String(selectedExamObj.nameBn || '').trim().toLowerCase() ||
            (resTerm.includes('1st') && tName.includes('১ম')) ||
            (resTerm.includes('১ম') && tName.includes('1st'));

          if (yMatch && termMatch) {
            yearTermMarkDocs.push({ id: d.id, ...m });
          }
        });
      } catch (mErr) {
        console.warn("Marks query error:", mErr);
      }

      const yearMarksByKey = groupMarksByStudent(yearTermMarkDocs);

      // 3. Fetch Students & match against requested `resYear` (using academicHistory + year marks)
      const stSnap = await getDocs(collection(db, 'schools', schoolId, 'students'));
      let matchedStudent = null;
      let fallbackMatchedStudent = null;
      const allStudentsInSchool = [];

      stSnap.forEach(d => {
        const s = { id: d.id, ...d.data() };
        allStudentsInSchool.push(s);

        const sYearMarks = getMarksListForStudent(s, yearMarksByKey);
        const eff = resolveStudentProfileForYear(s, resYear, sYearMarks);
        const enrolled = wasStudentEnrolledInYear(s, resYear, eff, sYearMarks);

        const rMatch = String(eff.aRoll || '').trim() === cleanRoll;
        const regMatch = String(s.aRegId || '').trim() === cleanRoll || d.id === cleanRoll;
        const cardMatch = String(s.idCardNo || '').trim() === cleanRoll;
        const cMatch = !resClass || String(eff.aClass || '').trim().toLowerCase() === resClass.trim().toLowerCase();

        if ((rMatch || regMatch || cardMatch) && cMatch) {
          const resolvedCandidate = {
            ...s,
            aClass: eff.aClass,
            aSection: eff.aSection,
            aRoll: eff.aRoll,
            aYear: eff.aYear
          };
          if (enrolled && (!matchedStudent || eff.resolvedFromHistory || sYearMarks.length > 0)) {
            matchedStudent = resolvedCandidate;
          } else if (!fallbackMatchedStudent) {
            fallbackMatchedStudent = resolvedCandidate;
          }
        }
      });

      if (!matchedStudent) matchedStudent = fallbackMatchedStudent;

      if (!matchedStudent) {
        setResError(`উক্ত রোল বা রেজিস্ট্রেশন আইডি (${cleanRoll})-এর কোনো শিক্ষার্থী পাওয়া যায়নি। অনুগ্রহ করে সঠিক নম্বর দিয়ে পুনরায় চেষ্টা করুন।`);
        return;
      }

      const targetClass = matchedStudent.aClass || resClass;
      const targetSection = matchedStudent.aSection || '';

      // Classmates for ranking resolved for `resYear`
      const classmates = filterAndResolveClassStudentsForYear(
        allStudentsInSchool,
        targetClass,
        targetSection,
        resYear,
        yearMarksByKey,
        { allowEmptySection: true }
      );

      // 4. Fetch Subjects for this class directly from Firestore
      let subjects = [];
      try {
        const subSnap = await getDocs(collection(db, 'schools', schoolId, 'subjects'));
        subSnap.forEach(d => {
          const subData = { id: d.id, ...d.data() };
          if (!targetClass || !subData.class || String(subData.class).trim().toLowerCase() === String(targetClass).trim().toLowerCase()) {
            subjects.push(subData);
          }
        });
      } catch (subErr) {
        console.warn("Could not load subjects for class:", subErr);
      }

      // Filter year+term marks to targetClass
      const markDocs = yearTermMarkDocs.filter(m =>
        !targetClass || !m.class || String(m.class || '').trim().toLowerCase() === String(targetClass).trim().toLowerCase()
      );

      if (markDocs.length === 0) {
        setResError(`শিক্ষার্থীর তথ্য পাওয়া গেছে (${matchedStudent.aNameEn || matchedStudent.aNameBn || matchedStudent.name}), তবে ${resYear} শিক্ষাবর্ষের '${resTerm}' পরীক্ষার ফলাফল এখনও ডাটাবেজে প্রকাশিত হয়নি।`);
        return;
      }

      // Build marks lookup by student registration ID or roll
      const marksByStudent = {};
      markDocs.forEach(m => {
        const reg = String(m.studentRegId || m.studentRoll || m.studentId || '').trim();
        const roll = String(m.studentRoll || '').trim();
        const sCode = String(m.subjectCode || m.subjectId || '').trim();

        if (reg) {
          if (!marksByStudent[reg]) marksByStudent[reg] = {};
          marksByStudent[reg][sCode] = m;
        }
        if (roll && roll !== reg) {
          if (!marksByStudent[roll]) marksByStudent[roll] = {};
          marksByStudent[roll][sCode] = m;
        }
      });

      // 5. Compute Class Results across classmates for accurate Merit Position & Final Stats
      const fourthSubMinGp = 2.0;

      const computedResults = classmates.map(s => {
        let totalMarks = 0, totalMainGP = 0, failCount = 0;
        const mainSubjectResults = [];
        let fourthSubjectResult = null;

        subjects.forEach(sub => {
          const m = marksByStudent[String(s.aRegId || '').trim()]?.[sub.code] ||
                    marksByStudent[String(s.aRoll || '').trim()]?.[sub.code] ||
                    marksByStudent[s.id]?.[sub.code];

          let fullMarks = 0;
          let obtained = null;
          let compFullSum = 0;
          let compObtainedSum = 0;
          let hasCompEntry = false;

          if (hasComponents) {
            validComps.forEach(comp => {
              const compFull = Number(sub.examMarks?.[`${examTerm}_${comp}`] || sub.examMarks?.[`${selectedExamObj.nameBn}_${comp}`] || 0);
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

          if (m && (m.writtenMarks !== undefined || m.vivaMarks !== undefined || m.practicalMarks !== undefined)) {
            hasMainEntry = true;
            const w = Number(m.writtenMarks || 0);
            const v = Number(m.vivaMarks || 0);
            const p = Number(m.practicalMarks || 0);
            mainObtained = w + v + p;
          }

          fullMarks = compFullSum + mainFull;
          const hasEntry = hasCompEntry || hasMainEntry;

          if (hasEntry) {
            obtained = compObtainedSum + mainObtained;
          }

          const gradeInfo = calculateGrade(obtained, fullMarks, rules);
          const isFourth = sub.is4thSubject === true;

          const subResult = {
            code: sub.code,
            fullMarks,
            obtained,
            grade: gradeInfo.grade,
            gp: gradeInfo.gp,
            isFourth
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
          }
        }

        return {
          student: s,
          totalMarks,
          finalGPA,
          finalGrade,
          failCount,
          gpaWithout4th,
          rank: 1
        };
      });

      // Calculate class merit rank
      computedResults.sort((a, b) => (a.failCount !== b.failCount ? a.failCount - b.failCount : b.totalMarks - a.totalMarks));
      computedResults.forEach((r, i) => r.rank = i + 1);

      // Target student result
      const myResult = computedResults.find(r => r.student.id === matchedStudent.id || String(r.student.aRoll) === String(matchedStudent.aRoll));

      if (!myResult) {
        setResError(`শিক্ষার্থীর তথ্য পাওয়া গেছে, তবে ফলাফল প্রক্রিয়াকরণে কোনো তথ্য পাওয়া যায়নি।`);
        return;
      }

      const finalRemark = getFinalRemark(myResult.finalGPA, myResult.finalGrade, myResult.failCount, true, rules);
      const finalRemarkEn = getFinalRemark(myResult.finalGPA, myResult.finalGrade, myResult.failCount, false, rules);
      const isPassed = myResult.finalGrade !== 'F' && myResult.failCount === 0;

      setResData({
        student: matchedStudent,
        studentName: matchedStudent.aNameBn || matchedStudent.aNameEn || matchedStudent.name || 'শিক্ষার্থী',
        studentNameEn: matchedStudent.aNameEn || '',
        studentRoll: matchedStudent.aRoll || cleanRoll,
        studentRegId: matchedStudent.aRegId || matchedStudent.id || '-',
        studentClass: matchedStudent.aClass || targetClass,
        studentSection: matchedStudent.aSection || 'A',
        examYear: resYear,
        examTerm: resTerm,
        examName: selectedExamObj.nameBn ? `${selectedExamObj.nameBn} (${examTerm})` : examTerm,
        totalMarks: myResult.totalMarks,
        finalGPA: myResult.finalGPA,
        finalGrade: myResult.finalGrade,
        rank: myResult.rank,
        rankOrdinal: getBnOrdinal(myResult.rank),
        rankOrdinalEn: getEnOrdinal(myResult.rank),
        finalRemark,
        finalRemarkEn,
        isPassed
      });
    } catch (err) {
      console.error("Result search computation error:", err);
      setResError('ফলাফল অনুসন্ধানে সমস্যা হয়েছে। অনুগ্রহ করে ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
    } finally {
      setResLoading(false);
    }
  };

  // Dedicated Print for Online Verification Summary Slip (Discloses summary only with prominent office notice)
  const handlePrintSummarySlip = () => {
    if (!resData) return;

    const printWin = window.open('', '_blank', 'width=800,height=850');
    if (!printWin) {
      window.print();
      return;
    }

    const {
      nameBn = 'বিদ্যালয়ের নাম',
      nameEn = '',
      logoUrl = '',
      address = ''
    } = schoolInfo;

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="UTF-8">
        <title>অনলাইন ফলাফল বিবরণী - ${resData.studentName} (${resData.studentRoll})</title>
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
          * { margin:0; padding:0; box-sizing:border-box; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
          body { font-family:'Hind Siliguri',Arial,sans-serif; background:white; padding:20px; color:#1e293b; font-size:13px; }
          .summary-card { max-width:650px; margin:0 auto; border:2px solid #006a4e; border-radius:10px; padding:24px 28px; position:relative; background:#ffffff; }
          .header { text-align:center; border-bottom:2px solid #006a4e; padding-bottom:12px; margin-bottom:16px; }
          .logo { height:55px; max-width:90px; object-fit:contain; margin-bottom:4px; }
          .school-bn { font-size:20px; font-weight:700; color:#006a4e; margin:0; }
          .school-en { font-size:12.5px; color:#475569; margin:2px 0 0 0; }
          .school-addr { font-size:11.5px; color:#64748b; margin-top:2px; }
          
          .doc-badge { display:inline-block; background:#006a4e; color:#ffffff; font-size:12px; font-weight:700; padding:3px 14px; border-radius:20px; margin-top:8px; }
          
          .info-table { width:100%; border-collapse:collapse; margin-bottom:16px; font-size:13px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; overflow:hidden; }
          .info-table td { padding:7px 12px; border-bottom:1px solid #e2e8f0; }
          .info-table td.lbl { width:150px; font-weight:600; color:#475569; }
          .info-table td.val { font-weight:700; color:#0f172a; }

          .badges-grid { display:grid; grid-template-columns:repeat(2, 1fr); gap:12px; margin-bottom:18px; }
          .badge-box { border-radius:8px; padding:12px; text-align:center; border:1.5px solid #cbd5e1; }
          .badge-box.status-pass { background:#f0fdf4; border-color:#86efac; color:#166534; }
          .badge-box.status-fail { background:#fef2f2; border-color:#fca5a5; color:#991b1b; }
          .badge-box.gpa { background:#faf5ff; border-color:#c084fc; color:#6b21a8; }
          .badge-box.marks { background:#eff6ff; border-color:#93c5fd; color:#1e40af; }
          .badge-box.rank { background:#f0f9ff; border-color:#7dd3fc; color:#0369a1; }
          .badge-title { font-size:11px; font-weight:700; text-transform:uppercase; margin-bottom:4px; opacity:0.85; }
          .badge-val { font-size:20px; font-weight:800; line-height:1.2; }

          .notice-box { background:#fffbeb; border:1.5px dashed #f59e0b; border-radius:8px; padding:12px 14px; font-size:12px; color:#92400e; line-height:1.5; margin-top:14px; }
          .footer-note { text-align:center; font-size:10.5px; color:#94a3b8; margin-top:16px; border-top:1px solid #e2e8f0; padding-top:8px; }

          @media print {
            @page { size: A4 portrait; margin: 15mm; }
            body { padding:0; }
            .summary-card { border:1.5px solid #006a4e; }
          }
        </style>
      </head>
      <body>
        <div class="summary-card">
          <div class="header">
            ${logoUrl ? `<img src="${logoUrl}" class="logo" alt="Logo" />` : ''}
            <h1 class="school-bn">${nameBn || nameEn}</h1>
            ${nameEn ? `<div class="school-en">${nameEn}</div>` : ''}
            <div class="school-addr">${address}</div>
            <div class="doc-badge">অনলাইন ফলাফল বিবরণী (Electronic Verification Slip)</div>
          </div>

          <table class="info-table">
            <tr>
              <td class="lbl">শিক্ষার্থীর নাম:</td>
              <td class="val">${resData.studentName} ${resData.studentNameEn ? `(${resData.studentNameEn})` : ''}</td>
            </tr>
            <tr>
              <td class="lbl">শ্রেণি ও শাখা:</td>
              <td class="val">${resData.studentClass}${resData.studentSection ? ` (শাখা: ${resData.studentSection})` : ''}</td>
            </tr>
            <tr>
              <td class="lbl">রোল নম্বর:</td>
              <td class="val">${toBnDigits(resData.studentRoll)} (${resData.studentRoll})</td>
            </tr>
            <tr>
              <td class="lbl">রেজিস্ট্রেশন / আইডি নং:</td>
              <td class="val">${resData.studentRegId}</td>
            </tr>
            <tr>
              <td class="lbl">পরীক্ষার নাম:</td>
              <td class="val">${resData.examName}</td>
            </tr>
            <tr>
              <td class="lbl">শিক্ষাবর্ষ:</td>
              <td class="val">${toBnDigits(resData.examYear)}</td>
            </tr>
          </table>

          <div class="badges-grid">
            <div class="badge-box ${resData.isPassed ? 'status-pass' : 'status-fail'}">
              <div class="badge-title">ফলাফলের অবস্থা (Status)</div>
              <div class="badge-val">${resData.isPassed ? 'উত্তীর্ণ (PASSED)' : 'অনুত্তীর্ণ (FAIL)'}</div>
            </div>
            <div class="badge-box gpa">
              <div class="badge-title">প্রাপ্ত জিপিএ ও গ্রেড</div>
              <div class="badge-val">GPA ${resData.finalGPA.toFixed(2)} (${resData.finalGrade})</div>
            </div>
            <div class="badge-box marks">
              <div class="badge-title">সর্বমোট প্রাপ্ত নম্বর</div>
              <div class="badge-val">${toBnDigits(resData.totalMarks)} (${resData.totalMarks})</div>
            </div>
            <div class="badge-box rank">
              <div class="badge-title">মেধা স্থান (Merit Position)</div>
              <div class="badge-val">${resData.rankOrdinal} (${resData.rankOrdinalEn})</div>
            </div>
          </div>

          <div class="notice-box">
            <strong>🏛️ মূল নম্বরপত্র ও প্রগ্রেস রিপোর্ট সংগ্রহ সংক্রান্ত জরুরি বিজ্ঞপ্তি:</strong><br />
            এটি শুধুমাত্র অনলাইনে প্রকাশিত ফলাফলের প্রাথমিক তথ্য যাচাই বিবরণী। সিলমোহর ও স্বাক্ষরযুক্ত মূল মার্কশীট এবং পূর্ণাঙ্গ অফিশিয়াল প্রগ্রেস রিপোর্ট সংগ্রহের জন্য শিক্ষার্থী বা অভিভাবককে সরাসরি বিদ্যালয় প্রশাসনিক দপ্তরে যোগাযোগ করার জন্য অনুরোধ করা হচ্ছে।
          </div>

          <div class="footer-note">
            প্রিন্ট সময়: ${new Date().toLocaleString('bn-BD')} | এটি সিস্টেম জেনারেটেড ইলেকট্রনিক বিবরণী
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(htmlContent);
    printWin.document.close();
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', padding: '10px 0' }}>
      {/* Search Input Box */}
      <div className={styles.resultSearchBox}>
        <div className={styles.resultSearchHeader}>
          <div>
            <h2 className={styles.resultSearchTitle} style={{ display: 'flex', alignItems: 'center' }}>
              <MdSearch style={{ fontSize: '24px', marginRight: '6px' }} /> পাবলিক রেজাল্ট সার্চ ও ফলাফল অনুসন্ধান
            </h2>
            <div className={styles.resultSearchSub}>
              শিক্ষার্থীর শিক্ষাবর্ষ, পরীক্ষা এবং রোল বা রেজিস্ট্রেশন নম্বর দিয়ে দ্রুত ফলাফলের সারসংক্ষেপ যাচাই করুন।
            </div>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.12)', padding: '4px 12px', borderRadius: '20px', fontSize: '11.5px', color: '#f8fafc', fontWeight: 600 }}>
            ⚡ তাৎক্ষণিক রেজাল্ট বাতায়ন
          </div>
        </div>

        <form onSubmit={handleSearch} className={styles.resultFormGrid} style={{ marginTop: '16px' }}>
          {/* Year */}
          <div className={styles.resultFormGroup}>
            <label className={styles.resultLabel}>শিক্ষাবর্ষ (Year) *</label>
            <select 
              value={resYear} 
              onChange={(e) => setResYear(e.target.value)} 
              className={styles.resultSelect}
              required
            >
              {years.length === 0 ? (
                <option value={new Date().getFullYear()}>{new Date().getFullYear()} শিক্ষাবর্ষ</option>
              ) : (
                years.map(y => (
                  <option key={y} value={y}>{y} শিক্ষাবর্ষ</option>
                ))
              )}
            </select>
          </div>

          {/* Exam Term */}
          <div className={styles.resultFormGroup}>
            <label className={styles.resultLabel}>পরীক্ষার নাম (Exam Name) *</label>
            <select 
              value={resTerm} 
              onChange={(e) => setResTerm(e.target.value)} 
              className={styles.resultSelect}
              required
            >
              {exams.length === 0 ? (
                <>
                  <option value="1st Term">১ম সাময়িক (1st Term)</option>
                  <option value="2nd Term">২য় সাময়িক (2nd Term)</option>
                  <option value="Final Term">বার্ষিক (Final Term)</option>
                </>
              ) : (
                exams.map((ex, i) => (
                  <option key={i} value={ex.nameEn || ex.name}>
                    {ex.nameBn ? `${ex.nameBn} (${ex.nameEn || ex.name})` : ex.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Class (Optional Filter) */}
          <div className={styles.resultFormGroup}>
            <label className={styles.resultLabel}>শ্রেণি (Class - ঐচ্ছিক)</label>
            <select 
              value={resClass} 
              onChange={(e) => setResClass(e.target.value)} 
              className={styles.resultSelect}
            >
              <option value="">সকল শ্রেণি (Auto Detect)</option>
              {classes.map((c, i) => (
                <option key={i} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* Roll / Reg ID */}
          <div className={styles.resultFormGroup}>
            <label className={styles.resultLabel}>শিক্ষার্থীর রোল বা রেজিস্ট্রেশন নং *</label>
            <input 
              type="text" 
              value={resRoll} 
              onChange={(e) => setResRoll(e.target.value)} 
              placeholder="রোল বা আইডি লিখুন"
              className={styles.resultInput}
              required
            />
          </div>

          {/* Submit Button */}
          <div className={styles.resultFormGroup} style={{ alignSelf: 'flex-end' }}>
            <button 
              type="submit" 
              className={styles.resultSearchBtn}
              disabled={resLoading || loadingConfig}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              {resLoading ? (
                <>
                  <span className={styles.spinner} style={{ width: '14px', height: '14px', border: '2px solid #fff', borderTopColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }}></span>
                  খোঁজা হচ্ছে...
                </>
              ) : (
                <>
                  <MdSearch style={{ fontSize: '18px' }} /> ফলাফল খুঁজুন
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Result Display Area */}
      <div style={{ marginTop: '24px' }}>
        {/* Error Alert */}
        {resError && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '12px', color: '#991b1b', marginBottom: '16px' }}>
            <MdCancel style={{ fontSize: '24px', flexShrink: 0 }} />
            <div style={{ fontSize: '14px', lineHeight: 1.5 }}>{resError}</div>
          </div>
        )}

        {/* Found Result Summary Card */}
        {resData && (
          <div className={styles.resultSlipCard} style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #cbd5e1', padding: '24px', boxShadow: '0 4px 14px rgba(0,0,0,0.06)' }}>
            {/* Header */}
            <div style={{ textAlign: 'center', borderBottom: '2px solid #006a4e', paddingBottom: '14px', marginBottom: '18px', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                {schoolInfo.logoUrl && (
                  <img src={schoolInfo.logoUrl} alt="Logo" style={{ height: '52px', maxWidth: '85px', objectFit: 'contain' }} />
                )}
                <div>
                  <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#006a4e' }}>
                    {schoolInfo.nameBn || schoolInfo.nameEn}
                  </h3>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    {schoolInfo.address || 'বাংলাদেশ'}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '10px' }}>
                <span style={{ display: 'inline-block', background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', fontSize: '12px', fontWeight: 700, padding: '3px 14px', borderRadius: '20px' }}>
                  অনলাইন ফলাফল বিবরণী (Online Result Summary)
                </span>
              </div>
            </div>

            {/* Student & Exam Info Grid */}
            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px 20px', fontSize: '13.5px' }}>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>শিক্ষার্থীর নাম:</span>{' '}
                  <strong style={{ color: '#0f172a' }}>{resData.studentName}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>শ্রেণি ও শাখা:</span>{' '}
                  <strong style={{ color: '#0f172a' }}>{resData.studentClass}{resData.studentSection ? ` (${resData.studentSection})` : ''}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>রোল নম্বর:</span>{' '}
                  <strong style={{ color: '#0f172a' }}>{toBnDigits(resData.studentRoll)} ({resData.studentRoll})</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>আইডি / রেজিস্ট্রেশন:</span>{' '}
                  <strong style={{ color: '#0f172a' }}>{resData.studentRegId}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>পরীক্ষার নাম:</span>{' '}
                  <strong style={{ color: '#1e40af' }}>{resData.examName}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', fontWeight: 600 }}>শিক্ষাবর্ষ:</span>{' '}
                  <strong style={{ color: '#0f172a' }}>{toBnDigits(resData.examYear)}</strong>
                </div>
              </div>
            </div>

            {/* 4 Summary Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '18px' }}>
              {/* Total Marks */}
              <div style={{ border: '2px solid #2563eb', borderRadius: '8px', background: '#eff6ff', overflow: 'hidden', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <div style={{ background: '#2563eb', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '5px 4px', letterSpacing: '0.4px' }}>
                  মোট প্রাপ্ত নম্বর (TOTAL)
                </div>
                <div style={{ padding: '10px 4px', fontSize: '20px', fontWeight: 800, color: '#1e40af', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {toBnDigits(resData.totalMarks)} ({resData.totalMarks})
                </div>
              </div>

              {/* Final GPA & Grade */}
              <div style={{ border: '2px solid #7c3aed', borderRadius: '8px', background: '#faf5ff', overflow: 'hidden', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <div style={{ background: '#7c3aed', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '5px 4px', letterSpacing: '0.4px' }}>
                  জিপিএ ও গ্রেড (GPA)
                </div>
                <div style={{ padding: '10px 4px', fontSize: '18px', fontWeight: 800, color: '#6d28d9', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  GPA {resData.finalGPA.toFixed(2)} <span style={{ fontSize: '13px', fontWeight: 700, marginLeft: '6px', color: resData.isPassed ? '#15803d' : '#dc2626' }}>({resData.finalGrade})</span>
                </div>
              </div>

              {/* Merit Position */}
              <div style={{ border: '2px solid #0284c7', borderRadius: '8px', background: '#f0f9ff', overflow: 'hidden', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <div style={{ background: '#0284c7', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '5px 4px', letterSpacing: '0.4px' }}>
                  মেধা স্থান (MERIT)
                </div>
                <div style={{ padding: '10px 4px', fontSize: '18px', fontWeight: 800, color: '#0369a1', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {resData.rankOrdinal} ({resData.rankOrdinalEn})
                </div>
              </div>

              {/* Status & Remarks */}
              <div style={{ border: `2px solid ${resData.isPassed ? '#059669' : '#dc2626'}`, borderRadius: '8px', background: resData.isPassed ? '#f0fdf4' : '#fef2f2', overflow: 'hidden', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <div style={{ background: resData.isPassed ? '#059669' : '#dc2626', color: '#ffffff', fontSize: '11px', fontWeight: 800, padding: '5px 4px', letterSpacing: '0.4px' }}>
                  ফলাফল (STATUS)
                </div>
                <div style={{ padding: '10px 4px', fontSize: '16px', fontWeight: 800, color: resData.isPassed ? '#15803d' : '#b91c1c', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {resData.isPassed ? `উত্তীর্ণ (${resData.finalRemark})` : 'অনুত্তীর্ণ (Fail)'}
                </div>
              </div>
            </div>

            {/* Official Copy Notice Banner */}
            <div style={{ background: '#fffbeb', border: '1.5px dashed #f59e0b', borderRadius: '8px', padding: '14px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start', marginBottom: '18px' }}>
              <MdAccountBalance style={{ fontSize: '28px', color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ fontSize: '13px', color: '#92400e', lineHeight: 1.6 }}>
                <strong style={{ fontSize: '13.5px', color: '#78350f', display: 'block', marginBottom: '3px' }}>
                  🏛️ মূল নম্বরপত্র ও অফিসিয়াল প্রগ্রেস রিপোর্ট সংগ্রহ সংক্রান্ত নোটিশ:
                </strong>
                এটি শুধুমাত্র অনলাইনে প্রদর্শিত প্রাথমিক ফলাফল যাচাই বিবরণী। নিরাপত্তার স্বার্থে সকল বিষয়ের বিস্তারিত নম্বরপত্র এবং সিলমোহর ও স্বাক্ষরযুক্ত মূল <strong>অফিসিয়াল প্রগ্রেস রিপোর্ট (Progress Report)</strong> সংগ্রহের জন্য শিক্ষার্থী বা অভিভাবককে প্রয়োজনীয় তথ্যসহ <strong>সরাসরি বিদ্যালয় প্রশাসনিক দপ্তরে</strong> যোগাযোগ করার জন্য অনুরোধ করা হচ্ছে।
              </div>
            </div>

            {/* Action Buttons */}
            <div className={styles.resultSlipActions} style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '14px' }}>
              <button 
                type="button" 
                className={styles.resultPrintBtn}
                onClick={handlePrintSummarySlip}
                style={{ padding: '9px 20px', fontSize: '13.5px', fontWeight: 700, borderRadius: '8px', background: '#006a4e', color: '#ffffff', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 2px 8px rgba(0, 106, 78, 0.25)' }}
                title="যাচাইকরণের জন্য সংক্ষিপ্ত ফলাফল স্লিপ প্রিন্ট করুন"
              >
                <MdPrint style={{ fontSize: '18px' }} /> সংক্ষিপ্ত বিবরণী প্রিন্ট করুন
              </button>
              <button 
                type="button" 
                className={styles.resultClearBtn}
                onClick={() => { setResData(null); setResSearched(false); }}
                style={{ padding: '9px 16px', fontSize: '13.5px', fontWeight: 600, borderRadius: '8px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <MdRefresh style={{ fontSize: '18px' }} /> নতুন অনুসন্ধান
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Helpful Instructions Card */}
      <div style={{ marginTop: '20px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 18px', display: 'flex', gap: '12px', alignItems: 'center' }}>
        <span style={{ fontSize: '24px' }}>💡</span>
        <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
          <strong>ফলাফল সংক্রান্ত সাধারণ নির্দেশিকা:</strong> ফলাফল অনুসন্ধানে কোনো ত্রুটি দেখা দিলে শিক্ষার্থীর সঠিক ভর্তি রোল অথবা রেজিস্ট্রেশন নম্বর দিয়ে পুনরায় চেষ্টা করুন। কোনো বিষয়ে সংশোধনের প্রয়োজন হলে সরাসরি বিদ্যালয় অফিসে যোগাযোগ করুন।
        </div>
      </div>
    </div>
  );
};

export default DynamicResultSearch;
