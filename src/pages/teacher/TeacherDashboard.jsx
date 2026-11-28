import React, { useState, useEffect, useMemo } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { collection, query, getDocs, limit, doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';

const ROUTINE_DAYS = [
  { key: 'Saturday', labelBn: 'শনিবার', labelEn: 'Saturday' },
  { key: 'Sunday', labelBn: 'রবিবার', labelEn: 'Sunday' },
  { key: 'Monday', labelBn: 'সোমবার', labelEn: 'Monday' },
  { key: 'Tuesday', labelBn: 'মঙ্গলবার', labelEn: 'Tuesday' },
  { key: 'Wednesday', labelBn: 'বুধবার', labelEn: 'Wednesday' },
  { key: 'Thursday', labelBn: 'বৃহস্পতিবার', labelEn: 'Thursday' },
  { key: 'Friday', labelBn: 'শুক্রবার', labelEn: 'Friday' },
];

const TeacherDashboard = () => {
  const { currentTeacher } = useTeacherAuth();
  const navigate = useNavigate();
  const [assignedSubjects, setAssignedSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedClass, setExpandedClass] = useState(null);
  const [latestNotice, setLatestNotice] = useState(null);
  const [noticeCount, setNoticeCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);

  // Routine States
  const [allRoutines, setAllRoutines] = useState([]);
  const [academicSettings, setAcademicSettings] = useState(null);
  const [schoolProfile, setSchoolProfile] = useState({});
  const [routineLoading, setRoutineLoading] = useState(true);
  
  const dayIndexToKey = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayDayKey = dayIndexToKey[new Date().getDay()];
  const [selectedRoutineDay, setSelectedRoutineDay] = useState(todayDayKey);

  useEffect(() => {
    if (currentTeacher?.schoolId) {
      fetchAssignedSubjects();
      fetchDashboardNoticesAndInbox();
      fetchRoutinesAndSchoolInfo();
    }
  }, [currentTeacher]);

  const fetchDashboardNoticesAndInbox = async () => {
    try {
      // 1. Fetch Notices (Limit to recent 30)
      const qNotices = query(collection(db, 'schools', currentTeacher.schoolId, 'notices'), limit(30));
      const snapNotices = await getDocs(qNotices);
      const noticeList = [];
      snapNotices.forEach(d => {
        const data = d.data();
        const target = data.target || 'all';
        if (target === 'all' || target === 'teachers' || target === 'staff') {
          noticeList.push({ id: d.id, ...data });
        }
      });
      noticeList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setNoticeCount(noticeList.length);
      if (noticeList.length > 0) {
        setLatestNotice(noticeList[0]);
      }

      // 2. Fetch Direct Messages (Limit to recent 50)
      const qMsg = query(collection(db, 'schools', currentTeacher.schoolId, 'direct_messages'), limit(50));
      const snapMsg = await getDocs(qMsg);
      let unread = 0;
      snapMsg.forEach(d => {
        const m = d.data();
        if (m.read) return;
        const isForThisTeacher = 
          m.recipientType === 'all_teachers' ||
          (
            (m.recipientType === 'teacher' || m.recipientType === 'staff' || !m.recipientType) &&
            (
              m.recipientId === currentTeacher.id ||
              (currentTeacher.staffId && m.recipientId === currentTeacher.staffId) ||
              (currentTeacher.phone && m.recipientPhone === currentTeacher.phone) ||
              (m.recipientName && (
                m.recipientName.trim().toLowerCase() === (currentTeacher.nameEn || '').trim().toLowerCase() ||
                m.recipientName.trim().toLowerCase() === (currentTeacher.nameBn || '').trim().toLowerCase()
              ))
            )
          );
        if (isForThisTeacher) unread++;
      });
      setUnreadMsgCount(unread);
    } catch (err) {
      console.error("Error fetching dashboard notices/messages:", err);
    }
  };

  const fetchAssignedSubjects = async () => {
    if (!currentTeacher) return;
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
    } catch (error) {
      console.error("Error fetching assigned subjects:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRoutinesAndSchoolInfo = async () => {
    if (!currentTeacher?.schoolId) return;
    setRoutineLoading(true);
    try {
      // 1. Fetch academic settings (contains routines)
      const acadDocRef = doc(db, 'schools', currentTeacher.schoolId, 'settings', 'academic');
      const acadSnap = await getDoc(acadDocRef);
      if (acadSnap.exists()) {
        const data = acadSnap.data();
        setAllRoutines(data.routines || []);
        setAcademicSettings(data);
      }

      // 2. Fetch school profile for letterhead & branding
      let merged = {};
      try {
        const rootSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId));
        if (rootSnap.exists()) merged = { ...rootSnap.data() };
        const globalSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'global'));
        if (globalSnap.exists()) merged = { ...merged, ...globalSnap.data() };
      } catch (e) {
        console.error("Error fetching school branding:", e);
      }
      setSchoolProfile(merged);
    } catch (err) {
      console.error("Error fetching routine data:", err);
    } finally {
      setRoutineLoading(false);
    }
  };

  // Group routines by day for the current teacher
  const teacherRoutinesByDay = useMemo(() => {
    const byDay = {
      Saturday: [],
      Sunday: [],
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: []
    };

    if (!allRoutines || allRoutines.length === 0) return byDay;

    const tNameEn = (currentTeacher?.nameEn || '').trim().toLowerCase();
    const tNameBn = (currentTeacher?.nameBn || '').trim().toLowerCase();
    const tId = (currentTeacher?.id || '').trim().toLowerCase();
    const tStaffId = (currentTeacher?.staffId || '').trim().toLowerCase();

    allRoutines.forEach(r => {
      const routineDay = r.day;
      if (!byDay[routineDay]) byDay[routineDay] = [];
      const routineClass = r.class || '';
      const routineSection = r.section || '';

      (r.periods || []).forEach((p, idx) => {
        const pTeacher = (p.teacher || '').trim().toLowerCase();
        const pTeacherId = (p.teacherId || '').trim().toLowerCase();
        const pStaffId = (p.staffId || '').trim().toLowerCase();
        let isMatch = false;

        // 1. Direct match with teacher ID or staff ID
        if ((pTeacherId && (pTeacherId === tId || pTeacherId === tStaffId)) || 
            (pStaffId && (pStaffId === tStaffId || pStaffId === tId))) {
          isMatch = true;
        } else if (pTeacher) {
          // Direct match with teacher name/id
          if (tNameEn && (pTeacher === tNameEn || pTeacher.includes(tNameEn) || tNameEn.includes(pTeacher))) isMatch = true;
          else if (tNameBn && (pTeacher === tNameBn || pTeacher.includes(tNameBn) || tNameBn.includes(pTeacher))) isMatch = true;
          else if (tId && pTeacher === tId) isMatch = true;
          else if (tStaffId && pTeacher === tStaffId) isMatch = true;
        }

        // 2. Match with assignedSubjects for this class & subject if teacher name isn't conflicting
        if (!isMatch && assignedSubjects && assignedSubjects.length > 0) {
          const pSub = (p.subject || '').trim().toLowerCase();
          const matchesAssigned = assignedSubjects.some(sub => {
            const matchClass = !sub.class || sub.class.trim().toLowerCase() === routineClass.toLowerCase();
            const matchSub = (sub.subjectEn && sub.subjectEn.trim().toLowerCase() === pSub) ||
                             (sub.subjectBn && sub.subjectBn.trim().toLowerCase() === pSub);
            return matchClass && matchSub;
          });
          if (matchesAssigned && (!pTeacher || (tNameEn && pTeacher.includes(tNameEn)) || (tNameBn && pTeacher.includes(tNameBn)))) {
            isMatch = true;
          }
        }

        if (isMatch) {
          byDay[routineDay].push({
            id: `${r.id || routineClass}_${routineDay}_${idx}`,
            periodNo: idx + 1,
            time: p.time || `পিরিয়ড ${idx + 1}`,
            subject: p.subject || 'সাধারণ বিষয়',
            teacher: p.teacher || currentTeacher?.nameBn || currentTeacher?.nameEn,
            room: p.room || '',
            className: routineClass,
            section: routineSection
          });
        }
      });
    });

    // Sort periods inside each day by periodNo
    Object.keys(byDay).forEach(day => {
      byDay[day].sort((a, b) => a.periodNo - b.periodNo);
    });

    return byDay;
  }, [allRoutines, assignedSubjects, currentTeacher]);

  const todayClasses = teacherRoutinesByDay[todayDayKey] || [];
  const selectedClasses = teacherRoutinesByDay[selectedRoutineDay] || [];
  const totalWeeklyClasses = Object.values(teacherRoutinesByDay).reduce((sum, list) => sum + list.length, 0);

  // Print Official Weekly Class Routine for Teacher
  const handlePrintWeeklyRoutine = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("পপ-আপ উইন্ডো ব্লক করা আছে, অনুগ্রহ করে ব্রাউজার থেকে অনুমতি দিন।");
      return;
    }

    const schoolNameBn = schoolProfile.schoolNameBn || schoolProfile.schoolName || currentTeacher?.schoolName || 'শিক্ষা প্রতিষ্ঠান';
    const schoolNameEn = schoolProfile.schoolNameEn || schoolProfile.schoolName || '';
    const schoolAddress = schoolProfile.addressBn || schoolProfile.addressEn || schoolProfile.address || '';
    const schoolPhone = schoolProfile.phone || schoolProfile.mobile || schoolProfile.contactNumber || '';
    const schoolEmail = schoolProfile.email || '';
    const schoolLogo = schoolProfile.logoUrl || schoolProfile.logo || '';
    const schoolEiin = schoolProfile.eiin || '';
    const teacherName = currentTeacher?.nameBn || currentTeacher?.nameEn || 'শিক্ষক';
    const teacherId = currentTeacher?.staffId || currentTeacher?.id || '-';
    const teacherDesignation = currentTeacher?.designation || 'সহকারী শিক্ষক';
    const academicYear = academicSettings?.currentYear || new Date().getFullYear();

    let tableRowsHtml = '';
    let totalCount = 0;

    ROUTINE_DAYS.forEach(dayObj => {
      const dayClasses = teacherRoutinesByDay[dayObj.key] || [];
      totalCount += dayClasses.length;

      if (dayClasses.length === 0) {
        tableRowsHtml += `
          <tr>
            <td style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc; text-align: center; vertical-align: middle;">${dayObj.labelBn}<br/><span style="font-size: 11px; color: #64748b;">(${dayObj.labelEn})</span></td>
            <td colspan="5" style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; color: #94a3b8; font-style: italic;">এই দিনে কোনো ক্লাস নির্ধারিত নেই / ছুটি</td>
          </tr>
        `;
      } else {
        dayClasses.forEach((p, idx) => {
          tableRowsHtml += `
            <tr>
              ${idx === 0 ? `<td rowspan="${dayClasses.length}" style="padding: 10px; border: 1px solid #cbd5e1; font-weight: bold; background: #f8fafc; text-align: center; vertical-align: middle; width: 140px;">${dayObj.labelBn}<br/><span style="font-size: 11px; color: #64748b;">(${dayObj.labelEn})</span></td>` : ''}
              <td style="padding: 8px 12px; border: 1px solid #cbd5e1; text-align: center; font-weight: 600;">পিরিয়ড ${p.periodNo}</td>
              <td style="padding: 8px 12px; border: 1px solid #cbd5e1; text-align: center; color: #047857; font-weight: bold;">${p.time || '-'}</td>
              <td style="padding: 8px 12px; border: 1px solid #cbd5e1; font-weight: bold; color: #1e3a8a;">${p.className} ${p.section ? `<span style="font-size: 12px; color: #475569;">(${p.section})</span>` : ''}</td>
              <td style="padding: 8px 12px; border: 1px solid #cbd5e1; font-weight: bold;">${p.subject}</td>
              <td style="padding: 8px 12px; border: 1px solid #cbd5e1; text-align: center;">${p.room ? `<span style="background: #e0f2fe; color: #0369a1; padding: 2px 8px; border-radius: 4px; font-weight: 600;">${p.room}</span>` : '-'}</td>
            </tr>
          `;
        });
      }
    });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Teacher Routine - ${teacherName}</title>
        <style>
          @page { size: A4 portrait; margin: 12mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 15px; color: #1e293b; line-height: 1.4; margin: 0; }
          .header-container { display: flex; align-items: center; justify-content: center; gap: 16px; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 16px; }
          .header-logo { height: 65px; width: 65px; object-fit: contain; }
          .header-text { text-align: center; }
          .title { font-size: 22px; font-weight: 800; color: #1e3a8a; margin: 0 0 2px 0; }
          .title-en { font-size: 14px; color: #334155; margin: 0 0 4px 0; font-weight: 600; }
          .sub { font-size: 12px; color: #64748b; margin: 0; }
          .routine-badge { display: inline-block; margin-top: 6px; font-size: 14px; font-weight: 800; color: #0284c7; background: #e0f2fe; padding: 4px 16px; border-radius: 20px; border: 1px solid #bae6fd; }
          .meta-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; background: #f8fafc; padding: 12px 16px; border: 1.5px solid #e2e8f0; border-radius: 8px; margin-bottom: 16px; font-size: 13px; }
          .meta-item strong { color: #1e293b; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12.5px; }
          th { background: #f1f5f9; padding: 10px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: #1e293b; }
          .footer { display: flex; justify-content: space-between; margin-top: 55px; font-size: 13px; font-weight: bold; }
          .sig-line { border-top: 1.5px dashed #64748b; width: 180px; text-align: center; padding-top: 6px; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .watermark img { width: 100%; height: 100%; object-fit: contain; }
          .routine-container { position: relative; z-index: 1; }
          @media print {
            .no-print { display: none !important; }
            body { padding: 5px; }
          }
        </style>
      </head>
      <body>
        <div class="watermark">${schoolLogo ? `<img src="${schoolLogo}" alt="Logo Watermark" />` : ''}</div>
        <div class="routine-container">
        <div class="no-print" style="text-align: right; margin-bottom: 12px;">
          <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 10px 24px; border-radius: 6px; font-weight: bold; cursor: pointer; font-size: 14px; box-shadow: 0 2px 8px rgba(37,99,235,0.3);">🖨️ প্রিন্ট / সেভ করুন</button>
        </div>

        <div class="header-container">
          ${schoolLogo ? `<img src="${schoolLogo}" alt="Logo" class="header-logo" />` : ''}
          <div class="header-text">
            <h1 class="title">${schoolNameBn}</h1>
            ${schoolNameEn && schoolNameEn !== schoolNameBn ? `<div class="title-en">${schoolNameEn}</div>` : ''}
            <p class="sub">${schoolAddress}${schoolPhone ? ' | ফোন: ' + schoolPhone : ''}${schoolEiin ? ' | EIIN: ' + schoolEiin : ''}</p>
            <div class="routine-badge">শিক্ষকের ব্যক্তিগত সাপ্তাহিক ক্লাস রুটিন</div>
          </div>
        </div>

        <div class="meta-grid">
          <div class="meta-item"><strong>শিক্ষকের নাম:</strong> ${teacherName}</div>
          <div class="meta-item"><strong>পদবী:</strong> ${teacherDesignation}</div>
          <div class="meta-item"><strong>শিক্ষক আইডি:</strong> ${teacherId}</div>
          <div class="meta-item"><strong>শিক্ষাবর্ষ:</strong> ${academicYear}</div>
          <div class="meta-item"><strong>মোবাইল:</strong> ${currentTeacher?.phone || '-'}</div>
          <div class="meta-item"><strong>সাপ্তাহিক মোট ক্লাস:</strong> <span style="color: #2563eb; font-weight: 800;">${totalCount} টি</span></div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 140px;">বার (Day)</th>
              <th style="width: 85px;">পিরিয়ড</th>
              <th style="width: 130px;">সময়সূচি</th>
              <th>শ্রেণি ও শাখা</th>
              <th>বিষয় (Subject)</th>
              <th style="width: 90px;">কক্ষ (Room)</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>

        <div class="footer">
          <div class="sig-line">সংশ্লিষ্ট শিক্ষকের স্বাক্ষর</div>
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

  const toggleClass = (className) => {
    setExpandedClass(prev => prev === className ? null : className);
  };

  // Group subjects by class
  const groupedSubjects = assignedSubjects.reduce((acc, sub) => {
    const className = sub.class || 'Unknown Class';
    if (!acc[className]) acc[className] = [];
    acc[className].push(sub);
    return acc;
  }, {});

  // Color themes for period cards to give them high contrast, bold colorful borders and premium aesthetic
  const getPeriodTheme = (periodNo) => {
    const themes = [
      {
        border: '#3b82f6', // Rich Royal Blue
        topAccent: '#1d4ed8',
        leftAccent: '#2563eb',
        badgeBg: '#eff6ff',
        badgeColor: '#1d4ed8',
        badgeBorder: '#93c5fd',
        shadow: '0 6px 20px rgba(37, 99, 235, 0.12)'
      },
      {
        border: '#8b5cf6', // Rich Violet/Purple
        topAccent: '#6d28d9',
        leftAccent: '#7c3aed',
        badgeBg: '#f5f3ff',
        badgeColor: '#6d28d9',
        badgeBorder: '#c4b5fd',
        shadow: '0 6px 20px rgba(139, 92, 246, 0.12)'
      },
      {
        border: '#10b981', // Rich Emerald Green
        topAccent: '#047857',
        leftAccent: '#059669',
        badgeBg: '#ecfdf5',
        badgeColor: '#047857',
        badgeBorder: '#6ee7b7',
        shadow: '0 6px 20px rgba(16, 185, 129, 0.12)'
      },
      {
        border: '#f59e0b', // Rich Golden Amber
        topAccent: '#b45309',
        leftAccent: '#d97706',
        badgeBg: '#fffbeb',
        badgeColor: '#b45309',
        badgeBorder: '#fcd34d',
        shadow: '0 6px 20px rgba(245, 158, 11, 0.12)'
      },
      {
        border: '#06b6d4', // Rich Cyan
        topAccent: '#0e7490',
        leftAccent: '#0284c7',
        badgeBg: '#f0f9ff',
        badgeColor: '#0369a1',
        badgeBorder: '#7dd3fc',
        shadow: '0 6px 20px rgba(6, 182, 212, 0.12)'
      },
      {
        border: '#ec4899', // Rich Pink/Rose
        topAccent: '#be185d',
        leftAccent: '#e11d48',
        badgeBg: '#fff1f2',
        badgeColor: '#be123c',
        badgeBorder: '#f9a8d4',
        shadow: '0 6px 20px rgba(236, 72, 153, 0.12)'
      }
    ];
    return themes[((periodNo || 1) - 1) % themes.length] || themes[0];
  };

  if (loading) return <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>লোড হচ্ছে...</div>;

  return (
    <div className="teacher-page-container">
      {/* Mobile-friendly and theme styles */}
      <style>{`
        .teacher-page-container {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 20px;
          padding-bottom: 36px;
        }
        .teacher-section-card {
          background-color: #ffffff;
          border-radius: 24px;
          box-shadow: 0 8px 30px rgba(37, 99, 235, 0.07);
          border: 2px solid #93c5fd;
          border-top: 5px solid #2563eb;
          padding: 24px;
        }
        .routine-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 16px;
        }
        .routine-period-card {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .routine-period-card:hover {
          transform: translateY(-2px);
        }
        .routine-day-pills-bar {
          display: flex;
          gap: 8px;
          overflow-x: auto;
          padding-bottom: 10px;
          border-bottom: 1.5px solid #e2e8f0;
          margin-bottom: 20px;
          -webkit-overflow-scrolling: touch;
        }
        .routine-day-pills-bar::-webkit-scrollbar {
          height: 4px;
        }
        .routine-day-pills-bar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 4px;
        }
        @media (max-width: 640px) {
          .teacher-page-container {
            padding: 10px 8px !important;
            gap: 14px !important;
          }
          .teacher-section-card {
            padding: 16px 12px !important;
            border-radius: 18px !important;
            border-width: 1.5px !important;
          }
          .routine-cards-grid {
            grid-template-columns: 1fr !important;
            gap: 12px !important;
          }
          .routine-day-banner {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 8px !important;
            padding: 12px !important;
          }
          .profile-card-box {
            padding: 18px 14px !important;
            border-radius: 18px !important;
          }
        }
      `}</style>
      
      {/* Profile Card - Premium Redesign */}
      <div className="profile-card-box" style={{
        position: 'relative', overflow: 'hidden', backgroundColor: 'white', borderRadius: '24px',
        boxShadow: '0 8px 30px rgba(0,0,0,0.04)', border: '1.5px solid #cbd5e1', padding: '24px',
        display: 'flex', alignItems: 'center', gap: '20px'
      }}>
        <div style={{
          position: 'absolute', top: 0, right: 0, width: '128px', height: '128px',
          background: 'linear-gradient(to bottom right, #ede9fe, #fae8ff)', borderRadius: '50%',
          filter: 'blur(40px)', marginRight: '-40px', marginTop: '-40px', pointerEvents: 'none'
        }} />
        
        <div style={{
          position: 'relative', height: '80px', width: '80px', borderRadius: '50%', display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontSize: '36px', flexShrink: 0, padding: '4px',
          background: 'linear-gradient(to bottom right, #8b5cf6, #d946ef)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
        }}>
          <div style={{
            width: '100%', height: '100%', backgroundColor: 'white', borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '2px solid white'
          }}>
            {currentTeacher?.imageUrl ? (
              <img src={currentTeacher.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <span>🧑‍🏫</span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', zIndex: 10 }}>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#1e293b', letterSpacing: '-0.025em', margin: 0 }}>
            {currentTeacher?.nameEn || currentTeacher?.nameBn}
          </h2>
          <p style={{ fontSize: '13px', fontWeight: '600', color: '#7c3aed', margin: '2px 0 0 0' }}>
            {currentTeacher?.designation || 'Class Teacher'}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' }}>
            <span style={{
              fontSize: '12px', fontWeight: '700', color: '#64748b', backgroundColor: '#f1f5f9',
              padding: '4px 10px', borderRadius: '6px', letterSpacing: '0.025em'
            }}>ID: {currentTeacher?.staffId || currentTeacher?.id}</span>
          </div>
        </div>
      </div>

      {/* Latest Notice Banner if available */}
      {latestNotice && (
        <div 
          onClick={() => navigate('/teacher/notices')}
          style={{
            cursor: 'pointer',
            background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
            border: '1.5px solid #fde68a',
            borderRadius: '24px',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 4px 14px rgba(245, 158, 11, 0.12)',
            transition: 'all 0.2s'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '14px',
              backgroundColor: '#fef3c7', border: '1px solid #fcd34d',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '22px', flexShrink: 0
            }}>
              📢
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                <span style={{ fontSize: '11px', fontWeight: '800', color: '#b45309', backgroundColor: '#fef3c7', padding: '2px 8px', borderRadius: '6px', border: '1px solid #fde68a' }}>
                  সর্বশেষ নোটিশ ({latestNotice.category || 'সাধারণ'})
                </span>
                <span style={{ fontSize: '11px', color: '#92400e', fontWeight: '600' }}>
                  {latestNotice.date || 'আজ'}
                </span>
              </div>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#78350f' }}>
                {latestNotice.title}
              </h4>
            </div>
          </div>
          <span style={{ fontSize: '12px', fontWeight: '800', color: '#d97706', whiteSpace: 'nowrap', marginLeft: '12px' }}>
            পড়ুন →
          </span>
        </div>
      )}

      {/* Stats & Quick Actions Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px' }}>
        {/* Notice Board */}
        <div onClick={() => navigate('/teacher/notices')} style={{
          cursor: 'pointer', background: 'linear-gradient(to bottom right, #f59e0b, #d97706)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden',
          transition: 'all 0.2s'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontSize: '26px', marginBottom: '2px', lineHeight: 1 }}>
            📢
          </div>
          <div style={{ fontWeight: '800', fontSize: '19px', marginTop: '2px' }}>
            {noticeCount} টি
          </div>
          <span style={{ fontSize: '10px', color: '#fef3c7', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '4px' }}>Notice Board</span>
        </div>

        {/* Inbox */}
        <div onClick={() => navigate('/teacher/inbox')} style={{
          cursor: 'pointer', background: 'linear-gradient(to bottom right, #059669, #10b981)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden',
          transition: 'all 0.2s'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontSize: '26px', marginBottom: '2px', lineHeight: 1 }}>
            💬
          </div>
          <div style={{ fontWeight: '800', fontSize: '16px', marginTop: '2px' }}>
            {unreadMsgCount > 0 ? `${unreadMsgCount} টি নতুন` : 'ইনবক্স'}
          </div>
          <span style={{ fontSize: '10px', color: '#d1fae5', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '4px' }}>Teacher Inbox</span>
        </div>

        {/* Portal Status */}
        <div style={{
          background: 'linear-gradient(to bottom right, #10b981, #14b8a6)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '18px', marginBottom: '4px' }}>
            <div style={{ width: '10px', height: '10px', backgroundColor: 'white', borderRadius: '50%', boxShadow: '0 0 10px rgba(255,255,255,0.8)' }}></div> Active
          </div>
          <span style={{ fontSize: '10px', color: '#d1fae5', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Portal Status</span>
        </div>
        
        {/* Assigned Subjects */}
        <div style={{
          background: 'linear-gradient(to bottom right, #3b82f6, #4f46e5)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontWeight: '800', fontSize: '28px', marginBottom: '0', lineHeight: 1 }}>
            {assignedSubjects.length}
          </div>
          <span style={{ fontSize: '10px', color: '#dbeafe', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '4px' }}>Assigned Subjects</span>
        </div>

        {/* Class Routine Quick Card */}
        <div 
          onClick={() => {
            const el = document.getElementById('teacher-routine-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          style={{
            cursor: 'pointer', background: 'linear-gradient(to bottom right, #0284c7, #0369a1)', borderRadius: '24px',
            padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden',
            transition: 'all 0.2s'
          }}
        >
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontSize: '26px', marginBottom: '2px', lineHeight: 1 }}>
            📅
          </div>
          <div style={{ fontWeight: '800', fontSize: '17px', marginTop: '2px' }}>
            {todayClasses.length > 0 ? `${todayClasses.length} টি ক্লাস আজ` : 'আজ ছুটি / ক্লাস নেই'}
          </div>
          <span style={{ fontSize: '10px', color: '#e0f2fe', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '4px' }}>দৈনিক ক্লাস রুটিন</span>
        </div>

        {/* Leave Application */}
        <div onClick={() => navigate('/teacher/leave')} style={{
          cursor: 'pointer', background: 'linear-gradient(to bottom right, #8b5cf6, #7c3aed)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden',
          transition: 'all 0.2s'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontSize: '26px', marginBottom: '4px', lineHeight: 1 }}>
            🌴
          </div>
          <span style={{ fontSize: '10px', color: '#ede9fe', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Leave Application</span>
        </div>
        
        {/* Settings */}
        <div onClick={() => navigate('/teacher/settings')} style={{
          cursor: 'pointer', background: 'linear-gradient(to bottom right, #64748b, #475569)', borderRadius: '24px',
          padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          textAlign: 'center', color: 'white', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', position: 'relative', overflow: 'hidden',
          transition: 'all 0.2s'
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0, width: '64px', height: '64px',
            backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '50%', filter: 'blur(24px)'
          }} />
          <div style={{ fontSize: '26px', marginBottom: '4px', lineHeight: 1 }}>
            ⚙️
          </div>
          <span style={{ fontSize: '10px', color: '#f8fafc', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Settings</span>
        </div>
      </div>

      {/* Teacher Daily Class Routine Section */}
      <div id="teacher-routine-section" className="teacher-section-card">
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b', fontWeight: '800', fontSize: '19px', margin: 0 }}>
              <span style={{ fontSize: '22px' }}>📅</span> আমার দৈনিক ক্লাস সূচি
            </h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
              আপনার বিষয় ও শ্রেণির দৈনিক সময়সূচি (মোট সাপ্তাহিক ক্লাস: <strong style={{ color: '#2563eb' }}>{totalWeeklyClasses}টি</strong>)
            </p>
          </div>
          <button 
            onClick={handlePrintWeeklyRoutine}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1.5px solid #bfdbfe',
              padding: '10px 18px', borderRadius: '12px', fontWeight: '700', fontSize: '13px',
              cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 2px 6px rgba(37,99,235,0.08)'
            }}
          >
            <span>🖨️</span> সাপ্তাহিক রুটিন প্রিন্ট
          </button>
        </div>

        {/* Day Selector Tabs */}
        <div className="routine-day-pills-bar">
          {ROUTINE_DAYS.map(d => {
            const isToday = d.key === todayDayKey;
            const isSelected = d.key === selectedRoutineDay;
            const count = (teacherRoutinesByDay[d.key] || []).length;

            return (
              <button
                key={d.key}
                onClick={() => setSelectedRoutineDay(d.key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '10px 16px', borderRadius: '14px',
                  cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.2s',
                  flexShrink: 0,
                  background: isSelected 
                    ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' 
                    : isToday 
                      ? '#eff6ff' 
                      : '#ffffff',
                  color: isSelected ? 'white' : isToday ? '#1d4ed8' : '#334155',
                  boxShadow: isSelected ? '0 4px 12px rgba(37,99,235,0.25)' : 'none',
                  fontWeight: isSelected ? '800' : '700',
                  fontSize: '13px',
                  border: isSelected ? '1.5px solid #1d4ed8' : isToday ? '1.5px solid #60a5fa' : '1.5px solid #cbd5e1'
                }}
              >
                <span>{d.labelBn}</span>
                {isToday && (
                  <span style={{
                    fontSize: '10px', padding: '1px 6px', borderRadius: '6px',
                    backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : '#dbeafe',
                    color: isSelected ? 'white' : '#1e40af', fontWeight: '800'
                  }}>আজ</span>
                )}
                <span style={{
                  fontSize: '11px', padding: '2px 7px', borderRadius: '10px',
                  backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                  color: isSelected ? 'white' : '#475569', fontWeight: '800',
                  border: isSelected ? 'none' : '1px solid #cbd5e1'
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Day Content */}
        {routineLoading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
            রুটিন লোড হচ্ছে...
          </div>
        ) : (
          <div>
            {/* Day Header Banner */}
            <div className="routine-day-banner" style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              backgroundColor: selectedRoutineDay === todayDayKey ? '#f0fdf4' : '#f8fafc',
              border: `1.5px solid ${selectedRoutineDay === todayDayKey ? '#86efac' : '#cbd5e1'}`,
              borderRadius: '16px', padding: '12px 18px', marginBottom: '18px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '20px' }}>
                  {selectedRoutineDay === todayDayKey ? '🌟' : '📌'}
                </span>
                <div>
                  <span style={{ fontWeight: '800', color: selectedRoutineDay === todayDayKey ? '#166534' : '#0f172a', fontSize: '14.5px' }}>
                    {ROUTINE_DAYS.find(d => d.key === selectedRoutineDay)?.labelBn} ({selectedRoutineDay}) এর ক্লাস সূচি
                  </span>
                  {selectedRoutineDay === todayDayKey && (
                    <span style={{ marginLeft: '8px', fontSize: '11px', fontWeight: '800', color: '#15803d', backgroundColor: '#dcfce7', padding: '3px 8px', borderRadius: '6px', border: '1px solid #86efac' }}>
                      আজকের দিন
                    </span>
                  )}
                </div>
              </div>
              <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#475569' }}>
                মোট ক্লাস: <strong style={{ color: '#0f172a', fontSize: '14px' }}>{selectedClasses.length}টি</strong>
              </span>
            </div>

            {/* If No Classes */}
            {selectedClasses.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '40px 20px', borderRadius: '18px',
                border: '2px dashed #cbd5e1', backgroundColor: '#fafafa', color: '#64748b'
              }}>
                <div style={{ fontSize: '40px', marginBottom: '8px' }}>
                  {selectedRoutineDay === 'Friday' ? '🕌' : '☕'}
                </div>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '16px', fontWeight: '800', color: '#334155' }}>
                  {selectedRoutineDay === 'Friday' ? 'শুক্রবার সাপ্তাহিক ছুটির দিন' : 'এই দিনে আপনার কোনো ক্লাস নির্ধারিত নেই!'}
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                  উপরে অন্য কোনো বার নির্বাচন করে সেই দিনের ক্লাস সূচি দেখতে পারেন।
                </p>
              </div>
            ) : (
              /* Period Cards Grid - High Contrast & Mobile Friendly */
              <div className="routine-cards-grid">
                {selectedClasses.map((p, idx) => {
                  const theme = getPeriodTheme(p.periodNo || idx + 1);
                  return (
                    <div 
                      key={p.id} 
                      className="routine-period-card"
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '18px',
                        border: `2.5px solid ${theme.border}`,
                        borderTop: `5px solid ${theme.topAccent}`,
                        borderLeft: `6px solid ${theme.leftAccent}`,
                        padding: '18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxShadow: theme.shadow,
                        position: 'relative',
                        overflow: 'hidden'
                      }}
                    >
                      {/* Period Top Ribbon */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <span style={{
                          fontSize: '11.5px', fontWeight: '800', backgroundColor: theme.badgeBg, color: theme.badgeColor,
                          padding: '4px 12px', borderRadius: '8px', border: `1.5px solid ${theme.badgeBorder}`, letterSpacing: '0.025em'
                        }}>
                          পিরিয়ড {p.periodNo}
                        </span>
                        <span style={{
                          display: 'flex', alignItems: 'center', gap: '5px',
                          fontSize: '12px', fontWeight: '800', color: '#065f46',
                          backgroundColor: '#ecfdf5', padding: '4px 10px', borderRadius: '8px', border: '1.5px solid #a7f3d0'
                        }}>
                          ⏰ {p.time || '-'}
                        </span>
                      </div>

                      {/* Subject & Class Info */}
                      <div>
                        <h4 style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: '800', color: '#0f172a' }}>
                          📖 {p.subject}
                        </h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{
                            fontSize: '12px', fontWeight: '700', color: '#1d4ed8', backgroundColor: '#eff6ff',
                            padding: '4px 10px', borderRadius: '8px', border: '1.5px solid #bfdbfe'
                          }}>
                            🏫 {p.className} {p.section ? `(${p.section})` : ''}
                          </span>
                          {p.room && (
                            <span style={{
                              fontSize: '12px', fontWeight: '700', color: '#92400e', backgroundColor: '#fffbeb',
                              padding: '4px 10px', borderRadius: '8px', border: '1.5px solid #fde68a'
                            }}>
                              📍 কক্ষ: {p.room}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div style={{
                        display: 'flex', gap: '10px', paddingTop: '12px', borderTop: '1.5px dashed #cbd5e1', marginTop: 'auto'
                      }}>
                        <button
                          onClick={() => navigate('/teacher/attendance')}
                          style={{
                            flex: 1, padding: '10px 12px', borderRadius: '10px', border: '1.5px solid #a7f3d0',
                            backgroundColor: '#ecfdf5', color: '#047857', fontWeight: '800', fontSize: '12.5px',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                            boxShadow: '0 2px 4px rgba(4, 120, 87, 0.06)'
                          }}
                        >
                          📝 হাজিরা
                        </button>
                        <button
                          onClick={() => navigate('/teacher/homework')}
                          style={{
                            flex: 1, padding: '10px 12px', borderRadius: '10px', border: '1.5px solid #ddd6fe',
                            backgroundColor: '#f5f3ff', color: '#6d28d9', fontWeight: '800', fontSize: '12.5px',
                            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                            boxShadow: '0 2px 4px rgba(109, 40, 217, 0.06)'
                          }}
                        >
                          📚 হোমওয়ার্ক
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Assigned Classes List */}
      {Object.keys(groupedSubjects).length > 0 && (
        <div className="teacher-section-card">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b', fontWeight: '800', fontSize: '18px', margin: '0 0 20px 0' }}>
            <span style={{ fontSize: '20px' }}>📚</span> Assigned Classes
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {Object.keys(groupedSubjects).map((className, i) => (
              <div key={className} style={{
                display: 'flex', flexDirection: 'column', borderRadius: '16px', border: '1.5px solid #cbd5e1',
                backgroundColor: '#f8fafc', overflow: 'hidden'
              }}>
                <div 
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', cursor: 'pointer' }}
                  onClick={() => toggleClass(className)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%', backgroundColor: '#ede9fe', color: '#7c3aed',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700', fontSize: '14px', flexShrink: 0
                    }}>
                      {i + 1}
                    </div>
                    <span style={{ fontWeight: '700', color: '#334155' }}>{className}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{
                      fontSize: '11px', fontWeight: '800', color: '#4f46e5', backgroundColor: '#e0e7ff',
                      padding: '6px 12px', borderRadius: '8px', letterSpacing: '0.025em'
                    }}>
                      {groupedSubjects[className].length} Subjects
                    </span>
                    <span style={{
                      transform: expandedClass === className ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.3s', color: '#94a3b8'
                    }}>▼</span>
                  </div>
                </div>
                
                {expandedClass === className && (
                  <div style={{
                    backgroundColor: 'white', padding: '16px', borderTop: '1px solid #f1f5f9',
                    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px'
                  }}>
                    {groupedSubjects[className].map((sub) => (
                      <div key={sub.id} style={{
                        display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', borderRadius: '12px',
                        border: '1px solid #f1f5f9', backgroundColor: '#f8fafc'
                      }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#a78bfa' }}></div>
                        <span style={{ fontWeight: '600', color: '#475569', fontSize: '14px' }}>{sub.subjectBn || sub.subjectEn}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guidelines Card */}
      <div className="teacher-section-card" style={{ position: 'relative', overflow: 'hidden' }}>
        <div style={{
          position: 'absolute', bottom: 0, left: 0, width: '100%', height: '4px',
          background: 'linear-gradient(to right, #8b5cf6, #d946ef)'
        }} />
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b', fontWeight: '800', fontSize: '18px', margin: '0 0 20px 0' }}>
          <span style={{ fontSize: '20px' }}>📌</span> শিক্ষক নির্দেশিকা
        </h3>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: '16px', fontSize: '14px', color: '#475569', fontWeight: '500', padding: 0, margin: 0, listStyle: 'none' }}>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', backgroundColor: '#f8fafc', padding: '12px', borderRadius: '12px' }}>
            <span style={{ color: '#8b5cf6', fontSize: '18px' }}>⏰</span>
            <span style={{ lineHeight: '1.5' }}>প্রতিদিন <strong>সময়মতো</strong> স্কুলে উপস্থিত হোন।</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', backgroundColor: '#f8fafc', padding: '12px', borderRadius: '12px' }}>
            <span style={{ color: '#10b981', fontSize: '18px' }}>✅</span>
            <span style={{ lineHeight: '1.5' }}>নিয়মিত শিক্ষার্থীদের <strong>হাজিরা (Attendance)</strong> পোর্টালে যুক্ত করুন।</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', backgroundColor: '#f8fafc', padding: '12px', borderRadius: '12px' }}>
            <span style={{ color: '#3b82f6', fontSize: '18px' }}>📝</span>
            <span style={{ lineHeight: '1.5' }}>নিয়মিত <strong>হোমওয়ার্ক</strong> জমা দিন এবং পূর্বের হোমওয়ার্ক চেক করুন।</span>
          </li>
          <li style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', backgroundColor: '#f8fafc', padding: '12px', borderRadius: '12px' }}>
            <span style={{ color: '#d946ef', fontSize: '18px' }}>💯</span>
            <span style={{ lineHeight: '1.5' }}>নির্ধারিত সময়ের মধ্যে <strong>পরীক্ষার মার্কস</strong> এন্ট্রি সম্পন্ন করুন।</span>
          </li>
        </ul>
      </div>

    </div>
  );
};

export default TeacherDashboard;
