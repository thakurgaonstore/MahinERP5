import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { doc, getDoc, collection, query, getDocs, addDoc, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { defaultDb } from '../../firebase/config';
import { resolveCustomDomain, updateSchoolBranding, isCustomDomain as checkCustomDomain } from '../../utils/domainResolver';
import styles from './SchoolPublicWebsite.module.css';
import GovtWebsiteTheme from './GovtWebsiteTheme';
import DynamicTeachersDirectory from './DynamicTeachersDirectory';
import DynamicResultSearch from './DynamicResultSearch';
import DynamicDownloadsCenter from './DynamicDownloadsCenter';
import { applySchoolSeo } from '../../utils/seoHelper';
import { 
  MdPhone, 
  MdEmail, 
  MdLocationOn, 
  MdSchool, 
  MdCampaign, 
  MdArrowForward, 
  MdArrowBack,
  MdMenu, 
  MdClose, 
  MdKeyboardArrowDown, 
  MdCheckCircle, 
  MdLock, 
  MdHome,
  MdPerson, 
  MdNotificationsActive,
  MdDownload,
  MdCalendarMonth,
  MdScience,
  MdComputer,
  MdLibraryBooks,
  MdSecurity,
  MdSportsSoccer,
  MdTv,
  MdSend,
  MdPrint
} from 'react-icons/md';
import { FaWhatsapp, FaFacebookF, FaYoutube, FaTwitter, FaFilePdf, FaDownload, FaMapMarkedAlt, FaAndroid } from 'react-icons/fa';
import { printOfficialNotice, getNoticeBadgeTitle } from '../../utils/printNoticeHelper';
import { DEFAULT_SAMPLE_TEACHERS, DEFAULT_SAMPLE_VIDEOS, getYouTubeEmbedUrl, DEFAULT_GOVT_NAV_MENU } from '../../utils/govtWebsiteDefaults';
import { toast } from 'react-hot-toast';

const DEFAULT_SLIDES = [
  {
    id: 's1',
    bgImg: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1600&auto=format&fit=crop',
    tag: 'আধুনিক ডিজিটাল বিদ্যাপীঠ',
    title: 'জ্ঞান, শৃঙ্খলা ও আদর্শ',
    highlight: 'মানুষ গড়ার প্রত্যয়ে',
    subtitle: 'মানসম্মত আধুনিক শিক্ষা, প্রযুক্তি ও নৈতিকতার সমন্বয়ে একটি আদর্শ শিক্ষা প্রতিষ্ঠান। আপনার সন্তানের স্বপ্ন পূরণের নির্ভরযোগ্য ঠিকানা।',
    specs: [
      { value: '১২০০+', label: 'শিক্ষার্থী' },
      { value: '৪৫+', label: 'শিক্ষক-শিক্ষিকা' },
      { value: '১০০%', label: 'পাসের হার' },
      { value: '২৪+', label: 'স্মার্ট ক্লাসরুম' }
    ],
    pills: ['কম্পিউটার ল্যাব', 'বিজ্ঞানাগার', 'সমৃদ্ধ লাইব্রেরি', 'সিসিটিভি ক্যাম্পাস', 'সহশিক্ষা কার্যক্রম'],
    btn1Text: 'ভর্তি আবেদন ↗',
    btn1Link: '#admission',
    btn2Text: 'নোটিশ বোর্ড',
    btn2Link: '#notices',
    badgeLabel: 'EIIN',
    badgeValue: '১২৩৪৫৬',
    deviceStat1Val: 'ডিজিটাল',
    deviceStat1Lbl: 'স্মার্ট ক্যাম্পাস',
    deviceStat2Val: '১০০%',
    deviceStat2Lbl: 'সাফল্য'
  },
  {
    id: 's2',
    bgImg: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1600&auto=format&fit=crop',
    tag: 'প্রযুক্তি নির্ভর শিক্ষা',
    title: 'একবিংশ শতাব্দীর চ্যালেঞ্জে',
    highlight: 'স্মার্ট শিক্ষা ব্যবস্থা',
    subtitle: 'মাল্টিমিডিয়া ক্লাসরুম ও ব্যবহারিক ল্যাবের মাধ্যমে দক্ষ ও আলোকিত আগামী প্রজন্ম গড়ে তোলাই আমাদের প্রধান অঙ্গীকার।',
    specs: [
      { value: '৩-ইন-১', label: 'সিস্টেম' },
      { value: '৯৯%+', label: 'উপস্থিতি' },
      { value: '২০+', label: 'কম্পিউটার' },
      { value: '২৪/৭', label: 'ডিজিটাল সাপোর্ট' }
    ],
    pills: ['মাল্টিমিডিয়া ক্লাসরুম', 'রোবোটিক্স ও কোডিং', 'স্পোর্টস একাডেমি', 'স্পিকিং ক্লাব'],
    btn1Text: 'আমাদের সম্পর্কে ↗',
    btn1Link: '#about',
    btn2Text: 'যোগাযোগ করুন',
    btn2Link: '#contact',
    badgeLabel: 'সেশন',
    badgeValue: '২০২৬',
    deviceStat1Val: 'A+',
    deviceStat1Lbl: 'বোর্ড ফলাফল',
    deviceStat2Val: 'স্মার্ট',
    deviceStat2Lbl: 'ল্যাব সুবিধা'
  }
];

const DEFAULT_MENU_ITEMS = [
  { title: 'হোম', url: '#home' },
  { title: 'আমাদের সম্পর্কে', url: '#about' },
  { title: 'নোটিশ বোর্ড', url: '#notices' },
  { title: 'একাডেমিক', url: '#academic' },
  { title: 'ভর্তি আবেদন', url: '#admission' },
  { title: 'গ্যালারি', url: '#gallery' },
  { title: 'যোগাযোগ', url: '#contact' }
];

const DEFAULT_TICKER_ITEMS = [
  { text: '২০২৬ শিক্ষাবর্ষে ৬ষ্ঠ থেকে ৯ম শ্রেণিতে অনলাইনে ভর্তি আবেদন চলছে! বিস্তারিত জানতে নোটিশ বোর্ড দেখুন।', link: '#admission' },
  { text: 'সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকদের জন্য স্মার্ট পোর্টাল সক্রিয় রয়েছে।', link: '#notices' }
];

const DEFAULT_QUICK_LINKS = [
  { title: 'আমাদের সম্পর্কে', url: '#about' },
  { title: 'নোটিশ বোর্ড', url: '#notices' },
  { title: 'অনলাইন ভর্তি', url: '#admission' },
  { title: 'পোর্টাল লগইন (শিক্ষক ও শিক্ষার্থী)', url: '/portalerp' },
  { title: 'স্কুল ইআরপি লগইন', url: '/schoolerp' }
];

const DEFAULT_USEFUL_LINKS = [
  { title: 'শিক্ষা মন্ত্রণালয়', url: 'https://moedu.gov.bd' },
  { title: 'মাউশি অধিদপ্তর', url: 'https://dshe.gov.bd' },
  { title: 'শিক্ষা বোর্ড', url: 'https://dhakaeducationboard.gov.bd' },
  { title: 'অনলাইন ফলাফল', url: 'http://www.educationboardresults.gov.bd' }
];

const formatMenuTitle = (rawTitle) => {
  if (!rawTitle) return '';
  const trimmed = rawTitle.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'home') return 'হোম';
  if (lower === 'about' || lower === 'about us') return 'আমাদের কথা';
  if (lower === 'notice' || lower === 'notices') return 'নোটিশ বোর্ড';
  if (lower === 'academic') return 'একাডেমিক';
  if (lower === 'admission' || lower === 'online admission') return 'ভর্তি আবেদন';
  if (lower === 'gallery') return 'গ্যালারি';
  if (lower === 'contact' || lower === 'contact us') return 'যোগাযোগ';
  return trimmed;
};

