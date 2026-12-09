import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, getDoc, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './InvoiceFeeCollection.module.css';
import { QRCodeSVG } from 'qrcode.react';
import QRCode from 'qrcode';
import { syncTransactionToAccounts } from '../utils/accountsSync';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';

const HostelFeeCollection = () => {
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [activeTab, setActiveTab] = useState('feeEntry');
  const [student, setStudent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchClass, setSearchClass] = useState('');
  const [loading, setLoading] = useState(false);
  const [invoices, setInvoices] = useState([]);
  const [allInvoices, setAllInvoices] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [funds, setFunds] = useState({});
  const [settingsClasses, setSettingsClasses] = useState([]);
  const [settingsExams, setSettingsExams] = useState([]);
  
  const [fees, setFees] = useState({
    month: 'January',
    year: new Date().getFullYear().toString(),
    hostelAdm: 0,
    roomRent: 0,
    mealFee: 0,
    utilityFee: 0,
    otherFee: 0,
    fund: 'Cash Counter'
  });

  const [total, setTotal] = useState(0);

  // States for Due Report
  const [dueFeeType, setDueFeeType] = useState('RoomRent');
  const [dueClass, setDueClass] = useState('');
  const [dueExamName, setDueExamName] = useState('');
  const [dueMonth, setDueMonth] = useState('January');
  const [dueStudents, setDueStudents] = useState([]);
  const [loadingDue, setLoadingDue] = useState(false);
  const [hasSearchedDue, setHasSearchedDue] = useState(false);

  useEffect(() => {
    const t = Number(fees.hostelAdm) + Number(fees.roomRent) + Number(fees.mealFee) + Number(fees.utilityFee) + Number(fees.otherFee);
    setTotal(t);
  }, [fees]);

  useEffect(() => {
    // Fetch School Info
    const fetchSchoolInfo = async () => {
      try {
        const docRef = doc(db, 'schools', schoolId, 'settings', 'global');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setSchoolInfo(docSnap.data());
        } else {
          setSchoolInfo({ schoolNameEn: 'Mahin School & College', addressEn: 'Dhaka, Bangladesh', logoUrl: '' });
        }
      } catch (err) {
        console.error(err);
        setSchoolInfo({ schoolNameEn: 'Mahin School & College', addressEn: 'Dhaka, Bangladesh', logoUrl: '' });
      }
    };
    
    const fetchFunds = async () => {
      try {
        const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'));
        if (snap.exists()) {
          const f = snap.data().funds || { 'Cash Counter': 0 };
          setFunds(f);
          if (Object.keys(f).length > 0) setFees(prev => ({ ...prev, fund: Object.keys(f)[0] }));
        } else {
          setFunds({ 'Cash Counter': 0 });
        }
      } catch (e) {
        console.error(e);
      }
    };

    const fetchAllInvoices = async () => {
      try {
        const q = query(collection(db, 'schools', schoolId, 'hostel_invoices'));
        const querySnapshot = await getDocs(q);
        const list = [];
        querySnapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
        setAllInvoices(list);
      } catch (e) {
        console.error(e);
      }
    };

    const fetchAcademicSettings = async () => {
      try {
        const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (snap.exists()) {
          setSettingsClasses(snap.data().classes || []);
          setSettingsExams(snap.data().exams || []);
        }
      } catch (e) {
        console.error(e);
      }
    };

    fetchSchoolInfo();
    fetchFunds();
    fetchAllInvoices();
    fetchAcademicSettings();
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];
  const thisMonthStr = todayStr.slice(0, 7);
  const thisYearStr = todayStr.slice(0, 4);

  let todayTotal = 0;
  let monthTotal = 0;
  let yearTotal = 0;
  let grandTotal = 0;

  let reportHostelAdm = 0, reportRoomRent = 0, reportMealFee = 0;

  allInvoices.forEach(inv => {
    const invDateStr = inv.date.split('-').reverse().join('-'); // 'DD-MM-YYYY' -> 'YYYY-MM-DD'
    const amt = Number(inv.totalAmount) || 0;
    
    grandTotal += amt;
    if (invDateStr === todayStr) todayTotal += amt;
    if (invDateStr.startsWith(thisMonthStr)) monthTotal += amt;
    if (invDateStr.startsWith(thisYearStr)) yearTotal += amt;

    if (inv.details) {
      reportHostelAdm += Number(inv.details.HostelAdmission) || 0;
      reportRoomRent += Number(inv.details.RoomRent) || 0;
      reportMealFee += Number(inv.details.MealFee) || 0;
    }
  });

  const handleFeeChange = (e) => {
    const { name, value } = e.target;
    setFees(prev => ({ ...prev, [name]: value }));
  };

  const handleSearch = async () => {
    if (!searchQuery?.trim()) return toast.error('স্টুডেন্ট আইডি বা নাম দিন!');
    setLoading(true);
    setStudent(null);
    setInvoices([]);
    try {
      const qClean = searchQuery.trim();
      const qLower = qClean.toLowerCase();
      let foundStudent = null;

      // 1. Ultra-fast targeted indexed query by Registration ID (Only 1 Read instead of 500!)
      try {
        const idQuery = query(collection(db, 'schools', schoolId, 'students'), where('aRegId', '==', qClean), limit(1));
        const idSnap = await getDocs(idQuery);
        if (!idSnap.empty) {
          const docData = idSnap.docs[0].data();
          if (!searchClass || docData.aClass === searchClass) {
            foundStudent = { id: idSnap.docs[0].id, ...docData };
          }
        }
      } catch (e) {}

      // 2. If not found and Roll is queried with class (Only 1 Read!)
      if (!foundStudent && searchClass && !isNaN(qClean)) {
        try {
          const rollQuery = query(
            collection(db, 'schools', schoolId, 'students'),
            where('aClass', '==', searchClass),
            where('aRoll', '==', Number(qClean)),
            limit(1)
          );
          const rollSnap = await getDocs(rollQuery);
          if (!rollSnap.empty) {
            foundStudent = { id: rollSnap.docs[0].id, ...rollSnap.docs[0].data() };
          }
        } catch (e) {}
      }

      // 3. Fallback: Search within selected class if specified (only 30-40 reads instead of 500)
      if (!foundStudent && searchClass) {
        try {
          const classQuery = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', searchClass));
          const classSnap = await getDocs(classQuery);
          classSnap.forEach(doc => {
            if (foundStudent) return;
            const data = doc.data();
            if (
              (data.aRegId && data.aRegId.toLowerCase() === qLower) ||
              (data.aNameEn && data.aNameEn.toLowerCase().includes(qLower)) ||
              (data.aNameBn && data.aNameBn.includes(qClean)) ||
              (data.aRoll && String(data.aRoll).trim() === qClean)
            ) {
              foundStudent = { id: doc.id, ...data };
            }
          });
        } catch (e) {}
      }

      // 4. Final Fallback: General scan across students if needed
      if (!foundStudent) {
        const querySnapshot = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(500)));
        querySnapshot.forEach(doc => {
          if (foundStudent) return;
          const data = doc.data();
          if (
            (data.aRegId && data.aRegId.toLowerCase() === qLower) ||
            (data.aNameEn && data.aNameEn.toLowerCase().includes(qLower)) ||
            (data.aNameBn && data.aNameBn.includes(qClean)) ||
            (data.aRoll && String(data.aRoll).trim() === qClean)
          ) {
            if (searchClass && data.aClass !== searchClass) return;
            foundStudent = { id: doc.id, ...data };
          }
        });
      }

      if (foundStudent) {
        setStudent(foundStudent);
        toast.success(`শিক্ষার্থী পাওয়া গেছে: ${foundStudent.aNameEn || foundStudent.aNameBn}`);
        // Fetch invoices for this student
        fetchInvoices(foundStudent.aRegId);
      } else {
        toast.error('কোনো শিক্ষার্থী পাওয়া যায়নি!');
      }
    } catch (error) {
      console.error(error);
      toast.error('সার্চ করতে সমস্যা হয়েছে।');
    }
    setLoading(false);
  };

  const fetchInvoices = async (regId) => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'hostel_invoices'), where('studentRegId', '==', regId));
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
      // Sort by date descending
      list.sort((a, b) => new Date(b.date) - new Date(a.date));
      setInvoices(list);
    } catch (error) {
      console.error("Error fetching invoices:", error);
    }
  };

  const handleSaveFee = async () => {
    if (!student) return alert('আগে একজন শিক্ষার্থী নির্বাচন করুন!');
    if (total <= 0) return alert('ফি এর পরিমাণ ০ হতে পারে না!');
    
    setLoading(true);
    try {
      // Auto Generate Invoice ID (YYMMDDHHMMSS)
      const now = new Date();
      const yy = String(now.getFullYear()).slice(-2);
      const mNum = String(now.getMonth() + 1).padStart(2, '0');
      const dNum = String(now.getDate()).padStart(2, '0');
      const hNum = String(now.getHours()).padStart(2, '0');
      const minNum = String(now.getMinutes()).padStart(2, '0');
      const sNum = String(now.getSeconds()).padStart(2, '0');
      const invoiceId = `${yy}${mNum}${dNum}${hNum}${minNum}${sNum}`;
      
      const today = new Date();
      const dd = String(today.getDate()).padStart(2, '0');
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const yyyy = today.getFullYear();
      const formattedDate = `${dd}-${mm}-${yyyy}`;

      const rawName = userProfile?.nameEn || userProfile?.name || currentUser?.displayName || 'Accounts';
      const cleanStaffName = rawName
        .replace(/\s*\((Accountant|Accounts|Staff|Admin|Teacher|school_admin|super_admin)\)/gi, '')
        .replace(/\s*\(ID:[^)]+\)/gi, '')
        .replace(/\s*\([A-Za-z0-9_-]+\)/gi, '')
        .trim();
      const rawId = userProfile?.staffId || (userProfile?.role === 'school_admin' || userProfile?.role === 'admin' ? 'Admin' : (userProfile?.uid?.slice(-6) || ''));
      const cleanStaffId = String(rawId || '').replace(/^ID:\s*/i, '').replace(/[()]/g, '').trim();
      const staffRole = userProfile?.role || 'Accountant';

      const invoiceData = {
        invoiceId,
        studentRegId: student.aRegId,
        studentName: student.aNameEn,
        class: student.aClass,
        section: student.aSection || '',
        roll: student.aRoll,
        date: formattedDate,
        month: fees.month,
        year: fees.year,
        details: {
          HostelAdmission: Number(fees.hostelAdm),
          RoomRent: Number(fees.roomRent),
          MealFee: Number(fees.mealFee),
          UtilityFee: Number(fees.utilityFee),
          OtherFee: Number(fees.otherFee)
        },
        totalAmount: total,
        fund: fees.fund,
        collectedBy: cleanStaffId ? `${cleanStaffName} (ID:${cleanStaffId})` : cleanStaffName,
        collectedByName: cleanStaffName,
        collectedById: cleanStaffId,
        collectedByStaffId: cleanStaffId,
        collectedByRole: staffRole
      };

      await addDoc(collection(db, 'schools', schoolId, 'hostel_invoices'), invoiceData);
      
      // Sync to Accounts
      await syncTransactionToAccounts(db, schoolId, {
        type: 'Income',
        category: 'Student Fee',
        amount: total,
        fund: fees.fund || 'Cash Counter',
        desc: `Fee collection for ${student.aNameEn} (${fees.month} ${fees.year})`,
        ref: invoiceId,
        entryBy: cleanStaffId ? `${cleanStaffName} (ID:${cleanStaffId})` : cleanStaffName,
        staffId: cleanStaffId
      });

      alert(`ফি সফলভাবে জমা হয়েছে! ইনভয়েস নম্বর: ${invoiceId}`);
      
      // Reset form
      setFees(prev => ({ ...prev, adm: 0, tuition: 0, exam: 0, late: 0, other: 0 }));
      // Refresh invoices
      fetchInvoices(student.aRegId);
      // Refresh all invoices
      const q = query(collection(db, 'schools', schoolId, 'hostel_invoices'));
      const qs = await getDocs(q);
      const l = [];
      qs.forEach(doc => l.push({ id: doc.id, ...doc.data() }));
      setAllInvoices(l);

      setActiveTab('statement');
    } catch (error) {
      console.error(error);
      alert('ফি জমা করতে সমস্যা হয়েছে।');
    }
    setLoading(false);
  };

  const handlePrintInvoice = async (inv, lang = 'bn') => {
    let rows = ''; 
    let total = 0;
    const isBn = lang === 'bn';

    const keys = [
      { k: 'HostelAdmission', l: isBn ? 'হোস্টেল ভর্তি ফি' : 'Hostel Admission' }, 
      { k: 'RoomRent', l: isBn ? 'রুম/সিট ভাড়া' : 'Room/Seat Rent' }, 
      { k: 'MealFee', l: isBn ? 'মিল ফি' : 'Meal Fee' }, 
      { k: 'UtilityFee', l: isBn ? 'ইউটিলিটি ফি' : 'Utility Fee' }, 
      { k: 'OtherFee', l: isBn ? 'অন্যান্য' : 'Others Fee' }
    ];
    
    keys.forEach(f => {
      if(Number(inv.details[f.k]) > 0) { 
        total += Number(inv.details[f.k]); 
        rows += `<tr><td>${f.l}</td><td style="text-align:right; font-weight:bold;">${inv.details[f.k]}</td></tr>`; 
      }
    });

    const activeStudent = student || {
      aNameEn: inv.studentName || '',
      aNameBn: inv.studentNameBn || inv.studentName || '',
      aClass: inv.class || '',
      aSection: inv.section || '',
      aRoll: inv.roll || ''
    };

    const qrString = `Inv:${inv.invoiceId}\nName:${activeStudent.aNameEn}\nRoll:${activeStudent.aRoll}\nTotal:${total}`;

    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(qrString, { width: 150, margin: 1 });
    } catch (e) {
      console.error("Error creating QR Code:", e);
    }

    function makeCopy(type) {
      const officeCopy = isBn ? 'অফিস কপি' : 'Office Copy';
      const studentCopy = isBn ? 'শিক্ষার্থী কপি' : 'Student Copy';
      const schoolName = isBn ? (schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || '') : (schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || '');
      const schoolAddress = isBn ? (schoolInfo?.addressBn || schoolInfo?.addressEn || '') : (schoolInfo?.addressEn || schoolInfo?.addressBn || '');
      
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
      
      const stName = isBn ? (activeStudent.aNameBn || activeStudent.aNameEn) : (activeStudent.aNameEn || activeStudent.aNameBn);

      // Determine Accounts Name and ID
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
      <div style="width: 100%; height: 148mm; padding: 8mm 12mm; position: relative; box-sizing: border-box; ${type==='school' ? 'border-bottom: 2px dashed #000;' : ''}">
          <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); width:220px; height:220px; opacity:0.07; pointer-events:none; z-index:0; display:flex; align-items:center; justify-content:center; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important;">${schoolInfo?.logoUrl ? `<img src="${schoolInfo.logoUrl}" style="width:100%; height:100%; object-fit:contain;" alt="Watermark" />` : ''}</div>
          <div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%) rotate(-45deg); font-size:60px; color:rgba(44,62,80,0.04); font-weight:900; z-index:0;">PAID</div>
          <div style="position:absolute; top:8mm; right:12mm; background:#3498db; color:white; padding:3px 10px; border-radius:15px; font-size:10px; font-weight:bold; z-index:2;">${type==='school' ? officeCopy : studentCopy}</div>
          <div style="display:flex; align-items:center; border-bottom:2px solid #3498db; padding-bottom:8px; margin-bottom:10px; position:relative; z-index:1;">
              <img src="${schoolInfo?.logoUrl || ''}" style="width:50px; height:50px; object-fit:contain; margin-right:10px;">
              <div><h2 style="margin:0; font-size:20px; color:#2c3e50;">${schoolName}</h2><p style="margin:0; font-size:10px; color:#666;">${schoolAddress}</p></div>
          </div>
          <div style="display:grid; grid-template-columns: 1.2fr 0.8fr; gap:5px 15px; background:#f8f9fa; padding:8px; border-radius:6px; border:1px solid #eee; margin-bottom:10px; font-size:11px; position:relative; z-index:1;">
              <div style="grid-column: span 2; border-bottom:1px dashed #ccc; padding-bottom:3px;"><b style="color:#3498db;">${lblName}:</b> ${stName}</div>
              <div><b style="color:#3498db;">${lblInvoice}:</b> #${inv.invoiceId}</div>
              <div><b style="color:#3498db;">${lblDate}:</b> ${inv.date}</div>
              <div><b style="color:#3498db;">${lblClass}:</b> ${activeStudent.aClass} | ${activeStudent.aSection||'-'}</div>
              <div><b style="color:#3498db;">${lblRoll}:</b> ${activeStudent.aRoll}</div>
              <div style="grid-column: span 2; color:#3498db; font-weight:bold; margin-top:3px;">${lblMonth}: ${inv.month} ${inv.year}</div>
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:11px; position:relative; z-index:1;">
              <thead><tr><th style="background:#2c3e50; color:white; padding:5px; text-align:left;">${lblDesc}</th><th style="background:#2c3e50; color:white; padding:5px; text-align:right;">${lblAmount}</th></tr></thead>
              <tbody>${rows}<tr style="background:#eaf2f8; border-top:1px solid #3498db; font-weight:bold;"><td style="padding:5px;">${lblTotal}</td><td style="text-align:right; padding:5px;">৳ ${total}</td></tr></tbody>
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
                          <div style="font-size:10px; font-weight:bold; color:#2c3e50; white-space:nowrap;">${lblAuthority}</div>
                          <div style="font-size:9px; font-weight:600; color:transparent; margin-top:2px;">&nbsp;</div>
                      </div>
                  </div>
              </div>
          </div>
      </div>`;
    }

    const html = `<!DOCTYPE html><html><head><title>INVOICE - #${inv.invoiceId}</title><style>@page { size: A4 portrait; margin: 0; } body { margin: 0; padding: 0; font-family: sans-serif; -webkit-print-color-adjust: exact; }</style></head><body><div style="width: 210mm; margin: 0 auto; background: white;">${makeCopy('school')}${makeCopy('student')}</div><script>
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

  const handlePrintStatement = () => {
    let rows = '';
    invoices.forEach(r => {
      let feesList = [];
      if (r.details?.HostelAdmission > 0) feesList.push('হোস্টেল ভর্তি ফি');
      if (r.details?.RoomRent > 0) feesList.push('রুম/সিট ভাড়া');
      if (r.details?.MealFee > 0) feesList.push('মিল ফি');
      if (r.details?.UtilityFee > 0) feesList.push('ইউটিলিটি ফি');
      if (r.details?.OtherFee > 0) feesList.push('অন্যান্য');
      let detailsText = feesList.join(', ');

      rows += `<tr><td>${r.invoiceId}</td><td>${r.date}</td><td>${r.month} ${r.year}<br><small style="color:#666;">(${detailsText})</small></td><td style="text-align:right;">${r.totalAmount}</td></tr>`;
    });
    const grandTotal = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
    const logoImg = schoolInfo?.logoUrl || schoolInfo?.logo || '';
    const html = `<!DOCTYPE html><html lang="bn"><head><title>Print Statement</title><style>body { font-family: sans-serif; padding: 20px; color: #333; } .c { border: 2px solid #009688; padding: 30px; border-radius: 10px; max-width: 800px; margin: 0 auto; position: relative; } .h { display: flex; align-items: center; border-bottom: 2px solid #009688; padding-bottom: 15px; margin-bottom: 20px; position: relative; z-index: 1; } .h img { width: 70px; height: 70px; object-fit: contain; margin-right: 15px; } .h h2 { margin: 0; color: #009688; font-size: 24px; } .h p { margin: 5px 0 0 0; font-size: 14px; } .title { text-align: center; font-weight: bold; font-size: 18px; margin-bottom: 20px; text-decoration: underline; position: relative; z-index: 1; } .meta { background: #e0f2f1; padding: 15px; border-radius: 5px; margin-bottom: 20px; font-size: 15px; position: relative; z-index: 1; } table { width: 100%; border-collapse: collapse; margin-bottom: 20px; position: relative; z-index: 1; } th, td { border: 1px solid #ccc; padding: 10px; text-align: left; } th { background: #f2f2f2; } .total { text-align: right; font-size: 18px; font-weight: bold; border-top: 2px solid #333; padding-top: 10px; position: relative; z-index: 1; } .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 280px; height: 280px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } .watermark img { width: 100%; height: 100%; object-fit: contain; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }</style></head><body><div class="c"><div class="watermark">${logoImg ? `<img src="${logoImg}" alt="Watermark" />` : ''}</div><div class="h"><img src="${logoImg}"><div><h2>${schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || 'School Name'}</h2><p>${schoolInfo?.addressBn || schoolInfo?.addressEn || 'Address'}</p></div></div><div class="title">হোস্টেল ফি স্টেটমেন্ট</div><div class="meta"><b>নাম:</b> ${student.aNameBn || student.aNameEn} <br><b>শ্রেণি:</b> ${student.aClass} | <b>সেকশন:</b> ${student.aSection||'-'} | <b>রোল:</b> ${student.aRoll} | <b>আইডি:</b> ${student.aRegId}</div><table><tr><th>ইনভয়েস আইডি</th><th>তারিখ</th><th>মাস ও ফি এর বিবরণ</th><th style="text-align:right;">পরিমাণ (টাকা)</th></tr>${rows}</table><div class="total">মোট পরিশোধ: ৳ ${grandTotal}</div></div><script>setTimeout(()=>window.print(), 800);</script></body></html>`;
    const w = window.open('','_blank');
    w.document.write(html);
    w.document.close();
  };

  const calculateDues = () => {
    const allMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const paidRoomRentMonths = invoices.filter(inv => inv.details && inv.details.RoomRent > 0).map(inv => inv.month);
    const unpaidRoomRent = allMonths.filter(m => !paidRoomRentMonths.includes(m));
    
    const paidMealFeeMonths = invoices.filter(inv => inv.details && inv.details.MealFee > 0).map(inv => inv.month);
    const unpaidMealFee = allMonths.filter(m => !paidMealFeeMonths.includes(m));
    
    const hasPaidAdmission = invoices.some(inv => inv.details && inv.details.HostelAdmission > 0);

    return {
      roomRent: unpaidRoomRent,
      mealFee: unpaidMealFee,
      admission: !hasPaidAdmission
    };
  };

  const fetchDues = async () => {
    if (!dueClass) return alert('ক্লাস নির্বাচন করুন!');
    if ((dueFeeType === 'MealFee' || dueFeeType === 'RoomRent') && !dueMonth) return alert('মাস নির্বাচন করুন!');
    
    setLoadingDue(true);
    setDueStudents([]);
    setHasSearchedDue(false);

    try {
      const q = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', dueClass));
      const qs = await getDocs(q);
      let classStudents = [];
      qs.forEach(doc => classStudents.push({ id: doc.id, ...doc.data() }));

      let unpaid = [];
      classStudents.forEach(st => {
        let hasPaid = false;
        
        if (dueFeeType === 'HostelAdmission') {
          hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.HostelAdmission) > 0);
        } else if (dueFeeType === 'RoomRent') {
          hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.RoomRent) > 0 && inv.month === dueMonth);
        } else if (dueFeeType === 'MealFee') {
          hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.MealFee) > 0 && inv.month === dueMonth);
        }

        if (!hasPaid) unpaid.push(st);
      });
      
      unpaid.sort((a,b) => (a.aRoll || 0) - (b.aRoll || 0));
      setDueStudents(unpaid);
      setHasSearchedDue(true);
    } catch(e) {
      console.error(e);
      alert('রিপোর্ট তৈরি করতে সমস্যা হয়েছে।');
    }
    setLoadingDue(false);
  };

  const handlePrintDueReport = () => {
    let rows = '';
    dueStudents.forEach((st, idx) => {
      rows += `<tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td style="text-align: center;">${st.aRoll || '-'}</td>
        <td>${st.aNameEn}</td>
        <td style="text-align: center;">${st.aRegId}</td>
        <td style="text-align: center;">${st.aSection || '-'}</td>
      </tr>`;
    });

    const reportTitle = dueFeeType === 'RoomRent' 
      ? `Due Report: Room/Seat Rent (${dueMonth})` 
      : dueFeeType === 'MealFee' 
        ? `Due Report: Meal Fee (${dueMonth})` 
        : `Due Report: Hostel Admission`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Due Report</title>
  <style>
    @page { size: A4 portrait; margin: 20mm; } 
    body { font-family: 'Inter', sans-serif; padding: 0; margin: 0; color: #333; } 
    .c { max-width: 800px; margin: 0 auto; position: relative; } 
    .h { display: flex; align-items: center; justify-content: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px; margin-bottom: 20px; text-align: center; } 
    .h img { width: 70px; height: 70px; object-fit: contain; margin-right: 15px; } 
    .h h2 { margin: 0; color: #1e3a8a; font-size: 24px; } 
    .h p { margin: 5px 0 0 0; font-size: 14px; color: #475569; } 
    .title { text-align: center; font-weight: bold; font-size: 20px; margin-bottom: 10px; color: #dc2626; text-transform: uppercase; } 
    .meta { text-align: center; background: #f8fafc; padding: 10px; border-radius: 5px; margin-bottom: 20px; font-size: 14px; border: 1px solid #e2e8f0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px; } 
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; } 
    th { background: #f1f5f9; color: #1e293b; text-align: center; }
    .footer { text-align: center; font-size: 12px; color: #94a3b8; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
  </style>
</head>
<body>
  <div class="c">
    <div class="h">
      ${schoolInfo?.logoUrl ? `<img src="${schoolInfo.logoUrl}">` : ''}
      <div>
        <h2>${schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || 'School Name'}</h2>
        <p>${schoolInfo?.addressEn || schoolInfo?.addressBn || 'School Address'}</p>
      </div>
    </div>
    <div class="title">${reportTitle}</div>
    <div class="meta">
      <strong>Class:</strong> ${dueClass} &nbsp;|&nbsp; 
      <strong>Total Due Students:</strong> ${dueStudents.length}
    </div>
    <table>
      <thead>
        <tr>
          <th style="width: 5%;">SL</th>
          <th style="width: 15%;">Roll</th>
          <th style="width: 40%;">Student Name</th>
          <th style="width: 25%;">Reg ID</th>
          <th style="width: 15%;">Section</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <div class="footer">
      Printed on: ${new Date().toLocaleDateString('en-GB')} ${new Date().toLocaleTimeString('en-US')}
    </div>
  </div>
  <script>setTimeout(() => { window.print(); }, 800);</script>
</body>
</html>`;

    const w = window.open('','_blank');
    w.document.write(html);
    w.document.close();
  };

  const renderStatement = () => (
    <div className="statementArea">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ color: 'var(--primary-color)', marginTop: 0 }}>পেমেন্ট স্টেটমেন্ট</h2>
          {invoices.length > 0 && (
            <button className={`${styles.btnAction}`} onClick={handlePrintStatement} style={{ background: 'var(--primary-color)' }}>
              🖨️ স্টেটমেন্ট প্রিন্ট
            </button>
          )}
        </div>
        {!student ? (
          <div style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>⚠️ স্টেটমেন্ট দেখার জন্য উপরে সার্চ করে একজন স্টুডেন্ট সিলেক্ট করুন!</div>
        ) : (
          <div style={{ marginTop: '15px' }}>
            {invoices.length === 0 ? <p>কোনো পেমেন্ট হিস্ট্রি নেই।</p> : (
              <table className="statement-table">
                <thead>
                  <tr>
                    <th>তারিখ</th>
                    <th>ইনভয়েস আইডি</th>
                    <th>মাস ও ফি এর বিবরণ</th>
                    <th style={{ textAlign: 'right' }}>টাকা</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv, idx) => (
                    <tr key={idx}>
                      <td>{inv.date}</td>
                      <td>{inv.invoiceId}</td>
                      <td>
                        {inv.month} {inv.year}
                        <br/>
                        <small style={{color: 'var(--text-secondary)'}}>
                          {[
                            inv.details?.HostelAdmission > 0 ? 'হোস্টেল ভর্তি ফি' : null,
                            inv.details?.RoomRent > 0 ? 'রুম/সিট ভাড়া' : null,
                            inv.details?.MealFee > 0 ? 'মিল ফি' : null,
                            inv.details?.UtilityFee > 0 ? 'ইউটিলিটি ফি' : null,
                            inv.details?.OtherFee > 0 ? 'অন্যান্য' : null
                          ].filter(Boolean).join(', ')}
                        </small>
                      </td>
                      <td style={{ textAlign: 'right' }}>৳ {inv.totalAmount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.container}>
      <div style={{ marginTop: '20px' }}></div>
      <div className={styles.dashboardGrid}>
        <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
          <div className={styles.bcTitle}>Today's Collection</div>
          <div className={styles.bcAmount}>{todayTotal.toLocaleString('en-IN')}</div>
        </div>
        <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)' }}>
          <div className={styles.bcTitle}>This Month</div>
          <div className={styles.bcAmount}>{monthTotal.toLocaleString('en-IN')}</div>
        </div>
        <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}>
          <div className={styles.bcTitle}>This Year</div>
          <div className={styles.bcAmount}>{yearTotal.toLocaleString('en-IN')}</div>
        </div>
        <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)' }}>
          <div className={styles.bcTitle}>Total Collected</div>
          <div className={styles.bcAmount}>{grandTotal.toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div className={styles.searchBar}>
        <div style={{ flex: 2, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input 
            type="text" 
            placeholder="স্টুডেন্ট ID, নাম বা রোল দিন..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            onClick={(e) => e.target.focus()}
            autoComplete="off"
            style={{ width: '100%', paddingRight: '36px' }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStudent(null);
                setInvoices([]);
              }}
              title="মুছে ফেলুন"
              style={{
                position: 'absolute',
                right: '10px',
                background: '#e2e8f0',
                border: 'none',
                borderRadius: '50%',
                width: '22px',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '12px',
                color: '#64748b'
              }}
            >
              ✕
            </button>
          )}
        </div>
        <select value={searchClass} onChange={e => setSearchClass(e.target.value)} style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
          <option value="">সকল ক্লাস</option>
          {settingsClasses.map((c, i) => <option key={i} value={c.name}>{c.name}</option>)}
        </select>
        <button onClick={handleSearch} style={{ flex: 1 }}>{loading ? '🔍 Searching...' : '🔍 Search'}</button>
      </div>

      {student && (
        <div className={styles.profileCard}>
          {student.photoUrl ? (
            <img src={student.photoUrl} alt="Profile" />
          ) : (
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>👤</div>
          )}
          <div className={styles.profileInfo}>
            <h3>{student.aNameEn} ({student.aNameBn})</h3>
            <p>Reg ID: <span>{student.aRegId}</span> | Class: <span>{student.aClass}</span> {student.aSection && `(${student.aSection})`} | Roll: <span>{student.aRoll}</span></p>
          </div>
        </div>
      )}

      <div className={styles.tabNav}>
        <button className={`${styles.tabBtn} ${activeTab === 'feeEntry' ? styles.active : ''}`} onClick={() => setActiveTab('feeEntry')}>Fee Entry</button>
        <button className={`${styles.tabBtn} ${activeTab === 'statement' ? styles.active : ''}`} onClick={() => setActiveTab('statement')}>Statement</button>
        <button className={`${styles.tabBtn} ${activeTab === 'dueReport' ? styles.active : ''}`} onClick={() => setActiveTab('dueReport')}>Due Report</button>
        <button className={`${styles.tabBtn} ${activeTab === 'invoices' ? styles.active : ''}`} onClick={() => setActiveTab('invoices')}>Invoice Print</button>
        <button className={`${styles.tabBtn} ${activeTab === 'report' ? styles.active : ''}`} onClick={() => setActiveTab('report')}>Fee Report</button>
      </div>

      <div className={styles.tabContent}>
        {activeTab === 'feeEntry' && (
          <div>
            <h2 style={{ color: 'var(--primary-color)', marginTop: 0 }}>Collect New Fee</h2>
            
            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label>Month</label>
                <select name="month" value={fees.month} onChange={handleFeeChange}>
                  <option value="January">January</option>
                  <option value="February">February</option>
                  <option value="March">March</option>
                  <option value="April">April</option>
                  <option value="May">May</option>
                  <option value="June">June</option>
                  <option value="July">July</option>
                  <option value="August">August</option>
                  <option value="September">September</option>
                  <option value="October">October</option>
                  <option value="November">November</option>
                  <option value="December">December</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>Year</label>
                <input type="text" name="year" value={fees.year} onChange={handleFeeChange} />
              </div>
              <div className={styles.formGroup}>
                <label>Hostel Admission</label>
                <input type="number" name="hostelAdm" value={fees.hostelAdm} onChange={handleFeeChange} />
              </div>
              <div className={styles.formGroup}>
                <label>Room/Seat Rent</label>
                <input type="number" name="roomRent" value={fees.roomRent} onChange={handleFeeChange} />
              </div>
              <div className={styles.formGroup}>
                <label>Meal Fee</label>
                <div style={{ display: 'flex', gap: '5px' }}>
                  <input type="number" name="mealFee" value={fees.mealFee} onChange={handleFeeChange} style={{ flex: 1, padding: "12px", border: "1px solid var(--border-color)", borderRadius: "8px" }} />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label>Utility Fee</label>
                <input type="number" name="utilityFee" value={fees.utilityFee} onChange={handleFeeChange} />
              </div>
              <div className={styles.formGroup}>
                <label>Other</label>
                <input type="number" name="otherFee" value={fees.otherFee} onChange={handleFeeChange} />
              </div>
              <div className={styles.formGroup}>
                <label>Fund / Account</label>
                <select name="fund" value={fees.fund} onChange={handleFeeChange}>
                  {Object.keys(funds).map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>Total Payment</label>
                <input type="number" value={total} readOnly style={{ background: '#e0f2f1', fontWeight: 'bold', color: '#00695c' }} />
              </div>
            </div>
            
            <button className={styles.btnAction} style={{ width: '100%', background: 'var(--accent-green)', padding: '12px', fontSize: '16px', marginTop: '10px' }} onClick={handleSaveFee} disabled={loading}>
              {loading ? '⏳ Processing...' : '💾 Submit Fee'}
            </button>
          </div>
        )}

        {activeTab === 'statement' && renderStatement()}
        
        {activeTab === 'dueReport' && (
          <div className="print-section">
            {student && (
              <div className="no-print" style={{ marginBottom: '30px', padding: '15px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--accent-red)' }}>Personal Due Report: {student.aNameEn}</h3>
                <p style={{ lineHeight: '1.6' }}>
                  <strong>Room/Seat Rent Due:</strong> {calculateDues().roomRent.join(', ') || 'No dues'}<br/>
                  <strong>Meal Fee Due:</strong> {calculateDues().mealFee.join(', ') || 'No dues'}<br/>
                  <strong>Hostel Admission Due:</strong> {calculateDues().admission ? 'Yes' : 'No'}
                </p>
                {(calculateDues().roomRent.length > 0 || calculateDues().mealFee.length > 0 || calculateDues().admission) && (
                  <button className={`${styles.btnAction}`} style={{ background: 'var(--accent-orange)', marginTop: '10px' }} onClick={() => alert('SMS feature will be configured in Notifications Module')}>
                    Send SMS to {student.aNameEn}
                  </button>
                )}
              </div>
            )}

            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ color: 'var(--primary-color)', marginTop: 0 }}>Class-wise Due Report</h2>
              {hasSearchedDue && dueStudents.length > 0 && (
                <button className={`${styles.btnAction}`} style={{ background: 'var(--primary-color)' }} onClick={handlePrintDueReport}>
                  🖨️ Print Report
                </button>
              )}
            </div>
            
            <div className={`${styles.searchBar} no-print`} style={{ padding: '15px', background: '#f8fafc', borderTop: 'none', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <select value={dueClass} onChange={e => setDueClass(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <option value="">Select Class</option>
                {settingsClasses.map((c, i) => <option key={i} value={c.name}>{c.name}</option>)}
              </select>
              
              <select value={dueFeeType} onChange={e => setDueFeeType(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <option value="RoomRent">Room/Seat Rent Due</option>
                <option value="MealFee">Meal Fee Due</option>
                <option value="HostelAdmission">Hostel Admission Due</option>
              </select>

              {(dueFeeType === 'RoomRent' || dueFeeType === 'MealFee') && (
                <select value={dueMonth} onChange={e => setDueMonth(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <option value="">Select Month</option>
                  {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              )}

              

              <button onClick={fetchDues} style={{ padding: '10px 20px', background: 'var(--primary-color)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                {loadingDue ? '⏳ Searching...' : '🔍 Check Dues'}
              </button>
            </div>

            {hasSearchedDue && dueStudents.length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ color: 'var(--accent-red)' }}>Due Student List ({dueStudents.length} Students)</h3>
                  <button className={`${styles.btnAction}`} style={{ background: 'var(--accent-orange)' }} onClick={() => alert('Bulk SMS feature will be configured in Notifications Module')}>
                    Send SMS to All
                  </button>
                </div>
                <table className="statement-table" style={{ width: '100%', marginTop: '15px' }}>
                  <thead>
                    <tr>
                      <th>Roll</th>
                      <th>Name</th>
                      <th>Reg ID</th>
                      <th>Section</th>
                      <th className="no-print" style={{ textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dueStudents.map(st => (
                      <tr key={st.id}>
                        <td style={{ fontWeight: 'bold' }}>{st.aRoll}</td>
                        <td>{st.aNameEn}</td>
                        <td>{st.aRegId}</td>
                        <td>{st.aSection || '-'}</td>
                        <td className="no-print" style={{ textAlign: 'center' }}>
                          <button className={styles.btnAction} style={{ padding: '5px 10px', fontSize: '12px', background: 'var(--accent-orange)' }} onClick={() => alert(`SMS will be sent to ${st.aNameEn}`)}>
                            Send SMS
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            {hasSearchedDue && dueStudents.length === 0 && !loadingDue && (
              <div style={{ marginTop: '20px', padding: '15px', background: '#dcfce7', color: '#166534', borderRadius: '8px', fontWeight: 'bold' }}>
                ✅ Everyone in this class has paid the selected fee!
              </div>
            )}
          </div>
        )}

        {activeTab === 'invoices' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h2 style={{ color: 'var(--primary-color)', margin: 0 }}>All Invoices</h2>
            </div>
            {!student ? (
              <div style={{ color: 'var(--text-secondary)' }}>⚠️ Please search and select a student above to view invoices!</div>
            ) : (
              <div>
                {invoices.length === 0 ? <p>No payment history found.</p> : (
                  <table className="statement-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Month</th>
                        <th>Amount</th>
                        <th style={{ textAlign: 'center' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv, idx) => (
                        <tr key={idx}>
                          <td>{inv.date}</td>
                          <td>{inv.month} {inv.year}</td>
                          <td>{inv.totalAmount}</td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '5px', justifyContent: 'center' }}>
                              <button className={styles.btnAction} style={{ padding: '5px 10px', fontSize: '12px' }} onClick={() => handlePrintInvoice(inv, 'bn')}>🖨️ বাংলা</button>
                              <button className={styles.btnAction} style={{ padding: '5px 10px', fontSize: '12px', background: 'var(--accent-blue)' }} onClick={() => handlePrintInvoice(inv, 'en')}>🖨️ English</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'report' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h2 style={{ color: 'var(--primary-color)', margin: 0 }}>Fee Report</h2>
            </div>
            <div className={styles.dashboardGrid}>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}>
                <div className={styles.bcTitle}>Hostel Admission</div>
                <div className={styles.bcAmount}>{reportHostelAdm.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }}>
                <div className={styles.bcTitle}>Room/Seat Rent</div>
                <div className={styles.bcAmount}>{reportRoomRent.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #d97706, #b45309)' }}>
                <div className={styles.bcTitle}>Meal Fee</div>
                <div className={styles.bcAmount}>{reportMealFee.toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HostelFeeCollection;
