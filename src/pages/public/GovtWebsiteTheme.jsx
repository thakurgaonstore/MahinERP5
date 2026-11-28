import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import styles from './GovtWebsiteTheme.module.css';
import { 
  MdPhone, 
  MdEmail, 
  MdLocationOn, 
  MdCampaign, 
  MdArrowForward, 
  MdArrowBack,
  MdMenu, 
  MdClose, 
  MdCheckCircle, 
  MdLock, 
  MdNotificationsActive,
  MdDownload,
  MdCalendarMonth,
  MdPrint,
  MdVisibility,
  MdPlayCircle,
  MdVolumeUp,
  MdOpenInNew,
  MdSchool,
  MdGroups,
  MdAssignment,
  MdGavel,
  MdAssessment,
  MdMenuBook,
  MdSearch,
  MdEmojiEvents,
  MdFileDownload,
  MdWorkspacePremium,
  MdAutoStories,
  MdStar,
  MdRefresh,
  MdHome,
  MdKeyboardArrowDown
} from 'react-icons/md';
import { FaWhatsapp, FaFacebookF, FaYoutube, FaTwitter, FaFilePdf, FaDownload, FaAndroid, FaTrophy, FaMedal, FaGraduationCap } from 'react-icons/fa';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { printOfficialNotice, getNoticeBadgeTitle } from '../../utils/printNoticeHelper';
import BdGovtEmblem from '../../components/BdGovtEmblem';
import { isCustomDomain as checkCustomDomain } from '../../utils/domainResolver';
import { 
  DEFAULT_SERVICE_CORNERS, 
  DEFAULT_NATIONAL_ANTHEM_URL, 
  DEFAULT_GOVT_NAV_MENU, 
  DEFAULT_SAMPLE_TEACHERS,
  DEFAULT_SAMPLE_VIDEOS,
  DEFAULT_STATS_COUNTERS,
  DEFAULT_ACHIEVERS,
  DEFAULT_DOWNLOADS,
  getYouTubeEmbedUrl 
} from '../../utils/govtWebsiteDefaults';
import DynamicTeachersDirectory from './DynamicTeachersDirectory';
import DynamicResultSearch from './DynamicResultSearch';
import DynamicDownloadsCenter from './DynamicDownloadsCenter';

// Official Bangladesh Government & Emergency Helpline Data
const OFFICIAL_HELPLINES = [
  { number: '৩৩৩', title: 'সরকারি তথ্য ও সেবা', sub: 'কল সেন্টার ও হেল্পলাইন', bg: '#006a4e', tel: '333' },
  { number: '৯৯৯', title: 'জরুরি সেবা', sub: 'পুলিশ, অ্যাম্বুলেন্স ও ফায়ার', bg: '#da291c', tel: '999' },
  { number: '১০৯', title: 'নারী ও শিশু নির্যাতন', sub: 'প্রতিরোধ হেল্পলাইন', bg: '#d97706', tel: '109' },
  { number: '১০৬', title: 'দুদক অভিযোগ', sub: 'দুর্নীতি দমন কমিশন', bg: '#0284c7', tel: '106' },
  { number: '১০৯০', title: 'দুর্যোগের আগাম বার্তা', sub: 'বন্যা ও ঘূর্ণিঝড় সতর্কবার্তা', bg: '#4f46e5', tel: '1090' },
  { number: '১০৯৮', title: 'শিশু সহায়তা ফোন', sub: 'টোল ফ্রি শিশু হেল্পলাইন', bg: '#059669', tel: '1098' },
  { number: '১৬৪৩০', title: 'জাতীয় আইনি সহায়তা', sub: 'সরকারি লিগ্যাল এইড', bg: '#7c3aed', tel: '16430' }
];

const DEFAULT_GOVT_LINKS = [
  { title: 'শিক্ষা মন্ত্রণালয়', url: 'https://moedu.gov.bd' },
  { title: 'মাধ্যমিক ও উচ্চশিক্ষা অধিদপ্তর (মাউশি)', url: 'https://dshe.gov.bd' },
  { title: 'মাধ্যমিক ও উচ্চমাধ্যমিক শিক্ষা বোর্ড, ঢাকা', url: 'https://dhakaeducationboard.gov.bd' },
  { title: 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড (NCTB)', url: 'https://nctb.gov.bd' },
  { title: 'প্রধান উপদেষ্টার কার্যালয়', url: 'https://cao.gov.bd' },
  { title: 'বাংলাদেশ জাতীয় তথ্য বাতায়ন', url: 'https://bangladesh.gov.bd' },
  { title: 'শিক্ষক বাতায়ন', url: 'https://teachers.gov.bd' },
  { title: 'অনলাইন ফলাফল বাতায়ন', url: 'http://www.educationboardresults.gov.bd' }
];

const DEFAULT_USEFUL_LINKS = [
  { title: 'শিক্ষা মন্ত্রণালয়', url: 'https://moedu.gov.bd' },
  { title: 'মাউশি অধিদপ্তর', url: 'https://dshe.gov.bd' },
  { title: 'শিক্ষা বোর্ড', url: 'https://dhakaeducationboard.gov.bd' },
  { title: 'অনলাইন ফলাফল', url: 'http://www.educationboardresults.gov.bd' }
];

const DEFAULT_QUICK_LINKS = [
  { title: 'আমাদের সম্পর্কে', url: '#about' },
  { title: 'নোটিশ বোর্ড', url: '#notices' },
  { title: 'অনলাইন ভর্তি', url: '#admission' },
  { title: 'শিক্ষক ও শিক্ষার্থী পোর্টাল', url: '/portalerp' },
  { title: 'স্কুল ইআরপি লগইন', url: '/schoolerp' }
];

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

const getBanglaDateString = () => {
  const days = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const months = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const now = new Date();
  const dayName = days[now.getDay()];
  const dateNum = now.getDate().toLocaleString('bn-BD');
  const monthName = months[now.getMonth()];
  const yearNum = now.getFullYear().toLocaleString('bn-BD');
  return `${dayName}, ${dateNum} ${monthName} ${yearNum}`;
};

const getEnglishDateString = () => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const now = new Date();
  return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
};

const MENU_DICTIONARY_BN = {
  'home': 'হোম',
  'about': 'পরিচিতি',
  'about us': 'পরিচিতি',
  'notice': 'নোটিশ বোর্ড',
  'notices': 'নোটিশ বোর্ড',
  'notice board': 'নোটিশ বোর্ড',
  'academic': 'একাডেমিক',
  'academics': 'একাডেমিক',
  'online admission': 'ভর্তি কার্যক্রম',
  'admission': 'ভর্তি কার্যক্রম',
  'admissions': 'ভর্তি কার্যক্রম',
  'gallery': 'গ্যালারি',
  'photo gallery': 'ছবি গ্যালারি',
  'video gallery': 'ভিডিও গ্যালারি',
  'download': 'ডাউনলোড',
  'downloads': 'ডাউনলোড',
  'contact': 'যোগাযোগ',
  'contact us': 'যোগাযোগ',
  'portal login': 'পোর্টাল লগইন',
  'student portal': 'শিক্ষার্থী পোর্টাল',
  'teacher portal': 'শিক্ষক পোর্টাল',
  'class routine': 'ক্লাস রুটিন',
  'routine': 'ক্লাস রুটিন',
  'exam results': 'পরীক্ষার ফলাফল',
  'results': 'ফলাফল',
  'result': 'ফলাফল',
  'syllabus': 'পাঠ পরিকল্পনা ও সিলেবাস',
  'calendar': 'বার্ষিক ক্যালেন্ডার',
  'academic calendar': 'অ্যাকাডেমিক ক্যালেন্ডার',
  'faculty & staff': 'শিক্ষক ও কর্মচারী',
  'teachers': 'শিক্ষকমণ্ডলী',
  'staff': 'কর্মচারীবৃন্দ',
  'governing body': 'পরিচালনা পর্ষদ',
  'history': 'প্রতিষ্ঠানের ইতিহাস',
  'fees': 'ফি বিবরণী'
};

const MENU_DICTIONARY_EN = {
  'হোম': 'Home',
  'প্রচ্ছদ': 'Home',
  'পরিচিতি': 'About Us',
  'আমাদের কথা': 'About Us',
  'একাডেমিক': 'Academic',
  'একাডেমিক তথ্য': 'Academic Info',
  'ভর্তি কার্যক্রম': 'Online Admission',
  'ভর্তি আবেদন': 'Online Admission',
  'ভর্তি তথ্য': 'Admission Info',
  'অনলাইন এডমিশন': 'Online Admission',
  'নোটিশ বোর্ড': 'Notice Board',
  'নোটিশ': 'Notice',
  'জরুরী নোটিশ': 'Urgent Notice',
  'গ্যালারি': 'Gallery',
  'ছবি গ্যালারি': 'Photo Gallery',
  'ফটো গ্যালারি': 'Photo Gallery',
  'ভিডিও গ্যালারি': 'Video Gallery',
  'ডাউনলোড': 'Downloads',
  'যোগাযোগ': 'Contact',
  'পোর্টাল লগইন': 'Portal Login',
  'শ্রেণি ও শাখাভিত্তিক তথ্য': 'Class & Section Info',
  'ক্লাস রুটিন ও পাঠ পরিকল্পনা': 'Class Routine & Syllabus',
  'ক্লাস রুটিন': 'Class Routine',
  'বার্ষিক ছুটির তালিকা ও ক্যালেন্ডার': 'Academic Calendar & Holidays',
  'বার্ষিক ক্যালেন্ডার': 'Academic Calendar',
  'পরীক্ষার ফলাফল ও গ্রেডিং': 'Exam Results & Grading',
  'পরীক্ষার ফলাফল': 'Exam Results',
  'ফলাফল': 'Results',
  'মেধা তালিকা ও কৃতি শিক্ষার্থী': 'Merit List & Achievers',
  'প্রাতিষ্ঠানিক পরিচিতি ও ইতিহাস': 'History & Overview',
  'প্রতিষ্ঠানের ইতিহাস': 'History & Overview',
  'পরিচালনা পর্ষদ ও সভাপতি': 'Governing Body & Chairman',
  'পরিচালনা পর্ষদ': 'Governing Body',
  'অধ্যক্ষের বার্তা': "Principal's Message",
  'শিক্ষক ও কর্মকর্তা তালিকা': 'Faculty & Staff',
  'শিক্ষক ও কর্মচারী': 'Faculty & Staff',
  'শিক্ষকমণ্ডলী': 'Teachers & Staff',
  'অনলাইন ভর্তি আবেদন ফর্ম': 'Online Admission Form',
  'ভর্তির নির্দেশিকা ও যোগ্যতা': 'Admission Guidelines',
  'ফি ও খরচ বিবরণী': 'Fee Structure',
  'ফি বিবরণী': 'Fee Structure',
  'ফরম ও সিলেবাস': 'Forms & Syllabus',
  'পাঠ পরিকল্পনা ও সিলেবাস': 'Syllabus & Curriculum',
  'অ্যাকাডেমিক ক্যালেন্ডার': 'Academic Calendar',
  'বার্ষিক ক্রীড়া ও সাংস্কৃতিক': 'Sports & Cultural Events',
  'বিজ্ঞান ল্যাব': 'Science Lab',
  'কম্পিউটার ল্যাব': 'Computer Lab',
  'লাইব্রেরি': 'Library'
};

export const translateMenuTitle = (item, targetLang = 'bn') => {
  if (!item) return '';
  const isObj = typeof item === 'object';
  const rawTitle = isObj ? (item.title || item.titleBn || item.titleEn || '') : String(item);
  if (!rawTitle) return '';

  if (targetLang === 'en') {
    if (isObj && item.titleEn) return item.titleEn;
    const clean = rawTitle.trim();
    if (MENU_DICTIONARY_EN[clean]) return MENU_DICTIONARY_EN[clean];
    const lower = clean.toLowerCase();
    for (const [k, v] of Object.entries(MENU_DICTIONARY_EN)) {
      if (k.toLowerCase() === lower) return v;
    }
    return rawTitle;
  } else {
    if (isObj && item.titleBn) return item.titleBn;
    const clean = rawTitle.trim();
    const lower = clean.toLowerCase();
    if (MENU_DICTIONARY_BN[lower]) return MENU_DICTIONARY_BN[lower];
    for (const [k, v] of Object.entries(MENU_DICTIONARY_BN)) {
      if (k.toLowerCase() === lower) return v;
    }
    return rawTitle;
  }
};