const parseSafeDate = (raw) => {
  if (!raw) return new Date();
  if (typeof raw?.toDate === 'function') return raw.toDate();
  if (raw?.seconds) return new Date(raw.seconds * 1000);
  if (typeof raw === 'number') return new Date(raw);
  if (typeof raw === 'string') {
    if (raw.includes('/')) {
      const p = raw.split('/');
      if (p.length === 3) {
        const d = parseInt(p[0], 10);
        const m = parseInt(p[1], 10) - 1;
        const y = parseInt(p[2], 10);
        const parsed = new Date(y, m, d);
        if (!isNaN(parsed.getTime())) return parsed;
      }
    }
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
};

const SchoolPublicWebsite = ({ initialSchoolId, pageSlugOverride = null, isCustomDomain = false }) => {
  const { schoolId: paramSchoolId, pageSlug: routePageSlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const effectiveSchoolId = (initialSchoolId || paramSchoolId || '').trim();

  // Custom Page Hash Navigation (#page_<slug>, #results, #downloads)
  const [hashPageSlug, setHashPageSlug] = useState(() => {
    if (typeof window !== 'undefined') {
      const h = window.location.hash;
      if (h.startsWith('#page_')) return h.replace('#page_', '');
      if (h === '#results' || h === '#downloads') return h.replace('#', '');
    }
    return null;
  });

  useEffect(() => {
    const handleHash = () => {
      const h = window.location.hash;
      if (h.startsWith('#page_')) {
        setHashPageSlug(h.replace('#page_', ''));
      } else if (h === '#results' || h === '#downloads') {
        setHashPageSlug(h.replace('#', ''));
      } else if (h === '#home' || !h) {
        setHashPageSlug(null);
      }
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const getInitialCachedSchool = (id) => {
    if (!id) return null;
    try {
      const saved = localStorage.getItem(`cached_school_pub_${id}`);
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  };

  const [schoolId, setSchoolId] = useState(effectiveSchoolId);
  const [cachedSchool, setCachedSchool] = useState(() => getInitialCachedSchool(effectiveSchoolId));
  const [loading, setLoading] = useState(true);
  const [websiteData, setWebsiteData] = useState(null);
  const [globalData, setGlobalData] = useState(null);
  const [notices, setNotices] = useState([]);
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [selectedNoticeTab, setSelectedNoticeTab] = useState('সকল');
  const [teachers, setTeachers] = useState([]);
  const [modernTeacherPage, setModernTeacherPage] = useState(1);
  
  // Theme is fixed to BD Govt Standard Portal
  const activeTheme = 'govt';
  
  // Slider state
  const [currentSlide, setCurrentSlide] = useState(0);
  const [sliderProgress, setSliderProgress] = useState(0);

  // Modals & Navigation
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [messageModal, setMessageModal] = useState(null); // { title, name, role, photo, content }
  const [admissionModalOpen, setAdmissionModalOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  // Online Admission Form
  const [admissionForm, setAdmissionForm] = useState({
    studentNameBn: '',
    studentNameEn: '',
    desiredClass: 'ষষ্ঠ শ্রেণি',
    gender: 'পুরুষ',
    fatherName: '',
    motherName: '',
    mobile: '',
    guardianMobile: '',
    address: '',
    previousSchool: ''
  });
  const [submittingAdmission, setSubmittingAdmission] = useState(false);
  const [admissionSuccessId, setAdmissionSuccessId] = useState(null);

  // Contact Form
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: ''
  });
  const [sendingContact, setSendingContact] = useState(false);

  const handleInstallAndroidApp = () => {
    if (window.deferredPrompt) {
      window.deferredPrompt.prompt();
      window.deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the Android App installation');
        }
        window.deferredPrompt = null;
      });
    } else if (websiteData?.androidAppUrl) {
      window.open(websiteData.androidAppUrl, '_blank');
    } else {
      alert("📱 অ্যান্ড্রয়েড মোবাইল অ্যাপ ইনস্টলেশন:\n\n১. আপনার মোবাইলের গুগল ক্রোম (Chrome) ব্রাউজারের উপরে ডানদিকের ৩-ডট (⋮) মেনুতে ট্যাপ করুন।\n২. 'Install app' বা 'Add to Home screen' (হোমস্ক্রিনে যুক্ত করুন)-এ ট্যাপ করুন।\n\nঅ্যাপটি সরাসরি আপনার ফোনে মোবাইল অ্যাপ হিসেবে ইনস্টল হয়ে যাবে!");
    }
  };

  // Sync effectiveSchoolId if params or prop changes
  useEffect(() => {
    if (effectiveSchoolId && effectiveSchoolId !== schoolId) {
      setSchoolId(effectiveSchoolId);
    }
  }, [effectiveSchoolId, schoolId]);

  // Resolve schoolId if missing
  useEffect(() => {
    if (!schoolId) {
      (async () => {
        try {
          const tenant = await resolveCustomDomain();
          if (tenant?.schoolId) {
            setSchoolId(tenant.schoolId);
          }
        } catch (e) {
          console.error("Domain resolve error in Public Website:", e);
        }
      })();
    }
  }, [schoolId]);

  // Load School Configuration & Notices
  useEffect(() => {
    if (!schoolId) return;

    const fetchWebsiteData = async () => {
      setLoading(true);
      try {
        // 1. Fetch Platform Settings (Global SuperAdmin defaults: footer credits, branding)
        let sysObj = {};
        try {
          const platSnap = await getDoc(doc(defaultDb, 'platform', 'settings'));
          if (platSnap.exists()) {
            sysObj = platSnap.data();
          } else {
            const sysSnap = await getDoc(doc(defaultDb, 'system', 'platform_settings'));
            if (sysSnap.exists()) sysObj = sysSnap.data();
          }
        } catch (e) {
          console.warn("Could not fetch platform settings:", e);
        }

        // 2. Fetch Root School Doc (Name, logo fallback)
        let rootObj = {};
        try {
          const rootSnap = await getDoc(doc(defaultDb, 'schools', schoolId));
          if (rootSnap.exists()) rootObj = rootSnap.data();
        } catch (e) {
          console.warn("Could not fetch root school doc:", e);
        }

        // 3. Fetch Global Settings (Logo, basic contact, school names)
        let globalObj = {};
        try {
          const globalRef = doc(defaultDb, 'schools', schoolId, 'settings', 'global');
          const globalSnap = await getDoc(globalRef);
          if (globalSnap.exists()) globalObj = globalSnap.data();
        } catch (e) {
          console.warn("Could not fetch global settings:", e);
        }
        setGlobalData({ ...sysObj, ...rootObj, ...globalObj });

        // 3. Fetch Website Specific CMS Config
        let webObj = {};
        try {
          const webRef = doc(defaultDb, 'schools', schoolId, 'settings', 'website');
          const webSnap = await getDoc(webRef);
          if (webSnap.exists()) webObj = webSnap.data();
        } catch (e) {
          console.warn("Could not fetch website settings:", e);
        }

        // Fallback for custom pages if stored in standalone custom_pages doc
        if (!webObj.customPages || !Array.isArray(webObj.customPages) || webObj.customPages.length === 0) {
          try {
            const cpRef = doc(defaultDb, 'schools', schoolId, 'settings', 'custom_pages');
            const cpSnap = await getDoc(cpRef);
            if (cpSnap.exists() && Array.isArray(cpSnap.data()?.pages)) {
              webObj = { ...webObj, customPages: cpSnap.data().pages };
            }
          } catch (e) {
            console.warn("Could not fetch custom_pages fallback:", e);
          }
        }

        setWebsiteData(webObj);

        // Website permanently operates on BD Govt portal standard

        // Cache school info for instant subsequent loading screens
        const savedInfo = {
          nameBn: webObj?.header?.schoolNameBn || globalObj?.schoolNameBn || rootObj?.schoolNameBn || '',
          nameEn: webObj?.header?.schoolNameEn || globalObj?.schoolNameEn || rootObj?.schoolNameEn || '',
          logo: webObj?.header?.logoUrl || globalObj?.logoUrl || globalObj?.logo || rootObj?.logoUrl || rootObj?.logo || '',
          eiin: webObj?.eiin || globalObj?.eiin || rootObj?.eiin || '',
          slogan: webObj?.header?.slogan || 'জ্ঞান, প্রযুক্তি ও মূল্যবোধের সমন্বয়ে আলোকিত আগামী গড়ার অঙ্গীকার'
        };
        try {
          localStorage.setItem(`cached_school_pub_${schoolId}`, JSON.stringify(savedInfo));
          setCachedSchool(savedInfo);
        } catch (e) {}

        // 4. Fetch Live Notices
        const noticesQ = query(collection(defaultDb, 'schools', schoolId, 'notices'), limit(15));
        const noticesSnap = await getDocs(noticesQ);
        const noticesArr = [];
        noticesSnap.forEach(d => noticesArr.push({ id: d.id, ...d.data() }));
        noticesArr.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setNotices(noticesArr);

        // 5. Fetch Teachers & Staff from software
        try {
          const staffSnap = await getDocs(collection(defaultDb, 'schools', schoolId, 'staff'));
          const staffArr = [];
          staffSnap.forEach(d => {
            const data = d.data();
            if (data.status !== 'Inactive') {
              staffArr.push({ id: d.id, ...data });
            }
          });
          // Sort hierarchy: Headmaster / Principal first -> Assistant Headmaster -> others by designation / name
          staffArr.sort((a, b) => {
            const desA = (a.designation || '').toLowerCase();
            const desB = (b.designation || '').toLowerCase();
            const isHeadA = desA.includes('প্রধান') || desA.includes('head') || desA.includes('principal') || desA.includes('অধ্যক্ষ');
            const isHeadB = desB.includes('প্রধান') || desB.includes('head') || desB.includes('principal') || desB.includes('অধ্যক্ষ');
            if (isHeadA && !isHeadB) return -1;
            if (!isHeadA && isHeadB) return 1;
            const isAsstA = desA.includes('সহকারী প্রধান') || desA.includes('asst. head') || desA.includes('উপাধ্যক্ষ');
            const isAsstB = desB.includes('সহকারী প্রধান') || desB.includes('asst. head') || desB.includes('উপাধ্যক্ষ');
            if (isAsstA && !isAsstB) return -1;
            if (!isAsstA && isAsstB) return 1;
            return (a.nameBn || a.nameEn || '').localeCompare(b.nameBn || b.nameEn || '');
          });
          setTeachers(staffArr);
        } catch (e) {
          console.warn("Could not fetch staff for public website:", e);
        }
      } catch (err) {
        console.error("Error fetching school website data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchWebsiteData();
  }, [schoolId]);

  // Active Slides Array
  const slides = (websiteData?.slides && websiteData.slides.length > 0) ? websiteData.slides : DEFAULT_SLIDES;

  // Auto Slider Timer & Progress Bar
  useEffect(() => {
    if (!slides || slides.length <= 1) return;

    const duration = 6500; // 6.5s per slide
    const intervalTime = 50;
    const step = (intervalTime / duration) * 100;

    const timer = setInterval(() => {
      setSliderProgress(prev => {
        if (prev >= 100) {
          setCurrentSlide(curr => (curr + 1) % slides.length);
          return 0;
        }
        return prev + step;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [currentSlide, slides.length]);

  const handleNextSlide = () => {
    setCurrentSlide(prev => (prev + 1) % slides.length);
    setSliderProgress(0);
  };

  const handlePrevSlide = () => {
    setCurrentSlide(prev => (prev - 1 + slides.length) % slides.length);
    setSliderProgress(0);
  };

  const handleGoToSlide = (idx) => {
    setCurrentSlide(idx);
    setSliderProgress(0);
  };

  // Online Admission Submit Handler
  const handleAdmissionSubmit = async (e) => {
    e.preventDefault();
    if (!admissionForm.studentNameBn || !admissionForm.mobile) {
      toast.error('শিক্ষার্থীর নাম ও মোবাইল নম্বর পূরণ করা আবশ্যক।');
      return;
    }

    setSubmittingAdmission(true);
    try {
      const trackingId = 'ADM-' + Math.floor(100000 + Math.random() * 900000);
      await addDoc(collection(defaultDb, 'schools', schoolId, 'online_admissions'), {
        ...admissionForm,
        trackingId,
        status: 'pending',
        appliedAt: serverTimestamp(),
        createdAt: Date.now()
      });

      setAdmissionSuccessId(trackingId);
      toast.success('ভর্তি আবেদন সফলভাবে সম্পন্ন হয়েছে!');
      setAdmissionForm({
        studentNameBn: '',
        studentNameEn: '',
        desiredClass: 'ষষ্ঠ শ্রেণি',
        gender: 'পুরুষ',
        fatherName: '',
        motherName: '',
        mobile: '',
        guardianMobile: '',
        address: '',
        previousSchool: ''
      });
    } catch (err) {
      console.error("Admission submit error:", err);
      toast.error('আবেদন পাঠাতে সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
    } finally {
      setSubmittingAdmission(false);
    }
  };

  // Direct WhatsApp Forwarder (Zero Database Clutter)
  const handleSendToWhatsApp = (e) => {
    if (e) e.preventDefault();
    if (!contactForm.name || !contactForm.phone || !contactForm.message) {
      toast.error('অনুগ্রহ করে নাম, মোবাইল নম্বর ও বার্তা লিখুন।');
      return;
    }

    const cleanNumber = whatsapp || (cleanPhone.startsWith('01') ? `88${cleanPhone}` : cleanPhone);
    if (!cleanNumber) {
      toast.error('বিদ্যালয়ের WhatsApp নম্বর সক্রিয় নেই। অনুগ্রহ করে সরাসরি ফোন করুন।');
      return;
    }

    const lines = [
      `*🏛️ নতুন অনুসন্ধান / বার্তা (${schoolNameBn})*`,
      `━━━━━━━━━━━━━━━━━━`,
      `👤 *নাম:* ${contactForm.name}`,
      `📞 *মোবাইল:* ${contactForm.phone}`,
      contactForm.email ? `✉️ *ইমেইল:* ${contactForm.email}` : '',
      contactForm.subject ? `🏷️ *বিষয়:* ${contactForm.subject}` : '',
      `━━━━━━━━━━━━━━━━━━`,
      `📝 *বার্তা:*`,
      contactForm.message
    ].filter(Boolean).join('\n');

    const whatsappUrl = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(lines)}`;
    window.open(whatsappUrl, '_blank');

    toast.success('WhatsApp এ বার্তা পাঠানো হচ্ছে...');
    setContactForm({ name: '', phone: '', email: '', subject: '', message: '' });
    setContactModalOpen(false);
  };

  const handleSendToMessenger = (e) => {
    if (e) e.preventDefault();
    const fbUrl = websiteData?.footer?.social?.facebook || '';
    if (!fbUrl) {
      toast.error('বিদ্যালয়ের অফিসিয়াল ফেসবুক পেজ যুক্ত করা নেই। WhatsApp এ বার্তা দিন।');
      return;
    }
    const cleanSlug = fbUrl.replace(/https?:\/\/(www\.)?facebook\.com\/?/, '').replace(/\/$/, '').split('?')[0];
    const messengerUrl = cleanSlug ? `https://m.me/${cleanSlug}` : fbUrl;
    window.open(messengerUrl, '_blank');
  };

  // Data Merging
  const schoolNameBn = websiteData?.header?.schoolNameBn || websiteData?.schoolNameBn || globalData?.schoolNameBn || 'মডেল উচ্চ বিদ্যালয়';
  const schoolNameEn = websiteData?.header?.schoolNameEn || websiteData?.schoolNameEn || globalData?.schoolNameEn || globalData?.schoolName || '';
  const schoolSlogan = websiteData?.header?.slogan || websiteData?.header?.sloganBn || websiteData?.sloganBn || globalData?.sloganBn || 'জ্ঞান ও শৃঙ্খলাই আমাদের ব্রত';
  const sloganBn = websiteData?.sloganBn || websiteData?.header?.sloganBn || schoolSlogan;
  const sloganEn = websiteData?.sloganEn || websiteData?.header?.sloganEn || globalData?.sloganEn || '';
  const logoUrl = websiteData?.header?.logoUrl || websiteData?.logoUrl || globalData?.logoUrl || '';
  const phone = String(websiteData?.header?.topPhone || websiteData?.topPhone || globalData?.phone || '০১৭০০-০০০০০০');
  const email = String(websiteData?.header?.topEmail || websiteData?.topEmail || globalData?.email || 'school@example.com');
  const address = String(websiteData?.header?.topAddress || websiteData?.topAddress || globalData?.addressBn || 'পায়রাডাঙ্গা, ভেলাজান, ঠাকুরগাঁও সদর');
  const eiin = String(websiteData?.header?.eiin || websiteData?.eiin || globalData?.eiin || '');
  const schoolCode = String(websiteData?.header?.schoolCode || websiteData?.schoolCode || globalData?.schoolCode || '');
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  
  // If stored whatsappNumber was the system placeholder 01811544992, prefer school's actual phone
  const storedWhatsApp = String(websiteData?.whatsappNumber || globalData?.whatsappNumber || websiteData?.footer?.social?.whatsapp || '').replace(/[^0-9]/g, '');
  const activeWhatsAppDigits = (storedWhatsApp && storedWhatsApp !== '01811544992' && storedWhatsApp !== '8801811544992')
    ? storedWhatsApp
    : (cleanPhone || storedWhatsApp);

  const whatsapp = activeWhatsAppDigits.startsWith('01') ? `88${activeWhatsAppDigits}` : activeWhatsAppDigits;

  // Custom Page Resolution
  const activePageSlug = (pageSlugOverride || routePageSlug || hashPageSlug || '').toLowerCase();
  const isDynamicTeachersSlug = ['teachers', 'staff', 'faculty', 'teachers-list', 'teacher-list', 'teachers-staff'].includes(activePageSlug);
  const isDynamicResultsSlug = ['results', 'result', 'exam-result', 'exam-results', 'marksheet', 'mark-sheet'].includes(activePageSlug);
  const isDynamicDownloadsSlug = ['downloads', 'download', 'syllabus', 'routines', 'academic-downloads'].includes(activePageSlug);

  const foundCustomPage = (websiteData?.customPages || []).find(
    p => (p.slug || '').toLowerCase() === activePageSlug || p.id === activePageSlug
  );

  const activeCustomPage = foundCustomPage || (isDynamicTeachersSlug ? {
    id: 'dynamic-teachers-page',
    title: websiteData?.teachersSectionTitle || 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি',
    slug: activePageSlug || 'teachers',
    content: '[TEACHERS_DIRECTORY]',
    published: true,
    updatedAt: new Date().toISOString()
  } : isDynamicResultsSlug ? {
    id: 'dynamic-results-page',
    title: 'পাবলিক রেজাল্ট সার্চ ও নম্বরপত্র অনুসন্ধান',
    slug: activePageSlug || 'results',
    content: '[PUBLIC_RESULTS]',
    published: true,
    updatedAt: new Date().toISOString()
  } : isDynamicDownloadsSlug ? {
    id: 'dynamic-downloads-page',
    title: websiteData?.downloadsTitle || 'একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার',
    slug: activePageSlug || 'downloads',
    content: '[ACADEMIC_DOWNLOADS]',
    published: true,
    updatedAt: new Date().toISOString()
  } : null);

  // Auto-detect custom domain (from prop or current browser window hostname)
  const isCustom = Boolean(isCustomDomain || (typeof window !== 'undefined' && checkCustomDomain()));

  const schoolPathPrefix = isCustom 
    ? '' 
    : (window.location.pathname.startsWith('/s/') ? `/s/${effectiveSchoolId}` : `/${effectiveSchoolId}`);
  const homeUrl = isCustom ? '/' : `${schoolPathPrefix}/home`;

  const resolveNavLink = (rawUrl) => {
    if (!rawUrl) return '#';
    let url = String(rawUrl).trim();

    // 1. External protocols
    if (url.startsWith('tel:') || url.startsWith('mailto:') || url.startsWith('javascript:')) {
      return url;
    }

    // 2. Auto-normalize any full platform URL or current-site URL so it never leaks platform domain on custom domains
    if (url.startsWith('http://') || url.startsWith('https://')) {
      try {
        const parsed = new URL(url);
        const parsedHost = parsed.hostname.toLowerCase();
        const currentHost = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
        const isInternalHost = 
          parsedHost === 'mahinerp-school.pages.dev' ||
          parsedHost === 'sms1.thakurgaonshop.com' ||
          parsedHost === 'mahinschool.web.app' ||
          parsedHost === 'mahinschool.firebaseapp.com' ||
          parsedHost === 'localhost' ||
          parsedHost === '127.0.0.1' ||
          (currentHost && parsedHost === currentHost);

        if (isInternalHost) {
          url = parsed.pathname + parsed.search + parsed.hash;
        } else {
          return url;
        }
      } catch (e) {
        // Continue
      }
    }

    // 2.5 Special dedicated page routes for results & downloads
    if (url === '#results' || url === 'results' || url === '#page_results' || url === '/results') {
      return isCustom ? '/page/results' : `${schoolPathPrefix}/page/results`;
    }
    if (url === '#downloads' || url === 'downloads' || url === '#page_downloads' || url === '/downloads') {
      return isCustom ? '/page/downloads' : `${schoolPathPrefix}/page/downloads`;
    }

    // 3. Hash-based custom page links (e.g. #page/history or #page_history)
    if (url.startsWith('#page/') || url.startsWith('#page_')) {
      const slug = url.replace(/^#(page\/|page_)/, '');
      return isCustom ? `/page/${slug}` : `${schoolPathPrefix}/page/${slug}`;
    }

    // 4. Pure slug (e.g. 'history')
    if (!url.startsWith('/') && !url.startsWith('#') && !url.includes(':') && !url.includes('.')) {
      return isCustom ? `/page/${url}` : `${schoolPathPrefix}/page/${url}`;
    }

    // 5. Absolute custom page links (/page/history)
    if (url.startsWith('/page/')) {
      return isCustom ? url : `${schoolPathPrefix}${url}`;
    }

    // 6. Absolute school page links (e.g. /fnibhs/page/history or /s/fnibhs/...)
    if (effectiveSchoolId) {
      const sPrefix = `/s/${effectiveSchoolId}`;
      const normPrefix = `/${effectiveSchoolId}`;
      if (url.startsWith(sPrefix)) {
        const rest = url.substring(sPrefix.length) || '/';
        return isCustom ? rest : `${schoolPathPrefix}${rest === '/' ? '/home' : rest}`;
      } else if (url.startsWith(normPrefix)) {
        const rest = url.substring(normPrefix.length) || '/';
        return isCustom ? rest : `${schoolPathPrefix}${rest === '/' ? '/home' : rest}`;
      }
    }

    // 7. If activeCustomPage is currently active and url is an internal anchor
    if (activeCustomPage && url.startsWith('#')) {
      return url === '#home' ? homeUrl : `${homeUrl}${url}`;
    }

    return url;
  };

  // Dynamic Browser Tab Title, Favicon & Comprehensive SEO Engine
  useEffect(() => {
    try {
      const englishName = (schoolNameEn || cachedSchool?.nameEn || '').trim();
      const fallbackName = (schoolNameBn || cachedSchool?.nameBn || '').trim();
      const currentLogo = logoUrl || cachedSchool?.logo;

      if (currentLogo) {
        updateSchoolBranding({
          nameEn: englishName,
          nameBn: fallbackName,
          logoUrl: currentLogo
        });
      }

      // Apply complete School SEO (Meta tags, OpenGraph, Twitter, Google Verification, Schema.org JSON-LD, Analytics)
      applySchoolSeo({
        schoolNameBn: schoolNameBn || fallbackName,
        schoolNameEn: schoolNameEn || englishName,
        sloganBn,
        sloganEn,
        logoUrl: currentLogo || '',
        eiin,
        schoolCode,
        phone,
        email,
        address,
        websiteData,
        customPage: activeCustomPage
      });
    } catch (seoErr) {
      console.warn("SEO application error:", seoErr);
    }
  }, [schoolNameEn, schoolNameBn, logoUrl, cachedSchool, activeCustomPage, sloganBn, sloganEn, eiin, schoolCode, phone, email, address, websiteData]);

  // Google Map Embed Source
  const getGoogleMapSrc = () => {
    const customUrl = websiteData?.googleMapEmbedUrl || websiteData?.contact?.mapEmbedUrl || '';
    if (customUrl && (customUrl.includes('google.com/maps') || customUrl.includes('output=embed'))) {
      return customUrl;
    }
    const locQuery = [address, schoolNameBn, schoolNameEn, 'Bangladesh'].filter(Boolean).join(', ');
    return `https://maps.google.com/maps?q=${encodeURIComponent(locQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  };

  // Customizable Color & Menu Settings
  const topbarBg = websiteData?.header?.topbarBg || '#060d1f';
  const topbarTextColor = websiteData?.header?.topbarTextColor || '#cbd5e1';
  const headerBg = websiteData?.header?.headerBg || '#0a2558';
  const headerTextColor = websiteData?.header?.headerTextColor || '#ffffff';
  const menuLinkColor = websiteData?.header?.menuLinkColor || '#ffffff';
  const menuLinkHoverColor = websiteData?.header?.menuLinkHoverColor || '#38bdf8';

  const savedMenu = websiteData?.header?.menuItems;
  const hasSubItems = Array.isArray(savedMenu) && savedMenu.some(m => Array.isArray(m.subItems) && m.subItems.length > 0);
  const rawMenuItems = hasSubItems ? savedMenu : DEFAULT_GOVT_NAV_MENU;
  const menuItems = rawMenuItems.filter(item => {
    if (!item) return false;
    const t = (item.title || '').trim().toLowerCase();
    const u = (item.url || '').trim().toLowerCase();
    return !(u === '#clubs' || t.includes('ক্লাব') || t.includes('সহ-শিক্ষা') || t.includes('co-curricular') || t.includes('club'));
  });

  const tickerItems = (websiteData?.header?.tickerItems && websiteData.header.tickerItems.length > 0)
    ? websiteData.header.tickerItems
    : (websiteData?.tickerItems && websiteData.tickerItems.length > 0)
      ? websiteData.tickerItems
      : (websiteData?.newsTicker ? [{ text: websiteData.newsTicker, link: '' }] : DEFAULT_TICKER_ITEMS);

  const footerBg = websiteData?.footer?.footerBg || '#071026';
  const footerTextColor = websiteData?.footer?.footerTextColor || '#94a3b8';
  const footerHeadingColor = websiteData?.footer?.footerHeadingColor || '#ffffff';

  // Teachers & Staff Directory State for Modern Theme
  const rawModernTeachers = (teachers && teachers.length > 0) ? teachers : DEFAULT_SAMPLE_TEACHERS;
  const effectiveModernTeachers = (websiteData?.teachersDisplayFilter === 'teachers_only')
    ? rawModernTeachers.filter(t => (t.role || 'Teacher').toLowerCase().includes('teacher') || (t.designation || '').includes('শিক্ষক') || (t.designation || '').includes('প্রধান'))
    : rawModernTeachers;
  const modernTeachersPerPage = 8; // 4 columns x 2 rows
  const modernTotalPages = Math.ceil(effectiveModernTeachers.length / modernTeachersPerPage);
  const paginatedModernTeachers = effectiveModernTeachers.slice((modernTeacherPage - 1) * modernTeachersPerPage, modernTeacherPage * modernTeachersPerPage);

  // Filtered Notices
  const filteredNotices = notices.filter(n => {
    if (selectedNoticeTab === 'সকল') return true;
    return (n.category || 'সাধারণ') === selectedNoticeTab;
  });

  if (loading) {
    const dispNameBn = cachedSchool?.nameBn || globalData?.schoolNameBn || websiteData?.header?.schoolNameBn || '';
    const dispNameEn = cachedSchool?.nameEn || globalData?.schoolNameEn || websiteData?.header?.schoolNameEn || '';
    const dispLogo = cachedSchool?.logo || globalData?.logoUrl || globalData?.logo || websiteData?.header?.logoUrl || '';
    const dispEiin = cachedSchool?.eiin || globalData?.eiin || websiteData?.eiin || '';
    const dispSlogan = cachedSchool?.slogan || websiteData?.header?.slogan || 'জ্ঞান, প্রযুক্তি ও মূল্যবোধের সমন্বয়ে আলোকিত আগামী গড়ার অঙ্গীকার';

    return (
      <div className={styles.loadingContainer}>
        {/* Ambient Radial Glows */}
        <div className={styles.loadingGlow1}></div>
        <div className={styles.loadingGlow2}></div>

        <div className={styles.loadingCard}>
          {/* Top Pill Badge */}
          <div className={styles.loadingTopBadge}>
            <span className={styles.loadingBadgeDot}></span>
            <span>স্মার্ট ক্যাম্পাস ও ডিজিটাল শিক্ষা ব্যবস্থাপনা</span>
          </div>

          {/* School Logo / Crest with Glowing Ring */}
          <div className={styles.loadingLogoWrapper}>
            <div className={styles.loadingLogoGlow}></div>
            {dispLogo ? (
              <img src={dispLogo} alt="School Logo" className={styles.loadingLogoImg} />
            ) : (
              <div className={styles.loadingDefaultIcon}>
                <MdSchool />
              </div>
            )}
          </div>

          {/* School Name / Brand Title */}
          <h1 className={styles.loadingTitle}>
            {dispNameBn || dispNameEn || 'স্মার্ট ডিজিটাল বিদ্যাপীঠ'}
          </h1>
          {dispNameEn && dispNameBn && (
            <div className={styles.loadingSubtitleEn}>{dispNameEn}</div>
          )}

          {/* Inspiring Slogan */}
          <p className={styles.loadingSlogan}>
            "{dispSlogan}"
          </p>

          {/* Shimmer Progress Bar */}
          <div className={styles.loadingBarContainer}>
            <div className={styles.loadingBarFill}></div>
          </div>

          {/* Status Indicator */}
          <div className={styles.loadingStatusText}>
            <span className={styles.loadingSpinnerMini}></span>
            <span>পোর্টালের তথ্য লোড হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন...</span>
          </div>

          {/* Footer Security / Cloud info */}
          <div className={styles.loadingFooter}>
            {dispEiin ? (
              <span className={styles.loadingEiinTag}>EIIN: <b>{dispEiin}</b></span>
            ) : null}
            <span className={styles.loadingCloudTag}>
              🛡️ সুরক্ষিত ক্লাউড ক্যাম্পাস সিস্টেম
            </span>
          </div>
        </div>
      </div>
    );
  }

  const curSlide = slides[currentSlide] || DEFAULT_SLIDES[0];

  return (
    <>
      <GovtWebsiteTheme
        schoolId={effectiveSchoolId || schoolId}
        schoolNameBn={schoolNameBn}
        schoolNameEn={schoolNameEn}
        schoolSlogan={schoolSlogan}
        logoUrl={logoUrl}
        eiin={eiin}
        schoolCode={schoolCode}
        phone={phone}
        email={email}
        address={address}
        whatsapp={whatsapp}
        googleMapSrc={getGoogleMapSrc()}
        onOpenContactModal={() => setContactModalOpen(true)}
        websiteData={websiteData}
        globalData={globalData}
        notices={notices}
        slides={slides}
        teachers={teachers}
        onOpenAdmission={() => setAdmissionModalOpen(true)}
        onSelectNotice={(notice) => setSelectedNotice(notice)}
        onOpenMessageModal={(modalData) => setMessageModal(modalData)}
        onPreviewImage={(img) => setPreviewImage(img)}
        customPage={activeCustomPage}
        allCustomPages={websiteData?.customPages || []}
        isCustomDomain={isCustom}
      />

      {/* ════════ MODAL: NOTICE DETAILS ════════ */}
      {selectedNotice && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedNotice(null)}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setSelectedNotice(null)}>✕</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className={styles.sectionBadge}>{getNoticeBadgeTitle(selectedNotice.category)}</span>
              {selectedNotice.attachmentUrl && (
                <span style={{ fontSize: '11px', background: '#e0f2fe', color: '#0369a1', padding: '3px 10px', borderRadius: '12px', fontWeight: 600 }}>
                  সংযুক্ত ফাইল আছে
                </span>
              )}
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 700, margin: '12px 0 16px 0', color: '#0f172a' }}>
              {selectedNotice.title}
            </h2>
            <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <span>তারিখ: {selectedNotice.createdAt ? new Date(selectedNotice.createdAt).toLocaleDateString('bn-BD') : (selectedNotice.date || 'আজ')}</span>
              <span>প্রাপক: {selectedNotice.target === 'students' ? 'শিক্ষার্থী' : selectedNotice.target === 'teachers' ? 'শিক্ষক' : 'সকল'}</span>
            </div>
            <div style={{ fontSize: '15px', color: '#334155', lineHeight: 1.8, whiteSpace: 'pre-wrap', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
              {selectedNotice.content}
            </div>

            {/* Notice Attachment Preview / Download */}
            {selectedNotice.attachmentUrl && (
              <div style={{ marginTop: '20px', padding: '16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '10px' }}>
                  সংযুক্ত ফাইল / সংযুক্তি:
                </div>
                {selectedNotice.attachmentType === 'image' || (!selectedNotice.attachmentType && !selectedNotice.attachmentUrl.toLowerCase().includes('.pdf')) ? (
                  <div>
                    <img 
                      src={selectedNotice.attachmentUrl} 
                      alt="নোটিশ সংযুক্তি" 
                      style={{ maxWidth: '100%', maxHeight: '420px', borderRadius: '8px', border: '1px solid #cbd5e1', display: 'block', margin: '0 auto', objectFit: 'contain' }} 
                    />
                    <div style={{ marginTop: '10px', textAlign: 'center' }}>
                      <a 
                        href={selectedNotice.attachmentUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        download
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', color: '#0284c7', fontWeight: 600, textDecoration: 'none' }}
                      >
                        <FaDownload /> পূর্ণ আকারে ছবি ডাউনলোড / বড় করে দেখুন
                      </a>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <FaFilePdf style={{ fontSize: '32px', color: '#ef4444' }} />
                      <div>
                        <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '14px' }}>
                          {selectedNotice.attachmentName || 'অফিশিয়াল নোটিশ ফাইল (PDF)'}
                        </div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>পিডিএফ ডকুমেন্ট ফাইল</div>
                      </div>
                    </div>
                    <a 
                      href={selectedNotice.attachmentUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className={styles.readMoreBtn}
                      style={{ background: '#ef4444', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <FaDownload /> পিডিএফ ফাইল দেখুন / ডাউনলোড
                    </a>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button 
                className={styles.readMoreBtn} 
                onClick={() => printOfficialNotice({
                  notice: selectedNotice,
                  schoolInfo: {
                    nameBn: schoolNameBn,
                    nameEn: schoolNameEn,
                    logoUrl,
                    eiin,
                    schoolCode,
                    address,
                    phone,
                    email
                  }
                })}
                style={{ background: '#0284c7' }}
              >
                <MdPrint /> প্রিন্ট নোটিশ
              </button>
              <button className={styles.readMoreBtn} onClick={() => setSelectedNotice(null)}>
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════ MODAL: PRINCIPAL / PRESIDENT FULL MESSAGE ════════ */}
      {messageModal && (
        <div className={styles.modalBackdrop} onClick={() => setMessageModal(null)}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setMessageModal(null)}>✕</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginBottom: '20px' }}>
              <img 
                src={messageModal.photo} 
                alt={messageModal.name} 
                style={{ width: '70px', height: '70px', borderRadius: '50%', objectFit: 'cover' }} 
              />
              <div>
                <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a' }}>{messageModal.name}</h3>
                <span style={{ fontSize: '13px', color: '#d97706', fontWeight: 600 }}>{messageModal.role}</span>
              </div>
            </div>
            <div 
              style={{ fontSize: '15px', color: '#334155', lineHeight: 1.8, whiteSpace: 'pre-wrap', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}
              dangerouslySetInnerHTML={{ __html: messageModal.content }}
            />
          </div>
        </div>
      )}

      {/* ════════ MODAL: ONLINE ADMISSION APPLICATION ════════ */}
      {admissionModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setAdmissionModalOpen(false)}>
          <div className={styles.modalBox} style={{ maxWidth: '720px' }} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setAdmissionModalOpen(false)}>✕</button>
            
            {admissionSuccessId ? (
              <div style={{ textAlign: 'center', padding: '30px 20px' }}>
                <div style={{ fontSize: '50px', color: '#10b981', marginBottom: '16px' }}>✓</div>
                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>ভর্তি আবেদন সফলভাবে গৃহীত হয়েছে!</h2>
                <p style={{ fontSize: '15px', color: '#64748b', margin: '14px 0 24px 0' }}>
                  আপনার আবেদন ট্র্যাকিং আইডি নিচে দেওয়া হলো। এটি সংরক্ষণ করুন।
                </p>
                <div style={{ background: '#f0fdf4', border: '2px dashed #10b981', padding: '16px', borderRadius: '12px', fontSize: '22px', fontWeight: 800, color: '#047857', display: 'inline-block' }}>
                  {admissionSuccessId}
                </div>
                <div style={{ marginTop: '30px' }}>
                  <button 
                    className={styles.obsBtn}
                    onClick={() => {
                      setAdmissionSuccessId(null);
                      setAdmissionModalOpen(false);
                    }}
                  >
                    ঠিক আছে
                  </button>
                </div>
              </div>
            ) : websiteData?.isAdmissionOpen === false ? (
              <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                <div style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
                  color: '#d97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '34px',
                  margin: '0 auto 20px auto',
                  boxShadow: '0 8px 24px rgba(217, 119, 6, 0.15)'
                }}>
                  📢
                </div>
                <span className={styles.sectionBadge} style={{ background: '#fef3c7', color: '#b45309' }}>
                  {websiteData?.admissionSession || 'শিক্ষাবর্ষ ২০২৬'}
                </span>
                <h2 style={{ fontSize: '22px', fontWeight: 800, margin: '14px 0 12px 0', color: '#0f172a' }}>
                  {websiteData?.admissionClosedTitle || 'বর্তমানে অনলাইন ভর্তি আবেদন কার্যক্রম স্থগিত রয়েছে'}
                </h2>
                <p style={{ fontSize: '15px', color: '#475569', lineHeight: 1.8, maxWidth: '540px', margin: '0 auto 24px auto', whiteSpace: 'pre-line' }}>
                  {websiteData?.admissionClosedMessage || 'সম্মানিত অভিভাবক ও শিক্ষার্থী, নির্ধারিত সময়ে পরবর্তী শিক্ষাবর্ষের ভর্তি কার্যক্রম শুরু হলে অনলাইনে আবেদন করা যাবে। যেকোনো জরুরি তথ্যের জন্য বিদ্যালয় অফিসে যোগাযোগ করার অথবা নোটিশ বোর্ড লক্ষ্য রাখার অনুরোধ করা হচ্ছে।'}
                </p>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', margin: '0 auto 26px auto', maxWidth: '480px', textAlign: 'left' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>যোগাযোগ ও তথ্যের জন্য:</div>
                  <div style={{ fontSize: '13px', color: '#64748b', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {phone && <div>📞 হেল্পলাইন: <strong style={{ color: '#0f172a' }}>{phone}</strong></div>}
                    {address && <div>📍 ঠিকানা: <strong style={{ color: '#0f172a' }}>{address}</strong></div>}
                    <div>⏰ অফিস সময়: সকাল ৯:০০ টা থেকে দুপুর ২:০০ টা (কর্মদিবস)</div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <a 
                    href="#notices"
                    className={styles.readMoreBtn}
                    style={{ background: '#0a2558', textDecoration: 'none' }}
                    onClick={() => setAdmissionModalOpen(false)}
                  >
                    <MdCampaign /> নোটিশ বোর্ড দেখুন
                  </a>
                  <a 
                    href="#contact"
                    className={styles.readMoreBtn}
                    style={{ background: '#0284c7', textDecoration: 'none' }}
                    onClick={() => setAdmissionModalOpen(false)}
                  >
                    <MdLocationOn /> যোগাযোগ ও ম্যাপ
                  </a>
                  <button 
                    className={styles.readMoreBtn} 
                    style={{ background: '#64748b' }}
                    onClick={() => setAdmissionModalOpen(false)}
                  >
                    বন্ধ করুন
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <span className={styles.sectionBadge}>{websiteData?.admissionSession || '২০২৬ শিক্ষাবর্ষ'}</span>
                <h2 style={{ fontSize: '22px', fontWeight: 800, margin: '8px 0 20px 0', color: '#0f172a' }}>
                  অনলাইন ভর্তি আবেদন ফরম
                </h2>

                <form onSubmit={handleAdmissionSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        শিক্ষার্থীর নাম (বাংলায়) *
                      </label>
                      <input 
                        type="text" 
                        required 
                        className={styles.formInput} 
                        placeholder="যেমন: মো: আরিফুল ইসলাম"
                        value={admissionForm.studentNameBn}
                        onChange={e => setAdmissionForm({ ...admissionForm, studentNameBn: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        শিক্ষার্থীর নাম (ইংরেজিতে)
                      </label>
                      <input 
                        type="text" 
                        className={styles.formInput} 
                        placeholder="e.g. Md Ariful Islam"
                        value={admissionForm.studentNameEn}
                        onChange={e => setAdmissionForm({ ...admissionForm, studentNameEn: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        যে শ্রেণিতে ভর্তি হতে ইচ্ছুক *
                      </label>
                      <select 
                        className={styles.formSelect}
                        value={admissionForm.desiredClass}
                        onChange={e => setAdmissionForm({ ...admissionForm, desiredClass: e.target.value })}
                      >
                        {['শিশু শ্রেণি', 'প্রথম শ্রেণি', 'দ্বিতীয় শ্রেণি', 'তৃতীয় শ্রেণি', 'চতুর্থ শ্রেণি', 'পঞ্চম শ্রেণি', 'ষষ্ঠ শ্রেণি', 'সপ্তম শ্রেণি', 'অষ্টম শ্রেণি', 'নবম শ্রেণি', 'দশম শ্রেণি'].map(cls => (
                          <option key={cls} value={cls}>{cls}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        লিঙ্গ *
                      </label>
                      <select 
                        className={styles.formSelect}
                        value={admissionForm.gender}
                        onChange={e => setAdmissionForm({ ...admissionForm, gender: e.target.value })}
                      >
                        <option value="পুরুষ">পুরুষ (ছেলে)</option>
                        <option value="মহিলা">মহিলা (মেয়ে)</option>
                        <option value="অন্যান্য">অন্যান্য</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        পিতার নাম *
                      </label>
                      <input 
                        type="text" 
                        required 
                        className={styles.formInput}
                        value={admissionForm.fatherName}
                        onChange={e => setAdmissionForm({ ...admissionForm, fatherName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        মাতার নাম *
                      </label>
                      <input 
                        type="text" 
                        required 
                        className={styles.formInput}
                        value={admissionForm.motherName}
                        onChange={e => setAdmissionForm({ ...admissionForm, motherName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        অভিভাবকের মোবাইল নম্বর *
                      </label>
                      <input 
                        type="tel" 
                        required 
                        className={styles.formInput} 
                        placeholder="017XXXXXXXX"
                        value={admissionForm.mobile}
                        onChange={e => setAdmissionForm({ ...admissionForm, mobile: e.target.value })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                        পূর্ববর্তী বিদ্যালয়ের নাম
                      </label>
                      <input 
                        type="text" 
                        className={styles.formInput}
                        value={admissionForm.previousSchool}
                        onChange={e => setAdmissionForm({ ...admissionForm, previousSchool: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                      বর্তমান ঠিকানা (গ্রাম, ডাকঘর, উপজেলা, জেলা) *
                    </label>
                    <textarea 
                      rows="3" 
                      required 
                      className={styles.formTextarea}
                      value={admissionForm.address}
                      onChange={e => setAdmissionForm({ ...admissionForm, address: e.target.value })}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '10px' }}>
                    <button 
                      type="button" 
                      className={styles.readMoreBtn} 
                      style={{ background: '#94a3b8' }}
                      onClick={() => setAdmissionModalOpen(false)}
                    >
                      বাতিল
                    </button>
                    <button 
                      type="submit" 
                      className={styles.obsBtn}
                      disabled={submittingAdmission}
                    >
                      {submittingAdmission ? 'আবেদন জমা হচ্ছে...' : 'আবেদন জমা দিন ↗'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ════════ LIGHTBOX PREVIEW ════════ */}
      {previewImage && (
        <div className={styles.modalBackdrop} onClick={() => setPreviewImage(null)}>
          <div style={{ maxWidth: '800px', width: '90%', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <img 
              src={previewImage.url} 
              alt={previewImage.title} 
              style={{ width: '100%', maxHeight: '80vh', objectFit: 'contain', borderRadius: '12px' }} 
            />
            <div style={{ color: '#ffffff', fontSize: '18px', fontWeight: 600, marginTop: '12px' }}>
              {previewImage.title}
            </div>
          </div>
        </div>
      )}

      {/* ════════ MODAL: CONTACT & INQUIRY MESSAGE ════════ */}
      {contactModalOpen && (
        <div className={styles.modalBackdrop} onClick={() => setContactModalOpen(false)}>
          <div className={styles.modalBox} style={{ maxWidth: '620px' }} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setContactModalOpen(false)}>✕</button>

            <span className={styles.sectionBadge} style={{ background: '#dcfce7', color: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <FaWhatsapp style={{ fontSize: '15px' }} /> সরাসরি WhatsApp ও অনলাইন সাপোর্ট
            </span>
            <h2 style={{ fontSize: '22px', fontWeight: 800, margin: '10px 0 8px 0', color: '#0f172a' }}>
              অফিসে সরাসরি অনুসন্ধান বা বার্তা পাঠান
            </h2>
            <p style={{ fontSize: '13.5px', color: '#64748b', margin: '0 0 18px 0', lineHeight: 1.5 }}>
              আপনার নাম, মোবাইল ও প্রয়োজনীয় বার্তা লিখুন। এটি সরাসরি আমাদের অফিসিয়াল <strong>WhatsApp</strong>-এ মেসেজ আকারে চলে আসবে।
            </p>

            <form onSubmit={handleSendToWhatsApp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                    আপনার নাম *
                  </label>
                  <input
                    type="text"
                    required
                    className={styles.formInput}
                    placeholder="যেমন: মোঃ আব্দুল্লাহ"
                    value={contactForm.name}
                    onChange={e => setContactForm({ ...contactForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                    মোবাইল নম্বর *
                  </label>
                  <input
                    type="tel"
                    required
                    className={styles.formInput}
                    placeholder="017XXXXXXXX"
                    value={contactForm.phone}
                    onChange={e => setContactForm({ ...contactForm, phone: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                    ইমেইল (ঐচ্ছিক)
                  </label>
                  <input
                    type="email"
                    className={styles.formInput}
                    placeholder="email@example.com"
                    value={contactForm.email}
                    onChange={e => setContactForm({ ...contactForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                    বিষয় / শিরোনাম
                  </label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder="যেমন: ভর্তি তথ্য অনুসন্ধান"
                    value={contactForm.subject}
                    onChange={e => setContactForm({ ...contactForm, subject: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'block' }}>
                  আপনার বার্তা বা অনুসন্ধানের বিবরণ *
                </label>
                <textarea
                  rows="4"
                  required
                  className={styles.formTextarea}
                  placeholder="আপনার বার্তা বা প্রশ্ন বিস্তারিত লিখুন..."
                  value={contactForm.message}
                  onChange={e => setContactForm({ ...contactForm, message: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '10px', marginTop: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={styles.readMoreBtn}
                  style={{ background: '#94a3b8' }}
                  onClick={() => setContactModalOpen(false)}
                >
                  বাতিল
                </button>

                {websiteData?.footer?.social?.facebook && (
                  <button
                    type="button"
                    onClick={handleSendToMessenger}
                    className={styles.readMoreBtn}
                    style={{ background: '#0084ff', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    title="Facebook Messenger এ বার্তা পাঠান"
                  >
                    <FaFacebookF /> Messenger এ পাঠান ↗
                  </button>
                )}

                <button
                  type="submit"
                  className={styles.obsBtn}
                  style={{ background: '#16a34a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <FaWhatsapp style={{ fontSize: '18px' }} /> WhatsApp এ বার্তা পাঠান ↗
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default SchoolPublicWebsite;
