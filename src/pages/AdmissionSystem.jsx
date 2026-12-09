import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { collection, addDoc, getDocs, doc, getDoc, updateDoc, deleteDoc, query, where, limit } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './AdmissionSystem.module.css';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { uploadImageSmart } from '../utils/imageUploadHelper';
import { sendSMS } from '../utils/smsHelper';

// In-memory cache for sub-second tab switches & repeat visits within a session
const studentsSessionCache = new Map();
const classesSessionCache = new Map();
const configSessionCache = new Map();

const isReAdmissionStudent = (std) => {
  if (!std) return false;
  const type = String(std.admissionType || '').trim().toLowerCase();
  return (
    type === 'readmission' ||
    type === 're-admission' ||
    type === 'old' ||
    type === 'promoted' ||
    std.isPromoted === true ||
    (Array.isArray(std.academicHistory) && std.academicHistory.length > 0)
  );
};

const isPromotedStudent = (std) => {
  if (!std) return false;
  return std.isPromoted === true || (Array.isArray(std.academicHistory) && std.academicHistory.length > 0);
};

const AdmissionSystem = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('newAdm'); // newAdm, editAdm, printAdm, listAdm
  const [photoPreview, setPhotoPreview] = useState(null);
  
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [searchRegId, setSearchRegId] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterAdmissionType, setFilterAdmissionType] = useState('all'); // 'all' | 'new' | 'readmission'
  const [listSearch, setListSearch] = useState('');
  const [listDisplayLimit, setListDisplayLimit] = useState(100);
  const [printStudent, setPrintStudent] = useState(null);
  const [schoolConfig, setSchoolConfig] = useState(null);
  const fileInputRef = useRef(null);
  
  // Promotion States
  const [promoSourceClass, setPromoSourceClass] = useState('');
  const [promoSourceSection, setPromoSourceSection] = useState('');
  const [promoDestClass, setPromoDestClass] = useState('');
  const [promoDestSection, setPromoDestSection] = useState('');
  const [promoDestYear, setPromoDestYear] = useState((new Date().getFullYear() + 1).toString());
  const [promoStudents, setPromoStudents] = useState([]);
  const [selectedPromoStudents, setSelectedPromoStudents] = useState([]);
  const [hasSearchedPromo, setHasSearchedPromo] = useState(false);

  // Bulk Import States
  const [bulkFile, setBulkFile] = useState(null);
  const [bulkStats, setBulkStats] = useState(null);

  const [formData, setFormData] = useState(getInitialForm());

  function getInitialForm() {
    return {
      id: '', // Firestore doc ID if editing
      admissionType: 'new', // 'new' | 'readmission'
      aYear: new Date().getFullYear().toString(),
      aClass: '',
      aSection: '',
      aRoll: '',
      aRegId: '',
      aDate: new Date().toISOString().split('T')[0],
      aNameEn: '',
      aNameBn: '',
      aFatherEn: '',
      aFatherBn: '',
      aMotherEn: '',
      aMotherBn: '',
      aDob: '',
      aGender: '',
      aReligion: '',
      aBlood: '',
      aMobile: '',
      aEmail: '',
      aRfid: '',
      aAddress: '',
      aAddressEn: '',
      aPassword: '',
      photoUrl: ''
    };
  }

  const location = useLocation();

  // Parallel initial fetch with instant session/memory cache hydration
  useEffect(() => {
    if (!schoolId) return;
    const cachedCls = classesSessionCache.get(schoolId);
    if (cachedCls) setClasses(cachedCls);
    const cachedCfg = configSessionCache.get(schoolId);
    if (cachedCfg) setSchoolConfig(cachedCfg);
    const cachedStds = studentsSessionCache.get(schoolId);
    if (cachedStds) {
      setStudents(cachedStds);
    } else {
      try {
        const raw = sessionStorage.getItem(`mahinerp_students_${schoolId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setStudents(parsed);
        }
      } catch { /* ignore storage errors */ }
    }

    Promise.all([
      fetchClasses(),
      fetchSchoolConfig(),
      fetchStudents({ silent: Boolean(cachedStds) })
    ]);
  }, [schoolId]);

  useEffect(() => {
    if (location.state?.prefillStudent) {
      const p = location.state.prefillStudent;
      setFormData(prev => ({
        ...prev,
        aNameEn: p.applicantName || prev.aNameEn,
        aNameBn: p.applicantNameBn || prev.aNameBn,
        aFatherEn: p.fatherName || prev.aFatherEn,
        aMobile: p.mobile || prev.aMobile,
        aClass: p.desiredClass || prev.aClass,
        aGender: p.gender || prev.aGender,
        aYear: p.academicYear || prev.aYear
      }));
      setActiveTab('newAdm');
      toast.success(`ভর্তি ফর্ম #${p.formNo} থেকে শিক্ষার্থীর তথ্য লোড করা হয়েছে!`);
    }
  }, [location.state]);

  const fetchSchoolConfig = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setSchoolConfig(data);
        configSessionCache.set(schoolId, data);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (activeTab === 'listAdm' && schoolId && students.length === 0) {
      fetchStudents();
    }
  }, [activeTab, schoolId]);

  const fetchClasses = async () => {
    try {
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        const clsList = data.classes || [];
        setClasses(clsList);
        classesSessionCache.set(schoolId, clsList);
      }
    } catch (error) {
      console.error("Error fetching classes:", error);
    }
  };

  const updateStudentsAndCache = (nextListOrUpdater) => {
    setStudents(prev => {
      const next = typeof nextListOrUpdater === 'function' ? nextListOrUpdater(prev) : nextListOrUpdater;
      if (schoolId && Array.isArray(next)) {
        studentsSessionCache.set(schoolId, next);
        try {
          if (next.length <= 1200) {
            sessionStorage.setItem(`mahinerp_students_${schoolId}`, JSON.stringify(next));
          }
        } catch { /* ignore quota limits */ }
      }
      return next;
    });
  };

  const fetchStudents = async ({ silent = false } = {}) => {
    if (!schoolId) return;
    if (!silent) setLoading(true);
    try {
      const querySnapshot = await getDocs(collection(db, 'schools', schoolId, 'students'));
      const list = [];
      querySnapshot.forEach((doc) => {
        list.push({ id: doc.id, ...doc.data() });
      });
      updateStudentsAndCache(list);
    } catch (error) {
      console.error("Error fetching students:", error);
    }
    if (!silent) setLoading(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handlePhotoUrlChange = (e) => {
    const url = e.target.value;
    setFormData(prev => ({ ...prev, photoUrl: url }));
    setPhotoPreview(url);
  };

  const handleAutoGenerate = () => {
    // Kept for utility, though UI buttons are removed
    const uniqueSerial = Math.floor(100000 + Math.random() * 900000).toString();
    setFormData(prev => ({ ...prev, aRegId: uniqueSerial, aRoll: uniqueSerial.substring(3) }));
  };

  const handleSearchEdit = async () => {
    if (!searchRegId) return alert("Please enter Registration ID");
    const targetReg = searchRegId.trim().toLowerCase();
    const localFound = students.find(s => String(s.aRegId || '').trim().toLowerCase() === targetReg);
    if (localFound) {
      setFormData({
        ...getInitialForm(),
        ...localFound,
        admissionType: isReAdmissionStudent(localFound) ? 'readmission' : (localFound.admissionType || 'new')
      });
      setPhotoPreview(localFound.photoUrl || null);
      return;
    }

    setLoading(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'students'), where('aRegId', '==', searchRegId.trim()), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const found = { id: snap.docs[0].id, ...snap.docs[0].data() };
        setFormData({
          ...getInitialForm(),
          ...found,
          admissionType: isReAdmissionStudent(found) ? 'readmission' : (found.admissionType || 'new')
        });
        setPhotoPreview(found.photoUrl || null);
      } else {
        alert("Student not found!");
      }
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  };

  const handleSearchPrint = async () => {
    if (!searchRegId) return alert("Please enter Registration ID");
    const targetReg = searchRegId.trim().toLowerCase();
    const localFound = students.find(s => String(s.aRegId || '').trim().toLowerCase() === targetReg);
    if (localFound) {
      setPrintStudent(localFound);
      return;
    }

    setLoading(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'students'), where('aRegId', '==', searchRegId.trim()), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const found = { id: snap.docs[0].id, ...snap.docs[0].data() };
        setPrintStudent(found);
      } else {
        alert("Student not found!");
      }
    } catch (error) {
      console.error(error);
    }
    setLoading(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleImageUploadDirect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      // 1. Fetch Config for Auth
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      let config = null;
      if (docSnap.exists()) config = docSnap.data();

      const fName = formData.aRegId || file.name.split('.')[0];
      const result = await uploadImageSmart(file, {
        schoolId,
        folder: 'students',
        fileName: fName,
        schoolConfig: config
      });

      if (result.success) {
        // Save to Firestore Images Gallery
        await addDoc(collection(db, 'schools', schoolId, 'images'), {
          fileName: fName,
          publicUrl: result.url,
          size: `${(result.size / 1024).toFixed(2)} KB`,
          date: new Date().toLocaleDateString(),
          uploadedAt: new Date().toISOString(),
          provider: result.provider || 'cloudinary'
        });

        setFormData(prev => ({ ...prev, photoUrl: result.url }));
        setPhotoPreview(result.url);
        toast.success("ছবি সফলভাবে আপলোড হয়েছে!");
      } else {
        alert("Upload failed: " + (result.error || "Unknown error"));
      }
    } catch (error) {
      console.error(error);
      alert("ইমেজ আপলোডের সময় ত্রুটি ঘটেছে!");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      if (activeTab === 'newAdm') {
        const studentData = {
          ...formData,
          admissionType: formData.admissionType || 'new',
          createdAt: new Date().toISOString()
        };
        delete studentData.id; // Don't save the empty id field
        
        const addedRef = await addDoc(collection(db, 'schools', schoolId, 'students'), studentData);
        updateStudentsAndCache(prev => [{ id: addedRef.id, ...studentData }, ...prev]);

        // --- Auto Send Admission SMS ---
        try {
          const isAdmissionSmsActive = schoolConfig?.admissionSmsStatus !== 'false';
          const recipientMobile = studentData.aMobile || studentData.guardMobile;
          
          if (isAdmissionSmsActive && recipientMobile) {
            const schoolName = schoolConfig?.schoolNameBn || schoolConfig?.schoolName || schoolConfig?.schoolNameEn || 'আমাদের বিদ্যালয়ে';
            const rawTemplate = schoolConfig?.admissionSmsText || '[Name] (ID: [ID]), অভিনন্দন! [School] এ আপনার ভর্তি সফলভাবে সম্পন্ন হয়েছে। শ্রেণি: [Class], রোল: [Roll]। ধন্যবাদ।';
            
            const studentName = studentData.aNameBn || studentData.aNameEn || 'শিক্ষার্থী';
            const regId = studentData.aRegId || '';
            const className = studentData.aClass || '';
            const rollNo = studentData.aRoll || '';
            
            const message = rawTemplate
              .replace(/\[Name\]/g, studentName)
              .replace(/\[ID\]/g, regId)
              .replace(/\[Class\]/g, className)
              .replace(/\[Roll\]/g, rollNo)
              .replace(/\[School\]/g, schoolName);

            sendSMS(schoolId, recipientMobile, message).then(res => {
              if (res.success) {
                console.log("Admission SMS sent successfully to:", recipientMobile);
              } else {
                console.warn("Admission SMS failed:", res.message);
              }
            }).catch(smsErr => console.error("Admission SMS dispatch error:", smsErr));
          }
        } catch (smsTriggerErr) {
          console.error("Error triggering admission SMS:", smsTriggerErr);
        }

        alert('Student successfully admitted!');
        setFormData(getInitialForm());
        setPhotoPreview(null);
      } else if (activeTab === 'editAdm') {
        if (!formData.id) return alert("Please search for a student first");
        const docRef = doc(db, 'schools', schoolId, 'students', formData.id);
        const studentData = { ...formData };
        delete studentData.id;
        
        await updateDoc(docRef, studentData);
        updateStudentsAndCache(prev => prev.map(s => (s.id === formData.id ? { ...s, ...studentData, id: formData.id } : s)));
        alert('Student data updated successfully!');
      }
    } catch (error) {
      console.error("Error saving student:", error);
      alert('Failed to save student data.');
    }
    setSubmitting(false);
  };

  const handleDeleteStudent = async (studentId, studentName) => {
    if (!window.confirm(`Are you sure you want to permanently delete ${studentName}?`)) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'students', studentId));
      updateStudentsAndCache(prev => prev.filter(s => s.id !== studentId));
      alert("Student deleted successfully!");
    } catch (e) {
      console.error(e);
      alert("Error deleting student.");
    }
  };

  const handlePromoteStudents = async () => {
    if (!promoSourceClass || !promoDestClass) {
      return toast.error("পূর্ববর্তী এবং পরবর্তী উভয় শ্রেণি নির্বাচন করুন!");
    }
    if (!promoDestYear || promoDestYear.trim() === '') {
      return toast.error("পরবর্তী শিক্ষাবর্ষ (Year) উল্লেখ করুন!");
    }
    if (selectedPromoStudents.length === 0) {
      return toast.error("কমপক্ষে একজন শিক্ষার্থী নির্বাচন করুন!");
    }
    if (!window.confirm(`আপনি কি নিশ্চিত নির্বাচিত ${selectedPromoStudents.length} জন শিক্ষার্থীকে "${promoDestClass}" (শিক্ষাবর্ষ: ${promoDestYear}) তে প্রমোশন দিতে চান?`)) return;
    
    setSubmitting(true);
    try {
      const promises = selectedPromoStudents.map(studentId => {
        const docRef = doc(db, 'schools', schoolId, 'students', studentId);
        const existingStd = promoStudents.find(s => s.id === studentId);
        const prevHist = existingStd?.academicHistory || [];
        const newHistEntry = {
          fromClass: promoSourceClass,
          fromSection: promoSourceSection || existingStd?.aSection || '',
          fromRoll: existingStd?.aRoll || '',
          fromYear: existingStd?.aYear || new Date().getFullYear().toString(),
          toClass: promoDestClass,
          toSection: promoDestSection || '',
          toYear: promoDestYear,
          promotedAt: new Date().toISOString()
        };

        const promoUpdates = { 
          aClass: promoDestClass,
          aSection: promoDestSection || '',
          aYear: promoDestYear,
          admissionType: 'readmission',
          isPromoted: true,
          lastPromotedAt: new Date().toISOString(),
          academicHistory: [...prevHist, newHistEntry]
        };

        return updateDoc(docRef, promoUpdates).then(() => ({ studentId, promoUpdates }));
      });
      const updatedResults = await Promise.all(promises);
      const promoMap = new Map(updatedResults.map(r => [r.studentId, r.promoUpdates]));
      updateStudentsAndCache(prev => prev.map(s => (promoMap.has(s.id) ? { ...s, ...promoMap.get(s.id) } : s)));
      toast.success(`সফলভাবে ${selectedPromoStudents.length} জন শিক্ষার্থীকে ${promoDestClass} এ প্রমোশন দেওয়া হয়েছে! (রি-এডমিশন কার্ডে যুক্ত হয়েছে)`);
      // clear selection
      setPromoSourceClass('');
      setPromoSourceSection('');
      setPromoDestClass('');
      setPromoDestSection('');
      setPromoStudents([]);
      setSelectedPromoStudents([]);
      setHasSearchedPromo(false);
    } catch (e) {
      console.error(e);
      toast.error("প্রমোশন করতে সমস্যা হয়েছে: " + (e.message || ''));
    }
    setSubmitting(false);
  };

  const fetchPromoStudents = async () => {
    if (!promoSourceClass) {
      return toast.error("অনুগ্রহ করে Source Class (বর্তমান শ্রেণি) নির্বাচন করুন!");
    }
    setLoading(true);
    setHasSearchedPromo(true);
    setPromoStudents([]);
    setSelectedPromoStudents([]);
    try {
      // Optimized: Query specific class first
      let q = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', promoSourceClass));
      let querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        // Fallback for case variation
        const allQ = query(collection(db, 'schools', schoolId, 'students'));
        querySnapshot = await getDocs(allQ);
      }
      const list = [];
      const targetClass = promoSourceClass.trim().toLowerCase();
      const targetSection = (promoSourceSection || '').trim().toLowerCase();

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const stdClass = (data.aClass || '').trim().toLowerCase();
        
        if (stdClass === targetClass) {
          if (targetSection) {
            const stdSec = (data.aSection || '').trim().toLowerCase();
            if (stdSec !== targetSection) {
              return; // Skip if section doesn't match
            }
          }
          list.push({ id: doc.id, ...data });
        }
      });

      list.sort((a,b) => (Number(a.aRoll) || 0) - (Number(b.aRoll) || 0));
      setPromoStudents(list);
      setSelectedPromoStudents(list.map(s => s.id)); // select all by default

      if (list.length === 0) {
        toast.error(`"${promoSourceClass}" ${promoSourceSection ? `(শাখা: ${promoSourceSection})` : ''} শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি!`);
      } else {
        toast.success(`মোট ${list.length} জন শিক্ষার্থী পাওয়া গেছে!`);
      }
    } catch (error) {
      console.error("Error fetching students for promotion:", error);
      toast.error("শিক্ষার্থী লোড করতে সমস্যা হয়েছে: " + (error.message || ''));
    }
    setLoading(false);
  };

  const handleTogglePromoStudent = (id) => {
    setSelectedPromoStudents(prev => 
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  // ============================
  // BULK EXCEL UPLOAD
  // ============================
  const handleDownloadTemplate = () => {
    const worksheet = XLSX.utils.json_to_sheet([{
      Year: new Date().getFullYear().toString(),
      Class: 'Class 6',
      Section: 'A',
      Roll: '101',
      RegId: '269A-101',
      AdmissionDate: '15-08-2026',
      NameEn: 'John Doe',
      NameBn: 'জন ডো',
      FatherEn: 'Father Name',
      FatherBn: 'পিতার নাম',
      MotherEn: 'Mother Name',
      MotherBn: 'মাতার নাম',
      DOB: '12-05-2010',
      Gender: 'Male',
      Religion: 'Islam',
      BloodGroup: 'A+',
      Mobile: '01712345678',
      Email: 'example@email.com',
      RFID: 'AB1234',
      AddressBn: 'ঠিকানা (বাংলা)',
      AddressEn: 'Address (English)'
    }]);
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Students");
    XLSX.writeFile(workbook, "Bulk_Admission_Template.xlsx");
  };

  const handleBulkUpload = async (e) => {
    e.preventDefault();
    if (!bulkFile) return alert("Please select an Excel file.");
    
    setLoading(true);
    setBulkStats(null);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // raw: false ensures dates and formatted numbers are read as strings
        const json = XLSX.utils.sheet_to_json(worksheet, { raw: false });

        let successCount = 0;
        let errorCount = 0;
        
        for (let i = 0; i < json.length; i++) {
          const row = json[i];
          if (!row.Class || !row.RegId || !row.NameEn) {
            errorCount++;
            continue;
          }

          let mobile = (row.Mobile || '').toString().trim();
          // if excel stripped the leading zero from a BD number
          if (mobile.length === 10 && mobile.startsWith('1')) {
            mobile = '0' + mobile;
          }

          let admDate = (row.AdmissionDate || '').toString().trim();
          if(!admDate) admDate = new Date().toISOString().split('T')[0];
          // attempt to convert DD-MM-YYYY to YYYY-MM-DD if needed, but keeping text is fine for display

          const rawType = String(row.AdmissionType || row.Type || '').trim().toLowerCase();
          const admType = (rawType === 'readmission' || rawType === 're-admission' || rawType === 'old' || rawType === 'promoted')
            ? 'readmission'
            : 'new';

          const studentData = {
            admissionType: admType,
            aYear: (row.Year || new Date().getFullYear()).toString(),
            aClass: row.Class.toString(),
            aSection: (row.Section || '').toString(),
            aRoll: (row.Roll || '').toString(),
            aRegId: row.RegId.toString(),
            aDate: admDate,
            aNameEn: (row.NameEn || '').toString(),
            aNameBn: (row.NameBn || '').toString(),
            aFatherEn: (row.FatherEn || '').toString(),
            aFatherBn: (row.FatherBn || '').toString(),
            aMotherEn: (row.MotherEn || '').toString(),
            aMotherBn: (row.MotherBn || '').toString(),
            aDob: (row.DOB || '').toString(),
            aGender: (row.Gender || '').toString(),
            aReligion: (row.Religion || '').toString(),
            aBlood: (row.BloodGroup || '').toString(),
            aMobile: mobile,
            aEmail: (row.Email || '').toString(),
            aRfid: (row.RFID || '').toString(),
            aAddress: (row.AddressBn || '').toString(),
            aAddressEn: (row.AddressEn || '').toString(),
            aPassword: (row.Password || '').toString(),
            photoUrl: (row.PhotoUrl || '').toString()
          };

          try {
            const stRef = collection(db, 'schools', schoolId, 'students');
            const q = query(stRef, where('aRegId', '==', studentData.aRegId));
            const qSnap = await getDocs(q);
            
            if (!qSnap.empty) {
               // Overwrite the existing student record
               const docId = qSnap.docs[0].id;
               await updateDoc(doc(db, 'schools', schoolId, 'students', docId), studentData);
            } else {
               // Add new student
               await addDoc(stRef, studentData);
            }
            successCount++;
          } catch(err) {
            console.error(err);
            errorCount++;
          }
        }
        
        setLoading(false);
        setBulkStats({ success: successCount, error: errorCount });
        alert(`Bulk Upload Complete!\nSuccess: ${successCount}\nFailed: ${errorCount}`);
        setBulkFile(null);
        fetchStudents({ silent: true });
      };
      reader.readAsArrayBuffer(bulkFile);
    } catch(err) {
      console.error(err);
      alert("Error processing Excel file.");
      setLoading(false);
    }
  };


  const uniqueClasses = [...new Set(classes.map(c => c.name))];
  const availableSections = formData.aClass ? 
    (classes.filter(c => c.name === formData.aClass && c.section).map(c => c.section)) : [];

  const admissionSummary = useMemo(() => {
    let newCount = 0;
    let reAdmissionCount = 0;
    let promotedCount = 0;
    for (let i = 0; i < students.length; i++) {
      const std = students[i];
      if (isReAdmissionStudent(std)) {
        reAdmissionCount++;
        if (isPromotedStudent(std)) promotedCount++;
      } else {
        newCount++;
      }
    }
    return { newCount, reAdmissionCount, promotedCount, total: students.length };
  }, [students]);

  const filteredListStudents = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return students.filter(std => {
      if (filterClass && std.aClass !== filterClass) return false;
      const isReAdm = isReAdmissionStudent(std);
      if (filterAdmissionType === 'new' && isReAdm) return false;
      if (filterAdmissionType === 'readmission' && !isReAdm) return false;
      if (q) {
        const hay = `${std.aNameEn || ''} ${std.aNameBn || ''} ${std.aRegId || ''} ${std.aRoll || ''} ${std.aMobile || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, filterClass, filterAdmissionType, listSearch]);

  const visibleListStudents = useMemo(
    () => filteredListStudents.slice(0, listDisplayLimit),
    [filteredListStudents, listDisplayLimit]
  );

  return (
    <div>
      {/* 2 Summary Cards: New Admission vs Re-Admission & Promotion */}
      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginTop: '14px', marginBottom: '16px' }}>
        <div
          onClick={() => {
            setFilterAdmissionType(prev => (activeTab === 'listAdm' && prev === 'new' ? 'all' : 'new'));
            setActiveTab('listAdm');
            setListDisplayLimit(100);
          }}
          style={{
            background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
            color: '#ffffff',
            borderRadius: '14px',
            padding: '18px 22px',
            cursor: 'pointer',
            boxShadow: filterAdmissionType === 'new' && activeTab === 'listAdm'
              ? '0 0 0 4px rgba(16, 185, 129, 0.35), 0 10px 24px rgba(5, 150, 105, 0.25)'
              : '0 6px 18px rgba(5, 150, 105, 0.18)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="নতুন ভর্তিকৃত শিক্ষার্থীদের তালিকা দেখতে ক্লিক করুন"
        >
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', opacity: 0.92, letterSpacing: '0.2px' }}>
              🆕 নতুন ভর্তি শিক্ষার্থী (New Admission)
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', margin: '4px 0 2px', lineHeight: 1.1 }}>
              {admissionSummary.newCount} <span style={{ fontSize: '15px', fontWeight: '600' }}>জন</span>
            </div>
            <div style={{ fontSize: '12px', opacity: 0.9 }}>
              মোট {admissionSummary.total} জন শিক্ষার্থীর মধ্যে নতুন ভর্তি • তালিকা দেখতে ক্লিক করুন
            </div>
          </div>
          <div style={{ fontSize: '36px', background: 'rgba(255,255,255,0.18)', width: '58px', height: '58px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            🎓
          </div>
        </div>

        <div
          onClick={() => {
            setFilterAdmissionType(prev => (activeTab === 'listAdm' && prev === 'readmission' ? 'all' : 'readmission'));
            setActiveTab('listAdm');
            setListDisplayLimit(100);
          }}
          style={{
            background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)',
            color: '#ffffff',
            borderRadius: '14px',
            padding: '18px 22px',
            cursor: 'pointer',
            boxShadow: filterAdmissionType === 'readmission' && activeTab === 'listAdm'
              ? '0 0 0 4px rgba(99, 102, 241, 0.35), 0 10px 24px rgba(79, 70, 229, 0.25)'
              : '0 6px 18px rgba(79, 70, 229, 0.18)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
          }}
          title="রি-এডমিশন ও প্রমোশনপ্রাপ্ত শিক্ষার্থীদের তালিকা দেখতে ক্লিক করুন"
        >
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', opacity: 0.92, letterSpacing: '0.2px' }}>
              🔄 পুরাতন / রি-এডমিশন (প্রমোশনসহ)
            </div>
            <div style={{ fontSize: '32px', fontWeight: '900', margin: '4px 0 2px', lineHeight: 1.1 }}>
              {admissionSummary.reAdmissionCount} <span style={{ fontSize: '15px', fontWeight: '600' }}>জন</span>
            </div>
            <div style={{ fontSize: '12px', opacity: 0.9 }}>
              প্রমোশন: {admissionSummary.promotedCount} জন • রি-এডমিশন: {Math.max(0, admissionSummary.reAdmissionCount - admissionSummary.promotedCount)} জন • ক্লিক করুন
            </div>
          </div>
          <div style={{ fontSize: '36px', background: 'rgba(255,255,255,0.18)', width: '58px', height: '58px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            🔄
          </div>
        </div>
      </div>

      <div className={styles.tabContainer} style={{ flexWrap: 'wrap', marginTop: '6px' }}>
        <button className={`${styles.tabBtn} ${activeTab === 'newAdm' ? styles.active : ''}`} onClick={() => { setActiveTab('newAdm'); setFormData(getInitialForm()); setPhotoPreview(null); }}>Admission</button>
        <button className={`${styles.tabBtn} ${activeTab === 'editAdm' ? styles.active : ''}`} onClick={() => setActiveTab('editAdm')}>Update Info</button>
        <button className={`${styles.tabBtn} ${activeTab === 'listAdm' ? styles.active : ''}`} onClick={() => setActiveTab('listAdm')}>Student List</button>
        <button className={`${styles.tabBtn} ${activeTab === 'printAdm' ? styles.active : ''}`} onClick={() => setActiveTab('printAdm')}>Print Form</button>
        <button className={`${styles.tabBtn} ${activeTab === 'promo' ? styles.active : ''}`} onClick={() => setActiveTab('promo')}>Promotion</button>
        <button className={`${styles.tabBtn} ${activeTab === 'bulkAdm' ? styles.active : ''}`} onClick={() => setActiveTab('bulkAdm')}>Bulk Import (Excel)</button>
      </div>

      {(activeTab === 'newAdm' || activeTab === 'editAdm') && (
        <div className={styles.card}>
          {activeTab === 'editAdm' && (
            <div className={styles.editSearchBox} style={{ marginBottom: '20px', padding: '15px', background: '#f8fafc', borderRadius: '10px' }}>
              <label style={{ fontWeight: 'bold' }}>Registration ID দিয়ে খুঁজুন:</label>
              <div className={styles.inputGroupRow} style={{ marginTop: '10px', display: 'flex', gap: '10px' }}>
                <input type="text" value={searchRegId} onChange={(e) => setSearchRegId(e.target.value)} placeholder="e.g. 269A-001" style={{ flex: 1, padding: '10px', borderRadius: '5px', border: '1px solid #ccc' }} />
                <button type="button" onClick={handleSearchEdit} className={styles.btnSubmit} style={{ width: 'auto', margin: 0 }}>{loading ? 'খুঁজছে...' : 'খুঁজুন'}</button>
              </div>
            </div>
          )}

          <div className={styles.cardTitle} style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '10px' }}>
            {activeTab === 'newAdm' ? 'শিক্ষার্থী ভর্তি ফরম' : 'তথ্য সংশোধন ফরম'}
          </div>

          <form onSubmit={handleFormSubmit}>
            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label>ভর্তির ধরন *</label>
                <select name="admissionType" value={formData.admissionType || 'new'} onChange={handleInputChange} required>
                  <option value="new">🆕 নতুন ভর্তি (New Admission)</option>
                  <option value="readmission">🔄 পুরাতন / রি-এডমিশন (Re-Admission)</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>শিক্ষাবর্ষ *</label>
                <input type="text" name="aYear" value={formData.aYear} onChange={handleInputChange} required />
              </div>
              <div className={styles.formGroup}>
                <label>শ্রেণি *</label>
                <select name="aClass" value={formData.aClass} onChange={handleInputChange} required>
                  <option value="">নির্বাচন করুন</option>
                  {uniqueClasses.map((cls, idx) => (
                    <option key={idx} value={cls}>{cls}</option>
                  ))}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>শাখা</label>
                <select name="aSection" value={formData.aSection} onChange={handleInputChange}>
                  <option value="">শাখা নেই</option>
                  {availableSections.map((sec, idx) => (
                    <option key={idx} value={sec}>{sec}</option>
                  ))}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>রোল নম্বর</label>
                <div className={styles.inputGroupRow} style={{ display: 'flex', gap: '5px' }}>
                  <input type="number" name="aRoll" value={formData.aRoll} onChange={handleInputChange} style={{ flex: 1 }} required />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label>রেজিস্ট্রেশন আইডি *</label>
                <div className={styles.inputGroupRow} style={{ display: 'flex', gap: '5px' }}>
                  <input type="text" name="aRegId" value={formData.aRegId} onChange={handleInputChange} style={{ flex: 1 }} required />
                </div>
              </div>
              <div className={styles.formGroup}>
                <label>ভর্তির তারিখ</label>
                <input type="date" name="aDate" value={formData.aDate} onChange={handleInputChange} required />
              </div>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.formGroup}><label>নাম (English) *</label><input type="text" name="aNameEn" value={formData.aNameEn} onChange={handleInputChange} required /></div>
              <div className={styles.formGroup}><label>নাম (বাংলা) *</label><input type="text" name="aNameBn" value={formData.aNameBn} onChange={handleInputChange} required /></div>
              <div className={styles.formGroup}><label>পিতার নাম (English)</label><input type="text" name="aFatherEn" value={formData.aFatherEn} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>পিতার নাম (বাংলা)</label><input type="text" name="aFatherBn" value={formData.aFatherBn} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>মাতার নাম (English)</label><input type="text" name="aMotherEn" value={formData.aMotherEn} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>মাতার নাম (বাংলা)</label><input type="text" name="aMotherBn" value={formData.aMotherBn} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>জন্ম তারিখ</label><input type="date" name="aDob" value={formData.aDob} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>লিঙ্গ (Gender)</label>
                <select name="aGender" value={formData.aGender} onChange={handleInputChange}>
                  <option value="">নির্বাচন করুন</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className={styles.formGroup}><label>ধর্ম (Religion)</label>
                <select name="aReligion" value={formData.aReligion} onChange={handleInputChange}>
                  <option value="">নির্বাচন করুন</option>
                  <option value="Islam">Islam</option>
                  <option value="Hinduism">Hinduism</option>
                  <option value="Christianity">Christianity</option>
                  <option value="Buddhism">Buddhism</option>
                </select>
              </div>
              <div className={styles.formGroup}><label>রক্তের গ্রুপ</label>
                <select name="aBlood" value={formData.aBlood} onChange={handleInputChange}>
                  <option value="">নির্বাচন করুন</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                </select>
              </div>
              <div className={styles.formGroup}><label>মোবাইল নম্বর *</label><input type="text" name="aMobile" value={formData.aMobile} onChange={handleInputChange} required /></div>
              <div className={styles.formGroup}><label>ইমেইল (ঐচ্ছিক)</label><input type="email" name="aEmail" placeholder="example@email.com" value={formData.aEmail} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>লগইন পাসওয়ার্ড</label><input type="text" name="aPassword" placeholder="e.g. 123456" value={formData.aPassword} onChange={handleInputChange} /></div>
              <div className={styles.formGroup}><label>RFID / বায়োমেট্রিক আইডি (মেশিনের নম্বর)</label><input type="text" name="aRfid" placeholder="যেমন: 77 বা কার্ড নং" value={formData.aRfid} onChange={handleInputChange} /></div>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.formGroup}><label>ঠিকানা (বাংলা) *</label><textarea name="aAddress" value={formData.aAddress} onChange={handleInputChange} style={{ padding: '10px', minHeight: '80px', borderRadius: '8px', border: '2px solid #e2e8f0' }} required></textarea></div>
              <div className={styles.formGroup}><label>ঠিকানা (English) *</label><textarea name="aAddressEn" value={formData.aAddressEn} onChange={handleInputChange} style={{ padding: '10px', minHeight: '80px', borderRadius: '8px', border: '2px solid #e2e8f0' }} required></textarea></div>
            </div>

            <div className={`${styles.formGroup} ${styles.formGroupFull}`} style={{ marginBottom: '20px', marginTop: '20px' }}>
              <label>শিক্ষার্থীর ছবির URL (অথবা ছবি আপলোড করুন)</label>
              
              <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
                <input 
                  type="text" 
                  name="photoUrl" 
                  value={formData.photoUrl} 
                  onChange={handlePhotoUrlChange} 
                  placeholder="https://example.com/photo.jpg" 
                  style={{ padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', flex: '1' }}
                />
                
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  accept="image/*" 
                  style={{ display: 'none' }} 
                  onChange={handleImageUploadDirect} 
                />
                <button 
                  type="button" 
                  onClick={() => fileInputRef.current?.click()}
                  style={{ padding: '10px 15px', background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? '⏳ Uploading...' : '📁 Upload Image'}
                </button>
              </div>

              {photoPreview && (
                <div style={{ textAlign: 'center' }}>
                  <img src={photoPreview} style={{ display: 'inline-block', width: '100px', height: '100px', objectFit: 'cover', borderRadius: '10px' }} alt="Preview" onError={(e) => e.target.style.display = 'none'} />
                </div>
              )}
            </div>
            
            <button type="submit" className={styles.btnSubmit} disabled={submitting}>
              {submitting ? '⏳ প্রসেসিং হচ্ছে...' : (activeTab === 'newAdm' ? '💾 ভর্তি সম্পন্ন করুন' : '💾 তথ্য আপডেট করুন')}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'listAdm' && (
        <div className={styles.card}>
          <div className={`${styles.cardTitle} no-print`} style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <span>
              সকল শিক্ষার্থীর তালিকা ({filteredListStudents.length} জন)
              {filterAdmissionType === 'new' && <span style={{ marginLeft: '8px', fontSize: '12px', background: '#d1fae5', color: '#065f46', padding: '3px 10px', borderRadius: '999px' }}>🆕 নতুন ভর্তি</span>}
              {filterAdmissionType === 'readmission' && <span style={{ marginLeft: '8px', fontSize: '12px', background: '#e0e7ff', color: '#3730a3', padding: '3px 10px', borderRadius: '999px' }}>🔄 রি-এডমিশন ও প্রমোশন</span>}
            </span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="নাম, রোল, আইডি বা মোবাইল দিয়ে খুঁজুন..."
                value={listSearch}
                onChange={(e) => { setListSearch(e.target.value); setListDisplayLimit(100); }}
                style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', minWidth: '210px', fontSize: '13px' }}
              />
              <select
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '600', fontSize: '13px' }}
                value={filterAdmissionType}
                onChange={(e) => { setFilterAdmissionType(e.target.value); setListDisplayLimit(100); }}
              >
                <option value="all">সকল ধরন ({admissionSummary.total})</option>
                <option value="new">🆕 নতুন ভর্তি ({admissionSummary.newCount})</option>
                <option value="readmission">🔄 রি-এডমিশন / প্রমোশন ({admissionSummary.reAdmissionCount})</option>
              </select>
              <select 
                style={{ padding: '8px', borderRadius: '5px', border: '1px solid #ccc' }}
                value={filterClass}
                onChange={(e) => { setFilterClass(e.target.value); setListDisplayLimit(100); }}
              >
                <option value="">All Classes</option>
                {Array.isArray(classes) ? classes.map((c, i) => {
                  const className = typeof c === 'string' ? c : c.name;
                  const classSection = typeof c === 'object' && c.section ? ` (${c.section})` : '';
                  const key = typeof c === 'object' && c.id ? c.id : i;
                  return <option key={key} value={className}>{className}{classSection}</option>;
                }) : null}
              </select>
              <button onClick={() => fetchStudents()} style={{ padding: '8px 12px', background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }} title="তালিকা রিফ্রেশ করুন">🔄</button>
              <button onClick={handlePrint} style={{ padding: '8px 15px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>🖨️ Print List</button>
            </div>
          </div>
          
          <div className="print-section">
            {/* Print Header */}
            <div className="print-header">
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <h2 style={{ fontSize: '24px', margin: '0' }}>{schoolConfig?.schoolNameEn || schoolConfig?.schoolNameBn || 'Your School Name'}</h2>
                <p style={{ margin: '5px 0' }}>{schoolConfig?.addressEn || schoolConfig?.addressBn || 'School Address'}</p>
                <p style={{ margin: '0' }}>Mobile: {schoolConfig?.phone || 'N/A'}</p>
                <h3 style={{ marginTop: '15px', borderBottom: '1px solid #ccc', display: 'inline-block', paddingBottom: '5px' }}>
                  Student List {filterClass ? `- Class ${filterClass}` : '- All Classes'} {filterAdmissionType === 'new' ? '(নতুন ভর্তি)' : filterAdmissionType === 'readmission' ? '(রি-এডমিশন ও প্রমোশন)' : ''}
                </h3>
              </div>
            </div>

            {loading && students.length === 0 ? (
              <p className="no-print">Loading students...</p>
            ) : (
              <>
                <div style={{ overflowX: 'auto', border: '1.5px solid #cbd5e1', borderRadius: '12px', background: '#ffffff' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '860px', color: '#0f172a', background: '#ffffff' }}>
                    <thead>
                      <tr style={{ background: '#004d99', color: '#ffffff', borderBottom: '2px solid #002244' }}>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Reg ID</th>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Name</th>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Type</th>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Class</th>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Roll</th>
                        <th style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Mobile</th>
                        <th className="no-print" style={{ padding: '14px 16px', color: '#ffffff', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleListStudents.map(std => {
                        const isReAdm = isReAdmissionStudent(std);
                        const isProm = isPromotedStudent(std);
                        return (
                          <tr key={std.id} style={{ borderBottom: '1px solid #e2e8f0', color: '#0f172a' }}>
                            <td style={{ padding: '14px 16px', fontWeight: '800', color: '#0f172a' }}>{std.aRegId}</td>
                            <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '700' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                {std.photoUrl && <img src={std.photoUrl} alt="std" loading="lazy" style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #cbd5e1' }} className="no-print" />}
                                <span style={{ color: '#0f172a', fontWeight: '700' }}>{std.aNameEn || std.aNameBn}</span>
                              </div>
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              <span style={{
                                padding: '3px 10px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: '800',
                                background: isReAdm ? '#e0e7ff' : '#d1fae5',
                                color: isReAdm ? '#3730a3' : '#065f46',
                                border: `1px solid ${isReAdm ? '#c7d2fe' : '#a7f3d0'}`,
                                whiteSpace: 'nowrap'
                              }}>
                                {isProm ? '🚀 প্রমোশন / রি-এডমিশন' : isReAdm ? '🔄 রি-এডমিশন' : '🆕 নতুন ভর্তি'}
                              </span>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '700' }}>
                              <span style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '3px 10px', borderRadius: '12px', fontSize: '12.5px', fontWeight: '800' }}>
                                {std.aClass} {std.aSection && `(${std.aSection})`}
                              </span>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '700' }}>{std.aRoll}</td>
                            <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '600' }}>{std.aMobile || '-'}</td>
                            <td className="no-print" style={{ padding: '14px 16px' }}>
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button onClick={() => { setActiveTab('editAdm'); setSearchRegId(std.aRegId); setFormData({ ...getInitialForm(), ...std, admissionType: isReAdm ? 'readmission' : 'new' }); setPhotoPreview(std.photoUrl || null); }} style={{ padding: '6px 14px', background: '#2563eb', color: '#ffffff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '12px' }}>Edit</button>
                                <button onClick={() => handleDeleteStudent(std.id, std.aNameEn)} style={{ padding: '6px 14px', background: '#dc2626', color: '#ffffff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', fontSize: '12px' }}>Delete</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {visibleListStudents.length === 0 && <tr><td colSpan="7" style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontWeight: '600' }}>কোনো শিক্ষার্থী পাওয়া যায়নি।</td></tr>}
                    </tbody>
                  </table>
                </div>
                {filteredListStudents.length > visibleListStudents.length && (
                  <div className="no-print" style={{ textAlign: 'center', marginTop: '14px', display: 'flex', gap: '10px', justifyContent: 'center' }}>
                    <button
                      onClick={() => setListDisplayLimit(prev => prev + 150)}
                      style={{ padding: '8px 18px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                    >
                      আরও ১৫০ জন দেখুন ({visibleListStudents.length}/{filteredListStudents.length})
                    </button>
                    <button
                      onClick={() => setListDisplayLimit(filteredListStudents.length)}
                      style={{ padding: '8px 18px', background: '#f8fafc', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '8px', cursor: 'pointer', fontWeight: '700' }}
                    >
                      সবগুলো দেখুন ({filteredListStudents.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'printAdm' && (
        <div className={styles.card}>
          <div className="no-print">
            <div className={styles.cardTitle}>ভর্তি ফরম প্রিন্ট</div>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
              <input type="text" value={searchRegId} onChange={e => setSearchRegId(e.target.value)} placeholder="রেজিস্ট্রেশন আইডি দিন..." style={{ flex: 1, padding: '12px', borderRadius: '5px', border: '1px solid #ccc' }} />
              <button onClick={handleSearchPrint} className={styles.btnSubmit} style={{ width: 'auto', margin: 0 }}>🔍 খুঁজুন</button>
            </div>
          </div>
          
          {printStudent && (
            <div className="print-section" style={{ border: '1px solid #ccc', padding: '40px', borderRadius: '10px', background: 'white' }}>
              {/* Header */}
              <div style={{ textAlign: 'center', marginBottom: '30px', borderBottom: '2px solid #004d99', paddingBottom: '20px' }}>
                <h1 style={{ color: '#004d99', fontSize: '28px', margin: '0 0 10px 0' }}>{schoolConfig?.schoolNameEn || schoolConfig?.schoolNameBn || 'Your School Name'}</h1>
                <p style={{ margin: '5px 0', fontSize: '16px' }}>{schoolConfig?.addressEn || schoolConfig?.addressBn || 'School Address'}</p>
                <p style={{ margin: '0', fontSize: '14px' }}>Phone: {schoolConfig?.phone || 'N/A'} | Email: {schoolConfig?.email || 'N/A'}</p>
                <div style={{ marginTop: '20px', display: 'inline-block', background: '#004d99', color: 'white', padding: '8px 20px', borderRadius: '20px', fontWeight: 'bold' }}>
                  ADMISSION FORM - {printStudent.aYear}
                </div>
              </div>

              {/* Student Info */}
              <table style={{ width: '100%', marginBottom: '30px' }}>
                <tbody>
                  <tr>
                    <td style={{ verticalAlign: 'top' }}>
                      <table style={{ width: '100%', fontSize: '16px', lineHeight: '2' }}>
                        <tbody>
                          <tr><td style={{ width: '150px', fontWeight: 'bold' }}>Registration ID</td><td>: {printStudent.aRegId}</td></tr>
                          <tr><td style={{ fontWeight: 'bold' }}>Student Name</td><td>: {printStudent.aNameEn}</td></tr>
                          <tr><td style={{ fontWeight: 'bold' }}>Class & Section</td><td>: {printStudent.aClass} {printStudent.aSection && `(${printStudent.aSection})`}</td></tr>
                          <tr><td style={{ fontWeight: 'bold' }}>Roll Number</td><td>: {printStudent.aRoll}</td></tr>
                        </tbody>
                      </table>
                    </td>
                    <td style={{ width: '120px', verticalAlign: 'top', textAlign: 'right' }}>
                      <div style={{ width: '120px', height: '140px', border: '2px solid #ccc', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', overflow: 'hidden' }}>
                        {printStudent.photoUrl ? (
                          <img src={printStudent.photoUrl} alt="Student" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                        ) : (
                          <span style={{ color: '#999', fontSize: '12px' }}>Student<br/>Photo</span>
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>

              <table style={{ width: '100%', fontSize: '16px', lineHeight: '2', marginBottom: '40px' }}>
                <tbody>
                  <tr><td style={{ width: '200px', fontWeight: 'bold' }}>Father's Name</td><td>: {printStudent.aFatherEn}</td></tr>
                  <tr><td style={{ fontWeight: 'bold' }}>Mother's Name</td><td>: {printStudent.aMotherEn}</td></tr>
                  <tr><td style={{ fontWeight: 'bold' }}>Date of Birth</td><td>: {printStudent.aDob}</td></tr>
                  <tr><td style={{ fontWeight: 'bold' }}>Gender & Blood Grp</td><td>: {printStudent.aGender} | {printStudent.aBlood}</td></tr>
                  <tr><td style={{ fontWeight: 'bold' }}>Mobile Number</td><td>: {printStudent.aMobile}</td></tr>
                  <tr><td style={{ fontWeight: 'bold' }}>Address</td><td>: {printStudent.aAddressEn || printStudent.aAddress}</td></tr>
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '80px', paddingTop: '20px' }}>
                <div style={{ borderTop: '1px solid #000', width: '200px', textAlign: 'center' }}>Student / Guardian Signature</div>
                <div style={{ borderTop: '1px solid #000', width: '200px', textAlign: 'center' }}>Principal Signature</div>
              </div>

              <div style={{ marginTop: '40px', padding: '15px', background: '#f8fafc', borderLeft: '4px solid #004d99', borderRadius: '4px' }}>
                <p style={{ margin: 0, fontSize: '14px', color: '#333' }}>
                  <strong>বিঃদ্রঃ</strong> ভর্তির সময় অবশ্যই শিক্ষার্থীর ২ কপি পাসপোর্ট সাইজের ছবি, জন্ম নিবন্ধন সনদের ফটোকপি এবং নির্ধারিত ভর্তি ফি অফিসে জমা দিয়ে ভর্তি নিশ্চিত করতে হবে। বিস্তারিত তথ্যের জন্য অফিস কক্ষে যোগাযোগ করুন।
                </p>
              </div>

              <div className="no-print" style={{ textAlign: 'center', marginTop: '30px' }}>
                <button onClick={handlePrint} className={styles.btnSubmit} style={{ width: '200px' }}>🖨️ Print Form</button>
              </div>
            </div>
          )}
        </div>
      )}
      {activeTab === 'promo' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>Student Promotion System</div>
          
          <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap', marginBottom: '20px', alignItems: 'flex-end', background: '#f8fafc', padding: '20px', borderRadius: '10px' }}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Source Class (Current)</label>
              <select value={promoSourceClass} onChange={e => { setPromoSourceClass(e.target.value); setPromoSourceSection(''); }} style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #cbd5e1' }}>
                <option value="">Select Class</option>
                {uniqueClasses.map((cls, idx) => <option key={idx} value={cls}>{cls}</option>)}
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Source Section</label>
              <select value={promoSourceSection} onChange={e => setPromoSourceSection(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '5px', border: '1px solid #cbd5e1' }}>
                <option value="">All Sections / None</option>
                {classes.filter(c => c.name === promoSourceClass && c.section).map((c, idx) => (
                  <option key={idx} value={c.section}>{c.section}</option>
                ))}
              </select>
            </div>
            <button onClick={fetchPromoStudents} disabled={loading} className={styles.btnSubmit} style={{ width: 'auto', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              {loading ? '⏳ লোড হচ্ছে...' : '📋 Get Students'}
            </button>
          </div>

          {hasSearchedPromo && promoStudents.length === 0 && !loading && (
            <div style={{
              padding: '30px 20px',
              textAlign: 'center',
              background: '#ffffff',
              border: '1.5px dashed #cbd5e1',
              borderRadius: '12px',
              color: '#64748b',
              marginTop: '15px'
            }}>
              <div style={{ fontSize: '36px', marginBottom: '8px' }}>📂</div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#1e293b' }}>কোনো শিক্ষার্থী পাওয়া যায়নি!</div>
              <p style={{ margin: '6px 0 0 0', fontSize: '14px' }}>
                "{promoSourceClass}" {promoSourceSection ? `শাখা: ${promoSourceSection}` : ''} এ বর্তমানে কোনো শিক্ষার্থী তালিকাভুক্ত নেই। শাখা ড্রপডাউনে "All Sections / None" নির্বাচন করে পুনরায় চেষ্টা করুন।
              </p>
            </div>
          )}

          {promoStudents.length > 0 && (
            <div style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px', flexWrap: 'wrap', gap: '15px' }}>
                <h3 style={{ margin: 0, color: 'var(--primary-color)' }}>Select Students ({selectedPromoStudents.length}/{promoStudents.length})</h3>
                
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ fontWeight: 'bold', color: 'var(--accent-red)' }}>Promote To:</label>
                  <select value={promoDestClass} onChange={e => { setPromoDestClass(e.target.value); setPromoDestSection(''); }} style={{ padding: '8px 15px', borderRadius: '5px', border: '2px solid var(--accent-red)' }}>
                    <option value="">Select Next Class</option>
                    {uniqueClasses.map((cls, idx) => <option key={idx} value={cls}>{cls}</option>)}
                  </select>
                  <select value={promoDestSection} onChange={e => setPromoDestSection(e.target.value)} style={{ padding: '8px 15px', borderRadius: '5px', border: '2px solid var(--accent-red)' }}>
                    <option value="">No Section</option>
                    {classes.filter(c => c.name === promoDestClass && c.section).map((c, idx) => (
                      <option key={idx} value={c.section}>{c.section}</option>
                    ))}
                  </select>
                  <input 
                    type="text" 
                    value={promoDestYear} 
                    onChange={e => setPromoDestYear(e.target.value)} 
                    placeholder="Year (e.g. 2027)" 
                    style={{ width: '100px', padding: '8px 10px', borderRadius: '5px', border: '2px solid var(--accent-red)', fontWeight: 'bold' }} 
                    title="পরবর্তী শিক্ষাবর্ষ"
                  />
                  <button onClick={handlePromoteStudents} disabled={submitting} style={{ padding: '10px 20px', background: 'var(--accent-red)', color: 'white', border: 'none', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' }}>
                    {submitting ? '⏳ Promoting...' : '🚀 Promote Selected'}
                  </button>
                </div>
              </div>

              <div style={{ overflowX: 'auto', maxHeight: '500px', border: '1.5px solid #cbd5e1', borderRadius: '12px', background: '#ffffff' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', color: '#0f172a', background: '#ffffff' }}>
                  <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', zIndex: 1 }}>
                    <tr style={{ borderBottom: '2px solid #cbd5e1' }}>
                      <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800' }}>
                        <input 
                          type="checkbox" 
                          checked={promoStudents.length > 0 && selectedPromoStudents.length === promoStudents.length} 
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedPromoStudents(promoStudents.map(s => s.id));
                            } else {
                              setSelectedPromoStudents([]);
                            }
                          }}
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          title="সবাইকে নির্বাচন করুন"
                        />
                      </th>
                      <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Roll</th>
                      <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Reg ID</th>
                      <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Name</th>
                      <th style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '800', fontSize: '13px', textTransform: 'uppercase' }}>Current Class</th>
                    </tr>
                  </thead>
                  <tbody>
                    {promoStudents.map(std => (
                      <tr key={std.id} style={{ borderBottom: '1px solid #e2e8f0', background: selectedPromoStudents.includes(std.id) ? '#eff6ff' : 'white', color: '#0f172a' }}>
                        <td style={{ padding: '14px 16px' }}>
                          <input 
                            type="checkbox" 
                            checked={selectedPromoStudents.includes(std.id)} 
                            onChange={() => handleTogglePromoStudent(std.id)} 
                            style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                          />
                        </td>
                        <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '700' }}>{std.aRoll}</td>
                        <td style={{ padding: '14px 16px', fontWeight: '800', color: '#0f172a' }}>{std.aRegId}</td>
                        <td style={{ padding: '14px 16px', color: '#0f172a', fontWeight: '700' }}>{std.aNameEn || std.aNameBn}</td>
                        <td style={{ padding: '14px 16px', color: '#0f172a' }}>
                          <span style={{ background: '#f1f5f9', color: '#1e293b', border: '1px solid #cbd5e1', padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: '700' }}>
                            {std.aClass}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
      
      {activeTab === 'bulkAdm' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>Bulk Import Students via Excel</div>
          <div style={{ marginBottom: '20px', padding: '15px', background: '#eff6ff', borderRadius: '8px', borderLeft: '4px solid #3b82f6' }}>
            <h4 style={{ margin: '0 0 10px 0', color: '#1e40af' }}>Instruction</h4>
            <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#334155' }}>
              First, download the Excel template. Fill in your students' data exactly matching the columns, then upload it back here.
              <br/><b>Required columns:</b> Class, RegId, NameEn.
            </p>
            <button onClick={handleDownloadTemplate} className={styles.btnAction} style={{ background: '#22c55e', width: 'auto', padding: '8px 15px' }}>
              📥 Download Excel Template
            </button>
          </div>

          <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
            <form onSubmit={handleBulkUpload} style={{ display: 'flex', flexDirection: 'column', gap: '15px', maxWidth: '400px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>Upload Filled Excel File</label>
                <input 
                  type="file" 
                  accept=".xlsx, .xls"
                  onChange={(e) => setBulkFile(e.target.files[0])}
                  style={{ width: '100%', padding: '10px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '5px' }}
                />
              </div>
              <button type="submit" disabled={loading || !bulkFile} className={styles.btnSubmit} style={{ width: '100%' }}>
                {loading ? '⏳ Processing & Uploading...' : '🚀 Upload Data'}
              </button>
            </form>

            {bulkStats && (
              <div style={{ marginTop: '20px', padding: '15px', background: '#ecfdf5', borderRadius: '8px', color: '#065f46' }}>
                <strong>Upload Result:</strong><br/>
                ✅ Successfully Added: {bulkStats.success}<br/>
                ❌ Failed/Skipped: {bulkStats.error}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default AdmissionSystem;