const GovtWebsiteTheme = ({
  schoolId,
  schoolNameBn,
  schoolNameEn,
  schoolSlogan,
  logoUrl,
  eiin,
  schoolCode,
  phone,
  email,
  address,
  whatsapp,
  googleMapSrc,
  onOpenContactModal,
  websiteData,
  globalData,
  notices = [],
  slides = [],
  onOpenAdmission,
  onSelectNotice,
  onOpenMessageModal,
  onPreviewImage,
  customPage = null,
  allCustomPages = [],
  isCustomDomain = false,
  teachers = []
}) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [sliderProgress, setSliderProgress] = useState(0);
  const [noticeTab, setNoticeTab] = useState('সকল');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lang, setLang] = useState('bn'); // 'bn' | 'en'
  const [teacherPage, setTeacherPage] = useState(1);
  const [openDropdownIdx, setOpenDropdownIdx] = useState(null);

  // Auto-detect custom domain (from prop or current browser window hostname)
  const isCustom = Boolean(isCustomDomain || (typeof window !== 'undefined' && checkCustomDomain()));

  const schoolPathPrefix = isCustom 
    ? '' 
    : (window.location.pathname.startsWith('/s/') ? `/s/${schoolId}` : `/${schoolId}`);
  const homeUrl = isCustom ? '/' : `${schoolPathPrefix}/home`;

  const resolveNavLink = (rawUrl) => {
    if (!rawUrl) return '#';
    let url = String(rawUrl).trim();

    // 1. External protocols
    if (url.startsWith('tel:') || url.startsWith('mailto:') || url.startsWith('javascript:')) {
      return url;
    }

    // 2. Auto-normalize any full platform URL or current-site URL so it stays on user's custom domain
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

    // 2.5 Dedicated page routes for results & downloads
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
    if (schoolId) {
      const sPrefix = `/s/${schoolId}`;
      const normPrefix = `/${schoolId}`;
      if (url.startsWith(sPrefix)) {
        const rest = url.substring(sPrefix.length) || '/';
        return isCustom ? rest : `${schoolPathPrefix}${rest === '/' ? '/home' : rest}`;
      } else if (url.startsWith(normPrefix)) {
        const rest = url.substring(normPrefix.length) || '/';
        return isCustom ? rest : `${schoolPathPrefix}${rest === '/' ? '/home' : rest}`;
      }
    }

    // 7. If customPage is currently active and url is an internal anchor
    if (customPage && url.startsWith('#')) {
      return url === '#home' ? homeUrl : `${homeUrl}${url}`;
    }

    return url;
  };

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

  // Google Map Embed Source Resolver
  const getGoogleMapEmbedSrc = () => {
    if (googleMapSrc && (googleMapSrc.includes('google.com/maps') || googleMapSrc.includes('output=embed'))) {
      return googleMapSrc;
    }
    const customUrl = websiteData?.googleMapEmbedUrl || websiteData?.contact?.mapEmbedUrl || '';
    if (customUrl && (customUrl.includes('google.com/maps') || customUrl.includes('output=embed'))) {
      return customUrl;
    }
    const locQuery = [address, schoolNameBn, schoolNameEn, 'Bangladesh'].filter(Boolean).join(', ');
    return `https://maps.google.com/maps?q=${encodeURIComponent(locQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  };

  const mapSearchQuery = [address, schoolNameBn, 'Bangladesh'].filter(Boolean).join(', ');
  const mapSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearchQuery)}`;

  // Teachers & Staff Directory State for Govt Theme
  const rawTeachers = (teachers && teachers.length > 0) ? teachers : DEFAULT_SAMPLE_TEACHERS;
  const effectiveTeachers = (websiteData?.teachersDisplayFilter === 'teachers_only')
    ? rawTeachers.filter(t => (t.role || 'Teacher').toLowerCase().includes('teacher') || (t.designation || '').includes('শিক্ষক') || (t.designation || '').includes('প্রধান'))
    : rawTeachers;
  const teachersPerPage = 8; // 4 cards per row x 2 rows = 8 cards
  const totalPages = Math.ceil(effectiveTeachers.length / teachersPerPage);
  const paginatedTeachers = effectiveTeachers.slice((teacherPage - 1) * teachersPerPage, teacherPage * teachersPerPage);

  const slidesList = (slides && slides.length > 0) ? slides : [
    {
      id: 'default_s1',
      bgImg: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1600&auto=format&fit=crop',
      tag: lang === 'en' ? 'Digital Smart Campus' : 'ডিজিটাল স্মার্ট বিদ্যাপীঠ',
      title: lang === 'en' ? 'Knowledge, Discipline & Value-Based Education' : 'জ্ঞান, শৃঙ্খলা ও আদর্শ মানুষ গড়ার প্রত্যয়ে',
      subtitle: lang === 'en' ? 'A modern education institution combining quality education, technology and morality.' : 'মানসম্মত আধুনিক শিক্ষা, প্রযুক্তি ও নৈতিকতার সমন্বয়ে একটি আদর্শ শিক্ষা প্রতিষ্ঠান।'
    }
  ];

  // Auto Slider Timer with smooth progress bar
  useEffect(() => {
    if (!slidesList || slidesList.length <= 1) return;
    const duration = 6500; // 6.5 seconds per slide
    const stepInterval = 40;
    const step = (stepInterval / duration) * 100;

    const timer = setInterval(() => {
      setSliderProgress(prev => {
        if (prev >= 100) {
          setCurrentSlide(curr => (curr + 1) % slidesList.length);
          return 0;
        }
        return prev + step;
      });
    }, stepInterval);

    return () => clearInterval(timer);
  }, [currentSlide, slidesList.length]);

  const handleNextSlide = () => {
    setCurrentSlide(prev => (prev + 1) % slidesList.length);
    setSliderProgress(0);
  };

  const handlePrevSlide = () => {
    setCurrentSlide(prev => (prev - 1 + slidesList.length) % slidesList.length);
    setSliderProgress(0);
  };

  const handleGoToSlide = (idx) => {
    setCurrentSlide(idx);
    setSliderProgress(0);
  };

  // Dynamic Navigation Menu from CMS or Defaults
  const rawNavMenuItems = (websiteData?.header?.govtNavMenu && websiteData.header.govtNavMenu.length > 0)
    ? websiteData.header.govtNavMenu
    : (websiteData?.header?.menuItems && websiteData.header.menuItems.length > 0)
      ? websiteData.header.menuItems
      : DEFAULT_GOVT_NAV_MENU;

  // Filter out Clubs / Co-curricular since user explicitly requested it's not needed
  const navMenuItems = rawNavMenuItems.filter(item => {
    if (!item) return false;
    const t = (item.title || '').trim().toLowerCase();
    const u = (item.url || '').trim().toLowerCase();
    return !(u === '#clubs' || t.includes('ক্লাব') || t.includes('সহ-শিক্ষা') || t.includes('co-curricular') || t.includes('club'));
  });

  // Filter Notices by Tab
  const filteredNotices = notices.filter(n => {
    if (noticeTab === 'সকল' || noticeTab === 'All') return true;
    if (noticeTab === 'পরীক্ষা' || noticeTab === 'Exams') return (n.category === 'exam' || n.category === 'পরীক্ষা' || n.title?.includes('পরীক্ষা'));
    if (noticeTab === 'ভর্তি' || noticeTab === 'Admission') return (n.category === 'admission' || n.category === 'ভর্তি' || n.title?.includes('ভর্তি'));
    if (noticeTab === 'ছুটি' || noticeTab === 'Holidays') return (n.category === 'holiday' || n.category === 'ছুটি' || n.title?.includes('ছুটি'));
    return n.category === 'general' || !n.category;
  });

  // Chief Adviser / Leader Card Fallback
  const chiefAdviser = {
    cardTitle: websiteData?.chiefAdviser?.cardTitle || websiteData?.chiefAdviser?.title || (lang === 'en' ? 'Honorable Chief Adviser' : 'মাননীয় প্রধান উপদেষ্টা'),
    name: websiteData?.chiefAdviser?.name || (lang === 'en' ? 'Dr. Muhammad Yunus' : 'ড. মুহাম্মদ ইউনূস'),
    title: websiteData?.chiefAdviser?.title || (lang === 'en' ? 'Honorable Chief Adviser' : 'মাননীয় প্রধান উপদেষ্টা'),
    role: websiteData?.chiefAdviser?.role || (lang === 'en' ? "Government of the People's Republic of Bangladesh" : 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার'),
    photo: websiteData?.chiefAdviser?.photo || 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
    speech: websiteData?.chiefAdviser?.speech || (lang === 'en' ? 'There is no alternative to quality education in building a non-discriminatory, technology-based, prosperous new Bangladesh.' : 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সুনাগরিক হিসেবে গড়ে তুলতে হবে।'),
    fullSpeech: websiteData?.chiefAdviser?.fullSpeech || (lang === 'en' ? 'There is no alternative to quality education in building a non-discriminatory, technology-based, prosperous new Bangladesh. Teachers, students, and guardians must work together to build every student as an honest, patriotic, and competent citizen.' : 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সৎ, দেশপ্রেমিক ও দক্ষ নাগরিক হিসেবে গড়ে তোলার লক্ষ্যে সকল শিক্ষক, শিক্ষার্থী ও অভিভাবককে ঐক্যবদ্ধভাবে কাজ করতে হবে।'),
    visible: websiteData?.chiefAdviser?.visible !== false
  };

  const presidentSpeech = {
    title: websiteData?.president?.title || (lang === 'en' ? 'President Speech' : 'সভাপতির বাণী'),
    name: websiteData?.president?.name || 'জনাব আলহাজ্ব রফিকুল ইসলাম',
    designation: websiteData?.president?.designation || (lang === 'en' ? 'President, Governing Body' : 'সভাপতি, পরিচালনা পর্ষদ'),
    photo: websiteData?.president?.photo || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop',
    message: websiteData?.president?.message || 'প্রতিষ্ঠার পর থেকেই প্রতিষ্ঠানটি অত্র অঞ্চলের শিক্ষার্থীদের মেধা ও মনন বিকাশে অগ্রণী ভূমিকা পালন করে আসছে। সকলের সম্মিলিত প্রচেষ্টায় আমরা সামনের দিকে এগিয়ে যাব।'
  };

  const principalSpeech = {
    title: websiteData?.principal?.title || (lang === 'en' ? 'Principal Speech' : 'প্রধান শিক্ষকের বাণী'),
    name: websiteData?.principal?.name || globalData?.principalBn || 'জনাব মো: আব্দুল্লাহ',
    designation: websiteData?.principal?.designation || (lang === 'en' ? 'Principal / Head Teacher' : 'অধ্যক্ষ / প্রধান শিক্ষক'),
    photo: websiteData?.principal?.photo || globalData?.principalSign || 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop',
    message: websiteData?.principal?.message || 'প্রিয় শিক্ষার্থীবৃন্দ ও অভিভাবকবৃন্দ, নৈতিক মূল্যবোধ ও আধুনিক বিজ্ঞানভিত্তিক শিক্ষার সমন্বয়ে প্রতিটি শিক্ষার্থীকে আলোকিত মানুষ হিসেবে গড়ে তোলাই আমাদের প্রধান অঙ্গীকার।'
  };

  // Right Header Badge Dynamic Config
  const badgeType = websiteData?.headerBadgeType || 'text_logo'; // 'text_logo' | 'banner' | 'hidden'
  const isBadgeVisible = websiteData?.showGovtSeal !== false && badgeType !== 'hidden';
  const badgeLine1 = websiteData?.headerBadgeLine1 || (lang === 'en' ? 'Government of Bangladesh' : 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার');
  const badgeLine2 = websiteData?.headerBadgeLine2 || (lang === 'en' ? 'Approved Digital Education Portal' : 'শিক্ষা মন্ত্রণালয় ও মাউশি অনুমোদিত');
  const badgeLine3 = websiteData?.headerBadgeLine3 || (lang === 'en' ? 'Smart Education Portal' : 'ডিজিটাল শিক্ষা বাতায়ন');
  const badgeLogo = websiteData?.headerBadgeLogoUrl || websiteData?.govtSealUrl || '';
  const badgeBanner = websiteData?.headerBadgeBannerUrl || websiteData?.badgeBannerUrl || '';
  const badgeLink = websiteData?.headerBadgeLink || '';

  // Customizable EIIN, School Code, and Slogans
  const effectiveEiin = websiteData?.header?.eiin || websiteData?.eiin || globalData?.eiin || eiin || '';
  const effectiveSchoolCode = websiteData?.header?.schoolCode || websiteData?.schoolCode || globalData?.schoolCode || schoolCode || '';
  const showEiin = websiteData?.header?.showEiin !== false && websiteData?.showEiin !== false;
  const showSchoolCode = websiteData?.header?.showSchoolCode !== false && websiteData?.showSchoolCode !== false;
  const sloganBn = websiteData?.header?.sloganBn || websiteData?.header?.slogan || websiteData?.sloganBn || schoolSlogan || 'একটি আধুনিক শিক্ষা প্রতিষ্ঠান';
  const sloganEn = websiteData?.header?.sloganEn || websiteData?.sloganEn || 'An Ideal Modern Educational Institution';

  return (
    <div className={styles.govtContainer}>
      <div className={styles.govtPageWrapper}>

        {/* ════════ 1. TOP ACCESSIBILITY & INFO BAR ════════ */}
        <div className={styles.govtTopBar}>
          <div className={styles.topBarLeft}>
            <span className={styles.topDate}>
              📅 {lang === 'en' ? getEnglishDateString() : getBanglaDateString()}
            </span>
            {phone && (
              <a href={`tel:${phone}`} className={styles.topItem}>
                <MdPhone style={{ color: '#f87171' }} /> {phone}
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className={styles.topItem}>
                <MdEmail /> {email}
              </a>
            )}
          </div>

          <div className={styles.topBarRight}>
            {/* Interactive Language Switcher */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}>
              <button 
                type="button" 
                onClick={() => setLang('bn')}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: lang === 'bn' ? '#fef08a' : '#cbd5e1', 
                  fontWeight: lang === 'bn' ? 700 : 500,
                  fontSize: '12px',
                  cursor: 'pointer',
                  padding: '2px 4px',
                  borderBottom: lang === 'bn' ? '2px solid #fef08a' : 'none'
                }}
              >
                বাংলা
              </button>
              <span style={{ color: '#cbd5e1' }}>|</span>
              <button 
                type="button" 
                onClick={() => setLang('en')}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: lang === 'en' ? '#fef08a' : '#cbd5e1', 
                  fontWeight: lang === 'en' ? 700 : 500,
                  fontSize: '12px',
                  cursor: 'pointer',
                  padding: '2px 4px',
                  borderBottom: lang === 'en' ? '2px solid #fef08a' : 'none'
                }}
              >
                English
              </button>
            </div>
          </div>
        </div>

        {/* ════════ 2. INSTITUTION CREST & BANNER HEADER ════════ */}
        <header className={styles.govtHeader}>
          <div className={styles.govtHeaderPattern} />
          
          <div className={styles.govtHeaderInner}>
            <a href={homeUrl} className={styles.govtBranding} style={{ textDecoration: 'none', color: 'inherit' }}>
              {logoUrl ? (
                <img src={logoUrl} alt={schoolNameBn} className={styles.govtLogo} />
              ) : (
                <div className={styles.govtLogoFallback}>
                  <MdSchool />
                </div>
              )}

              <div className={styles.govtTitleGroup}>
                {lang === 'en' ? (
                  <>
                    {/* Primary Headline in English - Clean without secondary subtitle */}
                    <h1 className={styles.govtTitleBn}>{schoolNameEn || schoolNameBn}</h1>

                    {/* English Slogan */}
                    <span className={styles.govtSlogan}>{(sloganEn || '').replace(/^[\s*]+|[\s*]+$/g, '')}</span>

                    {/* Meta Row: Address, EIIN, Code */}
                    <div className={styles.govtMetaRow}>
                      {address && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MdLocationOn style={{ color: '#ef4444' }} /> {websiteData?.header?.topAddressEn || address}
                        </span>
                      )}
                      {showEiin && effectiveEiin && (
                        <span className={styles.govtMetaTag}>🏛️ EIIN: <b>{effectiveEiin}</b></span>
                      )}
                      {showSchoolCode && effectiveSchoolCode && (
                        <span className={styles.govtMetaTag}>🏷️ School Code: <b>{effectiveSchoolCode}</b></span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Primary Headline in Bengali - Clean without secondary subtitle */}
                    <h1 className={styles.govtTitleBn}>{schoolNameBn || 'শিক্ষা প্রতিষ্ঠানের নাম'}</h1>

                    {/* Bengali Slogan */}
                    {sloganBn && (
                      <span className={styles.govtSlogan}>{(sloganBn || '').replace(/^[\s*]+|[\s*]+$/g, '')}</span>
                    )}

                    {/* Meta Row: Address, EIIN, Code */}
                    <div className={styles.govtMetaRow}>
                      {address && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MdLocationOn style={{ color: '#ef4444' }} /> {address}
                        </span>
                      )}
                      {showEiin && effectiveEiin && (
                        <span className={styles.govtMetaTag}>🏛️ EIIN: <b>{effectiveEiin}</b></span>
                      )}
                      {showSchoolCode && effectiveSchoolCode && (
                        <span className={styles.govtMetaTag}>🏷️ স্কুল কোড: <b>{effectiveSchoolCode}</b></span>
                      )}
                    </div>
                  </>
                )}
              </div>
            </a>

            {/* Official Government Monogram & Smart Seal / Custom Badge / Banner */}
            {isBadgeVisible && (
              <div className={styles.govtEmblemWrapper}>
                {badgeType === 'banner' && badgeBanner ? (
                  badgeLink ? (
                    <a href={badgeLink} target={badgeLink.startsWith('http') ? '_blank' : '_self'} rel="noreferrer" title={badgeLine1}>
                      <img src={badgeBanner} alt={badgeLine1 || 'Header Banner'} className={styles.govtCustomBannerImg} />
                    </a>
                  ) : (
                    <img src={badgeBanner} alt={badgeLine1 || 'Header Banner'} className={styles.govtCustomBannerImg} />
                  )
                ) : (
                  <>
                    <div className={styles.govtSealText}>
                      <strong>{badgeLine1}</strong>
                      <span>{badgeLine2}</span>
                      <span style={{ color: '#006a4e', fontWeight: 600 }}>{badgeLine3}</span>
                    </div>

                    {badgeLink ? (
                      <a href={badgeLink} target={badgeLink.startsWith('http') ? '_blank' : '_self'} rel="noreferrer">
                        {badgeLogo ? (
                          <img 
                            src={badgeLogo} 
                            alt="Government Seal / Badge" 
                            className={styles.govtSealImg}
                            title={badgeLine1}
                          />
                        ) : (
                          <BdGovtEmblem size={66} className={styles.govtSealImg} />
                        )}
                      </a>
                    ) : (
                      badgeLogo ? (
                        <img 
                          src={badgeLogo} 
                          alt="Government Seal / Badge" 
                          className={styles.govtSealImg}
                          title={badgeLine1}
                        />
                      ) : (
                        <BdGovtEmblem size={66} className={styles.govtSealImg} />
                      )
                    )}
                  </>
                )}
              </div>
            )}

          </div>
        </header>

        {/* ════════ 3. MAIN NAVBAR (EMERALD GOVERNMENT GREEN WITH CMS SUB-MENUS) ════════ */}
        <nav className={styles.govtNavbar}>
          {/* Mobile Bar (Visible only on mobile <= 768px) */}
          <div className={styles.govtMobileBar}>
            <button 
              type="button"
              className={styles.govtMobileBarBtn}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <MdClose style={{ fontSize: '20px' }} /> : <MdMenu style={{ fontSize: '20px' }} />}
              <span>{mobileMenuOpen ? (lang === 'en' ? 'Close' : 'বন্ধ') : (lang === 'en' ? 'Menu' : 'মেনু')}</span>
            </button>

            <a href={resolveNavLink('#home')} className={styles.govtMobileHomeBtn} title="প্রচ্ছদ">
              <MdHome style={{ fontSize: '18px' }} />
            </a>

            <Link 
              to="/portalerp" 
              className={styles.govtMobilePortalBtn}
              title="শিক্ষক ও শিক্ষার্থী স্মার্ট পোর্টাল"
            >
              <MdLock style={{ fontSize: '14px' }} /> {lang === 'en' ? 'Portal' : 'পোর্টাল লগইন'}
            </Link>
          </div>

          <ul className={styles.govtNavList}>
            {/* Home Icon */}
            <li className={styles.govtNavItem}>
              <a href={resolveNavLink('#home')} className={`${styles.govtNavLink} ${styles.govtNavLinkHome}`} title="প্রচ্ছদ">
                <MdHome style={{ fontSize: '18px' }} />
              </a>
            </li>

            {/* Dynamic Navigation Items & Sub-Menus */}
            {navMenuItems.map((item, mIdx) => {
              if (item.title === 'হোম' || item.title === 'প্রচ্ছদ' || item.url === '#home') {
                return null;
              }
              const displayTitle = translateMenuTitle(item, lang);
              const hasSub = Array.isArray(item.subItems) && item.subItems.length > 0;
              const isOpen = openDropdownIdx === mIdx;
              return (
                <li 
                  key={mIdx} 
                  className={`${styles.govtNavItem} ${isOpen ? styles.govtNavItemOpen : ''}`}
                  onMouseEnter={() => hasSub && setOpenDropdownIdx(mIdx)}
                  onMouseLeave={() => hasSub && setOpenDropdownIdx(null)}
                >
                  <a 
                    href={resolveNavLink(item.url || '#')} 
                    className={styles.govtNavLink}
                    onClick={(e) => {
                      if (hasSub) {
                        e.preventDefault();
                        setOpenDropdownIdx(isOpen ? null : mIdx);
                      } else if (item.url === '#admission' && onOpenAdmission) {
                        e.preventDefault();
                        onOpenAdmission();
                      }
                    }}
                  >
                    <span>{displayTitle}</span>
                    {hasSub && <MdKeyboardArrowDown className={styles.navArrow} />}
                  </a>
                  {hasSub && (
                    <div className={`${styles.govtDropdown} ${isOpen ? styles.govtDropdownOpen : ''}`}>
                      {item.subItems.map((sub, sIdx) => {
                        const subDisplayTitle = (sub.url === '#speeches' && sub.title === 'সভাপতির বাণী' && websiteData?.president?.title)
                          ? websiteData.president.title
                          : (sub.url === '#speeches' && (sub.title === 'প্রধান শিক্ষকের বাণী' || sub.title === 'অধ্যক্ষ / প্রধান শিক্ষকের বাণী') && websiteData?.principal?.title)
                            ? websiteData.principal.title
                            : translateMenuTitle(sub, lang);
                        return (
                          <a 
                            key={sIdx} 
                            href={resolveNavLink(sub.url || '#')} 
                            className={styles.govtDropdownItem}
                            onClick={(e) => {
                              setOpenDropdownIdx(null);
                              if (sub.url === '#admission' && onOpenAdmission) {
                                e.preventDefault();
                                onOpenAdmission();
                              } else if (sub.categoryFilter) {
                                setNoticeTab(sub.categoryFilter);
                              }
                            }}
                          >
                            {subDisplayTitle}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </li>
              );
            })}

            {/* Unified Portal Login */}
            <li className={styles.govtNavItem} style={{ marginLeft: 'auto' }}>
              <Link 
                to="/portalerp" 
                className={styles.govtNavPortalBtn}
                title="শিক্ষক ও শিক্ষার্থী স্মার্ট পোর্টাল"
              >
                <MdLock style={{ fontSize: '15px' }} /> {lang === 'en' ? 'Portal Login' : 'পোর্টাল লগইন'}
              </Link>
            </li>
          </ul>

          {/* Mobile Drawer Menu with Accordion Sub-Menus */}
          {mobileMenuOpen && (
            <div style={{ background: '#004c38', padding: '14px 20px', borderTop: '1px solid rgba(255, 255, 255, 0.15)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <a href={resolveNavLink('#home')} className={styles.govtNavLink} onClick={() => setMobileMenuOpen(false)}>
                {lang === 'en' ? '🏠 Home' : '🏠 প্রচ্ছদ (হোম)'}
              </a>
              {navMenuItems.map((m, idx) => {
                const mTitle = translateMenuTitle(m, lang);
                return (
                  <div key={idx}>
                    <a 
                      href={resolveNavLink(m.url || '#')} 
                      className={styles.govtNavLink} 
                      style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                      onClick={(e) => {
                        if (m.url === '#admission' && onOpenAdmission) {
                          e.preventDefault();
                          setMobileMenuOpen(false);
                          onOpenAdmission();
                        } else if (!m.subItems || m.subItems.length === 0) {
                          setMobileMenuOpen(false);
                        }
                      }}
                    >
                      <span>{mTitle}</span>
                      {m.subItems?.length > 0 && <span style={{ fontSize: '11px', opacity: 0.8 }}>({m.subItems.length})</span>}
                    </a>
                    {m.subItems && m.subItems.length > 0 && (
                      <div style={{ paddingLeft: '14px', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px', borderLeft: '2px solid rgba(255,255,255,0.2)' }}>
                        {m.subItems.map((sub, sIdx) => {
                          const subTitle = (sub.url === '#speeches' && sub.title === 'সভাপতির বাণী' && websiteData?.president?.title)
                            ? websiteData.president.title
                            : (sub.url === '#speeches' && (sub.title === 'প্রধান শিক্ষকের বাণী' || sub.title === 'অধ্যক্ষ / প্রধান শিক্ষকের বাণী') && websiteData?.principal?.title)
                              ? websiteData.principal.title
                              : translateMenuTitle(sub, lang);
                          return (
                            <a 
                              key={sIdx} 
                              href={resolveNavLink(sub.url || '#')} 
                              className={styles.govtNavLink} 
                              style={{ fontSize: '13px', opacity: 0.9 }}
                              onClick={() => setMobileMenuOpen(false)}
                            >
                              • {subTitle}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              <Link 
                to="/portalerp" 
                className={styles.govtNavPortalBtn} 
                style={{ textAlign: 'center', marginTop: '10px' }}
                onClick={() => setMobileMenuOpen(false)}
              >
                <MdLock /> {lang === 'en' ? 'Portal Login' : 'পোর্টাল লগইন'}
              </Link>
            </div>
          )}
        </nav>

        {/* ════════ 4. RED/GREEN SCROLLING NEWS TICKER ════════ */}
        <div className={styles.govtTickerWrap}>
          <div className={styles.govtTickerBadge}>
            <MdCampaign style={{ fontSize: '18px' }} /> {lang === 'en' ? 'Important Notice' : 'জরুরী ঘোষণা'}
          </div>
          <div className={styles.govtTickerBody}>
            <div className={styles.govtTickerMarquee}>
              <span className={styles.tickerItemText}>
                {websiteData?.newsTicker || (lang === 'en' ? 'Online admission is going on! Please check notice board for details.' : '২০২৬ শিক্ষাবর্ষে অনলাইনে ভর্তি আবেদন কার্যক্রম চলছে! বিস্তারিত জানতে নোটিশ বোর্ড দেখুন।')}
              </span>
              <span style={{ color: '#da291c', fontWeight: 800 }}>✦</span>
              {notices.length > 0 && notices.slice(0, 5).map((n, idx) => (
                <span key={`ticker-notice-${idx}`} className={styles.tickerItemText} onClick={() => onSelectNotice(n)}>
                  【 {n.title} 】
                  <span className={styles.tickerNoticeBadge}>{lang === 'en' ? 'View Notice' : 'নোটিশ দেখুন'}</span>
                  <span style={{ color: '#da291c', margin: '0 8px' }}>✦</span>
                </span>
              ))}
              <span className={styles.tickerItemText}>
                {lang === 'en' ? 'Smart digital education portal is active for teachers, students & parents.' : 'সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকদের জন্য ডিজিটাল স্মার্ট পোর্টাল সক্রিয় রয়েছে।'}
              </span>
            </div>
          </div>
        </div>

        {/* ════════ 5. CUSTOM PAGE VIEW OR HOMEPAGE TWO-COLUMN LAYOUT ════════ */}
        {customPage ? (
          <div className={styles.govtCustomPageSection}>
            {/* Breadcrumb */}
            <div className={styles.customPageBreadcrumb}>
              <a href={homeUrl}>🏠 প্রচ্ছদ</a>
              <span style={{ color: '#94a3b8' }}>/</span>
              <span>পেজসমূহ</span>
              <span style={{ color: '#94a3b8' }}>/</span>
              <span className={styles.breadcrumbCurrent}>{customPage.title}</span>
            </div>

            <div className={styles.customPageLayout}>
              <div className={styles.customPageMain}>
                {customPage.bannerImage && (
                  <div className={styles.customPageCoverWrap}>
                    <img src={customPage.bannerImage} alt={customPage.title} className={styles.customPageCoverImg} />
                  </div>
                )}

                <div className={styles.customPageHeader}>
                  <h1 className={styles.customPageTitle}>{customPage.title}</h1>
                  <div className={styles.customPageMeta}>
                    <span>🗓️ হালনাগাদ: {customPage.updatedAt ? new Date(customPage.updatedAt).toLocaleDateString('bn-BD') : 'সম্প্রতি'}</span>
                    <span className={styles.customPageBadge}>✓ প্রাতিষ্ঠানিক তথ্য বাতায়ন</span>
                  </div>
                </div>

                <div className={styles.customPageContent}>
                  {customPage.content?.includes('[TEACHERS_DIRECTORY]') || ['teachers', 'staff', 'faculty', 'teachers-list', 'teachers-staff'].includes(customPage.slug) ? (
                    <div>
                      {customPage.content && !customPage.content.trim().startsWith('[TEACHERS_DIRECTORY]') && (
                        <div style={{ marginBottom: '24px' }}>
                          {/<[a-z][\s\S]*>/i.test(customPage.content) ? (
                            <div dangerouslySetInnerHTML={{ __html: customPage.content.replace('[TEACHERS_DIRECTORY]', '') }} />
                          ) : (
                            <p className={styles.contentP}>{customPage.content.replace('[TEACHERS_DIRECTORY]', '')}</p>
                          )}
                        </div>
                      )}
                      <DynamicTeachersDirectory
                        teachers={(teachers && teachers.length > 0) ? teachers : DEFAULT_SAMPLE_TEACHERS}
                        showPhone={websiteData?.showTeacherPhone === true}
                        title={websiteData?.teachersSectionTitle || customPage.title || 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি'}
                        subtitle={websiteData?.teachersSectionSubtitle || 'জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর'}
                        isGovt={true}
                      />
                    </div>
                  ) : customPage.content?.includes('[PUBLIC_RESULTS]') || ['results', 'result', 'exam-result', 'exam-results', 'marksheet', 'mark-sheet'].includes(customPage.slug) ? (
                    <div>
                      <DynamicResultSearch
                        schoolId={schoolId}
                        schoolNameBn={schoolNameBn}
                        schoolNameEn={schoolNameEn}
                        logoUrl={logoUrl}
                        eiin={eiin}
                        schoolCode={schoolCode}
                        address={address}
                        phone={phone}
                        email={email}
                        isGovt={true}
                      />
                    </div>
                  ) : customPage.content?.includes('[ACADEMIC_DOWNLOADS]') || ['downloads', 'download', 'syllabus', 'routines', 'academic-downloads'].includes(customPage.slug) ? (
                    <div>
                      <DynamicDownloadsCenter
                        websiteData={websiteData}
                        isGovt={true}
                      />
                    </div>
                  ) : /<[a-z][\s\S]*>/i.test(customPage.content || '') ? (
                    <div 
                      className={styles.customPageHtmlBody}
                      dangerouslySetInnerHTML={{ __html: customPage.content }}
                    />
                  ) : (
                    customPage.content?.split('\n').map((paragraph, pIdx) => {
                      const trimmed = paragraph.trim();
                      if (!trimmed) return <div key={pIdx} style={{ height: '12px' }} />;
                      if (trimmed.startsWith('# ')) {
                        return <h2 key={pIdx} className={styles.contentH1}>{trimmed.substring(2)}</h2>;
                      }
                      if (trimmed.startsWith('## ')) {
                        return <h3 key={pIdx} className={styles.contentH2}>{trimmed.substring(3)}</h3>;
                      }
                      if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
                        return <li key={pIdx} className={styles.contentLi}>{trimmed.substring(2)}</li>;
                      }
                      return <p key={pIdx} className={styles.contentP}>{trimmed}</p>;
                    })
                  )}
                </div>

                <div className={styles.customPageBackRow}>
                  <a href={homeUrl} className={styles.customPageBackBtn}>
                    ← প্রচ্ছদে ফিরে যান
                  </a>
                </div>
              </div>

              {/* Sidebar on Custom Page */}
              <aside className={styles.customPageSidebar}>
                {/* 1. Other Custom Pages */}
                {allCustomPages && allCustomPages.length > 1 && (
                  <div className={styles.sidebarCard}>
                    <div className={styles.sidebarCardHeader}>
                      <span>📄 প্রতিষ্ঠানের অন্যান্য পেজসমূহ</span>
                    </div>
                    <div className={styles.sidebarCardBody}>
                      <ul className={styles.linkList}>
                        {allCustomPages
                          .filter(p => p.id !== customPage.id && p.slug !== customPage.slug && p.published !== false)
                          .map((p, idx) => (
                            <li key={idx} className={styles.linkItem}>
                              <a href={resolveNavLink(p.slug || p.id)} className={styles.linkAnchor}>
                                <span style={{ color: '#006a4e' }}>■</span> {p.title}
                              </a>
                            </li>
                          ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* 2. Quick Admission CTA */}
                <div className={styles.sidebarCard} style={{ background: 'linear-gradient(135deg, #006a4e, #004c38)', color: '#ffffff', textAlign: 'center', padding: '20px', borderRadius: '8px' }}>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '8px' }}>🎓 ভর্তি কার্যক্রম চলছে</h3>
                  <p style={{ fontSize: '12.5px', color: '#e2e8f0', marginBottom: '14px' }}>আপনার সন্তানের সুশিক্ষার জন্য এখনই অনলাইনে ভর্তি আবেদন করুন।</p>
                  <button 
                    type="button" 
                    className={styles.themeBadgeBtn}
                    style={{ width: '100%', justifyContent: 'center', background: '#f59e0b', color: '#fff', border: 'none', padding: '10px 14px' }}
                    onClick={onOpenAdmission}
                  >
                    অনলাইনে আবেদন করুন ↗
                  </button>
                </div>

                {/* 3. Important Portals & Useful Links */}
                <div className={styles.sidebarCard}>
                  <div className={styles.sidebarCardHeader}>
                    <span>{lang === 'en' ? '🔗 Important Portals' : '🔗 গুরুত্বপূর্ণ লিংক বাতায়ন'}</span>
                  </div>
                  <div className={styles.sidebarCardBody}>
                    <ul className={styles.linkList}>
                      {(websiteData?.footer?.usefulLinks && websiteData.footer.usefulLinks.length > 0 
                        ? websiteData.footer.usefulLinks 
                        : DEFAULT_GOVT_LINKS
                      ).map((link, idx) => (
                        <li key={idx} className={styles.linkItem}>
                          <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.linkAnchor}>
                            <span style={{ color: '#006a4e' }}>■</span> {link.title} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* 4. Emergency Helplines */}
                <div className={styles.sidebarCard}>
                  <div className={styles.sidebarCardHeader} style={{ background: '#da291c' }}>
                    <span>{lang === 'en' ? '🚨 Emergency Helplines' : '🚨 জরুরি সেবা (Helplines)'}</span>
                  </div>
                  <div className={styles.sidebarCardBody} style={{ padding: '10px' }}>
                    <div className={styles.helplineGrid}>
                      {OFFICIAL_HELPLINES.slice(0, 4).map((h, i) => (
                        <a key={i} href={`tel:${h.tel}`} className={styles.helplineBtn} style={{ borderColor: h.bg }}>
                          <div className={styles.helplineBadge} style={{ background: h.bg }}>
                            {h.number}
                          </div>
                          <div>
                            <div className={styles.helplineTitle}>{h.title}</div>
                            <div className={styles.helplineSub}>{h.sub}</div>
                          </div>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 5. Recent Notices */}
                {notices.length > 0 && (
                  <div className={styles.sidebarCard}>
                    <div className={styles.sidebarCardHeader} style={{ background: '#006a4e' }}>
                      <span>📢 জরুরি নোটিশ বোর্ড</span>
                    </div>
                    <div className={styles.sidebarCardBody}>
                      <ul className={styles.linkList}>
                        {notices.slice(0, 5).map((n, idx) => (
                          <li key={idx} className={styles.linkItem} style={{ cursor: 'pointer' }} onClick={() => onSelectNotice(n)}>
                            <span style={{ color: '#da291c' }}>•</span> {n.title}
                          </li>
                        ))}
                      </ul>
                      <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #f1f5f9', textAlign: 'right' }}>
                        <a href={resolveNavLink('#notices')} style={{ fontSize: '12px', color: '#006a4e', fontWeight: 600, textDecoration: 'none' }}>
                          সকল নোটিশ দেখুন →
                        </a>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. Social Connect & Helpline */}
                <div className={styles.sidebarCard}>
                  <div className={styles.sidebarCardHeader}>
                    <span>{lang === 'en' ? '🌐 Social Connect & Support' : '🌐 সামাজিক যোগাযোগ ও সাপোর্ট'}</span>
                  </div>
                  <div className={styles.sidebarCardBody} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {whatsapp && (
                      <a 
                        href={`https://wa.me/${whatsapp}?text=Hello%20${encodeURIComponent(schoolNameBn)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ background: '#22c55e', color: '#ffffff', padding: '9px 12px', borderRadius: '6px', textDecoration: 'none', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                      >
                        <FaWhatsapp style={{ fontSize: '18px' }} /> WhatsApp এ সরাসরি যোগাযোগ
                      </a>
                    )}
                    {websiteData?.footer?.social?.facebook && (
                      <a 
                        href={websiteData.footer.social.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ background: '#1877f2', color: '#ffffff', padding: '9px 12px', borderRadius: '6px', textDecoration: 'none', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                      >
                        <FaFacebookF style={{ fontSize: '16px' }} /> অফিসিয়াল ফেসবুক পেজ
                      </a>
                    )}
                    {phone && (
                      <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '8px 12px', borderRadius: '6px', fontSize: '12.5px', color: '#334155' }}>
                        📞 অফিস হেল্পলাইন: <strong>{phone}</strong>
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        ) : (
          <div className={styles.govtMainLayout} id="home">

          {/* ────── LEFT COLUMN: MAIN CONTENT (70% WIDTH) ────── */}
          <div className={styles.govtLeftContent}>

            {/* A. Hero Slider with Cinematic Ken-Burns and Crossfade Animation */}
            <div className={styles.govtSliderCard}>
              <div className={styles.sliderImgWrap}>
                {slidesList.map((s, idx) => {
                  const isActive = idx === currentSlide;
                  return (
                    <div 
                      key={s.id || idx}
                      className={`${styles.govtSlideLayer} ${isActive ? styles.govtSlideActive : ''}`}
                    >
                      <img 
                        src={s.bgImg || 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1600&auto=format&fit=crop'} 
                        alt={s.title || 'Campus Slide'} 
                        className={`${styles.sliderImg} ${isActive ? styles.sliderImgActive : ''}`} 
                      />
                      <div className={styles.sliderOverlay} />

                      {isActive && (
                        <div className={styles.sliderCaptionBox}>
                          <span className={styles.sliderTagBadge}>
                            {s.tag || (lang === 'en' ? 'Digital Smart Campus' : 'ডিজিটাল স্মার্ট বিদ্যাপীঠ')}
                          </span>
                          <h2 className={styles.sliderTitle}>
                            {s.title || (lang === 'en' ? 'Knowledge, Discipline & Value-Based Education' : 'জ্ঞান, শৃঙ্খলা ও আদর্শ মানুষ গড়ার প্রত্যয়ে')}
                          </h2>
                          <p className={styles.sliderSubtitle}>
                            {s.subtitle || (lang === 'en' ? 'A modern education institution combining quality education, technology and morality.' : 'মানসম্মত আধুনিক শিক্ষা, প্রযুক্তি ও নৈতিকতার সমন্বয়ে একটি আদর্শ শিক্ষা প্রতিষ্ঠান।')}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Animated Slider Progress Bar */}
                {slidesList.length > 1 && (
                  <div className={styles.sliderProgressBarTrack}>
                    <div className={styles.sliderProgressBarFill} style={{ width: `${sliderProgress}%` }} />
                  </div>
                )}

                {/* Slide Counter Badge (e.g. 01 / 04) */}
                {slidesList.length > 1 && (
                  <div className={styles.sliderCounterBadge}>
                    <span>📷 {String(currentSlide + 1).padStart(2, '0')} / {String(slidesList.length).padStart(2, '0')}</span>
                  </div>
                )}

                {/* Slider Navigation Buttons */}
                {slidesList.length > 1 && (
                  <>
                    <button 
                      type="button"
                      className={`${styles.sliderNavBtn} ${styles.sliderPrev}`}
                      onClick={handlePrevSlide}
                      title="পূর্ববর্তী স্লাইড"
                    >
                      <MdArrowBack />
                    </button>
                    <button 
                      type="button"
                      className={`${styles.sliderNavBtn} ${styles.sliderNext}`}
                      onClick={handleNextSlide}
                      title="পরবর্তী স্লাইড"
                    >
                      <MdArrowForward />
                    </button>

                    <div className={styles.sliderDots}>
                      {slidesList.map((_, i) => (
                        <button 
                          key={i}
                          type="button"
                          className={`${styles.sliderDot} ${i === currentSlide ? styles.sliderDotActive : ''}`}
                          onClick={() => handleGoToSlide(i)}
                          title={`স্লাইড ${i + 1}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* ════════ QUICK ACTION E-SERVICES GRID (ফলাফল, ডাউনলোড ও ভর্তি বাতায়ন) ════════ */}
            <div className={styles.portalCtaGrid}>
              {/* 1. Exam Results */}
              <a
                href={resolveNavLink('/page/results')}
                style={{
                  background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                  color: '#ffffff',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  boxShadow: '0 4px 6px -1px rgba(2, 132, 199, 0.25)',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  cursor: 'pointer'
                }}
              >
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  flexShrink: 0
                }}>
                  <MdAssessment />
                </div>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.2 }}>অনলাইন পরীক্ষার ফলাফল</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.9, marginTop: '3px' }}>নম্বরপত্র ও মার্কশীট অনুসন্ধান ↗</div>
                </div>
              </a>

              {/* 2. Academic Downloads */}
              <a
                href={resolveNavLink('/page/downloads')}
                style={{
                  background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                  color: '#ffffff',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.25)',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  cursor: 'pointer'
                }}
              >
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  flexShrink: 0
                }}>
                  <MdDownload />
                </div>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.2 }}>একাডেমিক ডাউনলোড</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.9, marginTop: '3px' }}>সিলেবাস, রুটিন ও ক্যালেন্ডার ↗</div>
                </div>
              </a>

              {/* 3. Online Admission */}
              <div
                onClick={onOpenAdmission}
                style={{
                  background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                  color: '#ffffff',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  boxShadow: '0 4px 6px -1px rgba(217, 119, 6, 0.25)',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  cursor: 'pointer'
                }}
              >
                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '22px',
                  flexShrink: 0
                }}>
                  <MdSchool />
                </div>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700, lineHeight: 1.2 }}>অনলাইনে ভর্তি আবেদন</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.9, marginTop: '3px' }}>নতুন শিক্ষাবর্ষে আবেদন করুন ↗</div>
                </div>
              </div>
            </div>

            {/* B. Live Notice Board Widget */}
            <div className={styles.govtBox} id="notices">
              <div className={styles.govtBoxHeader}>
                <h3 className={styles.govtBoxTitle}>
                  <MdCampaign style={{ fontSize: '20px', color: '#fef08a' }} />
                  {lang === 'en' ? 'Digital Notice Board' : 'নোটিশ বোর্ড (Digital Notice Board)'}
                </h3>

                <div className={styles.noticeTabWrap}>
                  {(lang === 'en' 
                    ? [
                        { key: 'সকল', label: 'All' },
                        { key: 'সাধারণ', label: 'General' },
                        { key: 'পরীক্ষা', label: 'Exams' },
                        { key: 'ভর্তি', label: 'Admission' },
                        { key: 'ছুটি', label: 'Holidays' }
                      ]
                    : [
                        { key: 'সকল', label: 'সকল' },
                        { key: 'সাধারণ', label: 'সাধারণ' },
                        { key: 'পরীক্ষা', label: 'পরীক্ষা' },
                        { key: 'ভর্তি', label: 'ভর্তি' },
                        { key: 'ছুটি', label: 'ছুটি' }
                      ]
                  ).map(t => (
                    <button 
                      key={t.key}
                      className={`${styles.noticeTabBtn} ${noticeTab === t.key ? styles.noticeTabBtnActive : ''}`}
                      onClick={() => setNoticeTab(t.key)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <ul className={styles.noticeListGroup}>
                {filteredNotices.length > 0 ? (
                  filteredNotices.slice(0, 6).map((notice) => {
                    const dateObj = parseSafeDate(notice.createdAt || notice.date);
                    const day = isNaN(dateObj.getDate()) ? '০১' : dateObj.getDate();
                    const month = isNaN(dateObj.getTime()) ? 'অক্টো' : dateObj.toLocaleDateString('bn-BD', { month: 'short' });
                    const formattedDate = isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleDateString('bn-BD');

                    return (
                      <li key={notice.id} className={styles.noticeRow}>
                        <div className={styles.noticeRowMain}>
                          <div className={styles.noticeDateBadge}>
                            <strong>{day}</strong>
                            <span>{month}</span>
                          </div>

                          <div className={styles.noticeTextWrap}>
                            <span 
                              className={styles.noticeLink}
                              onClick={() => onSelectNotice(notice)}
                            >
                              ▶ {notice.title || notice.text || 'সাধারণ নোটিশ'}
                            </span>
                            <div className={styles.noticeSubMeta}>
                              <span className={styles.noticeCategoryTag}>
                                {getNoticeBadgeTitle(notice.category)}
                              </span>
                              <span>লক্ষ্য: {notice.target === 'students' ? 'শিক্ষার্থী' : notice.target === 'teachers' ? 'শিক্ষক' : 'সকল'}</span>
                              {formattedDate && <span>তারিখ: {formattedDate}</span>}
                            </div>
                          </div>
                        </div>

                        <div className={styles.noticeActionBtns}>
                          {notice.attachmentUrl && (
                            <a 
                              href={notice.attachmentUrl} 
                              target="_blank" 
                              rel="noopener noreferrer" 
                              className={styles.noticeBtnMini}
                              title="পিডিএফ / ফাইল ডাউনলোড"
                              style={{ color: '#dc2626' }}
                            >
                              <FaFilePdf /> PDF
                            </a>
                          )}
                          <button 
                            className={styles.noticeBtnMini}
                            onClick={() => onSelectNotice(notice)}
                            title="সম্পূর্ণ নোটিশ বিস্তারিত দেখুন"
                          >
                            <MdVisibility /> দেখুন
                          </button>
                          <button 
                            className={styles.noticeBtnMini}
                            onClick={() => printOfficialNotice({
                              notice,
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
                            title="নোটিশ সরাসরি প্রিন্ট করুন"
                          >
                            <MdPrint /> প্রিন্ট
                          </button>
                        </div>
                      </li>
                    );
                  })
                ) : (
                  <li style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                    বর্তমানে এই ক্যাটাগরিতে কোনো নতুন নোটিশ নেই।
                  </li>
                )}
              </ul>

              <div className={styles.govtBoxFooter}>
                <button 
                  className={styles.viewAllNoticesBtn}
                  onClick={() => {
                    const el = document.getElementById('notices');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  সকল নোটিশ দেখুন <MdArrowForward />
                </button>
              </div>
            </div>



            {/* ════════ 1. ANIMATED MILESTONE STATS COUNTERS (ক) ════════ */}
            <div className={styles.milestoneGrid}>
              {(websiteData?.milestoneCounters?.length > 0 
                ? websiteData.milestoneCounters 
                : DEFAULT_STATS_COUNTERS
              ).map((m, idx) => (
                <div key={m.id || idx} className={styles.milestoneCard}>
                  <div className={styles.milestoneIcon}>{m.icon || '🎓'}</div>
                  <div className={styles.milestoneValue}>{m.value}</div>
                  <div className={styles.milestoneLabel}>{m.label}</div>
                  {m.desc && <div className={styles.milestoneDesc}>{m.desc}</div>}
                </div>
              ))}
            </div>

            {/* D. Six Service & Information Corners (সেবা ও তথ্য কর্নার) */}
            <div id="corners">
              <div className={styles.cornerSectionHeader}>
                <h3 className={styles.cornerHeading}>
                  {lang === 'en' ? '🏛️ Services & Information Corner' : '🏛️ সেবা ও তথ্য কর্নার (Services & Information)'}
                </h3>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  {lang === 'en' ? 'Digital Bangladesh Portal Standard' : 'ডিজিটাল বাংলাদেশ বাতায়ন স্ট্যান্ডার্ড'}
                </span>
              </div>

              <div className={styles.cornerGrid}>
                {((websiteData?.serviceCorners && websiteData.serviceCorners.length > 0) 
                  ? websiteData.serviceCorners 
                  : DEFAULT_SERVICE_CORNERS
                ).map((corner, cIdx) => (
                  <div key={corner.id || cIdx} className={styles.cornerCard}>
                    <div className={styles.cornerCardHeader}>
                      <div className={styles.cornerIconBubble}>{corner.icon || '🏛️'}</div>
                      <h4 className={styles.cornerCardTitle}>{corner.title}</h4>
                    </div>
                    <ul className={styles.cornerList}>
                      {(corner.items || []).map((item, iIdx) => {
                        const isAdmission = item.url === '#admission';
                        const isInternal = item.url?.startsWith('/');
                        const isExternal = item.url?.startsWith('http');

                        if (isAdmission) {
                          return (
                            <li key={iIdx} className={styles.cornerItem}>
                              <a 
                                href="#admission" 
                                className={styles.cornerLink}
                                onClick={(e) => { e.preventDefault(); onOpenAdmission(); }}
                              >
                                <span className={styles.cornerBullet}>▶</span> {item.title}
                              </a>
                            </li>
                          );
                        }
                        if (isInternal) {
                          const resolved = resolveNavLink(item.url);
                          return (
                            <li key={iIdx} className={styles.cornerItem}>
                              <a href={resolved} className={styles.cornerLink}>
                                <span className={styles.cornerBullet}>▶</span> {item.title}
                              </a>
                            </li>
                          );
                        }
                        return (
                          <li key={iIdx} className={styles.cornerItem}>
                            <a 
                              href={item.url || '#about'} 
                              className={styles.cornerLink}
                              target={isExternal ? '_blank' : undefined}
                              rel={isExternal ? 'noopener noreferrer' : undefined}
                            >
                              <span className={styles.cornerBullet}>▶</span> {item.title}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            {/* E. Online Admission Action Banner */}
            <div className={styles.govtAdmissionBanner} id="admission">
              <div className={styles.admissionLeft}>
                <h3>🎓 অনলাইনে ভর্তি আবেদন চলছে ({websiteData?.admissionSession || '২০২৬ শিক্ষাবর্ষ'})</h3>
                <p>
                  মানসম্মত আধুনিক ইসলামিক ও যুগোপযোগী শিক্ষায় আপনার সন্তানের উজ্জ্বল ভবিষ্যৎ গড়তে আজই আবেদন করুন।
                </p>
              </div>
              <button 
                className={styles.admissionBtn}
                onClick={onOpenAdmission}
              >
                অনলাইনে আবেদন ফরম পূরণ করুন ↗
              </button>
            </div>

            {/* ════════ 3. HALL OF FAME / ACHIEVERS WALL (খ) ════════ */}
            <div id="achievers" className={styles.achieversSection}>
              <div className={styles.cornerSectionHeader}>
                <h3 className={styles.cornerHeading} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FaTrophy style={{ color: '#eab308' }} /> {websiteData?.achieversTitle || (lang === 'en' ? 'Hall of Fame & Top Achievers' : '🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)')}
                </h3>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  {lang === 'en' ? 'Our Pride & Glory' : 'আমাদের গৌরব ও অনুপ্রেরণা'}
                </span>
              </div>
              <div className={styles.achieversGrid}>
                {(websiteData?.achievers?.length > 0 ? websiteData.achievers : DEFAULT_ACHIEVERS).map((ach, idx) => (
                  <div key={ach.id || idx} className={styles.achieverCard}>
                    <div className={styles.achieverGlow} />
                    <div className={styles.achieverAvatarWrap}>
                      {ach.image ? (
                        <img src={ach.image} alt={ach.name} className={styles.achieverAvatarImg} />
                      ) : (
                        <div className={styles.achieverFallbackAvatar}>
                          <FaGraduationCap />
                        </div>
                      )}
                    </div>
                    <div className={styles.achieverBadge}>🏆 {ach.gpa || 'GPA 5.00'}</div>
                    <h4 className={styles.achieverName}>{ach.name}</h4>
                    <div className={styles.achieverExam}>{ach.exam}</div>
                    <div className={styles.achieverMeta}>শিক্ষাবর্ষ: {ach.year} {ach.roll ? `• রোল: ${ach.roll}` : ''}</div>
                    {ach.quote && <div className={styles.achieverQuote}>"{ach.quote}"</div>}
                  </div>
                ))}
              </div>
            </div>

            {/* F. Photo Gallery Section */}
            <div id="gallery">
              <div className={styles.cornerSectionHeader}>
                <h3 className={styles.cornerHeading}>
                  📷 ক্যাম্পাস ফটো গ্যালারি
                </h3>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '12px' }}>
                {(websiteData?.gallery && websiteData.gallery.length > 0 ? websiteData.gallery : [
                  { url: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?w=800&auto=format&fit=crop', title: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা' },
                  { url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop', title: 'স্মার্ট মাল্টিমিডিয়া ক্লাসরুম' },
                  { url: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=800&auto=format&fit=crop', title: 'বিজ্ঞান মেলা ও আইসিটি প্রদর্শনী' }
                ]).map((img, i) => (
                  <div 
                    key={i} 
                    style={{ border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden', cursor: 'pointer', background: '#f8fafc' }}
                    onClick={() => onPreviewImage && onPreviewImage(img)}
                  >
                    <img src={img.url} alt={img.title} style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }} />
                    <div style={{ padding: '6px 8px', fontSize: '12px', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {img.title}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* F2. Campus Video Gallery Section */}
            {websiteData?.showVideoGallery !== false && (
              <div id="video-gallery" style={{ marginTop: '22px' }}>
                <div className={styles.cornerSectionHeader}>
                  <h3 className={styles.cornerHeading} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FaYoutube style={{ color: '#ef4444' }} /> {websiteData?.videoGalleryTitle || (lang === 'en' ? 'Campus Video Gallery' : 'আমাদের ভিডিও চিত্র')}
                  </h3>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginTop: '12px' }}>
                  {(websiteData?.videoGallery && websiteData.videoGallery.length > 0 ? websiteData.videoGallery : DEFAULT_SAMPLE_VIDEOS)
                    .filter(v => v.url && v.url.trim() !== '')
                    .slice(0, 6)
                    .map((item, i) => {
                      const embedUrl = getYouTubeEmbedUrl(item.url);
                      return (
                        <div key={i} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                          <div style={{ position: 'relative', width: '100%', paddingBottom: '56.25%', background: '#000' }}>
                            <iframe 
                              src={embedUrl} 
                              title={item.title || 'Video'} 
                              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              loading="lazy"
                            />
                          </div>
                          <div style={{ padding: '8px 10px', fontSize: '13px', fontWeight: 600, color: '#1e293b', lineHeight: 1.4, display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <FaYoutube style={{ color: '#ef4444', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={item.title}>
                              {item.title}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* G. Teachers & Staff Directory Section */}
            {(websiteData?.showTeachersSection !== false) && (
              <div id="teachers" className={styles.teachersSectionWrap}>
                <div className={styles.cornerSectionHeader}>
                  <h3 className={styles.cornerHeading}>
                    👨‍🏫 {websiteData?.teachersSectionTitle || (lang === 'en' ? 'Teachers & Staff Directory' : 'আমাদের সম্মানিত শিক্ষক ও কর্মচারী')}
                  </h3>
                  <span className={styles.teacherCountTag}>
                    {lang === 'en' ? `Total: ${effectiveTeachers.length}` : `মোট: ${effectiveTeachers.length.toLocaleString('bn-BD')} জন`}
                  </span>
                </div>

                {websiteData?.teachersSectionSubtitle && (
                  <p className={styles.teachersSectionSub}>
                    {websiteData.teachersSectionSubtitle}
                  </p>
                )}

                {/* 4 Cards Per Row x 2 Rows = 8 Cards */}
                <div className={styles.govtTeachersGrid}>
                  {paginatedTeachers.map((t, idx) => {
                    const isPrincipal = (t.designation || '').includes('প্রধান') || (t.designation || '').toLowerCase().includes('principal');
                    return (
                      <div key={t.id || idx} className={`${styles.govtTeacherCard} ${isPrincipal ? styles.govtTeacherCardPrincipal : ''}`}>
                        <div className={styles.govtTeacherAvatarWrap}>
                          {t.imageUrl ? (
                            <img src={t.imageUrl} alt={t.nameBn || t.nameEn} className={styles.govtTeacherAvatarImg} />
                          ) : (
                            <div className={styles.govtTeacherFallbackAvatar}>
                              <MdSchool />
                            </div>
                          )}
                        </div>

                        <h4 className={styles.govtTeacherName}>
                          {lang === 'en' ? (t.nameEn || t.nameBn) : (t.nameBn || t.nameEn)}
                        </h4>
                        
                        {t.nameEn && t.nameBn && (
                          <div className={styles.govtTeacherNameEn}>
                            {lang === 'en' ? t.nameBn : t.nameEn}
                          </div>
                        )}

                        <div className={`${styles.govtTeacherBadge} ${isPrincipal ? styles.govtTeacherBadgeGold : ''}`}>
                          {t.designation || (lang === 'en' ? 'Faculty Member' : 'শিক্ষক')}
                        </div>

                        {t.education && (
                          <div className={styles.govtTeacherEdu} title={t.education}>
                            🎓 {t.education}
                          </div>
                        )}

                        {websiteData?.showTeacherPhone === true && t.phone && (
                          <a href={`tel:${t.phone}`} className={styles.govtTeacherPhone} title="সরাসরি যোগাযোগ করুন">
                            <MdPhone style={{ fontSize: '11px' }} /> {t.phone}
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className={styles.teacherPagination}>
                    <button 
                      type="button"
                      disabled={teacherPage === 1}
                      onClick={() => setTeacherPage(p => Math.max(1, p - 1))}
                      className={styles.pageBtn}
                    >
                      ◀ {lang === 'en' ? 'Previous' : 'পূর্ববর্তী'}
                    </button>
                    
                    <div className={styles.pageNumbers}>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(num => (
                        <button
                          key={num}
                          type="button"
                          className={`${styles.pageNumBtn} ${teacherPage === num ? styles.pageNumActive : ''}`}
                          onClick={() => setTeacherPage(num)}
                        >
                          {lang === 'en' ? num : num.toLocaleString('bn-BD')}
                        </button>
                      ))}
                    </div>

                    <button 
                      type="button"
                      disabled={teacherPage === totalPages}
                      onClick={() => setTeacherPage(p => Math.min(totalPages, p + 1))}
                      className={styles.pageBtn}
                    >
                      {lang === 'en' ? 'Next' : 'পরবর্তী'} ▶
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>

          {/* ────── RIGHT COLUMN: SIDEBAR (30% WIDTH) ────── */}
          <aside className={styles.govtRightSidebar} id="speeches">

            {/* 1. Chief Adviser / Prime Minister / Education Minister Card (মাননীয় প্রধানমন্ত্রী / প্রধান উপদেষ্টা / শিক্ষা মন্ত্রীর দিকনির্দেশনা ও বাণী) */}
            {chiefAdviser.visible && (
              <div className={styles.sidebarCard}>
                <div className={styles.sidebarCardHeader}>
                  <span>{chiefAdviser.cardTitle || chiefAdviser.title}</span>
                </div>
                <div className={styles.sidebarCardBody} style={{ textAlign: 'center' }}>
                  <div style={{ width: '120px', height: '140px', margin: '0 auto 10px auto', border: '2px solid var(--govt-green)', borderRadius: '4px', overflow: 'hidden', background: '#f1f5f9' }}>
                    <img 
                      src={chiefAdviser.photo} 
                      alt={chiefAdviser.name} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                  </div>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 2px 0', color: '#0f172a' }}>
                    {chiefAdviser.name}
                  </h4>
                  <div style={{ fontSize: '12px', color: '#006a4e', fontWeight: 600 }}>
                    {chiefAdviser.title}
                  </div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '6px' }}>
                    {chiefAdviser.role}
                  </div>
                  {chiefAdviser.speech && (
                    <p style={{ fontSize: '12px', color: '#475569', fontStyle: 'italic', margin: '0 0 6px 0', lineHeight: 1.45 }}>
                      "{chiefAdviser.speech.slice(0, 110)}..."
                    </p>
                  )}
                  {chiefAdviser.fullSpeech && (
                    <button 
                      className={styles.speechReadBtn}
                      style={{ display: 'block', margin: '6px auto 0 auto', fontSize: '11.5px', padding: '5px 12px' }}
                      onClick={() => onOpenMessageModal({
                        title: `${chiefAdviser.cardTitle || chiefAdviser.title}${lang === 'en' ? "'s Message" : 'র দিকনির্দেশনা ও বাণী'}`,
                        name: chiefAdviser.name,
                        role: chiefAdviser.title,
                        photo: chiefAdviser.photo,
                        content: chiefAdviser.fullSpeech
                      })}
                    >
                      {lang === 'en' ? 'Read Full Message ∨' : 'সম্পূর্ণ দিকনির্দেশনা পড়ুন ∨'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 2. Principal / Head Teacher Card (প্রিন্সিপাল / প্রধান শিক্ষকের বাণী) */}
            {principalSpeech.name && (
              <div className={styles.sidebarCard}>
                <div className={styles.sidebarCardHeader}>
                  <span>{principalSpeech.title || (lang === 'en' ? "Principal's Speech" : "প্রধান শিক্ষকের বাণী")}</span>
                </div>
                <div className={styles.sidebarCardBody} style={{ textAlign: 'center' }}>
                  <div style={{ width: '120px', height: '140px', margin: '0 auto 10px auto', border: '2px solid var(--govt-green)', borderRadius: '4px', overflow: 'hidden', background: '#f1f5f9' }}>
                    <img 
                      src={principalSpeech.photo} 
                      alt={principalSpeech.name} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                  </div>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 2px 0', color: '#0f172a' }}>
                    {principalSpeech.name}
                  </h4>
                  <div style={{ fontSize: '12px', color: '#006a4e', fontWeight: 600 }}>
                    {principalSpeech.designation}
                  </div>
                  {principalSpeech.message && (
                    <p style={{ fontSize: '12px', color: '#475569', fontStyle: 'italic', margin: '6px 0 6px 0', lineHeight: 1.45 }}>
                      "{principalSpeech.message.slice(0, 110)}..."
                    </p>
                  )}
                  <button 
                    className={styles.speechReadBtn}
                    style={{ display: 'block', margin: '6px auto 0 auto', fontSize: '11.5px', padding: '5px 12px' }}
                    onClick={() => onOpenMessageModal({
                      title: principalSpeech.title,
                      name: principalSpeech.name,
                      role: principalSpeech.designation,
                      photo: principalSpeech.photo,
                      content: websiteData?.principal?.fullMessage || principalSpeech.message
                    })}
                  >
                    {lang === 'en' ? 'Read Full Message ∨' : 'সম্পূর্ণ বাণী পড়ুন ∨'}
                  </button>
                </div>
              </div>
            )}

            {/* 3. President of Committee Card (সভাপতি / পরিচালনা পর্ষদের বাণী) */}
            {presidentSpeech.name && (
              <div className={styles.sidebarCard}>
                <div className={styles.sidebarCardHeader}>
                  <span>{presidentSpeech.title || (lang === 'en' ? "President's Speech" : "সভাপতির বাণী")}</span>
                </div>
                <div className={styles.sidebarCardBody} style={{ textAlign: 'center' }}>
                  <div style={{ width: '120px', height: '140px', margin: '0 auto 10px auto', border: '2px solid var(--govt-green)', borderRadius: '4px', overflow: 'hidden', background: '#f1f5f9' }}>
                    <img 
                      src={presidentSpeech.photo} 
                      alt={presidentSpeech.name} 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                    />
                  </div>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 2px 0', color: '#0f172a' }}>
                    {presidentSpeech.name}
                  </h4>
                  <div style={{ fontSize: '12px', color: '#006a4e', fontWeight: 600 }}>
                    {presidentSpeech.designation}
                  </div>
                  {presidentSpeech.message && (
                    <p style={{ fontSize: '12px', color: '#475569', fontStyle: 'italic', margin: '6px 0 6px 0', lineHeight: 1.45 }}>
                      "{presidentSpeech.message.slice(0, 110)}..."
                    </p>
                  )}
                  <button 
                    className={styles.speechReadBtn}
                    style={{ display: 'block', margin: '6px auto 0 auto', fontSize: '11.5px', padding: '5px 12px' }}
                    onClick={() => onOpenMessageModal({
                      title: presidentSpeech.title,
                      name: presidentSpeech.name,
                      role: presidentSpeech.designation,
                      photo: presidentSpeech.photo,
                      content: websiteData?.president?.fullMessage || presidentSpeech.message
                    })}
                  >
                    {lang === 'en' ? 'Read Full Message ∨' : 'সম্পূর্ণ বাণী পড়ুন ∨'}
                  </button>
                </div>
              </div>
            )}

            {/* 3. National Anthem Player (জাতীয় সংগীত) */}
            <div className={styles.sidebarCard}>
              <div className={styles.sidebarCardHeader}>
                <span>{lang === 'en' ? '🎵 National Anthem of Bangladesh' : '🎵 জাতীয় সংগীত (National Anthem)'}</span>
              </div>
              <div className={styles.sidebarCardBody}>
                <div className={styles.anthemBox}>
                  <div className={styles.anthemTitle}>"আমার সোনার বাংলা, আমি তোমায় ভালোবাসি"</div>
                  <audio 
                    controls 
                    className={styles.anthemPlayer}
                    preload="metadata"
                  >
                    {websiteData?.nationalAnthemUrl && !websiteData.nationalAnthemUrl.includes('ia800301.us.archive.org') && (
                      <source src={websiteData.nationalAnthemUrl} type="audio/mpeg" />
                    )}
                    <source src="/audio/national_anthem.oga" type="audio/ogg" />
                    <source src="/audio/national_anthem.mp3" type="audio/mpeg" />
                    <source src="/audio/national_anthem_instrumental.oga" type="audio/ogg" />
                    <source src="https://upload.wikimedia.org/wikipedia/commons/9/9c/Amar_Sonar_Bangla_-_from_Millions_singing_national_anthem.oga" type="audio/ogg" />
                    আপনার ব্রাউজারে অডিও প্লেয়ার সাপোর্ট করছে না।
                  </audio>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                    {lang === 'en' ? 'By: Rabindranath Tagore' : 'রচয়িতা: বিশ্বকবি রবীন্দ্রনাথ ঠাকুর'}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Emergency Helplines (জরুরি হটলাইনসমূহ) */}
            <div className={styles.sidebarCard}>
              <div className={styles.sidebarCardHeader} style={{ background: '#da291c' }}>
                <span>{lang === 'en' ? '🚨 Emergency Helplines' : '🚨 জরুরি হটলাইন (Helplines)'}</span>
              </div>
              <div className={styles.sidebarCardBody} style={{ padding: '10px' }}>
                <div className={styles.helplineGrid}>
                  {OFFICIAL_HELPLINES.map((h, i) => (
                    <a 
                      key={i} 
                      href={`tel:${h.tel}`} 
                      className={styles.helplineItem}
                      title={`কল করতে ক্লিক করুন: ${h.number}`}
                    >
                      <div className={styles.helplineNumber} style={{ background: h.bg }}>
                        {h.number}
                      </div>
                      <div>
                        <div className={styles.helplineTitle}>{h.title}</div>
                        <div className={styles.helplineSub}>{h.sub}</div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* 5. Important Govt Links (গুরুত্বপূর্ণ লিংকসমূহ) */}
            <div className={styles.sidebarCard}>
              <div className={styles.sidebarCardHeader}>
                <span>{lang === 'en' ? '🔗 Important Portals' : '🔗 গুরুত্বপূর্ণ লিংক বাতায়ন'}</span>
              </div>
              <div className={styles.sidebarCardBody}>
                <ul className={styles.linkList}>
                  {(websiteData?.footer?.usefulLinks && websiteData.footer.usefulLinks.length > 0 
                    ? websiteData.footer.usefulLinks 
                    : DEFAULT_GOVT_LINKS
                  ).map((link, idx) => (
                    <li key={idx} className={styles.linkItem}>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.linkAnchor}>
                        <span style={{ color: '#006a4e' }}>■</span> {link.title} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 6. Social Media & Helpline Connect */}
            <div className={styles.sidebarCard}>
              <div className={styles.sidebarCardHeader}>
                <span>{lang === 'en' ? '🌐 Social Connect & Support' : '🌐 সামাজিক যোগাযোগ ও সাপোর্ট'}</span>
              </div>
              <div className={styles.sidebarCardBody} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {whatsapp && (
                  <a 
                    href={`https://wa.me/${whatsapp}?text=Hello%20${encodeURIComponent(schoolNameBn)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ background: '#22c55e', color: '#ffffff', padding: '9px 12px', borderRadius: '6px', textDecoration: 'none', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <FaWhatsapp style={{ fontSize: '18px' }} /> WhatsApp এ সরাসরি যোগাযোগ
                  </a>
                )}
                {websiteData?.footer?.social?.facebook && (
                  <a 
                    href={websiteData.footer.social.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ background: '#1877f2', color: '#ffffff', padding: '9px 12px', borderRadius: '6px', textDecoration: 'none', fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <FaFacebookF style={{ fontSize: '16px' }} /> অফিসিয়াল ফেসবুক পেজ
                  </a>
                )}
                {phone && (
                  <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '8px 12px', borderRadius: '6px', fontSize: '12.5px', color: '#334155' }}>
                    📞 অফিস হেল্পলাইন: <strong>{phone}</strong>
                  </div>
                )}
              </div>
            </div>

          </aside>
        </div>
      )}

        {/* ════════ 5.5 CONTACT & GOOGLE MAP SECTION ════════ */}
        <section id="contact" className={styles.govtContactSection}>
          <div className={styles.contactSectionHeader}>
            <div className={styles.contactBadgeWrap}>
              <span className={styles.contactBadge}>
                {lang === 'en' ? 'Contact & Campus Location' : 'যোগাযোগ ও ক্যাম্পাস অবস্থান'}
              </span>
            </div>
            <h2 className={styles.contactTitle}>
              {lang === 'en' ? 'Get In Touch With Us' : 'আমাদের সাথে যোগাযোগ করুন'}
            </h2>
            <p className={styles.contactSubtitle}>
              {lang === 'en' 
                ? 'For admissions, academic queries, or official visits, feel free to visit our campus or contact us via hotline or WhatsApp.'
                : 'ভর্তি, একাডেমিক তথ্য বা যেকোনো প্রয়োজনে সরাসরি আমাদের ক্যাম্পাসে আসুন অথবা হটলাইন ও হোয়াটসঅ্যাপে যোগাযোগ করুন।'}
            </p>
          </div>

          <div className={styles.govtContactGrid}>
            {/* 1. Contact Information Card */}
            <div className={styles.contactDetailsCard}>
              <div>
                <h3 className={styles.contactDetailsTitle}>
                  <MdLocationOn style={{ color: '#006a4e', fontSize: '22px' }} />
                  {lang === 'en' ? 'Campus & Contact Details' : 'ক্যাম্পাস ও যোগাযোগের তথ্য'}
                </h3>

                <div className={styles.contactInfoList}>
                  {/* Address */}
                  <div className={styles.contactInfoItem}>
                    <div className={styles.contactIconCircle}>
                      <MdLocationOn />
                    </div>
                    <div>
                      <div className={styles.contactTextTitle}>
                        {lang === 'en' ? 'Campus Address' : 'ক্যাম্পাস ঠিকানা'}
                      </div>
                      <div className={styles.contactTextVal}>
                        {address || (lang === 'en' ? 'School Campus, Bangladesh' : 'বিদ্যালয় ক্যাম্পাস, বাংলাদেশ')}
                      </div>
                    </div>
                  </div>

                  {/* Hotline / Phone */}
                  {phone && (
                    <div className={styles.contactInfoItem}>
                      <div className={styles.contactIconCircle}>
                        <MdPhone />
                      </div>
                      <div>
                        <div className={styles.contactTextTitle}>
                          {lang === 'en' ? 'Helpline & Phone' : 'হটলাইন ও ফোন নম্বর'}
                        </div>
                        <div className={styles.contactTextVal}>
                          <a href={`tel:${phone}`}>{phone}</a>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* WhatsApp Direct Chat */}
                  {whatsapp && (
                    <div className={styles.contactInfoItem}>
                      <div className={styles.contactIconCircle} style={{ background: '#dcfce7', color: '#16a34a' }}>
                        <FaWhatsapp />
                      </div>
                      <div>
                        <div className={styles.contactTextTitle}>
                          {lang === 'en' ? 'WhatsApp Support' : 'অফিসিয়াল WhatsApp চ্যাট'}
                        </div>
                        <div className={styles.contactTextVal}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span>+{whatsapp}</span>
                            <a 
                              href={`https://wa.me/${whatsapp}?text=Hello%20${encodeURIComponent(schoolNameBn || schoolNameEn || 'School')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.whatsappChatBtn}
                            >
                              <FaWhatsapp /> সরাসরি চ্যাট করুন ↗
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  {email && (
                    <div className={styles.contactInfoItem}>
                      <div className={styles.contactIconCircle}>
                        <MdEmail />
                      </div>
                      <div>
                        <div className={styles.contactTextTitle}>
                          {lang === 'en' ? 'Official Email' : 'অফিসিয়াল ইমেইল'}
                        </div>
                        <div className={styles.contactTextVal}>
                          <a href={`mailto:${email}`}>{email}</a>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* EIIN & Code */}
                  {(effectiveEiin || effectiveSchoolCode) && (
                    <div className={styles.contactInfoItem}>
                      <div className={styles.contactIconCircle}>
                        <MdSchool />
                      </div>
                      <div>
                        <div className={styles.contactTextTitle}>
                          {lang === 'en' ? 'EIIN & School Code' : 'EIIN ও প্রতিষ্ঠান কোড'}
                        </div>
                        <div className={styles.contactTextVal}>
                          {effectiveEiin && <span>EIIN: <strong>{effectiveEiin}</strong></span>}
                          {effectiveEiin && effectiveSchoolCode && <span> • </span>}
                          {effectiveSchoolCode && <span>কোড: <strong>{effectiveSchoolCode}</strong></span>}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Office Hours */}
                  <div className={styles.contactInfoItem}>
                    <div className={styles.contactIconCircle} style={{ background: '#fef3c7', color: '#d97706' }}>
                      <MdCalendarMonth />
                    </div>
                    <div>
                      <div className={styles.contactTextTitle}>
                        {lang === 'en' ? 'Office Timing' : 'অফিস সময়সূচি'}
                      </div>
                      <div className={styles.contactTextVal}>
                        {lang === 'en' 
                          ? 'Saturday - Thursday: 9:00 AM - 4:00 PM (Friday Closed)' 
                          : 'শনিবার - বৃহস্পতিবার: সকাল ৯:০০ টা - বিকাল ৪:০০ টা (শুক্রবার বন্ধ)'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Optional Contact / Inquiry Modal Trigger (Direct WhatsApp & Messenger) */}
              {typeof onOpenContactModal === 'function' && (
                <button
                  type="button"
                  onClick={onOpenContactModal}
                  className={styles.openContactModalBtn}
                >
                  <FaWhatsapp style={{ fontSize: '18px' }} /> {lang === 'en' ? 'Send WhatsApp Message or Inquiry ↗' : 'WhatsApp-এ বার্তা বা অনুসন্ধান পাঠান ↗'}
                </button>
              )}
            </div>

            {/* 2. Interactive Google Maps Card */}
            <div className={styles.contactMapCard}>
              <div className={styles.contactMapHead}>
                <div className={styles.mapTitleWrap}>
                  <h3>
                    <MdLocationOn style={{ color: '#ef4444', fontSize: '22px' }} />
                    {lang === 'en' ? 'Google Map Location' : 'গুগল ম্যাপে প্রতিষ্ঠানের অবস্থান'}
                  </h3>
                  <p>{address || schoolNameBn}</p>
                </div>
                <a 
                  href={mapSearchUrl}
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className={styles.openMapBtn}
                  title="গুগল ম্যাপে সরাসরি দেখুন"
                >
                  {lang === 'en' ? 'Open in Google Maps ↗' : 'বড় ম্যাপে দেখুন ↗'}
                </a>
              </div>

              <div className={styles.mapIframeContainer}>
                <iframe
                  title="School Location Map"
                  src={getGoogleMapEmbedSrc()}
                  className={styles.mapIframe}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ════════ 6. SLEEK DARK 4-COLUMN FOOTER ════════ */}
      <footer className={styles.mainFooter}>
        <div className={styles.footerInner}>
          <div className={styles.footerGrid}>
            
            {/* Col 1: School Branding, Bio, Social */}
            <div className={styles.footerCol}>
              <div className={styles.footerBrandHead}>
                {logoUrl && <img src={logoUrl} alt="Logo" className={styles.footerLogo} />}
                <div>
                  <div className={styles.footerBrandNameBn}>{schoolNameBn}</div>
                  {schoolNameEn && <span className={styles.footerBrandNameEn}>{schoolNameEn}</span>}
                </div>
              </div>
              <p className={styles.footerAboutText}>
                {websiteData?.footer?.aboutText || `${schoolNameBn} একটি অনন্য ও আধুনিক শিক্ষালয়, যেখানে মানসম্মত শিক্ষা ও নৈতিকতার মেলবন্ধন ঘটে।`}
              </p>
              <div className={styles.socialRow}>
                {whatsapp && (
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={styles.socialCircle} title="WhatsApp"><FaWhatsapp /></a>
                )}
                {websiteData?.footer?.social?.facebook && (
                  <a href={websiteData.footer.social.facebook} target="_blank" rel="noopener noreferrer" className={styles.socialCircle} title="Facebook"><FaFacebookF /></a>
                )}
                {websiteData?.footer?.social?.youtube && (
                  <a href={websiteData.footer.social.youtube} target="_blank" rel="noopener noreferrer" className={styles.socialCircle} title="YouTube"><FaYoutube /></a>
                )}
                {websiteData?.footer?.social?.twitter && (
                  <a href={websiteData.footer.social.twitter} target="_blank" rel="noopener noreferrer" className={styles.socialCircle} title="Twitter"><FaTwitter /></a>
                )}
              </div>
            </div>

            {/* Col 2: Useful Links (প্রয়োজনীয় লিংক) */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerColTitle}>প্রয়োজনীয় লিংক</h4>
              <ul className={styles.footerLinkList}>
                {(websiteData?.footer?.usefulLinks && websiteData.footer.usefulLinks.length > 0 
                  ? websiteData.footer.usefulLinks 
                  : DEFAULT_USEFUL_LINKS
                ).map((link, idx) => (
                  <li key={idx}>
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.footerLink}>
                      ✦ {link.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 3: Footer Menu (ফুটার মেনু) */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerColTitle}>ফুটার মেনু</h4>
              <ul className={styles.footerLinkList}>
                {(websiteData?.footer?.quickLinks && websiteData.footer.quickLinks.length > 0 
                  ? websiteData.footer.quickLinks 
                  : DEFAULT_QUICK_LINKS
                ).map((link, idx) => {
                  const resolvedUrl = resolveNavLink(link.url);
                  if (link.url?.startsWith('#')) {
                    return (
                      <li key={idx}>
                        <a 
                          href={resolvedUrl} 
                          className={styles.footerLink}
                          onClick={(e) => {
                            if (link.url === '#admission') {
                              e.preventDefault();
                              if (typeof onOpenAdmission === 'function') onOpenAdmission();
                            }
                          }}
                        >
                          ✦ {link.title}
                        </a>
                      </li>
                    );
                  }
                  if (resolvedUrl.startsWith('/')) {
                    return (
                      <li key={idx}>
                        <Link to={resolvedUrl} className={styles.footerLink}>
                          ✦ {link.title}
                        </Link>
                      </li>
                    );
                  }
                  return (
                    <li key={idx}>
                      <a href={resolvedUrl} target="_blank" rel="noopener noreferrer" className={styles.footerLink}>
                        ✦ {link.title}
                      </a>
                    </li>
                  );
                })}

                {/* Android Mobile App Install Link (No 'PWA' text, clearly identifiable) */}
                <li key="android-app" style={{ marginTop: '8px' }}>
                  <button 
                    type="button"
                    onClick={handleInstallAndroidApp}
                    style={{
                      background: 'rgba(34, 197, 94, 0.12)',
                      border: '1px solid rgba(34, 197, 94, 0.4)',
                      color: '#4ade80',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      width: '100%',
                      justifyContent: 'flex-start'
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(34, 197, 94, 0.22)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(34, 197, 94, 0.12)'; }}
                    title="অ্যান্ড্রয়েড মোবাইল অ্যাপ ফোনে ইনস্টল করুন"
                  >
                    <FaAndroid style={{ fontSize: '18px', color: '#22c55e' }} />
                    <span>অ্যান্ড্রয়েড মোবাইল অ্যাপ ইনস্টল করুন</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Col 4: School Address & Contact (স্কুল পরিচিতি) */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerColTitle}>স্কুল পরিচিতি</h4>
              <div className={styles.footerContactText}>
                {address && <div><strong>ঠিকানা:</strong> {address}</div>}
                {phone && <div><strong>ফোন:</strong> {phone}</div>}
                {email && <div><strong>ইমেইল:</strong> {email}</div>}
                {effectiveEiin && <div><strong>EIIN:</strong> {effectiveEiin}</div>}
                {effectiveSchoolCode && <div><strong>স্কুল কোড:</strong> {effectiveSchoolCode}</div>}
              </div>
            </div>

          </div>

          {/* Footer Bottom Copyright & Tech Credit */}
          <div className={styles.footerBottom}>
            <div>
              {websiteData?.footer?.copyrightText || `© ${new Date().getFullYear()} সকল স্বত্ব সংরক্ষিত।`}
            </div>
            <div>
              {websiteData?.footerCreditUrl || globalData?.footerCreditUrl ? (
                <a 
                  href={websiteData?.footerCreditUrl || globalData?.footerCreditUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  style={{ color: '#38bdf8', textDecoration: 'none' }}
                >
                  পরিচালনায়: <strong>{websiteData?.footerCreditText || globalData?.footerCreditText || 'MahinERP Smart System'}</strong>
                </a>
              ) : (
                <>পরিচালনায়: <strong style={{ color: '#38bdf8' }}>{websiteData?.footerCreditText || globalData?.footerCreditText || 'MahinERP Smart System'}</strong></>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* ════════ FLOATING WHATSAPP BUTTON ════════ */}
      {whatsapp && (
        <a 
          href={`https://wa.me/${whatsapp}?text=Hello%20${encodeURIComponent(schoolNameBn)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.floatingWhatsapp}
          title="WhatsApp এ সরাসরি কথা বলুন"
        >
          <FaWhatsapp />
        </a>
      )}

    </div>
  );
};

export default GovtWebsiteTheme;
