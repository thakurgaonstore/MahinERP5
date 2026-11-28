import React, { useState, useEffect } from 'react';
import { 
  collection, addDoc, getDocs, doc, getDoc, updateDoc, deleteDoc, 
  serverTimestamp, query, where, orderBy 
} from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './TransportManager.module.css';
import { useAuth } from '../context/AuthContext';
import { 
  MdDirectionsBus, MdRoute, MdAdd, MdEdit, MdDelete, MdPrint, 
  MdSearch, MdPersonAdd, MdCheckCircle, MdCancel, MdRefresh,
  MdPhone, MdLocationOn, MdAttachMoney, MdGroup, MdShare
} from 'react-icons/md';
import { toast } from 'react-hot-toast';

const VEHICLE_TYPES = [
  'স্কুল বাস (School Bus)',
  'মিনিবাস (Mini Bus)',
  'মাইক্রোবাস (Microbus)',
  'পিকআপ / ভ্যান (Pickup / Van)',
  'অটো / সিএনজি (Auto / CNG)'
];

const DEFAULT_STOPS = [
  { name: 'কেন্দ্রীয় বাস টার্মিনাল', fare: 1200, pickupTime: '07:30 AM', dropTime: '02:30 PM' },
  { name: 'কলেজ মোড়', fare: 1000, pickupTime: '07:45 AM', dropTime: '02:15 PM' },
  { name: 'থানা চত্বর', fare: 800, pickupTime: '08:00 AM', dropTime: '02:00 PM' }
];

