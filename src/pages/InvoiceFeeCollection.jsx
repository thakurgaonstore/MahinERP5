import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, getDoc, updateDoc, query, where, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './InvoiceFeeCollection.module.css';
import QRCode from 'qrcode';
import { syncTransactionToAccounts } from '../utils/accountsSync';
import { sendSMS } from '../utils/smsHelper';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';

const InvoiceFeeCollection = () => {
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
  
  // Student Inventory Dues State
  const [studentInvDues, setStudentInvDues] = useState([]);
  const [loadingInvDues, setLoadingInvDues] = useState(false);

  // Student Library Dues State
  const [studentLibDues, setStudentLibDues] = useState([]);
  const [loadingLibDues, setLoadingLibDues] = useState(false);

  // 14 Fee Heads (7 + 7 Split)
  const [fees, setFees] = useState({
    month: 'January',
    year: new Date().getFullYear().toString(),
    // Column 1: Academic & Regular (7 Heads)
    adm: 0,
    admDesc: '',
    tuition: 0,
    tuitionDesc: '',
    exam: 0,
    examName: '',
    lab: 0,
    labDesc: '',
    hostel: 0,
    hostelDesc: '',
    transport: 0,
    transportDesc: '',
    library: 0,
    libraryDesc: '',
    // Column 2: Ancillary & Additional (7 Heads)
    idCard: 0,
    idCardDesc: '',
    formFee: 0,
    formFeeDesc: '',
    certificate: 0,
    certificateDesc: '',
    late: 0,
    lateDesc: '',
    inventoryDuePay: 0,
    inventoryDueDesc: '',
    sessionFee: 0,
    sessionFeeDesc: '',
    other: 0,
    otherDesc: '',
    discount: 0,
    fund: 'Cash Counter'
  });

  const [total, setTotal] = useState(0);

  // States for Due Report
  const [dueFeeType, setDueFeeType] = useState('Tuition');
  const [dueClass, setDueClass] = useState('');
  const [dueYear, setDueYear] = useState(new Date().getFullYear().toString());
  const [dueExamName, setDueExamName] = useState('');
  const [dueMonth, setDueMonth] = useState('January');
  const [dueStudents, setDueStudents] = useState([]);
  const [loadingDue, setLoadingDue] = useState(false);
  const [hasSearchedDue, setHasSearchedDue] = useState(false);

  useEffect(() => {
    const gross = 
      Number(fees.adm || 0) + 
      Number(fees.tuition || 0) + 
      Number(fees.exam || 0) + 
      Number(fees.lab || 0) + 
      Number(fees.hostel || 0) + 
      Number(fees.transport || 0) + 
      Number(fees.library || 0) + 
      Number(fees.idCard || 0) + 
      Number(fees.formFee || 0) + 
      Number(fees.certificate || 0) + 
      Number(fees.late || 0) + 
      Number(fees.inventoryDuePay || 0) + 
      Number(fees.sessionFee || 0) + 
      Number(fees.other || 0);
    const disc = Number(fees.discount || 0);
    const net = Math.max(0, gross - disc);
    setTotal(net);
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
        const q = query(collection(db, 'schools', schoolId, 'invoices'), orderBy('date', 'desc'), limit(250));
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
  }, [schoolId]);

  const todayStr = new Date().toISOString().split('T')[0];
  const thisMonthStr = todayStr.slice(0, 7);
  const thisYearStr = todayStr.slice(0, 4);

  let todayTotal = 0;
  let monthTotal = 0;
  let yearTotal = 0;
  let grandTotal = 0;

  let reportAdm = 0, reportTui = 0, reportExam = 0, reportLab = 0, reportHostel = 0, reportTransport = 0, reportLib = 0, reportIdCard = 0, reportCert = 0, reportSession = 0, reportOther = 0;

  allInvoices.forEach(inv => {
    const invDateStr = inv.date?.split('-').reverse().join('-');
    const amt = Number(inv.totalAmount) || 0;
    
    grandTotal += amt;
    if (invDateStr === todayStr) todayTotal += amt;
    if (invDateStr?.startsWith(thisMonthStr)) monthTotal += amt;
    if (invDateStr?.startsWith(thisYearStr)) yearTotal += amt;

    if (inv.details) {
      reportAdm += Number(inv.details.Admission) || 0;
      reportTui += Number(inv.details.Tuition) || 0;
      reportExam += Number(inv.details.Exam) || 0;
      reportLab += Number(inv.details.Lab) || 0;
      reportHostel += Number(inv.details.Hostel) || 0;
      reportTransport += Number(inv.details.Transport) || 0;
      reportLib += Number(inv.details.Library) || 0;
      reportIdCard += Number(inv.details.IDCard) || 0;
      reportCert += Number(inv.details.Certificate) || 0;
      reportSession += Number(inv.details.SessionFee) || 0;
      reportOther += Number(inv.details.Other) || 0;
    }
  });

  const handleFeeChange = (e) => {
    const { name, value } = e.target;
    setFees(prev => ({ ...prev, [name]: value }));
  };

  const autoFillClassFees = (className) => {
    if (!className || !settingsClasses || settingsClasses.length === 0) return;
    const matchedClass = settingsClasses.find(c => 
      c.name?.trim().toLowerCase() === className?.trim().toLowerCase()
    );
    if (matchedClass) {
      const fixedTuition = Number(matchedClass.tuitionFee) || 0;
      const fixedSession = Number(matchedClass.sessionFee || matchedClass.annualFee) || 0;
      setFees(prev => ({
        ...prev,
        tuition: fixedTuition > 0 ? fixedTuition : prev.tuition,
        sessionFee: fixedSession > 0 ? fixedSession : prev.sessionFee
      }));
    }
  };

  const fetchStudentInventoryDues = async (regId) => {
    if (!regId || !schoolId) return;
    setLoadingInvDues(true);
    try {
      const q = query(
        collection(db, 'schools', schoolId, 'student_inventory_dues'),
        where('studentRegId', '==', String(regId)),
        where('status', '==', 'Due')
      );
      const snap = await getDocs(q);
      const dues = [];
      snap.forEach(d => dues.push({ id: d.id, ...d.data() }));
      setStudentInvDues(dues);
    } catch (e) {
      console.warn("Index fallback for inventory dues:", e);
      try {
        const snap = await getDocs(collection(db, 'schools', schoolId, 'student_inventory_dues'));
        const dues = [];
        snap.forEach(d => {
          const data = d.data();
          if (String(data.studentRegId) === String(regId) && (data.status === 'Due' || Number(data.dueAmount) > 0)) {
            dues.push({ id: d.id, ...data });
          }
        });
        setStudentInvDues(dues);
      } catch (err2) {
        console.error("Error fetching dues:", err2);
      }
    }
    setLoadingInvDues(false);
  };

  const fetchStudentLibraryDues = async (studentDocId, regId, roll) => {
    if (!schoolId) return;
    setLoadingLibDues(true);
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'student_library_dues'));
      const dues = [];
      snap.forEach(d => {
        const data = d.data();
        const matchesStudent = 
          (studentDocId && String(data.studentId) === String(studentDocId)) ||
          (regId && String(data.studentRegId) === String(regId)) ||
          (roll && String(data.studentRoll) === String(roll));
        
        if (matchesStudent && (data.status === 'Unpaid' || data.status === 'Due')) {
          dues.push({ id: d.id, ...data });
        }
      });
      setStudentLibDues(dues);
    } catch (e) {
      console.error("Error fetching library dues:", e);
    }
    setLoadingLibDues(false);
  };

  const handleSearch = async () => {
    if (!searchQuery?.trim()) return toast.error('Please enter Student ID, Name or Roll!');
    setLoading(true);
    setStudent(null);
    setInvoices([]);
    setStudentInvDues([]);
    setStudentLibDues([]);
    try {
      const qClean = searchQuery.trim();
      const qLower = qClean.toLowerCase();
      let foundStudent = null;

      // 1. Ultra-fast targeted indexed query by Registration ID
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

      // 2. If not found and Roll is queried with class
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

      // 3. Fallback: Search within selected class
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

      // 4. Final Fallback: General scan across students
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
        toast.success(`Student found: ${foundStudent.aNameEn || foundStudent.aNameBn}`);
        fetchInvoices(foundStudent.aRegId);
        fetchStudentInventoryDues(foundStudent.aRegId);
        fetchStudentLibraryDues(foundStudent.id, foundStudent.aRegId, foundStudent.aRoll);
        autoFillClassFees(foundStudent.aClass);
        if (foundStudent.transportActive || Number(foundStudent.transportFare) > 0) {
          const fare = Number(foundStudent.transportFare) || 0;
          const desc = `${foundStudent.transportRouteName || 'Transport'} - ${foundStudent.transportPickUpPoint || ''}`.trim();
          setFees(prev => ({
            ...prev,
            transport: fare,
            transportDesc: desc
          }));
        } else {
          setFees(prev => ({
            ...prev,
            transport: 0,
            transportDesc: ''
          }));
        }
        if (foundStudent.hostelActive || Number(foundStudent.hostelTotalMonthly) > 0) {
          const hFee = Number(foundStudent.hostelTotalMonthly) || ((Number(foundStudent.hostelRent) || 0) + (Number(foundStudent.hostelMealFee) || 0));
          const hDesc = `${foundStudent.hostelBuilding || 'Hostel'} - Room ${foundStudent.hostelRoomNo || ''}${foundStudent.hostelBedNo ? ` (Bed: ${foundStudent.hostelBedNo})` : ''}`.trim();
          setFees(prev => ({
            ...prev,
            hostel: hFee,
            hostelDesc: hDesc
          }));
        } else {
          setFees(prev => ({
            ...prev,
            hostel: 0,
            hostelDesc: ''
          }));
        }
      } else {
        toast.error('No student found with given criteria!');
      }
    } catch (error) {
      console.error(error);
      toast.error('Failed to search student.');
    }
    setLoading(false);
  };

  const fetchInvoices = async (regId) => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'invoices'), where('studentRegId', '==', regId));
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach(doc => list.push({ id: doc.id, ...doc.data() }));
      list.sort((a, b) => new Date(b.date) - new Date(a.date));
      setInvoices(list);
    } catch (error) {
      console.error("Error fetching invoices:", error);
    }
  };

  const handleSaveFee = async () => {
    if (!student) return toast.error('Please select a student first!');
    if (total <= 0) return toast.error('Fee amount cannot be zero!');
    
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

      // Settle student inventory dues if paying
      if (Number(fees.inventoryDuePay) > 0 && studentInvDues.length > 0) {
        let remainingToPay = Number(fees.inventoryDuePay);
        for (let d of studentInvDues) {
          if (remainingToPay <= 0) break;
          const docDue = Number(d.dueAmount) || 0;
          const docPaid = Number(d.paidAmount) || 0;
          const payPortion = Math.min(remainingToPay, docDue);
          const newDue = Math.max(0, docDue - payPortion);
          const newPaid = docPaid + payPortion;
          const newStatus = newDue <= 0 ? 'Paid' : 'Due';

          await updateDoc(doc(db, 'schools', schoolId, 'student_inventory_dues', d.id), {
            paidAmount: newPaid,
            dueAmount: newDue,
            status: newStatus,
            lastPaymentDate: formattedDate,
            lastInvoiceRef: invoiceId,
            settledAt: newDue <= 0 ? new Date().toISOString() : null
          });

          remainingToPay -= payPortion;
        }
      }

      // Settle student library dues if paying
      if (Number(fees.library) > 0 && studentLibDues.length > 0) {
        for (let d of studentLibDues) {
          await updateDoc(doc(db, 'schools', schoolId, 'student_library_dues', d.id), {
            status: 'Paid',
            paidAmount: d.amount || 0,
            settledDate: formattedDate,
            lastInvoiceRef: invoiceId
          });
        }
      }

      const grossAmount = 
        Number(fees.adm || 0) + 
        Number(fees.tuition || 0) + 
        Number(fees.exam || 0) + 
        Number(fees.lab || 0) + 
        Number(fees.hostel || 0) + 
        Number(fees.transport || 0) + 
        Number(fees.library || 0) + 
        Number(fees.idCard || 0) + 
        Number(fees.formFee || 0) + 
        Number(fees.certificate || 0) + 
        Number(fees.late || 0) + 
        Number(fees.inventoryDuePay || 0) + 
        Number(fees.sessionFee || 0) + 
        Number(fees.other || 0);
      const discountAmount = Number(fees.discount || 0);

      const invoiceData = {
        invoiceId,
        studentRegId: student.aRegId,
        studentName: student.aNameEn || student.aNameBn,
        studentNameBn: student.aNameBn || '',
        class: student.aClass,
        section: student.aSection || '',
        roll: student.aRoll,
        date: formattedDate,
        month: fees.month,
        year: fees.year,
        details: {
          Admission: Number(fees.adm || 0),
          AdmissionDesc: fees.admDesc || '',
          Tuition: Number(fees.tuition || 0),
          TuitionDesc: fees.tuitionDesc || '',
          Exam: Number(fees.exam || 0),
          ExamName: fees.examName || '',
          Lab: Number(fees.lab || 0),
          LabDesc: fees.labDesc || '',
          Hostel: Number(fees.hostel || 0),
          HostelDesc: fees.hostelDesc || '',
          Transport: Number(fees.transport || 0),
          TransportDesc: fees.transportDesc || '',
          Library: Number(fees.library || 0),
          LibraryDesc: fees.libraryDesc || '',
          IDCard: Number(fees.idCard || 0),
          IDCardDesc: fees.idCardDesc || '',
          FormFee: Number(fees.formFee || 0),
          FormFeeDesc: fees.formFeeDesc || '',
          Certificate: Number(fees.certificate || 0),
          CertificateDesc: fees.certificateDesc || '',
          Late: Number(fees.late || 0),
          LateDesc: fees.lateDesc || '',
          InventoryDues: Number(fees.inventoryDuePay || 0),
          InventoryDesc: fees.inventoryDueDesc || '',
          SessionFee: Number(fees.sessionFee || 0),
          SessionFeeDesc: fees.sessionFeeDesc || '',
          Other: Number(fees.other || 0),
          OtherDesc: fees.otherDesc || '',
          Discount: discountAmount
        },
        grossAmount: grossAmount,
        discount: discountAmount,
        totalAmount: total,
        fund: fees.fund,
        collectedBy: cleanStaffId ? `${cleanStaffName} (ID:${cleanStaffId})` : cleanStaffName,
        collectedByName: cleanStaffName,
        collectedById: cleanStaffId,
        collectedByStaffId: cleanStaffId,
        collectedByRole: staffRole
      };

      await addDoc(collection(db, 'schools', schoolId, 'invoices'), invoiceData);
      
      // Sync to Accounts (Net collected amount in hand)
      const descNote = [
        `Fee collection for ${student.aNameEn || student.aNameBn} (${fees.month} ${fees.year})`,
        discountAmount > 0 ? `[Discount: ৳${discountAmount}]` : null,
        Number(fees.adm) > 0 ? `[Admission: ৳${fees.adm}]` : null,
        Number(fees.tuition) > 0 ? `[Tuition: ৳${fees.tuition}]` : null,
        Number(fees.exam) > 0 ? `[Exam: ৳${fees.exam}${fees.examName ? ` (${fees.examName})` : ''}]` : null,
        Number(fees.lab) > 0 ? `[Lab/ICT: ৳${fees.lab}${fees.labDesc ? ` (${fees.labDesc})` : ''}]` : null,
        Number(fees.hostel) > 0 ? `[Hostel: ৳${fees.hostel}${fees.hostelDesc ? ` (${fees.hostelDesc})` : ''}]` : null,
        Number(fees.transport) > 0 ? `[Transport: ৳${fees.transport}${fees.transportDesc ? ` (${fees.transportDesc})` : ''}]` : null,
        Number(fees.library) > 0 ? `[Library: ৳${fees.library}${fees.libraryDesc ? ` (${fees.libraryDesc})` : ''}]` : null,
        Number(fees.idCard) > 0 ? `[ID Card: ৳${fees.idCard}]` : null,
        Number(fees.formFee) > 0 ? `[Form Fee: ৳${fees.formFee}${fees.formFeeDesc ? ` (${fees.formFeeDesc})` : ''}]` : null,
        Number(fees.certificate) > 0 ? `[Certificate: ৳${fees.certificate}${fees.certificateDesc ? ` (${fees.certificateDesc})` : ''}]` : null,
        Number(fees.late) > 0 ? `[Late Fee: ৳${fees.late}]` : null,
        Number(fees.inventoryDuePay) > 0 ? `[Inventory Dues: ৳${fees.inventoryDuePay}]` : null,
        Number(fees.sessionFee) > 0 ? `[Session Fee: ৳${fees.sessionFee}${fees.sessionFeeDesc ? ` (${fees.sessionFeeDesc})` : ''}]` : null,
        Number(fees.other) > 0 ? `[Other: ৳${fees.other}${fees.otherDesc ? ` (${fees.otherDesc})` : ''}]` : null
      ].filter(Boolean).join(' ');

      await syncTransactionToAccounts(db, schoolId, {
        type: 'Income',
        category: 'Student Fee',
        amount: total,
        fund: fees.fund || 'Cash Counter',
        desc: descNote,
        ref: invoiceId,
        entryBy: cleanStaffId ? `${cleanStaffName} (ID:${cleanStaffId})` : cleanStaffName,
        staffId: cleanStaffId
      });

      // Send SMS if config is set
      try {
        const configSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (configSnap.exists()) {
          const config = configSnap.data();
          if (config.invoiceSmsStatus !== 'false' && config.invoiceSmsText && student.aMobile) {
            let msg = config.invoiceSmsText
              .replace(/\[Name\]/g, student.aNameEn || student.aNameBn || '')
              .replace(/\[ID\]/g, student.aRegId || '')
              .replace(/\[Month\]/g, fees.month || '')
              .replace(/\[Amount\]/g, total || '');
            
            sendSMS(schoolId, student.aMobile, msg).catch(e => console.error("Auto SMS error:", e));
          }
        }
      } catch (err) {
        console.error("Failed to process auto SMS:", err);
      }

      toast.success(`Fee collected successfully! Invoice ID: ${invoiceId}`);
      
      // Reset form
      setFees(prev => ({ 
        ...prev, 
        adm: 0, 
        admDesc: '',
        tuition: 0, 
        tuitionDesc: '',
        exam: 0, 
        examName: '',
        lab: 0, 
        labDesc: '',
        hostel: 0, 
        hostelDesc: '',
        transport: 0, 
        transportDesc: '',
        library: 0, 
        libraryDesc: '',
        idCard: 0, 
        idCardDesc: '',
        formFee: 0, 
        formFeeDesc: '',
        certificate: 0, 
        certificateDesc: '',
        late: 0, 
        lateDesc: '',
        inventoryDuePay: 0, 
        inventoryDueDesc: '', 
        sessionFee: 0,
        sessionFeeDesc: '',
        other: 0, 
        otherDesc: '', 
        discount: 0 
      }));

      fetchInvoices(student.aRegId);
      fetchStudentInventoryDues(student.aRegId);
      fetchStudentLibraryDues(student.id, student.aRegId, student.aRoll);
      
      const q = query(collection(db, 'schools', schoolId, 'invoices'), orderBy('date', 'desc'), limit(250));
      const qs = await getDocs(q);
      const l = [];
      qs.forEach(doc => l.push({ id: doc.id, ...doc.data() }));
      setAllInvoices(l);

      setActiveTab('statement');
    } catch (error) {
      console.error(error);
      toast.error('Failed to collect fee.');
    }
    setLoading(false);
  };

  const handlePrintInvoice = async (inv, lang = 'en') => {
    let rows = ''; 
    let subtotal = 0;
    const isBn = lang === 'bn';

    const keys = [
      { k: 'Admission', l: isBn ? `ভর্তি ফি${inv.details?.AdmissionDesc ? ` (${inv.details.AdmissionDesc})` : ''}` : `Admission Fee${inv.details?.AdmissionDesc ? ` (${inv.details.AdmissionDesc})` : ''}` }, 
      { k: 'Tuition', l: isBn ? `মাসিক বেতন${inv.details?.TuitionDesc ? ` (${inv.details.TuitionDesc})` : ''}` : `Tuition Fee${inv.details?.TuitionDesc ? ` (${inv.details.TuitionDesc})` : ''}` }, 
      { k: 'Exam', l: isBn ? `পরীক্ষা ফি${inv.details?.ExamName ? ` (${inv.details.ExamName})` : ''}` : `Exam Fee${inv.details?.ExamName ? ` (${inv.details.ExamName})` : ''}` }, 
      { k: 'Lab', l: isBn ? `ল্যাব ও আইসিটি ফি${inv.details?.LabDesc ? ` (${inv.details.LabDesc})` : ''}` : `Lab / ICT Fee${inv.details?.LabDesc ? ` (${inv.details.LabDesc})` : ''}` },
      { k: 'Hostel', l: isBn ? `হোস্টেল ও খাবার ফি${inv.details?.HostelDesc ? ` (${inv.details.HostelDesc})` : ''}` : `Hostel Fee${inv.details?.HostelDesc ? ` (${inv.details.HostelDesc})` : ''}` },
      { k: 'Transport', l: isBn ? `পরিবহন ফি${inv.details?.TransportDesc ? ` (${inv.details.TransportDesc})` : ''}` : `Transport Fee${inv.details?.TransportDesc ? ` (${inv.details.TransportDesc})` : ''}` },
      { k: 'Library', l: isBn ? `লাইব্রেরি ফি${inv.details?.LibraryDesc ? ` (${inv.details.LibraryDesc})` : ''}` : `Library Fee${inv.details?.LibraryDesc ? ` (${inv.details.LibraryDesc})` : ''}` },
      { k: 'IDCard', l: isBn ? `আইডি কার্ড ফি${inv.details?.IDCardDesc ? ` (${inv.details.IDCardDesc})` : ''}` : `ID Card Fee${inv.details?.IDCardDesc ? ` (${inv.details.IDCardDesc})` : ''}` },
      { k: 'FormFee', l: isBn ? `ফরম ফি${inv.details?.FormFeeDesc ? ` (${inv.details.FormFeeDesc})` : ''}` : `Form / Prospectus Fee${inv.details?.FormFeeDesc ? ` (${inv.details.FormFeeDesc})` : ''}` },
      { k: 'Certificate', l: isBn ? `সার্টিফিকেট ফি${inv.details?.CertificateDesc ? ` (${inv.details.CertificateDesc})` : ''}` : `Certificate Fee${inv.details?.CertificateDesc ? ` (${inv.details.CertificateDesc})` : ''}` },
      { k: 'Late', l: isBn ? `বিলম্ব ফি${inv.details?.LateDesc ? ` (${inv.details.LateDesc})` : ''}` : `Late Fine${inv.details?.LateDesc ? ` (${inv.details.LateDesc})` : ''}` }, 
      { k: 'InventoryDues', l: isBn ? `স্টেশনারি বকেয়া${inv.details?.InventoryDesc ? ` (${inv.details.InventoryDesc})` : ''}` : `Inventory / Stationery Due${inv.details?.InventoryDesc ? ` (${inv.details.InventoryDesc})` : ''}` },
      { k: 'SessionFee', l: isBn ? `সেশন / বার্ষিক ফি${inv.details?.SessionFeeDesc ? ` (${inv.details.SessionFeeDesc})` : ''}` : `Session / Annual Charge${inv.details?.SessionFeeDesc ? ` (${inv.details.SessionFeeDesc})` : ''}` },
      { k: 'Other', l: isBn ? `অন্যান্য ফি${inv.details?.OtherDesc ? ` (${inv.details.OtherDesc})` : ''}` : `Other / Misc Fee${inv.details?.OtherDesc ? ` (${inv.details.OtherDesc})` : ''}` }
    ];
    
    keys.forEach(f => {
      if(Number(inv.details?.[f.k]) > 0) { 
        subtotal += Number(inv.details[f.k]); 
        rows += `<tr><td>${f.l}</td><td style="text-align:right; font-weight:bold;">${inv.details[f.k]}</td></tr>`; 
      }
    });

    const discountVal = Number(inv.details?.Discount || inv.discount || 0);
    const discountRow = discountVal > 0 
      ? `<tr style="color: #dc2626; font-weight: bold; background: #fff1f2;"><td style="padding:5px;">${isBn ? 'বিশেষ ছাড় (Discount)' : 'Special Discount / Waiver'}</td><td style="text-align:right; padding:5px;">- ৳ ${discountVal}</td></tr>` 
      : '';

    const grandTotalVal = inv.totalAmount !== undefined ? inv.totalAmount : (subtotal - discountVal);

    const activeStudent = student || {
      aNameEn: inv.studentName || '',
      aNameBn: inv.studentNameBn || inv.studentName || '',
      aClass: inv.class || '',
      aSection: inv.section || '',
      aRoll: inv.roll || ''
    };

    const qrString = `Inv:${inv.invoiceId}\nName:${activeStudent.aNameEn || activeStudent.aNameBn}\nRoll:${activeStudent.aRoll}\nTotal:${grandTotalVal}`;

    let qrDataUrl = '';
    try {
      qrDataUrl = await QRCode.toDataURL(qrString, { width: 150, margin: 1 });
    } catch (e) {
      console.error("Error creating QR Code:", e);
    }

    function makeCopy(type) {
      const officeCopy = isBn ? 'অফিস কপি' : 'Office Copy';
      const studentCopy = isBn ? 'শিক্ষার্থী কপি' : 'Student Copy';
      const schoolName = schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || 'School Name';
      const schoolAddress = schoolInfo?.addressEn || schoolInfo?.addressBn || 'Dhaka, Bangladesh';
      
      const lblName = isBn ? 'নাম' : 'Name';
      const lblInvoice = isBn ? 'ইনভয়েস' : 'Invoice';
      const lblDate = isBn ? 'তারিখ' : 'Date';
      const lblClass = isBn ? 'ক্লাস' : 'Class';
      const lblRoll = isBn ? 'রোল' : 'Roll';
      const lblMonth = isBn ? 'মাস' : 'Month';
      const lblDesc = isBn ? 'বিবরণ' : 'Description';
      const lblAmount = isBn ? 'টাকা' : 'Amount';
      const lblTotal = isBn ? 'সর্বমোট' : 'Total';
      const lblAuthority = isBn ? 'কর্তৃপক্ষ' : 'Authorized Signature';
      
      const stName = activeStudent.aNameEn || activeStudent.aNameBn;

      let cName = inv.collectedByName || '';
      let cId = inv.collectedById || inv.collectedByStaffId || '';

      if (!cName && inv.collectedBy) {
        cName = inv.collectedBy;
      }

      if (!cName) {
        cName = userProfile?.nameEn || userProfile?.name || currentUser?.displayName || '';
      }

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
              <tbody>
                ${rows}
                ${discountRow}
                <tr style="background:#eaf2f8; border-top:1px solid #3498db; font-weight:bold;"><td style="padding:5px;">${lblTotal}</td><td style="text-align:right; padding:5px;">৳ ${grandTotalVal}</td></tr>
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
      if (r.details?.Admission > 0) feesList.push('Admission Fee');
      if (r.details?.Tuition > 0) feesList.push('Tuition Fee');
      if (r.details?.Exam > 0) feesList.push(`Exam Fee (${r.details?.ExamName || ''})`);
      if (r.details?.Lab > 0) feesList.push('Lab / ICT Fee');
      if (r.details?.IDCard > 0) feesList.push('ID Card Fee');
      if (r.details?.FormFee > 0) feesList.push('Form Fee');
      if (r.details?.Certificate > 0) feesList.push('Certificate Fee');
      if (r.details?.Late > 0) feesList.push('Late Fine');
      if (r.details?.InventoryDues > 0) feesList.push(`Inventory Dues (৳${r.details.InventoryDues})`);
      if (r.details?.SessionFee > 0) feesList.push(`Session Fee (৳${r.details.SessionFee})`);
      if (r.details?.Transport > 0) feesList.push(`Transport Fee (৳${r.details.Transport})`);
      if (r.details?.Hostel > 0) feesList.push(`Hostel Fee (৳${r.details.Hostel})`);
      if (r.details?.Library > 0) feesList.push(`Library Fee (৳${r.details.Library})`);
      if (r.details?.Other > 0) feesList.push(`Other (${r.details?.OtherDesc || ''})`);
      if (r.details?.Discount > 0 || r.discount > 0) feesList.push(`Discount (-৳${r.details?.Discount || r.discount})`);
      let detailsText = feesList.join(', ');

      const collector = r.collectedByName 
        ? `${r.collectedByName} ${r.collectedById ? `(${r.collectedById})` : ''}` 
        : (r.collectedBy || '-');
      rows += `<tr><td>${r.invoiceId}</td><td>${r.date}</td><td>${r.month} ${r.year}<br><small style="color:#666;">(${detailsText})</small></td><td>${collector}</td><td style="text-align:right;">৳ ${r.totalAmount}</td></tr>`;
    });
    const grandTotal = invoices.reduce((sum, inv) => sum + Number(inv.totalAmount), 0);
    const logoImg = schoolInfo?.logoUrl || schoolInfo?.logo || '';
    const html = `<!DOCTYPE html><html lang="en"><head><title>Print Statement</title><style>body { font-family: sans-serif; padding: 20px; color: #333; } .c { border: 2px solid #009688; padding: 30px; border-radius: 10px; max-width: 850px; margin: 0 auto; position: relative; } .h { display: flex; align-items: center; border-bottom: 2px solid #009688; padding-bottom: 15px; margin-bottom: 20px; position: relative; z-index: 1; } .h img { width: 70px; height: 70px; object-fit: contain; margin-right: 15px; } .h h2 { margin: 0; color: #009688; font-size: 24px; } .h p { margin: 5px 0 0 0; font-size: 14px; } .title { text-align: center; font-weight: bold; font-size: 18px; margin-bottom: 20px; text-decoration: underline; position: relative; z-index: 1; } .meta { background: #e0f2f1; padding: 15px; border-radius: 5px; margin-bottom: 20px; font-size: 15px; position: relative; z-index: 1; } table { width: 100%; border-collapse: collapse; margin-bottom: 20px; position: relative; z-index: 1; } th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; font-size: 13px; } th { background: #f2f2f2; } .total { text-align: right; font-size: 18px; font-weight: bold; border-top: 2px solid #333; padding-top: 10px; position: relative; z-index: 1; } .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 280px; height: 280px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } .watermark img { width: 100%; height: 100%; object-fit: contain; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }</style></head><body><div class="c"><div class="watermark">${logoImg ? `<img src="${logoImg}" alt="Watermark" />` : ''}</div><div class="h"><img src="${logoImg}"><div><h2>${schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || 'School Name'}</h2><p>${schoolInfo?.addressEn || schoolInfo?.addressBn || 'Address'}</p></div></div><div class="title">Student Fee Payment Statement</div><div class="meta"><b>Student Name:</b> ${student.aNameEn || student.aNameBn} <br><b>Class:</b> ${student.aClass} | <b>Section:</b> ${student.aSection||'-'} | <b>Roll:</b> ${student.aRoll} | <b>Reg ID:</b> ${student.aRegId}</div><table><tr><th>Invoice ID</th><th>Date</th><th>Month & Fee Details</th><th>Collected By (Accounts)</th><th style="text-align:right;">Amount (৳)</th></tr>${rows}</table><div class="total">Total Paid: ৳ ${grandTotal}</div></div><script>setTimeout(()=>window.print(), 800);</script></body></html>`;
    const w = window.open('','_blank');
    w.document.write(html);
    w.document.close();
  };

  const calculateDues = () => {
    const allMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const currentYearInvoices = invoices.filter(inv => !inv.year || String(inv.year) === String(fees.year));
    const paidTuitionMonths = currentYearInvoices.filter(inv => inv.details && inv.details.Tuition > 0).map(inv => inv.month);
    const unpaidTuition = allMonths.filter(m => !paidTuitionMonths.includes(m));
    
    const allExams = settingsExams.map(e => e.nameEn || e.name);
    const paidExams = currentYearInvoices.filter(inv => inv.details && inv.details.Exam > 0).map(inv => inv.details.ExamName);
    const unpaidExams = allExams.filter(e => !paidExams.includes(e));

    const hasPaidAdmission = currentYearInvoices.some(inv => inv.details && inv.details.Admission > 0);

    const paidTransportMonths = currentYearInvoices.filter(inv => inv.details && inv.details.Transport > 0).map(inv => inv.month);
    const unpaidTransport = student?.transportActive ? allMonths.filter(m => !paidTransportMonths.includes(m)) : [];

    const paidHostelMonths = currentYearInvoices.filter(inv => inv.details && inv.details.Hostel > 0).map(inv => inv.month);
    const unpaidHostel = student?.hostelActive ? allMonths.filter(m => !paidHostelMonths.includes(m)) : [];

    return {
      tuition: unpaidTuition,
      exam: unpaidExams,
      admission: !hasPaidAdmission,
      transport: unpaidTransport,
      hostel: unpaidHostel,
      libraryDues: studentLibDues
    };
  };

  const fetchDues = async () => {
    if (!dueClass) return toast.error('Please select a class!');
    if (!dueYear) return toast.error('Please enter academic year!');
    if (dueFeeType === 'Exam' && !dueExamName) return toast.error('Please select an exam name!');
    if ((dueFeeType === 'Tuition' || dueFeeType === 'Transport' || dueFeeType === 'Hostel') && !dueMonth) return toast.error('Please select a month!');
    
    setLoadingDue(true);
    setDueStudents([]);
    setHasSearchedDue(false);

    try {
      const q = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', dueClass));
      const qs = await getDocs(q);
      let classStudents = [];
      qs.forEach(doc => classStudents.push({ id: doc.id, ...doc.data() }));

      let unpaid = [];

      if (dueFeeType === 'Library') {
        const libSnap = await getDocs(collection(db, 'schools', schoolId, 'student_library_dues'));
        const unpaidLib = [];
        libSnap.forEach(d => {
          const dat = d.data();
          if (dat.status === 'Unpaid' || dat.status === 'Due') {
            unpaidLib.push({ id: d.id, ...dat });
          }
        });

        classStudents.forEach(st => {
          const duesForSt = unpaidLib.filter(d => 
            (d.studentId && String(d.studentId) === String(st.id)) ||
            (d.studentRegId && String(d.studentRegId) === String(st.aRegId)) ||
            (d.studentRoll && String(d.studentRoll) === String(st.aRoll))
          );
          if (duesForSt.length > 0) {
            const totalDueAmt = duesForSt.reduce((s, d) => s + (Number(d.amount) || 0), 0);
            const titles = duesForSt.map(d => d.bookTitle).join(', ');
            unpaid.push({
              ...st,
              dueDescription: `Book: ${titles}`,
              dueAmount: totalDueAmt
            });
          }
        });
      } else {
        classStudents.forEach(st => {
          let hasPaid = false;
          
          if (dueFeeType === 'Admission') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Admission) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'Tuition') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Tuition) > 0 && inv.month === dueMonth && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'Exam') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Exam) > 0 && inv.details?.ExamName === dueExamName && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'Transport') {
            if (!st.transportActive && !Number(st.transportFare)) {
              hasPaid = true;
            } else {
              hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Transport) > 0 && inv.month === dueMonth && (!inv.year || String(inv.year) === String(dueYear)));
              if (!hasPaid) {
                st.dueDescription = `${st.transportRouteName || 'Route'} (${st.transportPickUpPoint || 'Pickup'})`;
                st.dueAmount = st.transportFare || 0;
              }
            }
          } else if (dueFeeType === 'Hostel') {
            if (!st.hostelActive && !Number(st.hostelTotalMonthly)) {
              hasPaid = true;
            } else {
              hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Hostel) > 0 && inv.month === dueMonth && (!inv.year || String(inv.year) === String(dueYear)));
              if (!hasPaid) {
                st.dueDescription = `${st.hostelBuilding || 'Hostel'} (Room ${st.hostelRoomNo || ''}${st.hostelBedNo ? `, ${st.hostelBedNo}` : ''})`;
                st.dueAmount = st.hostelTotalMonthly || ((Number(st.hostelRent) || 0) + (Number(st.hostelMealFee) || 0));
              }
            }
          } else if (dueFeeType === 'IDCard') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.IDCard) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'FormFee') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.FormFee) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'Certificate') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Certificate) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'Lab') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.Lab) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          } else if (dueFeeType === 'SessionFee') {
            hasPaid = allInvoices.some(inv => inv.studentRegId === st.aRegId && Number(inv.details?.SessionFee) > 0 && (!inv.year || String(inv.year) === String(dueYear)));
          }

          if (!hasPaid) unpaid.push(st);
        });
      }
      
      unpaid.sort((a,b) => (a.aRoll || 0) - (b.aRoll || 0));
      setDueStudents(unpaid);
      setHasSearchedDue(true);
    } catch(e) {
      console.error(e);
      toast.error('Failed to generate due report.');
    }
    setLoadingDue(false);
  };

  const handlePrintDueReport = () => {
    let rows = '';
    dueStudents.forEach((st, idx) => {
      rows += `<tr>
        <td style="text-align: center;">${idx + 1}</td>
        <td style="text-align: center;">${st.aRoll || '-'}</td>
        <td>${st.aNameEn || st.aNameBn}</td>
        <td style="text-align: center;">${st.aRegId}</td>
        <td style="text-align: center;">${st.aSection || '-'}</td>
        ${st.dueDescription ? `<td>${st.dueDescription}</td>` : ''}
        ${st.dueAmount ? `<td style="text-align: right; font-weight: bold;">৳${st.dueAmount}</td>` : ''}
      </tr>`;
    });

    const reportTitle = dueFeeType === 'Tuition' 
      ? `Due Report: Tuition Fee (${dueMonth} ${dueYear})` 
      : dueFeeType === 'Exam' 
        ? `Due Report: Exam Fee (${dueExamName})` 
        : dueFeeType === 'Transport'
          ? `Due Report: Transport Fee (${dueMonth})`
          : dueFeeType === 'Hostel'
            ? `Due Report: Hostel & Boarding Fee (${dueMonth})`
            : dueFeeType === 'Library'
              ? `Due Report: Library Overdue Fine`
              : `Due Report: ${dueFeeType} Fee`;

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
          <h2 style={{ color: 'var(--primary-color)', marginTop: 0 }}>Payment Statement</h2>
          {invoices.length > 0 && (
            <button className={`${styles.btnAction}`} onClick={handlePrintStatement} style={{ background: 'var(--primary-color)' }}>
              🖨️ Print Statement
            </button>
          )}
        </div>
        {!student ? (
          <div style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>⚠️ Please search and select a student above to view statement!</div>
        ) : (
          <div style={{ marginTop: '15px' }}>
            {invoices.length === 0 ? <p>No payment history found.</p> : (
              <div className={styles.tableContainer}>
                <table className="statement-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Invoice ID</th>
                      <th>Month & Fee Breakdown</th>
                      <th>Collected By (Accounts)</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv, idx) => (
                      <tr key={idx}>
                        <td>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>{inv.date}</span>
                        </td>
                        <td>
                          <span className={styles.invBadge}>#{inv.invoiceId}</span>
                        </td>
                        <td>
                          <span style={{ fontWeight: '700', color: '#1e293b' }}>{inv.month} {inv.year}</span>
                          <br/>
                          <small style={{ color: '#64748b', fontSize: '12px' }}>
                            {[
                              inv.details?.Admission > 0 ? 'Admission' : null,
                              inv.details?.Tuition > 0 ? 'Tuition' : null,
                              inv.details?.Exam > 0 ? `Exam (${inv.details?.ExamName || ''})` : null,
                              inv.details?.Lab > 0 ? 'Lab/ICT' : null,
                              inv.details?.IDCard > 0 ? 'ID Card' : null,
                              inv.details?.FormFee > 0 ? 'Form Fee' : null,
                              inv.details?.Certificate > 0 ? 'Certificate' : null,
                              inv.details?.Hostel > 0 ? 'Hostel' : null,
                              inv.details?.Transport > 0 ? 'Transport' : null,
                              inv.details?.Library > 0 ? 'Library' : null,
                              inv.details?.Late > 0 ? 'Late Fine' : null,
                              inv.details?.InventoryDues > 0 ? `Inventory (৳${inv.details.InventoryDues})` : null,
                              inv.details?.SessionFee > 0 ? `Session Fee (৳${inv.details.SessionFee})` : null,
                              inv.details?.Other > 0 ? `Other (${inv.details?.OtherDesc || ''})` : null,
                              (inv.details?.Discount > 0 || inv.discount > 0) ? `Discount (-৳${inv.details?.Discount || inv.discount})` : null
                            ].filter(Boolean).join(', ')}
                          </small>
                        </td>
                        <td>
                          <span className={styles.collectorBadge}>
                            👤 {inv.collectedByName ? `${inv.collectedByName} ${inv.collectedById ? `(ID:${inv.collectedById})` : ''}` : (inv.collectedBy || 'Accounts')}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <span className={styles.amountBadge}>৳ {inv.totalAmount}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.container}>
      {/* Top Search Bar */}
      <div className={styles.searchBar}>
        <div style={{ flex: 2, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input 
            type="text" 
            placeholder="Enter Student ID, Name or Roll..." 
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
                setStudentInvDues([]);
                setStudentLibDues([]);
                setFees(prev => ({ 
                  ...prev, 
                  adm: 0, 
                  admDesc: '',
                  tuition: 0, 
                  tuitionDesc: '',
                  exam: 0, 
                  examName: '',
                  lab: 0, 
                  labDesc: '',
                  hostel: 0, 
                  hostelDesc: '',
                  transport: 0, 
                  transportDesc: '',
                  library: 0, 
                  libraryDesc: '',
                  idCard: 0, 
                  idCardDesc: '',
                  formFee: 0, 
                  formFeeDesc: '',
                  certificate: 0, 
                  certificateDesc: '',
                  late: 0, 
                  lateDesc: '',
                  inventoryDuePay: 0, 
                  inventoryDueDesc: '', 
                  sessionFee: 0,
                  sessionFeeDesc: '',
                  other: 0, 
                  otherDesc: '',
                  discount: 0 
                }));
              }}
              title="Clear search"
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
          <option value="">All Classes</option>
          {settingsClasses.map((c, i) => <option key={i} value={c.name}>{c.name}</option>)}
        </select>
        <button onClick={handleSearch} style={{ flex: 1 }}>{loading ? '🔍 Searching...' : '🔍 Search'}</button>
      </div>

      {/* Student Profile Card */}
      {student && (
        <div className={styles.profileCard}>
          {student.photoUrl ? (
            <img src={student.photoUrl} alt="Profile" />
          ) : (
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>👤</div>
          )}
          <div className={styles.profileInfo}>
            <h3>{student.aNameEn} {student.aNameBn && `(${student.aNameBn})`}</h3>
            <p>Reg ID: <span>{student.aRegId}</span> | Class: <span>{student.aClass}</span> {student.aSection && `(${student.aSection})`} | Roll: <span>{student.aRoll}</span></p>
          </div>
        </div>
      )}

      {/* Transport Service Active Banner */}
      {student && (student.transportActive || Number(student.transportFare) > 0) && (
        <div style={{
          background: 'linear-gradient(135deg, #eff6ff, #dbeafe)',
          border: '1.5px solid #93c5fd',
          borderRadius: '12px',
          padding: '12px 18px',
          marginTop: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '22px' }}>🚌</span>
            <div>
              <div style={{ fontWeight: '800', color: '#1e40af', fontSize: '14px' }}>
                School Transport Service Active
              </div>
              <div style={{ fontSize: '12.5px', color: '#1e3a8a', marginTop: '2px' }}>
                Route: <strong>{student.transportRouteName || 'Assigned Route'}</strong> • Stop: <strong>{student.transportPickUpPoint || 'Designated Stop'}</strong> • Assigned Monthly Fare: <strong>৳{student.transportFare}</strong>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setFees(prev => ({
                ...prev,
                transport: Number(student.transportFare) || 0,
                transportDesc: `${student.transportRouteName || 'Transport'} - ${student.transportPickUpPoint || ''}`.trim()
              }));
              toast.success(`Transport fee ৳${student.transportFare} applied`);
            }}
            style={{
              background: '#2563eb',
              color: 'white',
              border: 'none',
              padding: '6px 14px',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '12.5px',
              cursor: 'pointer'
            }}
          >
            🔄 Apply Transport Fare
          </button>
        </div>
      )}

      {/* Hostel Service Active Banner */}
      {student && (student.hostelActive || Number(student.hostelTotalMonthly) > 0) && (
        <div style={{
          background: 'linear-gradient(135deg, #e0e7ff, #c7d2fe)',
          border: '1.5px solid #818cf8',
          borderRadius: '12px',
          padding: '12px 18px',
          marginTop: '12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '22px' }}>🏢</span>
            <div>
              <div style={{ fontWeight: '800', color: '#312e81', fontSize: '14px' }}>
                Hostel & Boarding Facility Active
              </div>
              <div style={{ fontSize: '12.5px', color: '#3730a3', marginTop: '2px' }}>
                Building & Room: <strong>{student.hostelBuilding || 'Main Hostel'} - Room {student.hostelRoomNo || ''}</strong> {student.hostelBedNo && `(Bed: ${student.hostelBedNo})`} • Monthly Fee: <strong>৳{student.hostelTotalMonthly || ((Number(student.hostelRent)||0) + (Number(student.hostelMealFee)||0))}</strong>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const hFee = Number(student.hostelTotalMonthly) || ((Number(student.hostelRent)||0) + (Number(student.hostelMealFee)||0));
              const hDesc = `${student.hostelBuilding || 'Hostel'} - Room ${student.hostelRoomNo || ''}${student.hostelBedNo ? ` (${student.hostelBedNo})` : ''}`.trim();
              setFees(prev => ({
                ...prev,
                hostel: hFee,
                hostelDesc: hDesc
              }));
              toast.success(`Hostel fee ৳${hFee} applied`);
            }}
            style={{
              background: '#4f46e5',
              color: 'white',
              border: 'none',
              padding: '6px 14px',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '12.5px',
              cursor: 'pointer'
            }}
          >
            🔄 Apply Hostel Fee
          </button>
        </div>
      )}

      {/* Library Fine Alert Banner */}
      {student && studentLibDues.length > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #fdf2f8, #fce7f3)',
          border: '1.5px solid #f472b6',
          borderRadius: '12px',
          padding: '16px 20px',
          marginTop: '15px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 2px 8px rgba(236, 72, 153, 0.08)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '20px' }}>📚</span>
              <h4 style={{ margin: 0, color: '#9d174d', fontSize: '15px', fontWeight: '800' }}>
                Student Pending Library Fines
              </h4>
            </div>
            <div style={{ marginTop: '8px', fontSize: '13px', color: '#831843', lineHeight: '1.6' }}>
              {studentLibDues.map((d) => (
                <div key={d.id} style={{ display: 'inline-block', marginRight: '16px', fontWeight: '600' }}>
                  • <b style={{ color: '#0f172a' }}>{d.bookTitle}</b> — Fine: <b style={{ color: '#dc2626' }}>৳${d.amount}</b> ({d.date || 'Overdue'})
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '11px', color: '#9d174d', fontWeight: '700' }}>Total Fine</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#dc2626' }}>
                ৳ {studentLibDues.reduce((s, d) => s + (Number(d.amount) || 0), 0)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const totalDue = studentLibDues.reduce((s, d) => s + (Number(d.amount) || 0), 0);
                const desc = studentLibDues.map(d => d.bookTitle).join(', ');
                setFees(prev => ({
                  ...prev,
                  library: totalDue,
                  libraryDesc: `Book Fine: ${desc}`
                }));
                toast.success(`Library fine ৳${totalDue} added to fee`);
              }}
              style={{
                background: '#db2777',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '800',
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(219, 39, 119, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              ➕ Add to Fee
            </button>
          </div>
        </div>
      )}

      {/* Inventory Pending Dues Banner */}
      {student && studentInvDues.length > 0 && (
        <div style={{
          background: 'linear-gradient(135deg, #fff7ed, #ffedd5)',
          border: '1.5px solid #fdba74',
          borderRadius: '12px',
          padding: '16px 20px',
          marginTop: '15px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          boxShadow: '0 2px 8px rgba(249, 115, 22, 0.08)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '20px' }}>🛍️</span>
              <h4 style={{ margin: 0, color: '#c2410c', fontSize: '15px', fontWeight: '800' }}>
                Student Pending Bookstore / Inventory Dues
              </h4>
            </div>
            <div style={{ marginTop: '8px', fontSize: '13px', color: '#9a3412', lineHeight: '1.6' }}>
              {studentInvDues.map((d) => (
                <div key={d.id} style={{ display: 'inline-block', marginRight: '16px', fontWeight: '600' }}>
                  • <b style={{ color: '#1e3a8a' }}>{d.itemName}</b> ({d.qty} pcs) — Total: ৳{d.totalPrice} | Paid: ৳{d.paidAmount || 0} | Due: <b style={{ color: '#dc2626' }}>৳{d.dueAmount}</b>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '11px', color: '#9a3412', fontWeight: '700' }}>Total Due</div>
              <div style={{ fontSize: '18px', fontWeight: '900', color: '#dc2626' }}>
                ৳ {studentInvDues.reduce((s, d) => s + (Number(d.dueAmount) || 0), 0)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const totalDue = studentInvDues.reduce((s, d) => s + (Number(d.dueAmount) || 0), 0);
                const desc = studentInvDues.map(d => `${d.itemName} (${d.qty} pcs)`).join(', ');
                setFees(prev => ({
                  ...prev,
                  inventoryDuePay: totalDue,
                  inventoryDueDesc: desc
                }));
                toast.success(`Inventory dues ৳${totalDue} added to fee`);
              }}
              style={{
                background: '#ea580c',
                color: 'white',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '8px',
                fontWeight: '800',
                fontSize: '13px',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(234, 88, 12, 0.25)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              ➕ Add to Fee
            </button>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className={styles.tabNav}>
        <button className={`${styles.tabBtn} ${activeTab === 'feeEntry' ? styles.active : ''}`} onClick={() => setActiveTab('feeEntry')}>Fee Entry</button>
        <button className={`${styles.tabBtn} ${activeTab === 'statement' ? styles.active : ''}`} onClick={() => setActiveTab('statement')}>Statement</button>
        <button className={`${styles.tabBtn} ${activeTab === 'dueReport' ? styles.active : ''}`} onClick={() => setActiveTab('dueReport')}>Due Report</button>
        <button className={`${styles.tabBtn} ${activeTab === 'invoices' ? styles.active : ''}`} onClick={() => setActiveTab('invoices')}>Invoice Print</button>
        <button className={`${styles.tabBtn} ${activeTab === 'report' ? styles.active : ''}`} onClick={() => setActiveTab('report')}>Fee Report</button>
      </div>

      {/* Main Tab Content */}
      <div className={styles.tabContent}>
        {activeTab === 'feeEntry' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ color: 'var(--primary-color)', margin: 0 }}>Collect New Fee & Generate Invoice</h2>
              <span style={{ fontSize: '12px', background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '12px', fontWeight: 'bold' }}>
                Smart Integrated Fee Portal
              </span>
            </div>

            {/* Interactive Fee Sheet Voucher Table (Two Columns: 7 + 7 Heads) */}
            <div className={styles.feeSheetCard}>
              {/* Top Row: Year & Month Select */}
              <div className={styles.feeSheetTop}>
                <div className={styles.feeTopGroup}>
                  <label>Academic Year</label>
                  <input 
                    type="text" 
                    name="year" 
                    value={fees.year} 
                    onChange={handleFeeChange} 
                    placeholder="e.g. 2026" 
                  />
                </div>
                <div className={styles.feeTopGroup}>
                  <label>Select Month</label>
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
              </div>

              {/* Two-Column Fee Heads Grid (7 Heads Left + 7 Heads Right) */}
              <div className={styles.feeTwoColumnsGrid}>
                {/* Column 1: Academic & Regular (7 Heads) */}
                <div className={styles.feeColumnBox}>
                  <div className={styles.feeColumnHeader}>
                    <span>Column 1: Academic & Regular (7 Heads)</span>
                    <span className={styles.feeColumnBadge}>1 - 7</span>
                  </div>
                  <div className={styles.feeColTableWrapper}>
                    <table className={styles.feeColTable}>
                      <thead>
                        <tr>
                          <th style={{ width: '38%' }}>Fee Head</th>
                          <th style={{ width: '24%', textAlign: 'right' }}>Amount (৳)</th>
                          <th style={{ width: '38%' }}>Comment / Options</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* 1. Admission Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🎓</span>
                                <span>Admission Fee</span>
                              </span>
                              {student && settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.admissionFee > 0 && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#e0f2fe', color: '#0369a1' }}
                                  onClick={() => {
                                    const m = settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase());
                                    if (m?.admissionFee) setFees(prev => ({ ...prev, adm: Number(m.admissionFee) }));
                                  }}
                                  title="Apply fixed admission fee"
                                >
                                  Fixed: ৳{settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.admissionFee}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="adm"
                              value={fees.adm}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.adm) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="admDesc"
                              value={fees.admDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Admission remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 2. Tuition Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>📚</span>
                                <span>Tuition Fee</span>
                              </span>
                              {student && settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.tuitionFee > 0 && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#dcfce7', color: '#15803d' }}
                                  onClick={() => autoFillClassFees(student.aClass)}
                                  title="Apply fixed tuition fee"
                                >
                                  Fixed: ৳{settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.tuitionFee}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="tuition"
                              value={fees.tuition}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.tuition) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="tuitionDesc"
                              value={fees.tuitionDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Tuition waiver / remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 3. Exam Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>📝</span>
                                <span>Exam Fee</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="exam"
                              value={fees.exam}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.exam) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <select
                              name="examName"
                              value={fees.examName}
                              onChange={handleFeeChange}
                              className={styles.feeCommentInput}
                              style={{ fontWeight: fees.examName ? '700' : 'normal', color: fees.examName ? '#0f172a' : '#64748b' }}
                            >
                              <option value="">Select Exam Name</option>
                              {settingsExams.map((e, i) => (
                                <option key={i} value={e.nameEn || e.name}>
                                  {e.nameEn || e.name}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>

                        {/* 4. Lab / ICT Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>💻</span>
                                <span>Lab / ICT Fee</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="lab"
                              value={fees.lab}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.lab) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="labDesc"
                              value={fees.labDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Lab / practical details..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 5. Hostel Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🏢</span>
                                <span>Hostel & Boarding</span>
                              </span>
                              {student && (student.hostelActive || Number(student.hostelTotalMonthly) > 0) && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#e0e7ff', color: '#4338ca' }}
                                  onClick={() => {
                                    const hFee = Number(student.hostelTotalMonthly) || ((Number(student.hostelRent)||0) + (Number(student.hostelMealFee)||0));
                                    const hDesc = `${student.hostelBuilding || 'Hostel'} - Room ${student.hostelRoomNo || ''}${student.hostelBedNo ? ` (${student.hostelBedNo})` : ''}`.trim();
                                    setFees(prev => ({ ...prev, hostel: hFee, hostelDesc: hDesc }));
                                  }}
                                  title="Apply assigned hostel fee"
                                >
                                  Auto: ৳{student.hostelTotalMonthly || ((Number(student.hostelRent)||0) + (Number(student.hostelMealFee)||0))}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="hostel"
                              value={fees.hostel}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.hostel) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="hostelDesc"
                              value={fees.hostelDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Room no, meal remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 6. Transport Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🚌</span>
                                <span>Transport Fee</span>
                              </span>
                              {student && (student.transportActive || Number(student.transportFare) > 0) && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#fef3c7', color: '#92400e' }}
                                  onClick={() => setFees(prev => ({ 
                                    ...prev, 
                                    transport: Number(student.transportFare) || 0,
                                    transportDesc: `${student.transportRouteName || 'Transport'} - ${student.transportPickUpPoint || ''}`.trim()
                                  }))}
                                  title="Apply assigned transport fare"
                                >
                                  Auto: ৳{student.transportFare}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="transport"
                              value={fees.transport}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.transport) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="transportDesc"
                              value={fees.transportDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Route / pickup remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 7. Library Fee & Fine */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>📖</span>
                                <span>Library Fee & Fine</span>
                              </span>
                              {studentLibDues.length > 0 && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#fce7f3', color: '#9d174d' }}
                                  onClick={() => {
                                    const totalDue = studentLibDues.reduce((s, d) => s + (Number(d.amount) || 0), 0);
                                    const desc = studentLibDues.map(d => d.bookTitle).join(', ');
                                    setFees(prev => ({
                                      ...prev,
                                      library: totalDue,
                                      libraryDesc: `Book Fine: ${desc}`
                                    }));
                                  }}
                                  title="Add pending library fine"
                                >
                                  Fine: ৳{studentLibDues.reduce((s, d) => s + (Number(d.amount) || 0), 0)}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="library"
                              value={fees.library}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.library) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="libraryDesc"
                              value={fees.libraryDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Book title / fine remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Column 2: Ancillary & Additional (7 Heads) */}
                <div className={styles.feeColumnBox}>
                  <div className={styles.feeColumnHeader}>
                    <span>Column 2: Ancillary & Additional (7 Heads)</span>
                    <span className={styles.feeColumnBadge}>8 - 14</span>
                  </div>
                  <div className={styles.feeColTableWrapper}>
                    <table className={styles.feeColTable}>
                      <thead>
                        <tr>
                          <th style={{ width: '38%' }}>Fee Head</th>
                          <th style={{ width: '24%', textAlign: 'right' }}>Amount (৳)</th>
                          <th style={{ width: '38%' }}>Comment / Options</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* 8. ID Card Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🪪</span>
                                <span>ID Card Fee</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="idCard"
                              value={fees.idCard}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.idCard) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="idCardDesc"
                              value={fees.idCardDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="New card / reissue..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 9. Form & Prospectus Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>📑</span>
                                <span>Form / Prospectus</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="formFee"
                              value={fees.formFee}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.formFee) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="formFeeDesc"
                              value={fees.formFeeDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Form / admission kit..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 10. Certificate Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>📜</span>
                                <span>Certificate / Doc</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="certificate"
                              value={fees.certificate}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.certificate) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="certificateDesc"
                              value={fees.certificateDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Testimonial / certificate..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 11. Late Fine */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>⏰</span>
                                <span>Late Fine / Delay</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="late"
                              value={fees.late}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.late) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="lateDesc"
                              value={fees.lateDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Delay reason / fine remarks..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 12. Inventory / Bookstore Due */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🛍️</span>
                                <span>Bookstore / Inventory</span>
                              </span>
                              {studentInvDues.length > 0 && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#ffedd5', color: '#c2410c' }}
                                  onClick={() => {
                                    const totalDue = studentInvDues.reduce((s, d) => s + (Number(d.dueAmount) || 0), 0);
                                    const desc = studentInvDues.map(d => `${d.itemName} (${d.qty} pcs)`).join(', ');
                                    setFees(prev => ({
                                      ...prev,
                                      inventoryDuePay: totalDue,
                                      inventoryDueDesc: desc
                                    }));
                                  }}
                                  title="Add pending bookstore bill"
                                >
                                  Due: ৳{studentInvDues.reduce((s, d) => s + (Number(d.dueAmount) || 0), 0)}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="inventoryDuePay"
                              value={fees.inventoryDuePay}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.inventoryDuePay) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="inventoryDueDesc"
                              value={fees.inventoryDueDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Item / memo details..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 13. Session Fee / Annual Charge */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>🏛️</span>
                                <span>Session / Annual Fee</span>
                              </span>
                              {student && (settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.sessionFee > 0 || settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.annualFee > 0) && (
                                <button
                                  type="button"
                                  className={styles.presetPill}
                                  style={{ background: '#e0e7ff', color: '#3730a3' }}
                                  onClick={() => {
                                    const m = settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase());
                                    const sFee = Number(m?.sessionFee || m?.annualFee) || 0;
                                    if (sFee > 0) setFees(prev => ({ ...prev, sessionFee: sFee }));
                                  }}
                                  title="Apply fixed session / annual fee"
                                >
                                  Fixed: ৳{settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.sessionFee || settingsClasses.find(c => c.name?.trim().toLowerCase() === student.aClass?.trim().toLowerCase())?.annualFee}
                                </button>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="sessionFee"
                              value={fees.sessionFee}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.sessionFee) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="sessionFeeDesc"
                              value={fees.sessionFeeDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Session / development note..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>

                        {/* 14. Other Fee */}
                        <tr>
                          <td>
                            <div className={styles.feeHeadName}>
                              <span className={styles.feeHeadTitle}>
                                <span>➕</span>
                                <span>Other / Misc Fee</span>
                              </span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input
                              type="number"
                              name="other"
                              value={fees.other}
                              onChange={handleFeeChange}
                              placeholder="0"
                              className={`${styles.feeAmountInput} ${Number(fees.other) > 0 ? styles.feeAmountActive : ''}`}
                            />
                          </td>
                          <td>
                            <input
                              type="text"
                              name="otherDesc"
                              value={fees.otherDesc || ''}
                              onChange={handleFeeChange}
                              placeholder="Other fee details / memo..."
                              className={styles.feeCommentInput}
                            />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Bottom Settlement Section */}
              <div className={styles.feeSettlementCard}>
                <div className={styles.settlementGrid}>
                  <div className={styles.feeTopGroup}>
                    <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Special Discount / Waiver (৳)</span>
                      {Number(fees.discount) > 0 && (
                        <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: '800' }}>
                          - ৳{fees.discount} Discount Applied
                        </span>
                      )}
                    </label>
                    <input 
                      type="number" 
                      name="discount" 
                      value={fees.discount} 
                      onChange={handleFeeChange} 
                      placeholder="0"
                      style={{
                        borderColor: Number(fees.discount) > 0 ? '#ef4444' : undefined,
                        background: Number(fees.discount) > 0 ? '#fef2f2' : '#ffffff',
                        fontWeight: Number(fees.discount) > 0 ? 'bold' : 'normal',
                        color: Number(fees.discount) > 0 ? '#dc2626' : undefined
                      }}
                    />
                  </div>

                  <div className={styles.feeTopGroup}>
                    <label>Deposit Fund / Account</label>
                    <select name="fund" value={fees.fund} onChange={handleFeeChange}>
                      {Object.keys(funds).map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                </div>

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px',
                  background: '#ffffff',
                  padding: '16px 22px',
                  borderRadius: '12px',
                  border: '2px solid #a7f3d0',
                  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.08)'
                }}>
                  <div>
                    <div style={{ fontSize: '12.5px', color: '#047857', fontWeight: '700', textTransform: 'uppercase' }}>
                      Gross Total: ৳{(
                        Number(fees.adm||0) +
                        Number(fees.tuition||0) +
                        Number(fees.exam||0) +
                        Number(fees.lab||0) +
                        Number(fees.hostel||0) +
                        Number(fees.transport||0) +
                        Number(fees.library||0) +
                        Number(fees.idCard||0) +
                        Number(fees.formFee||0) +
                        Number(fees.certificate||0) +
                        Number(fees.late||0) +
                        Number(fees.inventoryDuePay||0) +
                        Number(fees.sessionFee||0) +
                        Number(fees.other||0)
                      )} {Number(fees.discount) > 0 && <span style={{ color: '#dc2626' }}>(Discount: -৳{fees.discount})</span>}
                    </div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#047857', marginTop: '2px' }}>
                      Net Payable Total: ৳ {total}
                    </div>
                  </div>
                  <button 
                    className={styles.btnAction} 
                    style={{ 
                      background: 'linear-gradient(135deg, #10b981, #059669)', 
                      color: 'white', 
                      padding: '13px 34px', 
                      fontSize: '16px', 
                      fontWeight: '800', 
                      borderRadius: '10px', 
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }} 
                    onClick={handleSaveFee} 
                    disabled={loading}
                  >
                    {loading ? '⏳ Processing...' : '💾 Submit & Generate Invoice'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'statement' && renderStatement()}
        
        {activeTab === 'dueReport' && (
          <div className="print-section">
            {student && (
              <div className="no-print" style={{ marginBottom: '30px', padding: '15px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                <h3 style={{ margin: '0 0 10px 0', color: 'var(--accent-red)' }}>Personal Due Summary: {student.aNameEn || student.aNameBn}</h3>
                <p style={{ lineHeight: '1.6' }}>
                  <strong>Tuition Due Months:</strong> {calculateDues().tuition.join(', ') || 'No dues'}<br/>
                  <strong>Exam Due:</strong> {calculateDues().exam.join(', ') || 'No dues'}<br/>
                  <strong>Admission Due:</strong> {calculateDues().admission ? 'Yes' : 'No'}<br/>
                  {student?.transportActive && (
                    <>
                      <strong>Transport Due Months:</strong> {calculateDues().transport.join(', ') || 'No dues'}<br/>
                    </>
                  )}
                  {student?.hostelActive && (
                    <>
                      <strong>Hostel Due Months:</strong> {calculateDues().hostel.join(', ') || 'No dues'}<br/>
                    </>
                  )}
                  {calculateDues().libraryDues?.length > 0 && (
                    <>
                      <strong style={{ color: '#dc2626' }}>Library Fine Due:</strong> ৳{calculateDues().libraryDues.reduce((s, d) => s + (Number(d.amount) || 0), 0)} ({calculateDues().libraryDues.map(d => d.bookTitle).join(', ')})<br/>
                    </>
                  )}
                </p>
                {(calculateDues().tuition.length > 0 || calculateDues().exam.length > 0 || calculateDues().admission || (calculateDues().transport && calculateDues().transport.length > 0) || (calculateDues().hostel && calculateDues().hostel.length > 0) || (calculateDues().libraryDues && calculateDues().libraryDues.length > 0)) && (
                  <button className={`${styles.btnAction}`} style={{ background: 'var(--accent-orange)', marginTop: '10px' }} onClick={async () => {
                    if (!student.aMobile) return toast.error("Student has no mobile number recorded!");
                    let dueItems = [];
                    if (calculateDues().tuition.length > 0) dueItems.push(`Tuition: ${calculateDues().tuition.join(', ')}`);
                    if (calculateDues().hostel?.length > 0) dueItems.push(`Hostel: ${calculateDues().hostel.join(', ')}`);
                    if (calculateDues().transport?.length > 0) dueItems.push(`Transport: ${calculateDues().transport.join(', ')}`);
                    const dueAmtStr = dueItems.join(' | ');
                    const msg = `Dear ${student.aNameEn || student.aNameBn}, you have pending dues. ${dueAmtStr}. Please settle at your earliest convenience.`;
                    const res = await sendSMS(schoolId, student.aMobile, msg);
                    toast.success(res.message || "SMS notification sent!");
                  }}>
                    Send SMS to {student.aNameEn || student.aNameBn}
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

              <input 
                type="text" 
                value={dueYear} 
                onChange={e => setDueYear(e.target.value)} 
                placeholder="Academic Year (e.g. 2026)" 
                style={{ width: '130px', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: 'bold' }} 
                title="Academic Year"
              />
              
              <select value={dueFeeType} onChange={e => setDueFeeType(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1.5px solid #cbd5e1' }}>
                <option value="Tuition">Tuition Fee Due</option>
                <option value="Hostel">Hostel Fee Due</option>
                <option value="Transport">Transport Fee Due</option>
                <option value="Exam">Exam Fee Due</option>
                <option value="Admission">Admission Fee Due</option>
                <option value="IDCard">ID Card Fee Due</option>
                <option value="FormFee">Form Fee Due</option>
                <option value="Certificate">Certificate Fee Due</option>
                <option value="Lab">Lab / ICT Fee Due</option>
                <option value="SessionFee">Session / Annual Fee Due</option>
                <option value="Library">Library Fine Due</option>
              </select>

              {(dueFeeType === 'Tuition' || dueFeeType === 'Transport' || dueFeeType === 'Hostel') && (
                <select value={dueMonth} onChange={e => setDueMonth(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1.5px solid #cbd5e1' }}>
                  <option value="">Select Month</option>
                  {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              )}

              {dueFeeType === 'Exam' && (
                <select value={dueExamName} onChange={e => setDueExamName(e.target.value)} style={{ flex: 1, minWidth: '150px', padding: '10px', borderRadius: '8px', border: '1.5px solid #cbd5e1' }}>
                  <option value="">Select Exam</option>
                  {settingsExams.map((e, i) => <option key={i} value={e.nameEn || e.name}>{e.nameEn || e.name}</option>)}
                </select>
              )}

              <button onClick={fetchDues} style={{ padding: '10px 22px', background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '800', boxShadow: '0 2px 8px rgba(37,99,235,0.25)' }}>
                {loadingDue ? '⏳ Searching...' : '🔍 Check Dues'}
              </button>
            </div>

            {hasSearchedDue && dueStudents.length > 0 && (
              <div style={{ marginTop: '22px' }}>
                <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h3 style={{ color: '#dc2626', margin: 0, fontWeight: '800' }}>Due Student List ({dueStudents.length} Students)</h3>
                  <button className={`${styles.btnSms}`} onClick={async () => {
                    if (!window.confirm(`Send SMS notifications to ${dueStudents.length} students?`)) return;
                    let sent = 0;
                    for (let st of dueStudents) {
                      if (st.aMobile) {
                        const msg = `Dear ${st.aNameEn || st.aNameBn}, you have pending ${dueFeeType} fee. Please settle it as soon as possible.`;
                        const res = await sendSMS(schoolId, st.aMobile, msg);
                        if(res.success) sent++;
                      }
                    }
                    toast.success(`Successfully sent SMS to ${sent} students.`);
                  }}>
                    📨 Send SMS to All
                  </button>
                </div>
                <div className={styles.tableContainer}>
                  <table className="statement-table">
                    <thead>
                      <tr>
                        <th style={{ width: '80px' }}>Roll</th>
                        <th>Name</th>
                        <th>Reg ID</th>
                        <th>Section</th>
                        {(dueFeeType === 'Transport' || dueFeeType === 'Library' || dueFeeType === 'Hostel') && <th>Due Details</th>}
                        {(dueFeeType === 'Transport' || dueFeeType === 'Library' || dueFeeType === 'Hostel') && <th style={{ textAlign: 'right' }}>Amount (৳)</th>}
                        <th className="no-print" style={{ textAlign: 'center', width: '130px' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dueStudents.map(st => (
                        <tr key={st.id}>
                          <td style={{ fontWeight: '800', color: '#0f172a' }}>#{st.aRoll}</td>
                          <td>
                            <span style={{ fontWeight: '700', color: '#1e293b' }}>${st.aNameEn || st.aNameBn}</span>
                            {st.aNameBn && st.aNameEn && <div style={{ fontSize: '11.5px', color: '#64748b' }}>${st.aNameBn}</div>}
                          </td>
                          <td>
                            <span className={styles.invBadge}>{st.aRegId}</span>
                          </td>
                          <td>
                            <span style={{ background: '#f1f5f9', padding: '3px 8px', borderRadius: '4px', fontWeight: '600' }}>{st.aSection || '-'}</span>
                          </td>
                          {(dueFeeType === 'Transport' || dueFeeType === 'Library' || dueFeeType === 'Hostel') && <td>{st.dueDescription || '-'}</td>}
                          {(dueFeeType === 'Transport' || dueFeeType === 'Library' || dueFeeType === 'Hostel') && <td style={{ textAlign: 'right', fontWeight: '800', color: '#dc2626', fontSize: '14px' }}>৳ {st.dueAmount || 0}</td>}
                          <td className="no-print" style={{ textAlign: 'center' }}>
                            <button className={styles.btnSms} style={{ padding: '5px 12px', fontSize: '12px' }} onClick={async () => {
                              if (!st.aMobile) return toast.error("No mobile number recorded for this student!");
                              const msg = `Dear ${st.aNameEn || st.aNameBn}, you have pending ${dueFeeType} fee. Please settle it as soon as possible.`;
                              const res = await sendSMS(schoolId, st.aMobile, msg);
                              toast.success(res.message || "SMS sent!");
                            }}>
                              ✉️ SMS
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            
            {hasSearchedDue && dueStudents.length === 0 && !loadingDue && (
              <div style={{ marginTop: '20px', padding: '16px 20px', background: '#dcfce7', color: '#166534', borderRadius: '12px', fontWeight: '800', border: '1.5px solid #86efac' }}>
                ✅ All students in this class have cleared this fee. No pending dues found!
              </div>
            )}
          </div>
        )}

        {activeTab === 'invoices' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h2 style={{ color: 'var(--primary-color)', margin: 0 }}>Invoice History & Reprint</h2>
            </div>
            {!student ? (
              <div style={{ color: 'var(--text-secondary)' }}>⚠️ Please search and select a student above to view invoices!</div>
            ) : (
              <div>
                {invoices.length === 0 ? <p>No invoice history found.</p> : (
                  <div className={styles.tableContainer}>
                    <table className="statement-table">
                      <thead>
                        <tr>
                          <th>Invoice ID</th>
                          <th>Date</th>
                          <th>Month & Year</th>
                          <th style={{ textAlign: 'right' }}>Amount</th>
                          <th style={{ textAlign: 'center' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {invoices.map((inv, idx) => (
                          <tr key={idx}>
                            <td>
                              <span className={styles.invBadge}>#{inv.invoiceId}</span>
                            </td>
                            <td>
                              <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>{inv.date}</span>
                            </td>
                            <td>
                              <span style={{ fontWeight: '700', color: '#1e293b' }}>{inv.month} {inv.year}</span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span className={styles.amountBadge}>৳ {inv.totalAmount}</span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                                <button 
                                  className={styles.btnAction} 
                                  style={{ padding: '6px 14px', fontSize: '12px', background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }} 
                                  onClick={() => handlePrintInvoice(inv, 'en')}
                                >
                                  🖨️ English Voucher
                                </button>
                                <button 
                                  className={styles.btnAction} 
                                  style={{ padding: '6px 14px', fontSize: '12px', background: 'linear-gradient(135deg, #10b981, #059669)' }} 
                                  onClick={() => handlePrintInvoice(inv, 'bn')}
                                >
                                  🖨️ Bengali Voucher
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'report' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <h2 style={{ color: 'var(--primary-color)', margin: 0 }}>Fee Collection Summary & Head Breakdown</h2>
            </div>
            <div className={styles.dashboardGrid}>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #059669, #047857)' }}>
                <div className={styles.bcTitle}>Admission Fee</div>
                <div className={styles.bcAmount}>৳ {reportAdm.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)' }}>
                <div className={styles.bcTitle}>Tuition Fee</div>
                <div className={styles.bcAmount}>৳ {reportTui.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #d97706, #b45309)' }}>
                <div className={styles.bcTitle}>Exam Fee</div>
                <div className={styles.bcAmount}>৳ {reportExam.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #4f46e5, #3730a3)' }}>
                <div className={styles.bcTitle}>Hostel Fee</div>
                <div className={styles.bcAmount}>৳ {reportHostel.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #0284c7, #0369a1)' }}>
                <div className={styles.bcTitle}>Transport Fee</div>
                <div className={styles.bcAmount}>৳ {reportTransport.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #db2777, #9d174d)' }}>
                <div className={styles.bcTitle}>Library Fee</div>
                <div className={styles.bcAmount}>৳ {reportLib.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #0d9488, #0f766e)' }}>
                <div className={styles.bcTitle}>Lab / ICT Fee</div>
                <div className={styles.bcAmount}>৳ {reportLab.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #7c3aed, #5b21b6)' }}>
                <div className={styles.bcTitle}>ID Card & Certificate</div>
                <div className={styles.bcAmount}>৳ {(reportIdCard + reportCert).toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #475569, #334155)' }}>
                <div className={styles.bcTitle}>Session / Annual Fee</div>
                <div className={styles.bcAmount}>৳ {reportSession.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #ea580c, #c2410c)' }}>
                <div className={styles.bcTitle}>Other Fees</div>
                <div className={styles.bcAmount}>৳ {reportOther.toLocaleString('en-IN')}</div>
              </div>
              <div className={styles.balanceCard} style={{ background: 'linear-gradient(135deg, #0f172a, #1e293b)' }}>
                <div className={styles.bcTitle}>Total Collected</div>
                <div className={styles.bcAmount}>৳ {grandTotal.toLocaleString('en-IN')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InvoiceFeeCollection;
