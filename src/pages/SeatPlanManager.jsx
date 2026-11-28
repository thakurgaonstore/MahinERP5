import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import styles from './SeatPlanManager.module.css';
import { useAuth } from '../context/AuthContext';

const SeatPlanManager = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [schoolInfo, setSchoolInfo] = useState({});
  const [classesList, setClassesList] = useState([]);
  
  const [form, setForm] = useState({
    year: new Date().getFullYear().toString(),
    roomNo: 'কক্ষ ১০১',
    exam: '1st Term Examination',
    // Print Format
    stickerType: 'auto', // 'auto' (ডিজিটাল ডেটা সহ) | 'manual' (হাতে লেখার ফাঁকা স্টিকার)
    showNameOnManual: false, // হাতে লেখার ফাঁকা স্টিকারে নামের ডট লাইন থাকবে কি না
    
    // Bench Settings
    totalBenches: '20', // এই রুমের মোট বেঞ্চ সংখ্যা
    benchStartNo: '1',  // শুরুর বেঞ্চ নং (যেমন ১০১ রুমে ১, ১০২ রুমে ২১)

    // Seating Mode
    seatMode: 'mixed3', // 'mixed3' | 'mixed2' | 'single'
    studentsPerBench: '3', // '1' | '2' | '3'
    seatSideFilter: 'all', // 'all' | 'left' | 'right' | 'middle'

    // Class 1 (Seat A - Left)
    className: '',
    section: '',
    c1FromRoll: '',
    c1ToRoll: '',
    c1ExcludedRolls: '', // ১ম শ্রেণির বাদ পড়া বা অনুপস্থিত রোল/রেজিঃ

    // Class 2 (Seat B - Middle or Right)
    partnerClass: '',
    partnerSection: '',
    c2FromRoll: '',
    c2ToRoll: '',
    c2ExcludedRolls: '', // ২য় শ্রেণির বাদ পড়া বা অনুপস্থিত রোল/রেজিঃ

    // Class 3 (Seat C - Right for mixed3)
    thirdClass: '',
    thirdSection: '',
    c3FromRoll: '',
    c3ToRoll: '',
    c3ExcludedRolls: '', // ৩য় শ্রেণির বাদ পড়া বা অনুপস্থিত রোল/রেজিঃ

    lang: 'bn'
  });
  
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (schoolSnap.exists()) setSchoolInfo(schoolSnap.data());

        const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (acadSnap.exists()) {
          const data = acadSnap.data();
          if (data.classes) {
            setClassesList(data.classes);
          }
        }
      } catch (err) {
        console.error('Error fetching configs:', err);
      }
    };
    if (schoolId) fetchConfigs();
  }, [schoolId]);

  const toBanglaNum = (num) => {
    const bn = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' };
    return String(num ?? '').replace(/\d/g, d => bn[d]);
  };

  const EXAM_NAMES_BN = {
    '1st Term Examination': '১ম সাময়িক পরীক্ষা',
    '2nd Term Examination': '২য় সাময়িক পরীক্ষা',
    'Final Examination': 'বার্ষিক পরীক্ষা',
    'Test Examination': 'নির্বাচনী পরীক্ষা'
  };

  const handleGenerate = async (type) => {
    if (!form.className) return alert("১ম শ্রেণি নির্বাচন করুন!");
    if (form.seatMode === 'mixed3') {
      if (!form.partnerClass) return alert("২য় শ্রেণি নির্বাচন করুন!");
      if (!form.thirdClass) return alert("৩য় শ্রেণি নির্বাচন করুন!");
    } else if (form.seatMode === 'mixed2') {
      if (!form.partnerClass) return alert("২য় শ্রেণি নির্বাচন করুন!");
    }

    setLoading(true);

    // ========================================================
    // MODE 1: MANUAL / BLANK STICKERS (হাতে লেখার ফাঁকা স্টিকার)
    // No database queries needed! Zero database load & instant!
    // ========================================================
    if (form.stickerType === 'manual') {
      if (type === 'seat') {
        printManualSeatPlanStickers();
      } else if (type === 'roomNotice') {
        printManualSeatPlanNotice();
      }
      setLoading(false);
      return;
    }

    // ========================================================
    // MODE 2: DIGITAL AUTO MODE (ক্লাস-ভিত্তিক রোল রেঞ্জ ও বাদ পড়া রোল সহ)
    // ========================================================
    try {
      // Helper to fetch and filter students of a specific class independently
      const fetchClassStudents = async (clsName, secName, fromRollStr, toRollStr, excludedRollsStr) => {
        let qSt;
        if (secName) {
          qSt = query(
            collection(db, 'schools', schoolId, 'students'), 
            where('aClass', '==', clsName),
            where('aSection', '==', secName)
          );
        } else {
          qSt = query(
            collection(db, 'schools', schoolId, 'students'), 
            where('aClass', '==', clsName)
          );
        }
        const snap = await getDocs(qSt);
        let list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));

        // Parse class-specific excluded rolls / registration IDs
        const excludedList = excludedRollsStr 
          ? excludedRollsStr.split(',').map(r => r.trim()).filter(Boolean) 
          : [];

        // Apply roll range and exclusions
        const fromR = parseInt(fromRollStr, 10);
        const toR = parseInt(toRollStr, 10);

        list = list.filter(st => {
          const r = parseInt(st.aRoll, 10);
          const rollStr = String(st.aRoll || '').trim();
          const regStr = String(st.aRegId || st.idCardNo || st.studentId || st.id || '').trim();

          // Check if excluded by exact Roll or Registration ID
          const isExcluded = excludedList.some(ex => 
            ex.toLowerCase() === rollStr.toLowerCase() || 
            (regStr && ex.toLowerCase() === regStr.toLowerCase())
          );
          if (isExcluded) return false;

          if (!isNaN(fromR) && r < fromR) return false;
          if (!isNaN(toR) && r > toR) return false;
          return true;
        });

        list.sort((a, b) => Number(a.aRoll || 0) - Number(b.aRoll || 0));

        // If total benches limit is set for the room
        const maxBenches = parseInt(form.totalBenches, 10);
        if (!isNaN(maxBenches) && maxBenches > 0) {
          if (form.seatMode === 'mixed3' || form.seatMode === 'mixed2') {
            list = list.slice(0, maxBenches);
          } else if (form.seatMode === 'single') {
            const perBench = parseInt(form.studentsPerBench || '2', 10);
            list = list.slice(0, maxBenches * perBench);
          }
        }

        return list;
      };

      // 1. Class 1 students
      const students1 = await fetchClassStudents(
        form.className, 
        form.section, 
        form.c1FromRoll, 
        form.c1ToRoll, 
        form.c1ExcludedRolls
      );
      if (students1.length === 0) {
        alert("১ম শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি (রোল রেঞ্জ চেক করুন)!");
        setLoading(false);
        return;
      }

      // 2. Class 2 students
      let partnerStudents = [];
      if (form.seatMode === 'mixed2' || form.seatMode === 'mixed3') {
        partnerStudents = await fetchClassStudents(
          form.partnerClass, 
          form.partnerSection, 
          form.c2FromRoll, 
          form.c2ToRoll, 
          form.c2ExcludedRolls
        );
        if (partnerStudents.length === 0) {
          alert("২য় শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি (রোল রেঞ্জ চেক করুন)!");
          setLoading(false);
          return;
        }
      }

      // 3. Class 3 students
      let thirdStudents = [];
      if (form.seatMode === 'mixed3') {
        thirdStudents = await fetchClassStudents(
          form.thirdClass, 
          form.thirdSection, 
          form.c3FromRoll, 
          form.c3ToRoll, 
          form.c3ExcludedRolls
        );
        if (thirdStudents.length === 0) {
          alert("৩য় শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি (রোল রেঞ্জ চেক করুন)!");
          setLoading(false);
          return;
        }
      }

      if (type === 'seat') {
        printDigitalSeatPlanStickers(students1, partnerStudents, thirdStudents);
      } else if (type === 'roomNotice') {
        printDigitalSeatPlanNotice(students1, partnerStudents, thirdStudents);
      }
    } catch (e) {
      console.error(e);
      alert("Error generating seat plan: " + e.message);
    }
    setLoading(false);
  };

  // ==========================================
  // HELPER: SEAT & BENCH ALLOCATION ENGINE (DIGITAL)
  // ==========================================
  const getAssignedSeats = (students1, students2 = [], students3 = []) => {
    const startBench = parseInt(form.benchStartNo || '1', 10) || 1;
    const perBench = parseInt(form.studentsPerBench || '3', 10) || 3;
    const isBn = form.lang === 'bn';
    const seatMode = form.seatMode;
    const sideFilter = form.seatSideFilter || 'all';

    const getPosInfo = (posIdx, maxPerBench) => {
      if (maxPerBench === 1) {
        return { label: isBn ? 'একক আসন' : 'Single Seat', badgeClass: 'badge-single', code: '1' };
      }
      if (maxPerBench === 2) {
        return posIdx === 0
          ? { label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left', code: 'A' }
          : { label: isBn ? 'ডান পাশ (Seat B)' : 'Right (Seat B)', badgeClass: 'badge-right', code: 'B' };
      }
      if (maxPerBench === 3) {
        if (posIdx === 0) return { label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left', code: 'A' };
        if (posIdx === 1) return { label: isBn ? 'মাঝের আসন (Seat B)' : 'Middle (Seat B)', badgeClass: 'badge-mid', code: 'B' };
        return { label: isBn ? 'ডান পাশ (Seat C)' : 'Right (Seat C)', badgeClass: 'badge-right', code: 'C' };
      }
      return { label: isBn ? `আসন ${toBanglaNum(posIdx + 1)}` : `Seat ${posIdx + 1}`, badgeClass: 'badge-single', code: `${posIdx + 1}` };
    };

    let assigned = [];

    if (seatMode === 'mixed3') {
      // 3 CLASSES SIDE BY SIDE (Seat A = Class 1, Seat B = Class 2, Seat C = Class 3)
      const maxLen = Math.max(students1.length, students2.length, students3.length);
      let currentBench = startBench;

      for (let i = 0; i < maxLen; i++) {
        // Seat A (Left) - Class 1
        if (students1[i]) {
          const pos = getPosInfo(0, 3);
          assigned.push({
            student: students1[i],
            benchNo: currentBench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: students1[i].aClass,
            sec: students1[i].aSection || '-'
          });
        }
        // Seat B (Middle) - Class 2
        if (students2[i]) {
          const pos = getPosInfo(1, 3);
          assigned.push({
            student: students2[i],
            benchNo: currentBench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: students2[i].aClass,
            sec: students2[i].aSection || '-'
          });
        }
        // Seat C (Right) - Class 3
        if (students3[i]) {
          const pos = getPosInfo(2, 3);
          assigned.push({
            student: students3[i],
            benchNo: currentBench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: students3[i].aClass,
            sec: students3[i].aSection || '-'
          });
        }
        currentBench++;
      }
    } else if (seatMode === 'mixed2') {
      // 2 CLASSES SIDE BY SIDE
      let i1 = 0;
      let i2 = 0;
      let currentBench = startBench;

      while (i1 < students1.length || i2 < students2.length) {
        if (perBench === 2) {
          // Seat A -> Class 1
          if (i1 < students1.length) {
            const pos = getPosInfo(0, 2);
            assigned.push({
              student: students1[i1],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students1[i1].aClass,
              sec: students1[i1].aSection || '-'
            });
            i1++;
          }
          // Seat B -> Class 2
          if (i2 < students2.length) {
            const pos = getPosInfo(1, 2);
            assigned.push({
              student: students2[i2],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students2[i2].aClass,
              sec: students2[i2].aSection || '-'
            });
            i2++;
          }
          currentBench++;
        } else if (perBench === 3) {
          if (i1 < students1.length) {
            const pos = getPosInfo(0, 3);
            assigned.push({
              student: students1[i1],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students1[i1].aClass,
              sec: students1[i1].aSection || '-'
            });
            i1++;
          }
          if (i2 < students2.length) {
            const pos = getPosInfo(1, 3);
            assigned.push({
              student: students2[i2],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students2[i2].aClass,
              sec: students2[i2].aSection || '-'
            });
            i2++;
          }
          if (i1 < students1.length) {
            const pos = getPosInfo(2, 3);
            assigned.push({
              student: students1[i1],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students1[i1].aClass,
              sec: students1[i1].aSection || '-'
            });
            i1++;
          } else if (i2 < students2.length) {
            const pos = getPosInfo(2, 3);
            assigned.push({
              student: students2[i2],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students2[i2].aClass,
              sec: students2[i2].aSection || '-'
            });
            i2++;
          }
          currentBench++;
        } else {
          if (i1 < students1.length) {
            const pos = getPosInfo(0, 1);
            assigned.push({
              student: students1[i1],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students1[i1].aClass,
              sec: students1[i1].aSection || '-'
            });
            i1++;
            currentBench++;
          }
          if (i2 < students2.length) {
            const pos = getPosInfo(0, 1);
            assigned.push({
              student: students2[i2],
              benchNo: currentBench,
              posLabel: pos.label,
              posBadgeClass: pos.badgeClass,
              posCode: pos.code,
              cls: students2[i2].aClass,
              sec: students2[i2].aSection || '-'
            });
            i2++;
            currentBench++;
          }
        }
      }
    } else {
      // SINGLE CLASS MODE
      if (sideFilter === 'left') {
        students1.forEach((st, idx) => {
          const bench = startBench + idx;
          const pos = getPosInfo(0, perBench > 1 ? perBench : 2);
          assigned.push({
            student: st,
            benchNo: bench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: st.aClass,
            sec: st.aSection || '-'
          });
        });
      } else if (sideFilter === 'right') {
        students1.forEach((st, idx) => {
          const bench = startBench + idx;
          const pos = getPosInfo(perBench === 3 ? 2 : 1, perBench > 1 ? perBench : 2);
          assigned.push({
            student: st,
            benchNo: bench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: st.aClass,
            sec: st.aSection || '-'
          });
        });
      } else if (sideFilter === 'middle' && perBench === 3) {
        students1.forEach((st, idx) => {
          const bench = startBench + idx;
          const pos = getPosInfo(1, 3);
          assigned.push({
            student: st,
            benchNo: bench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: st.aClass,
            sec: st.aSection || '-'
          });
        });
      } else {
        students1.forEach((st, idx) => {
          const bench = startBench + Math.floor(idx / perBench);
          const posIdx = idx % perBench;
          const pos = getPosInfo(posIdx, perBench);
          assigned.push({
            student: st,
            benchNo: bench,
            posLabel: pos.label,
            posBadgeClass: pos.badgeClass,
            posCode: pos.code,
            cls: st.aClass,
            sec: st.aSection || '-'
          });
        });
      }
    }

    return assigned;
  };

  // ========================================================
  // 1. DIGITAL AUTO STICKERS PRINT (নাম, রোল, আইডি সহ)
  // ========================================================
  const printDigitalSeatPlanStickers = (students, partnerStudents = [], thirdStudents = []) => {
    const lang = form.lang;
    const isBn = lang === 'bn';
    const schName = isBn ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : (schoolInfo.schoolNameEn || schoolInfo.schoolNameBn);
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || '';
    const examTitle = isBn ? (EXAM_NAMES_BN[form.exam] || form.exam) : form.exam;
    const yearDisplay = isBn ? toBanglaNum(form.year) : form.year;
    const roomDisplay = form.roomNo || (isBn ? 'কক্ষ ১০১' : 'Room 101');

    const assignedList = getAssignedSeats(students, partnerStudents, thirdStudents);

    let stickersHTML = '';
    assignedList.forEach((item) => {
      const s = item.student;
      const stName = isBn ? (s.aNameBn || s.aNameEn) : (s.aNameEn || s.aNameBn);
      const roll = isBn ? toBanglaNum(s.aRoll) : s.aRoll;
      const reg = s.aRegId || s.idCardNo || '-';
      const benchDisplay = isBn ? toBanglaNum(item.benchNo) : item.benchNo;

      stickersHTML += `
      <div class="sticker-card">
        ${sLogo ? `<img src="${sLogo}" class="st-watermark" alt="WM" />` : ''}
        <div class="st-top">
          ${sLogo ? `<img src="${sLogo}" class="st-logo">` : ''}
          <div class="st-school-info">
            <div class="st-school">${schName}</div>
            <div class="st-exam">${examTitle} - ${yearDisplay}</div>
          </div>
        </div>
        <div class="st-body">
          <div class="st-roll-badge">
            <span class="roll-label">${isBn ? 'রোল নং' : 'ROLL NO'}</span>
            <span class="roll-num">${roll}</span>
          </div>
          <div class="st-info">
            <div class="st-name"><b>${stName}</b></div>
            <div class="st-meta">${isBn ? 'শ্রেণি:' : 'Class:'} <b style="color:#1e40af;">${item.cls}</b> | ${isBn ? 'শাখা:' : 'Sec:'} <b>${item.sec}</b></div>
            <div class="st-meta">${isBn ? 'আইডি:' : 'ID:'} <b>${reg}</b></div>
          </div>
        </div>
        <div class="st-footer">
          <span>${isBn ? 'কক্ষ নং:' : 'Room:'} <b>${roomDisplay}</b></span>
          <span class="st-bench-badge">
            <span>${isBn ? 'বেঞ্চ:' : 'Bench:'} <b>${benchDisplay}</b></span>
            <span class="pos-pill ${item.posBadgeClass}">${item.posLabel}</span>
          </span>
        </div>
      </div>`;
    });

    renderStickerWindow(stickersHTML, isBn);
  };

  // ========================================================
  // 2. MANUAL / BLANK STICKERS PRINT (হাতে লেখার ফাঁকা স্টিকার)
  // ========================================================
  const printManualSeatPlanStickers = () => {
    const lang = form.lang;
    const isBn = lang === 'bn';
    const schName = isBn ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : (schoolInfo.schoolNameEn || schoolInfo.schoolNameBn);
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || '';
    const examTitle = isBn ? (EXAM_NAMES_BN[form.exam] || form.exam) : form.exam;
    const yearDisplay = isBn ? toBanglaNum(form.year) : form.year;
    const roomDisplay = form.roomNo || (isBn ? 'কক্ষ ১০১' : 'Room 101');

    const totalBenches = parseInt(form.totalBenches, 10) || 20;
    const startBench = parseInt(form.benchStartNo, 10) || 1;
    const seatMode = form.seatMode;
    const showNameLine = form.showNameOnManual;

    let stickersHTML = '';

    for (let b = 0; b < totalBenches; b++) {
      const benchNum = startBench + b;
      const benchDisplay = isBn ? toBanglaNum(benchNum) : benchNum;

      if (seatMode === 'mixed3') {
        const seats = [
          { cls: form.className, sec: form.section || '-', label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left' },
          { cls: form.partnerClass, sec: form.partnerSection || '-', label: isBn ? 'মাঝের আসন (Seat B)' : 'Middle (Seat B)', badgeClass: 'badge-mid' },
          { cls: form.thirdClass, sec: form.thirdSection || '-', label: isBn ? 'ডান পাশ (Seat C)' : 'Right (Seat C)', badgeClass: 'badge-right' },
        ];

        seats.forEach(s => {
          stickersHTML += renderSingleManualSticker({
            schName, sLogo, examTitle, yearDisplay, roomDisplay, benchDisplay,
            cls: s.cls, sec: s.sec, posLabel: s.label, posBadgeClass: s.badgeClass,
            isBn, showNameLine
          });
        });
      } else if (seatMode === 'mixed2') {
        const seats = [
          { cls: form.className, sec: form.section || '-', label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left' },
          { cls: form.partnerClass, sec: form.partnerSection || '-', label: isBn ? 'ডান পাশ (Seat B)' : 'Right (Seat B)', badgeClass: 'badge-right' },
        ];

        seats.forEach(s => {
          stickersHTML += renderSingleManualSticker({
            schName, sLogo, examTitle, yearDisplay, roomDisplay, benchDisplay,
            cls: s.cls, sec: s.sec, posLabel: s.label, posBadgeClass: s.badgeClass,
            isBn, showNameLine
          });
        });
      } else {
        // Single class
        const perBench = parseInt(form.studentsPerBench || '2', 10);
        for (let p = 0; p < perBench; p++) {
          let posLabel = isBn ? 'একক আসন' : 'Single';
          let badgeClass = 'badge-single';
          if (perBench === 2) {
            posLabel = p === 0 ? (isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)') : (isBn ? 'ডান পাশ (Seat B)' : 'Right (Seat B)');
            badgeClass = p === 0 ? 'badge-left' : 'badge-right';
          } else if (perBench === 3) {
            posLabel = p === 0 ? (isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)') : (p === 1 ? (isBn ? 'মাঝের আসন (Seat B)' : 'Middle (Seat B)') : (isBn ? 'ডান পাশ (Seat C)' : 'Right (Seat C)'));
            badgeClass = p === 0 ? 'badge-left' : (p === 1 ? 'badge-mid' : 'badge-right');
          }
          stickersHTML += renderSingleManualSticker({
            schName, sLogo, examTitle, yearDisplay, roomDisplay, benchDisplay,
            cls: form.className, sec: form.section || '-', posLabel, posBadgeClass: badgeClass,
            isBn, showNameLine
          });
        }
      }
    }

    renderStickerWindow(stickersHTML, isBn);
  };

  // Helper for rendering a single blank manual sticker
  const renderSingleManualSticker = ({ schName, sLogo, examTitle, yearDisplay, roomDisplay, benchDisplay, cls, sec, posLabel, posBadgeClass, isBn, showNameLine }) => {
    return `
    <div class="sticker-card">
      ${sLogo ? `<img src="${sLogo}" class="st-watermark" alt="WM" />` : ''}
      <div class="st-top">
        ${sLogo ? `<img src="${sLogo}" class="st-logo">` : ''}
        <div class="st-school-info">
          <div class="st-school">${schName}</div>
          <div class="st-exam">${examTitle} - ${yearDisplay}</div>
        </div>
      </div>
      <div class="st-body">
        <div class="st-roll-badge manual-roll-badge">
          <span class="roll-label">${isBn ? 'রোল নং' : 'ROLL NO'}</span>
          <div class="roll-blank-box"></div>
        </div>
        <div class="st-info">
          <div class="st-meta" style="font-size: 13.5px; margin-bottom: 6px;">
            ${isBn ? 'শ্রেণি:' : 'Class:'} <b style="color:#1e40af; font-size:15px;">${cls}</b> &nbsp;|&nbsp; ${isBn ? 'শাখা:' : 'Sec:'} <b>${sec}</b>
          </div>
          ${showNameLine ? `
            <div class="st-manual-field">${isBn ? 'শিক্ষার্থীর নাম:' : "Student's Name:"} .....................................................</div>
            <div class="st-manual-field" style="margin-top: 3px;">${isBn ? 'রেজিঃ / আইডি নং:' : 'Reg / ID No:'} ...................................</div>
          ` : `
            <div style="font-size: 11.5px; color: #64748b; font-style: italic;">
              ${isBn ? '✍️ পরীক্ষার সময় রোল নম্বর লিখে দিন' : '✍️ Write roll number during exam'}
            </div>
          `}
        </div>
      </div>
      <div class="st-footer">
        <span>${isBn ? 'কক্ষ নং:' : 'Room:'} <b>${roomDisplay}</b></span>
        <span class="st-bench-badge">
          <span>${isBn ? 'বেঞ্চ:' : 'Bench:'} <b>${benchDisplay}</b></span>
          <span class="pos-pill ${posBadgeClass}">${posLabel}</span>
        </span>
      </div>
    </div>`;
  };

  // Helper to open popup and print stickers
  const renderStickerWindow = (stickersHTML, isBn) => {
    const fullHTML = `<!DOCTYPE html><html><head><title>Exam Bench Seat Plan Stickers</title>
    <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
      @page { size: A4 portrait; margin: 8mm; }
      body { font-family: ${isBn ? "'Tiro Bangla', sans-serif" : "'Inter', sans-serif"}; margin: 0; padding: 0; background: #fff; }
      .grid-container {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6mm;
      }
      .sticker-card {
        border: 1.5px dashed #334155;
        border-radius: 8px;
        padding: 8px 12px;
        box-sizing: border-box;
        page-break-inside: avoid;
        background: #ffffff;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        height: 64mm;
        position: relative;
        overflow: hidden;
      }
      .st-watermark {
        position: absolute;
        right: 12px;
        bottom: 8px;
        width: 65px;
        height: 65px;
        opacity: 0.08;
        pointer-events: none;
        object-fit: contain;
      }
      .st-top {
        display: flex;
        align-items: center;
        gap: 8px;
        border-bottom: 1.5px solid #0f172a;
        padding-bottom: 5px;
      }
      .st-logo {
        height: 32px;
        width: 32px;
        object-fit: contain;
        flex-shrink: 0;
      }
      .st-school-info {
        flex: 1;
        overflow: hidden;
      }
      .st-school {
        font-size: 13px;
        font-weight: 800;
        color: #0f172a;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .st-exam {
        font-size: 11px;
        font-weight: 600;
        color: #475569;
      }
      .st-body {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 6px 0;
      }
      .st-roll-badge {
        border: 2px solid #0f172a;
        border-radius: 8px;
        padding: 3px 6px;
        min-width: 58px;
        text-align: center;
        background: #f8fafc;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        box-sizing: border-box;
      }
      .roll-label {
        font-size: 8.5px;
        font-weight: 700;
        color: #475569;
        display: block;
        line-height: 1;
        border-bottom: 1px solid #cbd5e1;
        padding-bottom: 2px;
        margin-bottom: 2px;
        width: 100%;
      }
      .roll-num {
        font-size: 24px;
        font-weight: 900;
        color: #0f172a;
        line-height: 1.1;
      }
      .manual-roll-badge {
        min-height: 48px;
        padding: 4px 6px;
      }
      .roll-blank-box {
        width: 50px;
        height: 30px;
        border: 1.5px dashed #475569;
        border-radius: 4px;
        background: #ffffff;
      }
      .st-info {
        flex: 1;
      }
      .st-name {
        font-size: 14.5px;
        font-weight: 800;
        color: #0f172a;
        margin-bottom: 3px;
      }
      .st-meta {
        font-size: 11.5px;
        color: #334155;
        line-height: 1.3;
      }
      .st-manual-field {
        font-size: 11px;
        color: #475569;
        line-height: 1.4;
      }
      .st-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid #cbd5e1;
        padding-top: 4px;
        font-size: 11.5px;
        font-weight: 600;
        color: #1e293b;
      }
      .st-bench-badge {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .pos-pill {
        display: inline-block;
        padding: 2px 7px;
        border-radius: 4px;
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.3px;
      }
      .badge-left { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
      .badge-right { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
      .badge-mid { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
      .badge-single { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
    </style></head><body>
      <div class="grid-container">
        ${stickersHTML}
      </div>
      <script>setTimeout(() => window.print(), 700);</script>
    </body></html>`;

    const w = window.open('', '_blank');
    w.document.write(fullHTML);
    w.document.close();
  };

  // ========================================================
  // 3. DIGITAL DOOR NOTICE PRINT
  // ========================================================
  const printDigitalSeatPlanNotice = (students, partnerStudents = [], thirdStudents = []) => {
    const lang = form.lang;
    const isBn = lang === 'bn';
    const schName = isBn ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : (schoolInfo.schoolNameEn || schoolInfo.schoolNameBn);
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || '';
    const examTitle = isBn ? (EXAM_NAMES_BN[form.exam] || form.exam) : form.exam;
    const yearDisplay = isBn ? toBanglaNum(form.year) : form.year;
    const roomDisplay = form.roomNo || (isBn ? 'কক্ষ ১০১' : 'Room 101');

    let classMetaText = '';
    if (form.seatMode === 'mixed3') {
      classMetaText = isBn 
        ? `${form.className}, ${form.partnerClass} ও ${form.thirdClass} (৩টি শ্রেণির মিশ্র আসন)` 
        : `${form.className}, ${form.partnerClass} & ${form.thirdClass} (Mixed 3 Classes)`;
    } else if (form.seatMode === 'mixed2') {
      classMetaText = isBn 
        ? `${form.className} ও ${form.partnerClass} (মিশ্র আসন)` 
        : `${form.className} & ${form.partnerClass} (Mixed 2 Classes)`;
    } else {
      classMetaText = `${form.className} ${form.section ? `(${form.section})` : ''}`;
    }

    const assignedList = getAssignedSeats(students, partnerStudents, thirdStudents);

    let rowsHTML = '';
    assignedList.forEach((item, idx) => {
      const s = item.student;
      const stName = isBn ? (s.aNameBn || s.aNameEn) : (s.aNameEn || s.aNameBn);
      const roll = isBn ? toBanglaNum(s.aRoll) : s.aRoll;
      const sl = isBn ? toBanglaNum(idx + 1) : (idx + 1);
      const benchDisplay = isBn ? toBanglaNum(item.benchNo) : item.benchNo;

      rowsHTML += `
        <tr>
          <td style="text-align:center;">${sl}</td>
          <td style="text-align:center; font-weight:800; font-size:15px; color:#1e3a8a;">
            ${isBn ? 'বেঞ্চ ' : 'Bench '}${benchDisplay}
          </td>
          <td style="text-align:center;">
            <span class="pos-pill ${item.posBadgeClass}">${item.posLabel}</span>
          </td>
          <td style="text-align:center; font-weight:600;">${item.cls} (${item.sec})</td>
          <td style="text-align:center; font-weight:bold; font-size:16px;">${roll}</td>
          <td><b>${stName}</b></td>
          <td style="text-align:center;">${s.aRegId || s.idCardNo || '-'}</td>
        </tr>`;
    });

    renderNoticeWindow({ schName, sLogo, examTitle, yearDisplay, roomDisplay, classMetaText, totalCount: assignedList.length, rowsHTML, isBn });
  };

  // ========================================================
  // 4. MANUAL DOOR NOTICE PRINT (ফাঁকা টেবিল শীট)
  // ========================================================
  const printManualSeatPlanNotice = () => {
    const lang = form.lang;
    const isBn = lang === 'bn';
    const schName = isBn ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : (schoolInfo.schoolNameEn || schoolInfo.schoolNameBn);
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || '';
    const examTitle = isBn ? (EXAM_NAMES_BN[form.exam] || form.exam) : form.exam;
    const yearDisplay = isBn ? toBanglaNum(form.year) : form.year;
    const roomDisplay = form.roomNo || (isBn ? 'কক্ষ ১০১' : 'Room 101');

    const totalBenches = parseInt(form.totalBenches, 10) || 20;
    const startBench = parseInt(form.benchStartNo, 10) || 1;
    const seatMode = form.seatMode;

    let classMetaText = '';
    let rowsHTML = '';
    let serial = 1;

    for (let b = 0; b < totalBenches; b++) {
      const benchNum = startBench + b;
      const benchDisplay = isBn ? toBanglaNum(benchNum) : benchNum;

      if (seatMode === 'mixed3') {
        classMetaText = `${form.className}, ${form.partnerClass} ও ${form.thirdClass} (৩টি শ্রেণির মিশ্র আসন)`;
        const seats = [
          { cls: form.className, sec: form.section || '-', label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left' },
          { cls: form.partnerClass, sec: form.partnerSection || '-', label: isBn ? 'মাঝের আসন (Seat B)' : 'Middle (Seat B)', badgeClass: 'badge-mid' },
          { cls: form.thirdClass, sec: form.thirdSection || '-', label: isBn ? 'ডান পাশ (Seat C)' : 'Right (Seat C)', badgeClass: 'badge-right' },
        ];
        seats.forEach(s => {
          rowsHTML += `
            <tr>
              <td style="text-align:center;">${isBn ? toBanglaNum(serial++) : serial++}</td>
              <td style="text-align:center; font-weight:800; font-size:15px; color:#1e3a8a;">${isBn ? 'বেঞ্চ ' : 'Bench '}${benchDisplay}</td>
              <td style="text-align:center;"><span class="pos-pill ${s.badgeClass}">${s.label}</span></td>
              <td style="text-align:center; font-weight:600;">${s.cls} (${s.sec})</td>
              <td style="height: 28px;"></td>
              <td></td>
              <td></td>
            </tr>`;
        });
      } else if (seatMode === 'mixed2') {
        classMetaText = `${form.className} ও ${form.partnerClass} (মিশ্র আসন)`;
        const seats = [
          { cls: form.className, sec: form.section || '-', label: isBn ? 'বাম পাশ (Seat A)' : 'Left (Seat A)', badgeClass: 'badge-left' },
          { cls: form.partnerClass, sec: form.partnerSection || '-', label: isBn ? 'ডান পাশ (Seat B)' : 'Right (Seat B)', badgeClass: 'badge-right' },
        ];
        seats.forEach(s => {
          rowsHTML += `
            <tr>
              <td style="text-align:center;">${isBn ? toBanglaNum(serial++) : serial++}</td>
              <td style="text-align:center; font-weight:800; font-size:15px; color:#1e3a8a;">${isBn ? 'বেঞ্চ ' : 'Bench '}${benchDisplay}</td>
              <td style="text-align:center;"><span class="pos-pill ${s.badgeClass}">${s.label}</span></td>
              <td style="text-align:center; font-weight:600;">${s.cls} (${s.sec})</td>
              <td style="height: 28px;"></td>
              <td></td>
              <td></td>
            </tr>`;
        });
      } else {
        classMetaText = `${form.className} (${form.section || 'All'})`;
        const perBench = parseInt(form.studentsPerBench || '2', 10);
        for (let p = 0; p < perBench; p++) {
          const posLabel = perBench === 1 ? (isBn ? 'একক আসন' : 'Single') : (p === 0 ? (isBn ? 'বাম পাশ (Seat A)' : 'Left') : (p === 1 ? (isBn ? 'ডান পাশ (Seat B)' : 'Right') : (isBn ? 'মাঝের আসন' : 'Middle')));
          const badgeClass = p === 0 ? 'badge-left' : (p === 1 ? 'badge-right' : 'badge-mid');
          rowsHTML += `
            <tr>
              <td style="text-align:center;">${isBn ? toBanglaNum(serial++) : serial++}</td>
              <td style="text-align:center; font-weight:800; font-size:15px; color:#1e3a8a;">${isBn ? 'বেঞ্চ ' : 'Bench '}${benchDisplay}</td>
              <td style="text-align:center;"><span class="pos-pill ${badgeClass}">${posLabel}</span></td>
              <td style="text-align:center; font-weight:600;">${form.className} (${form.section || '-'})</td>
              <td style="height: 28px;"></td>
              <td></td>
              <td></td>
            </tr>`;
        }
      }
    }

    renderNoticeWindow({ schName, sLogo, examTitle, yearDisplay, roomDisplay, classMetaText, totalCount: serial - 1, rowsHTML, isBn, isManual: true });
  };

  // Helper to open Notice Window
  const renderNoticeWindow = ({ schName, sLogo, examTitle, yearDisplay, roomDisplay, classMetaText, totalCount, rowsHTML, isBn, isManual = false }) => {
    const fullHTML = `<!DOCTYPE html><html><head><title>Exam Room Seat Plan Notice</title>
    <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: ${isBn ? "'Tiro Bangla', sans-serif" : "'Inter', sans-serif"}; margin: 0; padding: 15px; color: #0f172a; }
      .notice-box { width: 100%; border: 3px solid #0f172a; padding: 25px 30px; box-sizing: border-box; position: relative; }
      .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .watermark img { width: 100%; height: 100%; object-fit: contain; }
      .content-wrap { position: relative; z-index: 1; }
      .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 15px; position: relative; }
      .logo { height: 65px; position: absolute; left: 0; top: 0; }
      .title { font-size: 24px; font-weight: bold; margin: 0; text-transform: uppercase; }
      .subtitle { font-size: 15px; color: #475569; margin: 3px 0; }
      .badge { display: inline-block; background: #ffffff; color: #0f172a; border: 2px solid #0f172a; font-size: 15px; font-weight: bold; padding: 4px 20px; border-radius: 20px; margin-top: 8px; }
      .meta-grid { display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 15px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 15px; border-radius: 6px; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1.5px solid #334155; padding: 6px 8px; font-size: 13px; }
      th { background: #f1f5f9; color: #0f172a; text-align: center; font-weight: bold; }
      .pos-pill {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.3px;
      }
      .badge-left { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
      .badge-right { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
      .badge-mid { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
      .badge-single { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }
      .footer { display: flex; justify-content: space-between; margin-top: 45px; padding: 0 20px; }
      .sig-line { border-top: 1.5px solid #0f172a; width: 180px; text-align: center; padding-top: 5px; font-size: 13px; font-weight: bold; }
    </style></head><body>
      <div class="notice-box">
        ${sLogo ? `<div class="watermark"><img src="${sLogo}" alt="Watermark" /></div>` : ''}
        <div class="content-wrap">
          <div class="header">
            ${sLogo ? `<img src="${sLogo}" class="logo">` : ''}
            <h1 class="title">${schName}</h1>
            <p class="subtitle">${examTitle} - ${yearDisplay}</p>
            <div class="badge">${isBn ? 'আসন বিন্যাস তালিকা (EXAM ROOM SEAT PLAN)' : 'EXAM ROOM SEAT PLAN'}</div>
          </div>

          <div class="meta-grid">
            <div>${isBn ? 'শ্রেণি:' : 'Class:'} <b>${classMetaText}</b></div>
            <div>${isBn ? 'পরীক্ষার হল / কক্ষ নং:' : 'Room / Hall:'} <b>${roomDisplay}</b></div>
            <div>${isBn ? 'মোট আসন সংখ্যা:' : 'Total Seats:'} <b>${isBn ? toBanglaNum(totalCount) : totalCount} টি</b></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 7%;">${isBn ? 'ক্রমিক' : 'SL'}</th>
                <th style="width: 12%;">${isBn ? 'বেঞ্চ নং' : 'Bench'}</th>
                <th style="width: 17%;">${isBn ? 'আসন অবস্থান' : 'Seat Side'}</th>
                <th style="width: 15%;">${isBn ? 'শ্রেণি ও শাখা' : 'Class & Sec'}</th>
                <th style="width: 13%;">${isBn ? 'রোল নং' : 'Roll No'}</th>
                <th style="width: 23%;">${isBn ? 'শিক্ষার্থীর নাম' : "Student's Name"}</th>
                <th style="width: 13%;">${isBn ? 'আইডি নং' : 'Student ID'}</th>
              </tr>
            </thead>
            <tbody>${rowsHTML}</tbody>
          </table>

          <div class="footer">
            <div class="sig-line">${isBn ? 'হল পরিদর্শক' : 'Hall Invigilator'}</div>
            <div class="sig-line">${isBn ? 'পরীক্ষা নিয়ন্ত্রক / প্রধান শিক্ষক' : 'Exam Controller / Principal'}</div>
          </div>
        </div>
      </div>
      <script>setTimeout(() => window.print(), 700);</script>
    </body></html>`;

    const w = window.open('', '_blank');
    w.document.write(fullHTML);
    w.document.close();
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2>🪑 Exam Seat Plan & Bench Stickers</h2>
        <p>পরীক্ষার আসন বিন্যাস, বেঞ্চ স্টিকার ও দরজার নোটিশ জেনারেটর (ডিজিটাল ডেটা ও ব্ল্যাঙ্ক স্টিকার মোড)</p>
      </div>

      <div className={styles.card}>
        <div className={styles.topBar}>
          {/* Mode Tabs: Digital vs Manual */}
          <div className={styles.modeTabs}>
            <button 
              type="button"
              className={`${styles.modeTab} ${form.stickerType === 'auto' ? styles.modeTabActive : ''}`}
              onClick={() => setForm({...form, stickerType: 'auto'})}
            >
              ⚡ ডিজিটাল মোড (নাম ও রোল সহ স্বয়ংক্রিয়)
            </button>
            <button 
              type="button"
              className={`${styles.modeTab} ${form.stickerType === 'manual' ? styles.modeTabActive : ''}`}
              onClick={() => setForm({...form, stickerType: 'manual'})}
            >
              ✍️ হাতে লেখার মোড (ফাঁকা বেঞ্চ স্টিকার)
            </button>
          </div>

          <div className={styles.langToggle}>
            <label className={styles.radioLabel}>
              <input 
                type="radio" 
                name="lang" 
                value="bn" 
                checked={form.lang === 'bn'} 
                onChange={(e) => setForm({...form, lang: e.target.value})} 
              /> বাংলা
            </label>
            <label className={styles.radioLabel}>
              <input 
                type="radio" 
                name="lang" 
                value="en" 
                checked={form.lang === 'en'} 
                onChange={(e) => setForm({...form, lang: e.target.value})} 
              /> English
            </label>
          </div>
        </div>

        {/* BASIC EXAM & ROOM INFO */}
        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>শিক্ষাবর্ষ (Year)</label>
            <input 
              type="text" 
              value={form.year} 
              onChange={(e) => setForm({...form, year: e.target.value})} 
            />
          </div>

          <div className={styles.formGroup}>
            <label>পরীক্ষার নাম (Exam Title)</label>
            <select value={form.exam} onChange={(e) => setForm({...form, exam: e.target.value})}>
              <option value="1st Term Examination">১ম সাময়িক পরীক্ষা</option>
              <option value="2nd Term Examination">২য় সাময়িক পরীক্ষা</option>
              <option value="Final Examination">বার্ষিক পরীক্ষা</option>
              <option value="Test Examination">নির্বাচনী পরীক্ষা</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label>পরীক্ষার হল / কক্ষ নং (Room No)</label>
            <input 
              type="text" 
              placeholder="যেমন: কক্ষ ১০১" 
              value={form.roomNo} 
              onChange={(e) => setForm({...form, roomNo: e.target.value})} 
            />
          </div>

          <div className={styles.formGroup}>
            <label>এই রুমের মোট বেঞ্চ সংখ্যা (Total Benches)</label>
            <input 
              type="number" 
              min="1" 
              placeholder="যেমন: 20" 
              value={form.totalBenches} 
              onChange={(e) => setForm({...form, totalBenches: e.target.value})} 
            />
          </div>

          <div className={styles.formGroup}>
            <label>শুরুর বেঞ্চ নম্বর (Starting Bench No)</label>
            <input 
              type="number" 
              min="1" 
              placeholder="যেমন: 1 (১০২ রুমের জন্য 21)" 
              value={form.benchStartNo} 
              onChange={(e) => setForm({...form, benchStartNo: e.target.value})} 
            />
          </div>

          {form.stickerType === 'manual' && (
            <div className={styles.formGroup} style={{ justifyContent: 'center' }}>
              <label className={styles.radioLabel} style={{ cursor: 'pointer', marginTop: '22px' }}>
                <input 
                  type="checkbox" 
                  checked={form.showNameOnManual} 
                  onChange={(e) => setForm({...form, showNameOnManual: e.target.checked})} 
                /> নামের জন্য ডটেড রেখা রাখুন (খালি রাখলে শুধু রোল ঘর থাকবে)
              </label>
            </div>
          )}
        </div>

        {/* SEATING & CLASS CONFIGURATION SECTION */}
        <div className={styles.seatSection}>
          <div className={styles.seatSectionTitle}>
            🪑 আসন ও বেঞ্চ বিন্যাস সেটিংস (Seat & Bench Setup)
          </div>
          
          <div className={styles.seatGrid}>
            <div className={styles.formGroup}>
              <label>সিট প্ল্যান বিন্যাস (Seating Mode)</label>
              <select 
                value={form.seatMode} 
                onChange={(e) => {
                  const m = e.target.value;
                  setForm(prev => ({
                    ...prev, 
                    seatMode: m,
                    studentsPerBench: m === 'mixed3' ? '3' : (m === 'mixed2' ? '2' : prev.studentsPerBench)
                  }));
                }}
                style={{ fontWeight: 'bold', color: '#1e3a8a' }}
              >
                <option value="mixed3">মিশ্র শ্রেণি - ৩টি ক্লাস (প্রতি বেঞ্চে ৩ জন - Seat A, B, C)</option>
                <option value="mixed2">দ্বৈত / মিশ্র শ্রেণি - ২টি ক্লাস (প্রতি বেঞ্চে ২ জন - Seat A & B)</option>
                <option value="single">একক শ্রেণি (Single Class)</option>
              </select>
            </div>

            {/* If Single Class: Students per bench & Side filter */}
            {form.seatMode === 'single' && (
              <>
                <div className={styles.formGroup}>
                  <label>প্রতি বেঞ্চে শিক্ষার্থী সংখ্যা</label>
                  <select 
                    value={form.studentsPerBench} 
                    onChange={(e) => setForm({...form, studentsPerBench: e.target.value})}
                  >
                    <option value="2">২ জন (ডাবল বেঞ্চ - বাম ও ডান পাশ)</option>
                    <option value="3">৩ জন (বড় বেঞ্চ - বাম, মাঝ, ডান পাশ)</option>
                    <option value="1">১ জন (একক বেঞ্চ)</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>আসন ফিল্টার (Side Selection)</label>
                  <select 
                    value={form.seatSideFilter} 
                    onChange={(e) => setForm({...form, seatSideFilter: e.target.value})}
                  >
                    <option value="all">উভয় আসন (স্বয়ংক্রিয় ক্রম / Auto Both Sides)</option>
                    <option value="left">শুধু বাম পাশ (Seat A - Left Only)</option>
                    <option value="right">শুধু ডান পাশ (Seat B - Right Only)</option>
                    {form.studentsPerBench === '3' && (
                      <option value="middle">শুধু মাঝের আসন (Seat B - Middle Only)</option>
                    )}
                  </select>
                </div>
              </>
            )}
          </div>

          {/* CLASS CARDS GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginTop: '16px' }}>
            {/* CLASS 1 */}
            <div className={`${styles.classCard} ${styles.classCard1}`}>
              <div className={styles.classCardTitle}>
                🟢 {form.seatMode !== 'single' ? '১ম শ্রেণি (বাম পাশ - Seat A)' : 'শ্রেণি ও শাখা'}
              </div>
              <div className={styles.formGroup}>
                <label>শ্রেণি (Class) *</label>
                <select 
                  value={form.className} 
                  onChange={(e) => setForm({...form, className: e.target.value})}
                  style={{ borderColor: '#059669', background: '#f0fdf4', fontWeight: 'bold' }}
                >
                  <option value="">শ্রেণি নির্বাচন করুন</option>
                  {classesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>শাখা (Section)</label>
                <select 
                  value={form.section} 
                  onChange={(e) => setForm({...form, section: e.target.value})}
                >
                  <option value="">-- All --</option>
                  {classesList.find(c => c.name === form.className)?.section?.split(',').map((s, idx) => (
                    <option key={idx} value={s.trim()}>{s.trim()}</option>
                  ))}
                </select>
              </div>
              {form.stickerType === 'auto' && (
                <>
                  <div className={styles.formGroup}>
                    <label>এই রুমের জন্য রোল রেঞ্জ</label>
                    <div className={styles.rollRangeInputs}>
                      <input 
                        type="number" 
                        placeholder="শুরু (যেমন: 1)" 
                        value={form.c1FromRoll} 
                        onChange={(e) => setForm({...form, c1FromRoll: e.target.value})} 
                      />
                      <span>থেকে</span>
                      <input 
                        type="number" 
                        placeholder="শেষ (যেমন: 20)" 
                        value={form.c1ToRoll} 
                        onChange={(e) => setForm({...form, c1ToRoll: e.target.value})} 
                      />
                    </div>
                  </div>
                  <div className={styles.formGroup}>
                    <label>বাদ পড়া / অনুপস্থিত রোল বা রেজিঃ</label>
                    <input 
                      type="text" 
                      placeholder="যেমন: 5, 12 বা ID (কমা দিয়ে)" 
                      value={form.c1ExcludedRolls} 
                      onChange={(e) => setForm({...form, c1ExcludedRolls: e.target.value})} 
                    />
                  </div>
                </>
              )}
            </div>

            {/* CLASS 2 (For mixed2 and mixed3) */}
            {(form.seatMode === 'mixed2' || form.seatMode === 'mixed3') && (
              <div className={`${styles.classCard} ${styles.classCard2}`}>
                <div className={styles.classCardTitle}>
                  🟠 {form.seatMode === 'mixed3' ? '২য় শ্রেণি (মাঝের আসন - Seat B)' : '২য় শ্রেণি (ডান পাশ - Seat B)'}
                </div>
                <div className={styles.formGroup}>
                  <label>শ্রেণি (Class 2) *</label>
                  <select 
                    value={form.partnerClass} 
                    onChange={(e) => setForm({...form, partnerClass: e.target.value})}
                    style={{ borderColor: '#d97706', background: '#fffbeb', fontWeight: 'bold' }}
                  >
                    <option value="">সহযোগী শ্রেণি নির্বাচন করুন</option>
                    {classesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label>শাখা (Section 2)</label>
                  <select 
                    value={form.partnerSection} 
                    onChange={(e) => setForm({...form, partnerSection: e.target.value})}
                  >
                    <option value="">-- All --</option>
                    {classesList.find(c => c.name === form.partnerClass)?.section?.split(',').map((s, idx) => (
                      <option key={idx} value={s.trim()}>{s.trim()}</option>
                    ))}
                  </select>
                </div>
                {form.stickerType === 'auto' && (
                  <>
                    <div className={styles.formGroup}>
                      <label>এই রুমের জন্য রোল রেঞ্জ</label>
                      <div className={styles.rollRangeInputs}>
                        <input 
                          type="number" 
                          placeholder="শুরু (যেমন: 1)" 
                          value={form.c2FromRoll} 
                          onChange={(e) => setForm({...form, c2FromRoll: e.target.value})} 
                        />
                        <span>থেকে</span>
                        <input 
                          type="number" 
                          placeholder="শেষ (যেমন: 20)" 
                          value={form.c2ToRoll} 
                          onChange={(e) => setForm({...form, c2ToRoll: e.target.value})} 
                        />
                      </div>
                    </div>
                    <div className={styles.formGroup}>
                      <label>বাদ পড়া / অনুপস্থিত রোল বা রেজিঃ</label>
                      <input 
                        type="text" 
                        placeholder="যেমন: 3, 7 বা ID (কমা দিয়ে)" 
                        value={form.c2ExcludedRolls} 
                        onChange={(e) => setForm({...form, c2ExcludedRolls: e.target.value})} 
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* CLASS 3 (For mixed3 only) */}
            {form.seatMode === 'mixed3' && (
              <div className={`${styles.classCard} ${styles.classCard3}`}>
                <div className={styles.classCardTitle}>
                  🔵 ৩য় শ্রেণি (ডান পাশ - Seat C)
                </div>
                <div className={styles.formGroup}>
                  <label>শ্রেণি (Class 3) *</label>
                  <select 
                    value={form.thirdClass} 
                    onChange={(e) => setForm({...form, thirdClass: e.target.value})}
                    style={{ borderColor: '#2563eb', background: '#eff6ff', fontWeight: 'bold' }}
                  >
                    <option value="">৩য় শ্রেণি নির্বাচন করুন</option>
                    {classesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div className={styles.formGroup}>
                  <label>শাখা (Section 3)</label>
                  <select 
                    value={form.thirdSection} 
                    onChange={(e) => setForm({...form, thirdSection: e.target.value})}
                  >
                    <option value="">-- All --</option>
                    {classesList.find(c => c.name === form.thirdClass)?.section?.split(',').map((s, idx) => (
                      <option key={idx} value={s.trim()}>{s.trim()}</option>
                    ))}
                  </select>
                </div>
                {form.stickerType === 'auto' && (
                  <>
                    <div className={styles.formGroup}>
                      <label>এই রুমের জন্য রোল রেঞ্জ</label>
                      <div className={styles.rollRangeInputs}>
                        <input 
                          type="number" 
                          placeholder="শুরু (যেমন: 1)" 
                          value={form.c3FromRoll} 
                          onChange={(e) => setForm({...form, c3FromRoll: e.target.value})} 
                        />
                        <span>থেকে</span>
                        <input 
                          type="number" 
                          placeholder="শেষ (যেমন: 20)" 
                          value={form.c3ToRoll} 
                          onChange={(e) => setForm({...form, c3ToRoll: e.target.value})} 
                        />
                      </div>
                    </div>
                    <div className={styles.formGroup}>
                      <label>বাদ পড়া / অনুপস্থিত রোল বা রেজিঃ</label>
                      <input 
                        type="text" 
                        placeholder="যেমন: 4, 15 বা ID (কমা দিয়ে)" 
                        value={form.c3ExcludedRolls} 
                        onChange={(e) => setForm({...form, c3ExcludedRolls: e.target.value})} 
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* STATUS INFO BANNER */}
          {form.stickerType === 'manual' ? (
            <div className={styles.infoBannerManual}>
              ✍️ <b>হাতে লেখার মোড সক্রিয়:</b> কোনো ডেটাবেস কোয়েরি ছাড়াই মুহূর্তের মধ্যে 
              মোট <b>{form.totalBenches || 20}টি</b> বেঞ্চের জন্য 
              {form.seatMode === 'mixed3' ? ' ৬০টি' : form.seatMode === 'mixed2' ? ' ৪০টি' : ` ${((parseInt(form.totalBenches, 10)||20) * (parseInt(form.studentsPerBench, 10)||2))}টি`} 
              বেঞ্চ স্টিকার ও আসন বিন্যাস তালিকা তৈরি হবে। শ্রেণি ও বেঞ্চ নং প্রিন্ট থাকবে, রোল ও নাম শিক্ষকরা পরীক্ষা কক্ষে হাতে লিখে দেবেন।
            </div>
          ) : (
            <div className={styles.infoBanner}>
              💡 <b>ডিজিটাল অটো মোড:</b> 
              {form.seatMode === 'mixed3' ? (
                <span>
                  প্রতিটি বেঞ্চের বামে <b>{form.className || '১ম শ্রেণি'}</b> (রোল {form.c1FromRoll || 1} হতে{form.c1ExcludedRolls ? ` [বাদ: ${form.c1ExcludedRolls}]` : ''}), 
                  মাঝখানে <b>{form.partnerClass || '২য় শ্রেণি'}</b> (রোল {form.c2FromRoll || 1} হতে{form.c2ExcludedRolls ? ` [বাদ: ${form.c2ExcludedRolls}]` : ''}) এবং 
                  ডানে <b>{form.thirdClass || '৩য় শ্রেণি'}</b> (রোল {form.c3FromRoll || 1} হতে{form.c3ExcludedRolls ? ` [বাদ: ${form.c3ExcludedRolls}]` : ''}) বসবে। 
                </span>
              ) : form.seatMode === 'mixed2' ? (
                <span>
                  প্রতিটি বেঞ্চের বামে <b>{form.className || '১ম শ্রেণি'}</b> (রোল {form.c1FromRoll || 1} হতে{form.c1ExcludedRolls ? ` [বাদ: ${form.c1ExcludedRolls}]` : ''}) এবং 
                  ডানে <b>{form.partnerClass || '২য় শ্রেণি'}</b> (রোল {form.c2FromRoll || 1} হতে{form.c2ExcludedRolls ? ` [বাদ: ${form.c2ExcludedRolls}]` : ''}) বসবে।
                </span>
              ) : (
                <span>
                  শুধু <b>{form.className || 'নির্বাচিত শ্রেণি'}</b>-এর শিক্ষার্থীরা বসবে (রোল {form.c1FromRoll || 1} হতে{form.c1ExcludedRolls ? ` [বাদ: ${form.c1ExcludedRolls}]` : ''})।
                </span>
              )}
            </div>
          )}
        </div>

        {/* BUTTONS */}
        <div className={styles.btnRow}>
          <button 
            className={`${styles.btn} ${styles.btnSeatPlan}`} 
            onClick={() => handleGenerate('seat')}
            disabled={loading}
          >
            {loading ? 'Processing...' : (
              form.stickerType === 'manual' 
                ? '✍️ ফাঁকা বেঞ্চ স্টিকার প্রিন্ট করুন' 
                : '🪑 ডিজিটাল বেঞ্চ স্টিকার প্রিন্ট করুন'
            )}
          </button>
          <button 
            className={`${styles.btn} ${styles.btnNotice}`} 
            onClick={() => handleGenerate('roomNotice')}
            disabled={loading}
          >
            {loading ? 'Processing...' : '📋 পরীক্ষা কক্ষের আসন বিন্যাস তালিকা'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SeatPlanManager;
