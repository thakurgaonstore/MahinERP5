import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  orderBy 
} from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import { toast } from 'react-hot-toast';
import { 
  MdPostAdd, 
  MdSearch, 
  MdPrint, 
  MdFileDownload, 
  MdSettings, 
  MdPersonAdd, 
  MdDelete, 
  MdEdit, 
  MdClose, 
  MdCheckCircle, 
  MdSchool, 
  MdOutlineReceiptLong, 
  MdDateRange, 
  MdFilterAlt, 
  MdOutlineAttachMoney, 
  MdBarChart,
  MdFormatListBulleted,
  MdNavigateBefore,
  MdNavigateNext,
  MdArchive,
  MdWarning,
  MdCheck
} from 'react-icons/md';

import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { syncTransactionToAccounts } from '../utils/accountsSync';
import styles from './AdmissionFormSales.module.css';

// Helper: Convert number to Bengali words
function numberToBanglaWords(num) {
  const n = parseInt(num, 10);
  if (isNaN(n) || n === 0) return 'শূন্য টাকা মাত্র';

  const units = ['', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়'];
  const teens = ['দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ'];
  const tens = ['', '', 'বিশ', 'ত্রিশ', 'চল্লিশ', 'পঞ্চাশ', 'ষাট', 'সত্তর', 'আশি', 'নব্বই'];

  function convertHundreds(val) {
    let str = '';
    if (val >= 100) {
      const h = Math.floor(val / 100);
      str += (h === 1 ? 'একশত ' : (units[h] ? units[h] + 'শত ' : 'শত '));
      val %= 100;
    }
    if (val >= 20) {
      str += tens[Math.floor(val / 10)] + ' ';
      val %= 10;
    } else if (val >= 10) {
      str += teens[val - 10] + ' ';
      val = 0;
    }
    if (val > 0) {
      str += units[val] + ' ';
    }
    return str.trim();
  }

  let words = '';
  let rem = n;

  if (rem >= 10000000) {
    const crore = Math.floor(rem / 10000000);
    words += convertHundreds(crore) + ' কোটি ';
    rem %= 10000000;
  }
  if (rem >= 100000) {
    const lakh = Math.floor(rem / 100000);
    words += convertHundreds(lakh) + ' লক্ষ ';
    rem %= 100000;
  }
  if (rem >= 1000) {
    const thousand = Math.floor(rem / 1000);
    words += convertHundreds(thousand) + ' হাজার ';
    rem %= 1000;
  }
  if (rem > 0) {
    words += convertHundreds(rem);
  }

  return `কথায়: ${words.trim()} টাকা মাত্র`;
}

const AdmissionFormSales = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const navigate = useNavigate();

  // Core Data States
  const [sales, setSales] = useState([]);
  const [archivedSummaries, setArchivedSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'analytics'

  // Settings & Context
  const [schoolInfo, setSchoolInfo] = useState({});
  const [academicYears, setAcademicYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [classesList, setClassesList] = useState([]);
  const [config, setConfig] = useState({
    defaultFormPrice: 200,
    examNoticeText: 'পূরণকৃত ভর্তি ফরমের সাথে শিক্ষার্থীর জন্ম নিবন্ধন সনদ ও ২ কপি ছবি জমা দেওয়ার শেষ তারিখ ও ভর্তি পরীক্ষার সময়সূচী অফিস নোটিশ বোর্ডে জানানো হবে।',
    prefix: 'AF'
  });

  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClass, setFilterClass] = useState('all');
  const [filterDateRange, setFilterDateRange] = useState('all'); // 'all', 'today', 'this_week', 'this_month'

  // Pagination States (Default 30 per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(30);

  // Selection / Checkbox States (For flexible export & bulk operations)
  const [selectedIds, setSelectedIds] = useState([]);

  // Modal States
  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [archiveTargetYear, setArchiveTargetYear] = useState('');
  const [archiveConfirmedCheckbox, setArchiveConfirmedCheckbox] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const [activeReceiptSale, setActiveReceiptSale] = useState(null);
  const [receiptQrDataUrl, setReceiptQrDataUrl] = useState('');
  const [receiptLayout, setReceiptLayout] = useState('dual'); // 'dual' | 'single'
  const [editingSale, setEditingSale] = useState(null);

  // Form State
  const initialFormState = {
    formNo: '',
    academicYear: '',
    applicantName: '',
    applicantNameBn: '',
    fatherName: '',
    motherName: '',
    mobile: '',
    desiredClass: '',
    desiredSection: '',
    gender: 'ছাত্র (Male)',
    formFee: 200,
    paymentMethod: 'Cash',
    collectedBy: userProfile?.name || userProfile?.email || 'অফিস ক্যাশিয়ার',
    saleDate: new Date().toISOString().split('T')[0],
    examDate: '',
    remarks: '',
    syncToAccounts: true
  };
  const [formData, setFormData] = useState(initialFormState);
  const [submitting, setSubmitting] = useState(false);

  // Fetch School Settings, Config, Sales and Archived Summaries
  useEffect(() => {
    if (!schoolId) return;

    const fetchData = async () => {
      try {
        setLoading(true);

        // Safe extract helper for strings from academic years and classes (handles both string and object shapes)
        const extractItemString = (val) => {
          if (!val) return '';
          if (typeof val === 'string' || typeof val === 'number') return String(val).trim();
          if (typeof val === 'object') {
            return String(val.name || val.className || val.class || val.year || val.title || '').trim();
          }
          return String(val).trim();
        };

        // 1. Fetch Academic Settings from settings/academic (Master source for Academic Years & Classes)
        let loadedAcademicYears = [];
        let activeCurrentYear = '';
        let loadedClasses = [];

        try {
          const acadDocRef = doc(db, 'schools', schoolId, 'settings', 'academic');
          const acadSnap = await getDoc(acadDocRef);
          if (acadSnap.exists()) {
            const acadData = acadSnap.data() || {};
            if (Array.isArray(acadData.academicYears) && acadData.academicYears.length > 0) {
              loadedAcademicYears = acadData.academicYears.map(extractItemString).filter(Boolean);
            }
            if (acadData.currentYear) {
              activeCurrentYear = extractItemString(acadData.currentYear);
            }
            if (Array.isArray(acadData.classes) && acadData.classes.length > 0) {
              loadedClasses = acadData.classes.map(extractItemString).filter(Boolean);
            }
          }
        } catch (acadErr) {
          console.warn("Could not load settings/academic:", acadErr);
        }

        // 2. Fetch Complete School Information (settings/global, settings/website, and Root Doc)
        let mergedSchoolInfo = {};

        // A. Primary School Settings (settings/global - contains addressBn, addressEn, phone, logo)
        try {
          const globalRef = doc(db, 'schools', schoolId, 'settings', 'global');
          const globalSnap = await getDoc(globalRef);
          if (globalSnap.exists()) {
            mergedSchoolInfo = { ...globalSnap.data() };
          }
        } catch (gErr) {
          console.warn("Could not load settings/global:", gErr);
        }

        // B. Website Settings (settings/website - contains topAddress, topPhone)
        try {
          const websiteRef = doc(db, 'schools', schoolId, 'settings', 'website');
          const websiteSnap = await getDoc(websiteRef);
          if (websiteSnap.exists()) {
            const wData = websiteSnap.data() || {};
            mergedSchoolInfo = {
              addressBn: wData.topAddress || wData.contactAddress || '',
              address: wData.topAddress || wData.contactAddress || '',
              phone: wData.topPhone || wData.phone || '',
              ...mergedSchoolInfo
            };
          }
        } catch (wErr) {
          console.warn("Could not load settings/website:", wErr);
        }

        // C. Root School Doc
        try {
          const schoolDocRef = doc(db, 'schools', schoolId);
          const schoolSnap = await getDoc(schoolDocRef);
          if (schoolSnap.exists()) {
            const sData = schoolSnap.data() || {};
            mergedSchoolInfo = {
              ...sData,
              ...mergedSchoolInfo,
              addressBn: mergedSchoolInfo.addressBn || sData.addressBn || sData.address || sData.addressEn || '',
              address: mergedSchoolInfo.address || sData.address || sData.addressBn || sData.addressEn || '',
              phone: mergedSchoolInfo.phone || sData.phone || sData.whatsappNumber || '',
              logoUrl: mergedSchoolInfo.logoUrl || sData.logoUrl || ''
            };

            if (loadedClasses.length === 0 && Array.isArray(sData.classes) && sData.classes.length > 0) {
              loadedClasses = sData.classes.map(extractItemString).filter(Boolean);
            }

            if (loadedAcademicYears.length === 0 && Array.isArray(sData.academicYears) && sData.academicYears.length > 0) {
              loadedAcademicYears = sData.academicYears.map(extractItemString).filter(Boolean);
            }

            if (!activeCurrentYear && sData.academicYear) {
              activeCurrentYear = extractItemString(sData.academicYear);
            }
          }
        } catch (sErr) {
          console.warn("Could not load schoolDocRef:", sErr);
        }

        setSchoolInfo(mergedSchoolInfo);

        // Apply classes (unique clean strings)
        loadedClasses = [...new Set(loadedClasses.filter(Boolean))];
        if (loadedClasses.length > 0) {
          setClassesList(loadedClasses);
        } else {
          setClassesList(['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10']);
        }

        // Apply Academic Years (unique clean strings)
        loadedAcademicYears = [...new Set(loadedAcademicYears.filter(Boolean))];
        if (loadedAcademicYears.length === 0) {
          const fallbackYr = activeCurrentYear || new Date().getFullYear().toString();
          loadedAcademicYears = [fallbackYr];
        }

        setAcademicYears(loadedAcademicYears);

        // Determine default selected year: Prefer current active year, or first in list
        const defaultYear = (activeCurrentYear && loadedAcademicYears.includes(activeCurrentYear))
          ? activeCurrentYear
          : loadedAcademicYears[0];

        setSelectedYear(defaultYear);
        setFormData(prev => ({
          ...prev,
          academicYear: defaultYear,
          desiredClass: loadedClasses[0] || 'Play'
        }));

        // 3. Fetch Form Sales Config
        const configRef = doc(db, 'schools', schoolId, 'settings', 'form_sales_config');
        const configSnap = await getDoc(configRef);
        if (configSnap.exists()) {
          const cData = configSnap.data();
          setConfig(prev => ({ ...prev, ...cData }));
        }

        // 4. Fetch Active Admission Form Sales
        const salesRef = collection(db, 'schools', schoolId, 'admission_forms');
        const qSales = query(salesRef, orderBy('createdAt', 'desc'));
        const salesSnap = await getDocs(qSales);
        const loadedSales = salesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        setSales(loadedSales);

        // 5. Fetch Archived Summaries (Permanent Year Summaries)
        try {
          const summariesRef = collection(db, 'schools', schoolId, 'admission_form_summaries');
          const summariesSnap = await getDocs(summariesRef);
          const loadedSummaries = summariesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          setArchivedSummaries(loadedSummaries);
        } catch (sumErr) {
          console.warn("Summaries fetch fallback:", sumErr);
        }

      } catch (err) {
        console.error("Error loading admission form sales:", err);
        toast.error("তথ্য লোড করতে সমস্যা হয়েছে");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [schoolId]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [selectedYear, filterClass, filterDateRange, searchQuery, itemsPerPage]);

  // Filter Sales based on Selected Year, Class, Date Range, and Search
  const filteredSales = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date();

    return sales.filter(item => {
      // 1. Year Filter
      if (selectedYear !== 'all' && String(item.academicYear) !== String(selectedYear)) {
        return false;
      }

      // 2. Class Filter
      if (filterClass !== 'all' && item.desiredClass !== filterClass) {
        return false;
      }

      // 3. Date Range Filter
      if (filterDateRange === 'today' && item.saleDate !== todayStr) {
        return false;
      }
      if (filterDateRange === 'this_week') {
        const itemDate = new Date(item.saleDate);
        const diffDays = (now - itemDate) / (1000 * 3600 * 24);
        if (diffDays > 7 || diffDays < 0) return false;
      }
      if (filterDateRange === 'this_month') {
        if (!item.saleDate || !item.saleDate.startsWith(todayStr.slice(0, 7))) {
          return false;
        }
      }

      // 4. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const fNo = (item.formNo || '').toLowerCase();
        const aName = (item.applicantName || '').toLowerCase();
        const aNameBn = (item.applicantNameBn || '').toLowerCase();
        const fName = (item.fatherName || '').toLowerCase();
        const mob = (item.mobile || '').toLowerCase();
        const dClass = (item.desiredClass || '').toLowerCase();

        return (
          fNo.includes(q) ||
          aName.includes(q) ||
          aNameBn.includes(q) ||
          fName.includes(q) ||
          mob.includes(q) ||
          dClass.includes(q)
        );
      }

      return true;
    });
  }, [sales, selectedYear, filterClass, filterDateRange, searchQuery]);

  // Pagination Slicing (Default: 30 items per page)
  const totalPages = Math.ceil(filteredSales.length / (itemsPerPage || 30)) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredSales.length);
  const displayedSales = useMemo(() => {
    return filteredSales.slice(startIndex, endIndex);
  }, [filteredSales, startIndex, endIndex]);

  // Statistics Calculations (Merges Active Sales and Archived Summaries)
  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const currentYearItems = sales.filter(s => selectedYear === 'all' || String(s.academicYear) === String(selectedYear));

    let totalSold = currentYearItems.length;
    let totalRevenue = currentYearItems.reduce((acc, curr) => acc + (Number(curr.formFee) || 0), 0);

    // If selectedYear is archived with 0 active sales, or if 'all' is selected, include archived summaries
    if (selectedYear === 'all') {
      archivedSummaries.forEach(sum => {
        // Only add if not already present in active sales
        const hasActive = sales.some(s => String(s.academicYear) === String(sum.academicYear));
        if (!hasActive) {
          totalSold += (Number(sum.totalSold) || 0);
          totalRevenue += (Number(sum.totalRevenue) || 0);
        }
      });
    } else {
      const matchArchived = archivedSummaries.find(sum => String(sum.academicYear) === String(selectedYear));
      if (matchArchived && currentYearItems.length === 0) {
        totalSold = Number(matchArchived.totalSold) || 0;
        totalRevenue = Number(matchArchived.totalRevenue) || 0;
      }
    }
    
    const todayItems = currentYearItems.filter(s => s.saleDate === todayStr);
    const todayCount = todayItems.length;
    const todayRevenue = todayItems.reduce((acc, curr) => acc + (Number(curr.formFee) || 0), 0);

    // Class with highest demand
    const classCountMap = {};
    currentYearItems.forEach(item => {
      const c = item.desiredClass || 'Unassigned';
      classCountMap[c] = (classCountMap[c] || 0) + 1;
    });

    let topClass = 'N/A';
    let maxCount = 0;
    Object.entries(classCountMap).forEach(([className, count]) => {
      if (count > maxCount) {
        maxCount = count;
        topClass = `${className} (${count}টি)`;
      }
    });

    return {
      totalSold,
      totalRevenue,
      todayCount,
      todayRevenue,
      topClass
    };
  }, [sales, archivedSummaries, selectedYear]);

  // Year-wise Comparative Summary (Combines Active Sales & Archived Summaries Forever)
  const yearlyAnalytics = useMemo(() => {
    const map = {};

    // 1. Process Active Sales
    sales.forEach(sale => {
      const yr = String(sale.academicYear || 'Unknown');
      if (!map[yr]) {
        map[yr] = {
          year: yr,
          count: 0,
          totalRevenue: 0,
          classes: {},
          lastDate: sale.saleDate,
          isArchived: false,
          activeCount: 0
        };
      }
      map[yr].count += 1;
      map[yr].activeCount += 1;
      map[yr].totalRevenue += Number(sale.formFee) || 0;
      const c = sale.desiredClass || 'N/A';
      map[yr].classes[c] = (map[yr].classes[c] || 0) + 1;
      if (sale.saleDate && sale.saleDate > (map[yr].lastDate || '')) {
        map[yr].lastDate = sale.saleDate;
      }
    });

    // 2. Process Archived Summaries (Persistent data)
    archivedSummaries.forEach(sum => {
      const yr = String(sum.academicYear);
      if (!map[yr]) {
        map[yr] = {
          year: yr,
          count: Number(sum.totalSold) || 0,
          activeCount: 0,
          totalRevenue: Number(sum.totalRevenue) || 0,
          classes: sum.classesBreakdown || {},
          lastDate: sum.lastSaleDate || sum.archivedAt?.split('T')[0] || 'সংরক্ষিত',
          isArchived: true,
          archivedAt: sum.archivedAt,
          archivedBy: sum.archivedBy
        };
      } else {
        // If year has both active and archived
        map[yr].isArchived = true;
        map[yr].archivedAt = sum.archivedAt;
        map[yr].archivedBy = sum.archivedBy;
      }
    });

    return Object.values(map).sort((a, b) => b.year.localeCompare(a.year));
  }, [sales, archivedSummaries]);

  // Auto-generate Form Number
  const generateNextFormNo = (year) => {
    const yr = year || selectedYear;
    const yearSales = sales.filter(s => String(s.academicYear) === String(yr));
    const nextSeq = yearSales.length + 1;
    const pfx = config.prefix || 'AF';
    return `${pfx}-${yr}-${String(nextSeq).padStart(4, '0')}`;
  };

  // Open New Sale Modal
  const handleOpenNewSaleModal = () => {
    setEditingSale(null);
    const activeYr = (selectedYear && selectedYear !== 'all') 
      ? selectedYear 
      : (academicYears[0] || new Date().getFullYear().toString());

    setFormData({
      ...initialFormState,
      academicYear: activeYr,
      formNo: generateNextFormNo(activeYr),
      formFee: config.defaultFormPrice || 200,
      desiredClass: classesList[0] || 'Play',
      collectedBy: userProfile?.name || userProfile?.email || 'অফিস ক্যাশিয়ার',
      examDate: config.examNoticeText || ''
    });
    setIsSaleModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditSaleModal = (sale) => {
    setEditingSale(sale);
    const fallbackYr = (selectedYear && selectedYear !== 'all') 
      ? selectedYear 
      : (academicYears[0] || new Date().getFullYear().toString());

    setFormData({
      formNo: sale.formNo || '',
      academicYear: sale.academicYear || fallbackYr,
      applicantName: sale.applicantName || '',
      applicantNameBn: sale.applicantNameBn || '',
      fatherName: sale.fatherName || '',
      motherName: sale.motherName || '',
      mobile: sale.mobile || '',
      desiredClass: sale.desiredClass || classesList[0] || 'Play',
      desiredSection: sale.desiredSection || '',
      gender: sale.gender || 'ছাত্র (Male)',
      formFee: Number(sale.formFee) || 200,
      paymentMethod: sale.paymentMethod || 'Cash',
      collectedBy: sale.collectedBy || userProfile?.name || 'অফিস ক্যাশিয়ার',
      saleDate: sale.saleDate || new Date().toISOString().split('T')[0],
      examDate: sale.examDate || '',
      remarks: sale.remarks || '',
      syncToAccounts: false
    });
    setIsSaleModalOpen(true);
  };

  // Save Sale (New or Edit)
  const handleSaveSale = async (e, autoPrint = false) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!formData.formNo.trim()) {
      toast.error("ফর্ম নং প্রদান করুন!");
      return;
    }
    if (!formData.applicantName.trim()) {
      toast.error("শিক্ষার্থীর নাম প্রদান করুন!");
      return;
    }
    if (!formData.mobile.trim()) {
      toast.error("মোবাইল নম্বর প্রদান করুন!");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        formNo: formData.formNo.trim(),
        academicYear: formData.academicYear,
        applicantName: formData.applicantName.trim(),
        applicantNameBn: formData.applicantNameBn.trim(),
        fatherName: formData.fatherName.trim(),
        motherName: formData.motherName.trim(),
        mobile: formData.mobile.trim(),
        desiredClass: formData.desiredClass,
        desiredSection: formData.desiredSection,
        gender: formData.gender,
        formFee: Number(formData.formFee) || 0,
        paymentMethod: formData.paymentMethod,
        collectedBy: formData.collectedBy,
        saleDate: formData.saleDate,
        examDate: formData.examDate,
        remarks: formData.remarks,
        status: 'Sold',
        updatedAt: new Date().toISOString()
      };

      let savedRecord = null;

      if (editingSale && editingSale.id) {
        // Update existing record
        await updateDoc(doc(db, 'schools', schoolId, 'admission_forms', editingSale.id), payload);
        savedRecord = { id: editingSale.id, ...payload };
        setSales(prev => prev.map(s => (s.id === editingSale.id ? savedRecord : s)));
        toast.success("ফর্ম বিক্রয় তথ্য সফলভাবে আপডেট হয়েছে!");
      } else {
        // Create new record
        payload.createdAt = new Date().toISOString();
        const docRef = await addDoc(collection(db, 'schools', schoolId, 'admission_forms'), payload);
        savedRecord = { id: docRef.id, ...payload };
        setSales(prev => [savedRecord, ...prev]);

        // Sync to unified Accounts if requested
        if (formData.syncToAccounts && payload.formFee > 0) {
          try {
            await syncTransactionToAccounts(db, schoolId, {
              type: 'Income',
              category: 'ভর্তি ফর্ম বিক্রয় (Admission Form Sale)',
              amount: payload.formFee,
              fund: payload.paymentMethod === 'bKash' ? 'bKash' : 'Cash Counter',
              desc: `ভর্তি ফর্ম #${payload.formNo} - ${payload.applicantName} (${payload.desiredClass})`,
              ref: payload.formNo,
              entryBy: payload.collectedBy,
              date: payload.saleDate
            });
          } catch (syncErr) {
            console.warn("Accounts sync failed:", syncErr);
          }
        }

        toast.success(`ভর্তি ফর্ম #${payload.formNo} বিক্রয় রেকর্ড সংরক্ষিত হয়েছে!`);
      }

      setIsSaleModalOpen(false);

      if (autoPrint && savedRecord) {
        handleOpenReceipt(savedRecord);
      }
    } catch (err) {
      console.error("Save sale error:", err);
      toast.error("রেকর্ড সংরক্ষণ করতে ব্যর্থ হয়েছে!");
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Single Sale
  const handleDeleteSale = async (id, formNo) => {
    if (!window.confirm(`আপনি কি নিশ্চিত যে ভর্তি ফর্ম #${formNo} এর রেকর্ডটি ডিলিট করতে চান?`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'admission_forms', id));
      setSales(prev => prev.filter(s => s.id !== id));
      setSelectedIds(prev => prev.filter(x => x !== id));
      toast.success("রেকর্ড ডিলিট সম্পন্ন হয়েছে");
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("ডিলিট করতে সমস্যা হয়েছে");
    }
  };

  // Bulk Delete Selected Sales
  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`⚠️ আপনি কি নিশ্চিত যে নির্বাচিত ${selectedIds.length}টি ভর্তি ফর্মের রেকর্ড স্থায়ীভাবে ডিলিট করতে চান?`)) {
      return;
    }

    try {
      setLoading(true);
      for (const id of selectedIds) {
        await deleteDoc(doc(db, 'schools', schoolId, 'admission_forms', id));
      }
      setSales(prev => prev.filter(s => !selectedIds.includes(s.id)));
      setSelectedIds([]);
      toast.success(`${selectedIds.length}টি রেকর্ড সফলভাবে ডিলিট করা হয়েছে!`);
    } catch (err) {
      console.error("Bulk delete error:", err);
      toast.error("রেকর্ড ডিলিট করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  };

  // Toggle selection for displayed page
  const isAllDisplayedSelected = displayedSales.length > 0 && displayedSales.every(s => selectedIds.includes(s.id));

  const handleToggleSelectAll = () => {
    if (isAllDisplayedSelected) {
      const displayedIdsSet = new Set(displayedSales.map(s => s.id));
      setSelectedIds(prev => prev.filter(id => !displayedIdsSet.has(id)));
    } else {
      const displayedIds = displayedSales.map(s => s.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...displayedIds])));
    }
  };

  const handleToggleSelectRow = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    setSelectedIds(filteredSales.map(s => s.id));
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  // Save Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'form_sales_config'), config, { merge: true });
      toast.success("ডিফল্ট সেটিংস সংরক্ষিত হয়েছে!");
      setIsSettingsModalOpen(false);
    } catch (err) {
      toast.error("সেটিংস সংরক্ষণ করতে ব্যর্থ হয়েছে!");
    }
  };

  // Open Receipt Modal & Generate QR Code
  const handleOpenReceipt = async (sale) => {
    setActiveReceiptSale(sale);
    setIsReceiptModalOpen(true);

    try {
      const qrPayload = JSON.stringify({
        school: schoolInfo.schoolNameEn || 'MahinERP School',
        formNo: sale.formNo,
        applicant: sale.applicantName,
        class: sale.desiredClass,
        amount: sale.formFee,
        date: sale.saleDate,
        verified: true
      });
      const dataUrl = await QRCode.toDataURL(qrPayload, { width: 100, margin: 1 });
      setReceiptQrDataUrl(dataUrl);
    } catch (qrErr) {
      console.error("QR Code error:", qrErr);
    }
  };

  // Convert applicant to enrolled student
  const handleConvertToStudent = (sale) => {
    navigate('/dashboard/students', {
      state: {
        prefillStudent: {
          formNo: sale.formNo,
          applicantName: sale.applicantName,
          applicantNameBn: sale.applicantNameBn || '',
          fatherName: sale.fatherName || '',
          mobile: sale.mobile || '',
          desiredClass: sale.desiredClass || '',
          gender: sale.gender ? (sale.gender.includes('ছাত্রী') ? 'Female' : 'Male') : '',
          academicYear: sale.academicYear || selectedYear
        }
      }
    });
  };

  // Excel Export: Flexible (All filtered items OR only selected rows)
  const handleExportExcel = (onlySelected = false) => {
    let itemsToExport = filteredSales;

    if (onlySelected && selectedIds.length > 0) {
      itemsToExport = filteredSales.filter(s => selectedIds.includes(s.id));
    }

    if (itemsToExport.length === 0) {
      toast.error("এক্সপোর্ট করার মতো কোনো ডাটা পাওয়া যায়নি!");
      return;
    }

    const exportData = itemsToExport.map((s, idx) => ({
      'ক্রমিক': idx + 1,
      'ফর্ম নং': s.formNo,
      'শিক্ষাবর্ষ': s.academicYear,
      'তারিখ': s.saleDate,
      'শিক্ষার্থীর নাম (En)': s.applicantName,
      'শিক্ষার্থীর নাম (Bn)': s.applicantNameBn || '',
      'অভিভাবক / পিতা': s.fatherName,
      'মোবাইল নম্বর': s.mobile,
      'ভর্তিচ্ছু শ্রেণি': s.desiredClass,
      'শাখা/গ্রুপ': s.desiredSection || '',
      'লিঙ্গ': s.gender,
      'ফর্ম ফি (টাকা)': s.formFee,
      'পেমেন্ট মেথড': s.paymentMethod,
      'আদায়কারী': s.collectedBy,
      'স্ট্যাটাস': s.status,
      'মন্তব্য': s.remarks || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);
    XLSX.utils.book_append_sheet(wb, ws, "AdmissionForms");
    const fileName = onlySelected 
      ? `Admission_Forms_Selected_${selectedIds.length}_items_${Date.now()}.xlsx`
      : `Admission_Forms_${selectedYear}_${Date.now()}.xlsx`;

    XLSX.writeFile(wb, fileName);
    toast.success(`এক্সেল ফাইল সফলভাবে ডাউনলোড হয়েছে (${itemsToExport.length}টি রেকর্ড)!`);
  };

  // =========================================================================
  // REQUIREMENT 2: YEAR-END ARCHIVE & PERSISTENT SUMMARY LOGIC
  // =========================================================================
  const handleOpenArchiveModal = (year) => {
    setArchiveTargetYear(year);
    setArchiveConfirmedCheckbox(false);
    setIsArchiveModalOpen(true);
  };

  const handleExecuteArchiveAndClear = async () => {
    if (!archiveTargetYear) return;
    if (!archiveConfirmedCheckbox) {
      toast.error("অনুগ্রহ করে নিশ্চিতকরণ চেকবক্সে টিক দিন!");
      return;
    }

    const targetYearSales = sales.filter(s => String(s.academicYear) === String(archiveTargetYear));
    if (targetYearSales.length === 0) {
      toast.error(`এই শিক্ষাবর্ষে (${archiveTargetYear}) কোনো সক্রিয় বিস্তারিত রেকর্ড নেই!`);
      return;
    }

    try {
      setArchiving(true);

      // 1. Calculate permanent annual summary
      const totalSold = targetYearSales.length;
      const totalRevenue = targetYearSales.reduce((acc, curr) => acc + (Number(curr.formFee) || 0), 0);
      const classesBreakdown = {};
      const paymentMethodsBreakdown = {};
      let firstSaleDate = targetYearSales[0]?.saleDate || '';
      let lastSaleDate = targetYearSales[0]?.saleDate || '';

      targetYearSales.forEach(s => {
        const c = s.desiredClass || 'Unassigned';
        classesBreakdown[c] = (classesBreakdown[c] || 0) + 1;

        const pm = s.paymentMethod || 'Cash';
        paymentMethodsBreakdown[pm] = (paymentMethodsBreakdown[pm] || 0) + 1;

        if (s.saleDate) {
          if (!firstSaleDate || s.saleDate < firstSaleDate) firstSaleDate = s.saleDate;
          if (!lastSaleDate || s.saleDate > lastSaleDate) lastSaleDate = s.saleDate;
        }
      });

      const summaryPayload = {
        academicYear: archiveTargetYear,
        totalSold,
        totalRevenue,
        classesBreakdown,
        paymentMethodsBreakdown,
        firstSaleDate,
        lastSaleDate,
        archivedAt: new Date().toISOString(),
        archivedBy: userProfile?.name || userProfile?.email || 'Admin',
        isArchived: true
      };

      // 2. Persist permanent summary to admission_form_summaries
      await setDoc(
        doc(db, 'schools', schoolId, 'admission_form_summaries', String(archiveTargetYear)),
        summaryPayload,
        { merge: true }
      );

      // 3. Delete individual sales docs from admission_forms to clear database
      for (const sale of targetYearSales) {
        await deleteDoc(doc(db, 'schools', schoolId, 'admission_forms', sale.id));
      }

      // 4. Update local states
      setSales(prev => prev.filter(s => String(s.academicYear) !== String(archiveTargetYear)));
      setArchivedSummaries(prev => {
        const filtered = prev.filter(sum => String(sum.academicYear) !== String(archiveTargetYear));
        return [...filtered, { id: String(archiveTargetYear), ...summaryPayload }];
      });
      setSelectedIds([]);
      setIsArchiveModalOpen(false);

      toast.success(`${archiveTargetYear} সেশনের সকল বিস্তারিত ডাটা মুছে ডাটাবেস খালি করা হয়েছে এবং সারাংশ আজীবনের জন্য সংরক্ষিত হয়েছে!`, { duration: 6000 });
    } catch (err) {
      console.error("Archive error:", err);
      toast.error("সেশন আর্কাইভ ও ডাটাবেস খালি করতে সমস্যা হয়েছে");
    } finally {
      setArchiving(false);
    }
  };

  // =========================================================================
  // REQUIREMENT 1: BULLETPROOF A4 DUAL-COPY SINGLE-PAGE PRINT ENGINE
  // =========================================================================
  const handlePrintSlip = () => {
    if (!activeReceiptSale) return;
    executePrint(activeReceiptSale, receiptLayout);
  };

  const executePrint = (sale, layout = 'dual') => {
    const schoolTitle = schoolInfo.schoolNameBn || schoolInfo.schoolName || schoolInfo.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান';
    const schoolSub = schoolInfo.schoolNameEn || '';
    const schoolAddr = schoolInfo.addressBn || schoolInfo.address || schoolInfo.addressEn || schoolInfo.topAddress || schoolInfo.contactAddress || userProfile?.schoolAddress || '';
    const schoolPhone = schoolInfo.phone || schoolInfo.topPhone || schoolInfo.whatsappNumber || '';
    const logoSrc = schoolInfo.logoUrl || '/logo-icon.png';
    const inWords = numberToBanglaWords(sale.formFee);
    const examNotice = sale.examDate || config.examNoticeText || 'পূরণকৃত ভর্তি ফরমের সাথে শিক্ষার্থীর জন্ম নিবন্ধন সনদ ও ২ কপি ছবি জমা দেওয়ার শেষ তারিখ ও ভর্তি পরীক্ষার সময়সূচী অফিস নোটিশ বোর্ডে জানানো হবে।';

    // Renders one slip. In dual mode, styling is kept ultra-compact so BOTH slips fit on 1 single sheet of A4
    const renderSlipHTML = (copyType, isDual = true) => `
      <div class="slip ${isDual ? 'slip-dual' : 'slip-single'}">
        <div class="header">
          <div class="brand">
            <img src="${logoSrc}" alt="Logo" class="logo" />
            <div>
              <h2 class="school-title">${schoolTitle}</h2>
              ${schoolSub ? `<h4 class="school-sub">${schoolSub}</h4>` : ''}
              ${(schoolAddr || schoolPhone) ? `<div class="school-addr">${schoolAddr}${schoolAddr && schoolPhone ? ' | ' : ''}${schoolPhone ? 'হেল্পলাইন: ' + schoolPhone : ''}</div>` : ''}
            </div>
          </div>
          <div class="copy-badge">${copyType}</div>
        </div>

        <div class="banner">ভর্তি ফরম বিক্রয় রসিদ (ADMISSION FORM SALE INVOICE)</div>

        <div class="meta-grid">
          <div class="meta-item">
            <span class="meta-label">ফরম নং (Form No)</span>
            <span class="meta-val">${sale.formNo}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">শিক্ষাবর্ষ (Session)</span>
            <span class="meta-val">${sale.academicYear}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">বিক্রয়ের তারিখ</span>
            <span class="meta-val">${sale.saleDate}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">পেমেন্ট মাধ্যম</span>
            <span class="meta-val">${sale.paymentMethod} (PAID)</span>
          </div>
        </div>

        <table class="info-table">
          <tbody>
            <tr>
              <td class="info-label">শিক্ষার্থীর নাম:</td>
              <td class="info-val"><strong>${sale.applicantName}</strong> ${sale.applicantNameBn ? `(${sale.applicantNameBn})` : ''}</td>
              <td class="info-label">ভর্তিচ্ছু শ্রেণি:</td>
              <td class="info-val"><strong>${sale.desiredClass}</strong> ${sale.desiredSection ? `(${sale.desiredSection})` : ''}</td>
            </tr>
            <tr>
              <td class="info-label">পিতা / অভিভাবক:</td>
              <td class="info-val">${sale.fatherName}</td>
              <td class="info-label">মোবাইল নম্বর:</td>
              <td class="info-val"><strong>${sale.mobile}</strong></td>
            </tr>
            <tr>
              <td class="info-label">লিঙ্গ (Gender):</td>
              <td class="info-val">${sale.gender || 'N/A'}</td>
              <td class="info-label">আদায়কারী স্টাফ:</td>
              <td class="info-val">${sale.collectedBy || 'Admin'}</td>
            </tr>
          </tbody>
        </table>

        <table class="fee-table">
          <thead>
            <tr>
              <th style="width:35px; text-align:center;">ক্র.</th>
              <th>বিবরণ (Description)</th>
              <th style="width:55px; text-align:center;">পরিমাণ</th>
              <th style="width:75px; text-align:right;">দর (টাকা)</th>
              <th style="width:85px; text-align:right;">মোট টাকা</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="text-align:center;">১</td>
              <td>
                <strong>ভর্তি ফরম ও তথ্য নির্দেশিকা ফি (Admission Form & Prospectus Fee)</strong>
                <div class="desc-sub">শিক্ষাবর্ষ: ${sale.academicYear} | শ্রেণি: ${sale.desiredClass}</div>
              </td>
              <td style="text-align:center;">১টি</td>
              <td style="text-align:right;">৳ ${sale.formFee}</td>
              <td style="text-align:right; font-weight:700;">৳ ${sale.formFee}</td>
            </tr>
            <tr class="total-row">
              <td colspan="4" style="text-align:right;">সর্বমোট আদায়কৃত অর্থ (Net Paid):</td>
              <td style="text-align:right; color:#047857;">৳ ${sale.formFee}</td>
            </tr>
          </tbody>
        </table>

        <div class="in-words">${inWords}</div>

        <div class="notice">
          📌 <strong>জরুরি নির্দেশনা:</strong> ${examNotice}
        </div>

        <div class="footer">
          <div class="sign-box">
            <div class="sign-line"></div>
            <div class="sign-title">অভিভাবকের স্বাক্ষর</div>
          </div>

          <div class="qr-wrap">
            ${receiptQrDataUrl ? `<img src="${receiptQrDataUrl}" alt="QR" class="qr-img" />` : ''}
            <div class="qr-text">
              স্ক্যান করে যাচাই করুন<br />MahinERP Verified
            </div>
          </div>

          <div class="sign-box">
            <div class="sign-line"></div>
            <div class="sign-title">আদায়কারীর স্বাক্ষর</div>
          </div>

          <div class="sign-box">
            <div class="sign-line"></div>
            <div class="sign-title">অধ্যক্ষ / প্রধান শিক্ষক</div>
          </div>
        </div>
      </div>
    `;

    let bodyContent = '';
    let printStyles = '';

    if (layout === 'dual') {
      bodyContent = `
        <div class="dual-sheet-container">
          ${renderSlipHTML('STUDENT / APPLICANT COPY', true)}
          <div class="cut-line">
            <span>✂️ কাঁচি দিয়ে এখান থেকে কেটে নিন (Cut along the line)</span>
          </div>
          ${renderSlipHTML('OFFICE / SCHOOL COPY', true)}
        </div>
      `;

      printStyles = `
        @page {
          size: A4 portrait;
          margin: 4.5mm 7mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        html, body {
          margin: 0;
          padding: 0;
          height: 100%;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
        }
        .dual-sheet-container {
          height: 284mm;
          max-height: 284mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          overflow: hidden;
          box-sizing: border-box;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .slip-dual {
          height: 136mm;
          max-height: 136mm;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          box-sizing: border-box;
          border: 1.5px solid #0f172a;
          border-radius: 6px;
          padding: 6px 12px;
          margin: 0;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1.5px solid #0f172a;
          padding-bottom: 3px;
          margin-bottom: 3px;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .logo {
          width: 38px;
          height: 38px;
          object-fit: contain;
          border-radius: 4px;
        }
        .school-title {
          font-size: 14.5px;
          font-weight: 800;
          color: #0f172a;
          margin: 0;
          line-height: 1.15;
        }
        .school-sub {
          font-size: 10px;
          font-weight: 600;
          color: #334155;
          margin: 1px 0 0 0;
        }
        .school-addr {
          font-size: 8.5px;
          color: #64748b;
          margin-top: 1px;
        }
        .copy-badge {
          background: #0f172a;
          color: #ffffff;
          padding: 2.5px 8px;
          border-radius: 4px;
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          white-space: nowrap;
        }
        .banner {
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          padding: 2.5px 4px;
          text-align: center;
          font-size: 10.5px;
          font-weight: 800;
          color: #1e3a8a;
          border-radius: 4px;
          margin-bottom: 3px;
          text-transform: uppercase;
          letter-spacing: 0.25px;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 4px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          padding: 3px 8px;
          border-radius: 4px;
          margin-bottom: 3px;
        }
        .meta-item {
          display: flex;
          flex-direction: column;
        }
        .meta-label {
          font-size: 8px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
        }
        .meta-val {
          font-size: 10px;
          font-weight: 700;
          color: #0f172a;
        }
        .info-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 3px;
          font-size: 9.5px;
        }
        .info-table td {
          border: 1px solid #cbd5e1;
          padding: 2.5px 6px;
        }
        .info-label {
          background: #f8fafc;
          font-weight: 700;
          color: #334155;
          width: 22%;
        }
        .info-val {
          font-weight: 600;
          color: #0f172a;
          width: 28%;
        }
        .fee-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 3px;
          font-size: 9.5px;
        }
        .fee-table th {
          background: #0f172a;
          color: #ffffff;
          padding: 3px 6px;
          text-align: left;
          font-size: 9px;
        }
        .fee-table td {
          border: 1px solid #cbd5e1;
          padding: 2.5px 6px;
        }
        .desc-sub {
          font-size: 8.5px;
          color: #64748b;
        }
        .total-row {
          background: #f8fafc;
          font-weight: 800;
          font-size: 10.5px;
        }
        .in-words {
          background: #eff6ff;
          border-left: 3px solid #2563eb;
          padding: 2.5px 6px;
          font-size: 9px;
          font-weight: 700;
          color: #1e3a8a;
          margin-bottom: 3px;
          border-radius: 2px;
        }
        .notice {
          background: #fefce8;
          border: 1px dashed #ca8a04;
          padding: 2.5px 6px;
          font-size: 8.5px;
          color: #854d0e;
          border-radius: 3px;
          margin-bottom: 3px;
          line-height: 1.25;
        }
        .footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 3px;
          padding-top: 2px;
        }
        .sign-box {
          text-align: center;
          min-width: 95px;
        }
        .sign-line {
          border-top: 1px solid #0f172a;
          margin-bottom: 2px;
        }
        .sign-title {
          font-size: 8px;
          font-weight: 700;
          color: #334155;
        }
        .qr-wrap {
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .qr-img {
          width: 30px;
          height: 30px;
        }
        .qr-text {
          font-size: 8px;
          color: #64748b;
          line-height: 1.15;
        }
        .cut-line {
          height: 7mm;
          display: flex;
          align-items: center;
          justify-content: center;
          border-top: 1.5px dashed #64748b;
          position: relative;
          margin: 0;
        }
        .cut-line span {
          position: relative;
          top: -9px;
          background: #ffffff;
          padding: 0 10px;
          font-size: 8.5px;
          color: #475569;
          font-weight: 700;
          letter-spacing: 0.3px;
        }
      `;
    } else {
      // Single Copy Layout
      bodyContent = renderSlipHTML('ORIGINAL RECEIPT', false);
      printStyles = `
        @page {
          size: A4 portrait;
          margin: 10mm 12mm;
        }
        * {
          box-sizing: border-box;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          margin: 0;
          padding: 0;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          color: #0f172a;
          background: #ffffff;
        }
        .slip-single {
          border: 1.5px solid #0f172a;
          border-radius: 8px;
          padding: 16px 20px;
          page-break-inside: avoid;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2px solid #0f172a;
          padding-bottom: 8px;
          margin-bottom: 8px;
        }
        .brand {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .logo {
          width: 48px;
          height: 48px;
          object-fit: contain;
          border-radius: 6px;
        }
        .school-title {
          font-size: 18px;
          font-weight: 800;
          color: #0f172a;
          margin: 0;
        }
        .school-sub {
          font-size: 11.5px;
          font-weight: 600;
          color: #334155;
          margin: 2px 0 0 0;
        }
        .school-addr {
          font-size: 10.5px;
          color: #64748b;
          margin-top: 2px;
        }
        .copy-badge {
          background: #0f172a;
          color: #ffffff;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 10.5px;
          font-weight: 800;
        }
        .banner {
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          padding: 5px;
          text-align: center;
          font-size: 12.5px;
          font-weight: 800;
          color: #1e3a8a;
          border-radius: 4px;
          margin-bottom: 8px;
        }
        .meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          padding: 6px 10px;
          border-radius: 6px;
          margin-bottom: 8px;
        }
        .meta-label {
          font-size: 9px;
          font-weight: 700;
          color: #64748b;
        }
        .meta-val {
          font-size: 12px;
          font-weight: 700;
          color: #0f172a;
        }
        .info-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 8px;
          font-size: 11.5px;
        }
        .info-table td {
          border: 1px solid #cbd5e1;
          padding: 5px 8px;
        }
        .info-label {
          background: #f8fafc;
          font-weight: 700;
          color: #334155;
          width: 25%;
        }
        .info-val {
          font-weight: 600;
          color: #0f172a;
          width: 25%;
        }
        .fee-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 6px;
          font-size: 11.5px;
        }
        .fee-table th {
          background: #0f172a;
          color: #ffffff;
          padding: 6px 8px;
          text-align: left;
          font-size: 11px;
        }
        .fee-table td {
          border: 1px solid #cbd5e1;
          padding: 6px 8px;
        }
        .desc-sub {
          font-size: 10px;
          color: #64748b;
        }
        .total-row {
          background: #f8fafc;
          font-weight: 800;
          font-size: 13px;
        }
        .in-words {
          background: #eff6ff;
          border-left: 3px solid #2563eb;
          padding: 5px 8px;
          font-size: 11px;
          font-weight: 700;
          color: #1e3a8a;
          margin-bottom: 6px;
          border-radius: 4px;
        }
        .notice {
          background: #fefce8;
          border: 1px dashed #ca8a04;
          padding: 5px 8px;
          font-size: 10px;
          color: #854d0e;
          border-radius: 4px;
          margin-bottom: 10px;
        }
        .footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 14px;
        }
        .sign-box {
          text-align: center;
          min-width: 110px;
        }
        .sign-line {
          border-top: 1px solid #0f172a;
          margin-bottom: 2px;
        }
        .sign-title {
          font-size: 10px;
          font-weight: 700;
          color: #334155;
        }
        .qr-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .qr-img {
          width: 40px;
          height: 40px;
        }
        .qr-text {
          font-size: 9px;
          color: #64748b;
          line-height: 1.2;
        }
      `;
    }

    const fullHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>ভর্তি ফরম বিক্রয় রসিদ #${sale.formNo}</title>
  <style>
    ${printStyles}
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;

    try {
      let frame = document.getElementById('admission_print_iframe');
      if (frame) frame.remove();

      frame = document.createElement('iframe');
      frame.id = 'admission_print_iframe';
      frame.style.position = 'fixed';
      frame.style.right = '0';
      frame.style.bottom = '0';
      frame.style.width = '0';
      frame.style.height = '0';
      frame.style.border = '0';
      frame.style.opacity = '0';
      document.body.appendChild(frame);

      const frameDoc = frame.contentWindow.document;
      frameDoc.open();
      frameDoc.write(fullHTML);
      frameDoc.close();

      setTimeout(() => {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      }, 350);
    } catch (err) {
      console.warn("Iframe print fallback:", err);
      const w = window.open('', '_blank');
      if (w) {
        w.document.open();
        w.document.write(fullHTML);
        w.document.close();
        w.focus();
        setTimeout(() => { w.print(); }, 350);
      }
    }
  };

  // Reusable Single Printable Slip for Modal Preview
  const renderSingleSlipPreview = (sale, copyType = 'STUDENT COPY') => {
    if (!sale) return null;

    const schoolTitle = schoolInfo.schoolNameBn || schoolInfo.schoolName || schoolInfo.schoolNameEn || userProfile?.schoolName || 'শিক্ষা প্রতিষ্ঠান';
    const schoolSub = schoolInfo.schoolNameEn || '';
    const schoolAddr = schoolInfo.addressBn || schoolInfo.address || schoolInfo.addressEn || schoolInfo.topAddress || schoolInfo.contactAddress || userProfile?.schoolAddress || '';
    const schoolPhone = schoolInfo.phone || schoolInfo.topPhone || schoolInfo.whatsappNumber || '';
    const logoSrc = schoolInfo.logoUrl || '/logo-icon.png';

    return (
      <div className={styles.receiptSlipPaper}>
        {/* Slip Header */}
        <div className={styles.receiptHeader}>
          <div className={styles.schoolBrand}>
            <img src={logoSrc} alt="School Logo" className={styles.schoolLogoImg} />
            <div className={styles.schoolNames}>
              <h2>{schoolTitle}</h2>
              {schoolSub && <h4>{schoolSub}</h4>}
              {(schoolAddr || schoolPhone) && (
                <div className={styles.schoolAddress}>
                  {schoolAddr}{schoolAddr && schoolPhone ? ' | ' : ''}{schoolPhone && `হেল্পলাইন: ${schoolPhone}`}
                </div>
              )}
            </div>
          </div>
          <div className={styles.copyBadge}>
            {copyType}
          </div>
        </div>

        {/* Banner Title */}
        <div className={styles.receiptTitleBanner}>
          ভর্তি ফরম বিক্রয় রসিদ (ADMISSION FORM SALE INVOICE)
        </div>

        {/* Meta Info Row */}
        <div className={styles.receiptMetaGrid}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>ফরম নং (Form No)</span>
            <span className={styles.metaVal}>{sale.formNo}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>শিক্ষাবর্ষ (Session)</span>
            <span className={styles.metaVal}>{sale.academicYear}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>বিক্রয়ের তারিখ</span>
            <span className={styles.metaVal}>{sale.saleDate}</span>
          </div>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>পেমেন্ট মাধ্যম</span>
            <span className={styles.metaVal}>{sale.paymentMethod} (PAID)</span>
          </div>
        </div>

        {/* Applicant Details */}
        <table className={styles.studentInfoTable}>
          <tbody>
            <tr>
              <td className={styles.infoLabelCol}>শিক্ষার্থীর নাম:</td>
              <td className={styles.infoValCol}>
                <strong>{sale.applicantName}</strong> {sale.applicantNameBn && `(${sale.applicantNameBn})`}
              </td>
              <td className={styles.infoLabelCol}>ভর্তিচ্ছু শ্রেণি:</td>
              <td className={styles.infoValCol}>
                <strong>{sale.desiredClass}</strong> {sale.desiredSection && `(শাখা: ${sale.desiredSection})`}
              </td>
            </tr>
            <tr>
              <td className={styles.infoLabelCol}>পিতা / অভিভাবক:</td>
              <td className={styles.infoValCol}>{sale.fatherName}</td>
              <td className={styles.infoLabelCol}>মোবাইল নম্বর:</td>
              <td className={styles.infoValCol}><strong>{sale.mobile}</strong></td>
            </tr>
            <tr>
              <td className={styles.infoLabelCol}>লিঙ্গ (Gender):</td>
              <td className={styles.infoValCol}>{sale.gender || 'N/A'}</td>
              <td className={styles.infoLabelCol}>আদায়কারী স্টাফ:</td>
              <td className={styles.infoValCol}>{sale.collectedBy}</td>
            </tr>
          </tbody>
        </table>

        {/* Fee Details Table */}
        <table className={styles.itemsTable}>
          <thead>
            <tr>
              <th style={{ width: '40px', textAlign: 'center' }}>ক্র.</th>
              <th>বিবরণ (Description)</th>
              <th style={{ width: '80px', textAlign: 'center' }}>পরিমাণ</th>
              <th style={{ width: '100px', textAlign: 'right' }}>দর (টাকা)</th>
              <th style={{ width: '110px', textAlign: 'right' }}>মোট টাকা</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ textAlign: 'center' }}>১</td>
              <td>
                <strong>ভর্তি ফরম ও তথ্য নির্দেশিকা ফি (Admission Form & Prospectus Fee)</strong>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  শিক্ষাবর্ষ: {sale.academicYear} | শ্রেণি: {sale.desiredClass}
                </div>
              </td>
              <td style={{ textAlign: 'center' }}>১টি</td>
              <td style={{ textAlign: 'right' }}>৳ {sale.formFee}</td>
              <td style={{ textAlign: 'right', fontWeight: '700' }}>৳ {sale.formFee}</td>
            </tr>
            <tr style={{ background: '#f8fafc', fontWeight: '800' }}>
              <td colSpan="4" style={{ textAlign: 'right' }}>সর্বমোট আদায়কৃত অর্থ (Net Paid):</td>
              <td style={{ textAlign: 'right', color: '#047857', fontSize: '14px' }}>৳ {sale.formFee}</td>
            </tr>
          </tbody>
        </table>

        {/* Words and Notice */}
        <div className={styles.inWordsBox}>
          {numberToBanglaWords(sale.formFee)}
        </div>

        <div className={styles.noticeBox}>
          📌 <strong>জরুরি নির্দেশনা:</strong> {sale.examDate || config.examNoticeText}
        </div>

        {/* Footer & Signatures */}
        <div className={styles.receiptFooter}>
          <div className={styles.signBlock}>
            <div className={styles.signLine}></div>
            <div className={styles.signLabel}>অভিভাবকের স্বাক্ষর</div>
          </div>

          <div className={styles.qrContainer}>
            {receiptQrDataUrl && (
              <img src={receiptQrDataUrl} alt="QR Code" className={styles.qrImg} />
            )}
            <div style={{ fontSize: '10px', color: '#64748b', lineHeight: '1.2' }}>
              স্ক্যান করে তথ্য যাচাই করুন<br />MahinERP Verified
            </div>
          </div>

          <div className={styles.signBlock}>
            <div className={styles.signLine}></div>
            <div className={styles.signLabel}>আদায়কারীর স্বাক্ষর</div>
          </div>

          <div className={styles.signBlock}>
            <div className={styles.signLine}></div>
            <div className={styles.signLabel}>অধ্যক্ষ / প্রধান শিক্ষক</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {/* Top Banner / Header */}
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1><MdPostAdd /> ভর্তি ফর্ম বিক্রয় ও ইনভয়েস ম্যানেজমেন্ট</h1>
          <p>
            নতুন ভর্তিচ্ছু শিক্ষার্থীদের ফর্ম বিক্রয় রেকর্ড, রসিদ প্রিন্ট, হিসাব ও বছরভিত্তিক সারসংক্ষেপ
          </p>
        </div>

        <div className={styles.headerControls}>
          {/* Year Selector */}
          <div className={styles.yearSelectorBox}>
            <label>শিক্ষাবর্ষ:</label>
            <select 
              value={selectedYear} 
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="all">সকল শিক্ষাবর্ষ (All Years)</option>
              {academicYears.map(yr => {
                const yrStr = typeof yr === 'object' ? (yr?.year || yr?.name || String(yr)) : String(yr);
                return <option key={yrStr} value={yrStr}>{yrStr} শিক্ষাবর্ষ</option>;
              })}
            </select>
          </div>

          <button 
            className={styles.btnSecondary} 
            onClick={() => setIsSettingsModalOpen(true)}
            title="ডিফল্ট ফর্ম ফি ও নির্দেশাবলী কনফিগার করুন"
          >
            <MdSettings /> ফি সেটিংস
          </button>

          <button 
            className={styles.btnPrimary} 
            onClick={handleOpenNewSaleModal}
          >
            <MdPersonAdd /> নতুন ফর্ম বিক্রয় (New Sale)
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statBlue}`}>
            <MdFormatListBulleted />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statLabel}>মোট বিক্রিত ফর্ম</div>
            <div className={styles.statValue}>{stats.totalSold} টি</div>
            <div className={styles.statSubtext}>
              {selectedYear === 'all' ? 'সকল শিক্ষাবর্ষ মিলিয়ে' : `${selectedYear} শিক্ষাবর্ষে`}
            </div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statGreen}`}>
            <MdOutlineAttachMoney />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statLabel}>মোট আদায়কৃত অর্থ</div>
            <div className={styles.statValue}>৳ {stats.totalRevenue.toLocaleString()}</div>
            <div className={styles.statSubtext}>ফর্ম বিক্রয় বাবদ মোট সংগৃহীত রাজস্ব</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statAmber}`}>
            <MdDateRange />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statLabel}>আজকের ফর্ম বিক্রয়</div>
            <div className={styles.statValue}>{stats.todayCount} টি</div>
            <div className={styles.statSubtext}>আজকের মোট আদায়: ৳ {stats.todayRevenue.toLocaleString()}</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statPurple}`}>
            <MdSchool />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statLabel}>শীর্ষ আবেদনকৃত শ্রেণি</div>
            <div className={styles.statValue} style={{ fontSize: '18px' }}>{stats.topClass}</div>
            <div className={styles.statSubtext}>সর্বোচ্চ চাহিদাসম্পন্ন শ্রেণি</div>
          </div>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className={styles.toolbarCard}>
        {/* Tab switcher */}
        <div className={styles.tabGroup}>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'list' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('list')}
          >
            <MdFormatListBulleted /> বিক্রয় রেজিস্টার ({filteredSales.length})
          </button>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'analytics' ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            <MdBarChart /> শিক্ষাবর্ষভিত্তিক সারাংশ ({yearlyAnalytics.length})
          </button>
        </div>

        {/* Search and Filters */}
        {activeTab === 'list' && (
          <div className={styles.searchFilterGroup}>
            <div className={styles.searchBox}>
              <MdSearch style={{ color: '#94a3b8', fontSize: '18px' }} />
              <input 
                type="text" 
                placeholder="নাম, মোবাইল বা ফর্ম নং দিয়ে খুঁজুন..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
                >
                  <MdClose />
                </button>
              )}
            </div>

            <select 
              className={styles.filterSelect}
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
            >
              <option value="all">সকল শ্রেণি (All Classes)</option>
              {classesList.map((c, i) => {
                const cStr = typeof c === 'object' ? (c?.name || c?.className || String(c)) : String(c);
                return <option key={`${cStr}-${i}`} value={cStr}>{cStr}</option>;
              })}
            </select>

            <select 
              className={styles.filterSelect}
              value={filterDateRange}
              onChange={(e) => setFilterDateRange(e.target.value)}
            >
              <option value="all">সকল তারিখ</option>
              <option value="today">আজকের বিক্রয়</option>
              <option value="this_week">চলতি সপ্তাহ (৭ দিন)</option>
              <option value="this_month">চলতি মাস</option>
            </select>

            {/* Excel Download Button */}
            <button 
              className={styles.btnSecondary} 
              onClick={() => handleExportExcel(selectedIds.length > 0)} 
              title={selectedIds.length > 0 ? `নির্বাচিত ${selectedIds.length}টি এক্সেল ডাউনলোড` : 'ফিল্টারকৃত সকল এক্সেল ডাউনলোড'}
            >
              <MdFileDownload /> {selectedIds.length > 0 ? `এক্সেল (${selectedIds.length}টি)` : 'এক্সেল ডাউনলোড'}
            </button>

            {/* Archive / Clear Year Button if specific year is selected and has active sales */}
            {selectedYear !== 'all' && filteredSales.length > 0 && (
              <button 
                className={styles.btnArchiveToolbar}
                onClick={() => handleOpenArchiveModal(selectedYear)}
                title="সেশন সমাপ্তির পর ডাটাবেস খালি করুন ও সারাংশ সংরক্ষণ করুন"
              >
                <MdArchive /> সেশন সমাপ্ত ও ডাটাবেস খালি
              </button>
            )}
          </div>
        )}
      </div>

      {/* Floating / Inline Bulk Selection Bar (Requirement 4) */}
      {selectedIds.length > 0 && activeTab === 'list' && (
        <div className={styles.selectionBar}>
          <div className={styles.selectionInfo}>
            <span>✓ <strong>{selectedIds.length}</strong> টি রেকর্ড নির্বাচিত</span>
            {selectedIds.length < filteredSales.length && (
              <button className={styles.btnLink} onClick={handleSelectAllFiltered}>
                ফিল্টারকৃত সকল ({filteredSales.length}টি) নির্বাচন করুন
              </button>
            )}
          </div>

          <div className={styles.selectionActions}>
            <button className={styles.btnExportSelected} onClick={() => handleExportExcel(true)}>
              <MdFileDownload /> নির্বাচিত ({selectedIds.length}) এক্সেল ডাউনলোড
            </button>
            <button className={styles.btnDeleteSelected} onClick={handleBulkDelete}>
              <MdDelete /> নির্বাচিত ({selectedIds.length}) ডিলিট
            </button>
            <button className={styles.btnClearSelection} onClick={handleClearSelection}>
              <MdClose /> বাতিল
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {activeTab === 'list' ? (
        /* Sales Register Table with Pagination (Requirement 3) */
        <div className={styles.tableCard}>
          <div className={styles.tableHeader}>
            <div>
              <h3>
                <MdOutlineReceiptLong /> ভর্তি ফর্ম বিক্রয় রেজিস্টার 
                {selectedYear !== 'all' && ` - ${selectedYear} শিক্ষাবর্ষ`}
              </h3>
              <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>
                মোট রেকর্ড: <strong>{filteredSales.length}</strong> টি | মোট ফি: <strong>৳ {filteredSales.reduce((a, b) => a + (Number(b.formFee) || 0), 0).toLocaleString()}</strong>
              </div>
            </div>

            {/* Items Per Page Selector */}
            <div className={styles.pageSizeWrapper}>
              <label>প্রতি পৃষ্ঠায়:</label>
              <select 
                value={itemsPerPage} 
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className={styles.pageSizeSelect}
              >
                <option value={15}>১৫ টি</option>
                <option value={30}>৩০ টি (ডিফল্ট)</option>
                <option value={50}>৫০ টি</option>
                <option value={100}>১০০ টি</option>
              </select>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: '50px 0', color: '#64748b' }}>
                ডাটা লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...
              </div>
            ) : filteredSales.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}><MdOutlineReceiptLong /></div>
                <h4>কোনো ভর্তি ফর্ম বিক্রয়ের বিস্তারিত তথ্য পাওয়া যায়নি</h4>
                <p>নতুন ভর্তিচ্ছু শিক্ষার্থীর জন্য উপরের "নতুন ফর্ম বিক্রয়" বাটনে ক্লিক করে ফর্ম ইস্যু করুন।</p>
                <button className={styles.btnPrimary} onClick={handleOpenNewSaleModal}>
                  <MdPersonAdd /> প্রথম ফর্মটি বিক্রয় করুন
                </button>
              </div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    {/* Checkbox Column for Bulk Selection (Requirement 4) */}
                    <th style={{ width: '40px', textAlign: 'center' }}>
                      <input 
                        type="checkbox" 
                        checked={isAllDisplayedSelected}
                        onChange={handleToggleSelectAll}
                        title="এই পৃষ্ঠার সকল রেকর্ড সিলেক্ট করুন"
                      />
                    </th>
                    <th>ফর্ম নং</th>
                    <th>তারিখ</th>
                    <th>শিক্ষার্থীর নাম</th>
                    <th>অভিভাবক ও মোবাইল</th>
                    <th>শ্রেণি</th>
                    <th>ফি (টাকা)</th>
                    <th>মাধ্যম</th>
                    <th>স্ট্যাটাস</th>
                    <th style={{ textAlign: 'right' }}>অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedSales.map((sale) => {
                    const isSelected = selectedIds.includes(sale.id);
                    return (
                      <tr key={sale.id} className={isSelected ? styles.selectedRow : ''}>
                        {/* Checkbox Column */}
                        <td style={{ textAlign: 'center' }}>
                          <input 
                            type="checkbox" 
                            checked={isSelected}
                            onChange={() => handleToggleSelectRow(sale.id)}
                          />
                        </td>
                        <td>
                          <span className={styles.formNoBadge}>{sale.formNo}</span>
                          {sale.academicYear && (
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                              {sale.academicYear}
                            </div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontWeight: '600' }}>{sale.saleDate}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{sale.collectedBy}</div>
                        </td>
                        <td>
                          <div className={styles.applicantCol}>
                            <span className={styles.applicantName}>{sale.applicantName}</span>
                            {sale.applicantNameBn && (
                              <span style={{ fontSize: '12px', color: '#475569' }}>{sale.applicantNameBn}</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className={styles.guardianName}>{sale.fatherName}</div>
                          <a 
                            href={`tel:${sale.mobile}`} 
                            style={{ color: '#2563eb', fontWeight: '600', textDecoration: 'none', fontSize: '12.5px' }}
                          >
                            📞 {sale.mobile}
                          </a>
                        </td>
                        <td>
                          <span className={styles.classBadge}>
                            {sale.desiredClass} {sale.desiredSection && `(${sale.desiredSection})`}
                          </span>
                        </td>
                        <td>
                          <span className={styles.feeAmount}>৳ {sale.formFee}</span>
                        </td>
                        <td>
                          <span style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>
                            {sale.paymentMethod}
                          </span>
                        </td>
                        <td>
                          <span className={`${styles.statusBadge} ${sale.status === 'Admitted' ? styles.statusAdmitted : styles.statusSold}`}>
                            {sale.status === 'Admitted' ? '✓ ভর্তি সম্পন্ন' : 'বিক্রিত'}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actionBtnGroup} style={{ justifyContent: 'flex-end' }}>
                            <button 
                              className={`${styles.btnAction} ${styles.btnPrint}`}
                              onClick={() => handleOpenReceipt(sale)}
                              title="রসিদ প্রিন্ট করুন"
                            >
                              <MdPrint /> রসিদ
                            </button>

                            <button 
                              className={`${styles.btnAction} ${styles.btnConvert}`}
                              onClick={() => handleConvertToStudent(sale)}
                              title="১-ক্লিকে স্কুলে ভর্তি করান (Student Admission)"
                            >
                              <MdSchool /> ভর্তি করান
                            </button>

                            <button 
                              className={styles.btnAction}
                              onClick={() => handleOpenEditSaleModal(sale)}
                              title="এডিট করুন"
                            >
                              <MdEdit />
                            </button>

                            <button 
                              className={`${styles.btnAction} ${styles.btnDelete}`}
                              onClick={() => handleDeleteSale(sale.id, sale.formNo)}
                              title="মুছে ফেলুন"
                            >
                              <MdDelete />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Clean Pagination Bar (Requirement 3: 30 items per page) */}
          {filteredSales.length > 0 && (
            <div className={styles.paginationBar}>
              <div className={styles.paginationInfo}>
                দেখানো হচ্ছে <strong>{filteredSales.length > 0 ? startIndex + 1 : 0}</strong> - <strong>{endIndex}</strong> (সর্বমোট <strong>{filteredSales.length}</strong> টির মধ্যে)
              </div>

              <div className={styles.paginationControls}>
                <button 
                  className={styles.pageNavBtn}
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                  title="পূর্ববর্তী পৃষ্ঠা"
                >
                  <MdNavigateBefore /> পূর্ববর্তী
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .filter(p => p === 1 || p === totalPages || (p >= currentPage - 2 && p <= currentPage + 2))
                  .map((p, idx, arr) => {
                    const prevP = arr[idx - 1];
                    const showEllipsis = prevP && p - prevP > 1;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && <span className={styles.pageEllipsis}>...</span>}
                        <button
                          className={`${styles.pageBtn} ${currentPage === p ? styles.pageBtnActive : ''}`}
                          onClick={() => setCurrentPage(p)}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}

                <button 
                  className={styles.pageNavBtn}
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                  title="পরবর্তী পৃষ্ঠা"
                >
                  পরবর্তী <MdNavigateNext />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =========================================================================
            REQUIREMENT 2: YEARLY COMPARATIVE SUMMARY & PERMANENT ARCHIVE
            ========================================================================= */
        <div className={styles.yearlySummaryCard}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h3><MdBarChart /> বিভিন্ন শিক্ষাবর্ষ অনুযায়ী ভর্তি ফর্ম বিক্রয়ের তুলনামূলক সারাংশ</h3>
              <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '-8px', marginBottom: '20px' }}>
                প্রতি বছর বা সেশনে মোট কতটি ভর্তি ফরম বিক্রয় হয়েছিল এবং এখাতে কত রাজস্ব অর্জিত হয়েছিল তার স্থায়ী রেকর্ড।
              </p>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>শিক্ষাবর্ষ (Session)</th>
                  <th style={{ textAlign: 'center' }}>বিক্রিত ফরম সংখ্যা</th>
                  <th style={{ textAlign: 'right' }}>মোট রাজস্ব আদায়</th>
                  <th style={{ textAlign: 'right' }}>গড় ফরম মূল্য</th>
                  <th>ডাটাবেস স্ট্যাটাস</th>
                  <th>সর্বশেষ বিক্রয় / সংরক্ষণ</th>
                  <th style={{ textAlign: 'right' }}>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {yearlyAnalytics.map(item => (
                  <tr key={item.year}>
                    <td>
                      <strong style={{ fontSize: '15px', color: '#1e3a8a' }}>{item.year} শিক্ষাবর্ষ</strong>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={styles.formNoBadge} style={{ fontSize: '14px' }}>
                        {item.count} টি
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={styles.feeAmount} style={{ fontSize: '16px' }}>
                        ৳ {item.totalRevenue.toLocaleString()}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '600' }}>
                      ৳ {item.count > 0 ? Math.round(item.totalRevenue / item.count) : 0}
                    </td>
                    <td>
                      {item.activeCount > 0 ? (
                        <span className={styles.statusLiveBadge}>
                          🟢 রানিং ({item.activeCount}টি এন্ট্রি)
                        </span>
                      ) : (
                        <span className={styles.statusArchivedBadge}>
                          📦 সারাংশ সংরক্ষিত (ডাটাবেস খালি)
                        </span>
                      )}
                    </td>
                    <td>
                      <span style={{ fontSize: '12.5px', color: '#475569' }}>
                        {item.lastDate}
                      </span>
                    </td>
                    <td>
                      <div className={styles.actionBtnGroup} style={{ justifyContent: 'flex-end' }}>
                        {item.activeCount > 0 && (
                          <button 
                            className={styles.btnSecondary}
                            onClick={() => {
                              setSelectedYear(item.year);
                              setActiveTab('list');
                            }}
                            title="এই শিক্ষাবর্ষের সকল বিস্তারিত এন্ট্রি দেখুন"
                          >
                            রেজিস্টার দেখুন ➔
                          </button>
                        )}

                        {item.activeCount > 0 ? (
                          <button 
                            className={styles.btnArchiveSmall}
                            onClick={() => handleOpenArchiveModal(item.year)}
                            title="সেশন সমাপ্ত হলে বিস্তারিত মুছে ডাটাবেস খালি করুন ও সারাংশ সংরক্ষণ করুন"
                          >
                            <MdArchive /> সেশন সমাপ্ত ও ডাটাবেস খালি
                          </button>
                        ) : (
                          <button 
                            className={styles.btnSecondary}
                            onClick={() => {
                              setSelectedYear(item.year);
                              handleOpenNewSaleModal();
                            }}
                            title="প্রয়োজন হলে নতুন এন্ট্রি যোগ করুন"
                          >
                            + নতুন এন্ট্রি
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: YEAR-END ARCHIVE & CLEAR DATABASE (REQUIREMENT 2)
          ========================================================================= */}
      {isArchiveModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '580px' }}>
            <div className={styles.modalHeader}>
              <h2 style={{ color: '#b91c1c' }}>
                <MdArchive /> সেশন সমাপ্ত ও ডাটাবেস খালি করণ ({archiveTargetYear} শিক্ষাবর্ষ)
              </h2>
              <button 
                className={styles.modalCloseBtn}
                onClick={() => setIsArchiveModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.archiveNoticeBox}>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <MdWarning style={{ fontSize: '28px', color: '#d97706', flexShrink: 0 }} />
                  <div>
                    <h4 style={{ margin: '0 0 6px 0', color: '#92400e', fontSize: '15px' }}>
                      ডাটাবেস খালি করার নিয়ম ও সারাংশ সংরক্ষণ নীতি
                    </h4>
                    <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.5', color: '#78350f' }}>
                      ১ বছরের ভর্তি কার্যক্রম শেষে বিস্তারিত এন্ট্রিগুলো মুছে ফেললে ডাটাবেস সম্পূর্ণ হালকা ও ফাস্ট থাকবে। তবে <strong>{archiveTargetYear} শিক্ষাবর্ষে মোট কতটি ফর্ম বিক্রি হয়েছে এবং মোট কত টাকা আয় হয়েছে এই বার্ষিক সারাংশ ডাটাবেসে আজীবনের জন্য সংরক্ষিত থাকবে</strong>।
                    </p>
                  </div>
                </div>
              </div>

              {/* Summary of Year to be cleared */}
              <div className={styles.archiveStatsPreview}>
                <div className={styles.archiveStatItem}>
                  <span>শিক্ষাবর্ষ:</span>
                  <strong>{archiveTargetYear}</strong>
                </div>
                <div className={styles.archiveStatItem}>
                  <span>মুছে ফেলা বিস্তারিত এন্ট্রি:</span>
                  <strong>{sales.filter(s => String(s.academicYear) === String(archiveTargetYear)).length} টি</strong>
                </div>
                <div className={styles.archiveStatItem}>
                  <span>সংরক্ষিত মোট রাজস্ব:</span>
                  <strong style={{ color: '#047857' }}>
                    ৳ {sales.filter(s => String(s.academicYear) === String(archiveTargetYear)).reduce((a, b) => a + (Number(b.formFee) || 0), 0).toLocaleString()}
                  </strong>
                </div>
              </div>

              {/* Step 1: Backup Excel Download Button */}
              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', marginBottom: '8px', color: '#1e293b' }}>
                  ধাপ ১: এক্সেল ব্যাকআপ ডাউনলোড (প্রস্তাবিত)
                </label>
                <button 
                  type="button"
                  className={styles.btnSecondary}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
                  onClick={() => {
                    const yearSales = sales.filter(s => String(s.academicYear) === String(archiveTargetYear));
                    const wb = XLSX.utils.book_new();
                    const ws = XLSX.utils.json_to_sheet(yearSales);
                    XLSX.utils.book_append_sheet(wb, ws, `Session_${archiveTargetYear}`);
                    XLSX.writeFile(wb, `Admission_Forms_${archiveTargetYear}_Complete_Archive_${Date.now()}.xlsx`);
                    toast.success(`${archiveTargetYear} সেশনের এক্সেল ব্যাকআপ ডাউনলোড হয়েছে!`);
                  }}
                >
                  <MdFileDownload /> এই সেশনের সম্পূর্ণ এক্সেল ব্যাকআপ ফাইল ডাউনলোড করুন
                </button>
              </div>

              {/* Step 2: Confirmation Checkbox */}
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '700', marginBottom: '8px', color: '#1e293b' }}>
                  ধাপ ২: চূড়ান্ত নিশ্চিতকরণ
                </label>
                <div className={styles.checkboxRow} style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <input 
                    type="checkbox" 
                    id="confirmArchiveCheck"
                    checked={archiveConfirmedCheckbox}
                    onChange={(e) => setArchiveConfirmedCheckbox(e.target.checked)}
                  />
                  <label htmlFor="confirmArchiveCheck" style={{ fontSize: '13px', color: '#334155', fontWeight: '600' }}>
                    আমি এক্সেল ব্যাকআপ ডাউনলোড করেছি এবং {archiveTargetYear} সেশনের বিস্তারিত তালিকা মুছে ডাটাবেস খালি করতে ও সারসংক্ষেপ সংরক্ষণ করতে নিশ্চিত।
                  </label>
                </div>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <button 
                type="button" 
                className={styles.btnSecondary}
                onClick={() => setIsArchiveModalOpen(false)}
                disabled={archiving}
              >
                বাতিল
              </button>

              <button 
                type="button" 
                className={styles.btnDanger}
                disabled={!archiveConfirmedCheckbox || archiving}
                onClick={handleExecuteArchiveAndClear}
              >
                {archiving ? 'ডাটাবেস খালি হচ্ছে...' : '🗑️ বিস্তারিত মুছুন ও সারাংশ সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: NEW / EDIT ADMISSION FORM SALE
          ========================================================================= */}
      {isSaleModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>
                <MdPersonAdd /> {editingSale ? 'ভর্তি ফর্ম বিক্রয় তথ্য সংশোধন' : 'নতুন ভর্তি ফর্ম বিক্রয় ও রসিদ তৈরি'}
              </h2>
              <button 
                className={styles.modalCloseBtn}
                onClick={() => setIsSaleModalOpen(false)}
              >
                &times;
              </button>
            </div>

            <form onSubmit={(e) => handleSaveSale(e, false)}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid}>
                  {/* Form Number */}
                  <div className={styles.formGroup}>
                    <label>ফর্ম নং / সিরিয়াল নং *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. AF-2026-0001 বা 101"
                      value={formData.formNo}
                      onChange={(e) => setFormData({ ...formData, formNo: e.target.value })}
                    />
                  </div>

                  {/* Academic Year */}
                  <div className={styles.formGroup}>
                    <label>শিক্ষাবর্ষ (Academic Session) *</label>
                    <select
                      value={formData.academicYear}
                      onChange={(e) => {
                        const newYr = e.target.value;
                        setFormData({ 
                          ...formData, 
                          academicYear: newYr,
                          formNo: editingSale ? formData.formNo : generateNextFormNo(newYr)
                        });
                      }}
                    >
                      {academicYears.map(yr => {
                        const yrStr = typeof yr === 'object' ? (yr?.year || yr?.name || String(yr)) : String(yr);
                        return <option key={yrStr} value={yrStr}>{yrStr} শিক্ষাবর্ষ</option>;
                      })}
                    </select>
                  </div>

                  {/* Applicant Name (En) */}
                  <div className={styles.formGroup}>
                    <label>শিক্ষার্থীর নাম (ইংরেজিতে) *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Mohammad Abdullah"
                      value={formData.applicantName}
                      onChange={(e) => setFormData({ ...formData, applicantName: e.target.value })}
                    />
                  </div>

                  {/* Applicant Name (Bn) */}
                  <div className={styles.formGroup}>
                    <label>শিক্ষার্থীর নাম (বাংলায় - ঐচ্ছিক)</label>
                    <input 
                      type="text" 
                      placeholder="e.g. মোহাম্মদ আব্দুল্লাহ"
                      value={formData.applicantNameBn}
                      onChange={(e) => setFormData({ ...formData, applicantNameBn: e.target.value })}
                    />
                  </div>

                  {/* Father's Name */}
                  <div className={styles.formGroup}>
                    <label>পিতা / অভিভাবকের নাম *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Md. Rafiqul Islam"
                      value={formData.fatherName}
                      onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    />
                  </div>

                  {/* Mobile Number */}
                  <div className={styles.formGroup}>
                    <label>যোগাযোগের মোবাইল নম্বর *</label>
                    <input 
                      type="tel" 
                      required
                      placeholder="017XXXXXXXX"
                      value={formData.mobile}
                      onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    />
                  </div>

                  {/* Desired Class */}
                  <div className={styles.formGroup}>
                    <label>ভর্তিচ্ছু শ্রেণি *</label>
                    <select
                      value={formData.desiredClass}
                      onChange={(e) => setFormData({ ...formData, desiredClass: e.target.value })}
                    >
                      {classesList.map((c, i) => {
                        const cStr = typeof c === 'object' ? (c?.name || c?.className || String(c)) : String(c);
                        return <option key={`${cStr}-${i}`} value={cStr}>{cStr}</option>;
                      })}
                    </select>
                  </div>

                  {/* Gender */}
                  <div className={styles.formGroup}>
                    <label>লিঙ্গ</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    >
                      <option value="ছাত্র (Male)">ছাত্র (Male)</option>
                      <option value="ছাত্রী (Female)">ছাত্রী (Female)</option>
                      <option value="অন্যান্য">অন্যান্য</option>
                    </select>
                  </div>

                  {/* Form Fee */}
                  <div className={styles.formGroup}>
                    <label>ফর্মের মূল্য / ফি (টাকা) *</label>
                    <input 
                      type="number" 
                      required
                      min="0"
                      value={formData.formFee}
                      onChange={(e) => setFormData({ ...formData, formFee: Number(e.target.value) })}
                    />
                  </div>

                  {/* Payment Method */}
                  <div className={styles.formGroup}>
                    <label>পেমেন্ট মাধ্যম</label>
                    <select
                      value={formData.paymentMethod}
                      onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                    >
                      <option value="Cash">নগদ ক্যাশ (Cash Counter)</option>
                      <option value="bKash">বিকাশ (bKash)</option>
                      <option value="Nagad">নগদ (Nagad)</option>
                      <option value="Rocket">রকেট (Rocket)</option>
                      <option value="Bank">ব্যাংক ডিপোজিট (Bank Transfer)</option>
                    </select>
                  </div>

                  {/* Sale Date */}
                  <div className={styles.formGroup}>
                    <label>বিক্রয়ের তারিখ</label>
                    <input 
                      type="date" 
                      value={formData.saleDate}
                      onChange={(e) => setFormData({ ...formData, saleDate: e.target.value })}
                    />
                  </div>

                  {/* Collected By */}
                  <div className={styles.formGroup}>
                    <label>আদায়কারী (Staff/Collector)</label>
                    <input 
                      type="text" 
                      value={formData.collectedBy}
                      onChange={(e) => setFormData({ ...formData, collectedBy: e.target.value })}
                    />
                  </div>

                  {/* Exam/Submission Notice Date */}
                  <div className={styles.formGroupFull}>
                    <div className={styles.formGroup}>
                      <label>ফর্ম জমা বা পরীক্ষার তারিখ সংক্রান্ত নির্দেশনা (রসিদে প্রিন্ট হবে)</label>
                      <input 
                        type="text" 
                        placeholder="e.g. ফরম জমার শেষ তারিখ ২৫ ডিসেম্বর, লিখিত পরীক্ষা ২৮ ডিসেম্বর সকাল ১০টায়।"
                        value={formData.examDate}
                        onChange={(e) => setFormData({ ...formData, examDate: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Sync to Accounts Checkbox */}
                  {!editingSale && (
                    <div className={styles.formGroupFull}>
                      <div className={styles.checkboxRow}>
                        <input 
                          type="checkbox" 
                          id="syncToAcc"
                          checked={formData.syncToAccounts}
                          onChange={(e) => setFormData({ ...formData, syncToAccounts: e.target.checked })}
                        />
                        <label htmlFor="syncToAcc">
                          💰 এই অর্থটি স্কুলের Accounts ক্যাশ কাউন্টারে আয় হিসেবে স্বয়ংক্রিয় যুক্ত করুন
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button 
                  type="button" 
                  className={styles.btnSecondary}
                  onClick={() => setIsSaleModalOpen(false)}
                >
                  বাতিল
                </button>

                <button 
                  type="submit" 
                  disabled={submitting}
                  className={styles.btnSecondary}
                >
                  {submitting ? 'সংরক্ষণ হচ্ছে...' : '💾 শুধু সংরক্ষণ'}
                </button>

                <button 
                  type="button" 
                  disabled={submitting}
                  className={styles.btnPrimary}
                  onClick={(e) => handleSaveSale(e, true)}
                >
                  <MdPrint /> সংরক্ষণ ও রসিদ প্রিন্ট
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: DEFAULT FORM SALES CONFIG
          ========================================================================= */}
      {isSettingsModalOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '520px' }}>
            <div className={styles.modalHeader}>
              <h2><MdSettings /> ভর্তি ফর্ম বিক্রয় ডিফল্ট সেটিংস</h2>
              <button className={styles.modalCloseBtn} onClick={() => setIsSettingsModalOpen(false)}>&times;</button>
            </div>

            <form onSubmit={handleSaveSettings}>
              <div className={styles.modalBody}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className={styles.formGroup}>
                    <label>ডিফল্ট ফর্ম ফি (টাকা)</label>
                    <input 
                      type="number" 
                      min="0"
                      value={config.defaultFormPrice}
                      onChange={(e) => setConfig({ ...config, defaultFormPrice: Number(e.target.value) })}
                    />
                    <small style={{ color: '#64748b', marginTop: '4px' }}>
                      নতুন ফর্ম বিক্রয়ের সময় এই মূল্যটি স্বয়ংক্রিয় বসবে।
                    </small>
                  </div>

                  <div className={styles.formGroup}>
                    <label>ফর্ম নং প্রিফিক্স (Prefix)</label>
                    <input 
                      type="text" 
                      value={config.prefix}
                      onChange={(e) => setConfig({ ...config, prefix: e.target.value })}
                      placeholder="e.g. AF বা ADM"
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>রসিদে প্রদর্শিত ডিফল্ট পরীক্ষার / জমার তারিখের নির্দেশিকা</label>
                    <textarea 
                      rows="3"
                      value={config.examNoticeText}
                      onChange={(e) => setConfig({ ...config, examNoticeText: e.target.value })}
                      placeholder="e.g. ফরম জমার শেষ তারিখ ২৫ ডিসেম্বর..."
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnSecondary} onClick={() => setIsSettingsModalOpen(false)}>
                  বাতিল
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: BEAUTIFUL PRINTABLE RECEIPT / INVOICE (Dual & Single Slip)
          ========================================================================= */}
      {isReceiptModalOpen && activeReceiptSale && (
        <div className={styles.modalOverlay}>
          <div className={styles.receiptModalContent}>
            {/* Top Toolbar */}
            <div className={styles.receiptTopBar}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: '700', fontSize: '15px' }}>
                  🖨️ ইনভয়েস ও রসিদ প্রিভিউ (ফর্ম #{activeReceiptSale.formNo})
                </span>

                {/* Layout Selector */}
                <div style={{ display: 'flex', background: 'rgba(255,255,255,0.15)', padding: '2px', borderRadius: '6px' }}>
                  <button 
                    onClick={() => setReceiptLayout('dual')}
                    style={{
                      background: receiptLayout === 'dual' ? '#ffffff' : 'transparent',
                      color: receiptLayout === 'dual' ? '#0f172a' : '#ffffff',
                      border: 'none',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    ডুয়াল কপি (Office + Student) - ১ পাতা A4
                  </button>
                  <button 
                    onClick={() => setReceiptLayout('single')}
                    style={{
                      background: receiptLayout === 'single' ? '#ffffff' : 'transparent',
                      color: receiptLayout === 'single' ? '#0f172a' : '#ffffff',
                      border: 'none',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: 'pointer'
                    }}
                  >
                    সিঙ্গেল স্লিপ (Single Copy)
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button className={styles.btnSuccess} onClick={handlePrintSlip}>
                  <MdPrint /> রসিদ প্রিন্ট করুন
                </button>
                <button 
                  className={styles.modalCloseBtn}
                  onClick={() => setIsReceiptModalOpen(false)}
                >
                  &times;
                </button>
              </div>
            </div>

            {/* Scrollable Receipt Area */}
            <div className={styles.receiptScrollArea}>
              {receiptLayout === 'dual' ? (
                <div className={styles.dualReceiptWrapper}>
                  {renderSingleSlipPreview(activeReceiptSale, 'STUDENT / APPLICANT COPY')}
                  <div className={styles.slipDivider}></div>
                  {renderSingleSlipPreview(activeReceiptSale, 'OFFICE / SCHOOL COPY')}
                </div>
              ) : (
                renderSingleSlipPreview(activeReceiptSale, 'ORIGINAL RECEIPT')
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmissionFormSales;
