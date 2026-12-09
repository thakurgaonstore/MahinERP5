import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy, where, doc, getDoc, getCountFromServer, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import styles from './DashboardHome.module.css';
import { 
  MdOutlinePeopleAlt, 
  MdAttachMoney, 
  MdOutlineAssignmentTurnedIn, 
  MdTrendingDown,
  MdTrendingUp,
  MdAccountBalanceWallet,
  MdInventory,
  MdOutlineReceiptLong,
  MdAddCircleOutline,
  MdCampaign,
  MdPrint,
  MdClose,
  MdVisibility,
  MdArrowForward,
  MdSecurity,
  MdSchool,
  MdGrade,
  MdCalendarToday,
  MdCheckCircle
} from 'react-icons/md';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';

// Stale-while-revalidate dashboard cache per schoolId for 0ms repeat load
const dashboardMemoryCache = new Map();

const DashboardHome = () => {
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [stats, setStats] = useState({
    totalStudents: 0,
    totalStaff: 0,
    presentToday: 0,
    attendancePercent: 0,
    accountBalance: 0,
    todayCollection: 0,
    monthCollection: 0,
    yearCollection: 0,
    totalCollection: 0,
    todayIncome: 0,
    todayExpense: 0,
    monthExpense: 0,
    yearIncome: 0,
    yearExpense: 0,
    totalExpense: 0,
    inventoryValue: 0
  });

  const [combinedActivities, setCombinedActivities] = useState([]);
  const [notices, setNotices] = useState([]);
  const [noticeFilter, setNoticeFilter] = useState('all'); // 'all' (public/everyone) or 'everything'
  const [financeTab, setFinanceTab] = useState('month'); // 'today' | 'month' | 'year' | 'all'
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return '🌅 শুভ সকাল';
    if (hour >= 12 && hour < 16) return '☀️ শুভ দুপুর';
    if (hour >= 16 && hour < 19) return '🌇 শুভ অপরাহ্ন';
    return '🌙 শুভ রাত্রি';
  };

  useEffect(() => {
    if (!schoolId) return;

    // 1. Hydrate immediately from memory or sessionStorage so UI renders in 0ms
    let hasCached = false;
    const mem = dashboardMemoryCache.get(schoolId);
    if (mem) {
      setStats(mem.stats);
      setSchoolConfig(mem.schoolConfig);
      setNotices(mem.notices);
      setCombinedActivities(mem.combinedActivities);
      setLoading(false);
      hasCached = true;
    } else {
      try {
        const raw = sessionStorage.getItem(`mahinerp_dash_${schoolId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.stats) {
            setStats(parsed.stats);
            if (parsed.schoolConfig) setSchoolConfig(parsed.schoolConfig);
            if (Array.isArray(parsed.notices)) setNotices(parsed.notices);
            if (Array.isArray(parsed.combinedActivities)) setCombinedActivities(parsed.combinedActivities);
            setLoading(false);
            hasCached = true;
          }
        }
      } catch { /* ignore storage errors */ }
    }

    fetchDashboardData({ silent: hasCached });
  }, [schoolId]);

  function parseDateStr(ds) {
    if(!ds) return 0;
    if(ds.includes('-') && ds.split('-')[0].length === 4) return new Date(ds).getTime();
    if(ds.includes('-') && ds.split('-')[2].length === 4) {
        const [d, m, y] = ds.split('-');
        return new Date(`${y}-${m}-${d}`).getTime();
    }
    return 0;
  }

  function formatDisplayDate(ds) {
    if (!ds) return '';
    // If YYYY-MM-DD (e.g. 2026-10-22) -> convert to DD-MM-YYYY (22-10-2026)
    if (ds.includes('-') && ds.split('-')[0].length === 4) {
      const parts = ds.split('-');
      if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return ds;
  }

  const fetchDashboardData = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const currentDayStr = String(now.getDate()).padStart(2, '0');
      const currentMonthStr = String(now.getMonth() + 1).padStart(2, '0');
      const currentYearStr = String(now.getFullYear());
      const todayDateStr = `${currentDayStr}-${currentMonthStr}-${currentYearStr}`;
      const todayIsoStr = `${currentYearStr}-${currentMonthStr}-${currentDayStr}`;

      // Run ALL independent Firestore queries in parallel instead of sequentially (5-8x faster!)
      const [
        configRes,
        studentsCountRes,
        attRes,
        invRes,
        txRes,
        accSettingsRes,
        staffCountRes,
        invenRes,
        noticeRes
      ] = await Promise.allSettled([
        getDoc(doc(db, 'schools', schoolId, 'settings', 'global')),
        getCountFromServer(collection(db, 'schools', schoolId, 'students')),
        getDocs(query(collection(db, 'schools', schoolId, 'attendance'), where('date', '==', today))),
        getDocs(query(collection(db, 'schools', schoolId, 'invoices'), orderBy('date', 'desc'), limit(150))),
        getDocs(query(collection(db, 'schools', schoolId, 'transactions'), orderBy('date', 'desc'), limit(150))),
        getDoc(doc(db, 'schools', schoolId, 'settings', 'accounts')),
        getCountFromServer(collection(db, 'schools', schoolId, 'staff')),
        getDocs(collection(db, 'schools', schoolId, 'inventory')),
        getDocs(query(collection(db, 'schools', schoolId, 'notices'), limit(40)))
      ]);

      // 0. School Config
      let nextSchoolConfig = null;
      if (configRes.status === 'fulfilled' && configRes.value.exists()) {
        nextSchoolConfig = configRes.value.data();
        setSchoolConfig(nextSchoolConfig);
      }

      // 1. Students Count
      let totalStudents = 0;
      if (studentsCountRes.status === 'fulfilled') {
        totalStudents = studentsCountRes.value.data().count;
      } else {
        try {
          const studentsSnap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(500)));
          totalStudents = studentsSnap.size;
        } catch { /* ignore */ }
      }

      // 2. Attendance (Today's)
      let presentCount = 0;
      if (attRes.status === 'fulfilled') {
        attRes.value.forEach(doc => {
          const records = doc.data().records || [];
          records.forEach(student => {
            if (student.status === 'Present') presentCount++;
          });
        });
      }
      const attendancePercent = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

      // 3. Invoices
      let todayCollection = 0, monthCollection = 0, yearCollection = 0, totalCollection = 0;
      let activities = [];

      if (invRes.status === 'fulfilled') {
        invRes.value.forEach(doc => {
          const data = doc.data();
          const amount = Number(data.totalAmount || 0);
          totalCollection += amount;

          const isToday = data.date === todayDateStr || data.date === todayIsoStr;
          const isMonth = (data.date && data.date.endsWith(`${currentMonthStr}-${currentYearStr}`)) ||
                          (data.date && data.date.startsWith(`${currentYearStr}-${currentMonthStr}`));
          const isYear = (data.date && data.date.endsWith(currentYearStr)) ||
                         (data.date && data.date.startsWith(currentYearStr));

          if (isToday) todayCollection += amount;
          if (isMonth) monthCollection += amount;
          if (isYear) yearCollection += amount;

          activities.push({
            id: doc.id,
            type: 'Invoice',
            title: `Student Fee: ${data.studentName || 'N/A'}`,
            desc: `Class: ${data.class || 'N/A'} | Roll: ${data.roll || 'N/A'}`,
            amount: amount,
            date: formatDisplayDate(data.date),
            parsedDate: parseDateStr(data.date),
            raw: data
          });
        });
      }

      // 4. Transactions
      let balance = 0, todayIn = 0, todayEx = 0, monthEx = 0, totalEx = 0;
      let yearIn = 0, yearEx = 0;

      if (txRes.status === 'fulfilled') {
        txRes.value.forEach(doc => {
          const data = doc.data();
          const amt = Number(data.amount || 0);

          const isFeeSync = data.category === 'Student Fee' || 
                            Boolean(data.ref && String(data.category || '').toLowerCase().includes('fee')) ||
                            Boolean(data.desc && String(data.desc || '').toLowerCase().includes('fee collection'));

          const isToday = data.date === todayIsoStr || data.date === todayDateStr;
          const isMonth = (data.date && data.date.startsWith(`${currentYearStr}-${currentMonthStr}`)) ||
                          (data.date && data.date.endsWith(`${currentMonthStr}-${currentYearStr}`));
          const isYear = (data.date && data.date.startsWith(currentYearStr)) ||
                         (data.date && data.date.endsWith(currentYearStr));
          
          if (data.type === 'Income') {
             balance += amt;
             if (!isFeeSync) {
               if (isYear) yearIn += amt;
               if (isToday) todayIn += amt;
             }
          }
          if (data.type === 'Expense') {
            balance -= amt;
            totalEx += amt;
            if (isMonth) monthEx += amt;
            if (isYear) yearEx += amt;
            if (isToday) todayEx += amt;
          }

          if (!isFeeSync) {
            activities.push({
              id: doc.id,
              type: data.type,
              title: `${data.type}: ${data.category || 'General'}`,
              desc: data.description || data.desc || 'No description',
              amount: amt,
              date: formatDisplayDate(data.date),
              parsedDate: parseDateStr(data.date),
              raw: data
            });
          }
        });
      }

      // 5. Authoritative Account Settings
      let authoritativeBalance = balance;
      let lifetimeAccIncome = 0;
      let lifetimeAccExpense = 0;
      if (accSettingsRes.status === 'fulfilled' && accSettingsRes.value.exists()) {
        const accData = accSettingsRes.value.data();
        if (accData.funds && typeof accData.funds === 'object') {
          authoritativeBalance = Object.values(accData.funds).reduce((sum, v) => sum + (Number(v) || 0), 0);
        }
        if (accData.lifetimeIncome !== undefined) {
          lifetimeAccIncome = Number(accData.lifetimeIncome) || 0;
        }
        if (accData.lifetimeExpense !== undefined) {
          lifetimeAccExpense = Number(accData.lifetimeExpense) || 0;
        }
      }

      // 6. Staff Count & Inventory Valuation
      let totalStaff = 0;
      if (staffCountRes.status === 'fulfilled') {
        totalStaff = staffCountRes.value.data().count;
      } else {
        try {
          const staffSnap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
          totalStaff = staffSnap.size;
        } catch { /* ignore */ }
      }

      let inventoryValue = 0;
      if (invenRes.status === 'fulfilled') {
        invenRes.value.forEach(doc => {
          const item = doc.data();
          inventoryValue += (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
        });
      }

      // 7. Notices
      let fetchedNotices = [];
      if (noticeRes.status === 'fulfilled') {
        noticeRes.value.forEach(doc => {
          const d = doc.data();
          fetchedNotices.push({ id: doc.id, ...d });
        });
        fetchedNotices.sort((a, b) => (b.createdAt || b.timestamp || 0) - (a.createdAt || a.timestamp || 0));
        setNotices(fetchedNotices);
      }

      const nextStats = {
        totalStudents, totalStaff, presentToday: presentCount, attendancePercent,
        accountBalance: authoritativeBalance, todayCollection, monthCollection, yearCollection,
        totalCollection,
        lifetimeIncome: lifetimeAccIncome,
        todayIncome: todayIn, todayExpense: todayEx, 
        monthExpense: monthEx, totalExpense: Math.max(totalEx, lifetimeAccExpense), inventoryValue,
        yearIncome: yearCollection + yearIn, yearExpense: yearEx
      };
      setStats(nextStats);

      activities.sort((a, b) => b.parsedDate - a.parsedDate);
      const topActivities = activities.slice(0, 10);
      setCombinedActivities(topActivities);

      // Update instant cache for repeat visits
      const cacheEntry = {
        stats: nextStats,
        schoolConfig: nextSchoolConfig || schoolConfig,
        notices: fetchedNotices,
        combinedActivities: topActivities
      };
      dashboardMemoryCache.set(schoolId, cacheEntry);
      try {
        sessionStorage.setItem(`mahinerp_dash_${schoolId}`, JSON.stringify(cacheEntry));
      } catch { /* ignore quota limits */ }

    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    }
    setLoading(false);
  };

  const handlePrintInvoice = async (inv) => {
    const st = { 
      nameEn: inv.studentName || 'N/A', 
      roll: inv.roll || 'N/A', 
      class: inv.class || 'N/A', 
      section: inv.section || '' 
    };
    const total = inv.totalAmount || 0;
    const invId = inv.invoiceId || inv.id;
    const qrString = `Inv:${invId}\nName:${st.nameEn}\nRoll:${st.roll}\nTotal:${total}`;

    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(qrString, { width: 150, margin: 1 });
    } catch (e) {
      console.error("Error creating QR Code:", e);
    }

    const renderDetails = () => {
      if (!inv.details) return `<tr><td style="padding:5px;">Fee</td><td style="text-align:right; font-weight:bold; padding:5px;">${total}</td></tr>`;
      let detailsRows = Object.entries(inv.details)
        .filter(([key, val]) => val > 0 && key !== 'ExamName' && key !== 'InventoryDesc' && key !== 'Discount')
        .map(([key, val]) => {
          let label = key;
          if (key === 'Admission') label = 'Admission Fee';
          if (key === 'Tuition') label = 'Tuition Fee';
          if (key === 'Exam') label = `Exam Fee (${inv.details.ExamName || ''})`;
          if (key === 'Late') label = 'Late Fee';
          if (key === 'Other') label = 'Other Fee';
          if (key === 'InventoryDues') label = `Inventory Items (${inv.details.InventoryDesc || 'Stationery'})`;
          return `<tr><td style="padding:5px;">${label}</td><td style="text-align:right; font-weight:bold; padding:5px;">${val}</td></tr>`;
        }).join('');

      const discountAmt = Number(inv.details.Discount || inv.discount || 0);
      if (discountAmt > 0) {
        detailsRows += `<tr style="color:#b91c1c; font-weight:600; background:#fff1f2;"><td style="padding:5px;">Special Discount / বিশেষ ছাড়</td><td style="text-align:right; padding:5px;">- ৳ ${discountAmt}</td></tr>`;
      }
      return detailsRows;
    };

    function makeCopy(type) {
        const title = type === 'school' ? 'Office Copy' : 'Student Copy';
        const borderStyle = type === 'school' ? 'border-bottom: 2px dashed #000;' : '';
        const schoolName = schoolConfig?.schoolNameEn || schoolConfig?.schoolNameBn || 'Mahin ERP School';
        const schoolAddress = schoolConfig?.addressEn || schoolConfig?.addressBn || 'Dhaka, Bangladesh';
        let cName = inv.collectedByName || '';
        let cId = inv.collectedById || inv.collectedByStaffId || '';

        if (!cName && inv.collectedBy) {
          cName = inv.collectedBy;
        }

        if (!cName) {
          cName = userProfile?.nameEn || userProfile?.name || currentUser?.displayName || '';
        }

        // Strip any existing role or ID brackets from name
        let cleanName = String(cName || '')
          .replace(/\s*\((Accountant|Accounts|Staff|Admin|Teacher|school_admin|super_admin)\)/gi, '')
          .replace(/\s*\(ID:[^)]+\)/gi, '')
          .replace(/\s*\([A-Za-z0-9_-]+\)/gi, '')
          .trim();

        if (!cId) {
          cId = userProfile?.staffId || (userProfile?.role === 'school_admin' || userProfile?.role === 'admin' ? 'Admin' : '');
        }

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

        const rLower = String(inv.collectedByRole || userProfile?.role || 'Accounts').toLowerCase();
        const roleTitle = rLower.includes('account') ? 'Accountant' : (rLower.includes('staff') ? 'Staff' : 'Accounts');

        return `
        <div style="width: 100%; height: 148mm; padding: 8mm 12mm; position: relative; box-sizing: border-box; ${borderStyle}">
            <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:220px; height:220px; opacity:0.07; pointer-events:none; z-index:0; display:flex; align-items:center; justify-content:center; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;">${schoolConfig?.logoUrl ? `<img src="${schoolConfig.logoUrl}" style="width:100%; height:100%; object-fit:contain;" alt="Watermark" />` : ''}</div>
            <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%) rotate(-45deg); font-size:60px; color:rgba(44,62,80,0.04); font-weight:900; z-index:0;">PAID</div>
            <div style="position:absolute; top:8mm; right:12mm; background:#3498db; color:white; padding:3px 10px; border-radius:15px; font-size:10px; font-weight:bold; z-index:2;">${title}</div>
            <div style="display:flex; align-items:center; border-bottom:2px solid #3498db; padding-bottom:8px; margin-bottom:10px; position:relative; z-index:1;">
                <img src="${schoolConfig?.logoUrl || ''}" style="width:50px; height:50px; object-fit:contain; margin-right:10px;" alt="">
                <div><h2 style="margin:0; font-size:20px; color:#2c3e50;">${schoolName}</h2><p style="margin:0; font-size:10px; color:#666;">${schoolAddress}</p></div>
            </div>
            <div style="display:grid; grid-template-columns: 1.2fr 0.8fr; gap:5px 15px; background:#f8f9fa; padding:8px; border-radius:6px; border:1px solid #eee; margin-bottom:10px; font-size:11px; position:relative; z-index:1;">
                <div style="grid-column: span 2; border-bottom:1px dashed #ccc; padding-bottom:3px;"><b style="color:#3498db;">Name:</b> ${st.nameEn}</div>
                <div><b style="color:#3498db;">Invoice:</b> #${invId}</div>
                <div><b style="color:#3498db;">Date:</b> ${inv.date || 'N/A'}</div>
                <div><b style="color:#3498db;">Class:</b> ${st.class} ${st.section ? `| ${st.section}` : ''}</div>
                <div><b style="color:#3498db;">Roll:</b> ${st.roll}</div>
                <div style="grid-column: span 2; color:#3498db; font-weight:bold; margin-top:3px;">Month: ${inv.month || ''} ${inv.year || ''}</div>
            </div>
            <table style="width:100%; border-collapse:collapse; font-size:11px; position:relative; z-index:1;">
                <thead><tr><th style="background:#2c3e50; color:white; padding:5px; text-align:left;">Description</th><th style="background:#2c3e50; color:white; padding:5px; text-align:right;">Amount</th></tr></thead>
                <tbody>
                  ${renderDetails()}
                  <tr style="background:#eaf2f8; border-top:1px solid #3498db; font-weight:bold;"><td style="padding:5px;">Grand Total</td><td style="text-align:right; padding:5px;">৳ ${total}</td></tr>
                </tbody>
            </table>
            
            <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:15px; position:relative; z-index:1;">
                <div style="text-align:center; padding:4px; border:1px solid #ddd; border-radius:4px; background:white;">
                    <img src="${qrDataUrl}" style="width: 50px; height: 50px; display:block;" alt="QR Code" />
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
                            <div style="font-size:10px; font-weight:bold; color:#2c3e50; white-space:nowrap;">Authority</div>
                            <div style="font-size:9px; font-weight:600; color:transparent; margin-top:2px;">&nbsp;</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>`;
    }

    const html = `<!DOCTYPE html><html><head><title>Print Invoice - #${invId}</title><style>@page { size: A4 portrait; margin: 0; } body { margin: 0; padding: 0; font-family: sans-serif; -webkit-print-color-adjust: exact; }</style></head><body><div style="width: 210mm; margin: 0 auto; background: white;">${makeCopy('school')}${makeCopy('student')}</div><script>
      window.addEventListener('load', () => {
        const imgs = Array.from(document.images);
        Promise.all(imgs.map(img => {
          if (img.complete) return Promise.resolve();
          return new Promise(res => { img.onload = res; img.onerror = res; });
        })).then(() => {
          setTimeout(() => window.print(), 250);
        });
      });
    </script></body></html>`;
    const w = window.open('','_blank'); 
    if (w) {
      w.document.write(html); 
      w.document.close();
    }
  };

  const handlePrintNotice = (n) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("পপ-আপ উইন্ডো ব্লক করা আছে, অনুগ্রহ করে ব্রাউজার থেকে অনুমতি দিন।");
    const schName = schoolConfig?.schoolNameBn || schoolConfig?.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান';
    const schAddress = schoolConfig?.addressBn || schoolConfig?.addressEn || userProfile?.address || '';
    const logoUrl = schoolConfig?.logoUrl || userProfile?.logoUrl || '';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Notice - ${n.title || n.text || 'নোটিশ'}</title>
        <style>
          @page { size: A4 portrait; margin: 20mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 25px; color: #1e293b; line-height: 1.6; margin: 0; }
          .header { text-align: center; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; margin-bottom: 20px; }
          .logo { height: 60px; width: 60px; object-fit: contain; }
          .school-name { font-size: 22px; font-weight: 800; color: #1e3a8a; margin: 4px 0; }
          .school-sub { font-size: 13px; color: #64748b; margin: 0; }
          .badge { display: inline-block; background: #eff6ff; color: #1d4ed8; padding: 4px 12px; border-radius: 12px; font-weight: 800; font-size: 13px; margin-top: 8px; }
          .meta { display: flex; justify-content: space-between; border-bottom: 1px dashed #cbd5e1; padding: 10px 0; font-size: 13px; color: #475569; font-weight: 600; margin-bottom: 20px; }
          .title { font-size: 18px; font-weight: 800; color: #0f172a; margin-bottom: 14px; }
          .content { font-size: 14px; color: #334155; white-space: pre-wrap; line-height: 1.7; min-height: 150px; }
          .footer { margin-top: 60px; display: flex; justify-content: flex-end; }
          .sig-line { border-top: 1.5px dashed #475569; width: 180px; text-align: center; padding-top: 6px; font-weight: bold; font-size: 13px; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 340px; height: 340px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .watermark img { width: 100%; height: 100%; object-fit: contain; }
          .notice-wrap { position: relative; z-index: 1; }
          @media print { .no-print { display: none !important; } body { padding: 5px; } }
        </style>
      </head>
      <body>
        <div class="watermark">${logoUrl ? `<img src="${logoUrl}" alt="Watermark Logo" />` : ''}</div>
        <div class="notice-wrap">
        <div class="no-print" style="text-align: right; margin-bottom: 15px;">
          <button onclick="window.print()" style="background: #2563eb; color: white; border: none; padding: 8px 20px; border-radius: 6px; font-weight: bold; cursor: pointer;">🖨️ প্রিন্ট করুন</button>
        </div>
        <div class="header">
          ${logoUrl ? `<img src="${logoUrl}" alt="Logo" class="logo" />` : ''}
          <div class="school-name">${schName}</div>
          <div class="school-sub">${schAddress}</div>
          <div class="badge">অফিসিয়াল নোটিশ / বিজ্ঞপ্তি</div>
        </div>
        <div class="meta">
          <div>তারিখ: <strong>${n.date || 'আজ'}</strong></div>
          <div>ক্যাটাগরি: <strong>${n.category || 'সাধারণ'}</strong> | প্রাপক: <strong>${n.target === 'all' || !n.target ? 'সকলের জন্য' : (n.target === 'teachers' ? 'শিক্ষকবৃন্দ' : 'শিক্ষার্থীবৃন্দ')}</strong></div>
        </div>
        <div class="title">${n.title || n.text || 'বিজ্ঞপ্তি'}</div>
        <div class="content">${n.content || n.text || ''}</div>
        <div class="footer">
          <div class="sig-line">প্রধান শিক্ষক / কর্তৃপক্ষ</div>
        </div>
        </div>
      </body>
      </html>
    `;
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const getCategoryTheme = (category) => {
    switch (category) {
      case 'ছুটি':
        return { bg: '#fffbeb', text: '#b45309', border: '#fde68a', accent: '#f59e0b' };
      case 'পরীক্ষা':
        return { bg: '#f5f3ff', text: '#6d28d9', border: '#ddd6fe', accent: '#8b5cf6' };
      case 'জরুরি':
        return { bg: '#fff1f2', text: '#be123c', border: '#fecdd3', accent: '#e11d48' };
      case 'ইভেন্ট':
        return { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0', accent: '#10b981' };
      default:
        return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', accent: '#2563eb' };
    }
  };

  // Filter notices for display
  const displayedNotices = notices.filter(n => {
    if (noticeFilter === 'all') {
      // Show notices intended for everyone (target === 'all' or empty target)
      return !n.target || n.target === 'all' || n.target === 'everyone';
    }
    return true;
  });

  const publicNoticesCount = notices.filter(n => !n.target || n.target === 'all' || n.target === 'everyone').length;

  const getFinanceData = () => {
    switch (financeTab) {
      case 'today':
        return {
          tabLabel: 'আজকের হিসাব (Today)',
          inflow: stats.todayCollection + stats.todayIncome,
          inflowFee: stats.todayCollection,
          inflowOther: stats.todayIncome,
          outflow: stats.todayExpense,
          net: (stats.todayCollection + stats.todayIncome) - stats.todayExpense,
          desc: 'আজকের মোট ফি আদায়, অন্যান্য প্রাপ্তি ও খরচের হিসাব'
        };
      case 'year':
        const yearInflow = Math.max(stats.yearIncome, stats.lifetimeIncome || stats.accountBalance);
        const yearOther = Math.max(0, yearInflow - stats.yearCollection);
        return {
          tabLabel: 'চলতি শিক্ষাবর্ষ (This Year)',
          inflow: yearInflow,
          inflowFee: stats.yearCollection,
          inflowOther: yearOther,
          outflow: stats.yearExpense,
          net: yearInflow - stats.yearExpense,
          desc: 'চলতি শিক্ষাবর্ষের সর্বমোট ইনকাম, ফি ও খরচের বিবরণী'
        };
      case 'all':
        const allInflow = Math.max(stats.totalCollection, stats.lifetimeIncome || stats.accountBalance);
        const allOther = Math.max(0, allInflow - stats.totalCollection);
        return {
          tabLabel: 'সর্বমোট ঐতিহাসিক খতিয়ান (All Time)',
          inflow: allInflow,
          inflowFee: stats.totalCollection,
          inflowOther: allOther,
          outflow: stats.totalExpense,
          net: stats.accountBalance,
          desc: 'প্রতিষ্ঠানের সূচনালগ্ন থেকে বর্তমান পর্যন্ত সর্বমোট আদায় ও ব্যয়'
        };
      case 'month':
      default:
        return {
          tabLabel: 'চলতি মাস (This Month)',
          inflow: stats.monthCollection,
          inflowFee: stats.monthCollection,
          inflowOther: 0,
          outflow: stats.monthExpense,
          net: stats.monthCollection - stats.monthExpense,
          desc: 'চলতি মাসের মোট সংগৃহীত ফি এবং মোট খরচের খতিয়ান'
        };
    }
  };

  const currentFinance = getFinanceData();

  if (loading) {
    return (
      <div style={{ padding: '60px', textAlign: 'center', color: '#64748b' }}>
        <div style={{ fontSize: '36px', marginBottom: '12px' }}>📊</div>
        <div style={{ fontWeight: '700', fontSize: '16px' }}>ড্যাশবোর্ড তথ্য লোড হচ্ছে...</div>
      </div>
    );
  }

  return (
    <div className={styles.dashboardHome}>
      
      {/* 1. Ultra-Executive Welcome Hero Banner */}
      <div className={styles.heroBanner}>
        <div className={styles.heroLeft}>
          <div className={styles.heroIcon}>
            {schoolConfig?.logoUrl ? (
              <img 
                src={schoolConfig.logoUrl} 
                alt="School Logo" 
                className={styles.heroLogoImg}
                onError={(e) => { e.target.style.display = 'none'; }}
              />
            ) : (
              <span className={styles.heroEmoji}>🏫</span>
            )}
          </div>
          <div className={styles.heroTextGroup}>
            <div className={styles.heroTitleRow}>
              <h2 className={styles.heroTitle}>
                {schoolConfig?.schoolNameBn || schoolConfig?.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান ড্যাশবোর্ড'}
              </h2>
              {schoolConfig?.eiinNumber && (
                <span className={styles.heroEiinBadge}>EIIN: {schoolConfig.eiinNumber}</span>
              )}
              <span className={styles.heroProBadge}>Mahin ERP Pro v2.4</span>
            </div>
            <p className={styles.heroSubtitle}>
              <strong className={styles.greetingHighlight}>{getGreeting()}, {userProfile?.displayName || userProfile?.name || 'অ্যাডমিন'}!</strong> দৈনিক শ্রেণি পাঠদান, স্মার্ট হাজিরা, শিক্ষার্থী ফি ও নোটিশের লাইভ কন্ট্রোল প্যানেল।
            </p>
            <div className={styles.heroSecurityBar}>
              <span className={styles.securityPillLive}>
                <span className={styles.liveDot}></span>
                <MdSecurity className={styles.secShieldIcon} />
                <span>ক্লাউড সিস্টেম অনলাইন ও এনক্রিপ্টেড (256-Bit SSL Secure)</span>
              </span>
              <span className={styles.sessionPill}>
                🛡️ অটো-লগআউট সেশন সুরক্ষা সক্রিয় (৬০ মিনিট)
              </span>
            </div>
          </div>
        </div>
        <div className={styles.heroRight}>
          <div className={styles.heroPillsCol}>
            <div className={styles.heroSessionBadge}>
              <span>🎓</span>
              <span>শিক্ষাবর্ষ: {schoolConfig?.academicYear || new Date().getFullYear()}</span>
            </div>
            <div className={styles.heroDateBadge}>
              <span>📅</span>
              <span>{new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Top 4 Core Executive Metric Cards (Hero Bento Grid) */}
      <div className={styles.topKpiGrid}>
        
        {/* Card 1: Students & Staff */}
        <Link to="/dashboard/students" className={`${styles.kpiCard} ${styles.kpiStudents}`}>
          <div className={styles.kpiCardTop}>
            <div className={`${styles.kpiIconBox} ${styles.iconStudents}`}>
              <MdOutlinePeopleAlt />
            </div>
            <span className={styles.kpiBadgeBlue}>১০০% অ্যাক্টিভ</span>
          </div>
          <div className={styles.kpiBody}>
            <div className={styles.kpiLabel}>মোট শিক্ষার্থী ও স্টাফ</div>
            <div className={styles.kpiValueRow}>
              <span className={styles.kpiMainNumber}>{stats.totalStudents}</span>
              <span className={styles.kpiUnit}>জন শিক্ষার্থী</span>
            </div>
            <div className={styles.kpiFooter}>
              <span>👨‍🏫 শিক্ষক ও কর্মচারী: <strong>{stats.totalStaff} জন</strong></span>
              <span className={styles.kpiLinkArrow}>তালিকা →</span>
            </div>
          </div>
        </Link>

        {/* Card 2: Today's Attendance */}
        <Link to="/dashboard/attendance" className={`${styles.kpiCard} ${styles.kpiAttendance}`}>
          <div className={styles.kpiCardTop}>
            <div className={`${styles.kpiIconBox} ${styles.iconAttendance}`}>
              <MdOutlineAssignmentTurnedIn />
            </div>
            <span className={styles.kpiBadgeCyan}>
              {stats.attendancePercent}% উপস্থিতি
            </span>
          </div>
          <div className={styles.kpiBody}>
            <div className={styles.kpiLabel}>আজকের দৈনিক উপস্থিতি</div>
            <div className={styles.kpiValueRow}>
              <span className={styles.kpiMainNumber}>{stats.presentToday}</span>
              <span className={styles.kpiUnit}>জন উপস্থিত</span>
            </div>
            <div className={styles.kpiProgressBar}>
              <div 
                className={styles.kpiProgressFill} 
                style={{ width: `${Math.min(100, Math.max(0, stats.attendancePercent))}%` }}
              />
            </div>
            <div className={styles.kpiFooter}>
              <span>অনুপস্থিত: <strong>{Math.max(0, stats.totalStudents - stats.presentToday)} জন</strong></span>
              <span className={styles.kpiLinkArrow}>হাজিরা নিন →</span>
            </div>
          </div>
        </Link>

        {/* Card 3: Today's Total Inflow */}
        <Link to="/dashboard/invoices" className={`${styles.kpiCard} ${styles.kpiIncome}`}>
          <div className={styles.kpiCardTop}>
            <div className={`${styles.kpiIconBox} ${styles.iconIncome}`}>
              <MdOutlineReceiptLong />
            </div>
            <span className={styles.kpiBadgeGreen}>আজকের আদায়</span>
          </div>
          <div className={styles.kpiBody}>
            <div className={styles.kpiLabel}>আজকের মোট নগদ আদায়</div>
            <div className={styles.kpiValueRow}>
              <span className={styles.kpiMainNumber}>৳ {(stats.todayCollection + stats.todayIncome).toLocaleString()}</span>
            </div>
            <div className={styles.kpiFooter}>
              <span>ফি: ৳{stats.todayCollection.toLocaleString()} | অন্যান্য: ৳{stats.todayIncome.toLocaleString()}</span>
              <span className={styles.kpiLinkArrow}>রসিদ →</span>
            </div>
          </div>
        </Link>

        {/* Card 4: Net Available Fund Balance */}
        <Link to="/dashboard/accounts" className={`${styles.kpiCard} ${stats.accountBalance < 0 ? styles.kpiExpense : styles.kpiBalance}`}>
          <div className={styles.kpiCardTop}>
            <div className={`${styles.kpiIconBox} ${stats.accountBalance < 0 ? styles.iconExpense : styles.iconBalance}`}>
              <MdAccountBalanceWallet />
            </div>
            <span className={stats.accountBalance < 0 ? styles.kpiBadgeRed : styles.kpiBadgePurple}>
              {stats.accountBalance < 0 ? '⚠️ ঘাটতি' : '✅ সুরক্ষিত ব্যালেন্স'}
            </span>
          </div>
          <div className={styles.kpiBody}>
            <div className={styles.kpiLabel}>বর্তমান ক্যাশ ও ব্যাংক ব্যালেন্স</div>
            <div className={styles.kpiValueRow}>
              <span className={styles.kpiMainNumber}>৳ {stats.accountBalance.toLocaleString()}</span>
            </div>
            <div className={styles.kpiFooter}>
              <span>ইনভেন্টরি স্টক: <strong>৳ {stats.inventoryValue.toLocaleString()}</strong></span>
              <span className={styles.kpiLinkArrow}>লেজার →</span>
            </div>
          </div>
        </Link>

      </div>

      {/* 3. Financial Intelligence Matrix with Interactive Switcher */}
      <div className={styles.financeHubSection}>
        <div className={styles.financeHubHeader}>
          <div className={styles.financeTitleGroup}>
            <div className={styles.financeHeaderIcon}>
              <MdTrendingUp />
            </div>
            <div>
              <h3 className={styles.financeHubTitle}>আর্থিক অ্যানালিটিক্স ও হিসাব বিবরণী (Financial Performance)</h3>
              <p className={styles.financeHubSubtitle}>{currentFinance.desc}</p>
            </div>
          </div>

          {/* Timeframe Tabs */}
          <div className={styles.timeframeTabs}>
            <button 
              type="button"
              className={`${styles.timeTabBtn} ${financeTab === 'today' ? styles.timeTabActive : ''}`}
              onClick={() => setFinanceTab('today')}
            >
              📅 আজকের হিসাব
            </button>
            <button 
              type="button"
              className={`${styles.timeTabBtn} ${financeTab === 'month' ? styles.timeTabActive : ''}`}
              onClick={() => setFinanceTab('month')}
            >
              📊 চলতি মাস
            </button>
            <button 
              type="button"
              className={`${styles.timeTabBtn} ${financeTab === 'year' ? styles.timeTabActive : ''}`}
              onClick={() => setFinanceTab('year')}
            >
              🏛️ বাৎসরিক হিসাব
            </button>
            <button 
              type="button"
              className={`${styles.timeTabBtn} ${financeTab === 'all' ? styles.timeTabActive : ''}`}
              onClick={() => setFinanceTab('all')}
            >
              📈 সর্বমোট খতিয়ান
            </button>
          </div>
        </div>

        {/* 3 Bento Cards Matrix */}
        <div className={styles.financeBentoGrid}>
          
          {/* Bento 1: Inflow / Collection */}
          <div className={styles.bentoBox}>
            <div className={styles.bentoHeaderRow}>
              <div className={styles.bentoTagGreen}>
                <span className={styles.bentoDotGreen}></span>
                <span>মোট আদায় ও রাজস্ব (Inflow)</span>
              </div>
              <span className={styles.bentoTimeBadge}>{currentFinance.tabLabel}</span>
            </div>
            <div className={styles.bentoBigAmtGreen}>
              ৳ {currentFinance.inflow.toLocaleString()}
            </div>
            <div className={styles.bentoBreakdownList}>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>ফি রসিদ আদায়:</span>
                <span className={styles.bentoVal}>৳ {currentFinance.inflowFee.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>অন্যান্য বিবিধ আয়:</span>
                <span className={styles.bentoVal}>৳ {currentFinance.inflowOther.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>চলতি মাসের মোট আদায়:</span>
                <span className={styles.bentoVal}>৳ {stats.monthCollection.toLocaleString()}</span>
              </div>
            </div>
            <Link to="/dashboard/invoices" className={styles.bentoFooterLinkGreen}>
              <span>ফি কালেকশন রেজিস্টার দেখুন</span>
              <MdArrowForward />
            </Link>
          </div>

          {/* Bento 2: Outflow / Expenditure */}
          <div className={styles.bentoBox}>
            <div className={styles.bentoHeaderRow}>
              <div className={styles.bentoTagRed}>
                <span className={styles.bentoDotRed}></span>
                <span>মোট ব্যয় ও খরচ (Outflow)</span>
              </div>
              <span className={styles.bentoTimeBadge}>{currentFinance.tabLabel}</span>
            </div>
            <div className={styles.bentoBigAmtRed}>
              ৳ {currentFinance.outflow.toLocaleString()}
            </div>
            <div className={styles.bentoBreakdownList}>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>চলতি মাসের খরচ:</span>
                <span className={styles.bentoVal}>৳ {stats.monthExpense.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>বাৎসরিক মোট খরচ:</span>
                <span className={styles.bentoVal}>৳ {stats.yearExpense.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>সর্বমোট ঐতিহাসিক ব্যয়:</span>
                <span className={styles.bentoVal}>৳ {stats.totalExpense.toLocaleString()}</span>
              </div>
            </div>
            <Link to="/dashboard/accounts" className={styles.bentoFooterLinkRed}>
              <span>খরচের ভাউচার ও খতিয়ান দেখুন</span>
              <MdArrowForward />
            </Link>
          </div>

          {/* Bento 3: Net Surplus & Assets */}
          <div className={styles.bentoBox}>
            <div className={styles.bentoHeaderRow}>
              <div className={styles.bentoTagIndigo}>
                <span className={styles.bentoDotIndigo}></span>
                <span>নিট মার্জিন ও সম্পদ (Margin & Assets)</span>
              </div>
              <span className={styles.bentoTimeBadge}>ব্যালেন্স ও স্টক</span>
            </div>
            <div className={currentFinance.net >= 0 ? styles.bentoBigAmtIndigo : styles.bentoBigAmtRed}>
              ৳ {currentFinance.net.toLocaleString()}
            </div>
            <div className={styles.bentoBreakdownList}>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>ফান্ড ও ব্যাংক ব্যালেন্স:</span>
                <span className={styles.bentoVal} style={{ color: '#2563eb' }}>৳ {stats.accountBalance.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>ইনভেন্টরি পণ্য মূল্য:</span>
                <span className={styles.bentoVal}>৳ {stats.inventoryValue.toLocaleString()}</span>
              </div>
              <div className={styles.bentoRow}>
                <span className={styles.bentoLabel}>মোট প্রাতিষ্ঠানিক তরল সম্পদ:</span>
                <span className={styles.bentoVal} style={{ fontWeight: '800' }}>৳ {(stats.accountBalance + stats.inventoryValue).toLocaleString()}</span>
              </div>
            </div>
            <Link to="/dashboard/inventory" className={styles.bentoFooterLinkIndigo}>
              <span>স্টক ও ইনভেন্টরি ম্যানেজারে যান</span>
              <MdArrowForward />
            </Link>
          </div>

        </div>
      </div>

      {/* 4. Quick Actions Bar - Full Width Responsive Section */}
      <div className={styles.quickActionsSection}>
        <div className={styles.quickActionsHeader}>
          <div className={styles.quickActionsTitleGroup}>
            <span className={styles.quickActionsIcon}>⚡</span>
            <div>
              <h3 className={styles.quickActionsTitle}>কুইক একশন ও শর্টকাট (Quick Actions)</h3>
              <p className={styles.quickActionsSubtitle}>ঘন ঘন ব্যবহৃত সর্বাধিক গুরুত্বপূর্ণ মডিউল ও এক-ক্লিক ফিচারসমূহ</p>
            </div>
          </div>
          <span className={styles.quickBadge}>৬টি শর্টকাট</span>
        </div>
        <div className={styles.quickActionsGrid}>
          <Link to="/dashboard/invoices" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#dcfce7', color: '#16a34a', border: '1px solid #bbf7d0' }}>
              <MdAttachMoney />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>ফি আদায় করুন</div>
              <div className={styles.qbDesc}>রসিদ ও রিয়েল-টাইম এন্ট্রি</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>

          <Link to="/dashboard/accounts" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecdd3' }}>
              <MdTrendingDown />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>খরচ এন্ট্রি করুন</div>
              <div className={styles.qbDesc}>ভাউচার ও ব্যয় হিসাব</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>

          <Link to="/dashboard/attendance" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#e0e7ff', color: '#4f46e5', border: '1px solid #c7d2fe' }}>
              <MdOutlineAssignmentTurnedIn />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>স্মার্ট হাজিরা</div>
              <div className={styles.qbDesc}>শিক্ষার্থী ও স্টাফ উপস্থিতি</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>

          <Link to="/dashboard/students" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#fef3c7', color: '#d97706', border: '1px solid #fde68a' }}>
              <MdOutlinePeopleAlt />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>নতুন ভর্তি ও প্রোফাইল</div>
              <div className={styles.qbDesc}>শিক্ষার্থী নিবন্ধন ডাটাবেজ</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>

          <Link to="/dashboard/marks" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#ede9fe', color: '#7c3aed', border: '1px solid #ddd6fe' }}>
              <MdGrade />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>মার্কস ও ফলাফল</div>
              <div className={styles.qbDesc}>পরীক্ষার গ্রেড ও রেজাল্ট কার্ড</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>

          <Link to="/dashboard/notices" className={styles.quickActionCard}>
            <div className={styles.qbIcon} style={{ background: '#e0f2fe', color: '#0284c7', border: '1px solid #bae6fd' }}>
              <MdCampaign />
            </div>
            <div className={styles.qbContent}>
              <div className={styles.qbTitle}>নোটিশ প্রকাশ</div>
              <div className={styles.qbDesc}>জরুরি বিজ্ঞপ্তি ও মেসেজ</div>
            </div>
            <div className={styles.qbArrow}>→</div>
          </Link>
        </div>
      </div>

      {/* 2. Balanced 2-Column Content Grid: Left (Notice Board) & Right (Recent Financial Activities) */}
      <div className={styles.contentGrid}>
        
        {/* Notice Board Card */}
        <div className={`${styles.card} ${styles.noticeCard}`}>
          <div className={styles.sectionHeader}>
            <h3>
              <MdCampaign style={{ color: '#2563eb', fontSize: '24px' }}/> 
              নোটিশ বোর্ড (Notice Board)
            </h3>
            <Link 
              to="/dashboard/notices" 
              style={{ 
                fontSize: '12px', fontWeight: '800', color: '#2563eb', textDecoration: 'none',
                display: 'flex', alignItems: 'center', gap: '4px', background: '#eff6ff',
                padding: '5px 12px', borderRadius: '8px', border: '1px solid #bfdbfe'
              }}
            >
              সকল নোটিশ →
            </Link>
          </div>

          {/* Notice Filter Tabs */}
          <div className={styles.noticeTabs}>
            <button
              type="button"
              onClick={() => setNoticeFilter('all')}
              className={noticeFilter === 'all' ? `${styles.noticeTabBtn} ${styles.noticeTabBtnActive}` : styles.noticeTabBtn}
            >
              📢 সবার জন্য ({publicNoticesCount})
            </button>
            <button
              type="button"
              onClick={() => setNoticeFilter('everything')}
              className={noticeFilter === 'everything' ? `${styles.noticeTabBtn} ${styles.noticeTabBtnActive}` : styles.noticeTabBtn}
            >
              📋 সব নোটিশ ({notices.length})
            </button>
          </div>

          {/* Notice Items List */}
          <div className={styles.noticesList}>
            {displayedNotices.map((n) => {
              const theme = getCategoryTheme(n.category || 'সাধারণ');
              const targetText = !n.target || n.target === 'all' || n.target === 'everyone'
                ? '🌐 সবার জন্য' 
                : (n.target === 'teachers' ? '🧑‍🏫 শিক্ষক' : '🎓 শিক্ষার্থী');

              return (
                <div 
                  key={n.id} 
                  className={styles.noticeItem}
                  style={{ '--notice-accent': theme.accent }}
                  onClick={() => setSelectedNotice(n)}
                >
                  <div className={styles.noticeItemHeader}>
                    <div className={styles.noticeBadges}>
                      <span 
                        className={styles.categoryBadge} 
                        style={{ background: theme.bg, color: theme.text, border: `1px solid ${theme.border}` }}
                      >
                        {n.category || 'সাধারণ'}
                      </span>
                      <span className={styles.targetBadge}>
                        {targetText}
                      </span>
                    </div>
                    <div className={styles.noticeDate}>
                      <span>📅</span>
                      <span>{n.date || (n.createdAt ? new Date(n.createdAt).toLocaleDateString('bn-BD') : 'আজ')}</span>
                    </div>
                  </div>

                  <h4 className={styles.noticeTitle}>
                    {n.title || n.text || 'বিজ্ঞপ্তি'}
                  </h4>

                  <p className={styles.noticeText}>
                    {n.content || n.text || 'বিস্তারিত পড়তে ক্লিক করুন...'}
                  </p>

                  <div className={styles.noticeFooter}>
                    <span style={{ color: '#2563eb', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <MdVisibility /> বিস্তারিত পড়ুন
                    </span>
                    <span style={{ color: '#94a3b8' }}>
                      প্রকাশক: {n.author ? n.author.split('@')[0] : 'এডমিন'}
                    </span>
                  </div>
                </div>
              );
            })}

            {displayedNotices.length === 0 && (
              <div style={{
                textAlign: 'center', padding: '36px 16px', borderRadius: '14px',
                border: '1.5px dashed #cbd5e1', backgroundColor: '#f8fafc', color: '#64748b'
              }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>📭</div>
                <div style={{ fontWeight: '800', color: '#334155', fontSize: '14px' }}>
                  {noticeFilter === 'all' ? 'সবার জন্য প্রকাশিত কোনো নোটিশ নেই' : 'কোনো নোটিশ পাওয়া যায়নি'}
                </div>
                <p style={{ margin: '4px 0 14px 0', fontSize: '12px', color: '#94a3b8' }}>
                  নোটিশ ম্যানেজার থেকে নতুন নোটিশ প্রকাশ করলে তা এখানে স্বয়ংক্রিয়ভাবে ভেসে উঠবে।
                </p>
                <Link 
                  to="/dashboard/notices" 
                  style={{
                    display: 'inline-block', background: '#2563eb', color: 'white',
                    padding: '8px 18px', borderRadius: '8px', fontWeight: '700', fontSize: '12.5px',
                    textDecoration: 'none'
                  }}
                >
                  ➕ নোটিশ তৈরি করুন
                </Link>
              </div>
            )}
          </div>

          {/* Bottom Link to Notice Manager */}
          <div style={{ marginTop: '14px' }}>
            <Link 
              to="/dashboard/notices" 
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                padding: '11px 16px', borderRadius: '12px', background: '#eff6ff',
                border: '1.5px solid #bfdbfe', color: '#1d4ed8', fontWeight: '800',
                fontSize: '13px', textDecoration: 'none', transition: 'all 0.2s'
              }}
            >
              <span>নোটিশ ও মেসেজ সেন্টারে যান</span>
              <MdArrowForward />
            </Link>
          </div>
        </div>

        {/* Recent Financial Activities Card */}
        <div className={`${styles.card} ${styles.activityCard}`}>
          <div className={styles.sectionHeader}>
            <h3>
              <MdOutlineReceiptLong style={{ color: '#4f46e5', fontSize: '22px' }}/> 
              সাম্প্রতিক আর্থিক লেনদেন (Recent Financial Activities)
            </h3>
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b' }}>
              সর্বশেষ {combinedActivities.length} টি লেনদেন
            </span>
          </div>
          <div className={styles.activityFeed}>
            <table className={styles.activityTable}>
              <thead>
                <tr>
                  <th>তারিখ (Date)</th>
                  <th>ধরন (Type)</th>
                  <th>বিবরণ (Description)</th>
                  <th style={{ textAlign: 'right' }}>পরিমাণ (Amount)</th>
                  <th style={{ textAlign: 'right' }}>রসিদ</th>
                </tr>
              </thead>
              <tbody>
                {combinedActivities.map((act, idx) => (
                  <tr key={idx}>
                    <td className={styles.actDate}>{act.date}</td>
                    <td>
                      <span className={`${styles.actBadge} ${styles['badge' + act.type]}`}>
                        {act.type === 'Invoice' ? 'ফি রসিদ' : (act.type === 'Income' ? 'আয়' : 'ব্যয়')}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actTitle}>{act.title}</div>
                      <div className={styles.actDesc}>{act.desc}</div>
                    </td>
                    <td className={act.type === 'Expense' ? styles.amtOut : styles.amtIn} style={{ textAlign: 'right' }}>
                      {act.type === 'Expense' ? '-' : '+'} ৳{Number(act.amount).toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {act.type === 'Invoice' && (
                        <button className={styles.btnActionSmall} onClick={() => handlePrintInvoice(act.raw)} title="রসিদ প্রিন্ট করুন">
                          <MdPrint /> প্রিন্ট
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {combinedActivities.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      কোনো লেনদেন এখনো রেকর্ড করা হয়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* Notice View Modal */}
      {selectedNotice && (
        <div className={styles.modalOverlay} onClick={() => setSelectedNotice(null)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '22px' }}>📢</span>
                <div>
                  <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                    নোটিশ বিবরণী
                  </h4>
                  <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                    তারিখ: {selectedNotice.date || 'আজ'}
                  </span>
                </div>
              </div>
              <button 
                onClick={() => setSelectedNotice(null)}
                style={{ background: '#f1f5f9', border: 'none', width: '32px', height: '32px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', color: '#475569' }}
              >
                <MdClose />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <span style={{
                  fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '8px',
                  background: getCategoryTheme(selectedNotice.category || 'সাধারণ').bg,
                  color: getCategoryTheme(selectedNotice.category || 'সাধারণ').text,
                  border: `1px solid ${getCategoryTheme(selectedNotice.category || 'সাধারণ').border}`
                }}>
                  ক্যাটাগরি: {selectedNotice.category || 'সাধারণ'}
                </span>
                <span style={{
                  fontSize: '11px', fontWeight: '800', padding: '3px 10px', borderRadius: '8px',
                  background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe'
                }}>
                  প্রাপক: {!selectedNotice.target || selectedNotice.target === 'all' ? 'সবার জন্য' : (selectedNotice.target === 'teachers' ? 'শিক্ষকবৃন্দ' : 'শিক্ষার্থীবৃন্দ')}
                </span>
              </div>

              <h3 style={{ margin: '0 0 14px 0', fontSize: '18px', fontWeight: '800', color: '#0f172a', lineHeight: 1.4 }}>
                {selectedNotice.title || selectedNotice.text || 'বিজ্ঞপ্তি'}
              </h3>

              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '14px', lineHeight: 1.7, color: '#334155' }}>
                {selectedNotice.content || selectedNotice.text || 'কোনো বিবরণ নেই।'}
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                onClick={() => handlePrintNotice(selectedNotice)}
                style={{
                  padding: '9px 18px', borderRadius: '10px', background: '#eff6ff',
                  color: '#1d4ed8', border: '1.5px solid #bfdbfe', fontWeight: '800',
                  fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px'
                }}
              >
                <MdPrint /> প্রিন্ট করুন
              </button>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                style={{
                  padding: '9px 20px', borderRadius: '10px', background: '#2563eb',
                  color: '#ffffff', border: 'none', fontWeight: '800', fontSize: '13px',
                  cursor: 'pointer'
                }}
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DashboardHome;
