import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { doc, getDoc, setDoc, collection, query, getDocs, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, defaultDb } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { uploadImageSmart } from '../utils/imageUploadHelper';
import { isCustomDomain } from '../utils/domainResolver';
import styles from './WebsiteCmsManager.module.css';
import { 
  MdLanguage, 
  MdSave, 
  MdOpenInNew, 
  MdViewCarousel, 
  MdMessage, 
  MdInfo, 
  MdPhotoLibrary, 
  MdLink, 
  MdAdd, 
  MdDelete, 
  MdCloudUpload,
  MdCheckCircle,
  MdSchool,
  MdPalette,
  MdCampaign,
  MdAssignmentTurnedIn,
  MdPrint,
  MdFilterList,
  MdSearch,
  MdLocationOn,
  MdRefresh,
  MdVisibility,
  MdCheck,
  MdClose,
  MdArticle,
  MdContentCopy,
  MdCode,
  MdTextFields,
  MdGroups,
  MdVideocam,
  MdEmojiEvents,
  MdFileDownload
} from 'react-icons/md';
import { FaYoutube, FaGoogle, FaFacebookSquare, FaTrophy, FaWhatsapp } from 'react-icons/fa';
import { toast } from 'react-hot-toast';
import { 
  DEFAULT_SERVICE_CORNERS, 
  DEFAULT_NATIONAL_ANTHEM_URL, 
  DEFAULT_GOVT_NAV_MENU,
  DEFAULT_SAMPLE_VIDEOS,
  DEFAULT_STATS_COUNTERS,
  DEFAULT_ACHIEVERS,
  DEFAULT_DOWNLOADS,
  DEFAULT_CLUBS,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl 
} from '../utils/govtWebsiteDefaults';

// ════════ HTML/CSS QUICK SNIPPETS FOR CUSTOM PAGES ════════
const SNIPPET_CARD = `<style>
.custom-card {
  background: linear-gradient(135deg, #0f766e 0%, #115e59 100%);
  color: #ffffff;
  padding: 24px;
  border-radius: 12px;
  margin: 16px 0;
  box-shadow: 0 4px 15px rgba(15, 118, 110, 0.2);
}
.custom-card h3 {
  margin: 0 0 10px 0;
  font-size: 22px;
  color: #ffffff;
}
.custom-card p {
  margin: 0;
  font-size: 15px;
  line-height: 1.7;
  color: #ccfbf1;
}
</style>

<div class="custom-card">
  <h3>✨ আধুনিক শিক্ষাব্যবস্থা ও সুযোগ-সুবিধা</h3>
  <p>আমাদের প্রতিষ্ঠানে শিক্ষার্থীদের সার্বিক মেধা বিকাশে রয়েছে সুদক্ষ শিক্ষক ও মাল্টিমিডিয়া ক্লাসরুমের সুব্যবস্থা।</p>
</div>`;

const SNIPPET_GRID = `<style>
.custom-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin: 20px 0;
}
.custom-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 20px;
}
.custom-box h4 {
  margin: 0 0 8px 0;
  color: #0f766e;
  font-size: 18px;
}
.custom-box p {
  margin: 0;
  color: #475569;
  font-size: 14.5px;
  line-height: 1.6;
}
@media (max-width: 768px) {
  .custom-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>

<div class="custom-grid-2">
  <div class="custom-box">
    <h4>🏛️ আমাদের লক্ষ্য</h4>
    <p>জ্ঞানভিত্তিক সমাজ ও নৈতিক শিক্ষায় ভবিষ্যৎ প্রজন্ম গড়ে তোলা।</p>
  </div>
  <div class="custom-box">
    <h4>🎯 আমাদের উদ্দেশ্য</h4>
    <p>প্রতিটি শিক্ষার্থীর অন্তর্নিহিত মেধার সর্বোচ্চ বিকাশ সাধন করা।</p>
  </div>
</div>`;

const SNIPPET_TABLE = `<style>
.custom-table {
  width: 100%;
  border-collapse: collapse;
  margin: 20px 0;
  font-size: 14.5px;
}
.custom-table th {
  background: #0f766e;
  color: #ffffff;
  padding: 12px 14px;
  text-align: left;
  border: 1px solid #0f766e;
}
.custom-table td {
  padding: 11px 14px;
  border: 1px solid #cbd5e1;
  color: #334155;
}
.custom-table tr:nth-child(even) {
  background: #f8fafc;
}
</style>

<table class="custom-table">
  <thead>
    <tr>
      <th>বিষয় / খাত</th>
      <th>সুবিধার বিবরণ</th>
      <th>সময়সূচি / তথ্য</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>কম্পিউটার ল্যাব</strong></td>
      <td>৫০টি আধুনিক কম্পিউটার ও ব্রডব্যান্ড ইন্টারনেট</td>
      <td>সকাল ৯:০০ - বিকাল ৪:০০</td>
    </tr>
    <tr>
      <td><strong>বিজ্ঞানাগার</strong></td>
      <td>পদার্থ, রসায়ন ও জীববিজ্ঞানের আধুনিক যন্ত্রপাতি</td>
      <td>ব্যবহারিক ক্লাস চলাকালীন</td>
    </tr>
  </tbody>
</table>`;

const SNIPPET_ALERT = `<div style="background: #eff6ff; border-left: 5px solid #2563eb; padding: 16px 20px; border-radius: 8px; margin: 20px 0;">
  <h4 style="margin: 0 0 6px 0; color: #1e40af; font-size: 16px;">📌 বিশেষ দ্রষ্টব্য</h4>
  <p style="margin: 0; color: #1e3a8a; font-size: 14.5px; line-height: 1.6;">
    এখানে আপনার প্রতিষ্ঠানের গুরুত্বপূর্ণ নির্দেশনা বা তথ্য লিখুন।
  </p>
</div>`;

const SNIPPET_VIDEO = `<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%; border-radius: 12px; margin: 20px 0; box-shadow: 0 4px 16px rgba(0,0,0,0.12);">
  <iframe 
    src="https://www.youtube.com/embed/YOUR_VIDEO_ID" 
    title="ভিডিও প্লেয়ার" 
    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0;" 
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
    allowfullscreen>
  </iframe>
</div>`;

const DEFAULT_MENU_ITEMS = [
  { title: 'হোম', url: '#home' },
  { title: 'আমাদের কথা', url: '#about' },
  { title: 'নোটিশ বোর্ড', url: '#notices' },
  { title: 'একাডেমিক', url: '#academic' },
  { title: 'ভর্তি আবেদন', url: '#admission' },
  { title: 'গ্যালারি', url: '#gallery' },
  { title: 'যোগাযোগ', url: '#contact' }
];

const DEFAULT_GOVT_MENU_ITEMS = [
  { title: 'প্রচ্ছদ', url: '#home' },
  { title: 'প্রতিষ্ঠানের ইতিহাস', url: '#about' },
  { title: 'শিক্ষকমণ্ডলী', url: '#about' },
  { title: 'অনলাইন এডমিশন', url: '#admission' },
  { title: 'ফটো গ্যালারি', url: '#gallery' },
  { title: 'নোটিশ বোর্ড', url: '#notices' },
  { title: 'একাডেমিক তথ্য', url: '#corners' },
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
  { title: 'শিক্ষক ও শিক্ষার্থী পোর্টাল', url: '/portalerp' },
  { title: 'স্কুল ইআরপি লগইন', url: '/schoolerp' }
];

const DEFAULT_USEFUL_LINKS = [
  { title: 'শিক্ষা মন্ত্রণালয়', url: 'https://moedu.gov.bd' },
  { title: 'মাউশি অধিদপ্তর', url: 'https://dshe.gov.bd' },
  { title: 'শিক্ষা বোর্ড', url: 'https://dhakaeducationboard.gov.bd' },
  { title: 'অনলাইন ফলাফল', url: 'http://www.educationboardresults.gov.bd' }
];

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
    deviceStat1Val: 'ডিজিটাল',
    deviceStat1Lbl: 'স্মার্ট ক্যাম্পাস',
    deviceStat2Val: '১০০%',
    deviceStat2Lbl: 'সাফল্য'
  }
];

const WebsiteCmsManager = () => {
  const navigate = useNavigate();
  const { userProfile, currentUser } = useAuth();

  const isSuperAdmin = userProfile?.role === 'super_admin' || 
    (currentUser?.email && currentUser.email.toLowerCase().includes('mahin.webservice@gmail.com'));

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    userProfile?.schoolId || localStorage.getItem('lastSchoolId') || 'ilham'
  );
  const [availableSchools, setAvailableSchools] = useState([]);
  const schoolId = isSuperAdmin ? selectedSchoolId : (userProfile?.schoolId || selectedSchoolId);

  const [activeTab, setActiveTab] = useState('header'); // 'header', 'slider', 'messages', 'about', 'gallery', 'footer'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState(null);

  // Online Admissions State
  const [admissionsList, setAdmissionsList] = useState([]);
  const [fetchingAdmissions, setFetchingAdmissions] = useState(false);
  const [admissionFilter, setAdmissionFilter] = useState('all'); // all, pending, approved, rejected
  const [admissionSearch, setAdmissionSearch] = useState('');
  const [selectedAdmission, setSelectedAdmission] = useState(null);

  // Sub-Menu and Custom Page State
  const [expandedMenuIdx, setExpandedMenuIdx] = useState(null);
  const [customPageModalOpen, setCustomPageModalOpen] = useState(false);
  const [editingCustomPage, setEditingCustomPage] = useState(null);
  const [savingCustomPage, setSavingCustomPage] = useState(false);
  const [customPageEditorMode, setCustomPageEditorMode] = useState('text'); // 'text' | 'html' | 'preview'
  const [customPageForm, setCustomPageForm] = useState({
    id: '',
    title: '',
    slug: '',
    bannerImage: '',
    content: '',
    published: true
  });

  // Full CMS State
  const [cmsData, setCmsData] = useState({
    schoolNameBn: '',
    schoolNameEn: '',
    nameDisplayMode: 'both', // 'both' | 'bn_only' | 'en_only'
    showGovtSeal: true,
    govtSealUrl: '',
    headerBadgeType: 'text_logo', // 'text_logo' | 'banner' | 'hidden'
    headerBadgeLine1: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
    headerBadgeLine2: 'শিক্ষা মন্ত্রণালয় ও মাউশি অনুমোদিত',
    headerBadgeLine3: 'ডিজিটাল শিক্ষা বাতায়ন',
    headerBadgeLogoUrl: '',
    headerBadgeBannerUrl: '',
    headerBadgeLink: '',
    customPages: [], // Max 15 custom pages
    customDomain: '',
    sloganBn: '',
    sloganEn: '',
    logoUrl: '',
    eiin: '',
    schoolCode: '',
    showEiin: true,
    showSchoolCode: true,
    topPhone: '',
    topEmail: '',
    topAddress: '',
    googleMapEmbedUrl: '',
    whatsappNumber: '',
    websiteTheme: 'govt',
    newsTicker: '২০২৬ শিক্ষাবর্ষে ৬ষ্ঠ থেকে ৯ম শ্রেণিতে অনলাইন ভর্তি চলছে! বিস্তারিত নোটিশ দেখুন।',
    isAdmissionOpen: true,
    admissionSession: '২০২৬ শিক্ষাবর্ষ',
    admissionClosedTitle: 'বর্তমানে অনলাইন ভর্তি আবেদন কার্যক্রম স্থগিত রয়েছে',
    admissionClosedMessage: '২০২৬ শিক্ষাবর্ষের ভর্তি কার্যক্রম শুরু হলে অনলাইনে আবেদন ফরম পূরণ করা যাবে। যেকোনো জরুরি তথ্যের জন্য বিদ্যালয় অফিসে যোগাযোগ করার অথবা নোটিশ বোর্ড লক্ষ্য রাখার অনুরোধ করা হচ্ছে।',
    chiefAdviser: {
      cardTitle: 'মাননীয় প্রধান উপদেষ্টা',
      name: 'ড. মুহাম্মদ ইউনূস',
      title: 'মাননীয় প্রধান উপদেষ্টা',
      role: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
      photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
      speech: 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সুনাগরিক হিসেবে গড়ে তুলতে হবে।',
      fullSpeech: 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সৎ, দেশপ্রেমিক ও দক্ষ নাগরিক হিসেবে গড়ে তোলার লক্ষ্যে সকল শিক্ষক, শিক্ষার্থী ও অভিভাবককে ঐক্যবদ্ধভাবে কাজ করতে হবে।',
      visible: true
    },
    nationalAnthemUrl: DEFAULT_NATIONAL_ANTHEM_URL,
    serviceCorners: DEFAULT_SERVICE_CORNERS,
    androidAppUrl: '',
    showTeachersSection: true,
    showTeacherPhone: false,
    teachersSectionTitle: 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি',
    teachersSectionSubtitle: 'জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর',
    teachersDisplayFilter: 'all', // 'all' | 'teachers_only'
    teachersPerPage: 8,
    header: {
      topbarBg: '#060d1f',
      topbarTextColor: '#cbd5e1',
      headerBg: '#0a2558',
      headerTextColor: '#ffffff',
      menuLinkColor: '#ffffff',
      menuLinkHoverColor: '#38bdf8',
      menuItems: DEFAULT_GOVT_NAV_MENU,
      tickerItems: DEFAULT_TICKER_ITEMS
    },
    slides: DEFAULT_SLIDES,
    principal: {
      title: 'প্রধান শিক্ষকের বাণী',
      name: '',
      designation: 'অধ্যক্ষ / প্রধান শিক্ষক',
      photo: '',
      message: '',
      fullMessage: ''
    },
    president: {
      title: 'সভাপতির বাণী',
      name: '',
      designation: 'সভাপতি, পরিচালনা পর্ষদ',
      photo: '',
      message: '',
      fullMessage: ''
    },
    about: {
      title: 'ঐতিহ্য ও আধুনিকতার মেলবন্ধনে এক আদর্শ বিদ্যাপীঠ',
      description: 'আমাদের বিদ্যালয়টি অত্র অঞ্চলের অন্যতম সেরা বিদ্যাপীঠ...',
      vision: 'একটি সুশিক্ষিত, প্রযুক্তিমনস্ক ও দেশপ্রেমিক আগামী প্রজন্ম গড়ে তোলা।',
      stats: [
        { label: 'মোট শিক্ষার্থী', value: '১২০০+' },
        { label: 'দক্ষ শিক্ষক', value: '৪৫+' },
        { label: 'বোর্ড পাসের হার', value: '১০০%' },
        { label: 'স্মার্ট ক্লাসরুম', value: '২৪+' }
      ]
    },
    milestoneCounters: DEFAULT_STATS_COUNTERS,
    achieversTitle: '🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)',
    achievers: DEFAULT_ACHIEVERS,
    downloadsTitle: '📥 একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার',
    academicDownloads: DEFAULT_DOWNLOADS,
    clubsTitle: '🎯 সহ-শিক্ষা কার্যক্রম ও ক্লাব সমূহ',
    clubs: DEFAULT_CLUBS,
    gallery: [
      { url: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?w=800&auto=format&fit=crop', title: 'বার্ষিক ক্রীড়া প্রতিযোগিতা' },
      { url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop', title: 'স্মার্ট ক্লাসরুম কার্যক্রম' },
      { url: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=800&auto=format&fit=crop', title: 'বিজ্ঞান মেলা ও প্রদর্শনী' }
    ],
    showVideoGallery: false,
    videoGalleryTitle: 'আমাদের ভিডিও চিত্র',
    videoGallerySubtitle: 'বিদ্যালয়ের বিভিন্ন কার্যক্রম, সাংস্কৃতিক অনুষ্ঠান ও স্মৃতিময় মুহূর্তের ভিডিওচিত্র',
    videoGallery: [
      { url: '', title: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা' },
      { url: '', title: 'ডিজিタル স্মার্ট ক্লাসরুম ও বিজ্ঞান উৎসব' },
      { url: '', title: 'জাতীয় দিবস ও বিদায় সংবর্ধনা অনুষ্ঠান' }
    ],
    footer: {
      footerBg: '#071026',
      footerTextColor: '#94a3b8',
      footerHeadingColor: '#ffffff',
      aboutText: 'একটি অনন্য ও আধুনিক শিক্ষালয়, যেখানে মানসম্মত শিক্ষা ও নৈতিকতার মেলবন্ধন ঘটে।',
      quickLinks: DEFAULT_QUICK_LINKS,
      usefulLinks: DEFAULT_USEFUL_LINKS,
      social: {
        facebook: '',
        youtube: '',
        whatsapp: '',
        twitter: ''
      },
      copyrightText: `© ${new Date().getFullYear()} সকল স্বত্ব সংরক্ষিত।`
    },
    seo: {
      title: '',
      description: '',
      keywords: '',
      ogImage: '',
      googleSiteVerification: '',
      googleAnalyticsId: '',
      indexingMode: 'index',
      canonicalUrl: ''
    }
  });

  // Load available schools list for Super Admin
  useEffect(() => {
    if (isSuperAdmin) {
      let isMounted = true;
      (async () => {
        try {
          const snap = await getDocs(collection(defaultDb, 'schools'));
          const list = [];
          snap.forEach(d => {
            const data = d.data();
            list.push({ id: d.id, name: data.schoolNameEn || data.schoolNameBn || d.id });
          });
          if (isMounted) {
            setAvailableSchools(list);
            if (list.length > 0 && !selectedSchoolId) {
              setSelectedSchoolId(list[0].id);
            }
          }
        } catch (e) {
          console.warn("Could not fetch schools for super admin CMS:", e);
        }
      })();
      return () => { isMounted = false; };
    }
  }, [isSuperAdmin]);

  // Fetch Existing Settings
  useEffect(() => {
    if (!schoolId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      try {
        // 1. Fetch Global defaults
        const globalSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        const globalData = globalSnap.exists() ? globalSnap.data() : {};

        // 2. Fetch Website specific
        const webSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'website'));
        const webData = webSnap.exists() ? webSnap.data() : {};
        const webHeader = webData.header || {};
        const webFooter = webData.footer || {};

        // 3. Fetch Root School Doc (Central registry for customDomain, names, etc.)
        let rootData = {};
        try {
          const rootSnap = await getDoc(doc(defaultDb, 'schools', schoolId));
          if (rootSnap.exists()) rootData = rootSnap.data();
        } catch (e) {
          console.warn("Could not fetch root school doc:", e);
        }

        const resolvedCustomDomain = (webData.customDomain || globalData.customDomain || rootData.customDomain || '').trim();

        let loadedCustomPages = Array.isArray(webData.customPages) ? webData.customPages : [];
        if (loadedCustomPages.length === 0) {
          try {
            const cpSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'custom_pages'));
            if (cpSnap.exists() && Array.isArray(cpSnap.data()?.pages)) {
              loadedCustomPages = cpSnap.data().pages;
            }
          } catch (e) {
            console.warn("Could not fetch custom_pages fallback:", e);
          }
        }

        setCmsData(prev => ({
          ...prev,
          customDomain: resolvedCustomDomain,
          schoolNameBn: webData.schoolNameBn || globalData.schoolNameBn || rootData.schoolNameBn || '',
          schoolNameEn: webData.schoolNameEn || globalData.schoolNameEn || rootData.schoolNameEn || '',
          nameDisplayMode: webData.nameDisplayMode || globalData.nameDisplayMode || 'both',
          showGovtSeal: webData.showGovtSeal !== false,
          govtSealUrl: webData.govtSealUrl || '',
          headerBadgeType: webData.headerBadgeType || 'text_logo',
          headerBadgeLine1: webData.headerBadgeLine1 || 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
          headerBadgeLine2: webData.headerBadgeLine2 || 'শিক্ষা মন্ত্রণালয় ও মাউশি অনুমোদিত',
          headerBadgeLine3: webData.headerBadgeLine3 || 'ডিজিটাল শিক্ষা বাতায়ন',
          headerBadgeLogoUrl: webData.headerBadgeLogoUrl || webData.govtSealUrl || '',
          headerBadgeBannerUrl: webData.headerBadgeBannerUrl || webData.badgeBannerUrl || '',
          headerBadgeLink: webData.headerBadgeLink || '',
          customPages: loadedCustomPages.slice(0, 15),
          sloganBn: webData.sloganBn || globalData.sloganBn || '',
          sloganEn: webData.sloganEn || webHeader.sloganEn || globalData.sloganEn || '',
          logoUrl: webData.logoUrl || globalData.logoUrl || '',
          eiin: webData.eiin || webHeader.eiin || globalData.eiin || '',
          schoolCode: webData.schoolCode || webHeader.schoolCode || globalData.schoolCode || '',
          showEiin: (webData.showEiin !== undefined) ? webData.showEiin : (webHeader.showEiin !== undefined ? webHeader.showEiin : true),
          showSchoolCode: (webData.showSchoolCode !== undefined) ? webData.showSchoolCode : (webHeader.showSchoolCode !== undefined ? webHeader.showSchoolCode : true),
          topPhone: webHeader.topPhone || webData.topPhone || globalData.phone || '',
          topEmail: webHeader.topEmail || webData.topEmail || globalData.email || '',
          topAddress: webHeader.topAddress || webData.topAddress || globalData.addressBn || '',
          googleMapEmbedUrl: webData.googleMapEmbedUrl || '',
          whatsappNumber: (webData.whatsappNumber && webData.whatsappNumber !== '01811544992')
            ? webData.whatsappNumber
            : (globalData.whatsappNumber || (webHeader.topPhone || webData.topPhone || globalData.phone || '') || webData.whatsappNumber || ''),
          websiteTheme: 'govt',
          newsTicker: webData.newsTicker || prev.newsTicker,
          isAdmissionOpen: webData.isAdmissionOpen !== false,
          admissionSession: webData.admissionSession || '২০২৬ শিক্ষাবর্ষ',
          admissionClosedTitle: webData.admissionClosedTitle || 'বর্তমানে অনলাইন ভর্তি আবেদন কার্যক্রম স্থগিত রয়েছে',
          admissionClosedMessage: webData.admissionClosedMessage || '২০২৬ শিক্ষাবর্ষের ভর্তি কার্যক্রম শুরু হলে অনলাইনে আবেদন ফরম পূরণ করা যাবে। যেকোনো জরুরি তথ্যের জন্য বিদ্যালয় অফিসে যোগাযোগ করার অথবা নোটিশ বোর্ড লক্ষ্য রাখার অনুরোধ করা হচ্ছে।',
          chiefAdviser: {
            ...prev.chiefAdviser,
            cardTitle: webData.chiefAdviser?.cardTitle || webData.chiefAdviser?.title || prev.chiefAdviser?.cardTitle || 'মাননীয় প্রধান উপদেষ্টা',
            name: webData.chiefAdviser?.name || prev.chiefAdviser?.name || 'ড. মুহাম্মদ ইউনূস',
            title: webData.chiefAdviser?.title || prev.chiefAdviser?.title || 'মাননীয় প্রধান উপদেষ্টা',
            role: webData.chiefAdviser?.role || prev.chiefAdviser?.role || 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
            photo: webData.chiefAdviser?.photo || prev.chiefAdviser?.photo || '',
            speech: webData.chiefAdviser?.speech || prev.chiefAdviser?.speech || '',
            fullSpeech: webData.chiefAdviser?.fullSpeech || prev.chiefAdviser?.fullSpeech || '',
            visible: webData.chiefAdviser?.visible !== false
          },
          nationalAnthemUrl: (webData.nationalAnthemUrl && !webData.nationalAnthemUrl.includes('ia800301.us.archive.org'))
            ? webData.nationalAnthemUrl 
            : DEFAULT_NATIONAL_ANTHEM_URL,
          serviceCorners: (webData.serviceCorners && webData.serviceCorners.length > 0) ? webData.serviceCorners : DEFAULT_SERVICE_CORNERS,
          androidAppUrl: webData.androidAppUrl || '',
          header: {
            topbarBg: webHeader.topbarBg || '#060d1f',
            topbarTextColor: webHeader.topbarTextColor || '#cbd5e1',
            headerBg: webHeader.headerBg || '#0a2558',
            headerTextColor: webHeader.headerTextColor || '#ffffff',
            menuLinkColor: webHeader.menuLinkColor || '#ffffff',
            menuLinkHoverColor: webHeader.menuLinkHoverColor || '#38bdf8',
            menuItems: (webHeader.menuItems && webHeader.menuItems.length > 0)
              ? webHeader.menuItems.map(m => ({ ...m, subItems: Array.isArray(m.subItems) ? m.subItems : [] }))
              : DEFAULT_GOVT_NAV_MENU,
            tickerItems: (webHeader.tickerItems && webHeader.tickerItems.length > 0) 
              ? webHeader.tickerItems 
              : (webData.tickerItems && webData.tickerItems.length > 0)
                ? webData.tickerItems
                : prev.header.tickerItems
          },
          slides: webData.slides && webData.slides.length > 0 ? webData.slides : prev.slides,
          principal: {
            ...prev.principal,
            title: webData.principal?.title || 'প্রধান শিক্ষকের বাণী',
            name: webData.principal?.name || globalData.principalBn || '',
            designation: webData.principal?.designation || 'অধ্যক্ষ / প্রধান শিক্ষক',
            photo: webData.principal?.photo || globalData.principalSign || '',
            message: webData.principal?.message || '',
            fullMessage: webData.principal?.fullMessage || ''
          },
          president: {
            ...prev.president,
            title: webData.president?.title || 'সভাপতির বাণী',
            name: webData.president?.name || '',
            designation: webData.president?.designation || 'সভাপতি, পরিচালনা পর্ষদ',
            photo: webData.president?.photo || '',
            message: webData.president?.message || '',
            fullMessage: webData.president?.fullMessage || ''
          },
          about: {
            ...prev.about,
            ...(webData.about || {})
          },
          milestoneCounters: (Array.isArray(webData.milestoneCounters) && webData.milestoneCounters.length > 0)
            ? webData.milestoneCounters
            : (Array.isArray(webData.statsCounters) && webData.statsCounters.length > 0)
              ? webData.statsCounters
              : DEFAULT_STATS_COUNTERS,
          achieversTitle: webData.achieversTitle || '🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)',
          achievers: (Array.isArray(webData.achievers) && webData.achievers.length > 0)
            ? webData.achievers
            : DEFAULT_ACHIEVERS,
          downloadsTitle: webData.downloadsTitle || '📥 একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার',
          academicDownloads: (Array.isArray(webData.academicDownloads) && webData.academicDownloads.length > 0)
            ? webData.academicDownloads
            : (Array.isArray(webData.downloads) && webData.downloads.length > 0)
              ? webData.downloads
              : DEFAULT_DOWNLOADS,
          clubsTitle: webData.clubsTitle || '🎯 সহ-শিক্ষা কার্যক্রম ও ক্লাব সমূহ',
          clubs: (Array.isArray(webData.clubs) && webData.clubs.length > 0)
            ? webData.clubs
            : DEFAULT_CLUBS,
          gallery: webData.gallery || prev.gallery,
          showVideoGallery: Boolean(webData.showVideoGallery),
          videoGalleryTitle: webData.videoGalleryTitle || prev.videoGalleryTitle || 'আমাদের ভিডিও চিত্র',
          videoGallerySubtitle: webData.videoGallerySubtitle || prev.videoGallerySubtitle || 'বিদ্যালয়ের বিভিন্ন কার্যক্রম, সাংস্কৃতিক অনুষ্ঠান ও স্মৃতিময় মুহূর্তের ভিডিওচিত্র',
          videoGallery: (Array.isArray(webData.videoGallery) && webData.videoGallery.length > 0)
            ? webData.videoGallery
            : prev.videoGallery,
          footer: {
            footerBg: webFooter.footerBg || '#071026',
            footerTextColor: webFooter.footerTextColor || '#94a3b8',
            footerHeadingColor: webFooter.footerHeadingColor || '#ffffff',
            aboutText: webFooter.aboutText || prev.footer.aboutText,
            quickLinks: (webFooter.quickLinks && webFooter.quickLinks.length > 0) ? webFooter.quickLinks : prev.footer.quickLinks,
            usefulLinks: (webFooter.usefulLinks && webFooter.usefulLinks.length > 0) ? webFooter.usefulLinks : prev.footer.usefulLinks,
            social: {
              facebook: webFooter.social?.facebook || '',
              youtube: webFooter.social?.youtube || '',
              whatsapp: webFooter.social?.whatsapp || '',
              twitter: webFooter.social?.twitter || ''
            },
            copyrightText: webFooter.copyrightText || prev.footer.copyrightText
          },
          showTeachersSection: webData.showTeachersSection !== false,
          showTeacherPhone: webData.showTeacherPhone === true,
          teachersSectionTitle: webData.teachersSectionTitle || prev.teachersSectionTitle || 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি',
          teachersSectionSubtitle: webData.teachersSectionSubtitle || prev.teachersSectionSubtitle || 'জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর',
          teachersDisplayFilter: webData.teachersDisplayFilter || prev.teachersDisplayFilter || 'all',
          teachersPerPage: Number(webData.teachersPerPage) || 8,
          seo: {
            ...prev.seo,
            title: webData.seo?.title || '',
            description: webData.seo?.description || '',
            keywords: webData.seo?.keywords || '',
            ogImage: webData.seo?.ogImage || '',
            googleSiteVerification: webData.seo?.googleSiteVerification || '',
            googleAnalyticsId: webData.seo?.googleAnalyticsId || '',
            indexingMode: webData.seo?.indexingMode || 'index',
            canonicalUrl: webData.seo?.canonicalUrl || ''
          }
        }));
      } catch (err) {
        console.error("Error fetching CMS settings:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [schoolId]);

  // Fetch Online Admissions
  const fetchAdmissions = async () => {
    if (!schoolId) return;
    setFetchingAdmissions(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'online_admissions'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setAdmissionsList(list);
    } catch (err) {
      console.error("Error fetching online admissions:", err);
    } finally {
      setFetchingAdmissions(false);
    }
  };

  useEffect(() => {
    if (schoolId) {
      fetchAdmissions();
    }
  }, [schoolId, activeTab]);

  const handleUpdateAdmissionStatus = async (appId, newStatus) => {
    try {
      await updateDoc(doc(db, 'schools', schoolId, 'online_admissions', appId), {
        status: newStatus,
        updatedAt: Date.now()
      });
      setAdmissionsList(prev => prev.map(item => item.id === appId ? { ...item, status: newStatus } : item));
      if (selectedAdmission?.id === appId) {
        setSelectedAdmission(prev => ({ ...prev, status: newStatus }));
      }
      toast.success(`আবেদনের স্ট্যাটাস পরিবর্তিত হয়েছে: ${newStatus === 'approved' ? 'অনুমোদিত' : newStatus === 'rejected' ? 'বাতিল' : 'অপেক্ষমান'}`);
    } catch (e) {
      console.error(e);
      toast.error('স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।');
    }
  };

  const handleDeleteAdmission = async (appId) => {
    if (!window.confirm("আপনি কি নিশ্চিত এই আবেদনটি মুছে ফেলতে চান?")) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'online_admissions', appId));
      setAdmissionsList(prev => prev.filter(item => item.id !== appId));
      if (selectedAdmission?.id === appId) setSelectedAdmission(null);
      toast.success('আবেদন সফলভাবে মুছে ফেলা হয়েছে।');
    } catch (e) {
      console.error(e);
      toast.error('মুছে ফেলতে সমস্যা হয়েছে।');
    }
  };

  const handlePrintAdmissionSlip = (app) => {
    if (!app) return;
    const printWindow = window.open('', '_blank', 'width=880,height=960');
    if (!printWindow) {
      toast.error('পপ-আপ উইন্ডো ব্লক করা রয়েছে। ব্রাউজারে Pop-up allow করুন।');
      return;
    }

    const appliedDateStr = app.appliedAt
      ? (app.appliedAt.toDate ? app.appliedAt.toDate() : new Date(app.appliedAt)).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })
      : (app.createdAt ? new Date(app.createdAt).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }) : 'আজ');

    const html = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8">
        <title>ভর্তি আবেদন স্বীকৃতিপত্র - ${app.trackingId || 'Application'}</title>
        <style>
          @page { size: A4 portrait; margin: 14mm 16mm; }
          * { box-sizing: border-box; }
          body {
            font-family: 'SolaimanLipi', 'Kalpurush', 'Hind Siliguri', 'Segoe UI', Tahoma, sans-serif;
            color: #0f172a;
            margin: 0;
            padding: 10px;
            font-size: 13pt;
            line-height: 1.6;
          }
          .card-border {
            border: 2px solid #0f766e;
            padding: 24px 28px;
            position: relative;
            background: #fff;
          }
          .header {
            text-align: center;
            border-bottom: 2px solid #0f766e;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .school-name {
            font-size: 22pt;
            font-weight: 800;
            color: #0f766e;
            margin: 0;
          }
          .school-sub {
            font-size: 12pt;
            color: #475569;
            margin: 2px 0;
          }
          .school-contact {
            font-size: 10pt;
            color: #64748b;
          }
          .slip-badge {
            display: inline-block;
            font-size: 14pt;
            font-weight: 800;
            background: #f0fdfa;
            color: #0f766e;
            border: 1.5px solid #0f766e;
            padding: 3px 24px;
            border-radius: 4px;
            margin: 12px 0;
          }
          .tracking-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 10px 16px;
            border-radius: 6px;
            margin-bottom: 16px;
            font-size: 11pt;
          }
          .tracking-id {
            font-size: 16pt;
            font-weight: 800;
            color: #0f766e;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          th, td {
            border: 1px solid #cbd5e1;
            padding: 9px 12px;
            text-align: left;
            font-size: 11.5pt;
          }
          th {
            background: #f1f5f9;
            color: #334155;
            width: 32%;
          }
          td {
            color: #0f172a;
          }
          .instructions {
            background: #fefce8;
            border: 1px dashed #ca8a04;
            padding: 12px 16px;
            border-radius: 6px;
            font-size: 10pt;
            color: #713f12;
            margin-top: 16px;
          }
          .sig-row {
            margin-top: 60px;
            display: flex;
            justify-content: space-between;
            text-align: center;
          }
          .sig-block {
            width: 200px;
            border-top: 1px dashed #475569;
            padding-top: 6px;
            font-size: 10pt;
            font-weight: 600;
          }
        </style>
      </head>
      <body>
        <div class="card-border">
          <div class="header">
            ${cmsData.logoUrl ? `<img src="${cmsData.logoUrl}" style="width:65px;height:65px;border-radius:50%;margin-bottom:6px;object-fit:cover;" /><br/>` : ''}
            <h1 class="school-name">${cmsData.schoolNameBn || 'বিদ্যালয়ের নাম'}</h1>
            <div class="school-sub">${cmsData.schoolNameEn || ''}</div>
            <div class="school-contact">
              ${cmsData.eiin ? `EIIN: ${cmsData.eiin} | ` : ''}
              ${cmsData.topAddress || ''} | ফোন: ${cmsData.topPhone || ''}
            </div>
          </div>

          <div style="text-align: center;">
            <span class="slip-badge">অনলাইন ভর্তি আবেদন ফরম / স্বীকৃতিপত্র</span>
          </div>

          <div class="tracking-box">
            <div>
              <strong>আবেদন ট্র্যাকিং নম্বর:</strong>
              <div class="tracking-id">${app.trackingId || 'N/A'}</div>
            </div>
            <div style="text-align: right;">
              <div><strong>আবেদনের তারিখ:</strong> ${appliedDateStr}</div>
              <div><strong>আবেদনের অবস্থা:</strong> ${app.status === 'approved' ? 'অনুমোদিত' : app.status === 'rejected' ? 'বাতিল' : 'অপেক্ষমান (Pending)'}</div>
            </div>
          </div>

          <table>
            <tr>
              <th>শিক্ষার্থীর নাম (বাংলা)</th>
              <td><strong>${app.studentNameBn || ''}</strong></td>
            </tr>
            <tr>
              <th>শিক্ষার্থীর নাম (ইংরেজি)</th>
              <td>${app.studentNameEn || '—'}</td>
            </tr>
            <tr>
              <th>ভর্তি ইচ্ছুক শ্রেণি</th>
              <td><strong style="color: #0f766e;">${app.desiredClass || ''}</strong></td>
            </tr>
            <tr>
              <th>লিঙ্গ</th>
              <td>${app.gender || ''}</td>
            </tr>
            <tr>
              <th>পিতার নাম</th>
              <td>${app.fatherName || '—'}</td>
            </tr>
            <tr>
              <th>মাতার নাম</th>
              <td>${app.motherName || '—'}</td>
            </tr>
            <tr>
              <th>মোবাইল নম্বর</th>
              <td><strong>${app.mobile || ''}</strong></td>
            </tr>
            <tr>
              <th>বিকল্প / অভিভাবক মোবাইল</th>
              <td>${app.guardianMobile || '—'}</td>
            </tr>
            <tr>
              <th>ঠিকানা</th>
              <td>${app.address || '—'}</td>
            </tr>
            <tr>
              <th>পূর্ববর্তী বিদ্যালয়ের নাম</th>
              <td>${app.previousSchool || '—'}</td>
            </tr>
          </table>

          <div class="instructions">
            <strong>নির্দেশনা:</strong> এই স্বীকৃতিপত্রটি প্রিন্ট করে সংরক্ষণ করুন। ভর্তি পরীক্ষার ফলাফল, মৌখিক সাক্ষাৎকার ও চূড়ান্ত ভর্তির সময় প্রয়োজনীয় কাগজপত্রসহ প্রতিষ্ঠানে উপস্থিত হতে হবে।
          </div>

          <div class="sig-row">
            <div class="sig-block">
              অভিভাবকের স্বাক্ষর
            </div>
            <div class="sig-block">
              ভর্তি কমিটির অনুমোদন
            </div>
            <div class="sig-block">
              অধ্যক্ষ / প্রধান শিক্ষক
            </div>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Image Uploader Handler using uploadImageSmart
  const handleImageUpload = async (e, targetPath) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingField(targetPath);
    try {
      const res = await uploadImageSmart(file, {
        schoolId,
        folder: 'website_assets',
        fileName: `${targetPath}_${Date.now()}`
      });

      if (res.success && res.url) {
        toast.success('ছবি আপলোড সফল হয়েছে!');
        // Update nested target path
        if (targetPath === 'logoUrl') {
          setCmsData(prev => ({ ...prev, logoUrl: res.url }));
        } else if (targetPath === 'principalPhoto') {
          setCmsData(prev => ({ ...prev, principal: { ...prev.principal, photo: res.url } }));
        } else if (targetPath === 'presidentPhoto') {
          setCmsData(prev => ({ ...prev, president: { ...prev.president, photo: res.url } }));
        } else if (targetPath === 'chiefAdviserPhoto') {
          setCmsData(prev => ({ ...prev, chiefAdviser: { ...prev.chiefAdviser, photo: res.url } }));
        } else if (targetPath.startsWith('slideBg_')) {
          const slideIdx = parseInt(targetPath.split('_')[1], 10);
          setCmsData(prev => {
            const nextSlides = [...prev.slides];
            nextSlides[slideIdx] = { ...nextSlides[slideIdx], bgImg: res.url };
            return { ...prev, slides: nextSlides };
          });
        } else if (targetPath === 'headerBadgeLogoUrl') {
          setCmsData(prev => ({ ...prev, headerBadgeLogoUrl: res.url }));
        } else if (targetPath === 'headerBadgeBannerUrl') {
          setCmsData(prev => ({ ...prev, headerBadgeBannerUrl: res.url }));
        } else if (targetPath === 'customPageBanner') {
          setCustomPageForm(prev => ({ ...prev, bannerImage: res.url }));
        } else if (targetPath === 'galleryNew') {
          setCmsData(prev => ({
            ...prev,
            gallery: [...prev.gallery, { url: res.url, title: 'নতুন ক্যাম্পাস ছবি' }]
          }));
        } else if (targetPath.startsWith('achieverImg_')) {
          const idx = parseInt(targetPath.split('_')[1], 10);
          setCmsData(prev => {
            const nextAch = [...(prev.achievers || DEFAULT_ACHIEVERS)];
            nextAch[idx] = { ...nextAch[idx], image: res.url };
            return { ...prev, achievers: nextAch };
          });
        } else if (targetPath.startsWith('clubImg_')) {
          const idx = parseInt(targetPath.split('_')[1], 10);
          setCmsData(prev => {
            const nextClubs = [...(prev.clubs || DEFAULT_CLUBS)];
            nextClubs[idx] = { ...nextClubs[idx], image: res.url };
            return { ...prev, clubs: nextClubs };
          });
        } else if (targetPath === 'seoOgImage') {
          setCmsData(prev => ({
            ...prev,
            seo: { ...prev.seo, ogImage: res.url }
          }));
        }
      } else {
        toast.error(res.error || 'ছবি আপলোড ব্যর্থ হয়েছে।');
      }
    } catch (err) {
      console.error("Upload error:", err);
      toast.error('ছবি আপলোডে সমস্যা দেখা দিয়েছে।');
    } finally {
      setUploadingField(null);
    }
  };

