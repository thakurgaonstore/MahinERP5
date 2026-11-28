import React, { useState, useEffect } from 'react';
import { 
  collection, addDoc, getDocs, doc, getDoc, updateDoc, deleteDoc, 
  serverTimestamp, query, where, orderBy 
} from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './HostelManager.module.css';
import { useAuth } from '../context/AuthContext';
import { 
  MdHotel, MdApartment, MdMeetingRoom, MdBed, MdPersonAdd, 
  MdSearch, MdRefresh, MdEdit, MdDelete, MdPrint, MdCheckCircle, 
  MdCancel, MdPhone, MdAttachMoney, MdGroup, MdRestaurant
} from 'react-icons/md';
import { toast } from 'react-hot-toast';

const ROOM_TYPES = [
  '৪-সিট সাধারণ রুম (4-Bed Standard)',
  '২-সিট ডিলাক্স রুম (2-Bed Deluxe)',
  'সিঙ্গেল রুম (Single AC/Non-AC)',
  '৬-সিট ডরমিটরি (6-Bed Dormitory)',
  '৮-সিট বড় হল (8-Bed Large Dorm)'
];

const HostelManager = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('rooms'); // 'rooms' | 'residents' | 'sheet'
  const [rooms, setRoutes] = useState([]); // rooms list
  const [enrollments, setEnrollments] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState('all');

  // Room Modal
  const [roomModal, setRoomModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    buildingName: 'মেইন হোস্টেল ভবন',
    roomNo: '',
    roomType: ROOM_TYPES[0],
    capacity: 4,
    rentFee: 2000,
    mealFee: 3000,
    wardenName: '',
    wardenPhone: '',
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
    roomId: '',
    buildingName: '',
    roomNo: '',
    bedNo: 'Bed-1',
    rentFee: 2000,
    mealFee: 3000,
    enrollDate: new Date().toISOString().split('T')[0],
    notes: ''
  });

  // Search inside modal
  const [stSearchTerm, setStSearchTerm] = useState('');
  const [stClassFilter, setStClassFilter] = useState('');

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
        if (snap.exists() && snap.data().classes) setClasses(snap.data().classes);
      } catch (e) {
        console.error(e);
      }
    };

    fetchSchoolInfo();
    fetchClasses();
    fetchRooms();
    fetchEnrollments();
  }, [schoolId]);

  // Fetch Rooms
  const fetchRooms = async () => {
    if (!schoolId) return;
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'hostel_rooms'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.roomNo || '').localeCompare(b.roomNo || ''));
      setRoutes(list);
    } catch (e) {
      console.error("Error fetching rooms:", e);
    }
    setLoading(false);
  };

  // Fetch Enrollments
  const fetchEnrollments = async () => {
    if (!schoolId) return;
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'hostel_enrollments'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setEnrollments(list);
    } catch (e) {
      console.error("Error fetching hostel enrollments:", e);
    }
  };

  // Fetch Students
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

  // Open Room Modal
  const openNewRoomModal = () => {
    setRoomModal({
      isOpen: true,
      isEdit: false,
      id: null,
      buildingName: 'মেইন হোস্টেল ভবন',
      roomNo: '',
      roomType: ROOM_TYPES[0],
      capacity: 4,
      rentFee: 2000,
      mealFee: 3000,
      wardenName: '',
      wardenPhone: '',
      notes: ''
    });
  };

  const openEditRoomModal = (rm) => {
    setRoomModal({
      isOpen: true,
      isEdit: true,
      id: rm.id,
      buildingName: rm.buildingName || 'মেইন হোস্টেল ভবন',
      roomNo: rm.roomNo || '',
      roomType: rm.roomType || ROOM_TYPES[0],
      capacity: rm.capacity || 4,
      rentFee: rm.rentFee !== undefined ? rm.rentFee : 2000,
      mealFee: rm.mealFee !== undefined ? rm.mealFee : 3000,
      wardenName: rm.wardenName || '',
      wardenPhone: rm.wardenPhone || '',
      notes: rm.notes || ''
    });
  };

  // Save Room
  const handleSaveRoom = async (e) => {
    e.preventDefault();
    if (!roomModal.roomNo.trim()) return toast.error("রুমের নম্বর বা নাম লিখুন!");

    try {
      const payload = {
        buildingName: roomModal.buildingName.trim(),
        roomNo: roomModal.roomNo.trim(),
        roomType: roomModal.roomType,
        capacity: parseInt(roomModal.capacity) || 4,
        rentFee: parseFloat(roomModal.rentFee || 0),
        mealFee: parseFloat(roomModal.mealFee || 0),
        totalMonthlyPreset: (parseFloat(roomModal.rentFee || 0) + parseFloat(roomModal.mealFee || 0)),
        wardenName: roomModal.wardenName.trim(),
        wardenPhone: roomModal.wardenPhone.trim(),
        notes: roomModal.notes.trim(),
        updatedAt: serverTimestamp()
      };

      if (roomModal.isEdit && roomModal.id) {
        await updateDoc(doc(db, 'schools', schoolId, 'hostel_rooms', roomModal.id), payload);
        toast.success("রুম তথ্য সফলভাবে আপডেট হয়েছে!");
      } else {
        payload.createdAt = serverTimestamp();
        await addDoc(collection(db, 'schools', schoolId, 'hostel_rooms'), payload);
        toast.success("নতুন হোস্টেল রুম সফলভাবে তৈরি হয়েছে!");
      }

      setRoomModal({ ...roomModal, isOpen: false });
      fetchRooms();
    } catch (err) {
      console.error(err);
      toast.error("রুম সংরক্ষণে সমস্যা হয়েছে!");
    }
  };

  // Delete Room
  const handleDeleteRoom = async (roomId, roomNo) => {
    const activeInRoom = enrollments.filter(e => e.roomId === roomId && e.status !== 'Vacated');
    if (activeInRoom.length > 0) {
      return alert(`এই রুমে ${activeInRoom.length} জন ছাত্র বসবাস করছে! আগে তাদের রুম পরিবর্তন বা সিট খালি করুন।`);
    }

    if (!window.confirm(`আপনি কি নিশ্চিত যে "${roomNo}" রুমটি ডিলিট করতে চান?`)) return;

    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'hostel_rooms', roomId));
      toast.success("রুম ডিলিট করা হয়েছে!");
      fetchRooms();
    } catch (err) {
      console.error(err);
      toast.error("ডিলিট করতে সমস্যা হয়েছে!");
    }
  };

  // Open Enrollment Modal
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
        roomId: '',
        buildingName: '',
        roomNo: '',
        bedNo: 'Bed-1',
        rentFee: 2000,
        mealFee: 3000,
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
        roomId: '',
        buildingName: '',
        roomNo: '',
        bedNo: 'Bed-1',
        rentFee: 2000,
        mealFee: 3000,
        enrollDate: new Date().toISOString().split('T')[0],
        notes: ''
      });
    }
  };

  // When room is selected in modal
  const handleEnrollRoomChange = (roomId) => {
    const selRoom = rooms.find(r => r.id === roomId);
    if (!selRoom) {
      setEnrollModal(prev => ({ ...prev, roomId: '', buildingName: '', roomNo: '', rentFee: 0, mealFee: 0 }));
      return;
    }

    // Determine occupied beds in this room
    const occupiedInRoom = enrollments.filter(e => e.roomId === roomId && e.status !== 'Vacated').map(e => e.bedNo);
    let nextAvailableBed = 'Bed-1';
    for (let i = 1; i <= (selRoom.capacity || 4); i++) {
      const candidate = `Bed-${i}`;
      if (!occupiedInRoom.includes(candidate)) {
        nextAvailableBed = candidate;
        break;
      }
    }

    setEnrollModal(prev => ({
      ...prev,
      roomId: selRoom.id,
      buildingName: selRoom.buildingName || '',
      roomNo: selRoom.roomNo || '',
      bedNo: nextAvailableBed,
      rentFee: Number(selRoom.rentFee || 0),
      mealFee: Number(selRoom.mealFee || 0)
    }));
  };

  // Save Enrollment
  const handleSaveEnrollment = async (e) => {
    e.preventDefault();
    if (!enrollModal.studentId) return toast.error("শিক্ষার্থী নির্বাচন করুন!");
    if (!enrollModal.roomId) return toast.error("হোস্টেল রুম নির্বাচন করুন!");

    const selectedRoom = rooms.find(r => r.id === enrollModal.roomId);
    const activeInRoom = enrollments.filter(e => e.roomId === enrollModal.roomId && e.status !== 'Vacated');

    if (selectedRoom && selectedRoom.capacity && activeInRoom.length >= selectedRoom.capacity) {
      if (!window.confirm(`⚠️ সতর্কতা: এই রুমের সিট সংখ্যা (${selectedRoom.capacity}) পূর্ণ! তবুও কি অতিরিক্ত সিট হিসেবে যুক্ত করবেন?`)) {
        return;
      }
    }

    try {
      const totalMonthly = (parseFloat(enrollModal.rentFee || 0) + parseFloat(enrollModal.mealFee || 0));

      // 1. Add record to hostel_enrollments
      await addDoc(collection(db, 'schools', schoolId, 'hostel_enrollments'), {
        studentId: enrollModal.studentId,
        studentName: enrollModal.studentName,
        studentRoll: enrollModal.studentRoll,
        studentClass: enrollModal.studentClass,
        guardianPhone: enrollModal.guardianPhone,
        roomId: enrollModal.roomId,
        buildingName: enrollModal.buildingName,
        roomNo: enrollModal.roomNo,
        bedNo: enrollModal.bedNo,
        rentFee: parseFloat(enrollModal.rentFee || 0),
        mealFee: parseFloat(enrollModal.mealFee || 0),
        totalMonthly: totalMonthly,
        enrollDate: enrollModal.enrollDate,
        status: 'Active',
        notes: enrollModal.notes || '',
        createdAt: serverTimestamp()
      });

      // 2. Update Student document so invoice and portal auto-detect hostel!
      await updateDoc(doc(db, 'schools', schoolId, 'students', enrollModal.studentId), {
        hostelActive: true,
        hostelRoomId: enrollModal.roomId,
        hostelBuilding: enrollModal.buildingName,
        hostelRoomNo: enrollModal.roomNo,
        hostelBedNo: enrollModal.bedNo,
        hostelRent: parseFloat(enrollModal.rentFee || 0),
        hostelMealFee: parseFloat(enrollModal.mealFee || 0),
        hostelTotalMonthly: totalMonthly
      });

      toast.success(`${enrollModal.studentName}-কে ${enrollModal.roomNo} (${enrollModal.bedNo})-এ সিট বরাদ্দ করা হয়েছে!`);
      setEnrollModal({ ...enrollModal, isOpen: false });
      fetchEnrollments();
      fetchAllStudents();
    } catch (err) {
      console.error(err);
      toast.error("সিট বরাদ্দ করতে সমস্যা হয়েছে!");
    }
  };

  // Cancel / Vacate Hostel Seat
  const handleVacateHostel = async (enrollment) => {
    if (!window.confirm(`আপনি কি নিশ্চিত যে ${enrollment.studentName}-এর হোস্টেল সিট খালি/বাতিল করতে চান?`)) return;

    try {
      // 1. Update enrollment doc
      await updateDoc(doc(db, 'schools', schoolId, 'hostel_enrollments', enrollment.id), {
        status: 'Vacated',
        vacatedDate: new Date().toISOString().split('T')[0],
        updatedAt: serverTimestamp()
      });

      // 2. Remove hostel from student document
      if (enrollment.studentId) {
        await updateDoc(doc(db, 'schools', schoolId, 'students', enrollment.studentId), {
          hostelActive: false,
          hostelRoomId: null,
          hostelBuilding: null,
          hostelRoomNo: null,
          hostelBedNo: null,
          hostelRent: 0,
          hostelMealFee: 0,
          hostelTotalMonthly: 0
        });
      }

      toast.success("হোস্টেল সিট সফলভাবে খালি করা হয়েছে!");
      fetchEnrollments();
      fetchAllStudents();
    } catch (err) {
      console.error(err);
      toast.error("বাতিল করতে সমস্যা হয়েছে!");
    }
  };

  // Filtered Rooms
  const filteredRooms = rooms.filter(r => {
    const q = searchQuery.toLowerCase();
    return (
      (r.roomNo || '').toLowerCase().includes(q) ||
      (r.buildingName || '').toLowerCase().includes(q) ||
      (r.roomType || '').toLowerCase().includes(q)
    );
  });

  // Filtered Enrollments
  const activeResidents = enrollments.filter(e => e.status !== 'Vacated');
  const filteredResidents = activeResidents.filter(e => {
    const matchesRoom = selectedRoomFilter === 'all' || e.roomId === selectedRoomFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch = (
      (e.studentName || '').toLowerCase().includes(q) ||
      (e.studentRoll || '').toString().includes(q) ||
      (e.studentClass || '').toLowerCase().includes(q) ||
      (e.roomNo || '').toLowerCase().includes(q)
    );
    return matchesRoom && matchesSearch;
  });

  // Print Hostel Room Manifest Sheet
  const handlePrintRoomManifest = () => {
    const schoolTitle = schoolInfo?.schoolNameBn || schoolInfo?.schoolNameEn || 'স্কুল হোস্টেল ও বোর্ডিং';
    const schoolAddress = schoolInfo?.addressBn || schoolInfo?.addressEn || 'বাংলাদেশ';

    let tableRows = '';
    let counter = 1;

    rooms.forEach(rm => {
      const residentsInThisRoom = activeResidents.filter(st => st.roomId === rm.id);
      tableRows += `
        <tr style="background: #e0e7ff; font-weight: bold;">
          <td colspan="7" style="padding: 8px 12px; color: #312e81; font-size: 13px;">
            🏢 ${rm.buildingName} • ${rm.roomNo} (${rm.roomType}) | মোট সিট: ${rm.capacity} | বর্তমান ছাত্র: ${residentsInThisRoom.length} জন | মাসিক ফি: ৳${(rm.rentFee || 0) + (rm.mealFee || 0)}
          </td>
        </tr>
      `;

      if (residentsInThisRoom.length > 0) {
        residentsInThisRoom.forEach(st => {
          tableRows += `
            <tr>
              <td style="text-align: center;">${counter++}</td>
              <td style="font-weight: bold;">${st.studentName}</td>
              <td style="text-align: center;">${st.studentClass}</td>
              <td style="text-align: center;">${st.studentRoll}</td>
              <td style="text-align: center; font-weight: bold; color: #4338ca;">${st.bedNo || '-'}</td>
              <td style="text-align: right; font-weight: bold;">৳ ${st.totalMonthly || (Number(st.rentFee||0) + Number(st.mealFee||0))}</td>
              <td style="font-family: monospace;">${st.guardianPhone || '-'}</td>
            </tr>
          `;
        });
      } else {
        tableRows += `
          <tr>
            <td colspan="7" style="text-align: center; color: #15803d; font-size: 11.5px; font-style: italic;">
              সবগুলো সিট খালি রয়েছে (${rm.capacity}টি সিট খালি)
            </td>
          </tr>
        `;
      }
    });

    const html = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <title>Hostel Room & Residents Manifest</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; margin: 0; padding: 0; }
          .header { text-align: center; border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 16px; }
          .header h1 { margin: 0; font-size: 22px; color: #4338ca; }
          .header p { margin: 4px 0 0; font-size: 12px; color: #64748b; }
          .title-box { background: #eef2ff; border: 1.5px solid #c7d2fe; padding: 12px 16px; border-radius: 8px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
          .title-box h2 { margin: 0; font-size: 16px; color: #4338ca; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
          th { background: #4f46e5; color: white; font-weight: bold; text-align: center; }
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
            <h2>🏢 পূর্ণাঙ্গ হোস্টেল ও আবাসিক সিট বরাদ্দ তালিকা (Hostel Manifest)</h2>
            <div style="font-size: 12px; color: #475569; margin-top: 2px;">মোট কক্ষ: <strong>${rooms.length}টি</strong> | মোট আবাসিক শিক্ষার্থী: <strong>${activeResidents.length} জন</strong></div>
          </div>
          <div style="text-align: right; font-size: 12px; color: #64748b;">
            তারিখ: <strong>${new Date().toLocaleDateString('bn-BD')}</strong>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 35px;">ক্রম</th>
              <th>শিক্ষার্থীর নাম</th>
              <th style="width: 60px;">শ্রেণি</th>
              <th style="width: 50px;">রোল</th>
              <th style="width: 70px;">সিট/বেড নং</th>
              <th style="width: 90px; text-align: right;">মাসিক ফি</th>
              <th style="width: 120px;">অভিভাবকের মোবাইল</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>

        <div class="footer">
          <div class="sig-line">হোস্টেল সুপার / ওয়ার্ডেন</div>
          <div class="sig-line">হিসাবরক্ষক (Accounts)</div>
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

  // Stats calculation
  const totalCapacity = rooms.reduce((sum, r) => sum + (parseInt(r.capacity) || 0), 0);
  const occupiedBeds = activeResidents.length;
  const availableBeds = Math.max(0, totalCapacity - occupiedBeds);
  const totalExpectedRevenue = activeResidents.reduce((sum, r) => sum + (parseFloat(r.totalMonthly) || ((parseFloat(r.rentFee)||0) + (parseFloat(r.mealFee)||0))), 0);

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1><MdHotel style={{ color: '#4f46e5' }} /> হোস্টেল ও বোর্ডিং ব্যবস্থাপনা (Hostel System)</h1>
          <p>ভবন, রুম ও সিট বরাদ্দ, মেস খাবার চার্জ এবং আবাসিক শিক্ষার্থী ট্র্যাকিং</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.btnOutline} onClick={() => { fetchRooms(); fetchEnrollments(); }}>
            <MdRefresh /> রিফ্রেশ
          </button>
          <button className={styles.btnSuccess} onClick={() => openEnrollModal()}>
            <MdPersonAdd /> সিট বরাদ্দ / ভর্তি
          </button>
          <button className={styles.btnPrimary} onClick={openNewRoomModal}>
            <MdApartment /> নতুন রুম যোগ করুন
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statIndigo}`}>
            <MdMeetingRoom />
          </div>
          <div className={styles.statInfo}>
            <h3>{rooms.length} টি</h3>
            <p>মোট হোস্টেল রুম</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statGreen}`}>
            <MdBed />
          </div>
          <div className={styles.statInfo}>
            <h3>{occupiedBeds} / {totalCapacity}</h3>
            <p>সিট বরাদ্দ (খালি: {availableBeds})</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statAmber}`}>
            <MdGroup />
          </div>
          <div className={styles.statInfo}>
            <h3>{activeResidents.length} জন</h3>
            <p>বর্তমান আবাসিক শিক্ষার্থী</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={`${styles.statIcon} ${styles.statPurple}`}>
            <MdAttachMoney />
          </div>
          <div className={styles.statInfo}>
            <h3>৳ {totalExpectedRevenue.toLocaleString('en-IN')}</h3>
            <p>মাসিক সম্ভাব্য হোস্টেল ফি</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabsBar}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'rooms' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('rooms')}
        >
          <MdApartment /> রুম ও ভবন তালিকা <span className={styles.tabBadge}>{rooms.length}</span>
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'residents' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('residents')}
        >
          <MdGroup /> আবাসিক ছাত্র ও ফি তালিকা <span className={styles.tabBadge}>{activeResidents.length}</span>
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'sheet' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('sheet')}
        >
          <MdPrint /> সিট বরাদ্দ ও রুম শিট
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className={styles.filterBar}>
        <div className={styles.searchBox}>
          <MdSearch className={styles.searchIcon} />
          <input 
            type="text" 
            placeholder={activeTab === 'rooms' ? "রুম নম্বর, ভবন বা ধরন খুঁজুন..." : "শিক্ষার্থীর নাম, রোল, ক্লাস বা রুম খুঁজুন..."}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {activeTab !== 'rooms' && (
          <select 
            className={styles.filterSelect}
            value={selectedRoomFilter}
            onChange={e => setSelectedRoomFilter(e.target.value)}
          >
            <option value="all">সকল রুম (All Rooms)</option>
            {rooms.map(r => (
              <option key={r.id} value={r.id}>{r.buildingName} - {r.roomNo}</option>
            ))}
          </select>
        )}
      </div>

      {/* TAB 1: ROOMS GRID */}
      {activeTab === 'rooms' && (
        <div className={styles.roomGrid}>
          {filteredRooms.map(rm => {
            const residentsInRoom = activeResidents.filter(e => e.roomId === rm.id);
            const cap = rm.capacity || 4;
            const isFull = residentsInRoom.length >= cap;

            return (
              <div key={rm.id} className={styles.roomCard}>
                <div className={styles.roomCardHeader}>
                  <div>
                    <h3 className={styles.roomName}>{rm.roomNo}</h3>
                    <span className={styles.buildingBadge}>
                      {rm.buildingName} • {rm.roomType}
                    </span>
                  </div>
                  <span className={`${styles.badge} ${isFull ? styles.badgeRed : styles.badgeGreen}`}>
                    {residentsInRoom.length} / {cap} সিট
                  </span>
                </div>

                <div className={styles.feePillsRow}>
                  <div className={styles.feePill}>
                    সিট ভাড়া: <b>৳ {rm.rentFee || 0}</b>
                  </div>
                  <div className={styles.feePill}>
                    খাবার ফি: <b>৳ {rm.mealFee || 0}</b>
                  </div>
                  <div className={styles.feePill} style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                    মোট মাসিক: <b>৳ {(rm.rentFee || 0) + (rm.mealFee || 0)}</b>
                  </div>
                </div>

                {/* Bed Slots */}
                <div className={styles.bedsContainer}>
                  <div className={styles.bedsTitle}>
                    <span>বেড / সিট অবস্থা</span>
                    <span>{isFull ? 'রুম পূর্ণ' : `${cap - residentsInRoom.length}টি সিট খালি`}</span>
                  </div>
                  <div className={styles.bedSlotsGrid}>
                    {Array.from({ length: cap }).map((_, bIdx) => {
                      const bedLabel = `Bed-${bIdx + 1}`;
                      const occupant = residentsInRoom.find(st => st.bedNo === bedLabel);
                      return (
                        <div 
                          key={bIdx} 
                          className={`${styles.bedSlot} ${occupant ? styles.bedSlotOccupied : styles.bedSlotAvailable}`}
                        >
                          <strong style={{ fontSize: '11px' }}>{bedLabel}</strong>
                          {occupant ? (
                            <span style={{ fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {occupant.studentName} ({occupant.studentRoll})
                            </span>
                          ) : (
                            <span style={{ fontSize: '11px', fontWeight: 'bold' }}>✓ খালি</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {rm.wardenName && (
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    <strong>তত্ত্বাবধায়ক:</strong> {rm.wardenName} {rm.wardenPhone && `(${rm.wardenPhone})`}
                  </div>
                )}

                <div className={styles.roomFooter}>
                  <button 
                    className={styles.btnOutline}
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => {
                      setSelectedRoomFilter(rm.id);
                      setActiveTab('residents');
                    }}
                  >
                    ছাত্র তালিকা ({residentsInRoom.length})
                  </button>

                  <div className={styles.cardActions}>
                    <button 
                      className={styles.iconBtn} 
                      title="রুম এডিট করুন"
                      onClick={() => openEditRoomModal(rm)}
                    >
                      <MdEdit />
                    </button>
                    <button 
                      className={`${styles.iconBtn} ${styles.iconBtnDanger}`} 
                      title="রুম ডিলিট করুন"
                      onClick={() => handleDeleteRoom(rm.id, rm.roomNo)}
                    >
                      <MdDelete />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredRooms.length === 0 && !loading && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px', background: '#f8fafc', borderRadius: '14px', border: '1px dashed #cbd5e1' }}>
              <MdHotel style={{ fontSize: '48px', color: '#94a3b8', marginBottom: '10px' }} />
              <h3 style={{ margin: '0 0 6px', color: '#334155' }}>কোনো হোস্টেল রুম পাওয়া যায়নি</h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '14px' }}>নতুন রুম যুক্ত করতে উপরের "নতুন রুম যোগ করুন" বাটনে ক্লিক করুন।</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RESIDENTS */}
      {activeTab === 'residents' && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>শিক্ষার্থী</th>
                <th>শ্রেণি ও রোল</th>
                <th>রুম ও ভবন</th>
                <th>সিট/বেড নং</th>
                <th>সিট ভাড়া</th>
                <th>খাবার ফি</th>
                <th>মোট মাসিক ফি</th>
                <th style={{ textAlign: 'center' }}>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filteredResidents.map(res => (
                <tr key={res.id}>
                  <td>
                    <strong>{res.studentName}</strong>
                    {res.guardianPhone && (
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                        <MdPhone style={{ verticalAlign: 'middle', fontSize: '12px' }} /> {res.guardianPhone}
                      </div>
                    )}
                  </td>
                  <td>
                    {res.studentClass} {res.studentRoll ? `(রোল: ${res.studentRoll})` : ''}
                  </td>
                  <td>
                    <span className={styles.badgeIndigo} style={{ padding: '4px 8px', borderRadius: '6px', fontSize: '12px' }}>
                      {res.roomNo} ({res.buildingName})
                    </span>
                  </td>
                  <td>
                    <strong style={{ color: '#0f172a' }}>🛏️ {res.bedNo}</strong>
                  </td>
                  <td>৳ {res.rentFee || 0}</td>
                  <td>৳ {res.mealFee || 0}</td>
                  <td>
                    <strong style={{ color: '#16a34a', fontSize: '14px' }}>
                      ৳ {res.totalMonthly || ((res.rentFee || 0) + (res.mealFee || 0))}
                    </strong>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button 
                      className={styles.btnOutline} 
                      style={{ padding: '4px 10px', fontSize: '12px', color: '#dc2626', borderColor: '#fca5a5' }}
                      onClick={() => handleVacateHostel(res)}
                      title="সিট খালি / ছাত্র হোস্টেল রিলিজ"
                    >
                      <MdCancel /> সিট খালি করুন
                    </button>
                  </td>
                </tr>
              ))}

              {filteredResidents.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    কোনো শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: MANIFEST SHEET */}
      {activeTab === 'sheet' && (
        <div>
          <div style={{ background: 'linear-gradient(135deg, #1e1b4b, #312e81)', color: 'white', borderRadius: '12px', padding: '20px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h2 style={{ margin: '0 0 6px', fontSize: '18px' }}>🖨️ পূর্ণাঙ্গ হোস্টেল ও আবাসিক সিট বরাদ্দ শিট</h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#cbd5e1' }}>প্রতিটি রুমের বেড অনুযায়ী শিক্ষার্থীদের পূর্ণ তালিকা ওয়ার্ডেন ও হোস্টেল সুপারের রেকর্ডের জন্য প্রিন্ট করুন।</p>
            </div>
            <button className={styles.btnPrimary} style={{ background: '#4f46e5' }} onClick={handlePrintRoomManifest}>
              <MdPrint /> A4 শিট প্রিন্ট করুন
            </button>
          </div>

          <div className={styles.roomGrid}>
            {rooms.map(rm => {
              const residents = activeResidents.filter(st => st.roomId === rm.id);
              return (
                <div key={rm.id} className={styles.roomCard}>
                  <div className={styles.roomCardHeader}>
                    <div>
                      <h3 className={styles.roomName}>{rm.roomNo}</h3>
                      <span className={styles.buildingBadge}>{rm.buildingName}</span>
                    </div>
                    <span className={styles.badgeIndigo}>
                      {residents.length} / {rm.capacity} জন
                    </span>
                  </div>

                  <div style={{ marginTop: '10px', fontSize: '13px', color: '#475569' }}>
                    {residents.map((r, idx) => (
                      <div key={idx} style={{ padding: '4px 0', borderBottom: '1px dashed #e2e8f0', display: 'flex', justifyContent: 'space-between' }}>
                        <span><strong>{r.bedNo}:</strong> {r.studentName} ({r.studentClass})</span>
                        <span style={{ fontWeight: 'bold', color: '#16a34a' }}>৳{r.totalMonthly}</span>
                      </div>
                    ))}
                    {residents.length === 0 && (
                      <div style={{ fontStyle: 'italic', color: '#94a3b8', padding: '8px 0' }}>এই রুমে কোনো ছাত্র নেই।</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: ADD/EDIT ROOM */}
      {roomModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>{roomModal.isEdit ? 'হোস্টেল রুম সম্পাদনা' : 'নতুন হোস্টেল রুম তৈরি'}</h2>
              <button className={styles.closeBtn} onClick={() => setRoomModal({ ...roomModal, isOpen: false })}>
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveRoom}>
              <div className={styles.modalBody}>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label>ভবন / ব্লকের নাম *</label>
                    <input 
                      type="text" 
                      required
                      className={styles.inputControl}
                      placeholder="e.g. মেইন হোস্টেল ভবন"
                      value={roomModal.buildingName}
                      onChange={e => setRoomModal({ ...roomModal, buildingName: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>রুম নম্বর বা নাম *</label>
                    <input 
                      type="text" 
                      required
                      className={styles.inputControl}
                      placeholder="e.g. রুম ১০১ বা ব্লক-বি"
                      value={roomModal.roomNo}
                      onChange={e => setRoomModal({ ...roomModal, roomNo: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>রুমের ধরন (Room Type)</label>
                    <select 
                      className={styles.inputControl}
                      value={roomModal.roomType}
                      onChange={e => setRoomModal({ ...roomModal, roomType: e.target.value })}
                    >
                      {ROOM_TYPES.map((t, idx) => <option key={idx} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>মোট সিট / বেড সংখ্যা (Capacity) *</label>
                    <input 
                      type="number" 
                      min="1"
                      required
                      className={styles.inputControl}
                      value={roomModal.capacity}
                      onChange={e => setRoomModal({ ...roomModal, capacity: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>মাসিক সিট ভাড়া (Rent Fee - ৳)</label>
                    <input 
                      type="number" 
                      min="0"
                      className={styles.inputControl}
                      value={roomModal.rentFee}
                      onChange={e => setRoomModal({ ...roomModal, rentFee: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>মাসিক খাবার ফি (Meal Fee - ৳)</label>
                    <input 
                      type="number" 
                      min="0"
                      className={styles.inputControl}
                      value={roomModal.mealFee}
                      onChange={e => setRoomModal({ ...roomModal, mealFee: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>ওয়ার্ডেন / কেয়ারটেকারের নাম</label>
                    <input 
                      type="text" 
                      className={styles.inputControl}
                      placeholder="e.g. মোঃ আনোয়ার হোসেন"
                      value={roomModal.wardenName}
                      onChange={e => setRoomModal({ ...roomModal, wardenName: e.target.value })}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>ওয়ার্ডেনের মোবাইল নম্বর</label>
                    <input 
                      type="text" 
                      className={styles.inputControl}
                      placeholder="e.g. 017xxxxxxxx"
                      value={roomModal.wardenPhone}
                      onChange={e => setRoomModal({ ...roomModal, wardenPhone: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button type="button" className={styles.btnOutline} onClick={() => setRoomModal({ ...roomModal, isOpen: false })}>
                  বাতিল
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  {roomModal.isEdit ? 'আপডেট সম্পন্ন করুন' : 'রুম সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ENROLL STUDENT IN HOSTEL */}
      {enrollModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>হোস্টেল সিট বরাদ্দ ও ভর্তি</h2>
              <button className={styles.closeBtn} onClick={() => setEnrollModal({ ...enrollModal, isOpen: false })}>
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveEnrollment}>
              <div className={styles.modalBody}>
                {/* Search Student Selector */}
                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                  <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#0f172a', marginBottom: '6px', display: 'block' }}>
                    শিক্ষার্থী নির্বাচন করুন *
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
                      placeholder="নাম বা রোল দিয়ে খুঁজুন..."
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
                            background: enrollModal.studentId === st.id ? '#e0e7ff' : 'transparent',
                            borderBottom: '1px solid #f1f5f9'
                          }}
                        >
                          <span><strong>{st.aNameEn || st.aNameBn}</strong> (রোল: {st.aRoll || '-'})</span>
                          <span style={{ color: '#4f46e5' }}>শ্রেণি: {st.aClass || '-'}</span>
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
                  <label>হোস্টেল রুম বেছে নিন *</label>
                  <select 
                    required
                    className={styles.inputControl}
                    value={enrollModal.roomId}
                    onChange={e => handleEnrollRoomChange(e.target.value)}
                  >
                    <option value="">-- রুম নির্বাচন করুন --</option>
                    {rooms.map(r => {
                      const occ = enrollments.filter(e => e.roomId === r.id && e.status !== 'Vacated').length;
                      return (
                        <option key={r.id} value={r.id}>
                          {r.buildingName} - {r.roomNo} ({occ}/{r.capacity} সিট পূর্ণ) • মাসিক: ৳{(r.rentFee||0)+(r.mealFee||0)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {enrollModal.roomId && (
                  <>
                    <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
                      <div className={styles.formGroup}>
                        <label>সিট / বেড নম্বর *</label>
                        <select 
                          className={styles.inputControl}
                          value={enrollModal.bedNo}
                          onChange={e => setEnrollModal({ ...enrollModal, bedNo: e.target.value })}
                        >
                          {Array.from({ length: rooms.find(r => r.id === enrollModal.roomId)?.capacity || 4 }).map((_, i) => (
                            <option key={i} value={`Bed-${i + 1}`}>Bed-{i + 1}</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.formGroup}>
                        <label>ভর্তির তারিখ</label>
                        <input 
                          type="date"
                          required
                          className={styles.inputControl}
                          value={enrollModal.enrollDate}
                          onChange={e => setEnrollModal({ ...enrollModal, enrollDate: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
                      <div className={styles.formGroup}>
                        <label>মাসিক সিট ভাড়া (Rent Fee - ৳) *</label>
                        <input 
                          type="number"
                          min="0"
                          required
                          className={styles.inputControl}
                          value={enrollModal.rentFee}
                          onChange={e => setEnrollModal({ ...enrollModal, rentFee: e.target.value })}
                        />
                      </div>

                      <div className={styles.formGroup}>
                        <label>মাসিক খাবার ফি (Meal Fee - ৳) *</label>
                        <input 
                          type="number"
                          min="0"
                          required
                          className={styles.inputControl}
                          value={enrollModal.mealFee}
                          onChange={e => setEnrollModal({ ...enrollModal, mealFee: e.target.value })}
                        />
                      </div>
                    </div>

                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', color: '#166534', fontWeight: 'bold' }}>সর্বমোট মাসিক হোস্টেল ফি:</span>
                      <strong style={{ fontSize: '17px', color: '#15803d' }}>
                        ৳ {(parseFloat(enrollModal.rentFee || 0) + parseFloat(enrollModal.mealFee || 0))}
                      </strong>
                    </div>
                  </>
                )}

                <div className={styles.formGroup}>
                  <label>বিশেষ নোট (ঐচ্ছিক)</label>
                  <input 
                    type="text"
                    className={styles.inputControl}
                    placeholder="e.g. বিশেষ ছাড় বা নিয়মাবলী"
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
                  সিট বরাদ্দ সম্পন্ন করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default HostelManager;