const TransportManager = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('routes'); // 'routes' | 'enrollments' | 'sheet'
  const [routes, setRoutes] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRouteFilter, setSelectedRouteFilter] = useState('all');

  // Route Add/Edit Modal
  const [routeModal, setRouteModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    routeName: '',
    vehicleNo: '',
    vehicleType: VEHICLE_TYPES[0],
    capacity: 35,
    driverName: '',
    driverPhone: '',
    helperName: '',
    helperPhone: '',
    stops: [...DEFAULT_STOPS],
    notes: ''
  });

  // Student Enrollment Modal
  const [enrollModal, setEnrollModal] = useState({
    isOpen: false,
    studentId: '',
    studentName: '',
    studentRoll: '',
    studentClass: '',
    guardianPhone: '',
    routeId: '',
    routeName: '',
    pickUpPoint: '',
    monthlyFare: 0,
    enrollDate: new Date().toISOString().split('T')[0],
    notes: ''
  });

  // Student Search inside Enrollment Modal
  const [stSearchTerm, setStSearchTerm] = useState('');
  const [stClassFilter, setStClassFilter] = useState('');

  // Fetch School Info & Initial Data
  useEffect(() => {
    if (!schoolId) return;

    const fetchSchoolInfo = async () => {
      try {
        const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (snap.exists()) setSchoolInfo(snap.data());
      } catch (e) {
        console.error(e);
      }
    };

    const fetchClasses = async () => {
      try {
        const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (snap.exists() && snap.data().classes) {
          setClasses(snap.data().classes);
        }
      } catch (e) {
        console.error(e);
      }
    };

    fetchSchoolInfo();
    fetchClasses();
    fetchRoutes();
    fetchEnrollments();
  }, [schoolId]);

  // Fetch Routes
  const fetchRoutes = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'transport_routes'), orderBy('routeName', 'asc'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setRoutes(list);
    } catch (e) {
      // Fallback without orderBy if index not ready
      try {
        const snap = await getDocs(collection(db, 'schools', schoolId, 'transport_routes'));
        const list = [];
        snap.forEach(d => list.push({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.routeName || '').localeCompare(b.routeName || ''));
        setRoutes(list);
      } catch (err) {
        console.error("Error fetching routes:", err);
      }
    }
    setLoading(false);
  };

  // Fetch Enrollments
  const fetchEnrollments = async () => {
    if (!schoolId) return;
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'transport_enrollments'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setEnrollments(list);
    } catch (e) {
      console.error("Error fetching enrollments:", e);
    }
  };

  // Fetch All Students
  const fetchAllStudents = async () => {
    if (!schoolId) return;
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'students'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setStudents(list);
    } catch (e) {
      console.error("Error fetching students:", e);
    }
  };

  // Open Route Modal for New Route
  const openNewRouteModal = () => {
    setRouteModal({
      isOpen: true,
      isEdit: false,
      id: null,
      routeName: '',
      vehicleNo: '',
      vehicleType: VEHICLE_TYPES[0],
      capacity: 35,
      driverName: '',
      driverPhone: '',
      helperName: '',
      helperPhone: '',
      stops: [
        { name: 'স্টপ ১: মেইন পয়েন্ট', fare: 1000, pickupTime: '07:30 AM', dropTime: '02:30 PM' },
        { name: 'স্টপ ২: মধ্যবর্তী মোড়', fare: 800, pickupTime: '07:45 AM', dropTime: '02:15 PM' }
      ],
      notes: ''
    });
  };

  // Open Route Modal for Edit
  const openEditRouteModal = (rt) => {
    setRouteModal({
      isOpen: true,
      isEdit: true,
      id: rt.id,
      routeName: rt.routeName || '',
      vehicleNo: rt.vehicleNo || '',
      vehicleType: rt.vehicleType || VEHICLE_TYPES[0],
      capacity: rt.capacity || 35,
      driverName: rt.driverName || '',
      driverPhone: rt.driverPhone || '',
      helperName: rt.helperName || '',
      helperPhone: rt.helperPhone || '',
      stops: rt.stops && rt.stops.length > 0 ? [...rt.stops] : [...DEFAULT_STOPS],
      notes: rt.notes || ''
    });
  };

  // Handle Stop Change in Route Modal
  const handleStopChange = (index, field, value) => {
    const updated = [...routeModal.stops];
    updated[index][field] = field === 'fare' ? (parseFloat(value) || 0) : value;
    setRouteModal({ ...routeModal, stops: updated });
  };

  // Add Stop
  const addStopRow = () => {
    setRouteModal({
      ...routeModal,
      stops: [
        ...routeModal.stops,
        { name: '', fare: 1000, pickupTime: '07:30 AM', dropTime: '02:30 PM' }
      ]
    });
  };

  // Remove Stop
  const removeStopRow = (index) => {
    if (routeModal.stops.length <= 1) {
      return toast.error("কমপক্ষে একটি পিক আপ পয়েন্ট থাকতে হবে!");
    }
    const updated = routeModal.stops.filter((_, i) => i !== index);
    setRouteModal({ ...routeModal, stops: updated });
  };

  // Save Route
  const handleSaveRoute = async (e) => {
    e.preventDefault();
    if (!routeModal.routeName.trim()) return toast.error("রুটের নাম লিখুন!");
    if (!routeModal.vehicleNo.trim()) return toast.error("গাড়ির নম্বর লিখুন!");

    // Validate stops
    for (let st of routeModal.stops) {
      if (!st.name.trim()) return toast.error("সকল পিক আপ পয়েন্টের নাম পূরণ করুন!");
      if (Number(st.fare) < 0) return toast.error("ভাড়ার পরিমাণ সঠিক নয়!");
    }

    try {
      const payload = {
        routeName: routeModal.routeName.trim(),
        vehicleNo: routeModal.vehicleNo.trim(),
        vehicleType: routeModal.vehicleType,
        capacity: parseInt(routeModal.capacity) || 35,
        driverName: routeModal.driverName.trim(),
        driverPhone: routeModal.driverPhone.trim(),
        helperName: routeModal.helperName.trim(),
        helperPhone: routeModal.helperPhone.trim(),
        stops: routeModal.stops,
        notes: routeModal.notes.trim(),
        updatedAt: serverTimestamp()
      };

      if (routeModal.isEdit && routeModal.id) {
        await updateDoc(doc(db, 'schools', schoolId, 'transport_routes', routeModal.id), payload);
        toast.success("রুট ও ভাড়া তালিকা সফলভাবে আপডেট হয়েছে!");
      } else {
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'schools', schoolId, 'transport_routes'), payload);
        toast.success("নতুন পরিবহন রুট সফলভাবে তৈরি হয়েছে!");
      }

      setRouteModal({ ...routeModal, isOpen: false });
      fetchRoutes();
    } catch (err) {
      console.error(err);
      toast.error("রুট সংরক্ষণে সমস্যা হয়েছে!");
    }
  };

  // Delete Route
  const handleDeleteRoute = async (routeId, routeName) => {
    const enrolled = enrollments.filter(e => e.routeId === routeId && e.status !== 'Cancelled');
    if (enrolled.length > 0) {
      return alert(`এই রুটে ${enrolled.length} জন শিক্ষার্থী ভর্তি রয়েছে! আগে তাদের রুট পরিবর্তন বা বাতিল করুন।`);
    }

    if (!window.confirm(`আপনি কি নিশ্চিত যে "${routeName}" রুটটি ডিলিট করতে চান?`)) return;

    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'transport_routes', routeId));
      toast.success("রুট ডিলিট করা হয়েছে!");
      fetchRoutes();
    } catch (err) {
      console.error(err);
      toast.error("ডিলিট করতে সমস্যা হয়েছে!");
    }
  };

  // Open Student Enrollment Modal
  const openEnrollModal = (preStudent = null) => {
    if (students.length === 0) {
      fetchAllStudents();
    }
    setStSearchTerm('');
    setStClassFilter('');

    if (preStudent) {
      setEnrollModal({
        isOpen: true,
        studentId: preStudent.id,
        studentName: preStudent.aNameEn || preStudent.aNameBn || '',
        studentRoll: preStudent.aRoll || '',
        studentClass: preStudent.aClass || '',
        guardianPhone: preStudent.aMobile || '',
        routeId: '',
        routeName: '',
        pickUpPoint: '',
        monthlyFare: 0,
        enrollDate: new Date().toISOString().split('T')[0],
        notes: ''
      });
    } else {
      setEnrollModal({
        isOpen: true,
        studentId: '',
        studentName: '',
        studentRoll: '',
        studentClass: '',
        guardianPhone: '',
        routeId: '',
        routeName: '',
        pickUpPoint: '',
        monthlyFare: 0,
        enrollDate: new Date().toISOString().split('T')[0],
        notes: ''
      });
    }
  };

  // When Route is selected in Enrollment Modal
  const handleEnrollRouteChange = (routeId) => {
    const selRoute = routes.find(r => r.id === routeId);
    if (!selRoute) {
      setEnrollModal(prev => ({ ...prev, routeId: '', routeName: '', pickUpPoint: '', monthlyFare: 0 }));
      return;
    }

    // Default to first stop
    const firstStop = selRoute.stops?.[0];
    setEnrollModal(prev => ({
      ...prev,
      routeId: selRoute.id,
      routeName: selRoute.routeName,
      pickUpPoint: firstStop ? firstStop.name : '',
      monthlyFare: firstStop ? Number(firstStop.fare) : 0
    }));
  };

  // When Pick-up Point is selected in Enrollment Modal
  const handleEnrollStopChange = (stopName) => {
    const selRoute = routes.find(r => r.id === enrollModal.routeId);
    if (!selRoute) return;

    const stop = selRoute.stops?.find(s => s.name === stopName);
    setEnrollModal(prev => ({
      ...prev,
      pickUpPoint: stopName,
      monthlyFare: stop ? Number(stop.fare) : prev.monthlyFare
    }));
  };

  // Save Enrollment
  const handleSaveEnrollment = async (e) => {
    e.preventDefault();
    if (!enrollModal.studentId) return toast.error("শিক্ষার্থী নির্বাচন করুন!");
    if (!enrollModal.routeId) return toast.error("পরিবহন রুট নির্বাচন করুন!");
    if (!enrollModal.pickUpPoint) return toast.error("পিক আপ পয়েন্ট নির্বাচন করুন!");

    const selectedRoute = routes.find(r => r.id === enrollModal.routeId);
    const activeOnRoute = enrollments.filter(e => e.routeId === enrollModal.routeId && e.status !== 'Cancelled');
    
    if (selectedRoute && selectedRoute.capacity && activeOnRoute.length >= selectedRoute.capacity) {
      if (!window.confirm(`⚠️ সতর্কতা: এই গাড়ির আসন সংখ্যা (${selectedRoute.capacity}) পূর্ণ হয়ে গেছে! তবুও কি এই শিক্ষার্থীকে অতিরিক্ত সিটে যুক্ত করতে চান?`)) {
        return;
      }
    }

    try {
      // 1. Add record to transport_enrollments
      await addDoc(collection(db, 'schools', schoolId, 'transport_enrollments'), {
        studentId: enrollModal.studentId,
        studentName: enrollModal.studentName,
        studentRoll: enrollModal.studentRoll,
        studentClass: enrollModal.studentClass,
        guardianPhone: enrollModal.guardianPhone,
        routeId: enrollModal.routeId,
        routeName: enrollModal.routeName,
        pickUpPoint: enrollModal.pickUpPoint,
        monthlyFare: parseFloat(enrollModal.monthlyFare || 0),
        enrollDate: enrollModal.enrollDate,
        status: 'Active',
        notes: enrollModal.notes || '',
        createdAt: serverTimestamp()
      });

      // 2. Update Student Document so student profile & invoices auto-detect transport!
      await updateDoc(doc(db, 'schools', schoolId, 'students', enrollModal.studentId), {
        transportActive: true,
        transportRouteId: enrollModal.routeId,
        transportRouteName: enrollModal.routeName,
        transportPickUpPoint: enrollModal.pickUpPoint,
        transportFare: parseFloat(enrollModal.monthlyFare || 0)
      });

      toast.success(`${enrollModal.studentName}-কে ${enrollModal.routeName}-এ ভর্তি করা হয়েছে!`);
      setEnrollModal({ ...enrollModal, isOpen: false });
      fetchEnrollments();
      fetchAllStudents();
    } catch (err) {
      console.error(err);
      toast.error("ভর্তি সম্পন্ন করতে সমস্যা হয়েছে!");
    }
  };

  // Cancel / Deactivate Enrollment
  const handleCancelEnrollment = async (enrollment) => {
    if (!window.confirm(`আপনি কি নিশ্চিত যে ${enrollment.studentName}-এর পরিবহন সেবা বাতিল করতে চান?`)) return;

    try {
      // 1. Update enrollment doc
      await updateDoc(doc(db, 'schools', schoolId, 'transport_enrollments', enrollment.id), {
        status: 'Cancelled',
        cancelledDate: new Date().toISOString().split('T')[0],
        updatedAt: serverTimestamp()
      });

      // 2. Remove transport from student doc
      if (enrollment.studentId) {
        await updateDoc(doc(db, 'schools', schoolId, 'students', enrollment.studentId), {
          transportActive: false,
          transportRouteId: null,
          transportRouteName: null,
          transportPickUpPoint: null,
          transportFare: 0
        });
      }

      toast.success("পরিবহন সেবা সফলভাবে বাতিল করা হয়েছে!");
      fetchEnrollments();
      fetchAllStudents();
    } catch (err) {
      console.error(err);
      toast.error("বাতিল করতে সমস্যা হয়েছে!");
    }
  };

  // Filtered Routes
  const filteredRoutes = routes.filter(r => {
    const q = searchQuery.toLowerCase();
    return (
      (r.routeName || '').toLowerCase().includes(q) ||
      (r.vehicleNo || '').toLowerCase().includes(q) ||
      (r.driverName || '').toLowerCase().includes(q)
    );
  });

  // Filtered Enrollments
  const activeEnrollments = enrollments.filter(e => e.status !== 'Cancelled');
  const filteredEnrollments = activeEnrollments.filter(e => {
    const matchesRoute = selectedRouteFilter === 'all' || e.routeId === selectedRouteFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = (
      (e.studentName || '').toLowerCase().includes(q) ||
      (e.studentRoll || '').toString().includes(q) ||
      (e.studentClass || '').toLowerCase().includes(q) ||
      (e.pickUpPoint || '').toLowerCase().includes(q)
    );
    return matchesRoute && matchesSearch;
  });

  // Print Driver Trip Sheet / Route Manifest
  const handlePrintTripSheet = (route) => {
    const enrolledStudents = activeEnrollments.filter(e => e.routeId === route.id);
    const stops = route.stops || [];

    // Group students by pick-up point
    const stopGroups = stops.map(stop => {
      const studentsAtStop = enrolledStudents.filter(st => st.pickUpPoint === stop.name);
      return {
        ...stop,
        students: studentsAtStop
      };
    });

    const otherStudents = enrolledStudents.filter(st => !stops.some(s => s.name === st.pickUpPoint));
    if (otherStudents.length > 0) {
      stopGroups.push({
        name: 'অন্যান্য / বিশেষ স্টপ',
        pickupTime: '-',
        dropTime: '-',
        fare: '-',
        students: otherStudents
      });
    }

    const schoolTitle = schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || 'স্কুল পরিবহন সার্ভিস';
    const schoolAddress = schoolInfo?.addressBn || schoolInfo?.addressEn || 'বাংলাদেশ';

    let tableRows = '';
    let counter = 1;

    stopGroups.forEach(grp => {
      if (grp.students.length > 0) {
        tableRows += `
          <tr style="background: #e2e8f0; font-weight: bold;">
            <td colspan="6" style="padding: 8px 12px; color: #0f172a; font-size: 13px;">
              📍 স্টপ: ${grp.name} | সময়: সকাল ${grp.pickupTime} / দুপুর ${grp.dropTime} (শিক্ষার্থী: ${grp.students.length} জন)
            </td>
          </tr>
        `;
        grp.students.forEach(st => {
          tableRows += `
            <tr>
              <td style="text-align: center;">${counter++}</td>
              <td style="font-weight: bold;">${st.studentName}</td>
              <td style="text-align: center;">${st.studentClass}</td>
              <td style="text-align: center;">${st.studentRoll}</td>
              <td>${st.pickUpPoint}</td>
              <td style="font-family: monospace; font-weight: bold;">${st.guardianPhone || '-'}</td>
            </tr>
          `;
        });
      }
    });

    if (enrolledStudents.length === 0) {
      tableRows = `<tr><td colspan="6" style="text-align: center; padding: 30px; color: #64748b;">এই রুটে এখনো কোনো শিক্ষার্থী বরাদ্দ করা হয়নি।</td></tr>`;
    }

    const html = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <title>Driver Route Manifest - ${route.routeName}</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; margin: 0; padding: 0; }
          .header { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 12px; margin-bottom: 16px; }
          .header h1 { margin: 0; font-size: 22px; color: #0369a1; }
          .header p { margin: 4px 0 0; font-size: 12px; color: #64748b; }
          .title-box { background: #f0f9ff; border: 1.5px solid #bae6fd; padding: 12px 16px; border-radius: 8px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
          .title-box h2 { margin: 0; font-size: 16px; color: #0284c7; }
          .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; font-size: 12px; margin-bottom: 16px; background: #f8fafc; padding: 10px 14px; border-radius: 6px; border: 1px solid #e2e8f0; }
          .info-item span:first-child { color: #64748b; display: block; font-size: 10.5px; text-transform: uppercase; font-weight: bold; }
          .info-item span:last-child { color: #0f172a; font-weight: bold; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background: #0284c7; color: white; font-weight: bold; text-align: center; }
          .footer { margin-top: 35px; display: flex; justify-content: space-between; font-size: 12px; font-weight: bold; }
          .sig-line { border-top: 1px solid #334155; padding-top: 4px; width: 150px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${schoolTitle}</h1>
          <p>${schoolAddress}</p>
        </div>

        <div class="title-box">
          <div>
            <h2>🚌 দৈনিক ড্রাইভার ট্রিপ শিট ও যাত্রী তালিকা (Trip Manifest)</h2>
            <div style="font-size: 12px; color: #475569; margin-top: 2px;">রুট: <strong>${route.routeName}</strong></div>
          </div>
          <div style="text-align: right; font-size: 12px; color: #64748b;">
            তারিখ: <strong>${new Date().toLocaleDateString('bn-BD')}</strong>
          </div>
        </div>

        <div class="info-grid">
          <div class="info-item">
            <span>গাড়ির নম্বর</span>
            <span>${route.vehicleNo}</span>
          </div>
          <div class="info-item">
            <span>মোট আসন / যাত্রী</span>
            <span>${enrolledStudents.length} / ${route.capacity || 35} জন</span>
          </div>
          <div class="info-item">
            <span>ড্রাইভার</span>
            <span>${route.driverName || '-'} (${route.driverPhone || '-'})</span>
          </div>
          <div class="info-item">
            <span>হেল্পার</span>
            <span>${route.helperName || '-'} (${route.helperPhone || '-'})</span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 35px;">ক্রম</th>
              <th>শিক্ষার্থীর নাম</th>
              <th style="width: 60px;">শ্রেণি</th>
              <th style="width: 50px;">রোল</th>
              <th>পিক আপ পয়েন্ট (স্টপ)</th>
              <th style="width: 120px;">অভিভাবকের মোবাইল</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>

        <div class="footer">
          <div class="sig-line">ড্রাইভারের স্বাক্ষর</div>
          <div class="sig-line">ইনচার্জ / সুপারভাইজার</div>
          <div class="sig-line">অধ্যক্ষ / প্রধান শিক্ষক</div>
        </div>

        <script>
          window.addEventListener('load', () => {
            setTimeout(() => window.print(), 300);
          });
        </script>
      </body>
      </html>
    `;

    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
    }
  };

  // Compute Revenue Expectation
  const totalMonthlyRevenue = activeEnrollments.reduce((sum, e) => sum + (parseFloat(e.monthlyFare) || 0), 0);

  return (
    <div className={styles.container}>
      {/* Top Header */}
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1><MdDirectionsBus style={{ color: '#0284c7' }} /> স্কুল পরিবহন ও যানবাহন ব্যবস্থাপনা (Transport System)</h1>
          <p>যানবাহন, রুট, স্টপ অনুযায়ী মাসিক ভাড়া নির্ধারণ এবং শিক্ষার্থী সিট বরাদ্দ</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.btnOutline} onClick={() => { fetchRoutes(); fetchEnrollments(); }}>
            <MdRefresh /> রিফ্রেশ
          </button>
          <button className={styles.btnSuccess} onClick={() => openEnrollModal()}>
            <MdPersonAdd /> শিক্ষার্থী ভর্তি করুন
          </button>
          <button className={styles.btnPrimary} onClick={openNewRouteModal}>
            <MdAdd /> নতুন রুট যোগ করুন
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statBlue}`}>
            <MdRoute />
          </div>
          <div className={styles.statInfo}>
            <h3>{routes.length}</h3>
            <p>মোট সক্রিয় রুট</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statGreen}`}>
            <MdDirectionsBus />
          </div>
          <div className={styles.statInfo}>
            <h3>{routes.length} টি</h3>
            <p>নিবন্ধিত গাড়ি / যান</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statAmber}`}>
            <MdGroup />
          </div>
          <div className={styles.statInfo}>
            <h3>{activeEnrollments.length} জন</h3>
            <p>মোট পরিবহন যাত্রী</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statPurple}`}>
            <MdAttachMoney />
          </div>
          <div className={styles.statInfo}>
            <h3>৳ {totalMonthlyRevenue.toLocaleString('en-IN')}</h3>
            <p>মাসিক সম্ভাব্য পরিবহন আয়</p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className={styles.tabsBar}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'routes' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('routes')}
        >
          <MdRoute /> রুট ও স্টপ তালিকা <span className={styles.tabBadge}>{routes.length}</span>
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'enrollments' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('enrollments')}
        >
          <MdGroup /> যাত্রী শিক্ষার্থী ও ভাড়া <span className={styles.tabBadge}>{activeEnrollments.length}</span>
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'sheet' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('sheet')}
        >
          <MdPrint /> দৈনিক ড্রাইভার ট্রিপ শিট
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.searchBox}>
          <MdSearch className={styles.searchIcon} />
          <input 
            type="text" 
            placeholder={activeTab === 'routes' ? "রুট, গাড়ির নম্বর বা ড্রাইভার খুঁজুন..." : "শিক্ষার্থীর নাম, ক্লাস, রোল বা স্টপ খুঁজুন..."}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {activeTab !== 'routes' && (
          <select 
            className={styles.filterSelect}
            value={selectedRouteFilter}
            onChange={e => setSelectedRouteFilter(e.target.value)}
          >
            <option value="all">সকল রুট (All Routes)</option>
            {routes.map(r => (
              <option key={r.id} value={r.id}>{r.routeName} ({r.vehicleNo})</option>
            ))}
          </select>
        )}
      </div>

      {/* TAB 1: ROUTES & STOPS */}
      {activeTab === 'routes' && (
        <div className={styles.routeGrid}>
          {filteredRoutes.map(rt => {
            const enrolledCount = activeEnrollments.filter(e => e.routeId === rt.id).length;
            const cap = rt.capacity || 35;
            const isFull = enrolledCount >= cap;

            return (
              <div key={rt.id} className={styles.routeCard}>
                <div className={styles.routeCardHeader}>
                  <div>
                    <h3 className={styles.routeName}>{rt.routeName}</h3>
                    <span className={styles.vehicleBadge}>
                      {rt.vehicleNo} • {rt.vehicleType}
                    </span>
                  </div>
                  <span className={`${styles.badge} ${isFull ? styles.badgeRed : styles.badgeGreen}`}>
                    {enrolledCount} / {cap} সিট
                  </span>
                </div>

                <div className={styles.driverInfoRow}>
                  <div>
                    <strong>চালক:</strong> {rt.driverName || 'অনির্ধারিত'}
                    {rt.driverPhone && (
                      <div style={{ color: '#0284c7', fontSize: '12px' }}>
                        <MdPhone style={{ verticalAlign: 'middle' }} /> {rt.driverPhone}
                      </div>
                    )}
                  </div>
                  {rt.helperName && (
                    <div>
                      <strong>সহকারী:</strong> {rt.helperName}
                      {rt.helperPhone && (
                        <div style={{ color: '#64748b', fontSize: '12px' }}>
                          <MdPhone style={{ verticalAlign: 'middle' }} /> {rt.helperPhone}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Stops & Fares List */}
                <div className={styles.stopsContainer}>
                  <div className={styles.stopsTitle}>
                    <span>পিক আপ পয়েন্ট (স্টপ)</span>
                    <span>মাসিক ভাড়া</span>
                  </div>
                  {rt.stops && rt.stops.map((st, sIdx) => (
                    <div key={sIdx} className={styles.stopItem}>
                      <div>
                        <div className={styles.stopName}>{st.name}</div>
                        <div className={styles.stopTime}>
                          সকাল: {st.pickupTime || '-'} • ফিরতি: {st.dropTime || '-'}
                        </div>
                      </div>
                      <div className={styles.stopFare}>
                        ৳ {st.fare}
                      </div>
                    </div>
                  ))}
                  {(!rt.stops || rt.stops.length === 0) && (
                    <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', padding: '8px' }}>
                      কোনো পিক আপ পয়েন্ট যোগ করা হয়নি।
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className={styles.routeFooter}>
                  <button 
                    className={styles.btnOutline} 
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => handlePrintTripSheet(rt)}
                  >
                    <MdPrint /> ট্রিপ শিট
                  </button>

                  <div className={styles.cardActions}>
                    <button 
                      className={styles.iconBtn} 
                      title="রুট এডিট করুন"
                      onClick={() => openEditRouteModal(rt)}
                    >
                      <MdEdit />
                    </button>
                    <button 
                      className={`${styles.iconBtn} ${styles.iconBtnDanger}`} 
                      title="রুট ডিলিট করুন"
                      onClick={() => handleDeleteRoute(rt.id, rt.routeName)}
                    >
                      <MdDelete />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredRoutes.length === 0 && !loading && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px', background: '#f8fafc', borderRadius: '14px', border: '1px dashed #cbd5e1' }}>
              <MdDirectionsBus style={{ fontSize: '48px', color: '#94a3b8', marginBottom: '10px' }} />
              <h3 style={{ margin: '0 0 6px', color: '#334155' }}>কোনো পরিবহন রুট পাওয়া যায়নি</h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>নতুন রুট তৈরি করতে উপরের "নতুন রুট যোগ করুন" বাটনে ক্লিক করুন।</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STUDENT ENROLLMENTS */}
      {activeTab === 'enrollments' && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>শিক্ষার্থী</th>
                <th>শ্রেণি ও রোল</th>
                <th>বরাদ্দকৃত রুট</th>
                <th>পিক আপ পয়েন্ট (স্টপ)</th>
                <th>মাসিক ভাড়া</th>
                <th>ভর্তির তারিখ</th>
                <th style="text-align: center;">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filteredEnrollments.map(en => (
                <tr key={en.id}>
                  <td>
                    <strong>{en.studentName}</strong>
                    {en.guardianPhone && (
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                        <MdPhone style={{ verticalAlign: 'middle', fontSize: '12px' }} /> {en.guardianPhone}
                      </div>
                    )}
                  </td>
                  <td>
                    {en.studentClass} {en.studentRoll ? `(রোল: ${en.studentRoll})` : ''}
                  </td>
                  <td>
                    <span className={styles.badgeBlue} style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '12px' }}>
                      {en.routeName}
                    </span>
                  </td>
                  <td>
                    <strong style={{ color: '#0f172a' }}>📍 {en.pickUpPoint}</strong>
                  </td>
                  <td>
                    <strong style={{ color: '#16a34a', fontSize: '14px' }}>
                      ৳ {en.monthlyFare}
                    </strong>
                  </td>
                  <td style={{ color: '#64748b', fontSize: '12px' }}>
                    {en.enrollDate}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button 
                      className={styles.btnOutline} 
                      style={{ padding: '4px 10px', fontSize: '12px', color: '#dc2626', borderColor: '#fca5a5' }}
                      onClick={() => handleCancelEnrollment(en)}
                      title="পরিবহন সার্ভিস বাতিল করুন"
                    >
                      <MdCancel /> বাতিল
                    </button>
                  </td>
                </tr>
              ))}

              {filteredEnrollments.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    কোনো শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: TRIP MANIFEST SHEETS */}
      {activeTab === 'sheet' && (
        <div>
          <div className={styles.manifestHeader}>
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px' }}>🖨️ প্রিন্ট করুন ড্রাইভার ট্রিপ শিট (Trip Manifest)</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1' }}>প্রতিটি রুটের স্টপ অনুযায়ী শিক্ষার্থীদের তালিকা ড্রাইভার ও হেল্পারের কাছে রাখার জন্য প্রিন্ট করুন।</p>
            </div>
          </div>

          <div className={styles.routeGrid}>
            {routes.map(rt => {
              const count = activeEnrollments.filter(e => e.routeId === rt.id).length;
              return (
                <div key={rt.id} className={styles.routeCard}>
                  <div className={styles.routeCardHeader}>
                    <div>
                      <h3 className={styles.routeName}>{rt.routeName}</h3>
                      <span className={styles.vehicleBadge}>{rt.vehicleNo}</span>
                    </div>
                    <span className={styles.badgeBlue}>
                      {count} জন যাত্রী
                    </span>
                  </div>

                  <div style={{ fontSize: '13px', color: '#475569', margin: '10px 0' }}>
                    <div><strong>চালক:</strong> {rt.driverName || 'অনির্ধারিত'} ({rt.driverPhone || 'ফোন নম্বর নেই'})</div>
                    <div><strong>স্টপ সংখ্যা:</strong> {rt.stops?.length || 0} টি পিক আপ পয়েন্ট</div>
                  </div>

                  <button 
                    className={styles.btnPrimary} 
                    style={{ width: '100%', marginTop: 'auto', justifyContent: 'center' }}
                    onClick={() => handlePrintTripSheet(rt)}
                  >
                    <MdPrint /> A4 শিট প্রিন্ট করুন
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT ROUTE & STOPS */}
      {routeModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '750px' }}>
            <div className={styles.modalHeader}>
              <h2>{routeModal.isEdit ? 'রুট ও পিক আপ পয়েন্ট সম্পাদনা' : 'নতুন পরিবহন রুট তৈরি'}</h2>
              <button className={styles.closeBtn} onClick={() => setRouteModal({ ...routeModal, isOpen: false })}>
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveRoute}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
                    <label>রুটের নাম ও বিবরণ *</label>
                    <input 
                      type="text" 
                      required
                      className={styles.inputControl}
                      placeholder="e.g. রুট ০১: বাসস্ট্যান্ড - কলেজ রোড - স্কুল"
                      value={routeModal.routeName}
                      onChange={e => setRouteModal({ ...routeModal, routeName: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>যানবাহন / গাড়ির নম্বর *</label>
                    <input 
                      type="text" 
                      required
                      className={styles.inputControl}
                      placeholder="e.g. ঢাকা মেট্রো-চ ১১-২২৩৩"
                      value={routeModal.vehicleNo}
                      onChange={e => setRouteModal({ ...routeModal, vehicleNo: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>যানবাহনের ধরন</label>
                    <select 
                      className={styles.inputControl}
                      value={routeModal.vehicleType}
                      onChange={e => setRouteModal({ ...routeModal, vehicleType: e.target.value })}
                    >
                      {VEHICLE_TYPES.map((t, idx) => <option key={idx} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>মোট আসন সংখ্যা (Capacity)</label>
                    <input 
                      type="number" 
                      min="1"
                      className={styles.inputControl}
                      value={routeModal.capacity}
                      onChange={e => setRouteModal({ ...routeModal, capacity: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>ড্রাইভারের নাম</label>
                    <input 
                      type="text" 
                      className={styles.inputControl}
                      placeholder="e.g. মোঃ রফিকুল ইসলাম"
                      value={routeModal.driverName}
                      onChange={e => setRouteModal({ ...routeModal, driverName: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>ড্রাইভারের মোবাইল নম্বর</label>
                    <input 
                      type="text" 
                      className={styles.inputControl}
                      placeholder="e.g. 017xxxxxxxx"
                      value={routeModal.driverPhone}
                      onChange={e => setRouteModal({ ...routeModal, driverPhone: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>হেল্পার / সহকারীর নাম</label>
                    <input 
                      type="text" 
                      className={styles.inputControl}
                      placeholder="e.g. কালাম মিয়া"
                      value={routeModal.helperName}
                      onChange={e => setRouteModal({ ...routeModal, helperName: e.target.value })}
                    />
                  </div>
                </div>

                {/* Pick-up Points & Stop Fares Builder */}
                <div className={styles.stopsBuilder}>
                  <div className={styles.stopsBuilderHeader}>
                    <div>
                      <strong style={{ color: '#0f172a', fontSize: '14px' }}>📍 পিক আপ পয়েন্ট ও নির্ধারিত মাসিক ভাড়া</strong>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>প্রত্যেকটি স্টপের জন্য আলাদা মাসিক ভাড়া এবং সকাল ও সন্ধ্যার সময় সেট করুন।</div>
                    </div>
                    <button 
                      type="button" 
                      className={styles.btnOutline} 
                      style={{ padding: '4px 10px', fontSize: '12px' }}
                      onClick={addStopRow}
                    >
                      + নতুন স্টপ যোগ করুন
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1fr 1fr 36px', gap: '8px', fontSize: '11px', fontWeight: 'bold', color: '#64748b', marginBottom: '6px', padding: '0 4px' }}>
                    <span>পিক আপ পয়েন্ট (স্টপ নাম)</span>
                    <span>মাসিক ভাড়া (৳)</span>
                    <span>পিকআপ সময়</span>
                    <span>ড্রপ সময়</span>
                    <span></span>
                  </div>

                  {routeModal.stops.map((st, sIdx) => (
                    <div key={sIdx} className={styles.stopRow}>
                      <input 
                        type="text" 
                        required
                        className={styles.inputControl}
                        placeholder="e.g. কলেজ মোড়"
                        value={st.name}
                        onChange={e => handleStopChange(sIdx, 'name', e.target.value)}
                      />
                      <input 
                        type="number" 
                        min="0"
                        required
                        className={styles.inputControl}
                        placeholder="মাসিক ভাড়া"
                        value={st.fare}
                        onChange={e => handleStopChange(sIdx, 'fare', e.target.value)}
                      />
                      <input 
                        type="text" 
                        className={styles.inputControl}
                        placeholder="07:30 AM"
                        value={st.pickupTime}
                        onChange={e => handleStopChange(sIdx, 'pickupTime', e.target.value)}
                      />
                      <input 
                        type="text" 
                        className={styles.inputControl}
                        placeholder="02:30 PM"
                        value={st.dropTime}
                        onChange={e => handleStopChange(sIdx, 'dropTime', e.target.value)}
                      />
                      <button 
                        type="button" 
                        className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                        onClick={() => removeStopRow(sIdx)}
                        title="স্টপ মুছুন"
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnOutline} onClick={() => setRouteModal({ ...routeModal, isOpen: false })}>
                  বাতিল
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  {routeModal.isEdit ? 'আপডেট সম্পন্ন করুন' : 'রুট সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ENROLL STUDENT */}
      {enrollModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>শিক্ষার্থী পরিবহন ভর্তি ও সিট বরাদ্দ</h2>
              <button className={styles.closeBtn} onClick={() => setEnrollModal({ ...enrollModal, isOpen: false })}>
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEnrollment}>
              <div className={styles.modalBody}>
                {/* Search Student Selector */}
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                    শিক্ষার্থী খুঁজুন বা নির্বাচন করুন *
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select 
                      style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                      value={stClassFilter}
                      onChange={e => setStClassFilter(e.target.value)}
                    >
                      <option value="">সকল ক্লাস</option>
                      {classes.map((c, i) => <option key={i} value={c.name}>{c.name}</option>)}
                    </select>

                    <input 
                      type="text" 
                      placeholder="নাম বা রোল দিয়ে ফিল্টার..."
                      style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                      value={stSearchTerm}
                      onChange={e => setStSearchTerm(e.target.value)}
                    />
                  </div>

                  <div style={{ maxHeight: '140px', overflowY: 'auto', marginTop: '8px', border: '1px solid #e2e8f0', borderRadius: '6px', background: 'white' }}>
                    {students
                      .filter(s => {
                        const matchClass = !stClassFilter || s.aClass === stClassFilter;
                        const matchTerm = !stSearchTerm || 
                          (s.aNameEn || '').toLowerCase().includes(stSearchTerm.toLowerCase()) ||
                          (s.aNameBn || '').includes(stSearchTerm) ||
                          (s.aRoll || '').toString().includes(stSearchTerm);
                        return matchClass && matchTerm;
                      })
                      .slice(0, 30)
                      .map(st => (
                        <div 
                          key={st.id} 
                          onClick={() => {
                            setEnrollModal({
                              ...enrollModal,
                              studentId: st.id,
                              studentName: st.aNameEn || st.aNameBn || 'Student',
                              studentRoll: st.aRoll || '',
                              studentClass: st.aClass || '',
                              guardianPhone: st.aMobile || ''
                            });
                          }}
                          style={{
                            padding: '8px 12px',
                            cursor: 'pointer',
                            fontSize: '13px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            background: enrollModal.studentId === st.id ? '#e0f2fe' : 'transparent',
                            borderBottom: '1px solid #f1f5f9'
                          }}
                        >
                          <span><strong>{st.aNameEn || st.aNameBn}</strong> (রোল: {st.aRoll || '-'})</span>
                          <span style={{ color: '#0284c7' }}>শ্রেণি: {st.aClass || '-'}</span>
                        </div>
                      ))}
                  </div>

                  {enrollModal.studentId && (
                    <div style={{ marginTop: '8px', padding: '6px 10px', background: '#ecfdf5', borderRadius: '6px', border: '1px solid #a7f3d0', fontSize: '12.5px', color: '#047857' }}>
                      ✓ নির্বাচিত শিক্ষার্থী: <strong>{enrollModal.studentName}</strong> (শ্রেণি: {enrollModal.studentClass}, রোল: {enrollModal.studentRoll})
                    </div>
                  )}
                </div>

                <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
                  <label>পরিবহন রুট নির্বাচন করুন *</label>
                  <select 
                    required
                    className={styles.inputControl}
                    value={enrollModal.routeId}
                    onChange={e => handleEnrollRouteChange(e.target.value)}
                  >
                    <option value="">-- রুট বেছে নিন --</option>
                    {routes.map(r => (
                      <option key={r.id} value={r.id}>{r.routeName} ({r.vehicleNo})</option>
                    ))}
                  </select>
                </div>

                {enrollModal.routeId && (
                  <>
                    <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
                      <label>পিক আপ পয়েন্ট (স্টপ) *</label>
                      <select 
                        required
                        className={styles.inputControl}
                        value={enrollModal.pickUpPoint}
                        onChange={e => handleEnrollStopChange(e.target.value)}
                      >
                        <option value="">-- পিক আপ পয়েন্ট নির্বাচন করুন --</option>
                        {routes.find(r => r.id === enrollModal.routeId)?.stops?.map((s, idx) => (
                          <option key={idx} value={s.name}>
                            {s.name} (মাসিক নির্ধারিত ভাড়া: ৳{s.fare})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
                      <label>মাসিক পরিবহন ভাড়া (Monthly Fare - ৳) *</label>
                      <input 
                        type="number"
                        min="0"
                        required
                        className={styles.inputControl}
                        value={enrollModal.monthlyFare}
                        onChange={e => setEnrollModal({ ...enrollModal, monthlyFare: e.target.value })}
                        style={{ fontSize: '16px', fontWeight: 'bold', color: '#16a34a' }}
                      />
                      <small style={{ color: '#64748b' }}>* স্টপ পরিবর্তনের সাথে সাথে স্বয়ংক্রিয়ভাবে ভাড়া পরিবর্তিত হবে, চাইলে ছাড় অনুযায়ী পরিবর্তন করতে পারেন।</small>
                    </div>
                  </>
                )}

                <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
                  <label>ভর্তির তারিখ</label>
                  <input 
                    type="date"
                    required
                    className={styles.inputControl}
                    value={enrollModal.enrollDate}
                    onChange={e => setEnrollModal({ ...enrollModal, enrollDate: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>বিশেষ নোট (ঐচ্ছিক)</label>
                  <input 
                    type="text"
                    className={styles.inputControl}
                    placeholder="e.g. বিশেষ ছাড় বা নির্দেশনা"
                    value={enrollModal.notes}
                    onChange={e => setEnrollModal({ ...enrollModal, notes: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnOutline} onClick={() => setEnrollModal({ ...enrollModal, isOpen: false })}>
                  বাতিল
                </button>
                <button type="submit" className={styles.btnSuccess}>
                  ভর্তি নিশ্চিত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransportManager;