// Helper to recursively strip undefined and invalid fields for Firestore
const sanitizeForFirestore = (obj) => {
  if (obj === undefined || obj === null) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter(item => item !== undefined)
      .map(item => sanitizeForFirestore(item));
  }
  const cleaned = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      cleaned[key] = sanitizeForFirestore(val);
    }
  }
  return cleaned;
};

  // Save All Settings
  const handleSaveAll = async () => {
    if (!schoolId) {
      toast.error('স্কুল আইডি সনাক্ত করা যায়নি। অনুগ্রহ করে পুনরায় লগইন করুন।');
      return;
    }
    setSaving(true);
    try {
      const sanitizedCustomPages = (cmsData.customPages || []).slice(0, 15);
      const cleanCustom = (cmsData.customDomain || '').trim().toLowerCase().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      const rawPayload = {
        ...cmsData,
        whatsappNumber: (cmsData.whatsappNumber || '').trim(),
        customDomain: cleanCustom,
        customPages: sanitizedCustomPages,
        headerBadgeType: cmsData.headerBadgeType || 'text_logo',
        headerBadgeLine1: cmsData.headerBadgeLine1 || 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
        headerBadgeLine2: cmsData.headerBadgeLine2 || 'শিক্ষা মন্ত্রণালয় ও মাউশি অনুমোদিত',
        headerBadgeLine3: cmsData.headerBadgeLine3 || 'ডিজিটাল শিক্ষা বাতায়ন',
        headerBadgeLogoUrl: cmsData.headerBadgeLogoUrl || '',
        headerBadgeBannerUrl: cmsData.headerBadgeBannerUrl || '',
        headerBadgeLink: cmsData.headerBadgeLink || '',
        nameDisplayMode: cmsData.nameDisplayMode || 'both',
        showGovtSeal: cmsData.showGovtSeal !== false,
        govtSealUrl: cmsData.govtSealUrl || '',
        nationalAnthemUrl: cmsData.nationalAnthemUrl || DEFAULT_NATIONAL_ANTHEM_URL,
        serviceCorners: cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS,
        androidAppUrl: cmsData.androidAppUrl || '',
        showTeachersSection: cmsData.showTeachersSection !== false,
        showTeacherPhone: Boolean(cmsData.showTeacherPhone),
        teachersSectionTitle: cmsData.teachersSectionTitle || 'আমাদের শিক্ষক ও কর্মচারী পরিচিতি',
        teachersSectionSubtitle: cmsData.teachersSectionSubtitle || 'জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর',
        teachersDisplayFilter: cmsData.teachersDisplayFilter || 'all',
        teachersPerPage: Number(cmsData.teachersPerPage) || 8,
        showVideoGallery: Boolean(cmsData.showVideoGallery),
        videoGalleryTitle: cmsData.videoGalleryTitle || 'আমাদের ভিডিও চিত্র',
        videoGallerySubtitle: cmsData.videoGallerySubtitle || '',
        videoGallery: (cmsData.videoGallery || []).map(v => ({
          url: (v.url || '').trim(),
          title: (v.title || '').trim()
        })),
        milestoneCounters: (cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS).map(c => ({
          id: c.id || '',
          icon: c.icon || '🎓',
          value: c.value || '',
          label: c.label || '',
          desc: c.desc || ''
        })),
        achieversTitle: cmsData.achieversTitle || '🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)',
        achievers: (cmsData.achievers || DEFAULT_ACHIEVERS).map(a => ({
          id: a.id || `ach_${Date.now()}`,
          name: a.name || '',
          nameEn: a.nameEn || '',
          exam: a.exam || '',
          year: a.year || '',
          gpa: a.gpa || '',
          roll: a.roll || '',
          image: a.image || '',
          quote: a.quote || ''
        })),
        downloadsTitle: cmsData.downloadsTitle || '📥 একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার',
        academicDownloads: (cmsData.academicDownloads || DEFAULT_DOWNLOADS).map(d => ({
          id: d.id || `dl_${Date.now()}`,
          title: d.title || '',
          category: d.category || 'Syllabus',
          fileUrl: d.fileUrl || '',
          date: d.date || '',
          fileSize: d.fileSize || ''
        })),
        clubsTitle: cmsData.clubsTitle || '🎯 সহ-শিক্ষা কার্যক্রম ও ক্লাব সমূহ',
        clubs: (cmsData.clubs || DEFAULT_CLUBS).map(cl => ({
          id: cl.id || `club_${Date.now()}`,
          name: cl.name || '',
          category: cl.category || 'Scouts',
          icon: cl.icon || '🏅',
          description: cl.description || '',
          image: cl.image || '',
          badge: cl.badge || ''
        })),
        header: {
          ...cmsData.header,
          schoolNameBn: cmsData.schoolNameBn || '',
          schoolNameEn: cmsData.schoolNameEn || '',
          sloganBn: cmsData.sloganBn || '',
          sloganEn: cmsData.sloganEn || '',
          eiin: cmsData.eiin || '',
          schoolCode: cmsData.schoolCode || '',
          showEiin: cmsData.showEiin !== false,
          showSchoolCode: cmsData.showSchoolCode !== false,
          logoUrl: cmsData.logoUrl || '',
          topPhone: cmsData.topPhone || '',
          topEmail: cmsData.topEmail || '',
          topAddress: cmsData.topAddress || '',
          tickerItems: cmsData.header?.tickerItems || DEFAULT_TICKER_ITEMS
        },
        eiin: cmsData.eiin || '',
        schoolCode: cmsData.schoolCode || '',
        showEiin: cmsData.showEiin !== false,
        showSchoolCode: cmsData.showSchoolCode !== false,
        sloganEn: cmsData.sloganEn || '',
        sloganBn: cmsData.sloganBn || '',
        tickerItems: cmsData.header?.tickerItems || DEFAULT_TICKER_ITEMS,
        seo: {
          title: (cmsData.seo?.title || '').trim(),
          description: (cmsData.seo?.description || '').trim(),
          keywords: (cmsData.seo?.keywords || '').trim(),
          ogImage: (cmsData.seo?.ogImage || '').trim(),
          googleSiteVerification: (cmsData.seo?.googleSiteVerification || '').trim(),
          googleAnalyticsId: (cmsData.seo?.googleAnalyticsId || '').trim(),
          indexingMode: cmsData.seo?.indexingMode || 'index',
          canonicalUrl: (cmsData.seo?.canonicalUrl || '').trim()
        }
      };

      const payload = sanitizeForFirestore(rawPayload);

      // 1. Save to website document
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'website'), payload, { merge: true });

      // 2. Also save to dedicated custom_pages doc for quick standalone queries
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'custom_pages'), {
        pages: sanitizeForFirestore(sanitizedCustomPages),
        updatedAt: new Date().toISOString()
      }, { merge: true });

      // 3. Sync core branding into global settings for ERP consistency
      const globalPayload = sanitizeForFirestore({
        schoolNameBn: cmsData.schoolNameBn || '',
        schoolNameEn: cmsData.schoolNameEn || '',
        nameDisplayMode: cmsData.nameDisplayMode || 'both',
        sloganBn: cmsData.sloganBn || '',
        sloganEn: cmsData.sloganEn || '',
        logoUrl: cmsData.logoUrl || '',
        eiin: cmsData.eiin || '',
        schoolCode: cmsData.schoolCode || '',
        showEiin: cmsData.showEiin !== false,
        showSchoolCode: cmsData.showSchoolCode !== false,
        phone: cmsData.topPhone || '',
        whatsappNumber: (cmsData.whatsappNumber || '').trim(),
        email: cmsData.topEmail || '',
        addressBn: cmsData.topAddress || '',
        websiteTheme: 'govt',
        customDomain: cleanCustom
      });
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'global'), globalPayload, { merge: true });

      // 4. Sync root school doc for domain & branding registry (wrapped safely)
      try {
        const rootSchoolPayload = sanitizeForFirestore({
          schoolNameBn: cmsData.schoolNameBn || '',
          schoolNameEn: cmsData.schoolNameEn || '',
          logoUrl: cmsData.logoUrl || '',
          whatsappNumber: (cmsData.whatsappNumber || '').trim(),
          eiin: cmsData.eiin || '',
          schoolCode: cmsData.schoolCode || '',
          websiteTheme: 'govt',
          customDomain: cleanCustom
        });

        await setDoc(doc(db, 'schools', schoolId), rootSchoolPayload, { merge: true });
        if (defaultDb !== db) {
          try {
            await setDoc(doc(defaultDb, 'schools', schoolId), rootSchoolPayload, { merge: true });
          } catch (e) {
            console.warn("Could not sync to defaultDb root schools collection:", e);
          }
        }
      } catch (rootErr) {
        console.warn("Could not sync root school document (non-critical):", rootErr);
      }

      toast.success('ওয়েবসাইটের সকল তথ্য সফলভাবে সংরক্ষিত হয়েছে!');
    } catch (err) {
      console.error("Error saving CMS data:", err);
      toast.error('তথ্য সংরক্ষণে সমস্যা দেখা দিয়েছে: ' + (err.message || 'অনাকাঙ্ক্ষিত ত্রুটি'));
    } finally {
      setSaving(false);
    }
  };

  // Custom Page Management Helpers (Strict 15-page limit)
  const MAX_CUSTOM_PAGES = 15;

  const handleOpenCreatePage = () => {
    if ((cmsData.customPages?.length || 0) >= MAX_CUSTOM_PAGES) {
      toast.error('সর্বোচ্চ ১৫টির বেশি কাস্টম পেজ যোগ করা সম্ভব নয়। নতুন পেজ তৈরি করতে পূর্বের কোনো পেজ মুছুন।');
      return;
    }
    setEditingCustomPage(null);
    setCustomPageEditorMode('text');
    setCustomPageForm({
      id: `page_${Date.now()}`,
      title: '',
      slug: '',
      bannerImage: '',
      content: '',
      published: true
    });
    setCustomPageModalOpen(true);
  };

  const handleOpenEditPage = (page) => {
    setEditingCustomPage(page);
    const hasHtml = /<[a-z][\s\S]*>/i.test(page.content || '');
    setCustomPageEditorMode(hasHtml ? 'html' : 'text');
    setCustomPageForm({
      id: page.id,
      title: page.title || '',
      slug: page.slug || '',
      bannerImage: page.bannerImage || '',
      content: page.content || '',
      published: page.published !== false
    });
    setCustomPageModalOpen(true);
  };

  const insertCodeSnippet = (snippet) => {
    setCustomPageForm(prev => ({
      ...prev,
      content: prev.content ? `${prev.content}\n\n${snippet}` : snippet
    }));
    toast.success('কোড স্নsnippet যোগ করা হয়েছে!');
  };

  const handleSaveCustomPage = async () => {
    if (!customPageForm.title.trim()) {
      toast.error('পেজের শিরোনাম (Title) লিখুন।');
      return;
    }
    const cleanSlug = (customPageForm.slug || customPageForm.title)
      .trim()
      .toLowerCase()
      .replace(/[^\w\u0980-\u09FF-]+/g, '-')
      .replace(/^-+|-+$/g, '') || `page-${Date.now()}`;

    // Check duplicate slug
    const duplicate = (cmsData.customPages || []).find(
      p => p.slug === cleanSlug && p.id !== customPageForm.id
    );
    if (duplicate) {
      toast.error(`'${cleanSlug}' স্লাগটি ইতোমধ্যে অন্য পেজে ব্যবহৃত হয়েছে। ভিন্ন স্লাগ দিন।`);
      return;
    }

    const updatedPageObj = {
      id: customPageForm.id || `page_${Date.now()}`,
      title: customPageForm.title.trim(),
      slug: cleanSlug,
      bannerImage: customPageForm.bannerImage || '',
      content: customPageForm.content || '',
      published: customPageForm.published,
      updatedAt: new Date().toISOString()
    };

    let updatedList;
    if (editingCustomPage) {
      updatedList = (cmsData.customPages || []).map(p => p.id === editingCustomPage.id ? updatedPageObj : p);
    } else {
      if ((cmsData.customPages?.length || 0) >= MAX_CUSTOM_PAGES) {
        toast.error(`সর্বোচ্চ ${MAX_CUSTOM_PAGES}টির বেশি পেজ যোগ করা যাবে না।`);
        return;
      }
      updatedList = [...(cmsData.customPages || []), { ...updatedPageObj, createdAt: new Date().toISOString() }];
    }

    const sanitizedCustomPages = updatedList.slice(0, MAX_CUSTOM_PAGES);

    setCmsData(prev => ({
      ...prev,
      customPages: sanitizedCustomPages
    }));

    setSavingCustomPage(true);
    try {
      if (schoolId) {
        await setDoc(doc(db, 'schools', schoolId, 'settings', 'website'), {
          customPages: sanitizedCustomPages
        }, { merge: true });

        await setDoc(doc(db, 'schools', schoolId, 'settings', 'custom_pages'), {
          pages: sanitizedCustomPages,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }

      toast.success(editingCustomPage ? '✅ কাস্টম পেজ সফলভাবে ক্লাউডে আপডেট হয়েছে!' : '✅ নতুন কাস্টম পেজ সফলভাবে ক্লাউডে সংরক্ষিত হয়েছে!');
      setCustomPageModalOpen(false);
    } catch (err) {
      console.error("Direct save custom page error:", err);
      toast.error('ক্লাউডে সেভ করতে সমস্যা হয়েছে। নিচে "সকল তথ্য সংরক্ষণ করুন" বাটনে ক্লিক করুন।');
      setCustomPageModalOpen(false);
    } finally {
      setSavingCustomPage(false);
    }
  };

  const handleDeleteCustomPage = async (pageId) => {
    if (!window.confirm('আপনি কি নিশ্চিতভাবে এই পেজটি মুছে ফেলতে চান?')) return;
    const filteredPages = (cmsData.customPages || []).filter(p => p.id !== pageId);
    setCmsData(prev => ({
      ...prev,
      customPages: filteredPages
    }));

    try {
      if (schoolId) {
        await setDoc(doc(db, 'schools', schoolId, 'settings', 'website'), {
          customPages: filteredPages
        }, { merge: true });

        await setDoc(doc(db, 'schools', schoolId, 'settings', 'custom_pages'), {
          pages: filteredPages,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
      toast.success('✅ পেজটি স্থায়ীভাবে মুছে ফেলা হয়েছে!');
    } catch (err) {
      console.error("Direct delete custom page error:", err);
      toast.error('মুছে ফেলার পর ক্লাউডে আপডেট করতে সমস্যা হয়েছে।');
    }
  };

  const handleCopyPageUrl = (slug) => {
    const rawCustom = (cmsData.customDomain || '').trim();
    let baseOrigin = window.location.origin;
    if (rawCustom) {
      const clean = rawCustom.toLowerCase().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      if (clean) baseOrigin = `https://${clean}`;
    }
    const pageUrl = (rawCustom || Boolean(isCustomDomain())) ? `${baseOrigin}/page/${slug}` : `${baseOrigin}/${schoolId}/page/${slug}`;
    navigator.clipboard.writeText(pageUrl);
    toast.success('📋 পেজের পূর্ণাঙ্গ লিংক কপি হয়েছে!');
  };

  const handleAddPageToMenu = (page) => {
    const pageUrl = `/page/${page.slug}`;
    const choice = window.prompt(`'${page.title}' পেজটি কোন মূল মেনুর অধীনে সাব-মেনু হিসেবে যুক্ত করতে চান?\n\n• নতুন প্রধান মেনু হিসেবে যুক্ত করতে লিখুন: new\n• অথবা যেকোনো মেনুর নম্বর লিখুন (১ থেকে ${cmsData.header.menuItems?.length || 0}):`, 'new');
    if (!choice) return;

    if (choice.trim().toLowerCase() === 'new') {
      setCmsData(prev => ({
        ...prev,
        header: {
          ...prev.header,
          menuItems: [
            ...(prev.header.menuItems || []),
            { title: page.title, url: pageUrl, subItems: [] }
          ]
        }
      }));
      toast.success(`'${page.title}' নতুন প্রধান মেনু হিসেবে যুক্ত হয়েছে! সেভ বাটনে ক্লিক করুন।`);
    } else {
      const idx = parseInt(choice, 10) - 1;
      if (!isNaN(idx) && cmsData.header.menuItems && cmsData.header.menuItems[idx]) {
        const nextItems = [...cmsData.header.menuItems];
        const target = nextItems[idx];
        const existingSubs = Array.isArray(target.subItems) ? target.subItems : [];
        target.subItems = [...existingSubs, { title: page.title, url: pageUrl }];
        setCmsData(prev => ({
          ...prev,
          header: { ...prev.header, menuItems: nextItems }
        }));
        toast.success(`'${page.title}' পেজটি '${target.title}' মেনুর সাব-মেনু হিসেবে যুক্ত হয়েছে! সেভ বাটনে ক্লিক করুন।`);
      } else {
        toast.error('সঠিক মেনু নম্বর পাওয়া যায়নি।');
      }
    }
  };

  // Slide Modification Helpers
  const handleAddSlide = () => {
    setCmsData(prev => ({
      ...prev,
      slides: [
        ...prev.slides,
        {
          id: 's_' + Date.now(),
          bgImg: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1600&auto=format&fit=crop',
          tag: 'ডিজিটাল শিক্ষা',
          title: 'নতুন দিগন্তের উন্মোচন',
          highlight: 'স্মার্ট ক্লাসরুম',
          subtitle: 'আধুনিক সুযোগ-সুবিধা সম্বলিত ক্যাম্পাসে আপনার সন্তান গড়ে উঠবে উজ্জ্বল ভবিষ্যতের প্রত্যয়ে।',
          specs: [
            { value: '১০০০+', label: 'শিক্ষার্থী' },
            { value: '৪০+', label: 'শিক্ষক' },
            { value: '১০০%', label: 'সাফল্য' },
            { value: '২০+', label: 'ল্যাব' }
          ],
          pills: ['মাল্টিমিডিয়া ক্লাসরুম', 'কম্পিউটার ল্যাব'],
          btn1Text: 'ভর্তি আবেদন ↗',
          btn1Link: '#admission',
          btn2Text: 'নোটিশ বোর্ড',
          btn2Link: '#notices',
          deviceStat1Val: 'স্মার্ট',
          deviceStat1Lbl: 'ক্যাম্পাস',
          deviceStat2Val: '১০০%',
          deviceStat2Lbl: 'সাফল্য'
        }
      ]
    }));
  };

  const handleDeleteSlide = (idx) => {
    if (cmsData.slides.length <= 1) {
      toast.error('কমপক্ষে ১টি স্লাইড থাকতে হবে।');
      return;
    }
    setCmsData(prev => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== idx)
    }));
  };

  const handleSlideChange = (idx, field, val) => {
    setCmsData(prev => {
      const nextSlides = [...prev.slides];
      nextSlides[idx] = { ...nextSlides[idx], [field]: val };
      return { ...prev, slides: nextSlides };
    });
  };

  const handleSlideSpecChange = (slideIdx, specIdx, field, val) => {
    setCmsData(prev => {
      const nextSlides = [...prev.slides];
      const nextSpecs = [...(nextSlides[slideIdx].specs || [])];
      nextSpecs[specIdx] = { ...nextSpecs[specIdx], [field]: val };
      nextSlides[slideIdx] = { ...nextSlides[slideIdx], specs: nextSpecs };
      return { ...prev, slides: nextSlides };
    });
  };

  // Preview URL - Resolves school custom domain if available, else falls back to school public landing page (/s/:schoolId/home)
  const publicWebsiteUrl = useMemo(() => {
    const rawCustom = (cmsData.customDomain || '').trim();
    if (rawCustom) {
      const clean = rawCustom.toLowerCase().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      if (clean) return `https://${clean}`;
    }
    const currentCustom = isCustomDomain();
    if (currentCustom) {
      return `${window.location.origin}/`;
    }
    return `${window.location.origin}/s/${schoolId}/home`;
  }, [cmsData.customDomain, schoolId]);

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
        তথ্য লোড হচ্ছে...
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* ════════ HEADER BAR ════════ */}
      <div className={styles.headerCard}>
        <div>
          <h1 className={styles.headerTitle}>
            <MdLanguage style={{ fontSize: '28px' }} />
            ওয়েবসাইট নিয়ন্ত্রণ ও CMS ম্যানেজার
          </h1>
          <p className={styles.headerSubtitle}>
            আপনার বিদ্যালয়ের পাবলিক ওয়েবসাইটের স্লাইডার, বাণী, পরিচিতি, ছবি ও ফুটার তথ্য এখান থেকে সহজে পরিবর্তন করুন।
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          {isSuperAdmin && availableSchools.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>🏫 স্কুল পরিবর্তন:</span>
              <select
                value={schoolId}
                onChange={e => {
                  setSelectedSchoolId(e.target.value);
                  localStorage.setItem('lastSchoolId', e.target.value);
                }}
                style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid #94a3b8', fontSize: '13px', fontWeight: 600, color: '#0f172a', background: '#ffffff', cursor: 'pointer' }}
              >
                {availableSchools.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.id})</option>
                ))}
              </select>
            </div>
          )}

          <a 
            href={publicWebsiteUrl} 
            target="_blank" 
            rel="noopener noreferrer" 
            className={styles.previewBtn}
          >
            <MdOpenInNew /> লাইভ ওয়েবসাইট দেখুন
          </a>

          <button 
            className={styles.saveBtnTop}
            onClick={handleSaveAll}
            disabled={saving}
          >
            <MdSave /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'সকল তথ্য সংরক্ষণ করুন'}
          </button>
        </div>
      </div>

      {/* ════════ NAVIGATION TABS ════════ */}
      <div className={styles.tabsNav}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'theme' ? styles.active : ''}`}
          onClick={() => setActiveTab('theme')}
        >
          <MdPalette /> থিম ও লেআউট (Theme Layout)
        </button>
        <button 
          className={`${styles.tabBtn} ${(activeTab === 'header' || activeTab === 'general') ? styles.active : ''}`}
          onClick={() => setActiveTab('header')}
        >
          <MdInfo /> হেডার ও মেনু সেটিং
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'pages' ? styles.active : ''}`}
          onClick={() => setActiveTab('pages')}
        >
          <MdArticle /> 📄 কাস্টম পেজ ({cmsData.customPages?.length || 0}/১৫)
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'slider' ? styles.active : ''}`}
          onClick={() => setActiveTab('slider')}
        >
          <MdViewCarousel /> হিরো স্লাইডার
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'messages' ? styles.active : ''}`}
          onClick={() => setActiveTab('messages')}
        >
          <MdMessage /> বাণী ও বার্তা
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'corners' ? styles.active : ''}`}
          onClick={() => setActiveTab('corners')}
        >
          <MdAssignmentTurnedIn /> 🏛️ সেবা কর্নার ({cmsData.serviceCorners?.length || 6})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'about' ? styles.active : ''}`}
          onClick={() => setActiveTab('about')}
        >
          <MdSchool /> পরিচিতি ও পরিসংখ্যান
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'gallery' ? styles.active : ''}`}
          onClick={() => setActiveTab('gallery')}
        >
          <MdPhotoLibrary /> ফটো গ্যালারি
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'teachers' ? styles.active : ''}`}
          onClick={() => setActiveTab('teachers')}
        >
          <MdGroups /> 👨‍🏫 শিক্ষক ও স্টাফ
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'achievers' ? styles.active : ''}`}
          onClick={() => setActiveTab('achievers')}
        >
          <FaTrophy /> 🏆 কৃতি শিক্ষার্থী ({cmsData.achievers?.length || 0})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'downloads' ? styles.active : ''}`}
          onClick={() => setActiveTab('downloads')}
        >
          <MdFileDownload /> 📥 ডাউনলোড সেন্টার ({cmsData.academicDownloads?.length || 0})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'footer' ? styles.active : ''}`}
          onClick={() => setActiveTab('footer')}
        >
          <MdLink /> ফুটার সেটিং
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'admission' ? styles.active : ''}`}
          onClick={() => setActiveTab('admission')}
        >
          <MdAssignmentTurnedIn /> অনলাইন ভর্তি আবেদন ({admissionsList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'seo' ? styles.active : ''}`}
          onClick={() => setActiveTab('seo')}
        >
          <MdSearch /> 🔍 এসইও সেটিংস (SEO)
        </button>
      </div>

      {/* ════════ TAB CONTENT ════════ */}
      <div className={styles.contentCard}>
        {/* ── TAB 0: THEME & LAYOUT SELECTION ── */}
        {activeTab === 'theme' && (
          <div>
            <h2 className={styles.sectionHeading}>ওয়েবসাইট থিম ও লেআউট (Official Govt Theme)</h2>
            <p className={styles.subCardDesc} style={{ marginBottom: '20px' }}>
              আপনার শিক্ষা প্রতিষ্ঠানের পাবলিক ওয়েবসাইটটি স্থায়ীভাবে বাংলাদেশ জাতীয় তথ্য বাতায়ন স্ট্যান্ডার্ড (BD Govt Standard Portal) অনুযায়ী পরিচালিত হচ্ছে। সিস্টেমের আধুনিক থিম অপশন সম্পূর্ণভাবে অপসারণ করা হয়েছে।
            </p>

            <div style={{ maxWidth: '820px' }}>
              {/* Theme: Bangladesh Govt Standard Web Portal */}
              <div 
                className={`${styles.themeCard} ${styles.themeCardActive}`}
                style={{ borderColor: '#006a4e', boxShadow: '0 4px 20px rgba(0, 106, 78, 0.12)' }}
              >
                <div className={styles.themeCardHeader}>
                  <div>
                    <h3 className={styles.themeTitle} style={{ color: '#006a4e' }}>🏛️ বাংলাদেশ সরকারি বাতায়ন থিম (BD Govt Standard Portal)</h3>
                    <p className={styles.themeDesc}>জাতীয় তথ্য বাতায়ন স্ট্যান্ডার্ড অনুযায়ী সবুজ ও লাল থিম, সিক্স-কর্নার গ্রিড, প্রধান উপদেষ্টার বাণী ও জরুরি হটলাইনসহ অফিসিয়াল লুক। এটি সিস্টেমের একমাত্র ও স্থায়ী থিম।</p>
                  </div>
                  <span className={styles.themeActiveBadge} style={{ background: '#006a4e' }}>✓ সিস্টেমের একমাত্র ও স্থায়ী থিম</span>
                </div>

                <div 
                  className={styles.themePreviewFrame}
                  style={{ background: '#ffffff', color: '#1e293b', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderTop: '4px solid #006a4e', borderRadius: '8px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: '#006a4e', color: '#fff', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🏛️</div>
                      <strong style={{ fontSize: '14px', color: '#006a4e' }}>{cmsData.schoolNameBn || 'আল-হুদা ইসলামিক কিডস একাডেমি'}</strong>
                    </div>
                    <span style={{ fontSize: '10.5px', background: '#fef08a', color: '#713f12', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</span>
                  </div>
                  <div style={{ background: '#006a4e', color: '#fff', padding: '6px 10px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', borderRadius: '4px', margin: '10px 0' }}>
                    <span>🏠 প্রচ্ছদ | পরিচিতি | নোটিশ | একাডেমিক | ফলাফল</span>
                    <span style={{ background: '#da291c', padding: '2px 8px', borderRadius: '3px', fontWeight: 600 }}>পোর্টাল লগইন</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                    <span style={{ fontSize: '10px', background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>🧑‍🎓 শিক্ষার্থী কর্নার</span>
                    <span style={{ fontSize: '10px', background: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>👨‍🏫 শিক্ষক কর্নার</span>
                    <span style={{ fontSize: '10px', background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>🚨 ৩৩৩/৯৯৯ হটলাইন</span>
                  </div>
                </div>

                <ul className={styles.themeFeatures}>
                  <li className={styles.themeFeatureItem}>✓ বাংলাদেশ জাতীয় তথ্য বাতায়ন স্ট্যান্ডার্ড (National Web Portal) অনুযায়ী নির্মিত</li>
                  <li className={styles.themeFeatureItem}>✓ শিক্ষার্থী, শিক্ষক, ডাউনলোড, আইন ও কর্মসম্পাদনসহ সিক্স-কর্নার গ্রিড বক্স</li>
                  <li className={styles.themeFeatureItem}>✓ মাননীয় প্রধান উপদেষ্টা, সভাপতি ও অধ্যক্ষের প্রতিকৃতি ও বাণী সেকশন</li>
                  <li className={styles.themeFeatureItem}>✓ ৩৩৩, ৯৯৯, ১০৯, ১০৬ সহ সকল অফিসিয়াল জরুরি সেবা হটলাইন বাতায়ন</li>
                  <li className={styles.themeFeatureItem}>✓ জাতীয় সংগীত (আমার সোনার বাংলা) অডিও প্লেয়ার ও প্রজ্ঞাপন বাতায়ন</li>
                </ul>

                <div className={styles.themeCardFooter}>
                  <span style={{ fontSize: '13px', color: '#006a4e', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    ✓ স্থায়ীভাবে সক্রিয়
                  </span>

                  <a 
                    href={publicWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.previewBtn}
                    style={{ padding: '8px 16px', fontSize: '13px', borderColor: '#006a4e', color: '#006a4e' }}
                  >
                    <MdOpenInNew /> লাইভ সরকারি বাতায়ন দেখুন
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 1: HEADER & MENU SETTINGS ── */}
        {(activeTab === 'header' || activeTab === 'general') && (
          <div>
            <h2 className={styles.sectionHeading}>হেডার, টপবার ও মেনু কনফিগারেশন</h2>
            
            {/* SubCard 1: Branding & Identity */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdSchool /> বিদ্যালয় পরিচিতি ও ব্র্যান্ডিং</h3>
                  <p className={styles.subCardDesc}>লোগো, বিদ্যালয়ের নাম, স্লোগান ও পরিচিতি নম্বর নির্ধারণ করুন।</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                {/* Logo Upload Box */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>বিদ্যালয়ের লোগো (Header & Circular Logo)</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.logoUrl ? (
                      <img src={cmsData.logoUrl} alt="Logo" className={styles.imagePreview} style={{ borderRadius: '50%', border: '2px solid #0f766e', padding: '2px' }} />
                    ) : (
                      <div className={styles.imagePreview} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' }}>
                        <MdSchool style={{ fontSize: '26px', color: '#94a3b8' }} />
                      </div>
                    )}
                    <div>
                      <label className={styles.uploadBtn}>
                        <MdCloudUpload /> {uploadingField === 'logoUrl' ? 'আপলোড হচ্ছে...' : 'নতুন লোগো আপলোড'}
                        <input 
                          type="file" 
                          accept="image/*" 
                          style={{ display: 'none' }}
                          onChange={e => handleImageUpload(e, 'logoUrl')}
                        />
                      </label>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>ওয়েবসাইটে লোগোটি গোল ফ্রেমের ভেতর চমৎকারভাবে প্রদর্শিত হবে।</div>
                    </div>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>বিদ্যালয়ের নাম (বাংলায়) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.schoolNameBn}
                    onChange={e => setCmsData({ ...cmsData, schoolNameBn: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>বিদ্যালয়ের নাম (ইংরেজিতে)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.schoolNameEn}
                    onChange={e => setCmsData({ ...cmsData, schoolNameEn: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>কাস্টম ডোমেইন (Custom Domain)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="e.g., faruknagarschool.edu.bd"
                    value={cmsData.customDomain || ''}
                    onChange={e => setCmsData({ ...cmsData, customDomain: e.target.value })}
                  />
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                    {cmsData.customDomain ? (
                      <span style={{ color: '#0d9488', fontWeight: 600 }}>🌐 লাইভ লিংক: https://{cmsData.customDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}</span>
                    ) : (
                      <span>কাস্টম ডোমেইন না থাকলে সিস্টেমের ডিফল্ট লিঙ্ক: {window.location.origin}/s/{schoolId}/home</span>
                    )}
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>বিদ্যালয়ের নাম প্রদর্শন মোড (Display Language Mode) *</label>
                  <select
                    className={styles.input}
                    value={cmsData.nameDisplayMode || 'both'}
                    onChange={e => setCmsData({ ...cmsData, nameDisplayMode: e.target.value })}
                  >
                    <option value="both">উভয়ই (বাংলা প্রধান + ইংরেজি সাব-টাইটেল)</option>
                    <option value="bn_only">শুধুমাত্র বাংলা নাম (Only Bangla Name)</option>
                    <option value="en_only">শুধুমাত্র ইংরেজি নাম (Only English Name)</option>
                  </select>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    হেডারে শুধুমাত্র বাংলা বা শুধুমাত্র ইংরেজি অথবা উভয় নাম একসাথে দেখানোর জন্য নির্বাচন করুন।
                  </div>
                </div>

                {/* Right Header Badge & Custom Banner Configuration */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f8fafc', padding: '18px 20px', borderRadius: '12px', border: '1px solid #cbd5e1', marginTop: '12px' }}>
                  <label className={styles.label} style={{ fontSize: '15px', color: '#006a4e', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                    🏛️ হেডারের ডানপাশের ব্যাজ ও তথ্য কর্নার (Right Header Badge & Custom Banner)
                  </label>
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: '4px 0 14px' }}>
                    হেডারের ডানপাশে সরকারি অনুমোদন ব্যাজ, ভর্তি চলছে ছোট ব্যানার বা রজত জয়ন্তী/প্রতিষ্ঠাবার্ষিকী লোগো ও তথ্য প্রদর্শন করুন।
                  </p>

                  <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>প্রদর্শন মোড (Badge Style)</label>
                      <select
                        className={styles.input}
                        value={cmsData.headerBadgeType || 'text_logo'}
                        onChange={e => setCmsData({ ...cmsData, headerBadgeType: e.target.value })}
                      >
                        <option value="text_logo">🏛️ টেক্সট ও সিলমোহর/লোগো ব্যাজ (Text & Logo)</option>
                        <option value="banner">🖼️ কাস্টম গ্রাফিক ব্যানার (ভর্তি চলছে / রজত জয়ন্তী ব্যানার ইত্যাদি)</option>
                        <option value="hidden">🚫 বন্ধ রাখুন (Hide Badge)</option>
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>ক্লিক লিংক (ঐচ্ছিক)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="যেমন: #admission বা নোটিশ লিংক বা ওয়েবসাইট URL"
                        value={cmsData.headerBadgeLink || ''}
                        onChange={e => setCmsData({ ...cmsData, headerBadgeLink: e.target.value })}
                      />
                    </div>
                  </div>

                  {cmsData.headerBadgeType === 'banner' ? (
                    <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px dashed #0f766e' }}>
                      <label className={styles.label}>কাস্টম ব্যানার ইমেজ আপলোড (Custom Banner Image)</label>
                      <div className={styles.imageUploadBox}>
                        {cmsData.headerBadgeBannerUrl ? (
                          <img 
                            src={cmsData.headerBadgeBannerUrl} 
                            alt="Header Banner Preview" 
                            style={{ maxHeight: '65px', maxWidth: '240px', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '6px' }} 
                          />
                        ) : (
                          <div style={{ width: '180px', height: '60px', background: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#64748b' }}>
                            ব্যানার ছবি নেই
                          </div>
                        )}
                        <div>
                          <label className={styles.uploadBtn}>
                            <MdCloudUpload /> {uploadingField === 'headerBadgeBannerUrl' ? 'আপলোড হচ্ছে...' : 'ব্যানার ছবি আপলোড'}
                            <input 
                              type="file" 
                              accept="image/*" 
                              style={{ display: 'none' }}
                              onChange={e => handleImageUpload(e, 'headerBadgeBannerUrl')}
                            />
                          </label>
                          <input 
                            type="text" 
                            className={styles.input}
                            style={{ marginTop: '8px', fontSize: '12px' }}
                            placeholder="অথবা সরাসরি ইমেজ URL পেস্ট করুন"
                            value={cmsData.headerBadgeBannerUrl || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeBannerUrl: e.target.value })}
                          />
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                            প্রস্তাবিত সাইজ: 240px x 65px (যেমন: 'ভর্তি চলছে' বা 'রজত জয়ন্তী' ব্যানার)।
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : cmsData.headerBadgeType !== 'hidden' ? (
                    <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <div className={styles.formGrid}>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>১ম লাইন (শীর্ষ টেক্সট)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="যেমন: গণপ্রজাতন্ত্রী বাংলাদেশ সরকার বা রজত জয়ন্তী উৎসব"
                            value={cmsData.headerBadgeLine1 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine1: e.target.value })}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>২য় লাইন (মধ্যম টেক্সট)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="যেমন: শিক্ষা মন্ত্রণালয় ও মাউশি অনুমোদিত বা ২৫ বছর পূর্তি"
                            value={cmsData.headerBadgeLine2 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine2: e.target.value })}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>৩য় লাইন (নিচের হাইলাইট টেক্সট)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="যেমন: ডিজিটাল শিক্ষা বাতায়ন বা ভর্তি চলছে"
                            value={cmsData.headerBadgeLine3 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine3: e.target.value })}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: '12px' }}>
                        <label className={styles.label}>ব্যাজ লোগো / সিলমোহর ছবি (Badge Logo)</label>
                        <div className={styles.imageUploadBox}>
                          {cmsData.headerBadgeLogoUrl ? (
                            <img 
                              src={cmsData.headerBadgeLogoUrl} 
                              alt="Badge Logo" 
                              style={{ width: '60px', height: '60px', objectFit: 'contain', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '2px' }} 
                            />
                          ) : (
                            <div style={{ width: '60px', height: '60px', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
                              🇧🇩
                            </div>
                          )}
                          <div>
                            <label className={styles.uploadBtn}>
                              <MdCloudUpload /> {uploadingField === 'headerBadgeLogoUrl' ? 'আপলোড হচ্ছে...' : 'লোগো আপলোড'}
                              <input 
                                type="file" 
                                accept="image/*" 
                                style={{ display: 'none' }}
                                onChange={e => handleImageUpload(e, 'headerBadgeLogoUrl')}
                              />
                            </label>
                            <input 
                              type="text" 
                              className={styles.input}
                              style={{ marginTop: '8px', fontSize: '12px' }}
                              placeholder="খালি রাখলে বাংলাদেশ সরকারের অফিসিয়াল মনোগ্রাম স্বয়ংক্রিয়ভাবে দেখাবে"
                              value={cmsData.headerBadgeLogoUrl || ''}
                              onChange={e => setCmsData({ ...cmsData, headerBadgeLogoUrl: e.target.value })}
                            />
                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                              খালি রাখলে বাংলাদেশ সরকারের আসল ভেক্টর মনোগ্রাম প্রদর্শিত হবে। আপনি চাইলে রজত জয়ন্তী বা বিদ্যালয়ের বিশেষ লোগো দিতে পারেন।
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>স্লোগান / ট্যাগলাইন (বাংলায়)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: একটি আধুনিক ইসলামিক শিক্ষা প্রতিষ্ঠান"
                    value={cmsData.sloganBn || ''}
                    onChange={e => setCmsData({ ...cmsData, sloganBn: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    বাংলা ভাষা নির্বাচিত থাকলে হেডারে এই বাংলা স্লোগানটি প্রদর্শিত হবে।
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>স্লোগান / ট্যাগলাইন (ইংরেজিতে - English Slogan)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: An Ideal Modern Educational Institution"
                    value={cmsData.sloganEn || ''}
                    onChange={e => setCmsData({ ...cmsData, sloganEn: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    ইংরেজি ভাষা নির্বাচিত থাকলে হেডারে এই ইংরেজি স্লোগানটি প্রদর্শিত হবে।
                  </div>
                </div>

                {/* EIIN & School Code Header Controls */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f8fafc', padding: '16px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginTop: '8px' }}>
                  <label className={styles.label} style={{ fontSize: '14.5px', color: '#0f766e', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    🏛️ হেডারে EIIN ও স্কুল কোড প্রদর্শন নিয়ন্ত্রণ
                  </label>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 14px' }}>
                    হেডারে ঠিকানার পাশে EIIN নম্বর ও প্রতিষ্ঠান কোড প্রদর্শিত হবে কিনা তা এখান থেকে নির্ধারণ ও পরিবর্তন করতে পারেন।
                  </p>

                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label className={styles.label} style={{ margin: 0 }}>🏛️ EIIN (ইআইআইএন) নম্বর</label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#0f766e', fontWeight: 600 }}>
                          <input 
                            type="checkbox"
                            checked={cmsData.showEiin !== false}
                            onChange={e => setCmsData({ ...cmsData, showEiin: e.target.checked })}
                          />
                          হেডারে দেখান
                        </label>
                      </div>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="যেমন: ১৩৮৯২০"
                        value={cmsData.eiin || ''}
                        onChange={e => setCmsData({ ...cmsData, eiin: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label className={styles.label} style={{ margin: 0 }}>🏷️ স্কুল কোড (School Code)</label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#0f766e', fontWeight: 600 }}>
                          <input 
                            type="checkbox"
                            checked={cmsData.showSchoolCode !== false}
                            onChange={e => setCmsData({ ...cmsData, showSchoolCode: e.target.checked })}
                          />
                          হেডারে দেখান
                        </label>
                      </div>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="যেমন: ৪৫০২"
                        value={cmsData.schoolCode || ''}
                        onChange={e => setCmsData({ ...cmsData, schoolCode: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: '#047857', background: '#ecfdf5', padding: '8px 12px', borderRadius: '6px', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>💡 <b>প্রিভিউ:</b> হেডারে ঠিকানার পাশে 📍 {cmsData.topAddress || 'ঠিকানা'} &nbsp;|&nbsp; {cmsData.showEiin !== false && cmsData.eiin ? `🏛️ EIIN: ${cmsData.eiin}` : ''} {cmsData.showSchoolCode !== false && cmsData.schoolCode ? ` | 🏷️ স্কুল কোড: ${cmsData.schoolCode}` : ''} হিসেবে সুন্দরভাবে ফুটে উঠবে।</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 2: Top Bar Settings & Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> টপ বার কনফিগারেশন ও কালার (Top Bar)</h3>
                  <p className={styles.subCardDesc}>টপবারে প্রদর্শিত ফোন, ইমেইল, পূর্ণ ঠিকানা ও ব্যাকগ্রাউন্ড কালার পরিবর্তন করুন।</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>টপ বার ব্যাকগ্রাউন্ড কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.topbarBg || '#060d1f'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, topbarBg: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.topbarBg || '#060d1f'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, topbarBg: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>টপ বার টেক্সট কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.topbarTextColor || '#cbd5e1'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, topbarTextColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.topbarTextColor || '#cbd5e1'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, topbarTextColor: e.target.value }
                      })}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>টপবার ফোন / মোবাইল নম্বর</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.topPhone}
                    onChange={e => setCmsData({ ...cmsData, topPhone: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>টপবার ইমেইল এড্রেস</label>
                  <input 
                    type="email" 
                    className={styles.input}
                    value={cmsData.topEmail}
                    onChange={e => setCmsData({ ...cmsData, topEmail: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontWeight: 700 }}>
                    <FaWhatsapp style={{ fontSize: '18px' }} /> অফিসিয়াল WhatsApp নম্বর (Floating & Contact) *
                  </label>
                  <input 
                    type="tel" 
                    placeholder="যেমন: 01700123456"
                    className={styles.input}
                    value={cmsData.whatsappNumber || ''}
                    onChange={e => setCmsData({ ...cmsData, whatsappNumber: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#15803d', marginTop: '4px' }}>
                    ওয়েবসাইটের নিচের ভাসমান (Floating) WhatsApp বাটনে ও যোগাযোগ সেকশনে এই নম্বরে সরাসরি চ্যাট শুরু হবে।
                  </div>
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>পূর্ণাঙ্গ ঠিকানা (টপবারে ডানপাশে প্রদর্শিত)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.topAddress}
                    onChange={e => setCmsData({ ...cmsData, topAddress: e.target.value })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>
                    <MdLocationOn style={{ color: '#dc2626', verticalAlign: 'middle', marginRight: '4px' }} />
                    গুগল ম্যাপ এমবেড কোড বা লিংক (ঐচ্ছিক)
                  </label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="খালি রাখলে স্বয়ংক্রিয়ভাবে বিদ্যালয়ের ঠিকানা অনুযায়ী লাইভ গুগল ম্যাপ তৈরি হবে"
                    value={cmsData.googleMapEmbedUrl || ''}
                    onChange={e => setCmsData({ ...cmsData, googleMapEmbedUrl: e.target.value })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    স্কুল ওয়েবসাইটের যোগাযোগ সেকশনে এই গুগল ম্যাপটি সরাসরি প্রদর্শিত হবে। আপনি চাইলে Google Maps Embed লিংক পেস্ট করতে পারেন অথবা খালি রাখলে স্বয়ংক্রিয়ভাবে ঠিকানা অনুযায়ী ম্যাপ তৈরি হবে।
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 3: Header Background & Menu Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> হেডার ও মেনু কালার সেটিংস</h3>
                  <p className={styles.subCardDesc}>হেডারের ব্যাকগ্রাউন্ড কালার এবং মেনু লিংকের সাধারণ ও হোভার কালার নির্বাচন করুন।</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>হেডার ব্যাকগ্রাউন্ড কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.headerBg || '#0a2558'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, headerBg: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.headerBg || '#0a2558'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, headerBg: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>হেডার টাইটেল কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.headerTextColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, headerTextColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.headerTextColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, headerTextColor: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>মেনু লিংক টেক্সট কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.menuLinkColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, menuLinkColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.menuLinkColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, menuLinkColor: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>মেনু লিংক হোভার কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.header.menuLinkHoverColor || '#38bdf8'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, menuLinkHoverColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.header.menuLinkHoverColor || '#38bdf8'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        header: { ...cmsData.header, menuLinkHoverColor: e.target.value }
                      })}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 4: Header Menu Items Manager */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdLink /> হেডার মেনু তালিকা (Navigation Menu)</h3>
                  <p className={styles.subCardDesc}>হেডার মেনুর নাম ও লিংক (#home, #about, #notices, #academic, #admission, #gallery, #contact) কাস্টমাইজ করুন।</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    className={styles.addBtn}
                    style={{ marginTop: 0, padding: '6px 14px', fontSize: '13px' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        header: {
                          ...cmsData.header,
                          menuItems: [
                            ...(cmsData.header.menuItems || []),
                            { title: 'নতুন মেনু', url: '#home' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> নতুন মেনু যোগ করুন
                  </button>
                  <button 
                    type="button" 
                    className={styles.saveBtnTop}
                    style={{ marginTop: 0, padding: '6px 12px', fontSize: '12px', background: '#006a4e' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        header: {
                          ...cmsData.header,
                          menuItems: DEFAULT_GOVT_NAV_MENU
                        }
                      });
                      toast.success('🇧🇩 সরকারি বাতায়ন মেনু (ড্রপডাউন সাব-মেনু সহ) রিসেট করা হয়েছে!');
                    }}
                  >
                    🏛️ সরকারি বাতায়ন মেনু
                  </button>
                  <button 
                    type="button" 
                    className={styles.saveBtnTop}
                    style={{ marginTop: 0, padding: '6px 12px', fontSize: '12px', background: '#0284c7' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        header: {
                          ...cmsData.header,
                          menuItems: DEFAULT_MENU_ITEMS
                        }
                      });
                      toast.success('🌟 আধুনিক মেনু সেট করা হয়েছে!');
                    }}
                  >
                    🌟 আধুনিক মেনু
                  </button>
                  <button 
                    type="button" 
                    className={styles.saveBtnTop}
                    style={{ marginTop: 0, padding: '6px 12px', fontSize: '12px', background: '#64748b' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        header: {
                          ...cmsData.header,
                          menuItems: DEFAULT_GOVT_NAV_MENU
                        }
                      });
                      toast.success('ডিফল্ট মেনু সেট করা হয়েছে!');
                    }}
                  >
                    ডিফল্ট রিসেট
                  </button>
                </div>
              </div>

              <div className={styles.itemList}>
                {(cmsData.header.menuItems || []).map((mItem, mIdx) => {
                  const subCount = mItem.subItems?.length || 0;
                  const isExpanded = expandedMenuIdx === mIdx;
                  return (
                    <div key={mIdx} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', marginBottom: '12px' }}>
                      <div className={styles.menuItemRow} style={{ marginBottom: isExpanded ? '12px' : '0' }}>
                        <span style={{ fontWeight: 700, color: '#0f766e', minWidth: '24px' }}>{mIdx + 1}.</span>
                        <input 
                          type="text" 
                          placeholder="মেনু নাম (যেমন: পরিচিতি)" 
                          className={styles.input}
                          value={mItem.title}
                          onChange={e => {
                            const nextItems = [...cmsData.header.menuItems];
                            nextItems[mIdx] = { ...nextItems[mIdx], title: e.target.value };
                            setCmsData({
                              ...cmsData,
                              header: { ...cmsData.header, menuItems: nextItems }
                            });
                          }}
                        />
                        <input 
                          type="text" 
                          placeholder="লিংক (যেমন: #about, #admission, /page/slug)" 
                          className={styles.input}
                          value={mItem.url}
                          onChange={e => {
                            const nextItems = [...cmsData.header.menuItems];
                            nextItems[mIdx] = { ...nextItems[mIdx], url: e.target.value };
                            setCmsData({
                              ...cmsData,
                              header: { ...cmsData.header, menuItems: nextItems }
                            });
                          }}
                        />
                        <button 
                          type="button"
                          className={styles.addBtn}
                          style={{ marginTop: 0, padding: '7px 12px', fontSize: '12px', background: isExpanded ? '#0f766e' : '#f1f5f9', color: isExpanded ? '#ffffff' : '#334155', border: '1px solid #cbd5e1', whiteSpace: 'nowrap' }}
                          onClick={() => setExpandedMenuIdx(isExpanded ? null : mIdx)}
                          title="এই মেনুর সাব-মেনুসমূহ দেখুন বা এডিট করুন"
                        >
                          {isExpanded ? '▴ বন্ধ করুন' : `▾ সাব-মেনু (${subCount})`}
                        </button>
                        <button 
                          type="button"
                          className={styles.deleteBtn}
                          onClick={() => {
                            setCmsData({
                              ...cmsData,
                              header: {
                                ...cmsData.header,
                                menuItems: cmsData.header.menuItems.filter((_, i) => i !== mIdx)
                              }
                            });
                          }}
                          title="এই মেনুটি মুছুন"
                        >
                          <MdDelete />
                        </button>
                      </div>

                      {/* Sub-Items Accordion Drawer */}
                      {isExpanded && (
                        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '14px', marginTop: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <strong style={{ fontSize: '13px', color: '#0f766e' }}>
                              📂 '{mItem.title || `মেনু ${mIdx + 1}`}' এর ড্রপডাউন সাব-মেনু তালিকা ({subCount}টি)
                            </strong>
                            <button
                              type="button"
                              className={styles.addBtn}
                              style={{ marginTop: 0, padding: '4px 10px', fontSize: '12px' }}
                              onClick={() => {
                                const nextItems = [...cmsData.header.menuItems];
                                const currentSubs = nextItems[mIdx].subItems || [];
                                nextItems[mIdx] = {
                                  ...nextItems[mIdx],
                                  subItems: [...currentSubs, { title: 'নতুন সাব-মেনু', url: '#about' }]
                                };
                                setCmsData({
                                  ...cmsData,
                                  header: { ...cmsData.header, menuItems: nextItems }
                                });
                              }}
                            >
                              <MdAdd /> + সাব-মেনু যোগ করুন
                            </button>
                          </div>

                          {subCount === 0 ? (
                            <div style={{ fontSize: '12.5px', color: '#64748b', fontStyle: 'italic', padding: '6px 0' }}>
                              এই মেনুর অধীনে কোনো সাব-মেনু নেই। উপরের '+ সাব-মেনু যোগ করুন' বাটনে ক্লিক করে ড্রপডাউন লিংক যুক্ত করতে পারেন।
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {(mItem.subItems || []).map((sub, sIdx) => (
                                <div key={sIdx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>•</span>
                                  <input 
                                    type="text" 
                                    placeholder="সাব-মেনু শিরোনাম" 
                                    className={styles.input}
                                    style={{ flex: 1, fontSize: '13px', padding: '6px 10px' }}
                                    value={sub.title}
                                    onChange={e => {
                                      const nextItems = [...cmsData.header.menuItems];
                                      const nextSubs = [...nextItems[mIdx].subItems];
                                      nextSubs[sIdx] = { ...nextSubs[sIdx], title: e.target.value };
                                      nextItems[mIdx] = { ...nextItems[mIdx], subItems: nextSubs };
                                      setCmsData({
                                        ...cmsData,
                                        header: { ...cmsData.header, menuItems: nextItems }
                                      });
                                    }}
                                  />
                                  <input 
                                    type="text" 
                                    placeholder="লিংক (#about, #corners, /page/slug)" 
                                    className={styles.input}
                                    style={{ flex: 1, fontSize: '13px', padding: '6px 10px' }}
                                    value={sub.url}
                                    onChange={e => {
                                      const nextItems = [...cmsData.header.menuItems];
                                      const nextSubs = [...nextItems[mIdx].subItems];
                                      nextSubs[sIdx] = { ...nextSubs[sIdx], url: e.target.value };
                                      nextItems[mIdx] = { ...nextItems[mIdx], subItems: nextSubs };
                                      setCmsData({
                                        ...cmsData,
                                        header: { ...cmsData.header, menuItems: nextItems }
                                      });
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className={styles.deleteBtn}
                                    style={{ padding: '6px 10px' }}
                                    onClick={() => {
                                      const nextItems = [...cmsData.header.menuItems];
                                      nextItems[mIdx] = {
                                        ...nextItems[mIdx],
                                        subItems: nextItems[mIdx].subItems.filter((_, i) => i !== sIdx)
                                      };
                                      setCmsData({
                                        ...cmsData,
                                        header: { ...cmsData.header, menuItems: nextItems }
                                      });
                                    }}
                                  >
                                    <MdDelete />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* SubCard 5: News Ticker Items with Links */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdCampaign /> স্ক্রলিং নোটিশ ও নিউজ টিকার (News Ticker with Links)</h3>
                  <p className={styles.subCardDesc}>হেডারের নিচে স্ক্রল হওয়া ব্রেকিং নোটিশসমূহ যুক্ত করুন। প্রতিটি নোটিশে ক্লিকযোগ্য লিংক দেওয়া যায়।</p>
                </div>
                <button 
                  type="button" 
                  className={styles.addBtn}
                  style={{ marginTop: 0, padding: '6px 14px', fontSize: '13px' }}
                  onClick={() => {
                    setCmsData({
                      ...cmsData,
                      header: {
                        ...cmsData.header,
                        tickerItems: [
                          ...(cmsData.header.tickerItems || []),
                          { text: 'নতুন জরুরী নোটিশ...', link: '#notices' }
                        ]
                      }
                    });
                  }}
                >
                  <MdAdd /> নতুন নোটিশ টিকার যোগ করুন
                </button>
              </div>

              <div className={styles.itemList}>
                {(cmsData.header.tickerItems || []).map((tItem, tIdx) => (
                  <div key={tIdx} className={styles.tickerItemRow}>
                    <input 
                      type="text" 
                      placeholder="নোটিশ / সংবাদের বিবরণ..." 
                      className={styles.input}
                      value={tItem.text}
                      onChange={e => {
                        const nextTickers = [...cmsData.header.tickerItems];
                        nextTickers[tIdx] = { ...nextTickers[tIdx], text: e.target.value };
                        setCmsData({
                          ...cmsData,
                          header: { ...cmsData.header, tickerItems: nextTickers }
                        });
                      }}
                    />
                    <input 
                      type="text" 
                      placeholder="ক্লিকযোগ্য লিংক (যেমন: #admission, #notices, https://...)" 
                      className={styles.input}
                      value={tItem.link}
                      onChange={e => {
                        const nextTickers = [...cmsData.header.tickerItems];
                        nextTickers[tIdx] = { ...nextTickers[tIdx], link: e.target.value };
                        setCmsData({
                          ...cmsData,
                          header: { ...cmsData.header, tickerItems: nextTickers }
                        });
                      }}
                    />
                    <button 
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => {
                        setCmsData({
                          ...cmsData,
                          header: {
                            ...cmsData.header,
                            tickerItems: cmsData.header.tickerItems.filter((_, i) => i !== tIdx)
                          }
                        });
                      }}
                    >
                      <MdDelete />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: CUSTOM PAGES (MAX 10 PAGES) ── */}
        {activeTab === 'pages' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, border: 'none', padding: 0 }}>
                  <MdArticle style={{ color: '#0f766e', fontSize: '24px' }} />
                  কাস্টম পেজসমূহ (Custom Pages)
                </h2>
                <p className={styles.subCardDesc} style={{ marginTop: '4px' }}>
                  আপনার প্রতিষ্ঠানের বিভিন্ন সুবিধা যেমন: কম্পিউটার ল্যাব, বিজ্ঞানাগার, লাইব্রেরি, হোস্টেল সুবিধা, সহশিক্ষা ইত্যাদি নতুন পেজ যোগ করুন।
                </p>
              </div>

              {/* 15 Pages Limit Indicator & Add Button */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ background: (cmsData.customPages?.length || 0) >= 15 ? '#fee2e2' : '#f0fdfa', border: `1px solid ${(cmsData.customPages?.length || 0) >= 15 ? '#fca5a5' : '#99f6e4'}`, padding: '6px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: (cmsData.customPages?.length || 0) >= 15 ? '#b91c1c' : '#0f766e' }}>
                  পেজ কোটা: {cmsData.customPages?.length || 0} / ১৫টি
                </div>

                <button 
                  type="button" 
                  className={styles.addBtn}
                  style={{ 
                    marginTop: 0, 
                    padding: '8px 18px', 
                    fontSize: '13.5px', 
                    opacity: (cmsData.customPages?.length || 0) >= 15 ? 0.5 : 1,
                    cursor: (cmsData.customPages?.length || 0) >= 15 ? 'not-allowed' : 'pointer'
                  }}
                  disabled={(cmsData.customPages?.length || 0) >= 15}
                  onClick={handleOpenCreatePage}
                >
                  <MdAdd /> + নতুন পেজ তৈরি করুন
                </button>
              </div>
            </div>

            {/* Warning when limit reached */}
            {(cmsData.customPages?.length || 0) >= 15 && (
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '12px 18px', borderRadius: '8px', fontSize: '13.5px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '20px' }}>⚠️</span>
                <span>
                  <strong>লিমিট পূর্ণ:</strong> আপনি সর্বোচ্চ ১৫টি পেজ যোগ করার কোটা পূর্ণ করেছেন (১৫/১৫)। নতুন পেজ যোগ করার পূর্বে অপ্রয়োজনীয় পেজ মুছে ফেলুন।
                </span>
              </div>
            )}

            {/* Pages List */}
            {(!cmsData.customPages || cmsData.customPages.length === 0) ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #cbd5e1' }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>📄</div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#334155', margin: '0 0 6px' }}>এখনো কোনো কাস্টম পেজ তৈরি করা হয়নি</h3>
                <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '480px', margin: '0 auto 16px' }}>
                  আপনার বিদ্যালয়ের বিশেষ সুবিধা, ইতিহাস, হোস্টেল বা লাইব্রেরি নিয়ে নতুন পেজ তৈরি করতে উপরের '+ নতুন পেজ তৈরি করুন' বাটনে ক্লিক করুন।
                </p>
                <button 
                  type="button" 
                  className={styles.addBtn}
                  style={{ display: 'inline-flex', padding: '8px 20px' }}
                  onClick={handleOpenCreatePage}
                >
                  <MdAdd /> প্রথম পেজ তৈরি করুন
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '18px' }}>
                {(cmsData.customPages || []).map((page, pIdx) => {
                  return (
                    <div key={page.id || pIdx} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column' }}>
                      {page.bannerImage ? (
                        <div style={{ height: '120px', overflow: 'hidden', position: 'relative' }}>
                          <img src={page.bannerImage} alt={page.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <span style={{ position: 'absolute', top: '10px', right: '10px', background: page.published ? '#059669' : '#64748b', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                            {page.published ? '✓ প্রকাশিত' : 'খসড়া (Draft)'}
                          </span>
                        </div>
                      ) : (
                        <div style={{ height: '70px', background: 'linear-gradient(135deg, #0f766e, #115e59)', color: '#ffffff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '22px' }}>📄</span>
                          <span style={{ background: page.published ? 'rgba(255,255,255,0.2)' : '#64748b', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                            {page.published ? '✓ প্রকাশিত' : 'খসড়া'}
                          </span>
                        </div>
                      )}

                      <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b', margin: '0 0 6px' }}>{page.title}</h3>
                        <div style={{ fontSize: '12px', color: '#64748b', fontFamily: 'monospace', marginBottom: '12px' }}>
                          স্লাগ: <strong>{page.slug}</strong>
                        </div>
                        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 14px', flex: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {page.content ? page.content.substring(0, 120) + '...' : 'কোনো বিবরণ দেওয়া হয়নি।'}
                        </p>

                        <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={styles.addBtn}
                            style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1' }}
                            onClick={() => handleCopyPageUrl(page.slug)}
                            title="পেজ লিংক কপি করুন"
                          >
                            📋 লিংক কপি
                          </button>

                          <button
                            type="button"
                            className={styles.addBtn}
                            style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}
                            onClick={() => handleAddPageToMenu(page)}
                            title="হেডার মেনু বা সাব-মেনুতে যুক্ত করুন"
                          >
                            ➕ মেনুতে যোগ
                          </button>

                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className={styles.addBtn}
                              style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#0f766e', color: '#ffffff' }}
                              onClick={() => handleOpenEditPage(page)}
                            >
                              ✏️ এডিট
                            </button>
                            <button
                              type="button"
                              className={styles.deleteBtn}
                              style={{ padding: '5px 8px' }}
                              onClick={() => handleDeleteCustomPage(page.id)}
                            >
                              <MdDelete />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: HERO SLIDER ── */}
        {activeTab === 'slider' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 className={styles.sectionHeading} style={{ margin: 0 }}>হিরো স্লাইডার কনফিগারেশন</h2>
              <button className={styles.addBtn} onClick={handleAddSlide} style={{ marginTop: 0 }}>
                <MdAdd /> নতুন স্লাইড যোগ করুন
              </button>
            </div>

            <div className={styles.slidesList}>
              {(cmsData.slides || []).map((slide, idx) => (
                <div key={slide.id || idx} className={styles.slideCard}>
                  <div className={styles.slideHeader}>
                    <div className={styles.slideTitle}>স্লাইড #{idx + 1}</div>
                    <button 
                      className={styles.deleteBtn}
                      onClick={() => handleDeleteSlide(idx)}
                    >
                      <MdDelete /> ডিলিট করুন
                    </button>
                  </div>

                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>ট্যাগ / ব্যাজ লেখা (Tag)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.tag || ''}
                        onChange={e => handleSlideChange(idx, 'tag', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>মূল শিরোনাম (Title)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.title || ''}
                        onChange={e => handleSlideChange(idx, 'title', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>হাইলাইটেড শব্দ (Highlight Color)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.highlight || ''}
                        onChange={e => handleSlideChange(idx, 'highlight', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>উপ-শিরোনাম / বর্ণনা (Subtitle)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.subtitle || ''}
                        onChange={e => handleSlideChange(idx, 'subtitle', e.target.value)}
                      />
                    </div>

                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label className={styles.label}>ব্যাকগ্রাউন্ড ছবি (Slider Image)</label>
                      <div className={styles.imageUploadBox}>
                        <img src={slide.bgImg} alt="Slide Preview" className={styles.imagePreview} style={{ width: '100px', height: '60px' }} />
                        <label className={styles.uploadBtn}>
                          <MdCloudUpload /> {uploadingField === `slideBg_${idx}` ? 'আপলোড হচ্ছে...' : 'ছবি পরিবর্তন করুন'}
                          <input 
                            type="file" 
                            accept="image/*" 
                            style={{ display: 'none' }}
                            onChange={e => handleImageUpload(e, `slideBg_${idx}`)}
                          />
                        </label>
                      </div>
                    </div>

                    {/* 4 Specs */}
                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label className={styles.label}>৪টি প্রধান পরিসংখ্যান (Key Specs Counters)</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                        {(slide.specs || DEFAULT_SLIDES[0].specs).map((spec, spIdx) => (
                          <div key={spIdx} style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                            <input 
                              type="text" 
                              placeholder="মান (যেমন ১২০০+)"
                              className={styles.input} 
                              style={{ marginBottom: '6px', fontWeight: 700 }}
                              value={spec.value || ''}
                              onChange={e => handleSlideSpecChange(idx, spIdx, 'value', e.target.value)}
                            />
                            <input 
                              type="text" 
                              placeholder="লেবেল (যেমন শিক্ষার্থী)"
                              className={styles.input}
                              value={spec.label || ''}
                              onChange={e => handleSlideSpecChange(idx, spIdx, 'label', e.target.value)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className={styles.formGroup}>
                      <label className={styles.label}>বাটন ১ লেখা (Button 1 Text)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn1Text || 'ভর্তি আবেদন ↗'}
                        onChange={e => handleSlideChange(idx, 'btn1Text', e.target.value)}
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>বাটন ১ লিঙ্ক (Button 1 Link)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn1Link || '#admission'}
                        onChange={e => handleSlideChange(idx, 'btn1Link', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>বাটন ২ লেখা (Button 2 Text)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn2Text || 'নোটিশ বোর্ড'}
                        onChange={e => handleSlideChange(idx, 'btn2Text', e.target.value)}
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>বাটন ২ লিঙ্ক (Button 2 Link)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn2Link || '#notices'}
                        onChange={e => handleSlideChange(idx, 'btn2Link', e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 3: PRINCIPAL & PRESIDENT MESSAGES ── */}
        {activeTab === 'messages' && (
          <div>
            <h2 className={styles.sectionHeading}>দিকনির্দেশনা ও শুভেচ্ছা বাণী (প্রধান শিক্ষক / সভাপতি / চেয়ারম্যান)</h2>
            
            {/* Principal Box */}
            <div style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', color: '#0f766e' }}>
                ১. প্রধান শিক্ষক / অধ্যক্ষের তথ্য ও বাণী
              </h3>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>বাণীর শিরোনাম / কার্ডের হেডিং</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="ডিফল্ট: প্রধান শিক্ষকের বাণী"
                    value={cmsData.principal.title || ''}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, title: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>নাম *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.principal.name}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, name: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>পদবি</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.principal.designation}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, designation: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>ছবি</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.principal.photo && (
                      <img src={cmsData.principal.photo} alt="Principal" className={styles.imagePreview} />
                    )}
                    <label className={styles.uploadBtn}>
                      <MdCloudUpload /> {uploadingField === 'principalPhoto' ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}
                      <input 
                        type="file" 
                        accept="image/*" 
                        style={{ display: 'none' }}
                        onChange={e => handleImageUpload(e, 'principalPhoto')}
                      />
                    </label>
                  </div>
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সংক্ষিপ্ত বাণী (হোমপেজে কার্ডে প্রদর্শিত হবে)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    value={cmsData.principal.message}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, message: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সম্পূর্ণ বাণী (বিস্তারিত ডায়লগে প্রদর্শিত হবে - HTML সাপোর্ট করে)</label>
                  <textarea 
                    rows="6" 
                    className={styles.textarea}
                    value={cmsData.principal.fullMessage}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, fullMessage: e.target.value } })}
                  />
                </div>
              </div>
            </div>

            {/* President Box */}
            <div style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', color: '#0f766e' }}>
                ২. সভাপতি / চেয়ারম্যান / পরিচালনা পর্ষদের প্রধানের তথ্য ও বাণী
              </h3>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>বাণীর শিরোনাম / কার্ডের হেডিং (যেমন: সভাপতির বাণী, চেয়ারম্যানের বাণী, প্রতিষ্ঠাতার বাণী)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="ডিফল্ট: সভাপতির বাণী"
                    value={cmsData.president.title || ''}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, title: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>নাম</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.president.name}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, name: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>পদবি</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.president.designation}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, designation: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>ছবি</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.president.photo && (
                      <img src={cmsData.president.photo} alt="President" className={styles.imagePreview} />
                    )}
                    <label className={styles.uploadBtn}>
                      <MdCloudUpload /> {uploadingField === 'presidentPhoto' ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}
                      <input 
                        type="file" 
                        accept="image/*" 
                        style={{ display: 'none' }}
                        onChange={e => handleImageUpload(e, 'presidentPhoto')}
                      />
                    </label>
                  </div>
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সংক্ষিপ্ত বাণী (হোমপেজে কার্ডে প্রদর্শিত হবে)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    value={cmsData.president.message}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, message: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সম্পূর্ণ বাণী (বিস্তারিত ডায়লগে প্রদর্শিত হবে - HTML সাপোর্ট করে)</label>
                  <textarea 
                    rows="6" 
                    className={styles.textarea}
                    value={cmsData.president.fullMessage}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, fullMessage: e.target.value } })}
                  />
                </div>
              </div>
            </div>

            {/* Chief Adviser / Leader Box */}
            <div style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', marginTop: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: '#006a4e' }}>
                  ৩. বিশিষ্ট ব্যক্তির তথ্য ও দিকনির্দেশনামূলক বাণী (প্রধান উপদেষ্টা / শিক্ষা মন্ত্রী / রাষ্ট্রপতি - সরকারি থিম)
                </h3>
              </div>

              {/* Visibility Checkbox */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', background: '#ecfdf5', padding: '10px 14px', borderRadius: '8px', border: '1px solid #a7f3d0' }}>
                <input 
                  type="checkbox"
                  id="chiefAdviserVisible"
                  checked={cmsData.chiefAdviser?.visible !== false}
                  onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, visible: e.target.checked } })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="chiefAdviserVisible" style={{ fontSize: '13.5px', fontWeight: 600, color: '#065f46', cursor: 'pointer' }}>
                  সাইডবারে বিশিষ্ট ব্যক্তিত্বের (প্রধান উপদেষ্টা / শিক্ষা মন্ত্রী / রাষ্ট্রপতি) তথ্য ও বাণী কার্ডটি দেখান
                </label>
              </div>

              {/* Quick Presets */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center', background: '#f1f5f9', padding: '10px 14px', borderRadius: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>দ্রুত প্রিসেট লোড:</span>
                <button
                  type="button"
                  style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => {
                    setCmsData({
                      ...cmsData,
                      chiefAdviser: {
                        ...cmsData.chiefAdviser,
                        cardTitle: 'মাননীয় প্রধান উপদেষ্টা',
                        name: 'ড. মুহাম্মদ ইউনূস',
                        title: 'মাননীয় প্রধান উপদেষ্টা',
                        role: 'গণপ্রজাতন্ত্রী বাংলাদেশ সরকার',
                        speech: 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সুনাগরিক হিসেবে গড়ে তুলতে হবে।',
                        fullSpeech: 'একটি বৈষম্যহীন, প্রযুক্তিভিত্তিক ও সমৃদ্ধ নতুন বাংলাদেশ বিনির্মাণে গুণগত শিক্ষার কোনো বিকল্প নেই। প্রতিটি শিক্ষার্থীকে সৎ, দেশপ্রেমিক ও দক্ষ নাগরিক হিসেবে গড়ে তোলার লক্ষ্যে সকল শিক্ষক, শিক্ষার্থী ও অভিভাবককে ঐক্যবদ্ধভাবে কাজ করতে হবে।',
                        photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
                        visible: true
                      }
                    });
                    toast.success('প্রধান উপদেষ্টা প্রিসেট লোড করা হয়েছে!');
                  }}
                >
                  🏛️ প্রধান উপদেষ্টা প্রিসেট
                </button>
                <button
                  type="button"
                  style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => {
                    setCmsData({
                      ...cmsData,
                      chiefAdviser: {
                        ...cmsData.chiefAdviser,
                        cardTitle: 'মাননীয় শিক্ষা উপদেষ্টা',
                        name: 'অধ্যাপক ড. ওয়াহিদউদ্দিন মাহমুদ',
                        title: 'মাননীয় শিক্ষা উপদেষ্টা',
                        role: 'শিক্ষা মন্ত্রণালয় ও পরিকল্পনা মন্ত্রণালয়',
                        speech: 'গুণগত ও যুগোপযোগী শিক্ষার মাধ্যমে আধুনিক ও কর্মমুখী জ্ঞানসম্পন্ন ভবিষ্যৎ প্রজন্ম গড়ে তোলাই আমাদের প্রধান অঙ্গীকার।',
                        fullSpeech: 'গুণগত ও যুগোপযোগী শিক্ষার মাধ্যমে আধুনিক, নৈতিক ও কর্মমুখী জ্ঞানসম্পন্ন ভবিষ্যৎ প্রজন্ম গড়ে তোলাই আমাদের প্রধান অঙ্গীকার। সকল পর্যায়ের শিক্ষা প্রতিষ্ঠানগুলোতে সুষ্ঠু শিক্ষার পরিবেশ ও স্বচ্ছতা বজায় রাখতে হবে।',
                        photo: cmsData.chiefAdviser?.photo || 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
                        visible: true
                      }
                    });
                    toast.success('শিক্ষা উপদেষ্টা / মন্ত্রী প্রিসেট লোড করা হয়েছে!');
                  }}
                >
                  🎓 শিক্ষা উপদেষ্টা / মন্ত্রী প্রিসেট
                </button>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>কার্ডের শীর্ষ শিরোনাম (Header Title) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: মাননীয় শিক্ষা মন্ত্রী অথবা মাননীয় প্রধান উপদেষ্টা"
                    value={cmsData.chiefAdviser?.cardTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, cardTitle: e.target.value } })}
                  />
                  <div style={{ fontSize: '11px', color: '#64748b' }}>কার্ডের উপরে সবুজ ব্যানারে যা লেখা থাকবে।</div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>ব্যক্তির নাম *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: অধ্যাপক ড. ওয়াহিদউদ্দিন মাহমুদ অথবা ড. মুহাম্মদ ইউনূস"
                    value={cmsData.chiefAdviser?.name || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, name: e.target.value } })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>পদবি (Designation) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: মাননীয় শিক্ষা উপদেষ্টা অথবা মাননীয় প্রধান উপদেষ্টা"
                    value={cmsData.chiefAdviser?.title || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, title: e.target.value } })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>মন্ত্রণালয় / সরকার লাইন (Ministry / Role)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: শিক্ষা মন্ত্রণালয়, গণপ্রজাতন্ত্রী বাংলাদেশ সরকার"
                    value={cmsData.chiefAdviser?.role || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, role: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>প্রতিকৃতি / ছবি</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.chiefAdviser?.photo && (
                      <img src={cmsData.chiefAdviser.photo} alt="Leader" className={styles.imagePreview} style={{ width: '80px', height: '95px', objectFit: 'cover' }} />
                    )}
                    <div>
                      <label className={styles.uploadBtn}>
                        <MdCloudUpload /> {uploadingField === 'chiefAdviserPhoto' ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}
                        <input 
                          type="file" 
                          accept="image/*" 
                          style={{ display: 'none' }}
                          onChange={e => handleImageUpload(e, 'chiefAdviserPhoto')}
                        />
                      </label>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="অথবা সরাসরি ইমেজ লিংক (URL) পেস্ট করুন"
                        value={cmsData.chiefAdviser?.photo || ''}
                        onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, photo: e.target.value } })}
                        style={{ marginTop: '8px', fontSize: '12px' }}
                      />
                    </div>
                  </div>
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সংক্ষিপ্ত বাণী (হোমপেজে সাইডবারে প্রদর্শিত হবে)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    placeholder="সাইডবারে প্রদর্শনের জন্য ১-২ লাইনের সংক্ষিপ্ত বক্তব্য"
                    value={cmsData.chiefAdviser?.speech || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, speech: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>সম্পূর্ণ বাণী / দিকনির্দেশনা (বিস্তারিত ডায়লগে প্রদর্শিত হবে)</label>
                  <textarea 
                    rows="5" 
                    className={styles.textarea}
                    placeholder="সম্পূর্ণ দিকনির্দেশনা পড়ুন বাটনে ক্লিক করলে যে বিস্তারিত বক্তব্য প্রদর্শিত হবে"
                    value={cmsData.chiefAdviser?.fullSpeech || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, fullSpeech: e.target.value } })}
                  />
                </div>

                {/* ── National Anthem Configuration ── */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f0fdf4', padding: '18px', borderRadius: '10px', border: '1px solid #bbf7d0', marginTop: '12px' }}>
                  <label className={styles.label} style={{ fontSize: '15px', color: '#006a4e', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    🎵 জাতীয় সংগীত অডিও কনফিগারেশন (National Anthem - সরকারি বাতায়ন থিম)
                  </label>
                  
                  {/* Preset Buttons for Anthem */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <button 
                      type="button" 
                      onClick={() => {
                        setCmsData({ ...cmsData, nationalAnthemUrl: '/audio/national_anthem.oga' });
                        toast.success('সমবেত কণ্ঠ (ভোকাল) অডিও সেট করা হয়েছে!');
                      }}
                      className={styles.saveBtnTop}
                      style={{ whiteSpace: 'nowrap', padding: '6px 12px', fontSize: '12px', background: '#006a4e' }}
                      title="অফিসিয়াল সমবেত কণ্ঠের জাতীয় সংগীত"
                    >
                      🎵 সমবেত কণ্ঠ (ভোকাল - রিকমেন্ডেড)
                    </button>
                    <button 
                      type="button" 
                      onClick={() => {
                        setCmsData({ ...cmsData, nationalAnthemUrl: '/audio/national_anthem_instrumental.oga' });
                        toast.success('বাদ্যযন্ত্র সংস্করণ (ইন্সট্রুমেন্টাল) অডিও সেট করা হয়েছে!');
                      }}
                      className={styles.saveBtnTop}
                      style={{ whiteSpace: 'nowrap', padding: '6px 12px', fontSize: '12px', background: '#0284c7' }}
                      title="বাদ্যযন্ত্র সংস্করণ"
                    >
                      🎷 বাদ্যযন্ত্র সংস্করণ (ইন্সট্রুমেন্টাল)
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', margin: '8px 0' }}>
                    <input 
                      type="text" 
                      className={styles.input}
                      placeholder="/audio/national_anthem.oga অথবা যেকোনো অডিও URL"
                      value={cmsData.nationalAnthemUrl || ''}
                      onChange={e => setCmsData({ ...cmsData, nationalAnthemUrl: e.target.value })}
                    />
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px' }}>
                    হোমপেজে জাতীয় সংগীত প্লেয়ার রয়েছে। উপরের বাটন থেকে যেকোনো একটি অফিসিয়াল অডিও বেছে নিতে পারেন অথবা আপনার পছন্দমতো অডিও ফাইল লিংক দিতে পারেন।
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>লাইভ টেস্ট অডিও প্লেয়ার:</label>
                    <audio 
                      controls 
                      src={cmsData.nationalAnthemUrl || DEFAULT_NATIONAL_ANTHEM_URL} 
                      style={{ width: '100%', height: '36px', marginTop: '6px' }}
                      preload="metadata"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: SERVICE CORNERS ── */}
        {activeTab === 'corners' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ marginBottom: '4px' }}>
                  🏛️ সেবা ও তথ্য কর্নার কনফিগারেশন (Services & Information Grid)
                </h2>
                <p className={styles.subCardDesc}>
                  সরকারি বাতায়ন থিমের ৬টি বক্সের শিরোনাম, আইকন এবং প্রতিটি বক্সের ভেতরের লিংকসমূহ এখান থেকে পরিবর্তন করুন।
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button 
                  type="button"
                  className={styles.addBtn}
                  style={{ marginTop: 0, padding: '8px 16px', background: '#0f766e', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => {
                    if (window.confirm("আপনি কি নিশ্চিত ৬টি কর্নারের তথ্য ডিফল্ট অবস্থায় ফিরিয়ে নিতে চান?")) {
                      setCmsData(prev => ({ ...prev, serviceCorners: DEFAULT_SERVICE_CORNERS }));
                      toast.success("ডিফল্ট সেবা কর্নার রিস্টোর করা হয়েছে। সংরক্ষণ করতে 'সকল তথ্য সংরক্ষণ করুন' বাটনে ক্লিক করুন।");
                    }
                  }}
                >
                  <MdRefresh /> ডিফল্ট কর্নার রিস্টোর করুন
                </button>
                <button 
                  type="button"
                  onClick={handleSaveAll}
                  disabled={saving}
                  style={{ 
                    padding: '8px 18px', 
                    background: 'linear-gradient(135deg, #10b981, #059669)', 
                    color: '#fff', 
                    border: 'none', 
                    borderRadius: '8px', 
                    fontWeight: 700, 
                    cursor: saving ? 'not-allowed' : 'pointer', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '6px',
                    boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                    opacity: saving ? 0.7 : 1
                  }}
                >
                  <MdSave size={18} /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'সকল তথ্য সংরক্ষণ করুন'}
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '20px' }}>
              {(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS).map((corner, cIdx) => (
                <div 
                  key={corner.id || cIdx} 
                  style={{
                    background: '#f8fafc',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                  }}
                >
                  {/* Header: Box #, Icon, Title */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                    <span style={{ fontSize: '11px', background: '#006a4e', color: '#fff', padding: '3px 8px', borderRadius: '4px', fontWeight: 700, flexShrink: 0 }}>
                      বক্স #{cIdx + 1}
                    </span>
                    <input 
                      type="text" 
                      placeholder="আইকন"
                      value={corner.icon || ''}
                      onChange={e => {
                        const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                        nextCorners[cIdx] = { ...nextCorners[cIdx], icon: e.target.value };
                        setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                      }}
                      style={{ width: '50px', padding: '6px', textAlign: 'center', fontSize: '16px', border: '1px solid #cbd5e1', borderRadius: '6px', flexShrink: 0 }}
                      title="ইমোজি বা আইকন"
                    />
                    <input 
                      type="text" 
                      placeholder="বক্স শিরোনাম"
                      value={corner.title || ''}
                      onChange={e => {
                        const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                        nextCorners[cIdx] = { ...nextCorners[cIdx], title: e.target.value };
                        setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                      }}
                      style={{ flex: 1, minWidth: 0, padding: '6px 10px', fontWeight: 700, fontSize: '14px', border: '1px solid #cbd5e1', borderRadius: '6px' }}
                    />
                  </div>

                  {/* Links in this corner */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                        লিংক ও সেবাসমূহ ({corner.items?.length || 0}টি):
                      </label>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>বক্সের ভেতরের বাটনসমূহ</span>
                    </div>

                    {(corner.items || []).map((item, iIdx) => (
                      <div 
                        key={iIdx} 
                        style={{ 
                          background: '#ffffff', 
                          padding: '10px', 
                          borderRadius: '8px', 
                          border: '1px solid #e2e8f0',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                        }}
                      >
                        {/* Row 1: Index, Title, Delete Button (Never cut off!) */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#006a4e', background: '#dcfce7', padding: '2px 6px', borderRadius: '4px', flexShrink: 0 }}>
                            #{iIdx + 1}
                          </span>
                          <input 
                            type="text" 
                            placeholder="সেবার নাম (যেমন: শিক্ষার্থী লগইন)"
                            value={item.title || ''}
                            onChange={e => {
                              const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                              const nextItems = [...(nextCorners[cIdx].items || [])];
                              nextItems[iIdx] = { ...nextItems[iIdx], title: e.target.value };
                              nextCorners[cIdx] = { ...nextCorners[cIdx], items: nextItems };
                              setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                            }}
                            style={{ flex: 1, minWidth: 0, padding: '5px 8px', fontSize: '13px', fontWeight: 600, border: '1px solid #cbd5e1', borderRadius: '5px', color: '#0f172a' }}
                          />
                          <button 
                            type="button"
                            onClick={() => {
                              const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                              const nextItems = (nextCorners[cIdx].items || []).filter((_, idx) => idx !== iIdx);
                              nextCorners[cIdx] = { ...nextCorners[cIdx], items: nextItems };
                              setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                            }}
                            style={{ 
                              flexShrink: 0,
                              background: '#fee2e2', 
                              border: '1px solid #fecaca', 
                              color: '#dc2626', 
                              padding: '5px 8px', 
                              borderRadius: '6px', 
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '15px'
                            }}
                            title="এই লিংকটি মুছে ফেলুন"
                          >
                            <MdDelete />
                          </button>
                        </div>

                        {/* Row 2: Link URL input + Quick Link Preset Dropdown */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input 
                            type="text" 
                            placeholder="লিংক (যেমন /portalerp বা #notices)"
                            value={item.url || ''}
                            onChange={e => {
                              const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                              const nextItems = [...(nextCorners[cIdx].items || [])];
                              nextItems[iIdx] = { ...nextItems[iIdx], url: e.target.value };
                              nextCorners[cIdx] = { ...nextCorners[cIdx], items: nextItems };
                              setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                            }}
                            style={{ flex: 1.4, minWidth: 0, padding: '4px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '5px', fontFamily: 'monospace', background: '#f8fafc', color: '#0f172a' }}
                          />
                          <select 
                            onChange={e => {
                              if (!e.target.value) return;
                              const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                              const nextItems = [...(nextCorners[cIdx].items || [])];
                              nextItems[iIdx] = { ...nextItems[iIdx], url: e.target.value };
                              nextCorners[cIdx] = { ...nextCorners[cIdx], items: nextItems };
                              setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                              e.target.value = '';
                            }}
                            style={{ flex: 1, minWidth: 0, padding: '4px 6px', fontSize: '11px', border: '1px solid #cbd5e1', borderRadius: '5px', background: '#eff6ff', color: '#1e40af', cursor: 'pointer' }}
                            title="রেডিমেড পেজ লিংক নির্বাচন করুন"
                          >
                            <option value="">⚡ কুইক পেজ লিংক...</option>
                            <option value="/page/results">📊 পাবলিক পরীক্ষার ফলাফল (রেজাল্ট পেজ)</option>
                            <option value="/page/downloads">📥 একাডেমিক ডাউনলোড ও সিলেবাস পেজ</option>
                            <option value="/portalerp?tab=student">🎓 শিক্ষার্থী পোর্টাল</option>
                            <option value="/portalerp?tab=teacher">👨‍🏫 শিক্ষক পোর্টাল</option>
                            <option value="/schoolerp">🏫 স্কুল ইআরপি লগইন</option>
                            <option value="#admission">📝 অনলাইন ভর্তি ফরম</option>
                            <option value="#achievers">🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা</option>
                            <option value="#notices">📢 নোটিশ বোর্ড</option>
                            <option value="#about">ℹ️ প্রতিষ্ঠান পরিচিতি</option>
                            <option value="#gallery">🖼️ ফটো গ্যালারি</option>
                            <option value="#teachers">👨‍🏫 শিক্ষক ও স্টাফ তালিকা</option>
                            <option value="#contact">📞 যোগাযোগ ও হেল্পডেস্ক</option>
                          </select>
                        </div>
                      </div>
                    ))}

                    <button 
                      type="button"
                      onClick={() => {
                        const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                        const nextItems = [...(nextCorners[cIdx].items || []), { title: 'নতুন সেবা লিংক', url: '#about' }];
                        nextCorners[cIdx] = { ...nextCorners[cIdx], items: nextItems };
                        setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                      }}
                      style={{
                        marginTop: '4px',
                        padding: '8px 12px',
                        fontSize: '12px',
                        background: '#e0f2fe',
                        color: '#0369a1',
                        border: '1px dashed #7dd3fc',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        fontWeight: 700
                      }}
                    >
                      <MdAdd /> নতুন লিংক যোগ করুন
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Save Bar */}
            <div style={{ marginTop: '24px', padding: '16px 20px', background: '#f1f5f9', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                💡 টিপ: যেকোনো কর্নারের শিরোনাম বা লিংক পরিবর্তনের পর নিচের বাটনে ক্লিক করে ক্লাউডে সেভ করুন।
              </span>
              <button 
                type="button"
                onClick={handleSaveAll}
                disabled={saving}
                style={{ 
                  padding: '10px 24px', 
                  background: 'linear-gradient(135deg, #10b981, #059669)', 
                  color: '#fff', 
                  border: 'none', 
                  borderRadius: '8px', 
                  fontWeight: 700, 
                  fontSize: '14px',
                  cursor: saving ? 'not-allowed' : 'pointer', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '8px',
                  boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                  opacity: saving ? 0.7 : 1
                }}
              >
                <MdSave size={18} /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'সকল তথ্য সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 4: ABOUT US & STATS ── */}
        {activeTab === 'about' && (
          <div>
            <h2 className={styles.sectionHeading}>প্রতিষ্ঠান পরিচিতি ও পরিসংখ্যান</h2>
            <div className={styles.formGrid}>
              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>পরিচিতি শিরোনাম</label>
                <input 
                  type="text" 
                  className={styles.input}
                  value={cmsData.about.title}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, title: e.target.value } })}
                />
              </div>

              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>বিদ্যালয়ের মূল পরিচিতি ও ইতিহাস</label>
                <textarea 
                  rows="4" 
                  className={styles.textarea}
                  value={cmsData.about.description}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, description: e.target.value } })}
                />
              </div>

              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>লক্ষ্য ও উদ্দেশ্য (Vision / Mission)</label>
                <textarea 
                  rows="3" 
                  className={styles.textarea}
                  value={cmsData.about.vision}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, vision: e.target.value } })}
                />
              </div>

              {/* 4 Stats */}
              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>পরিসংখ্যান কাউন্টারসমূহ</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                  {(cmsData.about.stats || []).map((st, sIdx) => (
                    <div key={sIdx} style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                      <input 
                        type="text" 
                        placeholder="মান (যেমন ১২০০+)"
                        className={styles.input}
                        style={{ marginBottom: '6px', fontWeight: 700 }}
                        value={st.value}
                        onChange={e => {
                          const nextStats = [...cmsData.about.stats];
                          nextStats[sIdx] = { ...nextStats[sIdx], value: e.target.value };
                          setCmsData({ ...cmsData, about: { ...cmsData.about, stats: nextStats } });
                        }}
                      />
                      <input 
                        type="text" 
                        placeholder="লেবেল (যেমন শিক্ষার্থী)"
                        className={styles.input}
                        value={st.label}
                        onChange={e => {
                          const nextStats = [...cmsData.about.stats];
                          nextStats[sIdx] = { ...nextStats[sIdx], label: e.target.value };
                          setCmsData({ ...cmsData, about: { ...cmsData.about, stats: nextStats } });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Animated Milestone Homepage Counters */}
              <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ marginTop: '16px', background: '#f0fdf4', padding: '16px', borderRadius: '10px', border: '1.5px solid #86efac' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <div>
                    <h4 style={{ margin: 0, color: '#166534', fontSize: '15px', fontWeight: 800 }}>
                      ⚡ হোমপেজ লাইভ অ্যানিমেটেড পরিসংখ্যান কাউন্টার (Milestone Counters)
                    </h4>
                    <span style={{ fontSize: '12px', color: '#15803d' }}>
                      সরকারি বাতায়ন ও মডার্ন থিমের হোমপেজে বড় করে প্রদর্শিত ৪টি মূল মাইলফলক ও অর্জন
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCmsData(prev => ({ ...prev, milestoneCounters: DEFAULT_STATS_COUNTERS }))}
                    style={{ background: '#ffffff', border: '1px solid #86efac', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', color: '#15803d', cursor: 'pointer', fontWeight: 600 }}
                  >
                    🔄 ডিফল্ট কাউন্টার রিসেট
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  {(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS).map((mc, mIdx) => (
                    <div key={mc.id || mIdx} style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                        <input
                          type="text"
                          title="আইকন বা ইমোজি"
                          placeholder="আইকন"
                          style={{ width: '45px', textAlign: 'center', fontSize: '18px' }}
                          className={styles.input}
                          value={mc.icon || '🎓'}
                          onChange={e => {
                            const next = [...(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS)];
                            next[mIdx] = { ...next[mIdx], icon: e.target.value };
                            setCmsData({ ...cmsData, milestoneCounters: next });
                          }}
                        />
                        <input
                          type="text"
                          placeholder="মান (যেমন ১৫০০+)"
                          className={styles.input}
                          style={{ fontWeight: 800, color: '#006a4e' }}
                          value={mc.value || ''}
                          onChange={e => {
                            const next = [...(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS)];
                            next[mIdx] = { ...next[mIdx], value: e.target.value };
                            setCmsData({ ...cmsData, milestoneCounters: next });
                          }}
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="লেবেল (যেমন বর্তমান শিক্ষার্থী)"
                        className={styles.input}
                        style={{ marginBottom: '6px', fontSize: '13px', fontWeight: 700 }}
                        value={mc.label || ''}
                        onChange={e => {
                          const next = [...(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS)];
                          next[mIdx] = { ...next[mIdx], label: e.target.value };
                          setCmsData({ ...cmsData, milestoneCounters: next });
                        }}
                      />
                      <input
                        type="text"
                        placeholder="সংক্ষিপ্ত বিবরণ (যেমন প্লে থেকে দশম শ্রেণি)"
                        className={styles.input}
                        style={{ fontSize: '11.5px', color: '#64748b' }}
                        value={mc.desc || ''}
                        onChange={e => {
                          const next = [...(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS)];
                          next[mIdx] = { ...next[mIdx], desc: e.target.value };
                          setCmsData({ ...cmsData, milestoneCounters: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={handleSaveAll}
                disabled={saving}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  padding: '10px 22px',
                  boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                  opacity: saving ? 0.7 : 1
                }}
              >
                <MdSave size={18} /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিচিতি ও পরিসংখ্যান সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 5: GALLERY ── */}
        {activeTab === 'gallery' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 className={styles.sectionHeading} style={{ margin: 0 }}>ক্যাম্পাস ফটো গ্যালারি</h2>
              <label className={styles.uploadBtn}>
                <MdAdd /> {uploadingField === 'galleryNew' ? 'আপলোড হচ্ছে...' : 'নতুন ছবি যোগ করুন'}
                <input 
                  type="file" 
                  accept="image/*" 
                  style={{ display: 'none' }}
                  onChange={e => handleImageUpload(e, 'galleryNew')}
                />
              </label>
            </div>

            <div className={styles.galleryGrid}>
              {(cmsData.gallery || []).map((item, gIdx) => (
                <div key={gIdx} className={styles.galleryCard}>
                  <img src={item.url} alt={item.title} className={styles.galleryThumb} />
                  <div className={styles.galleryInfo}>
                    <input 
                      type="text" 
                      className={styles.input} 
                      value={item.title} 
                      onChange={e => {
                        const nextG = [...cmsData.gallery];
                        nextG[gIdx] = { ...nextG[gIdx], title: e.target.value };
                        setCmsData({ ...cmsData, gallery: nextG });
                      }}
                    />
                    <button 
                      className={styles.deleteBtn}
                      onClick={() => setCmsData({
                        ...cmsData,
                        gallery: cmsData.gallery.filter((_, i) => i !== gIdx)
                      })}
                    >
                      <MdDelete /> মুছে ফেলুন
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* ── VIDEO GALLERY SECTION ── */}
            <div style={{ marginTop: '45px', borderTop: '2px dashed #cbd5e1', paddingTop: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <MdVideocam style={{ color: '#ef4444' }} /> ক্যাম্পাস ভিডিও গ্যালারি (YouTube Videos)
                  </h2>
                  <p className={styles.subCardDesc}>
                    ইমেজ গ্যালারির নিচে ইউটিউব ভিডিও প্রদর্শনের সুবিধা। ইউটিউব লিংক বসিয়ে দিলেই ভিডিও প্রদর্শিত হবে।
                  </p>
                </div>
                
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={() => {
                    const currentVideos = Array.isArray(cmsData.videoGallery) ? [...cmsData.videoGallery] : [];
                    setCmsData({
                      ...cmsData,
                      videoGallery: [...currentVideos, { url: '', title: `নতুন ভিডিও #${currentVideos.length + 1}` }]
                    });
                  }}
                  style={{ marginTop: 0 }}
                >
                  <MdAdd /> + নতুন ভিডিও যোগ করুন
                </button>
              </div>

              {/* Toggle 1: Show/Hide Video Gallery */}
              <div style={{ padding: '16px 20px', background: cmsData.showVideoGallery ? '#f0fdf4' : '#fef2f2', border: `1px solid ${cmsData.showVideoGallery ? '#bbf7d0' : '#fecaca'}`, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' }}>
                <div>
                  <strong style={{ fontSize: '15px', color: cmsData.showVideoGallery ? '#166534' : '#991b1b', display: 'block', marginBottom: '3px' }}>
                    {cmsData.showVideoGallery ? '✓ ভিডিও গ্যালারি প্রদর্শন চালু রয়েছে' : '✕ ভিডিও গ্যালারি বর্তমানে বন্ধ (হাইড) রয়েছে'}
                  </strong>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    {cmsData.showVideoGallery 
                      ? 'পাবলিক ওয়েবসাইটে ফটো গ্যালারির নিচে ইউটিউব ভিডিও প্রদর্শিত হবে।' 
                      : 'ওয়েবসাইটে ভিডিও সেকশনটি লুকানো থাকবে। চাইলে যেকোনো সময় চালু করতে পারেন।'}
                  </span>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer', gap: '10px' }}>
                  <input 
                    type="checkbox" 
                    checked={Boolean(cmsData.showVideoGallery)}
                    onChange={e => setCmsData({ ...cmsData, showVideoGallery: e.target.checked })}
                    style={{ width: '22px', height: '22px', cursor: 'pointer', accentColor: '#006a4e' }}
                  />
                  <span style={{ fontWeight: 600, fontSize: '14px', color: '#334155' }}>
                    {cmsData.showVideoGallery ? 'প্রদর্শন চালু' : 'হাইড করা'}
                  </span>
                </label>
              </div>

              {/* Title & Subtitle Config */}
              <div className={styles.subCard} style={{ marginBottom: '20px' }}>
                <div className={styles.subCardHeader}>
                  <h3 className={styles.subCardTitle}>📝 ভিডিও সেকশন শিরোনাম ও বিবরণ</h3>
                </div>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>সেকশন শিরোনাম</label>
                    <input 
                      type="text" 
                      className={styles.input}
                      value={cmsData.videoGalleryTitle || ''}
                      onChange={e => setCmsData({ ...cmsData, videoGalleryTitle: e.target.value })}
                      placeholder="যেমন: আমাদের ভিডিও চিত্র"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>সাব-শিরোনাম / বার্তা</label>
                    <input 
                      type="text" 
                      className={styles.input}
                      value={cmsData.videoGallerySubtitle || ''}
                      onChange={e => setCmsData({ ...cmsData, videoGallerySubtitle: e.target.value })}
                      placeholder="যেমন: বিদ্যালয়ের বিভিন্ন কার্যক্রম ও অনুষ্ঠানের ভিডিওচিত্র"
                    />
                  </div>
                </div>
              </div>

              {/* Video Items Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px' }}>
                {(cmsData.videoGallery || []).map((vItem, vIdx) => {
                  const thumb = getYouTubeThumbnailUrl(vItem.url);
                  return (
                    <div key={vIdx} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FaYoutube style={{ color: '#ef4444', fontSize: '16px' }} /> ভিডিও #{vIdx + 1}
                        </span>
                        <button 
                          type="button"
                          className={styles.deleteBtn}
                          style={{ padding: '3px 8px', fontSize: '12px' }}
                          onClick={() => {
                            const nextV = (cmsData.videoGallery || []).filter((_, i) => i !== vIdx);
                            setCmsData({ ...cmsData, videoGallery: nextV });
                          }}
                          title="এই ভিডিওটি মুছে ফেলুন"
                        >
                          <MdDelete /> মুছুন
                        </button>
                      </div>

                      {/* Thumbnail Preview */}
                      {thumb ? (
                        <div style={{ position: 'relative', width: '100%', height: '140px', borderRadius: '8px', overflow: 'hidden', background: '#000' }}>
                          <img src={thumb} alt={vItem.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)' }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#ef4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>▶</div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ width: '100%', height: '100px', borderRadius: '8px', background: '#f8fafc', border: '1px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '13px' }}>
                          ইউটিউব লিংক দিলে প্রিভিউ দেখতে পাবেন
                        </div>
                      )}

                      <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                        <label className={styles.label} style={{ fontSize: '12px' }}>ইউটিউব লিংক (YouTube URL)</label>
                        <input 
                          type="text" 
                          className={styles.input}
                          placeholder="e.g., https://www.youtube.com/watch?v=..."
                          value={vItem.url || ''}
                          onChange={e => {
                            const nextV = [...(cmsData.videoGallery || [])];
                            nextV[vIdx] = { ...nextV[vIdx], url: e.target.value };
                            setCmsData({ ...cmsData, videoGallery: nextV });
                          }}
                        />
                      </div>

                      <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                        <label className={styles.label} style={{ fontSize: '12px' }}>ভিডিওর শিরোনাম (Title)</label>
                        <input 
                          type="text" 
                          className={styles.input}
                          placeholder="যেমন: বার্ষিক ক্রীড়া প্রতিযোগিতা"
                          value={vItem.title || ''}
                          onChange={e => {
                            const nextV = [...(cmsData.videoGallery || [])];
                            nextV[vIdx] = { ...nextV[vIdx], title: e.target.value };
                            setCmsData({ ...cmsData, videoGallery: nextV });
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: TEACHERS & STAFF ── */}
        {activeTab === 'teachers' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0 }}>👨‍🏫 শিক্ষক ও কর্মচারী পরিচিতি সেটিং</h2>
                <p className={styles.subCardDesc}>পাবলিক ওয়েবসাইটের গ্যালারির নিচে প্রতিষ্ঠানের শিক্ষক ও কর্মচারীদের তালিকা প্রদর্শন বা হাইড করুন।</p>
              </div>
              <button 
                type="button" 
                onClick={() => navigate('/dashboard/hr')}
                className={styles.uploadBtn}
                style={{ background: '#0284c7', borderColor: '#0284c7', textDecoration: 'none' }}
              >
                👨‍💼 শিক্ষক ও স্টাফ ম্যানেজ করুন ↗
              </button>
            </div>

            {/* SubCard 1: Display Toggle & Visibility */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}>👁️ সেকশন প্রদর্শন নিয়ন্ত্রণ (Visibility)</h3>
                  <p className={styles.subCardDesc}>ওয়েবসাইটের গ্যালারির নিচ থেকে এই সেকশনটি সম্পূর্ণ চালু বা বন্ধ (হাইড) করে রাখতে পারবেন।</p>
                </div>
              </div>

              <div style={{ padding: '16px 20px', background: cmsData.showTeachersSection !== false ? '#f0fdf4' : '#fef2f2', border: `1px solid ${cmsData.showTeachersSection !== false ? '#bbf7d0' : '#fecaca'}`, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: '15px', color: cmsData.showTeachersSection !== false ? '#166534' : '#991b1b', display: 'block', marginBottom: '4px' }}>
                    {cmsData.showTeachersSection !== false ? '✅ শিক্ষক ও স্টাফ সেকশন বর্তমানে চালু রয়েছে' : '🚫 শিক্ষক ও স্টাফ সেকশন বর্তমানে হাইড করা রয়েছে'}
                  </strong>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    {cmsData.showTeachersSection !== false ? 'ওয়েবসাইটে গ্যালারির ঠিক নিচে ২ সারিতে ৪+৪ = ৮ জন করে শিক্ষক প্রিমিয়াম কার্ডে পেজিনেশন সহ প্রদর্শিত হচ্ছে।' : 'ওয়েবসাইট ভিজিটরদের কাছে এই সেকশনটি প্রদর্শিত হবে না।'}
                  </span>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer', gap: '10px' }}>
                  <input 
                    type="checkbox" 
                    checked={cmsData.showTeachersSection !== false}
                    onChange={e => setCmsData({ ...cmsData, showTeachersSection: e.target.checked })}
                    style={{ width: '22px', height: '22px', cursor: 'pointer', accentColor: '#006a4e' }}
                  />
                  <span style={{ fontWeight: 600, fontSize: '14px', color: '#334155' }}>
                    {cmsData.showTeachersSection !== false ? 'প্রদর্শন চালু' : 'হাইড করা'}
                  </span>
                </label>
              </div>

              {/* Toggle 2: Show/Hide Mobile Numbers */}
              <div style={{ marginTop: '12px', padding: '14px 20px', background: cmsData.showTeacherPhone ? '#f0fdf4' : '#f8fafc', border: `1px solid ${cmsData.showTeacherPhone ? '#bbf7d0' : '#e2e8f0'}`, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: '14.5px', color: cmsData.showTeacherPhone ? '#166534' : '#0f172a', display: 'block', marginBottom: '3px' }}>
                    📱 শিক্ষকদের মোবাইল নম্বর প্রদর্শন (Show Teacher Phone Numbers)
                  </strong>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                    {cmsData.showTeacherPhone 
                      ? 'টিচারদের কার্ডে সরাসরি কল করার বাটন ও ফোন নম্বর দৃশ্যমান থাকবে।' 
                      : 'গোপনীয়তার স্বার্থে ওয়েবসাইটে শিক্ষকদের মোবাইল নম্বর ও কল বাটন হাইড (লুকানো) থাকবে।'}
                  </span>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', cursor: 'pointer', gap: '10px' }}>
                  <input 
                    type="checkbox" 
                    checked={Boolean(cmsData.showTeacherPhone)}
                    onChange={e => setCmsData({ ...cmsData, showTeacherPhone: e.target.checked })}
                    style={{ width: '20px', height: '20px', cursor: 'pointer', accentColor: '#006a4e' }}
                  />
                  <span style={{ fontWeight: 600, fontSize: '13.5px', color: '#334155' }}>
                    {cmsData.showTeacherPhone ? 'নম্বর প্রদর্শন চালু' : 'নম্বর হাইড করা'}
                  </span>
                </label>
              </div>
            </div>

            {/* SubCard 2: Titles and Filter Options */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}>📝 শিরোনাম ও ফিল্টার কনফিগারেশন</h3>
                  <p className={styles.subCardDesc}>সেকশনের মূল শিরোনাম, সাব-টাইটেল এবং প্রদর্শনের ধরন নির্ধারণ করুন।</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>সেকশনের মূল শিরোনাম (Section Title)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="আমাদের শিক্ষক ও কর্মচারী পরিচিতি"
                    value={cmsData.teachersSectionTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, teachersSectionTitle: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>প্রদর্শন ফিল্টার (Display Filter)</label>
                  <select
                    className={styles.input}
                    value={cmsData.teachersDisplayFilter || 'all'}
                    onChange={e => setCmsData({ ...cmsData, teachersDisplayFilter: e.target.value })}
                  >
                    <option value="all">সকল শিক্ষক ও কর্মচারী (All Faculty & Staff)</option>
                    <option value="teachers_only">শুধুমাত্র শিক্ষকবৃন্দ (Teachers Only)</option>
                  </select>
                </div>
              </div>

              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label className={styles.label}>সাব-টাইটেল বা সংক্ষিপ্ত বিবরণ (Subtitle)</label>
                <input 
                  type="text" 
                  className={styles.input}
                  placeholder="জ্ঞান, মূল্যবোধ ও দক্ষতার আলোয় শিক্ষার্থীদের ভবিষ্যৎ গড়ার নিবেদিতপ্রাণ কারিগর"
                  value={cmsData.teachersSectionSubtitle || ''}
                  onChange={e => setCmsData({ ...cmsData, teachersSectionSubtitle: e.target.value })}
                />
              </div>
            </div>

            {/* SubCard 3: Data Source Information */}
            <div className={styles.subCard} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '28px' }}>💡</span>
                <div>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px 0' }}>
                    শিক্ষকদের নাম, ছবি ও পদবি কোথা থেকে আসছে?
                  </h4>
                  <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 12px 0' }}>
                    এই কার্ডগুলোর তথ্য সরাসরি আপনার সফটওয়্যারের <strong>'HR & Payroll'</strong> মডিউল থেকে রিয়েল-টাইমে আসছে। নতুন কোনো শিক্ষক বা স্টাফের ছবি যুক্ত করা, পদবি পরিবর্তন করা কিংবা ফোন নম্বর আপডেট করতে বামপাশের মেনু থেকে <strong>HR & Payroll</strong>-এ গিয়ে পরিবর্তন করুন। ওয়েবসাইটে তা স্বয়ংক্রিয়ভাবে আপডেট হয়ে যাবে।
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/hr')}
                    className={styles.saveBtn}
                    style={{ padding: '8px 16px', fontSize: '13px', width: 'auto' }}
                  >
                    👨‍💼 HR & Payroll-এ গিয়ে শিক্ষক তথ্য হালনাগাদ করুন ↗
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: ACHIEVERS (কৃতি শিক্ষার্থী ও মেধা তালিকা) ── */}
        {activeTab === 'achievers' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FaTrophy style={{ color: '#eab308' }} /> কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                  এসএসসি, দাখিল, বৃত্তি ও পাবলিক পরীক্ষায় শীর্ষ ফলাফল অর্জনকারী কৃতী শিক্ষার্থীদের প্রোফাইল ও অর্জন।
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCmsData(prev => ({ ...prev, achievers: DEFAULT_ACHIEVERS }))}
                  style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 14px', fontSize: '12.5px', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
                >
                  🔄 ডিফল্ট তালিকা লোড করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const newAchiever = {
                      id: `ach_${Date.now()}`,
                      name: '',
                      nameEn: '',
                      exam: 'এসএসসি পরীক্ষা (SSC)',
                      year: '২০২৬',
                      gpa: '৫.০০ (Golden A+)',
                      roll: '',
                      image: '',
                      quote: ''
                    };
                    setCmsData(prev => ({
                      ...prev,
                      achievers: [newAchiever, ...(prev.achievers || [])]
                    }));
                  }}
                  className={styles.addBtn}
                  style={{ margin: 0 }}
                >
                  <MdAdd /> নতুন কৃতি শিক্ষার্থী যোগ করুন
                </button>
              </div>
            </div>

            {/* Section Title Input */}
            <div className={styles.subCard} style={{ marginBottom: '20px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>সেকশনের মূল শিরোনাম (Title)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={cmsData.achieversTitle || ''}
                  onChange={e => setCmsData({ ...cmsData, achieversTitle: e.target.value })}
                  placeholder="যেমন: 🏆 কৃতি শিক্ষার্থী ও মেধা তালিকা (Hall of Fame)"
                />
              </div>
            </div>

            {/* Achievers List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {(cmsData.achievers || DEFAULT_ACHIEVERS).map((ach, idx) => (
                <div key={ach.id || idx} style={{ background: '#ffffff', border: '1.5px solid #fde047', borderRadius: '12px', padding: '18px', boxShadow: '0 3px 10px rgba(0,0,0,0.04)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid #fef08a', paddingBottom: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ background: '#fef9c3', color: '#854d0e', fontWeight: 800, padding: '3px 10px', borderRadius: '20px', fontSize: '12px', border: '1px solid #fde047' }}>
                        #{idx + 1} {ach.name || 'শিক্ষার্থী'}
                      </span>
                      {ach.gpa && (
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#006a4e' }}>
                          🏆 {ach.gpa}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`আপনি কি "${ach.name || 'এই শিক্ষার্থী'}"-কে তালিকা থেকে মুছে ফেলতে চান?`)) {
                          const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                          next.splice(idx, 1);
                          setCmsData({ ...cmsData, achievers: next });
                        }
                      }}
                      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <MdDelete /> ডিলিট করুন
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '18px', alignItems: 'flex-start' }}>
                    {/* Photo Upload Wrap */}
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ width: '80px', height: '80px', borderRadius: '50%', margin: '0 auto 8px', overflow: 'hidden', border: '2px solid #fde047', background: '#f8fafc' }}>
                        {ach.image ? (
                          <img src={ach.image} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '30px', color: '#ca8a04' }}>
                            🎓
                          </div>
                        )}
                      </div>
                      <label style={{ display: 'inline-block', background: '#006a4e', color: '#ffffff', padding: '4px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                        {uploadingField === `achieverImg_${idx}` ? 'আপলোড...' : 'ছবি পরিবর্তন'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={e => handleImageUpload(e, `achieverImg_${idx}`)}
                        />
                      </label>
                    </div>

                    {/* Inputs Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                      <div>
                        <label className={styles.label}>শিক্ষার্থীর নাম (বাংলা) *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.name || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: তানভীর আহমেদ"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>পরীক্ষা বা অর্জনের নাম *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.exam || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], exam: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: এসএসসি পরীক্ষা / ট্যালেন্টপুল বৃত্তি"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>জিপিএ বা স্বীকৃতি *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.gpa || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], gpa: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: ৫.০০ (Golden A+)"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>শিক্ষাবর্ষ</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.year || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], year: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: ২০২৫"
                        />
                      </div>

                      <div>
                        <label className={styles.label}>রোল বা রেজি নম্বর (ঐচ্ছিক)</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.roll || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], roll: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: ১০২১৪৫"
                        />
                      </div>

                      <div>
                        <label className={styles.label}>ছবির সরাসরি URL</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.image || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], image: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="https://..."
                        />
                      </div>

                      <div style={{ gridColumn: '1 / -1' }}>
                        <label className={styles.label}>অনুপ্রেরণাদায়ক উক্তি / শিক্ষার্থীর অনুভূতি</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.quote || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], quote: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="যেমন: শিক্ষকদের আন্তরিক দিকনির্দেশনা ও কঠোর পরিশ্রমই আমার সেরা ভিত্তি..."
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={handleSaveAll}
                disabled={saving}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  padding: '10px 22px',
                  boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                  opacity: saving ? 0.7 : 1
                }}
              >
                <MdSave size={18} /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'কৃতি শিক্ষার্থী তালিকা সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB: DOWNLOADS (ডাউনলোড ও সিলেবাস সেন্টার) ── */}
        {activeTab === 'downloads' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MdFileDownload style={{ color: '#006a4e', fontSize: '26px' }} /> একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                  ক্লাস রুটিন, সিলেবাস, ছুটির তালিকা, প্রসপেক্টাস ও প্রয়োজনীয় ফরমের ওয়ান-ক্লিক পিডিএফ ডাউনলোড লিংক।
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCmsData(prev => ({ ...prev, academicDownloads: DEFAULT_DOWNLOADS }))}
                  style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 14px', fontSize: '12.5px', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
                >
                  🔄 ডিফল্ট তালিকা লোড করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const newDownload = {
                      id: `dl_${Date.now()}`,
                      title: '',
                      category: 'Syllabus',
                      fileUrl: '',
                      date: new Date().toISOString().split('T')[0],
                      fileSize: '১.০ MB'
                    };
                    setCmsData(prev => ({
                      ...prev,
                      academicDownloads: [newDownload, ...(prev.academicDownloads || [])]
                    }));
                  }}
                  className={styles.addBtn}
                  style={{ margin: 0 }}
                >
                  <MdAdd /> নতুন ডাউনলোড ফাইল যোগ করুন
                </button>
              </div>
            </div>

            {/* Section Title Input */}
            <div className={styles.subCard} style={{ marginBottom: '20px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>সেকশনের মূল শিরোনাম (Title)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={cmsData.downloadsTitle || ''}
                  onChange={e => setCmsData({ ...cmsData, downloadsTitle: e.target.value })}
                  placeholder="যেমন: 📥 একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার"
                />
              </div>
            </div>

            {/* Downloads List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {(cmsData.academicDownloads || DEFAULT_DOWNLOADS).map((dl, idx) => (
                <div key={dl.id || idx} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '16px', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', borderBottom: '1px dashed #e2e8f0', paddingBottom: '8px' }}>
                    <span style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 800, padding: '3px 10px', borderRadius: '16px', fontSize: '12px' }}>
                      #{idx + 1} • {dl.category || 'Syllabus'}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`আপনি কি "${dl.title || 'এই ফাইল'}"-টি মুছে ফেলতে চান?`)) {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next.splice(idx, 1);
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }
                      }}
                      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <MdDelete /> ডিলিট করুন
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                    <div style={{ gridColumn: 'span 2' }}>
                      <label className={styles.label}>ফাইলের নাম বা শিরোনাম *</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.title || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="যেমন: বার্ষিক পরীক্ষার সিলেবাস ও মানবন্টন (২০২৬)"
                        required
                      />
                    </div>

                    <div>
                      <label className={styles.label}>ক্যাটাগরি</label>
                      <select
                        className={styles.select}
                        value={dl.category || 'Syllabus'}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], category: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                      >
                        <option value="Syllabus">সিলেবাস (Syllabus)</option>
                        <option value="Routine">ক্লাস রুটিন (Routine)</option>
                        <option value="Calendar">ছুটির ক্যালেন্ডার (Calendar)</option>
                        <option value="Prospectus">প্রসপেক্টাস (Prospectus)</option>
                        <option value="Form">ফরম ও প্রত্যয়ন (Form)</option>
                      </select>
                    </div>

                    <div>
                      <label className={styles.label}>ফাইলের সাইজ</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.fileSize || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], fileSize: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="যেমন: ১.৮ MB বা ৮৫০ KB"
                      />
                    </div>

                    <div>
                      <label className={styles.label}>প্রকাশের তারিখ</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.date || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], date: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="যেমন: ২০২৬-০১-১৫"
                      />
                    </div>

                    <div style={{ gridColumn: 'span 2' }}>
                      <label className={styles.label}>ডাউনলোড লিংক (PDF / Google Drive / Cloudinary URL)</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.fileUrl || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], fileUrl: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="https://drive.google.com/... বা https://..."
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={handleSaveAll}
                disabled={saving}
                style={{
                  background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  padding: '10px 22px',
                  boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                  opacity: saving ? 0.7 : 1
                }}
              >
                <MdSave size={18} /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'ডাউনলোড সেন্টার ফাইল সংরক্ষণ করুন'}
              </button>
            </div>
          </div>
        )}

        {/* ── TAB 6: FOOTER SETTINGS ── */}
        {activeTab === 'footer' && (
          <div>
            <h2 className={styles.sectionHeading}>ফুটার সেটিং ও লিংক কনফিগারেশন</h2>

            {/* SubCard 1: Footer Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> ফুটার কালার সেটিংস</h3>
                  <p className={styles.subCardDesc}>ফুটারের ব্যাকগ্রাউন্ড কালার, টেক্সট কালার এবং কলাম শিরোনামের কালার পরিবর্তন করুন।</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>ফুটার ব্যাকগ্রাউন্ড কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.footer.footerBg || '#071026'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerBg: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.footer.footerBg || '#071026'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerBg: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>ফুটার টেক্সট কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.footer.footerTextColor || '#94a3b8'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerTextColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.footer.footerTextColor || '#94a3b8'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerTextColor: e.target.value }
                      })}
                    />
                  </div>
                </div>

                <div className={styles.colorItem}>
                  <label className={styles.label}>ফুটার শিরোনাম কালার</label>
                  <div className={styles.colorInputRow}>
                    <input 
                      type="color" 
                      className={styles.colorPicker}
                      value={cmsData.footer.footerHeadingColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerHeadingColor: e.target.value }
                      })}
                    />
                    <input 
                      type="text" 
                      className={styles.input}
                      style={{ fontFamily: 'monospace' }}
                      value={cmsData.footer.footerHeadingColor || '#ffffff'}
                      onChange={e => setCmsData({
                        ...cmsData,
                        footer: { ...cmsData.footer, footerHeadingColor: e.target.value }
                      })}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 2: Footer Bio / About */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdSchool /> ফুটার পরিচিতি বক্তব্য (Footer Bio)</h3>
                  <p className={styles.subCardDesc}>ফুটারের প্রথম কলামে লোগোর নিচে প্রদর্শিত সংক্ষিপ্ত পরিচিতি বার্তা।</p>
                </div>
              </div>
              <div className={styles.formGroup}>
                <textarea 
                  rows="3" 
                  className={styles.textarea}
                  placeholder="বিদ্যালয় সম্পর্কিত সংক্ষিপ্ত বিবরণ..."
                  value={cmsData.footer.aboutText}
                  onChange={e => setCmsData({ ...cmsData, footer: { ...cmsData.footer, aboutText: e.target.value } })}
                />
              </div>
            </div>

            {/* SubCard 3: Quick Links / Footer Menu (Column 3) */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdLink /> ফুটার মেনু / দ্রুত লিংকসমূহ (Quick Links - Column 3)</h3>
                  <p className={styles.subCardDesc}>ফুটারের তৃতীয় কলামে প্রদর্শিত দ্রুত লিংকসমূহ (#about, #notices, #admission, /students ইত্যাদি)।</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    className={styles.addBtn}
                    style={{ marginTop: 0, padding: '6px 14px', fontSize: '13px' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        footer: {
                          ...cmsData.footer,
                          quickLinks: [
                            ...(cmsData.footer.quickLinks || []),
                            { title: 'নতুন লিংক', url: '#home' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> লিংক যোগ করুন
                  </button>
                  <button 
                    type="button" 
                    className={styles.saveBtnTop}
                    style={{ marginTop: 0, padding: '6px 12px', fontSize: '12px', background: '#64748b' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        footer: {
                          ...cmsData.footer,
                          quickLinks: DEFAULT_QUICK_LINKS
                        }
                      });
                      toast.success('ডিফল্ট দ্রুত লিংক সেট করা হয়েছে!');
                    }}
                  >
                    ডিফল্ট দ্রুত লিংক রিসেট
                  </button>
                </div>
              </div>

              <div className={styles.itemList}>
                {(cmsData.footer.quickLinks || []).map((qLink, qIdx) => (
                  <div key={qIdx} className={styles.menuItemRow}>
                    <input 
                      type="text" 
                      placeholder="লিংকের নাম" 
                      className={styles.input}
                      value={qLink.title}
                      onChange={e => {
                        const nextLinks = [...cmsData.footer.quickLinks];
                        nextLinks[qIdx] = { ...nextLinks[qIdx], title: e.target.value };
                        setCmsData({
                          ...cmsData,
                          footer: { ...cmsData.footer, quickLinks: nextLinks }
                        });
                      }}
                    />
                    <input 
                      type="text" 
                      placeholder="URL বা সেকশন (যেমন: #admission, /students)" 
                      className={styles.input}
                      value={qLink.url}
                      onChange={e => {
                        const nextLinks = [...cmsData.footer.quickLinks];
                        nextLinks[qIdx] = { ...nextLinks[qIdx], url: e.target.value };
                        setCmsData({
                          ...cmsData,
                          footer: { ...cmsData.footer, quickLinks: nextLinks }
                        });
                      }}
                    />
                    <button 
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => {
                        setCmsData({
                          ...cmsData,
                          footer: {
                            ...cmsData.footer,
                            quickLinks: cmsData.footer.quickLinks.filter((_, i) => i !== qIdx)
                          }
                        });
                      }}
                    >
                      <MdDelete />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* SubCard 4: Useful Government & Education Links (Column 2) */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdLink /> প্রয়োজনীয় লিংকসমূহ (Useful Links - Column 2)</h3>
                  <p className={styles.subCardDesc}>ফুটারের দ্বিতীয় কলামে প্রয়োজনীয় সরকারি ও শিক্ষাবোর্ড সম্পর্কিত বহিঃসংযোগ লিংকসমূহ।</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    className={styles.addBtn}
                    style={{ marginTop: 0, padding: '6px 14px', fontSize: '13px' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        footer: {
                          ...cmsData.footer,
                          usefulLinks: [
                            ...(cmsData.footer.usefulLinks || []),
                            { title: 'নতুন দরকারি লিংক', url: 'https://' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> লিংক যোগ করুন
                  </button>
                  <button 
                    type="button" 
                    className={styles.saveBtnTop}
                    style={{ marginTop: 0, padding: '6px 12px', fontSize: '12px', background: '#64748b' }}
                    onClick={() => {
                      setCmsData({
                        ...cmsData,
                        footer: {
                          ...cmsData.footer,
                          usefulLinks: DEFAULT_USEFUL_LINKS
                        }
                      });
                      toast.success('ডিফল্ট প্রয়োজনীয় লিংক সেট করা হয়েছে!');
                    }}
                  >
                    ডিফল্ট প্রয়োজনীয় লিংক রিসেট
                  </button>
                </div>
              </div>

              <div className={styles.itemList}>
                {(cmsData.footer.usefulLinks || []).map((uLink, uIdx) => (
                  <div key={uIdx} className={styles.menuItemRow}>
                    <input 
                      type="text" 
                      placeholder="লিংকের নাম" 
                      className={styles.input}
                      value={uLink.title}
                      onChange={e => {
                        const nextLinks = [...cmsData.footer.usefulLinks];
                        nextLinks[uIdx] = { ...nextLinks[uIdx], title: e.target.value };
                        setCmsData({
                          ...cmsData,
                          footer: { ...cmsData.footer, usefulLinks: nextLinks }
                        });
                      }}
                    />
                    <input 
                      type="url" 
                      placeholder="URL (https://...)" 
                      className={styles.input}
                      value={uLink.url}
                      onChange={e => {
                        const nextLinks = [...cmsData.footer.usefulLinks];
                        nextLinks[uIdx] = { ...nextLinks[uIdx], url: e.target.value };
                        setCmsData({
                          ...cmsData,
                          footer: { ...cmsData.footer, usefulLinks: nextLinks }
                        });
                      }}
                    />
                    <button 
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => {
                        setCmsData({
                          ...cmsData,
                          footer: {
                            ...cmsData.footer,
                            usefulLinks: cmsData.footer.usefulLinks.filter((_, i) => i !== uIdx)
                          }
                        });
                      }}
                    >
                      <MdDelete />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* SubCard 5: Social Media & Copyright */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdLanguage /> সোশ্যাল মিডিয়া ও কপিরাইট সেটিংস</h3>
                  <p className={styles.subCardDesc}>ফেসবুক, ইউটিউব, টুইটার লিংক ও ফুটার কপিরাইট টেক্সট নির্ধারণ করুন।</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>ফেসবুক পেজ লিংক (Facebook URL)</label>
                  <input 
                    type="url" 
                    placeholder="https://facebook.com/your-school"
                    className={styles.input}
                    value={cmsData.footer.social?.facebook || ''}
                    onChange={e => setCmsData({ 
                      ...cmsData, 
                      footer: { 
                        ...cmsData.footer, 
                        social: { ...(cmsData.footer.social || {}), facebook: e.target.value } 
                      } 
                    })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>ইউটিউব চ্যানেল লিংক (YouTube URL)</label>
                  <input 
                    type="url" 
                    placeholder="https://youtube.com/@your-school"
                    className={styles.input}
                    value={cmsData.footer.social?.youtube || ''}
                    onChange={e => setCmsData({ 
                      ...cmsData, 
                      footer: { 
                        ...cmsData.footer, 
                        social: { ...(cmsData.footer.social || {}), youtube: e.target.value } 
                      } 
                    })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>টুইটার লিংক (Twitter / X URL)</label>
                  <input 
                    type="url" 
                    placeholder="https://twitter.com/your-school"
                    className={styles.input}
                    value={cmsData.footer.social?.twitter || ''}
                    onChange={e => setCmsData({ 
                      ...cmsData, 
                      footer: { 
                        ...cmsData.footer, 
                        social: { ...(cmsData.footer.social || {}), twitter: e.target.value } 
                      } 
                    })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontWeight: 600 }}>
                    <FaWhatsapp style={{ fontSize: '18px' }} /> ফুটার WhatsApp নম্বর
                  </label>
                  <input 
                    type="text" 
                    placeholder="যেমন: 01700123456"
                    className={styles.input}
                    value={cmsData.footer?.social?.whatsapp || cmsData.whatsappNumber || ''}
                    onChange={e => {
                      const val = e.target.value;
                      setCmsData({ 
                        ...cmsData, 
                        whatsappNumber: val,
                        footer: { 
                          ...cmsData.footer, 
                          social: { ...(cmsData.footer?.social || {}), whatsapp: val } 
                        } 
                      });
                    }}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    ফুটার সামাজিক যোগাযোগ আইকনে WhatsApp লিংক প্রদর্শিত হবে।
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>কপিরাইট টেক্সট</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.footer.copyrightText}
                    onChange={e => setCmsData({ ...cmsData, footer: { ...cmsData.footer, copyrightText: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f0fdf4', padding: '16px', borderRadius: '8px', border: '1px solid #bbf7d0', marginTop: '12px' }}>
                  <label className={styles.label} style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
                    📱 অ্যান্ড্রয়েড মোবাইল অ্যাপ ইনস্টল লিংক (Android Mobile App)
                  </label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="খালি রাখলে ব্রাউজারের অটো অ্যান্ড্রয়েড অ্যাপ ইনস্টল পপআপ কাজ করবে (ঐচ্ছিক Google Play বা APK লিংক)"
                    value={cmsData.androidAppUrl || ''}
                    onChange={e => setCmsData({ ...cmsData, androidAppUrl: e.target.value })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', lineHeight: '1.5' }}>
                    ওয়েবসাইটের ফুটারে "অ্যান্ড্রয়েড মোবাইল অ্যাপ ইনস্টল করুন" বাটন রয়েছে। সাধারণ অ্যান্ড্রয়েড মোবাইল ব্যবহারকারীরা এই বাটনে এক ক্লিক করলেই সরাসরি তাদের ফোনে অ্যাপটি ডাউনলোড ও ইনস্টল হয়ে যাবে। আপনি চাইলে কোনো নির্দিষ্ট গুগল প্লে-স্টোর বা APK লিংকও এখানে দিতে পারেন।
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 7: ONLINE ADMISSION MANAGEMENT ── */}
        {activeTab === 'admission' && (
          <div>
            <h2 className={styles.sectionHeading}>অনলাইন ভর্তি আবেদন ও শিক্ষার্থী তথ্য ব্যবস্থাপনা</h2>

            {/* SubCard 1: Admission Status & Off-season Control */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdAssignmentTurnedIn /> ভর্তি ফরম চালু / বন্ধ ও দিক-নির্দেশনা</h3>
                  <p className={styles.subCardDesc}>
                    ভর্তি মৌসুম শেষ হলে আবেদন ফর্ম বন্ধ রাখুন। বন্ধ থাকলে অভিভাবকগণ সুন্দর ইনফরমেশন কার্ড ও যোগাযোগের তথ্য দেখতে পাবেন।
                  </p>
                </div>
              </div>

              {/* Status Banner */}
              <div className={`${styles.statusBanner} ${cmsData.isAdmissionOpen !== false ? styles.statusActive : styles.statusDisabled}`}>
                <div className={styles.statusPill}>
                  {cmsData.isAdmissionOpen !== false ? (
                    <span style={{ color: '#15803d' }}>🟢 বর্তমানে অনলাইনে ভর্তি আবেদন ফরম সক্রিয় (চালু) আছে</span>
                  ) : (
                    <span style={{ color: '#b91c1c' }}>🔴 বর্তমানে অনলাইনে ভর্তি আবেদন ফরম সাময়িকভাবে বন্ধ (Disable) রয়েছে</span>
                  )}
                </div>
                <div>
                  {cmsData.isAdmissionOpen !== false ? (
                    <button 
                      type="button" 
                      onClick={() => setCmsData({ ...cmsData, isAdmissionOpen: false })} 
                      style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <MdClose /> ভর্তি আবেদন বন্ধ করুন
                    </button>
                  ) : (
                    <button 
                      type="button" 
                      onClick={() => setCmsData({ ...cmsData, isAdmissionOpen: true })} 
                      style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <MdCheck /> ভর্তি আবেদন পুনরায় চালু করুন
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>শিক্ষাবর্ষ (Session Tag)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: ২০২৬ শিক্ষাবর্ষ"
                    value={cmsData.admissionSession || ''}
                    onChange={e => setCmsData({ ...cmsData, admissionSession: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>ভর্তি বন্ধ থাকার নোটিশ শিরোনাম</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="যেমন: বর্তমানে অনলাইন ভর্তি আবেদন কার্যক্রম স্থগিত রয়েছে"
                    value={cmsData.admissionClosedTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, admissionClosedTitle: e.target.value })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>ভর্তি বন্ধ থাকার বিস্তারিত বার্তা ও নির্দেশনা</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    placeholder="ভর্তি কার্যক্রম কখন শুরু হবে অথবা যোগাযোগের বিষয়ে নির্দেশনা..."
                    value={cmsData.admissionClosedMessage || ''}
                    onChange={e => setCmsData({ ...cmsData, admissionClosedMessage: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                <button 
                  type="button" 
                  onClick={handleSaveAll} 
                  className={styles.saveBtn}
                  disabled={saving}
                >
                  <MdSave /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'ভর্তি নিয়ন্ত্রণ সেটিংস সংরক্ষণ করুন'}
                </button>
              </div>
            </div>

            {/* SubCard 2: Applications List Table */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdSchool /> জমা পড়া অনলাইন ভর্তি আবেদনসমূহ</h3>
                  <p className={styles.subCardDesc}>
                    অভিভাবক ও শিক্ষার্থীরা ওয়েবসাইট থেকে যে ফরম পূরণ করেছেন তা নিচে জমা হয়েছে। এখান থেকে অনুমোদন, বাতিল বা স্লিপ প্রিন্ট করুন।
                  </p>
                </div>
                <button 
                  type="button" 
                  onClick={fetchAdmissions} 
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569' }}
                >
                  <MdRefresh /> রিফ্রেশ তালিকা
                </button>
              </div>

              {/* Stats Bar */}
              <div className={styles.statsBar}>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum}>{admissionsList.length}</div>
                  <div className={styles.statCardLbl}>সর্বমোট আবেদন</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#d97706' }}>
                    {admissionsList.filter(a => !a.status || a.status === 'pending').length}
                  </div>
                  <div className={styles.statCardLbl}>অপেক্ষমান (Pending)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#16a34a' }}>
                    {admissionsList.filter(a => a.status === 'approved').length}
                  </div>
                  <div className={styles.statCardLbl}>অনুমোদিত (Approved)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#dc2626' }}>
                    {admissionsList.filter(a => a.status === 'rejected').length}
                  </div>
                  <div className={styles.statCardLbl}>বাতিলকৃত (Rejected)</div>
                </div>
              </div>

              {/* Filter Row */}
              <div className={styles.filtersRow}>
                <div className={styles.filterChips}>
                  {[
                    { id: 'all', label: `সকল (${admissionsList.length})` },
                    { id: 'pending', label: `অপেক্ষমান (${admissionsList.filter(a => !a.status || a.status === 'pending').length})` },
                    { id: 'approved', label: `অনুমোদিত (${admissionsList.filter(a => a.status === 'approved').length})` },
                    { id: 'rejected', label: `বাতিল (${admissionsList.filter(a => a.status === 'rejected').length})` }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      className={`${styles.filterChip} ${admissionFilter === f.id ? styles.active : ''}`}
                      onClick={() => setAdmissionFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div style={{ position: 'relative', minWidth: '260px' }}>
                  <input 
                    type="text" 
                    placeholder="নাম, মোবাইল বা ট্র্যাকিং আইডি..." 
                    value={admissionSearch}
                    onChange={e => setAdmissionSearch(e.target.value)}
                    className={styles.input}
                    style={{ paddingLeft: '32px' }}
                  />
                  <MdSearch style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '18px' }} />
                </div>
              </div>

              {/* Table */}
              {fetchingAdmissions ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  আবেদনের তথ্য লোড হচ্ছে...
                </div>
              ) : admissionsList.filter(app => {
                  if (admissionFilter === 'pending') {
                    if (app.status && app.status !== 'pending') return false;
                  } else if (admissionFilter === 'approved') {
                    if (app.status !== 'approved') return false;
                  } else if (admissionFilter === 'rejected') {
                    if (app.status !== 'rejected') return false;
                  }
                  if (admissionSearch.trim()) {
                    const q = admissionSearch.toLowerCase().trim();
                    const sBn = (app.studentNameBn || '').toLowerCase();
                    const sEn = (app.studentNameEn || '').toLowerCase();
                    const fName = (app.fatherName || '').toLowerCase();
                    const mob = (app.mobile || '').toString();
                    const track = (app.trackingId || '').toLowerCase();
                    const cls = (app.desiredClass || '').toLowerCase();
                    return sBn.includes(q) || sEn.includes(q) || fName.includes(q) || mob.includes(q) || track.includes(q) || cls.includes(q);
                  }
                  return true;
                }).length === 0 ? (
                <div className={styles.emptyNotice}>
                  কোনো অনলাইন ভর্তি আবেদন পাওয়া যায়নি।
                </div>
              ) : (
                <div className={styles.tableContainer}>
                  <table className={styles.admissionsTable}>
                    <thead>
                      <tr>
                        <th>ক্রমিক</th>
                        <th>ট্র্যাকিং নম্বর</th>
                        <th>শিক্ষার্থীর নাম</th>
                        <th>শ্রেণি ও লিঙ্গ</th>
                        <th>অভিভাবক ও মোবাইল</th>
                        <th>তারিখ</th>
                        <th>স্ট্যাটাস</th>
                        <th style={{ textAlign: 'center' }}>অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {admissionsList.filter(app => {
                        if (admissionFilter === 'pending') {
                          if (app.status && app.status !== 'pending') return false;
                        } else if (admissionFilter === 'approved') {
                          if (app.status !== 'approved') return false;
                        } else if (admissionFilter === 'rejected') {
                          if (app.status !== 'rejected') return false;
                        }
                        if (admissionSearch.trim()) {
                          const q = admissionSearch.toLowerCase().trim();
                          const sBn = (app.studentNameBn || '').toLowerCase();
                          const sEn = (app.studentNameEn || '').toLowerCase();
                          const fName = (app.fatherName || '').toLowerCase();
                          const mob = (app.mobile || '').toString();
                          const track = (app.trackingId || '').toLowerCase();
                          const cls = (app.desiredClass || '').toLowerCase();
                          return sBn.includes(q) || sEn.includes(q) || fName.includes(q) || mob.includes(q) || track.includes(q) || cls.includes(q);
                        }
                        return true;
                      }).map((app, idx) => {
                        const dateStr = app.appliedAt
                          ? (app.appliedAt.toDate ? app.appliedAt.toDate() : new Date(app.appliedAt)).toLocaleDateString('bn-BD')
                          : (app.createdAt ? new Date(app.createdAt).toLocaleDateString('bn-BD') : 'আজ');

                        return (
                          <tr key={app.id || idx}>
                            <td style={{ color: '#64748b' }}>{idx + 1}</td>
                            <td>
                              <span style={{ fontWeight: 800, color: '#0f766e', background: '#f0fdfa', padding: '3px 8px', borderRadius: '6px', border: '1px solid #ccfbf1', fontSize: '12px' }}>
                                {app.trackingId || 'N/A'}
                              </span>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700, color: '#0f172a' }}>{app.studentNameBn}</div>
                              {app.studentNameEn && (
                                <div style={{ fontSize: '11.5px', color: '#64748b' }}>{app.studentNameEn}</div>
                              )}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{app.desiredClass}</div>
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{app.gender || '—'}</div>
                            </td>
                            <td>
                              <div>{app.fatherName || '—'}</div>
                              <div style={{ fontSize: '12px', color: '#0284c7', fontWeight: 600 }}>{app.mobile}</div>
                            </td>
                            <td style={{ fontSize: '12px', color: '#64748b' }}>{dateStr}</td>
                            <td>
                              {app.status === 'approved' ? (
                                <span className={styles.badgeApproved}>অনুমোদিত</span>
                              ) : app.status === 'rejected' ? (
                                <span className={styles.badgeRejected}>বাতিল</span>
                              ) : (
                                <span className={styles.badgePending}>অপেক্ষমান</span>
                              )}
                            </td>
                            <td>
                              <div className={styles.actionBtns}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedAdmission(app)}
                                  className={`${styles.actionIconBtn} ${styles.btnView}`}
                                  title="সম্পূর্ণ বিস্তারিত দেখুন"
                                >
                                  <MdVisibility />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintAdmissionSlip(app)}
                                  className={`${styles.actionIconBtn} ${styles.btnPrintSlip}`}
                                  title="ভর্তি স্বীকৃতিপত্র / স্লিপ প্রিন্ট করুন"
                                >
                                  <MdPrint />
                                </button>
                                {app.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAdmissionStatus(app.id, 'approved')}
                                    className={`${styles.actionIconBtn} ${styles.btnApprove}`}
                                    title="আবেদন অনুমোদন করুন"
                                  >
                                    <MdCheck />
                                  </button>
                                )}
                                {app.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAdmissionStatus(app.id, 'rejected')}
                                    className={`${styles.actionIconBtn} ${styles.btnReject}`}
                                    title="আবেদন বাতিল করুন"
                                  >
                                    <MdClose />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAdmission(app.id)}
                                  className={`${styles.actionIconBtn} ${styles.btnReject}`}
                                  title="আবেদন মুছে ফেলুন"
                                  style={{ background: '#fef2f2', color: '#991b1b' }}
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
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 10: SEO & GOOGLE SEARCH ENGINE OPTIMIZATION ── */}
        {activeTab === 'seo' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <FaGoogle style={{ color: '#4285F4' }} /> সার্চ ইঞ্জিন অপটিমাইজেশন ও গুগল সেটিংস (SEO Settings)
                </h2>
                <p className={styles.subCardDesc}>
                  গুগল, বিং সহ সকল সার্চ ইঞ্জিনে আপনার বিদ্যালয়ের ওয়েবসাইট শীর্ষ ফলাফলে দেখাতে এবং ফেসবুক বা হোয়াটসঅ্যাপে শেয়ার করার সময় আকর্ষণীয় কার্ড শো করার জন্য নিচের সেটিংস কনফিগার করুন।
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className={styles.saveBtnTop}
                  onClick={handleSaveAll}
                  disabled={saving}
                >
                  <MdSave /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'এসইও তথ্য সেভ করুন'}
                </button>
              </div>
            </div>

            {/* ═══ LIVE PREVIEW SECTION (SERP & SOCIAL CARD) ═══ */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '28px' }}>
              
              {/* Card 1: Google SERP Snippet Preview */}
              <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                    <FaGoogle style={{ color: '#ea4335' }} /> গুগল সার্চ রেজাল্ট প্রিভিউ (Google SERP)
                  </div>
                  <span style={{ 
                    fontSize: '11px', 
                    padding: '3px 8px', 
                    borderRadius: '20px', 
                    fontWeight: 600,
                    background: (cmsData.seo?.indexingMode === 'noindex') ? '#fef2f2' : '#ecfdf5',
                    color: (cmsData.seo?.indexingMode === 'noindex') ? '#991b1b' : '#065f46',
                    border: (cmsData.seo?.indexingMode === 'noindex') ? '1px solid #fecaca' : '1px solid #a7f3d0'
                  }}>
                    {(cmsData.seo?.indexingMode === 'noindex') ? '⚠️ নো-ইন্ডেক্স (লুকানো)' : '✓ ইন্ডেক্সযোগ্য (সক্রিয়)'}
                  </span>
                </div>

                {/* Google Snippet Visual Simulation */}
                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: '#fff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {cmsData.logoUrl ? (
                        <img src={cmsData.logoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <span style={{ fontSize: '12px' }}>🏫</span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.2 }}>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>{cmsData.schoolNameBn || cmsData.schoolNameEn || 'বিদ্যালয় নাম'}</div>
                      <div style={{ color: '#475569', fontSize: '11px', wordBreak: 'break-all' }}>
                        {cmsData.customDomain ? `https://${cmsData.customDomain}` : (publicWebsiteUrl || 'https://mahinerp-school.pages.dev')} › home
                      </div>
                    </div>
                  </div>

                  <a 
                    href="#preview" 
                    onClick={e => e.preventDefault()} 
                    style={{ 
                      fontSize: '18px', 
                      fontWeight: 600, 
                      color: '#1a0dab', 
                      textDecoration: 'none', 
                      display: 'block', 
                      marginBottom: '6px',
                      lineHeight: '1.3'
                    }}
                    onMouseEnter={e => e.target.style.textDecoration = 'underline'}
                    onMouseLeave={e => e.target.style.textDecoration = 'none'}
                  >
                    {cmsData.seo?.title || `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'বিদ্যালয় বাতায়ন'} | ${cmsData.sloganBn || cmsData.sloganEn || 'ডিজিটাল শিক্ষা বাতায়ন'}`}
                  </a>

                  <p style={{ margin: 0, fontSize: '13.5px', color: '#4d5156', lineHeight: '1.5', wordBreak: 'break-word' }}>
                    {cmsData.seo?.description || (cmsData.about?.description ? cmsData.about.description.slice(0, 155) : `${cmsData.schoolNameBn || 'আমাদের বিদ্যালয়'} এর অফিসিয়াল ডিজিটাল শিক্ষা বাতায়ন। অনলাইন ভর্তি, নোটিশ বোর্ড, ফলাফল ও শিক্ষকদের তথ্য। EIIN: ${cmsData.eiin || 'N/A'}`)}
                  </p>
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '10px' }}>
                  💡 গুগলে যেকেউ আপনার স্কুল অনুসন্ধান করলে ঠিক এই প্রিভিউটি দেখতে পাবেন।
                </div>
              </div>

              {/* Card 2: Social Media (Facebook/WhatsApp) Preview */}
              <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                    <FaFacebookSquare style={{ color: '#1877f2' }} /> সোশ্যাল কার্ড প্রিভিউ (Facebook / WhatsApp)
                  </div>
                  <span style={{ fontSize: '11px', color: '#0284c7', background: '#e0f2fe', padding: '3px 8px', borderRadius: '20px', fontWeight: 600 }}>
                    OpenGraph
                  </span>
                </div>

                <div style={{ border: '1px solid #cbd5e1', borderRadius: '8px', overflow: 'hidden', background: '#f8fafc' }}>
                  <div style={{ height: '140px', background: '#0a2558', position: 'relative', overflow: 'hidden' }}>
                    <img 
                      src={cmsData.seo?.ogImage || cmsData.slides?.[0]?.bgImg || cmsData.logoUrl || 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop'} 
                      alt="Social Share Thumbnail" 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div style={{ position: 'absolute', bottom: 6, right: 8, background: 'rgba(0,0,0,0.6)', color: '#fff', fontSize: '10px', padding: '2px 6px', borderRadius: '4px' }}>
                      1200 × 630
                    </div>
                  </div>
                  <div style={{ padding: '12px', background: '#ffffff' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '3px' }}>
                      {cmsData.customDomain || (typeof window !== 'undefined' ? window.location.hostname : 'mahinerp-school.pages.dev')}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', lineHeight: 1.3, marginBottom: '4px' }}>
                      {cmsData.seo?.title || `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'বিদ্যালয় বাতায়ন'} | ${cmsData.sloganBn || 'ডিজিটাল বাতায়ন'}`}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {cmsData.seo?.description || (cmsData.about?.description ? cmsData.about.description.slice(0, 120) : `${cmsData.schoolNameBn || 'আমাদের বিদ্যালয়'} এর অফিসিয়াল ডিজিটাল শিক্ষা বাতায়ন।`)}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '10px' }}>
                  💬 ফেসবুক বা মেসেঞ্জার বা হোয়াটসঅ্যাপে ওয়েবসাইটের লিঙ্ক শেয়ার করলে এই ছবিটি ও তথ্য ভেসে উঠবে।
                </div>
              </div>

            </div>

            {/* ═══ FORM INPUTS SECTION ═══ */}
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                📝 মৌলিক মেটা ট্যাগ ও বিবরণ (Meta Tags)
              </h3>

              {/* Meta Title */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className={styles.label} style={{ margin: 0, fontWeight: 700 }}>
                    মেটা টাইটেল (SEO Title)
                  </label>
                  <span style={{ 
                    fontSize: '12px', 
                    fontWeight: 600,
                    color: (cmsData.seo?.title?.length || 0) > 60 ? '#dc2626' : (cmsData.seo?.title?.length || 0) >= 30 ? '#059669' : '#64748b' 
                  }}>
                    {cmsData.seo?.title?.length || 0} / ৬০ অক্ষর (সুপারিশকৃত: ৩০-৬০ অক্ষর)
                  </span>
                </div>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={`যেমন: ${cmsData.schoolNameBn || 'ফারুক নগর ইসমাইল বেপারি উচ্চ বিদ্যালয়'} | ডিজিটাল শিক্ষা বাতায়ন ও অনলাইন ভর্তি`}
                  value={cmsData.seo?.title || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, title: e.target.value }
                  })}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    খালি রাখলে স্বয়ংক্রিয়ভাবে প্রতিষ্ঠানের নাম ও স্লোগান ব্যবহার হবে।
                  </span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#0f766e', fontSize: '12px', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                    onClick={() => {
                      const autoTitle = `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'বিদ্যালয়'} | ডিজিটাল শিক্ষা বাতায়ন (EIIN: ${cmsData.eiin || 'N/A'})`;
                      setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, title: autoTitle }
                      });
                    }}
                  >
                    স্বয়ংক্রিয় টাইটেল বসান
                  </button>
                </div>
              </div>

              {/* Meta Description */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className={styles.label} style={{ margin: 0, fontWeight: 700 }}>
                    মেটা বিবরণ (Meta Description - Google Snippet)
                  </label>
                  <span style={{ 
                    fontSize: '12px', 
                    fontWeight: 600,
                    color: (cmsData.seo?.description?.length || 0) > 160 ? '#dc2626' : (cmsData.seo?.description?.length || 0) >= 110 ? '#059669' : '#d97706' 
                  }}>
                    {cmsData.seo?.description?.length || 0} / ১৬০ অক্ষর (আদর্শ: ১১০-১৫৫ অক্ষর)
                  </span>
                </div>
                <textarea
                  rows="3"
                  className={styles.textarea}
                  placeholder="আপনার বিদ্যালয় সম্পর্কে ১৫০-১৬০ অক্ষরের একটি আকর্ষণীয় বিবরণ লিখুন..."
                  value={cmsData.seo?.description || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, description: e.target.value }
                  })}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    গুগল সার্চ ফলাফলে শিরোনামের নিচে এই ২ লাইন কথা প্রদর্শিত হয়।
                  </span>
                  <button
                    type="button"
                    style={{ 
                      background: '#ecfdf5', 
                      color: '#047857', 
                      border: '1px solid #a7f3d0', 
                      borderRadius: '6px', 
                      padding: '4px 10px', 
                      fontSize: '12px', 
                      fontWeight: 600, 
                      cursor: 'pointer' 
                    }}
                    onClick={() => {
                      const autoDesc = `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'আমাদের প্রতিষ্ঠান'} এর অফিশিয়াল শিক্ষা বাতায়ন। অনলাইন ভর্তি, নোটিশ বোর্ড, ফলাফল, রুটিন ও শিক্ষকদের পরিচিতি। EIIN: ${cmsData.eiin || 'N/A'}`;
                      setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, description: autoDesc.slice(0, 155) }
                      });
                    }}
                  >
                    ✨ স্বয়ংক্রিয় এসইও বিবরণ তৈরি করুন
                  </button>
                </div>
              </div>

              {/* SEO Keywords */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <label className={styles.label} style={{ fontWeight: 700 }}>
                  এসইও কী-ওয়ার্ডসমূহ (SEO Keywords)
                </label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="কমা দিয়ে কী-ওয়ার্ড লিখুন, যেমন: ফারুক নগর স্কুল, অনলাইন ভর্তি ২০২৬, পরীক্ষার ফলাফল, EIIN 134040"
                  value={cmsData.seo?.keywords || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, keywords: e.target.value }
                  })}
                />
                <div style={{ marginTop: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600, marginRight: '8px' }}>
                    এক ক্লিকে যোগ করুন:
                  </span>
                  {[
                    cmsData.schoolNameBn,
                    cmsData.schoolNameEn,
                    cmsData.eiin ? `EIIN ${cmsData.eiin}` : '',
                    'অনলাইন ভর্তি',
                    'নোটিশ বোর্ড',
                    'শিক্ষক পরিচিতি',
                    'পরীক্ষার ফলাফল',
                    'ডিজিটাল বাতায়ন',
                    cmsData.topAddress ? cmsData.topAddress.split(',')[0].trim() : ''
                  ].filter(Boolean).map((chip, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      style={{
                        background: '#f1f5f9',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '16px',
                        padding: '3px 10px',
                        fontSize: '11px',
                        marginRight: '6px',
                        marginBottom: '4px',
                        cursor: 'pointer'
                      }}
                      onClick={() => {
                        const existing = (cmsData.seo?.keywords || '').trim();
                        if (existing.includes(chip)) return;
                        const nextKeywords = existing ? `${existing}, ${chip}` : chip;
                        setCmsData({
                          ...cmsData,
                          seo: { ...cmsData.seo, keywords: nextKeywords }
                        });
                      }}
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              {/* Social Share Image (OG Image) */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <label className={styles.label} style={{ fontWeight: 700 }}>
                  সোশ্যাল শেয়ার প্রিভিউ ব্যানার (Open Graph Image)
                </label>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ width: '120px', height: '68px', borderRadius: '8px', border: '1px solid #cbd5e1', overflow: 'hidden', background: '#0f172a' }}>
                    <img 
                      src={cmsData.seo?.ogImage || cmsData.slides?.[0]?.bgImg || cmsData.logoUrl || 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=800&auto=format&fit=crop'} 
                      alt="OG Preview" 
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: '220px' }}>
                    <label className={styles.uploadBtn} style={{ padding: '8px 16px', display: 'inline-flex', cursor: 'pointer' }}>
                      <MdCloudUpload />
                      {uploadingField === 'seoOgImage' ? 'আপলোড হচ্ছে...' : 'নতুন ব্যানার আপলোড'}
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={e => handleImageUpload(e, 'seoOgImage')}
                      />
                    </label>
                    <input
                      type="text"
                      className={styles.input}
                      style={{ marginTop: '8px', fontSize: '12px' }}
                      placeholder="অথবা সরাসরি ছবির URL পেস্ট করুন"
                      value={cmsData.seo?.ogImage || ''}
                      onChange={e => setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, ogImage: e.target.value }
                      })}
                    />
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      সুপারিশকৃত সাইজ: ১২০০ × ৬৩০ পিক্সেল (JPG বা PNG)। খালি রাখলে প্রথম স্লাইডার ইমেজটি স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* ═══ ADVANCED SEARCH ENGINE & VERIFICATION SECTION ═══ */}
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ⚙️ ইনডেক্সিং পলিসি ও গুগল ওয়েবমাস্টার ভেরিফিকেশন (Google Webmaster)
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                
                {/* Search Engine Robots Indexing Policy */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    রোবট ইনডেক্সিং পলিসি (Search Robots Directive)
                  </label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', background: cmsData.seo?.indexingMode !== 'noindex' ? '#f0fdf4' : '#fff', border: '1px solid #cbd5e1', padding: '10px 14px', borderRadius: '8px' }}>
                      <input
                        type="radio"
                        name="indexingMode"
                        value="index"
                        checked={cmsData.seo?.indexingMode !== 'noindex'}
                        onChange={() => setCmsData({
                          ...cmsData,
                          seo: { ...cmsData.seo, indexingMode: 'index' }
                        })}
                      />
                      <div>
                        <strong>গুগল সার্চে দেখাবে (Index, Follow) - সুপারিশকৃত</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>গুগল, বিং সহ সব সার্চ ইঞ্জিন ওয়েবসাইট ক্রল ও প্রদর্শন করবে।</div>
                      </div>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px', background: cmsData.seo?.indexingMode === 'noindex' ? '#fef2f2' : '#fff', border: '1px solid #cbd5e1', padding: '10px 14px', borderRadius: '8px' }}>
                      <input
                        type="radio"
                        name="indexingMode"
                        value="noindex"
                        checked={cmsData.seo?.indexingMode === 'noindex'}
                        onChange={() => setCmsData({
                          ...cmsData,
                          seo: { ...cmsData.seo, indexingMode: 'noindex' }
                        })}
                      />
                      <div>
                        <strong style={{ color: '#b91c1c' }}>সার্চ ইঞ্জিন থেকে লুকিয়ে রাখুন (Noindex, Nofollow)</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>যদি ওয়েবসাইট এখনো নির্মাণাধীন থাকে এবং গুগলে দেখাতে না চান।</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Canonical URL */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    ক্যানোনিকাল ডোমেইন URL (Canonical URL)
                  </label>
                  <input
                    type="url"
                    className={styles.input}
                    placeholder="যেমন: https://fnibhs.thakurgaonshop.com"
                    value={cmsData.seo?.canonicalUrl || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, canonicalUrl: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    কাস্টম ডোমেইন ও সাবডোমেইন ডুপ্লিকেট কন্টেন্ট সমস্যা প্রতিরোধে মূল ডোমেইন URL এখানে দিন। খালি রাখলে স্বয়ংক্রিয় মূল লিঙ্ক ধরে নিবে।
                  </div>
                </div>

                {/* Google Search Console Verification */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    গুগল সার্চ কনসোল ভেরিফিকেশন কোড (Google Site Verification)
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="HTML tag content কোড, যেমন: aBc123XyZ-9876543210"
                    value={cmsData.seo?.googleSiteVerification || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, googleSiteVerification: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    Google Search Console &gt; HTML Tag ভেরিফিকেশন অপশনের <code>content="..."</code> এর ভেতরের কোডটি পেস্ট করুন।
                  </div>
                </div>

                {/* Google Analytics 4 (GA4) */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    গুগল এনালিটিক্স মেজারমেন্ট আইডি (Google Analytics GA4 ID)
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="যেমন: G-XXXXXXXXXX"
                    value={cmsData.seo?.googleAnalyticsId || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, googleAnalyticsId: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    ওয়েবসাইটে কতজন ভিজিটর এসেছে ও কোন পেজ পড়ছে তা ট্র্যাক করতে GA4 মেজারমেন্ট আইডি দিন।
                  </div>
                </div>

              </div>
            </div>

            {/* ═══ GOOGLE SCHEMA.ORG STRUCTURED DATA STATUS ═══ */}
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '20px', display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#16a34a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                ✓
              </div>
              <div>
                <h4 style={{ margin: '0 0 6px 0', color: '#166534', fontSize: '15px', fontWeight: 700 }}>
                  Schema.org Structured Data (EducationalOrganization) স্বয়ংক্রিয়ভাবে সক্রিয় রয়েছে
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#15803d', lineHeight: '1.6' }}>
                  গুগল সার্চ ইঞ্জিনকে আপনার প্রতিষ্ঠান সম্পর্কে স্পষ্ট ধারণা দিতে ও গুগল নলেজ প্যানেলে প্রদর্শিত করতে Schema.org JSON-LD ডেটা স্বয়ংক্রিয়ভাবে প্রতিটি পেজে ইনজেক্ট করা রয়েছে। এতে বিদ্যালয়ের EIIN নম্বর, যোগাযোগ, লোগো ও সোশ্যাল প্রোফাইল নির্ভুলভাবে শনাক্ত হবে।
                </p>
              </div>
            </div>

          </div>
        )}

        {/* ════════ BOTTOM ACTION BAR ════════ */}
        <div className={styles.bottomActionBar}>
          <a 
            href={publicWebsiteUrl} 
            target="_blank" 
            rel="noopener noreferrer" 
            className={styles.previewBtn}
          >
            <MdOpenInNew /> প্রিভিউ দেখুন
          </a>
          <button 
            className={styles.saveBtnTop}
            onClick={handleSaveAll}
            disabled={saving}
          >
            <MdSave /> {saving ? 'সংরক্ষণ হচ্ছে...' : 'সকল তথ্য সংরক্ষণ করুন'}
          </button>
        </div>
      </div>

      {/* ════════ MODAL: ADMISSION APPLICANT DETAILS ════════ */}
      {selectedAdmission && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedAdmission(null)}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setSelectedAdmission(null)}>✕</button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div>
                <span className={styles.sectionBadge} style={{ background: '#f0fdfa', color: '#0f766e' }}>
                  ট্র্যাকিং: {selectedAdmission.trackingId || 'N/A'}
                </span>
                <h3 style={{ fontSize: '20px', fontWeight: 800, margin: '6px 0 0', color: '#0f172a' }}>
                  {selectedAdmission.studentNameBn}
                </h3>
                {selectedAdmission.studentNameEn && (
                  <div style={{ fontSize: '13px', color: '#64748b' }}>{selectedAdmission.studentNameEn}</div>
                )}
              </div>
              <div>
                {selectedAdmission.status === 'approved' ? (
                  <span className={styles.badgeApproved}>অনুমোদিত</span>
                ) : selectedAdmission.status === 'rejected' ? (
                  <span className={styles.badgeRejected}>বাতিল</span>
                ) : (
                  <span className={styles.badgePending}>অপেক্ষমান</span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '18px', fontSize: '13.5px' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>ভর্তি ইচ্ছুক শ্রেণি:</span>
                <strong style={{ color: '#0f766e', fontSize: '15px' }}>{selectedAdmission.desiredClass}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>লিঙ্গ:</span>
                <strong>{selectedAdmission.gender || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>পিতার নাম:</span>
                <strong>{selectedAdmission.fatherName || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>মাতার নাম:</span>
                <strong>{selectedAdmission.motherName || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>মোবাইল নম্বর:</span>
                <strong style={{ color: '#0284c7' }}>{selectedAdmission.mobile}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>অভিভাবকের বিকল্প ফোন:</span>
                <strong>{selectedAdmission.guardianMobile || '—'}</strong>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>ঠিকানা:</span>
                <strong>{selectedAdmission.address || '—'}</strong>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>পূর্ববর্তী বিদ্যালয়:</span>
                <strong>{selectedAdmission.previousSchool || '—'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleUpdateAdmissionStatus(selectedAdmission.id, 'approved')}
                  style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', padding: '6px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <MdCheck /> অনুমোদন
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateAdmissionStatus(selectedAdmission.id, 'rejected')}
                  style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '6px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <MdClose /> বাতিল
                </button>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handlePrintAdmissionSlip(selectedAdmission)}
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '7px 16px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <MdPrint /> ভর্তি স্লিপ প্রিন্ট
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAdmission(null)}
                  style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '7px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ CUSTOM PAGE CREATE / EDIT MODAL ════════ */}
      {customPageModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(3px)' }}>
          <div style={{ background: '#ffffff', width: '100%', maxWidth: '840px', maxHeight: '92vh', borderRadius: '16px', overflowY: 'auto', padding: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f766e', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MdArticle /> {editingCustomPage ? 'কাস্টম পেজ সম্পাদনা' : 'নতুন কাস্টম পেজ তৈরি (সর্বোচ্চ ১৫টি)'}
              </h3>
              <button 
                type="button" 
                onClick={() => setCustomPageModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>পেজের শিরোনাম (Title) *</label>
                <input 
                  type="text" 
                  className={styles.input}
                  placeholder="যেমন: কম্পিউটার ল্যাব ও বিজ্ঞানাগার"
                  value={customPageForm.title}
                  onChange={e => {
                    const newTitle = e.target.value;
                    const autoSlug = newTitle
                      .trim()
                      .toLowerCase()
                      .replace(/[^\w\u0980-\u09FF-]+/g, '-')
                      .replace(/^-+|-+$/g, '');
                    setCustomPageForm({
                      ...customPageForm,
                      title: newTitle,
                      slug: editingCustomPage ? customPageForm.slug : (autoSlug || customPageForm.slug)
                    });
                  }}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>URL স্লাগ (Slug) *</label>
                <input 
                  type="text" 
                  className={styles.input}
                  style={{ fontFamily: 'monospace' }}
                  placeholder="যেমন: computer-lab"
                  value={customPageForm.slug}
                  onChange={e => setCustomPageForm({ ...customPageForm, slug: e.target.value })}
                />
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                  লিংক হবে: /{schoolId}/page/<strong>{customPageForm.slug || 'slug'}</strong>
                </div>
              </div>
            </div>

            {/* Banner Cover Image */}
            <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
              <label className={styles.label}>কভার / ব্যানার ছবি (ঐচ্ছিক)</label>
              <div className={styles.imageUploadBox}>
                {customPageForm.bannerImage ? (
                  <img src={customPageForm.bannerImage} alt="Banner Preview" style={{ width: '120px', height: '65px', objectFit: 'cover', borderRadius: '6px' }} />
                ) : (
                  <div style={{ width: '120px', height: '65px', background: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#64748b' }}>
                    ছবি নেই
                  </div>
                )}
                <div>
                  <label className={styles.uploadBtn}>
                    <MdCloudUpload /> {uploadingField === 'customPageBanner' ? 'আপলোড হচ্ছে...' : 'কভার ছবি আপলোড'}
                    <input 
                      type="file" 
                      accept="image/*" 
                      style={{ display: 'none' }}
                      onChange={e => handleImageUpload(e, 'customPageBanner')}
                    />
                  </label>
                  <input 
                    type="text" 
                    className={styles.input}
                    style={{ marginTop: '8px', fontSize: '12px' }}
                    placeholder="অথবা সরাসরি ইমেজ URL পেস্ট করুন"
                    value={customPageForm.bannerImage}
                    onChange={e => setCustomPageForm({ ...customPageForm, bannerImage: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Content Editor with Multi-Mode (Text, HTML/CSS, Preview) */}
            <div className={styles.formGroup} style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                <label className={styles.label} style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>
                  পেজের কনটেন্ট ও ডিজাইন (Content & Design) *
                </label>
                {/* Editor Mode Tabs */}
                <div style={{ display: 'flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <button
                    type="button"
                    onClick={() => setCustomPageEditorMode('text')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: customPageEditorMode === 'text' ? '#ffffff' : 'transparent',
                      color: customPageEditorMode === 'text' ? '#0f766e' : '#64748b',
                      boxShadow: customPageEditorMode === 'text' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      transition: 'all 0.2s'
                    }}
                  >
                    <MdTextFields /> সাধারণ টেক্সট
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomPageEditorMode('html')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: customPageEditorMode === 'html' ? '#0f172a' : 'transparent',
                      color: customPageEditorMode === 'html' ? '#38bdf8' : '#64748b',
                      boxShadow: customPageEditorMode === 'html' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      transition: 'all 0.2s'
                    }}
                  >
                    <MdCode /> HTML ও CSS কোড
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomPageEditorMode('preview')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: customPageEditorMode === 'preview' ? '#0284c7' : 'transparent',
                      color: customPageEditorMode === 'preview' ? '#ffffff' : '#64748b',
                      boxShadow: customPageEditorMode === 'preview' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                      transition: 'all 0.2s'
                    }}
                  >
                    <MdVisibility /> লাইভ প্রিভিউ
                  </button>
                </div>
              </div>

              {/* Quick Snippets Bar (Visible in HTML mode) */}
              {customPageEditorMode === 'html' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '8px', padding: '8px 10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>রেডি কোড স্নপেট:</span>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_CARD)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + স্টাইলিশ কার্ড
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_GRID)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + ২-কলাম গ্রিড
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_TABLE)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + টেবিল
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_ALERT)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + অ্যালার্ট বক্স
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_VIDEO)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + ইউটিউব ভিডিও
                  </button>
                </div>
              )}

              {/* Editor Modes Rendering */}
              {customPageEditorMode === 'preview' ? (
                <div style={{ border: '2px dashed #0284c7', borderRadius: '10px', padding: '18px', background: '#ffffff', minHeight: '260px', maxHeight: '420px', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#0284c7' }}>👁️ প্রিভিউ মোড (ওয়েবসাইটে যেমন দেখাবে)</span>
                    <button
                      type="button"
                      onClick={() => setCustomPageEditorMode('html')}
                      style={{ padding: '3px 10px', fontSize: '11px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                    >
                      কোড এডিটরে ফিরুন
                    </button>
                  </div>
                  {customPageForm.bannerImage && (
                    <img 
                      src={customPageForm.bannerImage} 
                      alt="Banner Preview" 
                      style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', borderRadius: '8px', marginBottom: '14px' }} 
                    />
                  )}
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f766e', margin: '0 0 14px' }}>
                    {customPageForm.title || 'পেজের শিরোনাম'}
                  </h2>
                  {customPageForm.content ? (
                    /<[a-z][\s\S]*>/i.test(customPageForm.content) ? (
                      <div 
                        style={{ fontSize: '14px', lineHeight: 1.7, color: '#334155' }}
                        dangerouslySetInnerHTML={{ __html: customPageForm.content }}
                      />
                    ) : (
                      <div style={{ fontSize: '14px', lineHeight: 1.7, color: '#334155', whiteSpace: 'pre-line' }}>
                        {customPageForm.content}
                      </div>
                    )
                  ) : (
                    <div style={{ textAlign: 'center', padding: '40px 10px', color: '#94a3b8', fontStyle: 'italic', fontSize: '13px' }}>
                      (কোনো কনটেন্ট লেখা হয়নি। টেক্সট বা HTML কোড লিখুন এবং প্রিভিউ দেখুন)
                    </div>
                  )}
                </div>
              ) : customPageEditorMode === 'html' ? (
                <div>
                  <textarea 
                    rows={12}
                    placeholder="<!-- এখানে সম্পূর্ণ HTML এবং CSS কোড লিখুন -->&#10;<style>&#10;  .my-title { color: #0f766e; font-weight: bold; }&#10;</style>&#10;&#10;<div class='my-title'>&#10;  স্বাগতম আমাদের নতুন পেজে&#10;</div>"
                    value={customPageForm.content}
                    onChange={e => setCustomPageForm({ ...customPageForm, content: e.target.value })}
                    style={{
                      width: '100%',
                      fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                      fontSize: '13px',
                      background: '#090d16',
                      color: '#38bdf8',
                      padding: '12px 14px',
                      borderRadius: '8px',
                      border: '1px solid #1e293b',
                      lineHeight: '1.6',
                      boxSizing: 'border-box',
                      resize: 'vertical'
                    }}
                    spellCheck="false"
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '11.5px', color: '#64748b' }}>
                    <span>💡 <strong>টিপস:</strong> আপনি সরাসরি <code>&lt;style&gt;...&lt;/style&gt;</code> ট্যাগ সহ <code>&lt;div&gt;</code>, <code>&lt;table&gt;</code>, <code>&lt;iframe&gt;</code> কোড লিখতে পারেন।</span>
                    <button 
                      type="button" 
                      onClick={() => setCustomPageEditorMode('preview')} 
                      style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      প্রিভিউ দেখুন ↗
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <textarea 
                    className={styles.textarea}
                    rows={8}
                    placeholder="এখানে পেজের বিস্তারিত বিবরণ লিখুন। নতুন প্যারাগ্রাফ লিখতে এন্টার চাপুন।&#10;টিপস:&#10;# প্রধান শিরোনাম&#10;## উপ-শিরোনাম&#10;* বুলেট পয়েন্ট"
                    value={customPageForm.content}
                    onChange={e => setCustomPageForm({ ...customPageForm, content: e.target.value })}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '11.5px', color: '#64748b' }}>
                    <span>পেজের সাধারণ প্যারাগ্রাফ বা বুলেট পয়েন্ট আকারে লিখুন।</span>
                    <button 
                      type="button" 
                      onClick={() => setCustomPageEditorMode('html')} 
                      style={{ background: 'none', border: 'none', color: '#0f766e', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      HTML/CSS কোড মোডে রূপান্তর করুন ↗
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Published Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
              <input 
                type="checkbox" 
                id="pagePublishedCheck"
                checked={customPageForm.published}
                onChange={e => setCustomPageForm({ ...customPageForm, published: e.target.checked })}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <label htmlFor="pagePublishedCheck" style={{ fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
                পেজটি পাবলিকলি প্রকাশ করুন (Published)
              </label>
            </div>

            {/* Modal Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
              <button 
                type="button" 
                className={styles.saveBtnTop}
                style={{ background: '#64748b' }}
                onClick={() => setCustomPageModalOpen(false)}
              >
                বাতিল
              </button>
              <button 
                type="button" 
                className={styles.saveBtnTop}
                style={{ background: '#0f766e', opacity: savingCustomPage ? 0.7 : 1, cursor: savingCustomPage ? 'wait' : 'pointer' }}
                onClick={handleSaveCustomPage}
                disabled={savingCustomPage}
              >
                <MdCheckCircle /> {savingCustomPage ? 'সংরক্ষণ হচ্ছে...' : (editingCustomPage ? 'পেজ আপডেট করুন' : 'পেজ সংরক্ষণ করুন')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebsiteCmsManager;
