import React, { useState, useEffect } from 'react';
import { db, defaultDb, getDedicatedTenantFirebase, primaryFirebaseConfig } from '../firebase/config';
import { collection, getDocs, doc, setDoc, updateDoc, deleteDoc, getDoc, query, where, orderBy, limit, addDoc, getCountFromServer } from 'firebase/firestore';
import { useLocation, useNavigate } from 'react-router-dom';
import styles from './SuperAdmin.module.css';
import { 
  MdOutlineBusiness, MdRefresh, MdWarning, MdMail, MdEdit, MdDelete, 
  MdPause, MdPlayArrow, MdDownload, MdUpload, MdCloudSync, MdCheckCircle, 
  MdSpeed, MdPalette, MdSettings, MdContentCopy, MdDns, MdLink, MdCheck, MdClose,
  MdLogin, MdVpnKey, MdSms, MdCampaign, MdReceiptLong, MdManageHistory, MdWifi, MdWifiOff,
  MdPersonAdd, MdAssessment, MdAttachMoney, MdLockOpen, MdLock
} from 'react-icons/md';
import { useAuth } from '../context/AuthContext';
import { deepDeleteTenant, exportTenantData, importTenantData, renameTenantId } from '../utils/tenantManager';
import { testDedicatedConnection, seedTenantStructure, cloneTenantToDedicated } from '../utils/tenantFirebase';
import { uploadImageSmart, invalidateCloudinaryCache } from '../utils/imageUploadHelper';
import { 
  backupSchoolToDrive, testDriveAccess, extractDriveFolderId, cleanPrivateKeyPem, 
  extractClientEmailFromInput, signInWithGoogleDriveScope, requestGisDriveToken, 
  createDriveFolder, calculateNextBackupDate, formatBackupScheduleText, getNextBackupDisplayText 
} from '../utils/googleDriveBackup';
import { 
  backupSchoolToCloudinary, testCloudinaryBackupAccess, DEFAULT_CLOUDINARY_BACKUP_CONFIG 
} from '../utils/cloudinaryBackup';

const SAMPLE_RESPONSIVE_SLIDER_HTML = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>আধুনিক স্কুল ম্যানেজমেন্ট সিস্টেম</title>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
    body { background: #0a0e1a; color: #f8fafc; overflow-x: hidden; }
    
    /* Top Navbar */
    .navbar { display: flex; justify-content: space-between; align-items: center; padding: 18px 6%; background: rgba(10, 14, 26, 0.95); position: sticky; top: 0; z-index: 100; border-bottom: 1px solid rgba(255,255,255,0.08); backdrop-filter: blur(10px); }
    .nav-brand { font-size: 22px; font-weight: 800; color: #38bdf8; display: flex; align-items: center; gap: 10px; text-decoration: none; }
    .nav-links { display: flex; gap: 20px; align-items: center; }
    .nav-link { color: #cbd5e1; text-decoration: none; font-size: 14px; font-weight: 600; transition: color 0.3s; }
    .nav-link:hover { color: #38bdf8; }
    .btn-login { background: linear-gradient(135deg, #0284c7, #2563eb); color: #fff; padding: 10px 22px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 700; transition: all 0.3s; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 15px rgba(2,132,199,0.3); }
    .btn-login:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(2,132,199,0.5); }
    
    /* Hero Slider Container */
    .slider-wrapper { position: relative; width: 100%; min-height: 580px; overflow: hidden; display: flex; align-items: center; }
    .slide { position: absolute; inset: 0; opacity: 0; visibility: hidden; transition: opacity 0.8s ease-in-out, visibility 0.8s; display: flex; align-items: center; padding: 0 8%; background-size: cover; background-position: center; }
    .slide.active { opacity: 1; visibility: visible; }
    .slide::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(10,14,26,0.96) 0%, rgba(10,14,26,0.75) 55%, rgba(10,14,26,0.4) 100%); z-index: 1; }
    
    .slide-content { position: relative; z-index: 2; max-width: 680px; }
    .badge { display: inline-block; padding: 6px 16px; background: rgba(56,189,248,0.15); border: 1px solid rgba(56,189,248,0.3); color: #38bdf8; border-radius: 30px; font-size: 13px; font-weight: 700; margin-bottom: 16px; }
    .slide-title { font-size: clamp(30px, 5vw, 50px); font-weight: 900; line-height: 1.25; margin-bottom: 18px; color: #ffffff; }
    .slide-title span { color: #38bdf8; }
    .slide-desc { font-size: 15.5px; line-height: 1.6; color: #94a3b8; margin-bottom: 28px; }
    .slide-actions { display: flex; gap: 14px; flex-wrap: wrap; }
    .btn-primary { background: linear-gradient(135deg, #0284c7, #2563eb); color: #fff; padding: 13px 26px; border-radius: 8px; text-decoration: none; font-size: 15px; font-weight: 700; transition: 0.3s; }
    .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(2,132,199,0.4); }
    .btn-outline { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.2); color: #fff; padding: 13px 24px; border-radius: 8px; text-decoration: none; font-size: 15px; font-weight: 600; transition: 0.3s; }
    .btn-outline:hover { background: rgba(255,255,255,0.15); }
    
    /* Slider Controls */
    .slider-arrows { position: absolute; bottom: 35px; right: 6%; z-index: 10; display: flex; gap: 10px; }
    .arrow-btn { width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.2); color: #fff; font-size: 16px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: 0.3s; }
    .arrow-btn:hover { background: #38bdf8; color: #0a0e1a; }
    
    /* Quick Feature Highlights */
    .features-section { padding: 60px 6%; background: #060911; }
    .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 24px; }
    .feature-card { background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255,255,255,0.06); padding: 26px; border-radius: 14px; transition: 0.3s; }
    .feature-card:hover { transform: translateY(-5px); border-color: rgba(56,189,248,0.3); }
    .feature-icon { font-size: 30px; color: #38bdf8; margin-bottom: 14px; }
    .feature-title { font-size: 18px; font-weight: 700; margin-bottom: 8px; color: #f1f5f9; }
    .feature-text { font-size: 13.5px; color: #94a3b8; line-height: 1.5; }
    
    /* Footer */
    .footer { padding: 40px 6%; text-align: center; border-top: 1px solid rgba(255,255,255,0.08); font-size: 14px; color: #64748b; background: #030712; }
    .footer a { color: #38bdf8; text-decoration: none; font-weight: 600; }
    
    @media (max-width: 768px) {
      .nav-links { display: none; }
      .slider-wrapper { min-height: 480px; }
      .slide-title { font-size: 28px; }
      .slider-arrows { right: 50%; transform: translateX(50%); bottom: 20px; }
    }
  </style>
</head>
<body>
  <!-- Header / Navbar -->
  <nav class="navbar">
    <a href="/" class="nav-brand"><i class="fa-solid fa-graduation-cap"></i> Mahin ERP</a>
    <div class="nav-links">
      <a href="#features" class="nav-link">ফিচারসমূহ</a>
      <a href="/portalerp" class="nav-link">টিচার ও স্টুডেন্ট পোর্টাল</a>
      <a href="/schoolerp" class="btn-login"><i class="fa-solid fa-right-to-bracket"></i> স্কুল এডমিন লগইন</a>
    </div>
  </nav>

  <!-- Hero Slider -->
  <div class="slider-wrapper">
    <!-- Slide 1 -->
    <div class="slide active" style="background-image: url('https://images.unsplash.com/photo-1580582932707-520aed937b7b?auto=format&fit=crop&w=1600&q=80')">
      <div class="slide-content">
        <span class="badge">🚀 অল-ইন-ওয়ান আধুনিক স্কুল ম্যানেজমেন্ট ইআরপি</span>
        <h1 class="slide-title">আধুনিক প্রযুক্তিতে পরিচালনা করুন আপনার <span>শিক্ষাপ্রতিষ্ঠান</span></h1>
        <p class="slide-desc">ভর্তি, ডিজিটাল বায়োমেট্রিক হাজিরা, স্বয়ংক্রিয় এসএমএস, ফি কালেকশন ও অনলাইন রেজাল্ট—সবকিছু এক প্ল্যাটফর্মে।</p>
        <div class="slide-actions">
          <a href="/schoolerp" class="btn-primary">স্কুল লগইন করুন</a>
          <a href="/portalerp" class="btn-outline">শিক্ষার্থী ও শিক্ষক পোর্টাল</a>
        </div>
      </div>
    </div>

    <!-- Slide 2 -->
    <div class="slide" style="background-image: url('https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=1600&q=80')">
      <div class="slide-content">
        <span class="badge">📱 মোবাইল ও পিডব্লিউএ অ্যাপ রেডি</span>
        <h1 class="slide-title">অভিভাবকদের কাছে পৌঁছে দিন <span>লাইভ আপডেট</span></h1>
        <p class="slide-desc">ক্লাস রুটিন, পরীক্ষার নোটিশ, বাড়ির কাজ এবং মাসিক ফি জমার রসিদ তাৎক্ষণিক দেখুন স্মার্ট পোর্টালে।</p>
        <div class="slide-actions">
          <a href="/portalerp" class="btn-primary">লাইভ পোর্টাল দেখুন</a>
          <a href="/schoolerp" class="btn-outline">অ্যাডমিন ড্যাশবোর্ড</a>
        </div>
      </div>
    </div>

    <!-- Controls -->
    <div class="slider-arrows">
      <button class="arrow-btn" onclick="prevSlide()" aria-label="Previous"><i class="fa-solid fa-chevron-left"></i></button>
      <button class="arrow-btn" onclick="nextSlide()" aria-label="Next"><i class="fa-solid fa-chevron-right"></i></button>
    </div>
  </div>

  <!-- Features Grid -->
  <section class="features-section" id="features">
    <div class="features-grid">
      <div class="feature-card">
        <div class="feature-icon"><i class="fa-solid fa-fingerprint"></i></div>
        <div class="feature-title">স্মার্ট ডিজিটাল হাজিরা</div>
        <div class="feature-text">বায়োমেট্রিক ডিভাইস ও মোবাইল পাঞ্চিংয়ের সাথে সাথে অভিভাবকদের ফোনে যায় অটো এসএমএস।</div>
      </div>
      <div class="feature-card">
        <div class="feature-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div>
        <div class="feature-title">৩-পার্ট অটো ইনভয়েস</div>
        <div class="feature-text">স্কুল কপি, স্টুডেন্ট কপি ও ব্যাংক কপি সমৃদ্ধ কিউআর কোড ভেরিফাইড ফি রসিদ তৈরি করুন।</div>
      </div>
      <div class="feature-card">
        <div class="feature-icon"><i class="fa-solid fa-award"></i></div>
        <div class="feature-title">ডিজিটাল রেজাল্ট ও গ্রেডিং</div>
        <div class="feature-text">শিক্ষা বোর্ডের মানদণ্ড অনুযায়ী জিপিএ, গ্রেড ও পজিশন সহ স্বয়ংক্রিয় প্রগ্রেসিভ মার্কশিট।</div>
      </div>
    </div>
  </section>

  <!-- Footer -->
  <footer class="footer">
    <div>© ২০২৬ Mahin ERP। সর্বস্বত্ব সংরক্ষিত।</div>
    <div style="margin-top: 8px;">
      পরিচালনায়: <a href="https://mahinerp.com">MahinERP Smart System</a>
    </div>
  </footer>

  <!-- Slider Script -->
  <script>
    let currentSlide = 0;
    const slides = document.querySelectorAll('.slide');
    function showSlide(index) {
      slides.forEach(s => s.classList.remove('active'));
      currentSlide = (index + slides.length) % slides.length;
      slides[currentSlide].classList.add('active');
    }
    function nextSlide() { showSlide(currentSlide + 1); }
    function prevSlide() { showSlide(currentSlide - 1); }
    setInterval(nextSlide, 5000);
  </script>
</body>
</html>`;

const SuperAdminDashboard = () => {
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { impersonateSchool, currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('overview'); // overview, list, hybrid, backup, sms, broadcast, add, subscriptions, logs, platform

  // SaaS Invoices & Subscriptions
  const [saasInvoices, setSaasInvoices] = useState([]);
  const [saasInvoiceModal, setSaasInvoiceModal] = useState({
    isOpen: false,
    schoolId: '',
    schoolName: '',
    plan: 'Standard / Growth (গ্রোথ প্ল্যান)',
    amount: '15000',
    method: 'bKash',
    trxId: '',
    durationMonths: 12,
    paymentDate: new Date().toISOString().split('T')[0],
    notes: 'বাৎসরিক ক্লাউড সাবস্ক্রিপশন ও সফটওয়্যার রক্ষণাবেক্ষণ ফি'
  });
  const [printMemoModal, setPrintMemoModal] = useState({ isOpen: false, invoice: null });

  // DNS Verification
  const [dnsVerification, setDnsVerification] = useState({});

  // SMS Gateway & Quotas
  const [smsGatewayStatus, setSmsGatewayStatus] = useState({ pinging: false, status: null, latency: null });
  const [smsModal, setSmsModal] = useState({
    isOpen: false,
    schoolId: '',
    schoolName: '',
    currentBalance: 0,
    currentQuota: 5000,
    actionType: 'add', // 'add' | 'deduct' | 'set'
    amount: 1000,
    notes: 'এসএমএস ব্যালেন্স সমন্বয়'
  });

  // Global Broadcast
  const [broadcastForm, setBroadcastForm] = useState({
    title: '',
    message: '',
    type: 'info',
    isActive: false,
    updatedAt: null
  });

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditFilter, setAuditFilter] = useState('');

  // Platform Metrics
  const [platformMetrics, setPlatformMetrics] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalRevenue: 0,
    loading: false
  });

  // Master SMS Gateway Configuration (Platform-wide SMS Account)
  const [masterSmsConfig, setMasterSmsConfig] = useState({
    masterSmsProvider: 'bulksmsbd',
    masterSmsApiKey: '',
    masterSenderId: '',
    masterSmsApiUrl: 'https://bulksmsbd.net/api/smsapi'
  });
  const [savingMasterSms, setSavingMasterSms] = useState(false);
  const [testSmsPhone, setTestSmsPhone] = useState('');
  const [testSmsMessage, setTestSmsMessage] = useState('Mahin ERP Master SMS Gateway Test Message.');
  const [sendingTestSms, setSendingTestSms] = useState(false);
  const [showMasterApiKey, setShowMasterApiKey] = useState(false);

  // New School Form
  const [sId, setSId] = useState('');
  const [sName, setSName] = useState('');
  const [sAdminEmail, setSAdminEmail] = useState('');
  const [sExpiry, setSExpiry] = useState('');
  const [sCustomDomain, setSCustomDomain] = useState('');
  const [sPassword, setSPassword] = useState('');
  const [sDriveFolderUrl, setSDriveFolderUrl] = useState('');

  // Modals
  const [editModal, setEditModal] = useState({ 
    isOpen: false, id: '', newId: '', schoolNameEn: '', schoolNameBn: '', adminEmail: '', expiry: '', customDomain: '', googleDriveFolderUrl: '' 
  });

  // Multi-Cloud Backup State (Google Drive + Cloudinary)
  const [backupConfig, setBackupConfig] = useState({
    authMethod: 'oauth', // 'oauth' | 'service_account'
    backupDestination: 'both', // 'cloudinary' | 'drive' | 'both'
    oauthEmail: '',
    oauthUserName: '',
    oauthToken: '',
    oauthExpiresAt: null,
    googleClientId: '',
    serviceAccountEmail: '',
    privateKey: '',
    masterFolderUrl: '',
    cloudinaryCloudName: 'jekaqst5',
    cloudinaryUploadPreset: 'school_preset',
    cloudinaryFolder: 'MahinERP_Backups',
    autoBackupEnabled: true,
    backupFrequency: 'weekly',
    backupDay: 'Friday',
    backupTime: '00:00',
    backupTarget: 'all',
    lastAutoBackupDate: null
  });
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [savingBackupConfig, setSavingBackupConfig] = useState(false);
  const [testingDrive, setTestingDrive] = useState(false);
  const [testDriveResult, setTestDriveResult] = useState(null);
  const [testingCloudinaryBackup, setTestingCloudinaryBackup] = useState(false);
  const [cloudinaryTestResult, setCloudinaryTestResult] = useState(null);
  const [creatingDriveFolder, setCreatingDriveFolder] = useState(false);
  const [backingUpSchoolId, setBackingUpSchoolId] = useState(null);
  const [backingUpCloudinarySchoolId, setBackingUpCloudinarySchoolId] = useState(null);
  const [jsonPasteModalOpen, setJsonPasteModalOpen] = useState(false);
  const [jsonKeyInput, setJsonKeyInput] = useState('');

  // Dedicated Firebase Config Modal
  const [firebaseModal, setFirebaseModal] = useState({
    isOpen: false,
    schoolId: '',
    schoolName: '',
    databaseType: 'Shared', // 'Shared' | 'Dedicated'
    planTier: 'Spark', // 'Spark' | 'Blaze'
    apiKey: '',
    projectId: '',
    authDomain: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  });
  const [testStatus, setTestStatus] = useState(null); // { loading, success, message }

  // School Customization Modal (Report card template, feature flags, custom domain, website theme)
  const [customModal, setCustomModal] = useState({
    isOpen: false,
    schoolId: '',
    schoolName: '',
    reportCardTemplate: 'classic', // 'classic' | 'modern' | 'madrasa' | 'creative' | 'standard'
    websiteTheme: 'govt', // 'govt' portal standard
    footerCreditText: '',
    footerCreditUrl: '',
    customDomain: '',
    modules: {
      hostel: true,
      hr: true,
      inventory: true,
      accounts: true,
      homework: true,
      notices: true,
      library: true,
      transport: true
    }
  });
  
  // Platform Settings
  const [platformSettings, setPlatformSettings] = useState({
    useCustomLandingHtml: false,
    customLandingHtml: '',
    title: 'স্কুল, মাদ্রাসা ও কলেজের সম্পূর্ণ ডিজিটাল অটোমেশন',
    heroBadge: '🎓 অল-ইন-ওয়ান আধুনিক স্কুল ম্যানেজমেন্ট ইআরপি',
    heroSubtitle: 'ভর্তি, স্মার্ট হাজিরা, ৩-পার্ট অটো ইনভয়েস, রেজাল্ট ও গ্রেডিং রিপোর্ট কার্ড, টিচার-স্টুডেন্ট পোর্টাল এবং মোবাইল অ্যাপ — আপনার শিক্ষাপ্রতিষ্ঠানের সকল কাজ এক ছাদের নিচে।',
    browserTabTitle: 'Mahin ERP',
    landingCardTitle: 'Mahin ERP 5 — স্মার্ট এডুকেশন ক্লাউড',
    landingCardSubtitle: 'শিক্ষা প্রতিষ্ঠান ব্যবস্থাপনা ও বায়োমেট্রিক ক্লাউড প্ল্যাটফর্ম',
    landingCardMessage: 'সফটওয়্যারের বিস্তারিত ফিচার, প্যাকেজ ও ডেমো দেখতে নিচের লিঙ্কে ভিজিট করুন:',
    landingRedirectUrl: 'https://thakurgaonshop.com',
    landingRedirectText: 'বিস্তারিত জানতে এখানে ক্লিক করুন',
    footerCreditText: 'MahinERP Smart System',
    footerCreditUrl: 'https://mahinerp.com',
    favicon: '',
    logo: '',
    cloudinaryCloudName: 'jekaqst5',
    cloudinaryUploadPreset: 'school_preset',
    demoVideoUrl: '',
    demoVideoTitle: 'Mahin ERP সম্পূর্ণ স্কুল সিস্টেম লাইভ ওভারভিউ',
    demoVideoLink: '',

    // Feature Showcase Images (Cloudinary)
    showcaseImg_invoice: '',
    showcaseImg_report: '',
    showcaseImg_pwa: '',
    showcaseImg_teacher: '',
    showcaseImg_student: '',
    showcaseImg_seatplan: '',
    
    // Pricing Discount
    pricingDiscountText: '২০% ছাড় (২ মাস ফ্রি)',
    
    // Plan 1: Starter
    plan1Name: 'Starter School (প্রাথমিক ও কিন্ডারগার্টেন)',
    plan1Badge: 'নতুন স্কুলের জন্য',
    plan1PriceMonthly: '১৫০০',
    plan1PriceYearly: '১২৫০',
    plan1YearlyTotal: '১৫,০০০',
    plan1Desc: 'ক্ষুদ্র কিন্ডারগার্টেন ও প্রাথমিক বিদ্যালয়ের প্রাথমিক অটোমেশনের জন্য।',
    plan1Features: 'সর্বোচ্চ ৩০০ জন শিক্ষার্থী ও ১৫ জন শিক্ষক\nদৈনিক ডিজিটাল হাজিরা ও অভিভাবক এসএমএস\nস্টুডেন্ট ফি কালেকশন ও রসিদ প্রিন্ট\nবেসিক রেজাল্ট ও মার্কশিট জেনারেটর\nপ্রতি মাসে ১০০ টি ফ্রি এসএমএস ক্রেডিট\nস্ট্যান্ডার্ড সাবডোমেন এক্সেস\nহোয়াটসঅ্যাপ ও ফোন সাপোর্ট',
    
    // Plan 2: Growth
    plan2Name: 'Standard / Growth (গ্রোথ প্ল্যান)',
    plan2Badge: 'সর্বাধিক জনপ্রিয়',
    plan2PriceMonthly: '৩৫০০',
    plan2PriceYearly: '২৯১৬',
    plan2YearlyTotal: '৩৫,০০০',
    plan2Desc: 'মাধ্যমিক বিদ্যালয়, হাই স্কুল ও বড় মাদ্রাসার জন্য পূর্ণাঙ্গ স্মার্ট সলিউশন।',
    plan2Features: 'সর্বোচ্চ ১,০০০ জন শিক্ষার্থী ও ৫০ জন শিক্ষক\n৩-পার্ট স্মার্ট অটো ইনভয়েস ও ফি ট্র্যাকিং\nঅফিসিয়াল ডিজিটাল রিপোর্ট কার্ড ও গ্রেডিং শিট\nশিক্ষক ও কর্মচারী ডেডিকেটেড পোর্টাল\nশিক্ষার্থী ও অভিভাবক লাইভ পোর্টাল\nইনস্টলযোগ্য প্রগ্রেসিভ ওয়েব অ্যাপ (PWA)\nসিট প্ল্যান ও ডিজিটাল অ্যাডমিট কার্ড জেনারেটর\nঅনলাইন ভর্তি ফরম ও স্কুল ডায়নামিক ওয়েবসাইট\nপ্রতি মাসে ৫০০ টি ফ্রি এসএমএস ক্রেডিট\n২৪/৭ প্রায়োরিটি ফোন ও রিমোট সাপোর্ট',
    
    // Plan 3: Enterprise
    plan3Name: 'Enterprise / Multi-Campus (এন্টারপ্রাইজ)',
    plan3Badge: 'সম্পূর্ণ ডেডিকেটেড',
    plan3PriceMonthly: '৭৫০০',
    plan3PriceYearly: '৬২৫০',
    plan3YearlyTotal: '৭৫,০০০',
    plan3Desc: 'বৃহৎ শিক্ষাপ্রতিষ্ঠান, কলেজ, ট্রাস্ট ও মাল্টি-ক্যাম্পাসের জন্য আনলিমিটেড ডেডিকেটেড ক্লাউড।',
    plan3Features: 'আনলিমিটেড শিক্ষার্থী, শিক্ষক ও স্টাফ প্রোফাইল\nকমপ্লিট ইআরপি + হোস্টেল ফি + ডাবল এন্ট্রি একাউন্টস\nডেডিকেটেড নিজস্ব ফায়ারবেস ক্লাউড ডাটাবেস (Mode B)\nকাস্টম ডোমেন সংযোগ (.edu.bd বা .com)\nব্র্যান্ডেড মোবাইল অ্যাপ ও PWA নোটিফিকেশন\nশিক্ষক ও কর্মচারী স্যালারি এবং পে-রোল সিস্টেম\nঅটোমেটিক ক্লাউড ব্যাকআপ ও আনলিমিটেড ডেটা এক্সপোর্ট\nপ্রতি মাসে ২,০০০ টি ফ্রি এসএমএস ক্রেডিট\nডেডিকেটেড সিনিয়র সফটওয়্যার ইঞ্জিনিয়ার অন-কল সাপোর্ট',
    
    // NGO Sister Project Link & Footer Info
    ngoProjectTitle: 'এন্টিগ্র্যাভিটি আইটি সলিউশনস',
    ngoProjectSubtitle: 'আধুনিক স্কুল ও এনজিও ইআরপি প্ল্যাটফর্ম',
    ngoProjectUrl: 'https://ngo-e01.pages.dev',
    ngoProjectDesc: 'এন্টিগ্র্যাভিটি আইটি সলিউশনস বাংলাদেশের শিক্ষাপ্রতিষ্ঠান, এনজিও, মাইক্রোফাইন্যান্স এবং বাণিজ্যিক উদ্যোগের জন্য সর্বাধুনিক প্রযুক্তিনির্ভর ইআরপি ও ক্লাউড সফটওয়্যার সেবা প্রদানে অঙ্গীকারবদ্ধ।',
    contactAddress: 'লেভেল ৪, সফটওয়্যার টেকনোলজি পার্ক, কাওরান বাজার, ঢাকা-১২১৫',
    contactAddressBranch: 'ঠাকুরগাঁও সদর, ঠাকুরগাঁও, বাংলাদেশ',
    contactPhone: '০১৭০০-১২৩৪৫৬',
    contactPhoneSecondary: '০১৮১১-৫৪৪৯৯২',
    contactEmail: 'contact@antigravityit.com',
    contactWhatsApp: '০১৮১১৫৪৪৯৯২',
    footerInfo: '© ২০২৬ এন্টিগ্র্যাভিটি আইটি সলিউশনস ও Mahin ERP। সর্বস্বত্ব সংরক্ষিত।',
    footerCol2Title: 'আমাদের সফটওয়্যার সলিউশন',
    footerCol2LinksText: 'NGO & Microcredit ERP|https://ngo-e01.pages.dev\nSchool Management System|#hero\nSmart POS & Retail Billing|#contact\nHospital Management System|#contact\nDoctor Prescription Software|#contact\nWebsite & App Development|#contact',
    footerCol3Title: 'প্ল্যাটফর্ম ও ক্লায়েন্ট লিংক',
    footerCol3LinksText: 'স্কুল ফিচার পরিচিতি|#showcase\nসাবস্ক্রিপশন প্রাইসিং|#pricing\nলাইভ ভিডিও ডেমো|#video-demo\nস্কুল অ্যাডমিন লগইন (/schoolerp)|/schoolerp\nশিক্ষক ও স্টাফ পোর্টাল (/teacher)|/portalerp?tab=teacher\nসুপার এডমিন লগইন (/super-admin)|/super-admin',
    headerBtnText: 'Admin Login',
    headerBtnLink: '/schoolerp',
    quickLinksText: 'Admin Portal|/schoolerp\nTeacher & Student Portal|/portalerp\nAbout Us|#'
  });
  
  // Bulk Email
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [selectedClients, setSelectedClients] = useState([]);
  
  // Action Loading State (For long running tasks like Deep Delete/Backup)
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    fetchSchools();
    fetchPlatformSettings();
    fetchBackupConfig();
    fetchSaasInvoices();
    fetchBroadcast();
    fetchAuditLogs();
    fetchPlatformMetrics();
    fetchMasterSmsConfig();
  }, []);

  const fetchBackupConfig = async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'backup_config'));
      if (snap.exists()) {
        const data = snap.data();
        setBackupConfig(prev => ({
          ...prev,
          ...data,
          authMethod: data.authMethod === 'service_account' ? 'service_account' : 'oauth'
        }));
      }
    } catch (e) {
      console.warn("Could not load backup config:", e);
    }
  };

  const fetchMasterSmsConfig = async () => {
    try {
      const snap = await getDoc(doc(defaultDb, 'platform', 'sms_gateway'));
      if (snap.exists()) {
        const d = snap.data();
        setMasterSmsConfig({
          masterSmsProvider: d.masterSmsProvider || 'bulksmsbd',
          masterSmsApiKey: d.masterSmsApiKey || '',
          masterSenderId: d.masterSenderId || '',
          masterSmsApiUrl: d.masterSmsApiUrl || 'https://bulksmsbd.net/api/smsapi'
        });
      }
    } catch (e) {
      console.warn("Could not load master SMS config:", e);
    }
  };

  const handleSaveMasterSmsConfig = async () => {
    if (!masterSmsConfig.masterSmsApiKey.trim()) {
      alert("সেন্ট্রাল মাস্টার SMS API Key অবশ্যই লিখুন!");
      return;
    }
    setSavingMasterSms(true);
    try {
      await setDoc(doc(defaultDb, 'platform', 'sms_gateway'), {
        ...masterSmsConfig,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.email || 'Super Admin'
      }, { merge: true });

      await logAuditActivity('Master SMS Gateway Updated', `মাস্টার এসএমএস গেটওয়ে আপডেট (${masterSmsConfig.masterSmsProvider}, SenderId: ${masterSmsConfig.masterSenderId || 'Default'})`);
      alert("✅ সেন্ট্রাল মাস্টার এসএমএস গেটওয়ে সেটিংস সফলভাবে সংরক্ষিত হয়েছে!\nএখন যেসকল স্কুল তাদের সেটিংসে নিজস্ব এপিআই দেবে না, তাদের ক্ষেত্রে এই মাস্টার অ্যাকাউন্ট থেকে স্বয়ংক্রিয়ভাবে মেসেজ যাবে।");
    } catch (e) {
      alert("সংরক্ষণে ত্রুটি: " + e.message);
    } finally {
      setSavingMasterSms(false);
    }
  };

  const handleSendTestSms = async () => {
    const clean = (testSmsPhone || '').replace(/[^0-9]/g, '');
    if (!clean || clean.length < 11) {
      alert("সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 01700123456)!");
      return;
    }
    if (!masterSmsConfig.masterSmsApiKey.trim()) {
      alert("প্রথমে Master SMS API Key সংরক্ষণ করুন!");
      return;
    }
    setSendingTestSms(true);
    try {
      const { sendDirectMasterTestSMS } = await import('../utils/smsHelper');
      const res = await sendDirectMasterTestSMS(masterSmsConfig, clean, testSmsMessage);
      if (res.success) {
        alert(`✅ টেস্ট এসএমএস সফলভাবে পাঠানো হয়েছে!\nনম্বর: ${clean}\nরেসপন্স: ${res.message}`);
      } else {
        alert(`❌ টেস্ট এসএমএস ব্যর্থ হয়েছে:\n${res.message}`);
      }
    } catch (err) {
      alert(`ত্রুটি: ${err.message}`);
    } finally {
      setSendingTestSms(false);
    }
  };

  const logAuditActivity = async (action, details, schoolId = '', schoolName = '') => {
    try {
      await addDoc(collection(defaultDb, 'platform_audit_logs'), {
        action,
        details,
        schoolId,
        schoolName,
        performedBy: currentUser?.email || 'Super Admin',
        timestamp: new Date().toISOString()
      });
      fetchAuditLogs();
    } catch (e) {
      console.warn("Could not record audit log:", e);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const snap = await getDocs(collection(defaultDb, 'platform_audit_logs'));
      const logs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 60);
      setAuditLogs(logs);
    } catch (e) {
      console.warn("Audit logs error:", e);
    }
  };

  const fetchSaasInvoices = async () => {
    try {
      const snap = await getDocs(collection(defaultDb, 'saas_invoices'));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a,b) => new Date(b.paymentDate || b.createdAt) - new Date(a.paymentDate || a.createdAt));
      setSaasInvoices(list);
    } catch (e) {
      console.warn("Could not fetch SaaS invoices:", e);
    }
  };

  const fetchBroadcast = async () => {
    try {
      const snap = await getDoc(doc(defaultDb, 'platform', 'broadcast'));
      if (snap.exists()) {
        setBroadcastForm(prev => ({ ...prev, ...snap.data() }));
      }
    } catch (e) {
      console.warn("Could not fetch broadcast:", e);
    }
  };

  const handleSaveBroadcast = async () => {
    try {
      const payload = {
        title: broadcastForm.title.trim(),
        message: broadcastForm.message.trim(),
        type: broadcastForm.type || 'info',
        isActive: !!broadcastForm.isActive,
        updatedAt: new Date().toISOString(),
        updatedBy: currentUser?.email || 'Super Admin'
      };
      await setDoc(doc(defaultDb, 'platform', 'broadcast'), payload, { merge: true });
      await logAuditActivity('Broadcast Updated', `প্ল্যাটফর্ম নোটিশ আপডেট: "${payload.title}" (${payload.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'})`);
      alert("✅ ইন-অ্যাপ গ্লোবাল ব্রডকাস্ট নোটিশ সফলভাবে সংরক্ষিত হয়েছে!");
    } catch (e) {
      alert("ব্রডকাস্ট সংরক্ষণে ত্রুটি: " + e.message);
    }
  };

  const fetchPlatformMetrics = async () => {
    try {
      setPlatformMetrics(prev => ({ ...prev, loading: true }));
      let totalRev = 0;
      let totalStudentsCount = 0;
      let totalTeachersCount = 0;

      try {
        const invSnap = await getDocs(collection(defaultDb, 'saas_invoices'));
        invSnap.forEach(d => {
          const amt = parseFloat(d.data().amount || 0);
          if (!isNaN(amt)) totalRev += amt;
        });
      } catch (e) {}

      try {
        const stuSnap = await getCountFromServer(collection(defaultDb, 'students'));
        totalStudentsCount = stuSnap.data().count;
      } catch (e) {
        try {
          const sSnap = await getDocs(query(collection(defaultDb, 'students'), limit(1000)));
          totalStudentsCount = sSnap.size;
        } catch (err2) {}
      }

      try {
        const tSnap = await getCountFromServer(collection(defaultDb, 'teachers'));
        totalTeachersCount = tSnap.data().count;
      } catch (e) {
        try {
          const tcSnap = await getDocs(query(collection(defaultDb, 'teachers'), limit(500)));
          totalTeachersCount = tcSnap.size;
        } catch (err2) {}
      }

      setPlatformMetrics({
        totalStudents: totalStudentsCount,
        totalTeachers: totalTeachersCount,
        totalRevenue: totalRev,
        loading: false
      });
    } catch (e) {
      setPlatformMetrics(prev => ({ ...prev, loading: false }));
    }
  };

  // Impersonate School Admin
  const handleImpersonateSchool = async (school) => {
    const schoolName = school.schoolNameEn || school.schoolNameBn || school.id;
    if (!window.confirm(`আপনি কি "${schoolName}" স্কুলের লাইভ অ্যাডমিন প্যানেলে সরাসরি প্রবেশ করতে চান?`)) return;
    const res = await impersonateSchool(school.id, school);
    if (res.success) {
      await logAuditActivity('Impersonation', `সুপার এডমিন "${schoolName}" স্কুলে ১-ক্লিকে লগইন করেছেন`, school.id, schoolName);
      navigate('/dashboard');
    } else {
      alert("ইমপারসোনেশন ব্যর্থ হয়েছে: " + res.error);
    }
  };

  // DNS Health & CNAME Verifier
  const handleVerifyDns = async (school) => {
    const domain = (school.customDomain || '').trim().toLowerCase();
    if (!domain) {
      alert("এই স্কুলের কোনো কাস্টম ডোমেইন সেট করা নেই!");
      return;
    }
    setDnsVerification(prev => ({ ...prev, [school.id]: { loading: true, status: null, message: 'যাচাই করা হচ্ছে...' } }));
    try {
      const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${domain}&type=CNAME`, {
        headers: { 'Accept': 'application/dns-json' }
      });
      const data = await res.json();
      if (data.Answer && data.Answer.length > 0) {
        const target = data.Answer[0].data;
        if (target.includes('pages.dev') || target.includes('cloudflare')) {
          setDnsVerification(prev => ({ ...prev, [school.id]: { loading: false, status: 'connected', message: `✅ CNAME সফল: ${target}` } }));
          alert(`✅ ডোমেইন DNS সফল!\nCNAME সঠিকভাবে পয়েন্ট করা আছে:\n${target}`);
        } else {
          setDnsVerification(prev => ({ ...prev, [school.id]: { loading: false, status: 'warning', message: `⚠️ CNAME পয়েন্ট: ${target}` } }));
          alert(`⚠️ সতর্কতা:\nডোমেইনের CNAME পয়েন্ট করছে:\n${target}\n(ক্লাউডফ্লেয়ার পেজের সাথে মেলেনি)`);
        }
      } else {
        setDnsVerification(prev => ({ ...prev, [school.id]: { loading: false, status: 'error', message: '❌ CNAME পাওয়া যায়নি' } }));
        alert(`❌ ডোমেইন ত্রুটি:\n${domain} এর কোনো CNAME রেকর্ড পাওয়া যায়নি। ক্লাউডফ্লেয়ার পেজের দিকে CNAME যোগ করুন।`);
      }
    } catch (err) {
      setDnsVerification(prev => ({ ...prev, [school.id]: { loading: false, status: 'error', message: 'কানেকশন ফেইল্ড' } }));
      alert(`DNS যাচাই করার সময় নেটওয়ার্ক ত্রুটি: ${err.message}`);
    }
  };

  // SMS Gateway Health Ping
  const handlePingSmsGateway = async () => {
    setSmsGatewayStatus({ pinging: true, status: null, latency: null });
    const startTime = Date.now();
    try {
      const res = await fetch('https://mahinerp-school.shopthakurgaon.workers.dev/api/sms/test', {
        method: 'GET'
      });
      const latency = Date.now() - startTime;
      if (res.ok || res.status === 404 || res.status === 405 || res.status === 200) {
        setSmsGatewayStatus({ pinging: false, status: 'online', latency });
        alert(`⚡ গেটওয়ে সক্রিয় (Online)!\nরেসপন্স টাইম: ${latency}ms\nক্লাউডফ্লেয়ার ওয়ার্কার গেটওয়ে সম্পূর্ণ কার্যকর রয়েছে।`);
      } else {
        setSmsGatewayStatus({ pinging: false, status: 'warning', latency });
        alert(`⚠️ গেটওয়ে স্ট্যাটাস কোড: ${res.status} (${latency}ms)`);
      }
    } catch (err) {
      setSmsGatewayStatus({ pinging: false, status: 'error', latency: null });
      alert(`❌ গেটওয়ে কানেকশন ফেইল্ড: ${err.message}`);
    }
  };

  // Toggle school SMS service on/off (Suspend / Activate)
  const handleToggleSmsService = async (school) => {
    const isCurrentlyDisabled = school.smsServiceDisabled === true || school.smsStatus === 'Disabled';
    const actionText = isCurrentlyDisabled ? "চালু" : "স্থগিত / বন্ধ";
    if (!window.confirm(`আপনি কি নিশ্চিত যে "${school.schoolNameEn}" স্কুলের এসএমএস সার্ভিস ${actionText} করতে চান?`)) {
      return;
    }
    try {
      const schoolRef = doc(defaultDb, 'schools', school.id);
      const newDisabled = !isCurrentlyDisabled;
      await updateDoc(schoolRef, {
        smsServiceDisabled: newDisabled,
        smsStatus: newDisabled ? 'Disabled' : 'Active',
        smsStatusUpdatedAt: new Date().toISOString()
      });

      await logAuditActivity(
        newDisabled ? 'SMS Service Suspended' : 'SMS Service Activated',
        `স্কুল "${school.schoolNameEn}" (${school.id}) এর এসএমএস সার্ভিস ${actionText} করা হয়েছে।`,
        school.id,
        school.schoolNameEn
      );

      alert(`✅ সফলভাবে এসএমএস সার্ভিস ${actionText} করা হয়েছে!`);
      fetchSchools();
    } catch (e) {
      alert("এসএমএস সার্ভিস পরিবর্তনে ত্রুটি: " + e.message);
    }
  };

  // Save SMS Quota / Balance Adjustment (Add, Deduct, Set)
  const handleSaveSmsAdjustment = async () => {
    if (!smsModal.schoolId) return;
    const val = parseInt(smsModal.amount || 0, 10);
    if (isNaN(val) || val < 0) {
      alert("সঠিক সংখ্যা লিখুন!");
      return;
    }

    try {
      const schoolRef = doc(defaultDb, 'schools', smsModal.schoolId);
      const sSnap = await getDoc(schoolRef);
      const currData = sSnap.exists() ? sSnap.data() : {};
      const currQuota = currData.smsQuota !== undefined ? currData.smsQuota : 5000;
      const currBalance = currData.smsBalance !== undefined ? currData.smsBalance : currQuota;

      let newQuota = currQuota;
      let newBalance = currBalance;
      let logMsg = '';

      if (smsModal.actionType === 'add') {
        if (val <= 0) { alert("যোগ করার জন্য ১ বা ততোধিক সংখ্যা দিন!"); return; }
        newQuota = currQuota + val;
        newBalance = currBalance + val;
        logMsg = `+${val} টি এসএমএস কোটা রিচার্জ করা হয়েছে। নতুন ব্যালেন্স: ${newBalance} টি`;
      } else if (smsModal.actionType === 'deduct') {
        if (val <= 0) { alert("কমানোর জন্য ১ বা ততোধিক সংখ্যা দিন!"); return; }
        newBalance = Math.max(0, currBalance - val);
        newQuota = Math.max(newBalance, currQuota - val);
        logMsg = `-${val} টি এসএমএস কোটা কমানো হয়েছে। নতুন ব্যালেন্স: ${newBalance} টি`;
      } else if (smsModal.actionType === 'set') {
        newBalance = val;
        newQuota = Math.max(val, currQuota);
        logMsg = `এসএমএস ব্যালেন্স সরাসরি ${val} টি নির্ধারণ করা হয়েছে।`;
      }

      await setDoc(schoolRef, {
        smsQuota: newQuota,
        smsBalance: newBalance,
        lastSmsActionDate: new Date().toISOString(),
        lastSmsActionType: smsModal.actionType,
        lastSmsAmount: val
      }, { merge: true });

      await logAuditActivity(
        smsModal.actionType === 'add' ? 'SMS Recharged' : (smsModal.actionType === 'deduct' ? 'SMS Deducted' : 'SMS Balance Set'),
        logMsg,
        smsModal.schoolId,
        smsModal.schoolName
      );

      alert(`✅ সফলভাবে এসএমএস কোটা আপডেট সম্পন্ন হয়েছে!\nনতুন অবশিষ্ট ব্যালেন্স: ${newBalance.toLocaleString()} টি`);
      setSmsModal(prev => ({ ...prev, isOpen: false }));
      fetchSchools();
    } catch (e) {
      alert("কোটা আপডেটে ত্রুটি: " + e.message);
    }
  };

  // Save SaaS Billing Invoice
  const handleSaveSaasInvoice = async () => {
    if (!saasInvoiceModal.schoolId) {
      alert("অনুগ্রহ করে স্কুল নির্বাচন করুন!");
      return;
    }
    const amt = parseFloat(saasInvoiceModal.amount || 0);
    if (isNaN(amt) || amt <= 0) {
      alert("সঠিক টাকার পরিমাণ লিখুন!");
      return;
    }

    try {
      const invNo = `INV-SAAS-${Date.now().toString().slice(-6)}`;
      const months = parseInt(saasInvoiceModal.durationMonths || 12, 10);
      
      // Calculate new expiry
      const targetSchool = schools.find(s => s.id === saasInvoiceModal.schoolId);
      const baseDate = targetSchool?.subscriptionExpiry ? new Date(targetSchool.subscriptionExpiry) : new Date();
      const currentNow = new Date();
      const effectiveStart = baseDate > currentNow ? baseDate : currentNow;
      const newExpiry = new Date(effectiveStart);
      newExpiry.setMonth(newExpiry.getMonth() + months);
      const formattedExpiry = newExpiry.toISOString().split('T')[0];

      const invoiceDoc = {
        invoiceNo: invNo,
        schoolId: saasInvoiceModal.schoolId,
        schoolName: saasInvoiceModal.schoolName || targetSchool?.schoolNameEn || saasInvoiceModal.schoolId,
        plan: saasInvoiceModal.plan,
        amount: amt,
        paymentMethod: saasInvoiceModal.method,
        transactionId: saasInvoiceModal.trxId.trim(),
        durationMonths: months,
        paymentDate: saasInvoiceModal.paymentDate,
        newExpiryDate: formattedExpiry,
        notes: saasInvoiceModal.notes,
        createdAt: new Date().toISOString(),
        createdEmail: currentUser?.email || 'Super Admin'
      };

      await addDoc(collection(defaultDb, 'saas_invoices'), invoiceDoc);

      // Update school subscription
      await updateDoc(doc(defaultDb, 'schools', saasInvoiceModal.schoolId), {
        subscriptionExpiry: formattedExpiry,
        status: 'Active',
        lastPaymentAmount: amt,
        lastPaymentDate: saasInvoiceModal.paymentDate,
        lastInvoiceNo: invNo
      });

      await logAuditActivity(
        'SaaS Subscription Renewed',
        `ইনভয়েস ${invNo}: ৳${amt.toLocaleString()} পরিশোধিত (${months} মাস)। নতুন মেয়াদ: ${formattedExpiry}`,
        saasInvoiceModal.schoolId,
        saasInvoiceModal.schoolName
      );

      alert(`✅ SaaS ইনভয়েস ${invNo} তৈরি হয়েছে এবং স্কুলের মেয়াদ ${formattedExpiry} পর্যন্ত নবায়ন করা হয়েছে!`);
      setSaasInvoiceModal(prev => ({ ...prev, isOpen: false }));
      fetchSaasInvoices();
      fetchSchools();
      fetchPlatformMetrics();

      // Open print view directly
      setPrintMemoModal({ isOpen: true, invoice: invoiceDoc });
    } catch (e) {
      alert("ইনভয়েস তৈরিতে ত্রুটি: " + e.message);
    }
  };

  // WhatsApp Renewal Reminder Generator
  const handleSendWhatsAppReminder = (school) => {
    const schoolName = school.schoolNameEn || school.schoolNameBn || school.id;
    const expiryDate = school.subscriptionExpiry || 'শীঘ্রই';
    const msg = `আসসালামু আলাইকুম, সম্মানিত প্রধান শিক্ষক/এডমিন, ${schoolName}।\n\nMahin ERP স্কুল ম্যানেজমেন্ট ক্লাউড সফটওয়্যারে আপনার স্কুলের বাৎসরিক সাবস্ক্রিপশনের মেয়াদ আগামী *${expiryDate}* তারিখে শেষ হতে চলেছে।\n\nশিক্ষার্থীদের অনলাইন ভর্তি, হাজিরা এসএমএস ও পরীক্ষার রেজাল্ট সিস্টেম যেন নির্বিঘ্ন থাকে, সে জন্য অনুগ্রহ করে আপনার সাবস্ক্রিপশন নবায়ন সম্পন্ন করুন।\n\nযেকোনো সহযোগিতায়:\nMahin SaaS Support Team\nহেল্পলাইন: ০১৭০০-১২৩৪৫৬\nওয়েবসাইট: ${typeof window !== 'undefined' ? window.location.origin : 'https://mahinerp-3.pages.dev'}`;
    const encoded = encodeURIComponent(msg);
    window.open(`https://wa.me/?text=${encoded}`, '_blank');
  };

  useEffect(() => {
    const path = location.pathname;
    if (path === '/super-admin/schools') setActiveTab('list');
    else if (path === '/super-admin/hybrid-cloud') setActiveTab('hybrid');
    else if (path === '/super-admin/backup') setActiveTab('backup');
    else if (path === '/super-admin/sms') setActiveTab('sms');
    else if (path === '/super-admin/broadcast') setActiveTab('broadcast');
    else if (path === '/super-admin/onboard') setActiveTab('add');
    else if (path === '/super-admin/email') setActiveTab('email');
    else if (path === '/super-admin/settings') setActiveTab('platform');
    else if (path === '/super-admin/subscriptions') setActiveTab('subscriptions');
    else if (path === '/super-admin/logs') setActiveTab('logs');
    else setActiveTab('overview');
  }, [location.pathname]);

  const fetchPlatformSettings = async () => {
    try {
      const snap = await getDoc(doc(db, 'platform', 'settings'));
      if (snap.exists()) {
        setPlatformSettings(prev => ({ ...prev, ...snap.data() }));
      }
    } catch(e) {
      console.error(e);
    }
  };

  const savePlatformSettings = async () => {
    try {
      await setDoc(doc(db, 'platform', 'settings'), platformSettings, { merge: true });
      // Sync to system/platform_settings so both paths always match
      await setDoc(doc(db, 'system', 'platform_settings'), {
        footerCreditText: platformSettings.footerCreditText,
        footerCreditUrl: platformSettings.footerCreditUrl,
        browserTabTitle: platformSettings.browserTabTitle,
        favicon: platformSettings.favicon,
        cloudinaryCloudName: platformSettings.cloudinaryCloudName,
        cloudinaryUploadPreset: platformSettings.cloudinaryUploadPreset
      }, { merge: true });
      invalidateCloudinaryCache();
      alert("🎉 প্ল্যাটফর্ম ও সেন্ট্রাল ক্লাউডিনারি সেটিংস সফলভাবে সংরক্ষিত হয়েছে!\nসমস্ত ক্লায়েন্ট স্কুলের ডিফল্ট ক্লাউডিনারি কনফিগারেশন আপডেট হয়ে গেছে।");
    } catch (e) {
      console.error(e);
      alert("Failed to save platform settings: " + e.message);
    }
  };

  const [previewCustomHtml, setPreviewCustomHtml] = useState(false);
  const [testingCloudinary, setTestingCloudinary] = useState(false);
  const [syncingFooter, setSyncingFooter] = useState(false);
  const [advancedSettingsOpen, setAdvancedSettingsOpen] = useState(false);

  const handleFaviconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField('favicon');
    try {
      const res = await uploadImageSmart(file, {
        schoolId: 'platform_branding',
        folder: 'branding',
        fileName: `favicon_${Date.now()}`,
        schoolConfig: {
          cloudinaryCloudName: platformSettings.cloudinaryCloudName || 'jekaqst5',
          cloudinaryUploadPreset: platformSettings.cloudinaryUploadPreset || 'school_preset'
        }
      });

      if (res.success && res.url) {
        setPlatformSettings(prev => ({ ...prev, favicon: res.url }));
        alert('ফ্যাভিকন (Favicon) সফলভাবে ক্লাউডিনারিতে আপলোড হয়েছে!');
      } else {
        alert(res.error || 'ফ্যাভিকন আপলোড ব্যর্থ হয়েছে।');
      }
    } catch (err) {
      console.error(err);
      alert('ফ্যাভিকন আপলোডে ত্রুটি: ' + (err.message || 'Error'));
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const testCloudinaryConnection = async () => {
    const cName = (platformSettings.cloudinaryCloudName || '').trim();
    const cPreset = (platformSettings.cloudinaryUploadPreset || '').trim();
    if (!cName || !cPreset) {
      alert("দয়া করে Cloud Name এবং Upload Preset উভয়টি পূরণ করুন।");
      return;
    }
    setTestingCloudinary(true);
    try {
      const dummyBase64 = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
      const formData = new FormData();
      formData.append('file', dummyBase64);
      formData.append('upload_preset', cPreset);
      formData.append('folder', 'mahin_erp/test_connection');

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cName}/image/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.secure_url) {
        alert(`✅ অভিনন্দন! সেন্ট্রাল ক্লাউডিনারি সফলভাবে সংযুক্ত হয়েছে!\n\nCloud Name: ${cName}\nUpload Preset: ${cPreset}\nস্ট্যাটাস: সক্রিয় (Active)`);
      } else {
        alert(`❌ ক্লাউডিনারি সংযোগ ব্যর্থ হয়েছে:\n${data.error?.message || 'Invalid Cloud Name or Upload Preset'}`);
      }
    } catch(err) {
      alert("❌ টেস্ট ব্যর্থ হয়েছে: " + err.message);
    } finally {
      setTestingCloudinary(false);
    }
  };

  const syncFooterCreditToAllSchools = async () => {
    const creditText = (platformSettings.footerCreditText || '').trim();
    const creditUrl = (platformSettings.footerCreditUrl || '').trim();
    if (!creditText) {
      alert("দয়া করে ফুটার ক্রেডিট টেক্সট লিখুন।");
      return;
    }
    const confirmSync = window.confirm(`আপনি কি নিশ্চিত যে সকল স্কুলের ওয়েবসাইটে ফুটার ক্রেডিট হিসেবে:\n"${creditText}" (${creditUrl || 'কোনো লিংক নেই'})\nসেট করতে চান?`);
    if (!confirmSync) return;

    setSyncingFooter(true);
    try {
      // 1. Save to platform/settings and system/platform_settings
      await setDoc(doc(db, 'platform', 'settings'), {
        ...platformSettings,
        footerCreditText: creditText,
        footerCreditUrl: creditUrl
      }, { merge: true });
      await setDoc(doc(db, 'system', 'platform_settings'), {
        footerCreditText: creditText,
        footerCreditUrl: creditUrl
      }, { merge: true });

      // 2. Fetch all schools and update them
      const snap = await getDocs(collection(db, 'schools'));
      let updatedCount = 0;
      for (const sDoc of snap.docs) {
        const sId = sDoc.id;
        try {
          await setDoc(doc(db, 'schools', sId), {
            footerCreditText: creditText,
            footerCreditUrl: creditUrl
          }, { merge: true });
          await setDoc(doc(db, 'schools', sId, 'settings', 'website'), {
            footerCreditText: creditText,
            footerCreditUrl: creditUrl
          }, { merge: true });
          updatedCount++;
        } catch(err) {
          console.warn(`Failed to update school ${sId}:`, err);
        }
      }
      alert(`🎉 সফল হয়েছে!\nমোট ${updatedCount}টি স্কুলের ওয়েবসাইটে ফুটার ক্রেডিট "${creditText}" আপডেট করে দেওয়া হয়েছে।`);
    } catch (e) {
      console.error(e);
      alert("ফুটার ক্রেডিট সিঙ্ক করতে ত্রুটি: " + e.message);
    } finally {
      setSyncingFooter(false);
    }
  };

  const loadSampleSliderTemplate = () => {
    if (platformSettings.customLandingHtml?.trim()) {
      const confirmOverwrite = window.confirm("আপনার বর্তমান কোডটি কি ডেমো স্লাইডার টেমপ্লেট দিয়ে প্রতিস্থাপন করতে চান?");
      if (!confirmOverwrite) return;
    }
    setPlatformSettings(prev => ({
      ...prev,
      useCustomLandingHtml: true,
      customLandingHtml: SAMPLE_RESPONSIVE_SLIDER_HTML
    }));
  };

  const [uploadingField, setUploadingField] = useState(null);

  const handleShowcaseImageUpload = async (e, fieldKey) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(fieldKey);
    try {
      const res = await uploadImageSmart(file, {
        schoolId: 'platform_showcase',
        folder: 'showcase',
        fileName: `${fieldKey}_${Date.now()}`,
        schoolConfig: {
          cloudinaryCloudName: platformSettings.cloudinaryCloudName || 'jekaqst5',
          cloudinaryUploadPreset: platformSettings.cloudinaryUploadPreset || 'school_preset'
        }
      });

      if (res.success && res.url) {
        setPlatformSettings(prev => ({ ...prev, [fieldKey]: res.url }));
        alert('ছবি সফলভাবে ক্লাউডিনারিতে আপলোড হয়েছে!');
      } else {
        alert(res.error || 'ছবি আপলোড ব্যর্থ হয়েছে। ক্লাউডিনারি সেটিংস পরীক্ষা করুন।');
      }
    } catch (err) {
      console.error(err);
      alert('ছবি আপলোডে সমস্যা হয়েছে: ' + (err.message || 'Error'));
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField('logo');
    try {
      const res = await uploadImageSmart(file, {
        schoolId: 'platform_branding',
        folder: 'branding',
        fileName: `logo_${Date.now()}`,
        schoolConfig: {
          cloudinaryCloudName: platformSettings.cloudinaryCloudName || 'jekaqst5',
          cloudinaryUploadPreset: platformSettings.cloudinaryUploadPreset || 'school_preset'
        }
      });

      if (res.success && res.url) {
        setPlatformSettings(prev => ({ ...prev, logo: res.url }));
        alert('লোগো সফলভাবে ক্লাউডিনারিতে আপলোড হয়েছে!');
      } else {
        alert(res.error || 'লোগো আপলোড ব্যর্থ হয়েছে।');
      }
    } catch (err) {
      console.error(err);
      alert('লোগো আপলোডে ত্রুটি: ' + (err.message || 'Error'));
    } finally {
      setUploadingField(null);
      e.target.value = '';
    }
  };

  const fetchSchools = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(defaultDb, 'schools'));
      const list = [];
      for (const d of snap.docs) {
        const sData = { id: d.id, ...d.data() };
        try {
          const gSnap = await getDoc(doc(defaultDb, 'schools', d.id, 'settings', 'global'));
          if (gSnap.exists()) {
            const gData = gSnap.data();
            sData.hasOwnSmsKey = !!(gData.smsApiKey && gData.smsApiKey.trim() !== '');
            sData.clientSmsGateway = gData.smsGateway || 'bulksmsbd';
          }
        } catch (err) {}
        list.push(sData);
      }
      setSchools(list);
    } catch(e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleCreateSchool = async () => {
    if (!sId || !sName || !sAdminEmail || !sExpiry) return alert("সকল প্রয়োজনীয় ফিল্ড পূরণ করুন!");
    const cleanId = sId.toLowerCase().replace(/\s+/g, '-').trim();
    const cleanEmail = sAdminEmail.toLowerCase().trim();
    
    setLoading(true);
    try {
      await setDoc(doc(db, 'schools', cleanId), {
        schoolNameEn: sName.trim(),
        adminEmail: cleanEmail,
        subscriptionExpiry: sExpiry,
        customDomain: sCustomDomain.toLowerCase().trim(),
        googleDriveFolderUrl: (sDriveFolderUrl || '').trim(),
        status: 'Active',
        createdAt: new Date().toISOString()
      });

      let authMsg = '';
      if (sPassword && sPassword.trim().length >= 6) {
        try {
          const { initializeApp } = await import('firebase/app');
          const { getAuth, createUserWithEmailAndPassword, signOut } = await import('firebase/auth');
          
          const secondaryApp = initializeApp(defaultDb.app.options, 'SecondaryAuthApp_' + Date.now());
          const secondaryAuth = getAuth(secondaryApp);
          
          const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, sPassword.trim());
          await setDoc(doc(db, 'users', cred.user.uid), {
            email: cleanEmail,
            role: 'school_admin',
            schoolId: cleanId,
            createdAt: new Date().toISOString()
          }, { merge: true });
          
          await signOut(secondaryAuth);
          authMsg = `\n🔑 স্কুল এডমিনের লগইন অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে তৈরি হয়েছে!\nপাসওয়ার্ড: ${sPassword.trim()}`;
        } catch (authErr) {
          console.warn("Auth creation error during onboard:", authErr);
          if (authErr.code === 'auth/email-already-in-use') {
            authMsg = `\nℹ️ এই ইমেইল (${cleanEmail}) ইতিমধ্যে ফায়ারবেসে আছে। স্কুল এডমিন তার বর্তমান পাসওয়ার্ড দিয়ে লগইন করবেন অথবা 'পাসওয়ার্ড ভুলে গেছেন' দিয়ে রিসেট করবেন।`;
          } else {
            authMsg = `\n⚠️ পাসওয়ার্ড তৈরিতে সমস্যা (${authErr.message})। এডমিন /schoolerp এ রেজিস্টার করতে পারবেন।`;
          }
        }
      }

      alert(`✅ স্কুল (${cleanId}) সফলভাবে তৈরি হয়েছে!${authMsg}`);
      setSId(''); setSName(''); setSAdminEmail(''); setSExpiry(''); setSCustomDomain(''); setSPassword(''); setSDriveFolderUrl('');
      fetchSchools();
      setActiveTab('list');
    } catch(e) {
      console.error(e);
      alert("স্কুল তৈরিতে সমস্যা হয়েছে: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSendSchoolPasswordReset = async (adminEmail) => {
    if (!adminEmail) return alert("এই স্কুলের কোনো এডমিন ইমেইল পাওয়া যায়নি।");
    const clean = adminEmail.trim().toLowerCase();
    if (!window.confirm(`${clean} এই ইমেইলে কি পাসওয়ার্ড রিসেট লিংক পাঠাতে চান?`)) return;
    try {
      const { sendPasswordResetEmail } = await import('firebase/auth');
      const { auth } = await import('../firebase/config');
      await sendPasswordResetEmail(auth, clean);
      alert(`✅ ${clean} ঠিকানায় সফলভাবে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে! ইনবক্স অথবা স্প্যাম ফোল্ডার চেক করতে বলুন।`);
    } catch (e) {
      console.error(e);
      if (e.code === 'auth/user-not-found') {
        alert(`ℹ️ এই ইমেইল (${clean}) দিয়ে ফায়ারবেসে এখনো অ্যাকাউন্ট খোলা হয়নি। স্কুল এডমিনকে /schoolerp লিংকে গিয়ে 'Register Here' এ ক্লিক করে পাসওয়ার্ড তৈরি করতে বলুন।`);
      } else {
        alert(`রিসেট লিংক পাঠানো যায়নি: ${e.message || e.code}`);
      }
    }
  };

  // Hybrid Cloud: Open Modal to Configure Dedicated Firebase
  const handleOpenFirebaseModal = (school) => {
    const config = school.dedicatedFirebaseConfig || {};
    setFirebaseModal({
      isOpen: true,
      schoolId: school.id,
      schoolName: school.schoolNameEn || school.id,
      databaseType: school.databaseType || 'Shared',
      planTier: school.planTier || 'Spark',
      apiKey: config.apiKey || '',
      projectId: config.projectId || '',
      authDomain: config.authDomain || '',
      storageBucket: config.storageBucket || '',
      messagingSenderId: config.messagingSenderId || '',
      appId: config.appId || ''
    });
    setTestStatus(null);
  };

  // Hybrid Cloud: Paste JSON auto-parser
  const handlePasteFirebaseJson = (jsonString) => {
    try {
      let cleaned = jsonString.trim();
      if (cleaned.startsWith('const firebaseConfig =')) {
        cleaned = cleaned.replace('const firebaseConfig =', '').replace(/;$/, '').trim();
      }
      const parsed = JSON.parse(cleaned.replace(/(['"])?([a-zA-Z0-9_]+)(['"])?:/g, '"$2":').replace(/'/g, '"'));
      if (parsed) {
        setFirebaseModal(prev => ({
          ...prev,
          apiKey: parsed.apiKey || prev.apiKey,
          projectId: parsed.projectId || prev.projectId,
          authDomain: parsed.authDomain || prev.authDomain,
          storageBucket: parsed.storageBucket || prev.storageBucket,
          messagingSenderId: parsed.messagingSenderId || prev.messagingSenderId,
          appId: parsed.appId || prev.appId
        }));
        alert("✅ ফায়ারবেস কনফিগারেশন স্বয়ংক্রিয়ভাবে ফর্ম ফিল্ডে বসে গেছে!");
      }
    } catch (e) {
      console.warn("Could not parse pasted config directly:", e);
    }
  };

  // Hybrid Cloud: Live Test Connection
  const handleTestConnection = async () => {
    setTestStatus({ loading: true, message: 'প্রজেক্ট কানেকশন টেস্ট করা হচ্ছে...' });
    const config = {
      apiKey: firebaseModal.apiKey.trim(),
      projectId: firebaseModal.projectId.trim(),
      authDomain: firebaseModal.authDomain.trim(),
      storageBucket: firebaseModal.storageBucket.trim(),
      messagingSenderId: firebaseModal.messagingSenderId.trim(),
      appId: firebaseModal.appId.trim()
    };
    const res = await testDedicatedConnection(config);
    setTestStatus({ loading: false, success: res.success, message: res.message });
  };

  // Hybrid Cloud: Save Firebase Settings to Central Database
  const handleSaveFirebaseSettings = async () => {
    if (!firebaseModal.schoolId) return;
    const config = {
      apiKey: firebaseModal.apiKey.trim(),
      projectId: firebaseModal.projectId.trim(),
      authDomain: firebaseModal.authDomain.trim(),
      storageBucket: firebaseModal.storageBucket.trim(),
      messagingSenderId: firebaseModal.messagingSenderId.trim(),
      appId: firebaseModal.appId.trim()
    };

    try {
      const updateData = {
        databaseType: firebaseModal.databaseType,
        planTier: firebaseModal.planTier || 'Spark',
        dedicatedFirebaseConfig: firebaseModal.databaseType === 'Dedicated' ? config : null
      };

      await updateDoc(doc(defaultDb, 'schools', firebaseModal.schoolId), updateData);
      alert(`✅ স্কুল ${firebaseModal.schoolId} এর ডাটাবেস কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে!`);
      setFirebaseModal(prev => ({ ...prev, isOpen: false }));
      fetchSchools();
    } catch (e) {
      console.error("Save Firebase Settings Error:", e);
      alert("সেভ করার সময় ত্রুটি ঘটেছে: " + e.message);
    }
  };

  // School Customization: Open Modal
  const handleOpenCustomization = async (school) => {
    let initialModules = { hostel: true, hr: true, inventory: true, accounts: true, homework: true, notices: true, library: true, transport: true };
    let template = school.reportCardTemplate || 'classic';
    let theme = school.websiteTheme || 'govt';
    let creditText = school.footerCreditText || '';
    let creditUrl = school.footerCreditUrl || '';

    try {
      const globalSnap = await getDoc(doc(defaultDb, 'schools', school.id, 'settings', 'global'));
      if (globalSnap.exists()) {
        const gData = globalSnap.data();
        if (gData.reportCardTemplate) template = gData.reportCardTemplate;
        if (gData.websiteTheme) theme = gData.websiteTheme;
        if (gData.footerCreditText) creditText = gData.footerCreditText;
        if (gData.footerCreditUrl) creditUrl = gData.footerCreditUrl;
        if (gData.modules) initialModules = { ...initialModules, ...gData.modules };
      }
      const websiteSnap = await getDoc(doc(defaultDb, 'schools', school.id, 'settings', 'website'));
      if (websiteSnap.exists()) {
        const wData = websiteSnap.data();
        if (wData.websiteTheme) theme = wData.websiteTheme;
        if (wData.footerCreditText) creditText = wData.footerCreditText;
        if (wData.footerCreditUrl) creditUrl = wData.footerCreditUrl;
      }
    } catch(e) {
      console.warn("Could not load global settings for customization:", e);
    }

    setCustomModal({
      isOpen: true,
      schoolId: school.id,
      schoolName: school.schoolNameEn || school.id,
      reportCardTemplate: template,
      websiteTheme: theme,
      footerCreditText: creditText,
      footerCreditUrl: creditUrl,
      customDomain: school.customDomain || '',
      modules: initialModules
    });
  };

  // School Customization: Save
  const handleSaveCustomization = async () => {
    if (!customModal.schoolId) return;
    try {
      const selectedTheme = 'govt';
      const rootUpdates = {
        customDomain: customModal.customDomain.toLowerCase().trim(),
        reportCardTemplate: customModal.reportCardTemplate,
        websiteTheme: selectedTheme,
        footerCreditText: customModal.footerCreditText || '',
        footerCreditUrl: customModal.footerCreditUrl || '',
        modules: customModal.modules
      };
      await updateDoc(doc(defaultDb, 'schools', customModal.schoolId), rootUpdates);
      await setDoc(doc(defaultDb, 'schools', customModal.schoolId, 'settings', 'global'), {
        customDomain: customModal.customDomain.toLowerCase().trim(),
        reportCardTemplate: customModal.reportCardTemplate,
        websiteTheme: selectedTheme,
        footerCreditText: customModal.footerCreditText || '',
        footerCreditUrl: customModal.footerCreditUrl || '',
        modules: customModal.modules
      }, { merge: true });
      await setDoc(doc(defaultDb, 'schools', customModal.schoolId, 'settings', 'website'), {
        websiteTheme: selectedTheme,
        footerCreditText: customModal.footerCreditText || '',
        footerCreditUrl: customModal.footerCreditUrl || ''
      }, { merge: true });

      alert("✅ স্কুল কাস্টমাইজেশন ও ওয়েবসাইট থিম সেটিংস সফলভাবে সংরক্ষিত হয়েছে!");
      setCustomModal(prev => ({ ...prev, isOpen: false }));
      fetchSchools();
    } catch (e) {
      console.error(e);
      alert("ত্রুটি: " + e.message);
    }
  };

  // Hybrid Cloud: 1-Click Seed Base Structure
  const handle1ClickSeed = async (school) => {
    if (!school.dedicatedFirebaseConfig?.projectId) {
      return alert("প্রথমে এই স্কুলের জন্য ডেডিকেটেড ফায়ারবেস প্রজেক্ট কনফিগার করুন!");
    }
    if (!window.confirm(`আপনি কি "${school.schoolNameEn}" স্কুলের ডেডিকেটেড ফায়ারবেসে ডিফল্ট সেটিংস ও ক্লাস সিড (Seed) করতে চান?`)) return;

    setActionMessage(`🌱 ডেডিকেটেড ফায়ারবেস প্রজেক্টে বেস ডাটা সিড করা হচ্ছে...`);
    setActionLoading(true);
    try {
      const dedicated = getDedicatedTenantFirebase(school.dedicatedFirebaseConfig, school.id);
      await seedTenantStructure(dedicated.db, school.id, school);
      alert("✅ ১-ক্লিকে ডেডিকেটেড ফায়ারবেসে সফলভাবে সকল প্রাথমিক ক্লাস, গ্রেডিং ও সেটিংস তৈরি হয়েছে!");
    } catch (err) {
      console.error(err);
      alert("❌ সিডিং ব্যর্থ: " + err.message);
    }
    setActionLoading(false);
  };

  // Hybrid Cloud: 1-Click Clone from Shared to Dedicated
  const handle1ClickClone = async (school) => {
    if (!school.dedicatedFirebaseConfig?.projectId) {
      return alert("প্রথমে এই স্কুলের জন্য ডেডিকেটেড ফায়ারবেস প্রজেক্ট কনফিগার করুন!");
    }
    if (!window.confirm(`⚠️ সতর্কতা: আপনি কি শেয়ার্ড ডাটাবেসের সকল স্টুডেন্ট, এটেন্ডেন্স এবং ইনভয়েস ডাটা ডেডিকেটেড ফায়ারবেসে ক্লোন/মাইগ্রেট করতে চান?`)) return;

    setActionMessage("১/৩: ডাটা মাইগ্রেশন শুরু হচ্ছে...");
    setActionLoading(true);
    try {
      const dedicated = getDedicatedTenantFirebase(school.dedicatedFirebaseConfig, school.id);
      await cloneTenantToDedicated(school.id, dedicated.db, (msg) => setActionMessage(msg));
      alert("🎉 সম্পূর্ণ ডাটা সফলভাবে শেয়ার্ড ফায়ারবেস থেকে ডেডিকেটেড ফায়ারবেসে ট্রান্সফার হয়েছে!");
      fetchSchools();
    } catch (err) {
      console.error(err);
      alert("মাইগ্রেশন ব্যর্থ: " + err.message);
    }
    setActionLoading(false);
  };

  const handleUpdateStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'Active' ? 'Suspended' : 'Active';
    if (!window.confirm(`Change status to ${newStatus}?`)) return;
    try {
      await updateDoc(doc(db, 'schools', id), { status: newStatus });
      fetchSchools();
    } catch(e) {
      console.error(e);
    }
  };

  const handleDeleteSchool = async (id, name) => {
    if (!window.confirm(`WARNING: Are you sure you want to COMPLETELY DEEP DELETE "${name}"? All student data, attendance, and settings will be permanently wiped. This action cannot be undone.`)) return;
    
    setActionMessage(`Deep Deleting ${name}... Please wait.`);
    setActionLoading(true);
    try {
      await deepDeleteTenant(id);
      alert("School completely deleted from the database.");
      fetchSchools();
    } catch(e) {
      console.error(e);
      alert("Failed to delete school.");
    }
    setActionLoading(false);
  };

  const handleExportBackup = async (id, name) => {
    setActionMessage(`Exporting Backup for ${name}... Please wait.`);
    setActionLoading(true);
    try {
      const data = await exportTenantData(id);
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href",     dataStr);
      downloadAnchorNode.setAttribute("download", `backup_${id}_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
    } catch(e) {
      console.error(e);
      alert("Failed to export backup.");
    }
    setActionLoading(false);
  };

  const handleExportAllSchoolsOffline = async () => {
    if (!schools.length) return alert("কোনো স্কুল পাওয়া যায়নি!");
    if (!window.confirm(`আপনি কি সব সক্রিয় (${schools.length}টি) স্কুলের ডাটা অফলাইনে ডাউনলোড করতে চান?`)) return;

    setActionMessage("সব স্কুলের অফলাইন ডাটা একত্রিত করা হচ্ছে...");
    setActionLoading(true);

    try {
      const allData = {
        exportedAt: new Date().toISOString(),
        totalSchools: schools.length,
        schools: []
      };

      for (let i = 0; i < schools.length; i++) {
        const s = schools[i];
        setActionMessage(`[${i + 1}/${schools.length}] ${s.schoolNameEn || s.id} ডাটা লোড হচ্ছে...`);
        const schoolData = await exportTenantData(s.id);
        allData.schools.push({
          schoolId: s.id,
          schoolName: s.schoolNameEn,
          data: schoolData
        });
      }

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(allData, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `All_Schools_Backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();

      alert(`🎉 সব স্কুলের (${schools.length}টি) ডাটা সফলভাবে আপনার কম্পিউটারে ডাউনলোড হয়েছে!`);
    } catch (err) {
      console.error(err);
      alert("অফলাইন ব্যাকআপ ডাউনলোড ব্যর্থ হয়েছে: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConnectGoogleOAuth = async () => {
    setConnectingOAuth(true);
    try {
      const res = await signInWithGoogleDriveScope();
      const newConfig = {
        ...backupConfig,
        authMethod: 'oauth',
        oauthEmail: res.userEmail,
        oauthUserName: res.userName,
        oauthToken: res.accessToken,
        oauthExpiresAt: res.expiresAt
      };
      setBackupConfig(newConfig);
      await setDoc(doc(db, 'settings', 'backup_config'), newConfig, { merge: true });
      alert(`🎉 গুগল ড্রাইভ সফলভাবে কানেক্ট হয়েছে!\n\nঅ্যাকাউন্ট: ${res.userEmail}\nএখন কোনো সার্ভিস একাউন্ট কোটা লিমিট ছাড়াই আপনার ৫ TB ড্রাইভে স্বয়ংক্রিয় ব্যাকআপ জমা হবে।`);
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/operation-not-allowed') {
        alert("⚠️ Firebase Authentication-এ Google সাইন-ইন চালু নেই!\n\nঅনুগ্রহ করে Firebase Console > Authentication > Sign-in method এ গিয়ে 'Google' সক্রিয় (Enable) করুন, অথবা নিচে আপনার Google Cloud Web Client ID দিন।");
      } else if (err.code === 'auth/unauthorized-domain') {
        const currHost = window.location.hostname;
        const projId = primaryFirebaseConfig?.projectId || 'mahinschool';
        alert(`⚠️ এই ডোমেইনটি (${currHost}) ফায়ারবেস অথেনটিকেশনে অনুমোদিত (Authorized) নয়!\n\nসমাধানের ২টি সহজ উপায়:\n\n১. সহজতম উপায়: সরাসরি ডিফল্ট ফায়ারবেস ডোমেইন থেকে ড্রাইভ কানেক্ট ও ব্যাকআপ নিন:\n   https://${projId}.web.app/super-admin/backup\n\n২. অথবা স্থায়ী সমাধানের জন্য:\n   Firebase Console > Authentication > Settings > Authorized domains এ গিয়ে '${currHost}' বা এর রুট ডোমেইনটি যোগ (Add Domain) করুন।`);
      } else if (err.code === 'auth/popup-closed-by-user') {
        // User closed the popup, do nothing
      } else {
        alert("কানেকশন ব্যর্থ: " + err.message);
      }
    } finally {
      setConnectingOAuth(false);
    }
  };

  const handleDisconnectGoogleOAuth = async () => {
    if (!window.confirm("আপনি কি গুগল ড্রাইভ অ্যাকাউন্ট ডিসকানেক্ট করতে চান?")) return;
    const newConfig = {
      ...backupConfig,
      oauthToken: '',
      oauthEmail: '',
      oauthUserName: '',
      oauthExpiresAt: null
    };
    setBackupConfig(newConfig);
    await setDoc(doc(db, 'settings', 'backup_config'), newConfig, { merge: true });
    alert("গুগল ড্রাইভ অ্যাকাউন্ট ডিসকানেক্ট করা হয়েছে।");
  };

  const handleAutoCreateDriveFolder = async () => {
    let token = backupConfig.oauthToken;
    if (!token) {
      return alert("অনুগ্রহ করে আগে '১-ক্লিকে গুগল ড্রাইভ কানেক্ট করুন' বাটন দিয়ে আপনার ৫ TB ড্রাইভ কানেক্ট করুন!");
    }
    setCreatingDriveFolder(true);
    try {
      const folderRes = await createDriveFolder(token, 'MahinERP-SchoolData');
      const updatedConfig = {
        ...backupConfig,
        masterFolderUrl: folderRes.folderUrl
      };
      setBackupConfig(updatedConfig);
      await setDoc(doc(db, 'settings', 'backup_config'), updatedConfig, { merge: true });
      
      const testRes = await testDriveAccess(token, folderRes.folderUrl);
      setTestDriveResult({ 
        success: true, 
        message: `✅ সফল! আপনার ৫ TB ড্রাইভে '${folderRes.name}' ফোল্ডার তৈরি হয়েছে এবং ব্যাকআপের জন্য সংযুক্ত।`,
        folderName: folderRes.name
      });
      
      alert(`🎉 সফল হয়েছে!\n\nআপনার ৫ TB গুগল ড্রাইভে '${folderRes.name}' ফোল্ডারটি সফলভাবে তৈরি হয়েছে এবং লিংক সেভ করা হয়েছে। এখন সরাসরি ব্যাকআপ নেওয়া যাবে!`);
    } catch (err) {
      console.error(err);
      alert("❌ ফোল্ডার তৈরি ব্যর্থ: " + err.message);
    } finally {
      setCreatingDriveFolder(false);
    }
  };

  const handleSaveBackupConfig = async () => {
    setSavingBackupConfig(true);
    try {
      const email = extractClientEmailFromInput(backupConfig.privateKey) || backupConfig.serviceAccountEmail;
      const key = cleanPrivateKeyPem(backupConfig.privateKey);

      const toSave = {
        ...backupConfig,
        autoBackupEnabled: backupConfig.autoBackupEnabled ?? true,
        backupFrequency: backupConfig.backupFrequency || 'weekly',
        backupDay: backupConfig.backupDay || 'Friday',
        backupTime: backupConfig.backupTime || '00:00',
        backupTarget: backupConfig.backupTarget || 'all',
        backupDestination: backupConfig.backupDestination || 'both',
        cloudinaryCloudName: (backupConfig.cloudinaryCloudName || platformSettings.cloudinaryCloudName || 'jekaqst5').trim(),
        cloudinaryUploadPreset: (backupConfig.cloudinaryUploadPreset || platformSettings.cloudinaryUploadPreset || 'school_preset').trim(),
        cloudinaryFolder: (backupConfig.cloudinaryFolder || 'MahinERP_Backups').trim(),
        serviceAccountEmail: (email || '').trim(),
        privateKey: key,
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'settings', 'backup_config'), toSave, { merge: true });
      setBackupConfig(toSave);
      alert("✅ ক্লাউডিনারি ও গুগল ড্রাইভ ব্যাকআপ সেটিংস সফলভাবে সংরক্ষিত হয়েছে!");
    } catch (err) {
      console.error(err);
      alert("সংরক্ষণ ব্যর্থ: " + err.message);
    } finally {
      setSavingBackupConfig(false);
    }
  };

  const handleTestCloudinaryBackup = async () => {
    setTestingCloudinaryBackup(true);
    setCloudinaryTestResult(null);
    try {
      const cName = backupConfig.cloudinaryCloudName || platformSettings.cloudinaryCloudName || 'jekaqst5';
      const cPreset = backupConfig.cloudinaryUploadPreset || platformSettings.cloudinaryUploadPreset || 'school_preset';
      const cFolder = backupConfig.cloudinaryFolder || 'MahinERP_Backups';

      const res = await testCloudinaryBackupAccess(cName, cPreset, cFolder);
      setCloudinaryTestResult({ success: true, message: res.message, url: res.url });
      alert(res.message);
    } catch (err) {
      console.error(err);
      setCloudinaryTestResult({ success: false, message: err.message });
      alert("❌ Cloudinary টেস্ট ব্যর্থ: " + err.message);
    } finally {
      setTestingCloudinaryBackup(false);
    }
  };

  const handleBackupSchoolToCloudinary = async (schoolId, schoolName) => {
    setBackingUpCloudinarySchoolId(schoolId);
    setActionMessage(`[${schoolName || schoolId}] এর ডাটা Cloudinary-তে আপলোড হচ্ছে...`);
    setActionLoading(true);
    try {
      const customConfig = {
        cloudName: backupConfig.cloudinaryCloudName || platformSettings.cloudinaryCloudName || 'jekaqst5',
        uploadPreset: backupConfig.cloudinaryUploadPreset || platformSettings.cloudinaryUploadPreset || 'school_preset',
        folder: backupConfig.cloudinaryFolder || 'MahinERP_Backups'
      };
      const res = await backupSchoolToCloudinary(schoolId, schoolName, customConfig);
      alert(`🎉 [${schoolName || schoolId}] এর ডাটা সফলভাবে Cloudinary-তে ব্যাকআপ হয়েছে!\n\nফাইল: ${res.fileName}\nআকার: ${(res.size / 1024).toFixed(1)} KB`);
      fetchSchools();
    } catch (err) {
      console.error(err);
      alert(`❌ [${schoolName}] Cloudinary ব্যাকআপ ব্যর্থ: ${err.message}`);
    } finally {
      setBackingUpCloudinarySchoolId(null);
      setActionLoading(false);
    }
  };

  const handleBackupAllSchoolsToCloudinary = async () => {
    if (!window.confirm("আপনি কি সব সক্রিয় স্কুলের ডাটা Cloudinary-তে ব্যাকআপ নিতে চান?")) return;
    setActionMessage("সব স্কুলের ডাটা Cloudinary-তে ব্যাকআপ শুরু হচ্ছে...");
    setActionLoading(true);
    let successCount = 0;
    let failCount = 0;

    const customConfig = {
      cloudName: backupConfig.cloudinaryCloudName || platformSettings.cloudinaryCloudName || 'jekaqst5',
      uploadPreset: backupConfig.cloudinaryUploadPreset || platformSettings.cloudinaryUploadPreset || 'school_preset',
      folder: backupConfig.cloudinaryFolder || 'MahinERP_Backups'
    };

    for (let i = 0; i < schools.length; i++) {
      const s = schools[i];
      setActionMessage(`[${i + 1}/${schools.length}] ${s.schoolNameEn || s.id} Cloudinary-তে ব্যাকআপ হচ্ছে...`);
      try {
        await backupSchoolToCloudinary(s.id, s.schoolNameEn, customConfig);
        successCount++;
      } catch (e) {
        console.error(`Cloudinary backup error for ${s.id}:`, e);
        failCount++;
      }
    }

    setActionLoading(false);
    fetchSchools();

    const updatedWithDate = {
      ...backupConfig,
      lastAutoBackupDate: new Date().toISOString()
    };
    setBackupConfig(updatedWithDate);
    await setDoc(doc(db, 'settings', 'backup_config'), {
      lastAutoBackupDate: updatedWithDate.lastAutoBackupDate
    }, { merge: true });

    alert(`🎉 Cloudinary অল-স্কুল ব্যাকআপ সম্পন্ন!\n\nসফল: ${successCount} টি স্কুল\nব্যর্থ: ${failCount} টি স্কুল\n\nফাইলগুলো আপনার Cloudinary স্টোরেজে স্থায়ীভাবে সংরক্ষিত হয়েছে।`);
  };

  const handleTestDriveConnection = async () => {
    setTestingDrive(true);
    setTestDriveResult(null);
    try {
      if (!backupConfig.oauthToken) {
        throw new Error("গুগল ড্রাইভ কানেক্ট করা নেই! অনুগ্রহ করে আগে '১-ক্লিকে ড্রাইভ কানেক্ট করুন' বাটনে ক্লিক করুন।");
      }
      if (backupConfig.oauthExpiresAt && Date.now() > backupConfig.oauthExpiresAt) {
        if (window.confirm("⚠️ আপনার গুগল ড্রাইভ সেশনের মেয়াদ শেষ হয়ে গেছে।\n\nএখনই কি ১-ক্লিকে রিকানেক্ট করতে চান?")) {
          handleConnectGoogleOAuth();
        }
        throw new Error("গুগল ড্রাইভ সেশনের মেয়াদ শেষ। অনুগ্রহ করে ১-ক্লিকে ড্রাইভ রিকানেক্ট করুন।");
      }

      const res = await testDriveAccess(backupConfig.oauthToken, backupConfig.masterFolderUrl);
      setTestDriveResult({ success: true, message: res.message, folderName: res.folderName });
      alert(res.message);
    } catch (err) {
      console.error(err);
      const msg = err.message || '';
      const urlMatch = msg.match(/https:\/\/[^\s]+/);
      const defaultGcpNum = primaryFirebaseConfig?.messagingSenderId || '607956845399';
      const fallbackUrl = `https://console.developers.google.com/apis/api/drive.googleapis.com/overview?project=${defaultGcpNum}`;
      const isDriveApiIssue = msg.includes("Google Drive API has not been used") || msg.includes("is disabled") || msg.includes("Google Drive API");

      setTestDriveResult({ 
        success: false, 
        message: msg,
        enableUrl: urlMatch ? urlMatch[0] : (isDriveApiIssue ? fallbackUrl : null)
      });
      alert("❌ টেস্ট ব্যর্থ: " + err.message);
    } finally {
      setTestingDrive(false);
    }
  };

  const handleBackupToGoogleDrive = async (schoolId, schoolName, customFolderUrl) => {
    if (!backupConfig.oauthToken) {
      setActiveTab('backup');
      return alert("⚠️ গুগল ড্রাইভ এখনও কানেক্ট করা হয়নি!\n\nঅনুগ্রহ করে 'Drive Auto-Backup' ট্যাবে গিয়ে আপনার গুগল অ্যাকাউন্ট কানেক্ট করুন।");
    }

    if (backupConfig.oauthExpiresAt && Date.now() > backupConfig.oauthExpiresAt) {
      setActiveTab('backup');
      if (window.confirm("⚠️ আপনার গুগল ড্রাইভ সংযোগের মেয়াদ শেষ হয়ে গেছে।\n\nএখনই কি ১-ক্লিকে রিকানেক্ট করতে চান?")) {
        handleConnectGoogleOAuth();
      }
      return;
    }

    const authInput = backupConfig.oauthToken;

    const targetFolder = customFolderUrl || backupConfig.masterFolderUrl;
    if (!targetFolder) {
      return alert(`[${schoolName || schoolId}] এর জন্য কোনো গুগল ড্রাইভ ফোল্ডার লিংক দেওয়া নেই এবং মাস্টার ফোল্ডার লিংকও খালি!\n\nদয়া করে ফোল্ডার লিংক দিন।`);
    }

    setBackingUpSchoolId(schoolId);
    setActionMessage(`[${schoolName || schoolId}] এর সম্পূর্ণ ডাটা আপনার ৫ TB গুগল ড্রাইভ ফোল্ডারে ব্যাকআপ হচ্ছে...`);
    setActionLoading(true);

    try {
      const res = await backupSchoolToDrive(schoolId, schoolName, targetFolder, authInput);
      alert(`🎉 [${schoolName || schoolId}] এর ডাটা সফলভাবে গুগল ড্রাইভে ব্যাকআপ হয়েছে!\n\nফাইল: ${res.fileName}\nআকার: ${(res.size / 1024).toFixed(1)} KB`);
      fetchSchools();
    } catch (err) {
      console.error("Backup failed:", err);
      if (err.message && (err.message.includes("401") || err.message.includes("Invalid Credentials") || err.message.includes("মেয়াদ শেষ"))) {
        setActiveTab('backup');
        if (window.confirm("⚠️ গুগল ড্রাইভ সংযোগের মেয়াদ শেষ হয়ে গেছে। এখনই ১-ক্লিকে রিকানেক্ট করবেন?")) {
          handleConnectGoogleOAuth();
        }
      } else {
        alert(`❌ [${schoolName}] ব্যাকআপ ব্যর্থ: ${err.message}`);
      }
    } finally {
      setBackingUpSchoolId(null);
      setActionLoading(false);
    }
  };

  const handleBackupAllSchoolsToGoogleDrive = async () => {
    if (!backupConfig.oauthToken) {
      setActiveTab('backup');
      return alert("গুগল ড্রাইভ কানেক্ট করুন!");
    }

    if (backupConfig.oauthExpiresAt && Date.now() > backupConfig.oauthExpiresAt) {
      setActiveTab('backup');
      if (window.confirm("⚠️ গুগল ড্রাইভ সংযোগের মেয়াদ শেষ হয়ে গেছে।\n\nএখনই কি ১-ক্লিকে রিকানেক্ট করতে চান?")) {
        handleConnectGoogleOAuth();
      }
      return;
    }

    const authInput = backupConfig.oauthToken;

    if (!window.confirm(`আপনি কি সব সক্রিয় স্কুলের ডাটা গুগল ড্রাইভে ব্যাকআপ নিতে চান?`)) return;

    setActionMessage(`সব স্কুলের ডাটা ব্যাকআপ শুরু হচ্ছে...`);
    setActionLoading(true);

    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < schools.length; i++) {
      const s = schools[i];
      const targetFolder = s.googleDriveFolderUrl || backupConfig.masterFolderUrl;
      if (!targetFolder) {
        failCount++;
        continue;
      }
      setActionMessage(`[${i + 1}/${schools.length}] ${s.schoolNameEn || s.id} ব্যাকআপ হচ্ছে...`);
      try {
        await backupSchoolToDrive(s.id, s.schoolNameEn, targetFolder, authInput);
        successCount++;
      } catch (e) {
        console.error(`Backup error for ${s.id}:`, e);
        failCount++;
      }
    }

    setActionLoading(false);
    fetchSchools();

    const updatedWithDate = {
      ...backupConfig,
      lastAutoBackupDate: new Date().toISOString()
    };
    setBackupConfig(updatedWithDate);
    await setDoc(doc(db, 'settings', 'backup_config'), {
      lastAutoBackupDate: updatedWithDate.lastAutoBackupDate
    }, { merge: true });

    alert(`🎉 অল-স্কুল ব্যাকআপ সম্পন্ন!\n\nসফল: ${successCount} টি স্কুল\nব্যর্থ / ফোল্ডারবিহীন: ${failCount} টি স্কুল\n\nফাইলগুলো আপনার ৫ TB গুগল ড্রাইভ ফোল্ডারে সংরক্ষিত হয়েছে।`);
  };

  const handleImportBackup = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setActionMessage(`Reading Backup File...`);
    setActionLoading(true);
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const jsonData = JSON.parse(event.target.result);
        if (!window.confirm(`Are you sure you want to restore backup for tenant ID: ${jsonData.schoolId}? This will overwrite existing data with the same IDs.`)) {
          setActionLoading(false);
          return;
        }
        setActionMessage(`Restoring Data for ${jsonData.schoolId}... Please wait.`);
        await importTenantData(jsonData);
        alert(`Backup for ${jsonData.schoolId} restored successfully!`);
        fetchSchools();
      } catch (error) {
        console.error(error);
        alert("Invalid backup file or restoration failed.");
      }
      setActionLoading(false);
    };
    reader.readAsText(file);
    e.target.value = null; // Reset input
  };

  const handleUpdateSchoolDetails = async () => {
    if (!editModal.expiry) return alert("Please select a date.");
    
    // Check if ID is being renamed
    if (editModal.newId && editModal.newId !== editModal.id) {
      if (!window.confirm(`Are you sure you want to change the School ID from ${editModal.id} to ${editModal.newId}? This is a heavy operation and will migrate all data.`)) return;
      setActionMessage(`Migrating school ${editModal.id} to ${editModal.newId}... Please wait.`);
      setActionLoading(true);
      try {
        await renameTenantId(editModal.id, editModal.newId);
        // After renaming, the old doc is deleted. Update the new doc with the form details.
        await updateDoc(doc(db, 'schools', editModal.newId), { 
          schoolNameEn: editModal.schoolNameEn,
          schoolNameBn: editModal.schoolNameBn,
          adminEmail: editModal.adminEmail,
          subscriptionExpiry: editModal.expiry,
          customDomain: editModal.customDomain.toLowerCase().trim(),
          googleDriveFolderUrl: (editModal.googleDriveFolderUrl || '').trim()
        });
        setEditModal({ isOpen: false, id: '', newId: '', schoolNameEn: '', schoolNameBn: '', adminEmail: '', expiry: '', customDomain: '', googleDriveFolderUrl: '' });
        fetchSchools();
        alert("School ID migrated and details updated successfully!");
      } catch (e) {
        console.error(e);
        alert("Failed to migrate school ID.");
      }
      setActionLoading(false);
      return;
    }

    // Normal update
    try {
      await updateDoc(doc(db, 'schools', editModal.id), { 
        schoolNameEn: editModal.schoolNameEn,
        schoolNameBn: editModal.schoolNameBn,
        adminEmail: editModal.adminEmail,
        subscriptionExpiry: editModal.expiry,
        customDomain: editModal.customDomain.toLowerCase().trim(),
        googleDriveFolderUrl: (editModal.googleDriveFolderUrl || '').trim()
      });
      setEditModal({ isOpen: false, id: '', newId: '', schoolNameEn: '', schoolNameBn: '', adminEmail: '', expiry: '', customDomain: '', googleDriveFolderUrl: '' });
      fetchSchools();
      alert("School details updated!");
    } catch(e) {
      console.error(e);
      alert("Failed to update school details.");
    }
  };

  const handleSendEmail = (emails = [], subject = '', body = '') => {
    const targetEmails = emails.length > 0 ? emails : selectedClients;
    if (targetEmails.length === 0) return alert("No clients selected!");
    
    const finalSubject = subject || emailSubject || 'Important Update from MahinSaaS';
    const finalBody = body || emailBody || 'Dear Admin,\n\n';

    const mailtoLink = `mailto:?bcc=${targetEmails.join(',')}&subject=${encodeURIComponent(finalSubject)}&body=${encodeURIComponent(finalBody)}`;
    window.location.href = mailtoLink;
  };

  const handleSendReminder = (email, schoolName, expiryDate) => {
    const sub = `Action Required: Subscription Expiring Soon for ${schoolName}`;
    const body = `Dear ${schoolName} Admin,\n\nThis is a gentle reminder that your subscription with MahinSaaS will expire on ${expiryDate}.\n\nPlease renew your subscription to avoid any service interruptions.\n\nThank you,\nMahinSaaS Team`;
    handleSendEmail([email], sub, body);
  };

  const expiringSchools = schools.filter(s => {
    if(!s.subscriptionExpiry) return false;
    const diffTime = new Date(s.subscriptionExpiry) - new Date();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 60;
  });

  return (
    <div style={{ padding: '20px' }}>
      
      {/* 60-Day Expiry Alerts */}
      {expiringSchools.length > 0 && (
        <div className={styles.alertPanel}>
          <div className={styles.alertHeader}>
            <MdWarning size={24} />
            <span>Action Required: Subscriptions Expiring Soon ({expiringSchools.length})</span>
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {expiringSchools.map(s => (
              <div key={s.id} className={styles.alertItem}>
                <div>
                  <strong>{s.schoolNameEn}</strong> 
                  <span style={{ color: '#64748b', fontSize: '13px', marginLeft: '10px' }}>Expires: {s.subscriptionExpiry}</span>
                </div>
                <button className={`${styles.actionBtn} ${styles.btnDanger}`} onClick={() => handleSendReminder(s.adminEmail, s.schoolNameEn, s.subscriptionExpiry)}>
                  <MdMail /> Send Reminder
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Stats */}
      <div className={styles.dashboardGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#e0e7ff', color: '#4f46e5' }}><MdOutlineBusiness /></div>
          <div className={styles.statInfo}><h3>{schools.length}</h3><p>Total Schools</p></div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dcfce7', color: '#16a34a' }}><MdPlayArrow /></div>
          <div className={styles.statInfo}><h3>{schools.filter(s=>s.status==='Active').length}</h3><p>Active Clients</p></div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#ef4444' }}><MdPause /></div>
          <div className={styles.statInfo}><h3>{schools.filter(s=>s.status==='Suspended').length}</h3><p>Suspended Clients</p></div>
        </div>
      </div>

      {/* Tabs / Content Routing Map */}
      <div style={{ marginTop: '20px' }}>
        {/* 1. Overview Tab - Complete SaaS Eagle-Eye Platform Metrics */}
        {activeTab === 'overview' && (
          <div>
            {/* Quick Action Command Toolbar */}
            <div style={{ 
              background: '#ffffff', 
              padding: '16px 20px', 
              borderRadius: '16px', 
              boxShadow: '0 4px 15px rgba(0,0,0,0.04)', 
              display: 'flex', 
              gap: '12px', 
              flexWrap: 'wrap', 
              alignItems: 'center', 
              marginBottom: '24px',
              border: '1px solid #e2e8f0'
            }}>
              <span style={{ fontWeight: 800, fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                ⚡ কুইক অ্যাকশন:
              </span>
              <button 
                onClick={() => navigate('/super-admin/onboard')} 
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)' }}
              >
                <MdPersonAdd size={16}/> নতুন স্কুল অনবোর্ড
              </button>
              <button 
                onClick={() => navigate('/super-admin/broadcast')} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
                style={{ color: '#0891b2', borderColor: '#0891b2' }}
              >
                <MdCampaign size={16}/> ইন-অ্যাপ ব্রডকাস্ট নোটিশ
              </button>
              <button 
                onClick={() => {
                  setSaasInvoiceModal(prev => ({ ...prev, isOpen: true }));
                }} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
                style={{ color: '#16a34a', borderColor: '#16a34a' }}
              >
                <MdReceiptLong size={16}/> নতুন SaaS বিলিং ইনভয়েস
              </button>
              <button 
                onClick={() => navigate('/super-admin/sms')} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
                style={{ color: '#d97706', borderColor: '#d97706' }}
              >
                <MdSms size={16}/> এসএমএস কোটা ও ওয়ালেট
              </button>
              <button 
                onClick={() => navigate('/super-admin/backup')} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
                style={{ color: '#4f46e5', borderColor: '#4f46e5' }}
              >
                <MdCloudSync size={16}/> ড্রাইভ অটো-ব্যাকআপ
              </button>
              <button 
                onClick={() => navigate('/super-admin/logs')} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
                style={{ color: '#64748b', borderColor: '#94a3b8' }}
              >
                <MdManageHistory size={16}/> অডিট অ্যাক্টিভিটি লগ
              </button>
            </div>

            {/* Platform Analytics Cards Grid (6 Metric Cards) */}
            <div className={styles.dashboardGrid}>
              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#e0f2fe', color: '#0284c7' }}>
                  <MdOutlineBusiness />
                </div>
                <div className={styles.statInfo}>
                  <h3>{schools.length}</h3>
                  <p>মোট স্কুল ক্লায়েন্ট</p>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                    সক্রিয়: <strong style={{ color: '#16a34a' }}>{schools.filter(s=>s.status==='Active').length}</strong> | স্থগিত: <strong style={{ color: '#ef4444' }}>{schools.filter(s=>s.status==='Suspended').length}</strong>
                  </div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#dcfce7', color: '#16a34a' }}>
                  <MdAssessment />
                </div>
                <div className={styles.statInfo}>
                  <h3>{platformMetrics.loading ? '...' : platformMetrics.totalStudents.toLocaleString()}</h3>
                  <p>মোট শিক্ষার্থী (সেন্ট্রাল)</p>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                    শিক্ষক ও কর্মকর্তা: <strong>{platformMetrics.totalTeachers.toLocaleString()}</strong> জন
                  </div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#d97706' }}>
                  <MdAttachMoney />
                </div>
                <div className={styles.statInfo}>
                  <h3>৳{platformMetrics.loading ? '...' : platformMetrics.totalRevenue.toLocaleString()}</h3>
                  <p>মোট সংগৃহীত SaaS রেভিনিউ</p>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                    মোট ইনভয়েস: <strong>{saasInvoices.length}</strong> টি
                  </div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#f3e8ff', color: '#9333ea' }}>
                  <MdSms />
                </div>
                <div className={styles.statInfo}>
                  <h3>{smsGatewayStatus.status === 'online' ? 'সক্রিয়' : 'রেডি'}</h3>
                  <p>ক্লাউডফ্লেয়ার SMS গেটওয়ে</p>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>Worker: Active</span>
                    <button onClick={handlePingSmsGateway} style={{ background: 'none', border: 'none', color: '#7c3aed', cursor: 'pointer', fontWeight: 'bold' }}>[টেস্ট]</button>
                  </div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#ecfdf5', color: '#059669' }}>
                  <MdCloudSync />
                </div>
                <div className={styles.statInfo}>
                  <h3>{backupConfig.autoBackupEnabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</h3>
                  <p>গুগল ড্রাইভ অটো-ব্যাকআপ</p>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                    শিডিউল: <strong>{backupConfig.backupFrequency || 'সাপ্তাহিক'}</strong>
                  </div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon} style={{ background: '#fff1f2', color: '#e11d48' }}>
                  <MdWarning />
                </div>
                <div className={styles.statInfo}>
                  <h3>{schools.filter(s => {
                    if (!s.subscriptionExpiry) return false;
                    const diff = (new Date(s.subscriptionExpiry) - new Date()) / (1000 * 60 * 60 * 24);
                    return diff <= 30;
                  }).length}</h3>
                  <p>জরুরি নবায়ন প্রয়োজন</p>
                  <div style={{ fontSize: '11px', color: '#e11d48', marginTop: '3px' }}>
                    মেয়াদ শেষ হচ্ছে (≤ ৩০ দিন)
                  </div>
                </div>
              </div>
            </div>

            {/* Expiring Soon Action Box */}
            {schools.filter(s => {
              if (!s.subscriptionExpiry) return false;
              const diff = (new Date(s.subscriptionExpiry) - new Date()) / (1000 * 60 * 60 * 24);
              return diff <= 30;
            }).length > 0 && (
              <div className={styles.alertPanel} style={{ marginBottom: '24px' }}>
                <div className={styles.alertHeader}>
                  <MdWarning size={22} />
                  <span>⚠️ জরুরি রিনিউয়াল অ্যালার্ট: পরবর্তী ৩০ দিনের মধ্যে মেয়াদ শেষ হচ্ছে এমন স্কুল</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '12px' }}>
                  {schools.filter(s => {
                    if (!s.subscriptionExpiry) return false;
                    const diff = (new Date(s.subscriptionExpiry) - new Date()) / (1000 * 60 * 60 * 24);
                    return diff <= 30;
                  }).map(s => {
                    const daysLeft = Math.ceil((new Date(s.subscriptionExpiry) - new Date()) / (1000 * 60 * 60 * 24));
                    const isExp = daysLeft < 0;
                    return (
                      <div key={s.id} style={{ background: '#ffffff', padding: '14px 18px', borderRadius: '10px', border: '1px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 800, color: '#1e293b' }}>{s.schoolNameEn}</div>
                          <div style={{ fontSize: '12px', color: isExp ? '#dc2626' : '#b45309', fontWeight: 'bold' }}>
                            {isExp ? `❌ মেয়াদ শেষ হয়েছে (${Math.abs(daysLeft)} দিন আগে)` : `⏳ আর মাত্র ${daysLeft} দিন বাকি (${s.subscriptionExpiry})`}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>{s.adminEmail}</div>
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button 
                            onClick={() => handleSendWhatsAppReminder(s)}
                            className={styles.actionBtn}
                            style={{ background: '#25d366', color: '#ffffff', padding: '6px 10px', fontSize: '12px' }}
                            title="হোয়াটসঅ্যাপ রিমাইন্ডার পাঠান"
                          >
                            📲 WhatsApp
                          </button>
                          <button 
                            onClick={() => {
                              setSaasInvoiceModal({
                                isOpen: true,
                                schoolId: s.id,
                                schoolName: s.schoolNameEn || s.id,
                                plan: 'Standard / Growth (গ্রোথ প্ল্যান)',
                                amount: '15000',
                                method: 'bKash',
                                trxId: '',
                                durationMonths: 12,
                                paymentDate: new Date().toISOString().split('T')[0],
                                notes: 'বাৎসরিক ক্লাউড সাবস্ক্রিপশন নবায়ন'
                              });
                            }}
                            className={styles.actionBtn}
                            style={{ background: '#2563eb', color: '#ffffff', padding: '6px 10px', fontSize: '12px' }}
                            title="সাবস্ক্রিপশন ইনভয়েস তৈরি করুন"
                          >
                            💳 রিনিউ
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick School Access & Biometric Monitor Table */}
            <div className={styles.tableContainer}>
              <div className={styles.tableHeader}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>🏫 স্কুল ক্লায়েন্ট ও লাইভ বায়োমেট্রিক স্ট্যাটাস</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748b' }}>সুপার এডমিন থেকে যেকোনো স্কুলে ১-ক্লিকে লগইন করুন বা বায়োমেট্রিক হাজিরা সিঙ্ক পরীক্ষা করুন</p>
                </div>
                <button onClick={fetchSchools} className={`${styles.actionBtn} ${styles.btnOutline}`}>
                  <MdRefresh size={16}/> রিফ্রেশ
                </button>
              </div>

              <table className={styles.premiumTable}>
                <thead>
                  <tr>
                    <th>স্কুল পরিচিতি</th>
                    <th>ডাটাবেস মোড</th>
                    <th>বায়োমেট্রিক হাজিরা সিঙ্ক</th>
                    <th>সাবস্ক্রিপশন মেয়াদ</th>
                    <th>অ্যাকশন (Direct Control)</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.map(s => {
                    const isExp = new Date(s.subscriptionExpiry) < new Date();
                    // Biometric sync evaluation
                    const lastSyncTime = s.lastBiometricSync || s.biometricStatus?.lastSync;
                    const hoursSinceSync = lastSyncTime ? (Date.now() - new Date(lastSyncTime).getTime()) / (1000 * 60 * 60) : 999;
                    const isBioOnline = hoursSinceSync < 2;
                    const isBioIdle = hoursSinceSync >= 2 && hoursSinceSync < 24;

                    return (
                      <tr key={s.id}>
                        <td>
                          <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '15px' }}>{s.schoolNameEn}</div>
                          <div style={{ fontSize: '12px', color: '#64748b' }}>
                            ID: <code>{s.id}</code> | {s.adminEmail}
                          </div>
                          {s.customDomain && (
                            <div style={{ fontSize: '12px', color: '#2563eb', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span>🌐 {s.customDomain}</span>
                              <button 
                                onClick={() => handleVerifyDns(s)}
                                style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', fontSize: '10px', color: '#1d4ed8', padding: '1px 6px', cursor: 'pointer' }}
                              >
                                {dnsVerification[s.id]?.loading ? '⏳' : 'DNS ভেরিফাই'}
                              </button>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`${styles.badge}`} style={{ 
                            background: s.databaseType === 'Dedicated' ? '#f3e8ff' : '#e0e7ff',
                            color: s.databaseType === 'Dedicated' ? '#7e22ce' : '#3730a3'
                          }}>
                            {s.databaseType === 'Dedicated' ? '⚡ Dedicated DB' : '☁️ Shared Firestore'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {isBioOnline ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#16a34a', fontWeight: 'bold', fontSize: '12.5px' }}>
                                <MdWifi size={16}/> অনলাইন (Online)
                              </span>
                            ) : isBioIdle ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#ca8a04', fontWeight: 'bold', fontSize: '12.5px' }}>
                                <MdWifi size={16}/> আইডল ({Math.floor(hoursSinceSync)} ঘণ্টা আগে)
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#94a3b8', fontSize: '12px' }}>
                                <MdWifiOff size={16}/> অফলাইন / কোনো সিঙ্ক নেই
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span style={{ color: isExp ? '#ef4444' : '#0f172a', fontWeight: isExp ? 800 : 600 }}>
                            {s.subscriptionExpiry || 'অনির্দিষ্ট'}
                          </span>
                          {isExp && <span style={{ display: 'block', fontSize: '11px', color: '#ef4444', fontWeight: 800 }}>মেয়াদোত্তীর্ণ</span>}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button 
                              onClick={() => handleImpersonateSchool(s)}
                              className={`${styles.actionBtn} ${styles.btnPrimary}`}
                              style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)', boxShadow: '0 2px 8px rgba(2,132,199,0.3)' }}
                              title="১-ক্লিকে এই স্কুলের অ্যাডমিন ড্যাশবোর্ডে প্রবেশ করুন"
                            >
                              <MdLogin size={16}/> Login as Admin
                            </button>
                            <button 
                              onClick={() => handleOpenCustomization(s)}
                              className={`${styles.actionBtn} ${styles.btnOutline}`}
                              title="মডিউল পারমিশন ও সেটিংস"
                              style={{ color: '#0891b2', borderColor: '#0891b2' }}
                            >
                              <MdPalette size={16}/> মডিউল
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. Subscriptions & Billing Tab */}
        {activeTab === 'subscriptions' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>💳 স্কুল সাবস্ক্রিপশন ও SaaS বিলিং ইনভয়েস</h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>স্কুল সমূহের বার্ষিক/মাসিক সফটওয়্যার ফি রেকর্ড করুন এবং অফিসিয়াল মেমো প্রিন্ট করুন</p>
              </div>
              <button 
                onClick={() => setSaasInvoiceModal({
                  isOpen: true,
                  schoolId: schools[0]?.id || '',
                  schoolName: schools[0]?.schoolNameEn || '',
                  plan: 'Standard / Growth (গ্রোথ প্ল্যান)',
                  amount: '15000',
                  method: 'bKash',
                  trxId: '',
                  durationMonths: 12,
                  paymentDate: new Date().toISOString().split('T')[0],
                  notes: 'বাৎসরিক ক্লাউড সাবস্ক্রিপশন ও সফটওয়্যার রক্ষণাবেক্ষণ ফি'
                })}
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)', padding: '10px 20px', fontSize: '14px' }}
              >
                ➕ নতুন SaaS ইনভয়েস তৈরি করুন
              </button>
            </div>

            {/* Subscriptions Upcoming Renewals Table */}
            <div className={styles.tableContainer} style={{ marginBottom: '30px' }}>
              <div className={styles.tableHeader}>
                <h3 style={{ fontSize: '16px', fontWeight: 700 }}>⏳ আসন্ন রিনিউয়াল ও মেয়াদ ট্র্যাকিং (Next 6 Months)</h3>
              </div>
              <table className={styles.premiumTable}>
                <thead>
                  <tr>
                    <th>স্কুল নাম ও আইডি</th>
                    <th>এডমিন ইমেইল</th>
                    <th>মেয়াদ সমাপ্তির তারিখ</th>
                    <th>স্ট্যাটাস</th>
                    <th>অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {schools
                    .filter(school => {
                      if (!school.subscriptionExpiry) return false;
                      const expiryDate = new Date(school.subscriptionExpiry);
                      const today = new Date();
                      const sixMonthsFromNow = new Date();
                      sixMonthsFromNow.setMonth(today.getMonth() + 6);
                      return (expiryDate >= today && expiryDate <= sixMonthsFromNow) || expiryDate < today;
                    })
                    .sort((a, b) => new Date(a.subscriptionExpiry) - new Date(b.subscriptionExpiry))
                    .map(school => {
                      const isExpired = new Date(school.subscriptionExpiry) < new Date();
                      return (
                        <tr key={school.id}>
                          <td>
                            <strong>{school.schoolNameEn || school.name}</strong><br/>
                            <span style={{ fontSize: '12px', color: '#64748b' }}>ID: {school.id}</span>
                          </td>
                          <td>{school.adminEmail}</td>
                          <td style={{ fontWeight: 'bold', color: isExpired ? '#ef4444' : '#d97706' }}>
                            {school.subscriptionExpiry}
                          </td>
                          <td>
                            <span className={styles.badge} style={{ 
                              background: isExpired ? '#fee2e2' : '#fef3c7',
                              color: isExpired ? '#dc2626' : '#d97706'
                            }}>
                              {isExpired ? 'মেয়াদ শেষ (Expired)' : 'আসন্ন রিনিউয়াল'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button 
                                onClick={() => handleSendWhatsAppReminder(school)}
                                className={styles.actionBtn}
                                style={{ background: '#25d366', color: '#fff', fontSize: '12px', padding: '6px 10px' }}
                              >
                                📲 WhatsApp
                              </button>
                              <button 
                                onClick={() => {
                                  setSaasInvoiceModal({
                                    isOpen: true,
                                    schoolId: school.id,
                                    schoolName: school.schoolNameEn || school.id,
                                    plan: 'Standard / Growth (গ্রোথ প্ল্যান)',
                                    amount: '15000',
                                    method: 'bKash',
                                    trxId: '',
                                    durationMonths: 12,
                                    paymentDate: new Date().toISOString().split('T')[0],
                                    notes: 'বাৎসরিক ক্লাউড সাবস্ক্রিপশন নবায়ন ফি'
                                  });
                                }}
                                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                                style={{ fontSize: '12px', padding: '6px 12px' }}
                              >
                                💳 রিনিউ ইনভয়েস
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {schools.filter(school => school.subscriptionExpiry && new Date(school.subscriptionExpiry) <= new Date(new Date().setMonth(new Date().getMonth() + 6))).length === 0 && (
                    <tr>
                      <td colSpan="5" style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>
                        পরবর্তী ৬ মাসের মধ্যে কোনো স্কুলের মেয়াদ শেষ হচ্ছে না।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Collected SaaS Invoices History Table */}
            <div className={styles.tableContainer}>
              <div className={styles.tableHeader}>
                <h3 style={{ fontSize: '16px', fontWeight: 700 }}>📜 সংগৃহীত SaaS পেমেন্ট ইনভয়েস হিস্ট্রি ({saasInvoices.length})</h3>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#16a34a' }}>
                  মোট সংগৃহীত: ৳{platformMetrics.totalRevenue.toLocaleString()}
                </span>
              </div>
              <table className={styles.premiumTable}>
                <thead>
                  <tr>
                    <th>ইনভয়েস নং</th>
                    <th>স্কুল নাম</th>
                    <th>প্ল্যান / প্যাকেজ</th>
                    <th>টাকার পরিমাণ</th>
                    <th>পেমেন্ট মাধ্যম ও TrxID</th>
                    <th>তারিখ</th>
                    <th>নতুন মেয়াদ</th>
                    <th>অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {saasInvoices.map(inv => (
                    <tr key={inv.id}>
                      <td>
                        <strong style={{ color: '#2563eb' }}>{inv.invoiceNo}</strong>
                      </td>
                      <td>
                        <strong>{inv.schoolName}</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>{inv.schoolId}</div>
                      </td>
                      <td>{inv.plan}</td>
                      <td>
                        <strong style={{ color: '#16a34a', fontSize: '15px' }}>
                          ৳{(inv.amount || 0).toLocaleString()}
                        </strong>
                      </td>
                      <td>
                        <span style={{ fontWeight: 600 }}>{inv.paymentMethod}</span>
                        {inv.transactionId && (
                          <div style={{ fontSize: '11px', color: '#64748b' }}>Trx: {inv.transactionId}</div>
                        )}
                      </td>
                      <td>{inv.paymentDate}</td>
                      <td>
                        <span style={{ color: '#0f172a', fontWeight: 600 }}>{inv.newExpiryDate}</span>
                      </td>
                      <td>
                        <button 
                          onClick={() => setPrintMemoModal({ isOpen: true, invoice: inv })}
                          className={`${styles.actionBtn} ${styles.btnOutline}`}
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                        >
                          🖨️ রসিদ প্রিন্ট
                        </button>
                      </td>
                    </tr>
                  ))}
                  {saasInvoices.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        এখনো কোনো SaaS ইনভয়েস রেকর্ড করা হয়নি। উপরে "নতুন SaaS ইনভয়েস তৈরি করুন" বোতামে চাপ দিয়ে পেমেন্ট রেকর্ড করুন।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. SMS & Gateway Tab */}
        {activeTab === 'sms' && (
          <div>
            {/* Top Policy & Architecture Banner */}
            <div style={{
              background: 'linear-gradient(135deg, #0f172a, #1e293b)',
              color: '#ffffff',
              padding: '24px',
              borderRadius: '16px',
              marginBottom: '24px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                <span style={{ fontSize: '24px' }}>📱</span>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#38bdf8' }}>
                  দ্বিমুখী সেন্ট্রাল ও নিজস্ব এসএমএস গেটওয়ে আর্কিটেকচার (Hybrid SMS Engine)
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: '13.5px', color: '#cbd5e1', lineHeight: 1.6 }}>
                💡 <strong>কীভাবে কাজ করবে:</strong><br/>
                <strong>১। সেন্ট্রাল প্ল্যাটফর্ম এসএমএস:</strong> যেসকল স্কুল আপনার কাছ থেকে এসএমএস প্যাকেজ কিনবে (তাদের এডমিন প্যানেলে নিজস্ব API Key ফাঁকা রাখবে), তাদের মেসেজ নিচে দেওয়া আপনার <strong>সেন্ট্রাল মাস্টার এসএমএস গেটওয়ে</strong> দিয়ে প্রেরিত হবে এবং প্রতি এসএমএসে তাদের MahinERP ব্যালেন্স থেকে ১টি করে কোটা কমবে।<br/>
                <strong>২। ক্লায়েন্টের নিজস্ব এপিআই:</strong> কোনো স্কুল যদি তাদের এডমিন প্যানেল থেকে তাদের নিজস্ব বাল্ক এসএমএস (BulkSMSBD / Greenweb / MimSMS) এর API Key ও Sender ID বসায়, তখন সিস্টেম সরাসরি তাদের নিজস্ব অ্যাকাউন্ট থেকে মেসেজ পাঠাবে; আপনার মাস্টার অ্যাকাউন্ট বা কোটা থেকে কোনো এসএমএস যাবে না।
              </p>
            </div>

            {/* Master Credentials & Live Test Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginBottom: '24px' }}>
              {/* Card 1: Master SMS Gateway Credentials Form */}
              <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                    ⚙️ সেন্ট্রাল মাস্টার এসএমএস গেটওয়ে সেটিংস
                  </h3>
                  <span className={styles.badge} style={{ background: masterSmsConfig.masterSmsApiKey ? '#dcfce7' : '#fee2e2', color: masterSmsConfig.masterSmsApiKey ? '#15803d' : '#dc2626' }}>
                    {masterSmsConfig.masterSmsApiKey ? '✓ কনফিগার্ড' : '❌ আনকনফিগার্ড'}
                  </span>
                </div>

                <div className={styles.formGroup}>
                  <label>Master Gateway Partner</label>
                  <select 
                    className={styles.formControl}
                    value={masterSmsConfig.masterSmsProvider}
                    onChange={(e) => {
                      const val = e.target.value;
                      let defaultUrl = masterSmsConfig.masterSmsApiUrl;
                      if (val === 'bulksmsbd') defaultUrl = 'https://bulksmsbd.net/api/smsapi';
                      if (val === 'greenweb') defaultUrl = 'https://api.greenweb.com.bd/api.php';
                      if (val === 'mimsms') defaultUrl = 'https://api.mimsms.com/api/SmsSending/Send';
                      setMasterSmsConfig(prev => ({
                        ...prev,
                        masterSmsProvider: val,
                        masterSmsApiUrl: defaultUrl
                      }));
                    }}
                  >
                    <option value="bulksmsbd">BulkSMSBD (bulksmsbd.net - Recommended)</option>
                    <option value="greenweb">Greenweb (greenweb.com.bd)</option>
                    <option value="mimsms">MimSMS (mimsms.com)</option>
                    <option value="generic">কাস্টম / অন্যান্য গেটওয়ে</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ margin: 0 }}>Master SMS API Key / Token</label>
                    <button 
                      type="button" 
                      onClick={() => setShowMasterApiKey(!showMasterApiKey)} 
                      style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '11px', cursor: 'pointer', fontWeight: 700 }}
                    >
                      {showMasterApiKey ? 'গোপন করুন' : 'দেখান'}
                    </button>
                  </div>
                  <input 
                    type={showMasterApiKey ? "text" : "password"} 
                    className={styles.formControl}
                    value={masterSmsConfig.masterSmsApiKey}
                    onChange={e => setMasterSmsConfig({ ...masterSmsConfig, masterSmsApiKey: e.target.value })}
                    placeholder="আপনার বাল্ক এসএমএস মাস্টার API Key লিখুন"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Approved Sender ID (Approved Masking / Non-Masking)</label>
                  <input 
                    type="text" 
                    className={styles.formControl}
                    value={masterSmsConfig.masterSenderId}
                    onChange={e => setMasterSmsConfig({ ...masterSmsConfig, masterSenderId: e.target.value })}
                    placeholder="যেমন: 88096489050 বা APPROVED_SENDER"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Master API Endpoint URL</label>
                  <input 
                    type="text" 
                    className={styles.formControl}
                    value={masterSmsConfig.masterSmsApiUrl}
                    onChange={e => setMasterSmsConfig({ ...masterSmsConfig, masterSmsApiUrl: e.target.value })}
                    placeholder="https://bulksmsbd.net/api/smsapi"
                  />
                </div>

                <button 
                  onClick={handleSaveMasterSmsConfig}
                  disabled={savingMasterSms}
                  className={`${styles.actionBtn} ${styles.btnPrimary}`}
                  style={{ width: '100%', justifyContent: 'center', padding: '12px', marginTop: '10px' }}
                >
                  {savingMasterSms ? '⏳ সংরক্ষণ হচ্ছে...' : '💾 সেন্ট্রাল মাস্টার গেটওয়ে সংরক্ষণ করুন'}
                </button>
              </div>

              {/* Card 2: Live Test Delivery & Worker Health */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Live Test Sender */}
                <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0' }}>
                  <h3 style={{ margin: '0 0 12px', fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                    📨 সেন্ট্রাল মাস্টার টেস্ট এসএমএস (Live Test)
                  </h3>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 14px' }}>
                    মাস্টার ক্রেডেনশিয়াল ঠিকমতো কাজ করছে কি না তা যেকোনো নম্বরে টেস্ট এসএমএস পাঠিয়ে যাচাই করুন:
                  </p>
                  
                  <div className={styles.formGroup}>
                    <label>পরীক্ষামূলক মোবাইল নম্বর</label>
                    <input 
                      type="text" 
                      className={styles.formControl}
                      value={testSmsPhone}
                      onChange={e => setTestSmsPhone(e.target.value)}
                      placeholder="যেমন: 01700123456"
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>টেস্ট বার্তা</label>
                    <input 
                      type="text" 
                      className={styles.formControl}
                      value={testSmsMessage}
                      onChange={e => setTestSmsMessage(e.target.value)}
                      placeholder="টেস্ট বার্তা..."
                    />
                  </div>

                  <button 
                    onClick={handleSendTestSms}
                    disabled={sendingTestSms}
                    className={`${styles.actionBtn} ${styles.btnPrimary}`}
                    style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)', width: '100%', justifyContent: 'center', padding: '11px' }}
                  >
                    {sendingTestSms ? '⏳ এসএমএস পাঠানো হচ্ছে...' : '📨 টেস্ট এসএমএস পাঠান'}
                  </button>
                </div>

                {/* Cloudflare Worker Ping */}
                <div style={{ background: '#ffffff', padding: '20px', borderRadius: '16px', boxShadow: '0 4px 15px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>📡 ক্লাউডফ্লেয়ার গেটওয়ে হেলথ</h4>
                    <span className={styles.badge} style={{ background: smsGatewayStatus.status === 'online' ? '#dcfce7' : '#e0e7ff', color: smsGatewayStatus.status === 'online' ? '#16a34a' : '#4338ca' }}>
                      {smsGatewayStatus.status === 'online' ? `🟢 অনলাইন (${smsGatewayStatus.latency}ms)` : '⚡ সক্রিয় (Active)'}
                    </span>
                  </div>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 12px' }}>
                    ওয়ার্কার গেটওয়ে: <code>https://mahinerp-school.shopthakurgaon.workers.dev</code>
                  </p>
                  <button 
                    onClick={handlePingSmsGateway}
                    disabled={smsGatewayStatus.pinging}
                    className={`${styles.actionBtn} ${styles.btnOutline}`}
                    style={{ width: '100%', justifyContent: 'center', padding: '8px' }}
                  >
                    {smsGatewayStatus.pinging ? '⏳ পিং করা হচ্ছে...' : '⚡ গেটওয়ে টেস্ট ও পিং'}
                  </button>
                </div>
              </div>
            </div>

            {/* School SMS Quota & Balances Table */}
            <div className={styles.tableContainer}>
              <div className={styles.tableHeader}>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>💬 স্কুল ভিত্তিক এসএমএস কোটা, মোড ও ব্যালেন্স ট্র্যাকার</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748b' }}>কোন স্কুল নিজস্ব API ব্যবহার করছে আর কে প্ল্যাটফর্ম সেন্ট্রাল কোটা থেকে নিচ্ছে তা দেখুন</p>
                </div>
                <button onClick={fetchSchools} className={`${styles.actionBtn} ${styles.btnOutline}`}>
                  <MdRefresh size={16}/> রিফ্রেশ
                </button>
              </div>

              <table className={styles.premiumTable}>
                <thead>
                  <tr>
                    <th>স্কুল নাম ও আইডি</th>
                    <th>সক্রিয় এসএমএস মোড (SMS Mode)</th>
                    <th>সার্ভিস স্ট্যাটাস (Status)</th>
                    <th>নির্ধারিত কোটা (Total Quota)</th>
                    <th>ব্যবহৃত এসএমএস (Sent)</th>
                    <th>অবশিষ্ট ব্যালেন্স (Remaining)</th>
                    <th>এসএমএস নিয়ন্ত্রণ (Action)</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.map(s => {
                    const quota = s.smsQuota || 5000;
                    const balance = s.smsBalance !== undefined ? s.smsBalance : (s.smsQuota || 5000);
                    const sent = Math.max(0, quota - balance);
                    const usesOwnApi = !!s.hasOwnSmsKey;
                    const isServiceDisabled = s.smsServiceDisabled === true || s.smsStatus === 'Disabled';

                    return (
                      <tr key={s.id} style={{ background: isServiceDisabled ? '#fef2f2' : undefined }}>
                        <td>
                          <strong>{s.schoolNameEn}</strong>
                          <div style={{ fontSize: '12px', color: '#64748b' }}>ID: {s.id}</div>
                        </td>
                        <td>
                          {usesOwnApi ? (
                            <div>
                              <span className={styles.badge} style={{ background: '#dcfce7', color: '#15803d', fontWeight: 800 }}>
                                🏢 নিজস্ব এপিআই (Client Own API)
                              </span>
                              <div style={{ fontSize: '11px', color: '#166534', marginTop: '3px' }}>
                                নিজস্ব ব্যালেন্স থেকে মেসেজ যায় (কোটা অক্ষত)
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className={styles.badge} style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 800 }}>
                                👑 সেন্ট্রাল কোটা (Platform Managed)
                              </span>
                              <div style={{ fontSize: '11px', color: '#0284c7', marginTop: '3px' }}>
                                আপনার মাস্টার এপিআই থেকে কাটছে
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          {isServiceDisabled ? (
                            <div>
                              <span className={styles.badge} style={{ background: '#fee2e2', color: '#b91c1c', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                🔴 সার্ভিস বন্ধ (Disabled)
                              </span>
                              <div style={{ fontSize: '11px', color: '#ef4444', marginTop: '3px' }}>
                                মেসেজ পাঠানো ব্লক করা
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className={styles.badge} style={{ background: '#dcfce7', color: '#15803d', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                🟢 সার্ভিস সক্রিয় (Active)
                              </span>
                              <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '3px' }}>
                                স্বাভাবিকভাবে মেসেজ যাবে
                              </div>
                            </div>
                          )}
                        </td>
                        <td>
                          <span style={{ fontWeight: 700 }}>{quota.toLocaleString()} টি</span>
                        </td>
                        <td>
                          <span style={{ color: '#64748b' }}>{sent.toLocaleString()} টি</span>
                        </td>
                        <td>
                          <span style={{ 
                            fontWeight: 800, 
                            color: isServiceDisabled ? '#94a3b8' : (balance <= 100 ? '#ef4444' : '#16a34a'),
                            fontSize: '15px'
                          }}>
                            {balance.toLocaleString()} টি
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <button 
                              onClick={() => setSmsModal({
                                isOpen: true,
                                schoolId: s.id,
                                schoolName: s.schoolNameEn,
                                currentBalance: balance,
                                currentQuota: quota,
                                actionType: 'add',
                                amount: 1000
                              })}
                              className={`${styles.actionBtn} ${styles.btnPrimary}`}
                              style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)', padding: '5px 10px', fontSize: '12px' }}
                              title="এসএমএস কোটা রিচার্জ বা যোগ করুন"
                            >
                              ⚡ রিচার্জ (+)
                            </button>
                            <button 
                              onClick={() => setSmsModal({
                                isOpen: true,
                                schoolId: s.id,
                                schoolName: s.schoolNameEn,
                                currentBalance: balance,
                                currentQuota: quota,
                                actionType: 'deduct',
                                amount: 500
                              })}
                              className={styles.actionBtn}
                              style={{ background: 'linear-gradient(135deg, #d97706, #b45309)', color: '#ffffff', padding: '5px 10px', fontSize: '12px', border: 'none' }}
                              title="এসএমএস কোটা বা ব্যালেন্স কর্তন করুন"
                            >
                              ✂️ কমান (-)
                            </button>
                            <button 
                              onClick={() => handleToggleSmsService(s)}
                              className={styles.actionBtn}
                              style={{ 
                                background: isServiceDisabled ? '#10b981' : '#dc2626', 
                                color: '#ffffff', 
                                padding: '5px 10px', 
                                fontSize: '12px', 
                                border: 'none' 
                              }}
                              title={isServiceDisabled ? "এসএমএস সার্ভিস পুনরায় চালু করুন" : "এসএমএস সার্ভিস সাময়িক বন্ধ বা স্থগিত করুন"}
                            >
                              {isServiceDisabled ? '🔓 চালু করুন' : '🔒 সার্ভিস বন্ধ'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {schools.length === 0 && (
                    <tr>
                      <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        কোনো স্কুল পাওয়া যায়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. Broadcast Notice Tab */}
        {activeTab === 'broadcast' && (
          <div style={{ maxWidth: '800px', margin: '0 auto' }}>
            <div style={{ background: '#ffffff', padding: '30px', borderRadius: '20px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>📢 ইন-অ্যাপ গ্লোবাল ব্রডকাস্ট নোটিশ</h3>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                    এখানে নোটিশ সেট করলে সকল ক্লায়েন্ট স্কুলের এডমিন ড্যাশবোর্ডের উপরে লাইভ ব্যানার আকারে প্রদর্শিত হবে
                  </p>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                  <input 
                    type="checkbox"
                    checked={broadcastForm.isActive}
                    onChange={e => setBroadcastForm({ ...broadcastForm, isActive: e.target.checked })}
                    style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                  />
                  <span>{broadcastForm.isActive ? '🟢 নোটিশ সক্রিয়' : '⚪ নিষ্ক্রিয়'}</span>
                </label>
              </div>

              <div className={styles.formGroup}>
                <label>নোটিশের শিরোনাম (Title)</label>
                <input 
                  type="text" 
                  className={styles.formControl}
                  value={broadcastForm.title}
                  onChange={e => setBroadcastForm({ ...broadcastForm, title: e.target.value })}
                  placeholder="যেমন: সার্ভার মেইনটেন্যান্স নোটিশ / শুভ নববর্ষ ২০২৬"
                />
              </div>

              <div className={styles.formGroup}>
                <label>বিস্তারিত বার্তা (Broadcast Message)</label>
                <textarea 
                  className={styles.formControl}
                  rows={4}
                  value={broadcastForm.message}
                  onChange={e => setBroadcastForm({ ...broadcastForm, message: e.target.value })}
                  placeholder="যেমন: প্রিয় শিক্ষাপ্রতিষ্ঠান কর্তৃপক্ষ, আগামী শুক্রবার রাত ১২টা থেকে ভোর ৪টা পর্যন্ত নিয়মিত ক্লাউড সার্ভার রক্ষণাবেক্ষণ কাজ চলবে..."
                />
              </div>

              <div className={styles.formGroup}>
                <label>নোটিশের ধরন (Notice Theme)</label>
                <div style={{ display: 'flex', gap: '12px' }}>
                  {[
                    { id: 'info', label: '🔵 সাধারণ তথ্য (Blue)', bg: '#eff6ff', border: '#bfdbfe', color: '#1e40af' },
                    { id: 'warning', label: '🟡 সতর্কতা (Yellow)', bg: '#fef3c7', border: '#fde047', color: '#854d0e' },
                    { id: 'danger', label: '🔴 জরুরি অ্যালার্ট (Red)', bg: '#fee2e2', border: '#fca5a5', color: '#991b1b' }
                  ].map(t => (
                    <div 
                      key={t.id}
                      onClick={() => setBroadcastForm({ ...broadcastForm, type: t.id })}
                      style={{ 
                        padding: '10px 16px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: broadcastForm.type === t.id ? `2px solid ${t.color}` : '1px solid #e2e8f0',
                        background: broadcastForm.type === t.id ? t.bg : '#fff',
                        fontWeight: 700,
                        fontSize: '13px',
                        color: t.color
                      }}
                    >
                      {t.label}
                    </div>
                  ))}
                </div>
              </div>

              {/* Live Preview */}
              <div style={{ marginTop: '25px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', marginBottom: '8px' }}>
                  👀 ক্লায়েন্ট স্কুলের ড্যাশবোর্ডে যেমন দেখাবে (Live Preview):
                </div>
                <div style={{
                  background: broadcastForm.type === 'warning' ? '#fef3c7' : broadcastForm.type === 'danger' ? '#fee2e2' : '#eff6ff',
                  border: `1px solid ${broadcastForm.type === 'warning' ? '#fde047' : broadcastForm.type === 'danger' ? '#fca5a5' : '#bfdbfe'}`,
                  color: broadcastForm.type === 'warning' ? '#854d0e' : broadcastForm.type === 'danger' ? '#991b1b' : '#1e40af',
                  padding: '12px 18px',
                  borderRadius: '10px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: '13.5px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '18px' }}>📢</span>
                    <div>
                      <strong>{broadcastForm.title || 'শিরোনাম এখানে থাকবে'}:</strong> {broadcastForm.message || 'বার্তার বিস্তারিত বিবরণ এখানে দেখা যাবে...'}
                    </div>
                  </div>
                  <span style={{ opacity: 0.6 }}>✕</span>
                </div>
              </div>

              <div style={{ marginTop: '25px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button 
                  onClick={handleSaveBroadcast}
                  className={`${styles.actionBtn} ${styles.btnPrimary}`}
                  style={{ padding: '12px 28px', fontSize: '15px' }}
                >
                  💾 ব্রডকাস্ট নোটিশ সংরক্ষণ ও পাবলিশ করুন
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Platform Audit Logs Tab */}
        {activeTab === 'logs' && (
          <div className={styles.tableContainer}>
            <div className={styles.tableHeader}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>📋 সিস্টেম অডিট ও অ্যাক্টিভিটি লগ (Audit Trail)</h3>
                <p style={{ margin: '2px 0 0', fontSize: '13px', color: '#64748b' }}>সুপার এডমিনের সমস্ত গুরুত্বপূর্ণ অপারেশন ও ক্লায়েন্ট পরিবর্তনের স্বয়ংক্রিয় লগ</p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input 
                  type="text"
                  placeholder="স্কুল বা একশন সার্চ..."
                  value={auditFilter}
                  onChange={e => setAuditFilter(e.target.value)}
                  style={{ padding: '6px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px' }}
                />
                <button onClick={fetchAuditLogs} className={`${styles.actionBtn} ${styles.btnOutline}`}>
                  <MdRefresh size={16}/> রিফ্রেশ
                </button>
              </div>
            </div>

            <table className={styles.premiumTable}>
              <thead>
                <tr>
                  <th>সময় ও তারিখ</th>
                  <th>অ্যাকশন (Action)</th>
                  <th>টার্গেট স্কুল</th>
                  <th>বিস্তারিত বিবরণ</th>
                  <th>ইউজার / পারফর্মড বাই</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs
                  .filter(log => {
                    if (!auditFilter) return true;
                    const f = auditFilter.toLowerCase();
                    return (log.action || '').toLowerCase().includes(f) ||
                           (log.schoolName || '').toLowerCase().includes(f) ||
                           (log.schoolId || '').toLowerCase().includes(f) ||
                           (log.details || '').toLowerCase().includes(f);
                  })
                  .map(log => (
                    <tr key={log.id}>
                      <td style={{ fontSize: '12px', color: '#64748b' }}>
                        {new Date(log.timestamp).toLocaleString('bn-BD', {
                          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td>
                        <span className={styles.badge} style={{ 
                          background: log.action.includes('Renewed') || log.action.includes('Recharged') ? '#dcfce7' :
                                     log.action.includes('Impersonation') ? '#e0f2fe' :
                                     log.action.includes('Suspended') ? '#fee2e2' : '#f1f5f9',
                          color: log.action.includes('Renewed') || log.action.includes('Recharged') ? '#15803d' :
                                 log.action.includes('Impersonation') ? '#0369a1' :
                                 log.action.includes('Suspended') ? '#b91c1c' : '#334155'
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <strong>{log.schoolName || log.schoolId || 'Platform-Wide'}</strong>
                        {log.schoolId && <div style={{ fontSize: '11px', color: '#64748b' }}>{log.schoolId}</div>}
                      </td>
                      <td style={{ fontSize: '13px' }}>{log.details}</td>
                      <td style={{ fontSize: '12px', color: '#64748b' }}>{log.performedBy}</td>
                    </tr>
                  ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                      কোনো অডিট লগ পাওয়া যায়নি।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
        <label className={`${styles.actionBtn} ${styles.btnPrimary}`} style={{ cursor: 'pointer' }}>
          <MdUpload size={18}/> Import Backup
          <input type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportBackup} />
        </label>
      </div>

      {/* List Tab */}
      {activeTab === 'list' && (
        <div className={styles.tableContainer}>
          <div className={styles.tableHeader}>
            <h3>Registered Schools</h3>
            <button onClick={fetchSchools} className={`${styles.actionBtn} ${styles.btnOutline}`}><MdRefresh size={18}/> Refresh</button>
          </div>
          
          {loading ? <p>Loading data...</p> : (
            <table className={styles.premiumTable}>
              <thead>
                <tr>
                  <th>Select</th>
                  <th>School Info</th>
                  <th>Subscription Expiry</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {schools.map(s => {
                  const isExpired = new Date(s.subscriptionExpiry) < new Date();
                  return (
                  <tr key={s.id}>
                    <td>
                      <input type="checkbox" checked={selectedClients.includes(s.adminEmail)} 
                        onChange={(e) => {
                          if(e.target.checked) setSelectedClients([...selectedClients, s.adminEmail]);
                          else setSelectedClients(selectedClients.filter(email => email !== s.adminEmail));
                        }} 
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 'bold', color: '#0f172a' }}>{s.schoolNameEn}</div>
                      <div style={{ fontSize: '13px', color: '#64748b' }}>ID: {s.id} | {s.adminEmail}</div>
                      {s.customDomain && (
                        <div style={{ fontSize: '12.5px', color: '#2563eb', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>🌐 {s.customDomain}</span>
                          <button 
                            onClick={() => handleVerifyDns(s)}
                            style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', fontSize: '10px', color: '#1d4ed8', padding: '2px 6px', cursor: 'pointer', fontWeight: 'bold' }}
                            title="ক্লাউডফ্লেয়ার CNAME রেকর্ড যাচাই করুন"
                          >
                            {dnsVerification[s.id]?.loading ? '⏳' : 'DNS ভেরিফাই'}
                          </button>
                        </div>
                      )}
                      {s.lastBackupDate && (
                        <div style={{ fontSize: '11px', color: '#16a34a', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span>☁️ ব্যাকআপ: {new Date(s.lastBackupDate).toLocaleDateString('bn-BD')}</span>
                          {s.lastBackupFileUrl && (
                            <a href={s.lastBackupFileUrl} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: 'bold' }}>[ড্রাইভে দেখুন]</a>
                          )}
                        </div>
                      )}
                    </td>
                    <td>
                      <span style={{ color: isExpired ? '#ef4444' : '#334155', fontWeight: isExpired ? 'bold' : 'normal' }}>
                        {s.subscriptionExpiry}
                      </span>
                      {isExpired && <span style={{ marginLeft: '8px', color: '#ef4444', fontSize: '12px' }}>(Expired)</span>}
                    </td>
                    <td>
                      <span className={`${styles.badge} ${s.status === 'Active' ? styles.active : styles.suspended}`}>
                        {s.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button 
                          className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                          onClick={() => handleImpersonateSchool(s)} 
                          title="১-ক্লিকে এই স্কুলের অ্যাডমিন ড্যাশবোর্ডে সরাসরি লগইন করুন"
                          style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)', boxShadow: '0 2px 6px rgba(2,132,199,0.3)' }}
                        >
                          <MdLogin size={16}/> Login as Admin
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleUpdateStatus(s.id, s.status)} title={s.status === 'Active' ? 'Suspend Site' : 'Activate Site'}>
                          {s.status === 'Active' ? <MdPause size={16}/> : <MdPlayArrow size={16}/>}
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleOpenFirebaseModal(s)} title="Firebase Project Config (Spark / Blaze)" style={{ color: '#4f46e5', borderColor: '#4f46e5' }}>
                          <MdCloudSync size={16}/> DB
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleOpenCustomization(s)} title="School Customization & Modules" style={{ color: '#0891b2', borderColor: '#0891b2' }}>
                          <MdPalette size={16}/> Customize
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleSendSchoolPasswordReset(s.adminEmail)} title="এডমিন ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠান" style={{ color: '#0284c7', borderColor: '#0284c7' }}>
                          ✉️ রিসেট লিংক
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => setEditModal({ 
                          isOpen: true, 
                          id: s.id, 
                          newId: s.id,
                          schoolNameEn: s.schoolNameEn || '',
                          schoolNameBn: s.schoolNameBn || '',
                          adminEmail: s.adminEmail || '',
                          expiry: s.subscriptionExpiry || '', 
                          customDomain: s.customDomain || '',
                          googleDriveFolderUrl: s.googleDriveFolderUrl || ''
                        })}>
                          <MdEdit /> Edit
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleExportBackup(s.id, s.schoolNameEn)} title="Export Backup">
                          <MdDownload size={16}/>
                        </button>
                        <button 
                          className={`${styles.actionBtn} ${styles.btnOutline}`} 
                          style={{ color: '#16a34a', borderColor: '#86efac', background: '#f0fdf4' }}
                          onClick={() => handleBackupToGoogleDrive(s.id, s.schoolNameEn, s.googleDriveFolderUrl)} 
                          disabled={backingUpSchoolId === s.id}
                          title="গুগল ড্রাইভে ব্যাকআপ আপলোড করুন"
                        >
                          {backingUpSchoolId === s.id ? '⏳' : '☁️ Drive'}
                        </button>
                        <button className={`${styles.actionBtn} ${styles.btnDanger}`} onClick={() => handleDeleteSchool(s.id, s.schoolNameEn)} title="Deep Delete Client">
                          <MdDelete size={16}/>
                        </button>
                      </div>
                    </td>
                  </tr>
                )})}
                {schools.length === 0 && <tr><td colSpan="5" style={{ textAlign: 'center' }}>No clients found.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Hybrid Cloud & Multi-Firebase Manager Tab */}
      {activeTab === 'hybrid' && (
        <div>
          {/* Top Explanatory Banner */}
          <div style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%)', color: '#fff', padding: '24px', borderRadius: '16px', marginBottom: '25px', boxShadow: '0 10px 25px -5px rgba(67, 56, 202, 0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '10px', borderRadius: '12px', display: 'flex' }}><MdCloudSync size={28} /></div>
              <div>
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '800' }}>⚡ Hybrid Cloud & Multi-Firebase Manager</h2>
                <p style={{ margin: '4px 0 0', opacity: 0.85, fontSize: '14px' }}>
                  সেন্ট্রাল শেয়ার্ড ফায়ারবেস (Spark Tier) এবং ক্লায়েন্টদের ডেডিকেটেড ফায়ারবেস (Spark/Blaze) এর সমন্বিত ব্যবস্থাপনা।
                </p>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginTop: '20px' }}>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 18px', borderRadius: '10px' }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>🟢 সেন্ট্রাল শেয়ার্ড (Spark)</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{schools.filter(s => s.databaseType !== 'Dedicated').length} টি স্কুল</div>
                <div style={{ fontSize: '11px', opacity: 0.7 }}>ফ্রি ৫০,০০০ রিড/দিন শেয়ার্ড</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 18px', borderRadius: '10px' }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>🔵 ডেডিকেটেড প্রজেক্ট (Spark/Blaze)</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{schools.filter(s => s.databaseType === 'Dedicated').length} টি স্কুল</div>
                <div style={{ fontSize: '11px', opacity: 0.7 }}>স্বতন্ত্র কোটা / আনলিমিটেড স্কেলিং</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '12px 18px', borderRadius: '10px' }}>
                <div style={{ fontSize: '12px', opacity: 0.8 }}>🌐 কাস্টম ডোমেইন সক্রিয়</div>
                <div style={{ fontSize: '24px', fontWeight: 'bold' }}>{schools.filter(s => s.customDomain).length} টি স্কুল</div>
                <div style={{ fontSize: '11px', opacity: 0.7 }}>নিজস্ব ব্র্যান্ডেড ডোমেইন</div>
              </div>
            </div>
          </div>

          {/* School Hybrid Deployment Matrix */}
          <div className={styles.tableContainer}>
            <div className={styles.tableHeader}>
              <div>
                <h3>স্কুল ডাটাবেস ও হাইব্রিড ক্লাউড ম্যাট্রিক্স</h3>
                <p style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0' }}>
                  যেকোনো স্কুলের ডাটাবেস ১-ক্লিকে ডেডিকেটেড ফায়ারবেসে স্থানান্তর করুন অথবা কাস্টমাইজেশন কনফিগার করুন।
                </p>
              </div>
              <button onClick={fetchSchools} className={`${styles.actionBtn} ${styles.btnOutline}`}><MdRefresh size={18}/> Refresh</button>
            </div>

            {loading ? <p>লোড হচ্ছে...</p> : (
              <table className={styles.premiumTable}>
                <thead>
                  <tr>
                    <th>স্কুল ও ডোমেইন</th>
                    <th>ডাটাবেস মডেল ও প্ল্যান</th>
                    <th>প্রজেক্ট কানেকশন</th>
                    <th>রিপোর্ট কার্ড ও মডিউল</th>
                    <th>হাইব্রিড অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.map(s => {
                    const isDedicated = s.databaseType === 'Dedicated';
                    const hasConfig = !!s.dedicatedFirebaseConfig?.projectId;
                    return (
                      <tr key={s.id}>
                        <td>
                          <strong style={{ fontSize: '15px', color: '#0f172a' }}>{s.schoolNameEn}</strong>
                          <div style={{ fontSize: '12px', color: '#64748b' }}>ID: {s.id}</div>
                          {s.customDomain ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#2563eb', fontSize: '12px', marginTop: '3px' }}>
                              <MdDns size={14}/> {s.customDomain}
                            </span>
                          ) : (
                            <span style={{ fontSize: '11px', color: '#94a3b8' }}>ডিফল্ট: /s/{s.id}</span>
                          )}
                        </td>
                        <td>
                          {isDedicated ? (
                            <div>
                              <span style={{ background: '#e0e7ff', color: '#3730a3', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>
                                ⚡ Dedicated ({s.planTier || 'Spark'})
                              </span>
                              <div style={{ fontSize: '11px', color: '#4f46e5', marginTop: '4px' }}>
                                {s.planTier === 'Blaze' ? '🔥 Blaze (Pay-as-you-go)' : '⚡ Spark (50K reads/day)'}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span style={{ background: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>
                                🟢 Central Shared
                              </span>
                              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>Spark Tier (Shared)</div>
                            </div>
                          )}
                        </td>
                        <td>
                          {isDedicated ? (
                            hasConfig ? (
                              <div>
                                <span style={{ color: '#16a34a', fontSize: '13px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <MdCheckCircle size={15}/> প্রজেক্ট সংযুক্ত
                                </span>
                                <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {s.dedicatedFirebaseConfig.projectId}</div>
                              </div>
                            ) : (
                              <span style={{ color: '#eab308', fontSize: '12px', fontWeight: 'bold' }}>⚠️ ক্রেডেনশিয়াল প্রয়োজন</span>
                            )
                          ) : (
                            <span style={{ color: '#64748b', fontSize: '13px' }}>সেন্ট্রাল প্রজেক্ট</span>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '12px' }}>
                            <span style={{ background: '#f1f5f9', padding: '3px 8px', borderRadius: '6px', fontWeight: '600' }}>
                              {s.reportCardTemplate === 'modern' ? '🎨 মডার্ন কার্ড' : s.reportCardTemplate === 'madrasa' ? '🕌 মাদ্রাসা' : s.reportCardTemplate === 'creative' ? '🎈 কেজি/কিডস' : '📜 স্ট্যান্ডার্ড বোর্ড'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button className={`${styles.actionBtn} ${styles.btnPrimary}`} onClick={() => handleOpenFirebaseModal(s)} title="ফায়ারবেস প্রজেক্ট কনফিগারেশন">
                              <MdCloudSync size={15}/> {isDedicated ? 'কনফিগ' : 'ডেডিকেটেড করুন'}
                            </button>
                            <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handleOpenCustomization(s)} title="স্কুল কাস্টমাইজেশন ও মডিউল">
                              <MdPalette size={15}/> কাস্টমাইজ
                            </button>
                            {isDedicated && hasConfig && (
                              <>
                                <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handle1ClickSeed(s)} title="১-ক্লিকে ডেডিকেটেড ফায়ারবেসে ডিফল্ট ডাটা ও ক্লাস সিড করুন" style={{ color: '#16a34a', borderColor: '#16a34a' }}>
                                  🌱 সিডার
                                </button>
                                <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => handle1ClickClone(s)} title="শেয়ার্ড থেকে ডেডিকেটেডে সকল ডাটা মাইগ্রেট/ক্লোন করুন" style={{ color: '#8b5cf6', borderColor: '#8b5cf6' }}>
                                  🔄 ক্লোন
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Onboard Tab */}
      {activeTab === 'add' && (
        <div className={styles.tableContainer}>
          <h3>Onboard New Client School</h3>
          <p style={{ color: '#64748b', marginBottom: '20px' }}>Enter the details below to create a new tenant environment.</p>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            <div className={styles.formGroup}>
              <label>School Tenant ID (Unique, lowercase, no spaces)</label>
              <input type="text" className={styles.formControl} value={sId} onChange={e=>setSId(e.target.value)} placeholder="e.g., greenwood-high" />
            </div>
            <div className={styles.formGroup}>
              <label>School Name</label>
              <input type="text" className={styles.formControl} value={sName} onChange={e=>setSName(e.target.value)} placeholder="e.g., Greenwood High School" />
            </div>
            <div className={styles.formGroup}>
              <label>Primary Admin Email (For initial login)</label>
              <input type="email" className={styles.formControl} value={sAdminEmail} onChange={e=>setSAdminEmail(e.target.value)} placeholder="admin@greenwood.edu" />
            </div>
            <div className={styles.formGroup}>
              <label>Custom Domain (Optional)</label>
              <input type="text" className={styles.formControl} value={sCustomDomain} onChange={e=>setSCustomDomain(e.target.value)} placeholder="e.g., greenwood.edu.bd" />
            </div>
            <div className={styles.formGroup}>
              <label>📁 Google Drive Folder Link / ID (সাপ্তাহিক ব্যাকআপের জন্য)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                value={sDriveFolderUrl} 
                onChange={e => setSDriveFolderUrl(e.target.value)} 
                placeholder="e.g., https://drive.google.com/drive/folders/1AbCdEf..." 
              />
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                * গুগল ড্রাইভের ফোল্ডার লিংক দিন। প্রতি সপ্তাহে স্বয়ংক্রিয়ভাবে এই ফোল্ডারে JSON ব্যাকআপ ফাইল জমা হবে।
              </span>
            </div>
            <div className={styles.formGroup}>
              <label>Subscription Expiry Date</label>
              <input type="date" className={styles.formControl} value={sExpiry} onChange={e=>setSExpiry(e.target.value)} />
            </div>
            <div className={styles.formGroup}>
              <label>স্কুল এডমিন পাসওয়ার্ড (Admin Password - ঐচ্ছিক)</label>
              <input 
                type="password" 
                className={styles.formControl} 
                value={sPassword} 
                onChange={e=>setSPassword(e.target.value)} 
                placeholder="কমপক্ষে ৬ অক্ষর (দিলে সরাসরি একাউন্ট তৈরি হবে)" 
              />
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                * পাসওয়ার্ড দিলে এডমিন সরাসরি লগইন করতে পারবে। ফাঁকা রাখলে এডমিন নিজে /schoolerp এ রেজিস্টার করবে।
              </span>
            </div>
          </div>
          
          <button onClick={handleCreateSchool} className={`${styles.actionBtn} ${styles.btnPrimary}`} style={{ marginTop: '10px', fontSize: '15px', padding: '12px 24px' }}>
            Create School & Setup Tenant
          </button>
        </div>
      )}

      {/* Platform Settings Tab */}
      {activeTab === 'platform' && (
        <div className={styles.tableContainer} style={{ maxWidth: '1000px' }}>
          {/* Header Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', flexWrap: 'wrap', gap: '14px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.5rem', color: '#0f172a', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span>⚙️</span> গ্লোবাল প্ল্যাটফর্ম ও ল্যান্ডিং পেজ কন্ট্রোল
              </h2>
              <p style={{ color: '#64748b', margin: '6px 0 0', fontSize: '13.5px' }}>
                কাস্টম HTML ল্যান্ডিং পেজ, সাইট টাইটেল, ফ্যাভিকন, সেন্ট্রাল ক্লাউডিনারি এবং সকল স্কুলের ফুটার ক্রেডিট কনফিগার করুন।
              </p>
            </div>
            <button 
              onClick={savePlatformSettings} 
              className={`${styles.actionBtn} ${styles.btnPrimary}`} 
              style={{ padding: '12px 28px', fontSize: '14.5px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 4px 14px rgba(37,99,235,0.3)' }}
            >
              <span>💾</span> সকল পরিবর্তন সংরক্ষণ করুন
            </button>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ১. মেইন পেজ এর এইচটিএমএল কোড দেয়ার ব্যবস্থা (Custom Responsive HTML Landing Page)
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', padding: '22px', borderRadius: '14px', border: '2px solid #38bdf8', marginBottom: '24px', boxShadow: '0 4px 20px rgba(56,189,248,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0369a1', fontSize: '1.2rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>🌐</span> ১. মেইন ল্যান্ডিং পেজের এইচটিএমএল কোড ম্যানেজার
                </h3>
                <p style={{ color: '#64748b', margin: '4px 0 0', fontSize: '12.5px' }}>
                  এখানে আপনি আপনার যেকোনো রেসপন্সিভ HTML, CSS, Swiper/Slick স্লাইডার বা স্ক্রিপ্ট কোড দিতে পারেন।
                </p>
              </div>
              <span style={{ fontSize: '12px', background: platformSettings.useCustomLandingHtml ? '#dcfce7' : '#f1f5f9', color: platformSettings.useCustomLandingHtml ? '#15803d' : '#64748b', padding: '6px 14px', borderRadius: '20px', fontWeight: 'bold', border: `1px solid ${platformSettings.useCustomLandingHtml ? '#86efac' : '#cbd5e1'}` }}>
                {platformSettings.useCustomLandingHtml ? '● কাস্টম HTML মোড সক্রিয়' : '○ ডিফল্ট রিয়েক্ট ল্যান্ডিং পেজ সক্রিয়'}
              </span>
            </div>

            {/* Mode Switch Radio Selection */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginBottom: '18px', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '10px 14px', background: platformSettings.useCustomLandingHtml ? '#e0f2fe' : '#ffffff', border: `1.5px solid ${platformSettings.useCustomLandingHtml ? '#0284c7' : '#cbd5e1'}`, borderRadius: '8px', transition: 'all 0.2s' }}>
                <input 
                  type="radio" 
                  name="landingPageMode" 
                  checked={platformSettings.useCustomLandingHtml === true} 
                  onChange={() => setPlatformSettings({ ...platformSettings, useCustomLandingHtml: true })}
                  style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
                />
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#0f172a' }}>🚀 কাস্টম রেসপন্সিভ HTML কোড ব্যবহার করুন</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>আপনার দেওয়া নিজস্ব স্লাইডার, সিএসএস ও ডিজাইন দিয়ে পেজ লোড হবে</div>
                </div>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '10px 14px', background: !platformSettings.useCustomLandingHtml ? '#e0f2fe' : '#ffffff', border: `1.5px solid ${!platformSettings.useCustomLandingHtml ? '#0284c7' : '#cbd5e1'}`, borderRadius: '8px', transition: 'all 0.2s' }}>
                <input 
                  type="radio" 
                  name="landingPageMode" 
                  checked={platformSettings.useCustomLandingHtml !== true} 
                  onChange={() => setPlatformSettings({ ...platformSettings, useCustomLandingHtml: false })}
                  style={{ width: '16px', height: '16px', accentColor: '#0284c7' }}
                />
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#0f172a' }}>🎨 সিস্টেমের ডিফল্ট ল্যান্ডিং পেজ ব্যবহার করুন</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>সিস্টেমের তৈরি করা অটোমেশন ফিচার শোকেস ও প্রাইসিং পেজ লোড হবে</div>
                </div>
              </label>
            </div>

            {/* Custom HTML Code Box */}
            <div style={{ opacity: platformSettings.useCustomLandingHtml ? 1 : 0.75, transition: 'opacity 0.2s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#1e293b' }}>
                  মেইন পেজের রেসপন্সিভ HTML কোড (HTML, CSS, Sliders, Scripts):
                </label>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    onClick={loadSampleSliderTemplate}
                    style={{ background: '#f0fdf4', color: '#166534', border: '1px solid #86efac', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <span>📋</span> নমুনা স্লাইডার কোড লোড করুন
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setPreviewCustomHtml(!previewCustomHtml)}
                    style={{ background: '#f8fafc', color: '#0284c7', border: '1px solid #bae6fd', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
                  >
                    <span>👁️</span> {previewCustomHtml ? 'প্রিভিউ বন্ধ করুন' : 'লাইভ প্রিভিউ দেখুন'}
                  </button>
                  {platformSettings.customLandingHtml && (
                    <button 
                      type="button" 
                      onClick={() => {
                        if (window.confirm("আপনি কি নিশ্চিত যে সম্পূর্ণ কোড মুছে ফেলতে চান?")) {
                          setPlatformSettings({ ...platformSettings, customLandingHtml: '' });
                        }
                      }}
                      style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', padding: '5px 10px', borderRadius: '6px', fontSize: '12px', cursor: 'pointer' }}
                    >
                      🧹 কোড মুছুন
                    </button>
                  )}
                </div>
              </div>

              <textarea 
                className={styles.formControl} 
                rows="16" 
                value={platformSettings.customLandingHtml || ''} 
                onChange={e => setPlatformSettings({ ...platformSettings, customLandingHtml: e.target.value })} 
                placeholder={`<!DOCTYPE html>\n<html>\n<head>\n  <style>\n    /* আপনার যেকোনো সিএসএস ও স্লাইডার স্টাইল */\n  </style>\n</head>\n<body>\n  <!-- আপনার রেসপন্সিভ ব্যানার, স্লাইডার ও কনটেন্ট -->\n  <a href="/schoolerp">স্কুল লগইন</a>\n  <a href="/portalerp">শিক্ষক-ছাত্র পোর্টাল</a>\n</body>\n</html>`}
                style={{ 
                  fontFamily: 'Consolas, Monaco, "Courier New", monospace', 
                  fontSize: '12.5px', 
                  lineHeight: '1.5', 
                  background: '#0a0e1a', 
                  color: '#38bdf8', 
                  border: '1.5px solid #1e293b', 
                  borderRadius: '8px', 
                  padding: '14px',
                  whiteSpace: 'pre'
                }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', fontSize: '11.5px', color: '#64748b' }}>
                <span>💡 <strong>টিপস:</strong> পেজের ভেতর স্কুল এডমিন লগইন লিংক দিন <code>/schoolerp</code>, পোর্টাল লিংক দিন <code>/portalerp</code>।</span>
                <span>অক্ষর সংখ্যা: {(platformSettings.customLandingHtml || '').length}</span>
              </div>

              {/* In-Admin Live Preview Frame */}
              {previewCustomHtml && (
                <div style={{ marginTop: '16px', background: '#0a0e1a', border: '2px solid #0284c7', borderRadius: '10px', overflow: 'hidden' }}>
                  <div style={{ background: '#1e293b', padding: '8px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#f8fafc', fontSize: '12px', fontWeight: 'bold' }}>
                    <span>🖥️ লাইভ ডেক্সটপ ও মোবাইল প্রিভিউ (iframe)</span>
                    <button 
                      type="button" 
                      onClick={() => setPreviewCustomHtml(false)}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '14px' }}
                    >
                      ✕
                    </button>
                  </div>
                  <iframe 
                    title="Landing Preview"
                    srcDoc={platformSettings.customLandingHtml || '<h3 style="color:#fff;text-align:center;padding:40px;">কোনো HTML কোড দেওয়া নেই।</h3>'}
                    style={{ width: '100%', height: '500px', border: 'none', background: '#ffffff' }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ২. সাইট টাইটেল ও Favicon দেয়ার ব্যবস্থা (Browser Tab Title & Favicon)
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '14px', border: '1px solid #cbd5e1', marginBottom: '24px' }}>
            <h4 style={{ margin: '0 0 14px', color: '#0f172a', fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>🏷️</span> ২. সাইট টাইটেল ও Favicon ম্যানেজার
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '16px' }}>
              {/* Browser Tab Title */}
              <div className={styles.formGroup}>
                <label style={{ fontWeight: 'bold', fontSize: '13px', color: '#1e293b' }}>
                  ব্রাউজার ট্যাব টাইটেল (Browser Tab Title)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={platformSettings.browserTabTitle || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, browserTabTitle: e.target.value})} 
                  placeholder="e.g. Mahin ERP - Smart School Management System" 
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  * ব্রাউজারের ট্যাবে এবং গুগল সার্চ রেজাল্টে যে টাইটেলটি দেখাবে।
                </span>
              </div>

              {/* Realistic Tab Mockup Preview */}
              <div>
                <label style={{ fontWeight: 'bold', fontSize: '13px', color: '#1e293b', marginBottom: '6px', display: 'block' }}>
                  ট্যাব প্রিভিউ (Live Tab Mockup)
                </label>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#e2e8f0', padding: '8px 16px', borderRadius: '8px 8px 0 0', border: '1px solid #cbd5e1', borderBottom: 'none', maxWidth: '280px' }}>
                  <img 
                    src={platformSettings.favicon || platformSettings.logo || '/favicon.ico'} 
                    alt="Favicon" 
                    style={{ width: '16px', height: '16px', objectFit: 'contain' }}
                    onError={e => { e.target.src = '/favicon.ico'; }}
                  />
                  <span style={{ fontSize: '12px', fontWeight: '600', color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {platformSettings.browserTabTitle || 'Mahin ERP'}
                  </span>
                  <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: 'auto' }}>✕</span>
                </div>
                <div style={{ height: '3px', background: '#3b82f6', borderRadius: '0 0 2px 2px' }}></div>
              </div>
            </div>

            {/* Favicon & Logo Upload Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
              {/* Favicon Uploader */}
              <div style={{ background: '#ffffff', padding: '14px', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                <label style={{ fontWeight: 'bold', fontSize: '13px', color: '#0f172a', marginBottom: '8px', display: 'block' }}>
                  🌐 সাইট ফ্যাভিকন (Site Favicon Icon)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#f1f5f9', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    <img 
                      src={platformSettings.favicon || '/favicon.ico'} 
                      alt="Favicon" 
                      style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                      onError={e => { e.target.src = '/favicon.ico'; }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className={`${styles.actionBtn} ${styles.btnPrimary}`} style={{ cursor: 'pointer', padding: '6px 12px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span>📁</span> {uploadingField === 'favicon' ? 'আপলোড হচ্ছে...' : 'কম্পিউটার থেকে ফ্যাভিকন আপলোড'}
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFaviconUpload} disabled={uploadingField === 'favicon'} />
                    </label>
                    <input 
                      type="url" 
                      className={styles.formControl} 
                      style={{ marginTop: '6px', fontSize: '11.5px' }} 
                      value={platformSettings.favicon || ''} 
                      onChange={e => setPlatformSettings({...platformSettings, favicon: e.target.value})} 
                      placeholder="বা অনলাইন ইমেজ লিংক পেস্ট করুন..." 
                    />
                  </div>
                </div>
              </div>

              {/* Logo Uploader */}
              <div style={{ background: '#ffffff', padding: '14px', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
                <label style={{ fontWeight: 'bold', fontSize: '13px', color: '#0f172a', marginBottom: '8px', display: 'block' }}>
                  🖼️ সাইট ও প্ল্যাটফর্ম লোগো (Platform Logo)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#1e293b', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    <img 
                      src={platformSettings.logo || '/logo-icon.png'} 
                      alt="Logo" 
                      style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                      onError={e => { e.target.src = '/logo-icon.png'; }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className={`${styles.actionBtn} ${styles.btnPrimary}`} style={{ cursor: 'pointer', padding: '6px 12px', fontSize: '11.5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <span>📁</span> {uploadingField === 'logo' ? 'আপলোড হচ্ছে...' : 'কম্পিউটার থেকে লোগো আপলোড'}
                      <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} disabled={uploadingField === 'logo'} />
                    </label>
                    <input 
                      type="url" 
                      className={styles.formControl} 
                      style={{ marginTop: '6px', fontSize: '11.5px' }} 
                      value={platformSettings.logo || ''} 
                      onChange={e => setPlatformSettings({...platformSettings, logo: e.target.value})} 
                      placeholder="বা অনলাইন লোগো লিংক পেস্ট করুন..." 
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ৩. Central Cloudinary এর Preset set (ক্লায়েন্ট স্কুল যদি আলাদা ইউজ করে...)
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#f0f9ff', padding: '20px', borderRadius: '14px', border: '1.5px solid #0284c7', marginBottom: '24px', boxShadow: '0 4px 15px rgba(2,132,199,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '1.15rem', fontWeight: '800', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>☁️</span>
                <span>৩. সেন্ট্রাল ক্লাউডিনারি মাস্টার কনফিগারেশন (Central Cloudinary Preset)</span>
              </div>
              <span style={{ fontSize: '11.5px', background: '#e0f2fe', color: '#0284c7', padding: '3px 10px', borderRadius: '12px', fontWeight: 'bold', border: '1px solid #bae6fd' }}>
                Master Storage Active
              </span>
            </div>

            <p style={{ margin: '0 0 14px', fontSize: '12.5px', color: '#334155', lineHeight: '1.6' }}>
              📌 <strong>কার্যপ্রণালী ও নিয়ম:</strong> এই কেন্দ্রীয় ক্লাউডিনারি প্রিসেটটি হবে <strong>সকল স্কুলের জন্য ডিফল্ট Cloudinary Preset</strong>। কোনো ক্লায়েন্ট স্কুল যদি নিজস্ব আলাদা ক্লাউডিনারি ব্যবহার করতে চায়, তবে তারা তাদের <strong>স্কুল এডমিন পেজ</strong> থেকে নিজস্ব ক্লাউডিনারি দিতে পারবে; অন্যথায় সমস্ত স্কুলের ছাত্র-ছাত্রীদের ছবি, শিক্ষক-কর্মচারী, আইডি কার্ড, নোটিশ ও ওয়েবসাইট ব্যানার স্বয়ংক্রিয়ভাবে আপনার এই সেন্ট্রাল অ্যাকাউন্টে সেভ হবে।
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e293b', display: 'block', marginBottom: '5px' }}>
                  Cloud Name (মাস্টার ক্লাউডিনারি অ্যাকাউন্ট)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  style={{ fontSize: '13px', padding: '9px 12px' }} 
                  value={platformSettings.cloudinaryCloudName || 'jekaqst5'} 
                  onChange={e => setPlatformSettings({...platformSettings, cloudinaryCloudName: e.target.value})} 
                  placeholder="যেমন: jekaqst5" 
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', display: 'block' }}>
                  * আপনার Cloudinary ড্যাশবোর্ডের মূল Cloud Name
                </span>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: '#1e293b', display: 'block', marginBottom: '5px' }}>
                  Upload Preset (Unsigned Preset)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  style={{ fontSize: '13px', padding: '9px 12px' }} 
                  value={platformSettings.cloudinaryUploadPreset || 'school_preset'} 
                  onChange={e => setPlatformSettings({...platformSettings, cloudinaryUploadPreset: e.target.value})} 
                  placeholder="যেমন: school_preset" 
                />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', display: 'block' }}>
                  * Cloudinary Settings &gt; Upload &gt; Upload Presets (Signing Mode: Unsigned)
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '11.5px', color: '#0369a1', background: '#e0f2fe', padding: '6px 12px', borderRadius: '6px' }}>
                🛡️ <strong>স্কুল আইসোলেশন:</strong> ছবিগুলো ক্লাউডিনারির ভেতরে <code>mahin_erp/{'{school_code}'}/</code> ফোল্ডারে স্বয়ংক্রিয়ভাবে আলাদা থাকবে।
              </div>
              <button 
                type="button" 
                onClick={testCloudinaryConnection} 
                disabled={testingCloudinary}
                style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span>⚡</span> {testingCloudinary ? 'কানেকশন টেস্ট হচ্ছে...' : 'কানেকশন টেস্ট করুন (Test Preset)'}
              </button>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ৪. সকল স্কুলের ওয়েবসাইটের ফুটার ক্রেডিট (Footer Tech Credit) এখান থেকে সেট
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#f0fdf4', padding: '20px', borderRadius: '14px', border: '1.5px solid #22c55e', marginBottom: '24px', boxShadow: '0 4px 15px rgba(34,197,94,0.06)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <h4 style={{ margin: 0, color: '#166534', fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🏷️</span> ৪. সকল স্কুলের ওয়েবসাইটের ফুটার ক্রেডিট (Footer Tech Credit)
              </h4>
              <span style={{ fontSize: '11.5px', background: '#dcfce7', color: '#15803d', padding: '3px 10px', borderRadius: '12px', fontWeight: 'bold', border: '1px solid #86efac' }}>
                Universal Tech Credit
              </span>
            </div>

            <p style={{ fontSize: '12px', color: '#334155', margin: '0 0 14px 0', lineHeight: '1.6' }}>
              প্রতিটি ক্লায়েন্ট স্কুলের পাবলিক ওয়েবসাইট ও সরকারি থিমের ফুটারে "পরিচালনায়: ..." হিসেবে যে নাম ও লিংক প্রদর্শিত হবে, তা এখান থেকেই সার্বজনীনভাবে সেট করা হয়।
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  ক্রেডিট টেক্সট (Footer Tech Credit Label)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={platformSettings.footerCreditText || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, footerCreditText: e.target.value})} 
                  placeholder="e.g. MahinERP Smart System" 
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  ক্রেডিট ওয়েবসাইট লিংক (Tech Partner URL)
                </label>
                <input 
                  type="url" 
                  className={styles.formControl} 
                  value={platformSettings.footerCreditUrl || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, footerCreditUrl: e.target.value})} 
                  placeholder="e.g. https://mahinerp.com" 
                />
              </div>
            </div>

            {/* Live Footer Preview & Sync All Button */}
            <div style={{ background: '#ffffff', padding: '12px 16px', borderRadius: '8px', border: '1px solid #bbf7d0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '12.5px', color: '#475569' }}>
                👁️ <strong>লাইভ প্রিভিউ:</strong> পরিচালনায়: <a href={platformSettings.footerCreditUrl || '#'} target="_blank" rel="noreferrer" style={{ color: '#0284c7', fontWeight: 'bold', textDecoration: 'none' }}>{platformSettings.footerCreditText || 'MahinERP Smart System'}</a>
              </div>
              <button 
                type="button" 
                onClick={syncFooterCreditToAllSchools}
                disabled={syncingFooter}
                style={{ background: '#16a34a', color: '#fff', border: 'none', padding: '8px 18px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 8px rgba(22,163,74,0.3)' }}
              >
                <span>🚀</span> {syncingFooter ? 'সিঙ্ক হচ্ছে...' : 'এক ক্লিকে সকল স্কুলের ওয়েবসাইটে সিঙ্ক করুন'}
              </button>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ৪.খ ল্যান্ডিং পেজ রিডাইরেক্ট কার্ড ও লিঙ্ক কনফিগারেশন (Landing Card Redirect Settings)
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#ffffff', padding: '22px', borderRadius: '14px', border: '1.5px solid #6366f1', marginBottom: '24px', boxShadow: '0 4px 16px rgba(99,102,241,0.08)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <h4 style={{ margin: 0, color: '#4338ca', fontSize: '1.15rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>🎯</span> ৪.খ ল্যান্ডিং পেজ রিডাইরেক্ট কার্ড ও বিস্তারিত লিঙ্ক
              </h4>
              <span style={{ fontSize: '11.5px', background: '#e0e7ff', color: '#4338ca', padding: '3px 10px', borderRadius: '12px', fontWeight: 'bold', border: '1px solid #c7d2fe' }}>
                Landing Redirect Card
              </span>
            </div>

            <p style={{ fontSize: '12px', color: '#334155', margin: '0 0 14px 0', lineHeight: '1.6' }}>
              ডোমেইনে কোনো ভিজিটর এলে যে কার্ডটি প্রদর্শিত হবে, তার হেডিং, বিস্তারিত জানার লিঙ্ক এবং বাটনের টেক্সট এখান থেকে পরিবর্তন করুন।
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  কার্ডের শিরোনাম (Card Title)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={platformSettings.landingCardTitle || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, landingCardTitle: e.target.value})} 
                  placeholder="e.g. Mahin ERP 5 — স্মার্ট এডুকেশন ক্লাউড" 
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  সাবটাইটেল / স্লোগান (Card Subtitle)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={platformSettings.landingCardSubtitle || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, landingCardSubtitle: e.target.value})} 
                  placeholder="e.g. শিক্ষা প্রতিষ্ঠান ব্যবস্থাপনা ও বায়োমেট্রিক ক্লাউড প্ল্যাটফর্ম" 
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  বিস্তারিত জানার ওয়েবসাইট বা লিঙ্ক (Redirect URL) *
                </label>
                <input 
                  type="url" 
                  className={styles.formControl} 
                  value={platformSettings.landingRedirectUrl || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, landingRedirectUrl: e.target.value})} 
                  placeholder="e.g. https://thakurgaonshop.com" 
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', color: '#1e293b', fontWeight: 'bold', display: 'block', marginBottom: '4px' }}>
                  লিঙ্ক বাটনের টেক্সট (Button Text)
                </label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={platformSettings.landingRedirectText || ''} 
                  onChange={e => setPlatformSettings({...platformSettings, landingRedirectText: e.target.value})} 
                  placeholder="e.g. বিস্তারিত জানতে এখানে ক্লিক করুন" 
                />
              </div>
            </div>

            {/* Live Preview Box */}
            <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', border: '1px solid #e0e7ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '12.5px', color: '#475569' }}>
                👁️ <strong>বাটন প্রিভিউ:</strong> <a href={platformSettings.landingRedirectUrl || '#'} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#4f46e5', color: '#fff', padding: '6px 14px', borderRadius: '6px', textDecoration: 'none', fontWeight: 'bold', fontSize: '12px', marginLeft: '6px' }}>
                  {platformSettings.landingRedirectText || 'বিস্তারিত জানতে এখানে ক্লিক করুন'} ↗
                </a>
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════════════════════════
              ৫. অন্যান্য প্ল্যাটফর্ম কনফিগারেশন (ভিডিও ডেমো, প্রাইসিং ইত্যাদি - ঐচ্ছিক)
          ══════════════════════════════════════════════════════════════════════════ */}
          <div style={{ background: '#f8fafc', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '24px', overflow: 'hidden' }}>
            <button 
              type="button" 
              onClick={() => setAdvancedSettingsOpen(!advancedSettingsOpen)}
              style={{ width: '100%', padding: '16px 20px', background: '#f1f5f9', border: 'none', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', fontWeight: 'bold', color: '#334155', fontSize: '13.5px' }}
            >
              <span>{advancedSettingsOpen ? '▼' : '▶'} ৫. অতিরিক্ত প্ল্যাটফর্ম কনফিগারেশন (ভিডিও ডেমো, প্রাইসিং প্ল্যান, যোগাযোগের ঠিকানা)</span>
              <span style={{ fontSize: '12px', color: '#64748b' }}>{advancedSettingsOpen ? 'সংকুচিত করুন' : 'বিস্তারিত দেখতে ক্লিক করুন'}</span>
            </button>

            {advancedSettingsOpen && (
              <div style={{ padding: '20px' }}>
                {/* Headline & Subtitle */}
                <div style={{ marginBottom: '18px' }}>
                  <h5 style={{ margin: '0 0 10px', color: '#0f172a' }}>ডিফল্ট ল্যান্ডিং পেজ শিরোনাম ও বিবরণ</h5>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '10px' }}>
                    <div className={styles.formGroup}>
                      <label>হিরো ব্যাজ টেক্সট</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.heroBadge || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, heroBadge: e.target.value})} 
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>মূল হেডলাইন</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.title || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, title: e.target.value})} 
                      />
                    </div>
                  </div>
                  <div className={styles.formGroup}>
                    <label>হিরো সাবটাইটেল</label>
                    <textarea 
                      className={styles.formControl} 
                      rows="2" 
                      value={platformSettings.heroSubtitle || ''} 
                      onChange={e => setPlatformSettings({...platformSettings, heroSubtitle: e.target.value})} 
                    />
                  </div>
                </div>

                {/* Video Demo */}
                <div style={{ marginBottom: '18px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                  <h5 style={{ margin: '0 0 10px', color: '#0f172a' }}>ভিডিও ডেমো ও সিস্টেম ওভারভিউ</h5>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px' }}>
                    <div className={styles.formGroup}>
                      <label>ইউটিউব বা ভিডিও এম্বেড লিংক</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.demoVideoUrl || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, demoVideoUrl: e.target.value})} 
                        placeholder="https://www.youtube.com/embed/VIDEO_ID" 
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>ভিডিও সেকশন টাইটেল</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.demoVideoTitle || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, demoVideoTitle: e.target.value})} 
                      />
                    </div>
                  </div>
                </div>

                {/* Pricing Discount & Plans summary */}
                <div style={{ marginBottom: '18px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                  <h5 style={{ margin: '0 0 10px', color: '#0f172a' }}>প্রাইসিং ছাড় ও যোগাযোগের তথ্য</h5>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                    <div className={styles.formGroup}>
                      <label>প্রাইসিং ডিসকাউন্ট টেক্সট</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.pricingDiscountText || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, pricingDiscountText: e.target.value})} 
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>ফোন নম্বর ১</label>
                      <input 
                        type="text" 
                        className={styles.formControl} 
                        value={platformSettings.contactPhone || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, contactPhone: e.target.value})} 
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label>ইমেইল এড্রেস</label>
                      <input 
                        type="email" 
                        className={styles.formControl} 
                        value={platformSettings.contactEmail || ''} 
                        onChange={e => setPlatformSettings({...platformSettings, contactEmail: e.target.value})} 
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Save Button */}
          <div style={{ textAlign: 'right', marginTop: '10px' }}>
            <button 
              onClick={savePlatformSettings} 
              className={`${styles.actionBtn} ${styles.btnPrimary}`} 
              style={{ padding: '12px 32px', fontSize: '15px', fontWeight: 'bold', boxShadow: '0 4px 14px rgba(37,99,235,0.3)' }}
            >
              💾 সকল পরিবর্তন সংরক্ষণ করুন
            </button>
          </div>
        </div>
      )}

      {/* Google Drive Auto-Backup Tab */}
      {activeTab === 'backup' && (
        <div className={styles.tableContainer} style={{ maxWidth: '1050px' }}>
          {/* Top Banner */}
          <div style={{ background: 'linear-gradient(135deg, #065f46 0%, #0369a1 50%, #0284c7 100%)', color: '#fff', padding: '24px', borderRadius: '16px', marginBottom: '25px', boxShadow: '0 10px 25px -5px rgba(2, 132, 199, 0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px' }}>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '12px', borderRadius: '14px', fontSize: '28px' }}>☁️</div>
              <div>
                <h2 style={{ margin: 0, fontSize: '22px', fontWeight: '800' }}>Google Drive ও Cloudinary মাল্টি-ক্লাউড অটো-ব্যাকআপ</h2>
                <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: '14px' }}>
                  কোনো ১ ঘণ্টার সেশন লিমিট ছাড়াই Cloudinary ও Google Drive-এ সকল স্কুলের ডাটা স্বয়ংক্রিয়ভাবে JSON ফরম্যাটে ব্যাকআপ রাখুন।
                </p>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '18px' }}>
              <div style={{ background: 'rgba(255,255,255,0.14)', padding: '12px 16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>☁️ Cloudinary স্টোরেজ</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                  🟢 ২৫ GB সক্রিয় (আজীবন)
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.14)', padding: '12px 16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>📁 গুগল ড্রাইভ স্ট্যাটাস</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold' }}>
                  {backupConfig.oauthToken ? (
                    (backupConfig.oauthExpiresAt && Date.now() > backupConfig.oauthExpiresAt) ? (
                      <span style={{ color: '#fef08a' }}>⚠️ টোকেন রিনিউ প্রয়োজন</span>
                    ) : (
                      '🟢 ড্রাইভ সংযুক্ত'
                    )
                  ) : (
                    <span style={{ color: '#fca5a5' }}>⚠️ কানেক্ট করা হয়নি</span>
                  )}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.14)', padding: '12px 16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>মোট ক্লায়েন্ট স্কুল</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold' }}>{schools.length} টি</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.14)', padding: '12px 16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>ব্যাকআপ সম্পন্ন</div>
                <div style={{ fontSize: '16px', fontWeight: 'bold' }}>{schools.filter(s => s.lastBackupDate).length} টি স্কুল</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.14)', padding: '12px 16px', borderRadius: '10px' }}>
                <div style={{ fontSize: '11.5px', opacity: 0.9 }}>অটো-ব্যাকআপ শিডিউল</div>
                <div style={{ fontSize: '14px', fontWeight: 'bold' }}>
                  {backupConfig.autoBackupEnabled ? (
                    <span>🕒 {formatBackupScheduleText(backupConfig)}</span>
                  ) : (
                    <span style={{ opacity: 0.7 }}>⚪ নিষ্ক্রিয়</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Backup Settings Card */}
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '22px', marginBottom: '25px' }}>
            
            {/* Section 1: Cloudinary Permanent Cloud Backup Card */}
            <div style={{ background: '#fff', border: '1px solid #bae6fd', borderRadius: '14px', padding: '20px', marginBottom: '22px', boxShadow: '0 2px 10px rgba(2, 132, 199, 0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '26px' }}>☁️</span>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '16.5px', color: '#0369a1', fontWeight: 'bold' }}>
                      ১. Cloudinary পার্মানেন্ট ক্লাউড ব্যাকআপ (আজীবন সক্রিয়)
                    </h4>
                    <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>
                      কোনো ১ ঘণ্টার সেশন এক্সপায়ারি বা গুগল পপআপ ছাড়াই ২৫ GB স্টোরেজে ব্যাকআপ ফাইল আজীবন জমা থাকে।
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '12px', background: '#e0f2fe', color: '#0369a1', padding: '4px 12px', borderRadius: '20px', fontWeight: 'bold', border: '1px solid #7dd3fc' }}>
                    🟢 ২৫ GB স্টোরেজ সক্রিয়
                  </span>
                  <button
                    type="button"
                    className={`${styles.actionBtn} ${styles.btnOutline}`}
                    style={{ fontSize: '12px', padding: '6px 14px', color: '#0284c7', borderColor: '#7dd3fc', background: '#f0f9ff' }}
                    onClick={handleTestCloudinaryBackup}
                    disabled={testingCloudinaryBackup}
                  >
                    {testingCloudinaryBackup ? '⏳ টেস্ট হচ্ছে...' : '⚡ টেস্ট Cloudinary কানেকশন'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div className={styles.formGroup} style={{ margin: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>Cloud Name</label>
                  <input
                    type="text"
                    className={styles.formControl}
                    style={{ fontSize: '12.5px', background: '#fff' }}
                    value={backupConfig.cloudinaryCloudName || platformSettings.cloudinaryCloudName || 'jekaqst5'}
                    onChange={e => setBackupConfig({ ...backupConfig, cloudinaryCloudName: e.target.value })}
                    placeholder="jekaqst5"
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>* আপনার মূল ক্লাউডিনারি ক্লাউড নেম</span>
                </div>
                <div className={styles.formGroup} style={{ margin: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>Upload Preset (Unsigned)</label>
                  <input
                    type="text"
                    className={styles.formControl}
                    style={{ fontSize: '12.5px', background: '#fff' }}
                    value={backupConfig.cloudinaryUploadPreset || platformSettings.cloudinaryUploadPreset || 'school_preset'}
                    onChange={e => setBackupConfig({ ...backupConfig, cloudinaryUploadPreset: e.target.value })}
                    placeholder="school_preset"
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>* আনসাইন্ড আপলোড প্রিসেট</span>
                </div>
                <div className={styles.formGroup} style={{ margin: 0 }}>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>Backup Folder Name</label>
                  <input
                    type="text"
                    className={styles.formControl}
                    style={{ fontSize: '12.5px', background: '#fff' }}
                    value={backupConfig.cloudinaryFolder || 'MahinERP_Backups'}
                    onChange={e => setBackupConfig({ ...backupConfig, cloudinaryFolder: e.target.value })}
                    placeholder="MahinERP_Backups"
                  />
                  <span style={{ fontSize: '11px', color: '#64748b' }}>* ক্লাউডিনারিতে ফোল্ডারের নাম</span>
                </div>
              </div>

              {cloudinaryTestResult && (
                <div style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  background: cloudinaryTestResult.success ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${cloudinaryTestResult.success ? '#86efac' : '#fca5a5'}`,
                  color: cloudinaryTestResult.success ? '#15803d' : '#991b1b',
                  fontSize: '12.5px'
                }}>
                  {cloudinaryTestResult.message}
                </div>
              )}
            </div>

            {/* Section 2: Google Drive Configuration */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <h4 style={{ margin: 0, fontSize: '16.5px', color: '#0f172a' }}>২. গুগল ড্রাইভ ব্যাকআপ কনফিগারেশন</h4>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '6px 14px', borderRadius: '10px' }}>
                <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#1d4ed8' }}>⭐ ১-ক্লিক ড্রাইভ (OAuth ২.০) সক্রিয়</span>
              </div>
            </div>

            {/* 1-Click OAuth 2.0 Section */}
            <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '18px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>🔑</span>
                    <strong style={{ fontSize: '15px', color: '#0f172a' }}>ব্যক্তিগত গুগল ড্রাইভ কানেকশন (OAuth ২.০)</strong>
                    <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
                      ৫ TB ড্রাইভ ফ্রেন্ডলি
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: '#64748b', lineHeight: '1.5' }}>
                    আপনার ব্যক্তিগত গুগল একাউন্টের ৫ TB স্টোরেজে ফাইল জমা হবে। কোনো সার্ভিস একাউন্ট কোটা লিমিট আসবে না।
                  </p>
                </div>

                <div>
                  {backupConfig.oauthToken ? (
                    (backupConfig.oauthExpiresAt && Date.now() > backupConfig.oauthExpiresAt) ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', color: '#b45309', fontWeight: 'bold', background: '#fef3c7', padding: '6px 12px', borderRadius: '20px', border: '1px solid #fde68a' }}>
                          ⚠️ সেশন মেয়াদ শেষ ({backupConfig.oauthEmail || 'গুগল অ্যাকাউন্ট'})
                        </span>
                        <button 
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                          style={{ 
                            background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)', 
                            fontSize: '12.5px', 
                            padding: '7px 16px',
                            boxShadow: '0 2px 8px rgba(217, 119, 6, 0.3)'
                          }}
                          onClick={handleConnectGoogleOAuth}
                          disabled={connectingOAuth}
                        >
                          {connectingOAuth ? '⏳ উইন্ডো ওপেন হচ্ছে...' : '🔄 ১-ক্লিকে ড্রাইভ রিকানেক্ট করুন'}
                        </button>
                        <button 
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnOutline}`} 
                          style={{ fontSize: '12px', padding: '6px 12px', color: '#ef4444', borderColor: '#fca5a5' }}
                          onClick={handleDisconnectGoogleOAuth}
                        >
                          ❌ ডিসকানেক্ট
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12.5px', color: '#15803d', fontWeight: 'bold', background: '#dcfce7', padding: '6px 14px', borderRadius: '20px', border: '1px solid #bbf7d0' }}>
                          ✅ {backupConfig.oauthEmail || 'গুগল অ্যাকাউন্ট কানেক্টেড'} (সক্রিয়)
                        </span>
                        <button 
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnOutline}`} 
                          style={{ fontSize: '12px', padding: '6px 12px' }}
                          onClick={handleConnectGoogleOAuth}
                          disabled={connectingOAuth}
                        >
                          {connectingOAuth ? '⏳...' : '🔄 রিকানেক্ট'}
                        </button>
                        <button 
                          type="button"
                          className={`${styles.actionBtn} ${styles.btnOutline}`} 
                          style={{ fontSize: '12px', padding: '6px 12px', color: '#ef4444', borderColor: '#fca5a5' }}
                          onClick={handleDisconnectGoogleOAuth}
                        >
                          ❌ ডিসকানেক্ট
                        </button>
                      </div>
                    )
                  ) : (
                    <button 
                      type="button"
                      className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                      style={{ 
                        background: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)', 
                        fontSize: '13.5px', 
                        padding: '10px 22px', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px',
                        boxShadow: '0 4px 14px rgba(37, 99, 235, 0.3)'
                      }}
                      onClick={handleConnectGoogleOAuth}
                      disabled={connectingOAuth}
                    >
                      <span style={{ fontSize: '18px' }}>🚀</span>
                      <span>{connectingOAuth ? '⏳ গুগল উইন্ডো ওপেন হচ্ছে...' : '১-ক্লিকে গুগল ড্রাইভ কানেক্ট করুন'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Master Backup Folder input */}
              <div className={styles.formGroup} style={{ marginTop: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
                  <label style={{ fontWeight: 'bold', fontSize: '13px', color: '#0f172a', margin: 0 }}>
                    📁 Master Backup Folder Link / ID (আপনার ড্রাইভের ফোল্ডার)
                  </label>
                  {backupConfig.oauthToken && (
                    <button
                      type="button"
                      onClick={handleAutoCreateDriveFolder}
                      disabled={creatingDriveFolder}
                      style={{
                        background: '#f0fdf4',
                        border: '1px solid #86efac',
                        color: '#15803d',
                        fontSize: '12px',
                        fontWeight: 'bold',
                        padding: '5px 12px',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                      }}
                    >
                      <span>{creatingDriveFolder ? '⏳ তৈরি হচ্ছে...' : '✨ ৫ TB ড্রাইভে ১-ক্লিকে ফোল্ডার তৈরি করুন'}</span>
                    </button>
                  )}
                </div>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={backupConfig.masterFolderUrl} 
                  onChange={e => setBackupConfig({ ...backupConfig, masterFolderUrl: e.target.value })} 
                  placeholder="https://drive.google.com/drive/folders/1n2VfX5ekq4-fVRBUgltgDzb47byXa3py" 
                />
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  * আপনার ৫ TB গুগল ড্রাইভের ফোল্ডারের লিঙ্ক দিন, অথবা উপরের <strong>'✨ ৫ TB ড্রাইভে ১-ক্লিকে ফোল্ডার তৈরি করুন'</strong> বাটনে চাপলে ড্রাইভে স্বয়ংক্রিয়ভাবে ফোল্ডার তৈরি হয়ে যাবে।
                </span>
              </div>
            </div>

            {/* Auto-Backup Timing & Schedule Section */}
            <div style={{ 
              background: '#fff', 
              border: '1px solid #cbd5e1', 
              borderRadius: '12px', 
              padding: '20px', 
              marginTop: '18px',
              marginBottom: '18px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '24px' }}>⏰</span>
                  <div>
                    <h5 style={{ margin: 0, fontSize: '15px', color: '#0f172a', fontWeight: 'bold' }}>
                      স্বয়ংক্রিয় ব্যাকআপ শিডিউল ও সময় সেটিংস (Auto-Backup Timing)
                    </h5>
                    <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>
                      কখন এবং কত ঘন ঘন আপনার ৫ TB গুগল ড্রাইভে ব্যাকআপ হবে তা নির্ধারণ করুন।
                    </p>
                  </div>
                </div>

                {/* Enable / Disable Toggle */}
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 'bold', color: backupConfig.autoBackupEnabled ? '#15803d' : '#64748b' }}>
                  <input 
                    type="checkbox" 
                    checked={backupConfig.autoBackupEnabled ?? true} 
                    onChange={e => setBackupConfig({ ...backupConfig, autoBackupEnabled: e.target.checked })}
                    style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: '#16a34a' }}
                  />
                  <span>{backupConfig.autoBackupEnabled ? '🟢 শিডিউল ব্যাকআপ সক্রিয়' : '⚪ শিডিউল ব্যাকআপ বন্ধ'}</span>
                </label>
              </div>

              {backupConfig.autoBackupEnabled && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px', marginTop: '14px', padding: '16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    
                    {/* Frequency selector */}
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label style={{ fontWeight: '600', fontSize: '12.5px', color: '#1e293b' }}>
                        📅 ব্যাকআপের ফ্রিকোয়েন্সি
                      </label>
                      <select 
                        className={styles.formControl}
                        value={backupConfig.backupFrequency || 'weekly'}
                        onChange={e => setBackupConfig({ ...backupConfig, backupFrequency: e.target.value })}
                        style={{ fontSize: '13px', background: '#fff' }}
                      >
                        <option value="weekly">প্রতি সপ্তাহে ১ বার (রেকমেন্ডেড)</option>
                        <option value="daily">প্রতিদিন (Daily)</option>
                        <option value="biweekly">প্রতি ১৫ দিনে ১ বার</option>
                        <option value="monthly">প্রতি মাসে ১ বার (১ তারিখ)</option>
                      </select>
                    </div>

                    {/* Day Selector (only shown if weekly) */}
                    {(backupConfig.backupFrequency === 'weekly' || !backupConfig.backupFrequency) && (
                      <div className={styles.formGroup} style={{ margin: 0 }}>
                        <label style={{ fontWeight: '600', fontSize: '12.5px', color: '#1e293b' }}>
                          🗓️ সপ্তাহের কোন দিন?
                        </label>
                        <select 
                          className={styles.formControl}
                          value={backupConfig.backupDay || 'Friday'}
                          onChange={e => setBackupConfig({ ...backupConfig, backupDay: e.target.value })}
                          style={{ fontSize: '13px', background: '#fff' }}
                        >
                          <option value="Friday">শুক্রবার (সাপ্তাহিক ছুটির দিন)</option>
                          <option value="Saturday">শনিবার</option>
                          <option value="Sunday">রবিবার</option>
                          <option value="Monday">সোমবার</option>
                          <option value="Tuesday">মঙ্গলবার</option>
                          <option value="Wednesday">বুধবার</option>
                          <option value="Thursday">বৃহস্পতিবার</option>
                        </select>
                      </div>
                    )}

                    {/* Time Selector */}
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label style={{ fontWeight: '600', fontSize: '12.5px', color: '#1e293b' }}>
                        🕒 ব্যাকআপের সময় (Time)
                      </label>
                      <input 
                        type="time" 
                        className={styles.formControl}
                        value={backupConfig.backupTime || '00:00'}
                        onChange={e => setBackupConfig({ ...backupConfig, backupTime: e.target.value })}
                        style={{ fontSize: '13px', background: '#fff' }}
                      />
                      <span style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', display: 'block' }}>
                        * ডিফল্ট: রাত ১২:০০ টা (মিডনাইট)
                      </span>
                    </div>

                    {/* Destination Selector */}
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label style={{ fontWeight: '600', fontSize: '12.5px', color: '#1e293b' }}>
                        🚀 ব্যাকআপের গন্তব্য (Destination)
                      </label>
                      <select 
                        className={styles.formControl}
                        value={backupConfig.backupDestination || 'both'}
                        onChange={e => setBackupConfig({ ...backupConfig, backupDestination: e.target.value })}
                        style={{ fontSize: '13px', background: '#fff' }}
                      >
                        <option value="cloudinary">☁️ Cloudinary (রেকমেন্ডেড - আজীবন সক্রিয়)</option>
                        <option value="drive">📁 Google Drive (ব্যক্তিগত গুগল অ্যাকাউন্ট)</option>
                        <option value="both">🚀 Both (উভয় ক্লাউডেই - ডাবল ব্যাকআপ)</option>
                      </select>
                    </div>

                    {/* Target Schools */}
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label style={{ fontWeight: '600', fontSize: '12.5px', color: '#1e293b' }}>
                        🎯 কাদের ব্যাকআপ হবে?
                      </label>
                      <select 
                        className={styles.formControl}
                        value={backupConfig.backupTarget || 'all'}
                        onChange={e => setBackupConfig({ ...backupConfig, backupTarget: e.target.value })}
                        style={{ fontSize: '13px', background: '#fff' }}
                      >
                        <option value="all">সকল সক্রিয় ক্লায়েন্ট স্কুল ({schools.length}টি)</option>
                        <option value="custom">শুধুমাত্র যাদের ফোল্ডার সেট করা আছে</option>
                      </select>
                    </div>
                  </div>

                  {/* Calculated Schedule Info Bar */}
                  <div style={{ 
                    marginTop: '14px', 
                    padding: '12px 16px', 
                    background: '#eff6ff', 
                    borderRadius: '8px', 
                    border: '1px solid #bfdbfe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}>
                    <div style={{ fontSize: '13px', color: '#1e40af' }}>
                      <strong>📌 বর্তমান শিডিউল:</strong>{' '}
                      {formatBackupScheduleText(backupConfig)}
                      <span style={{ margin: '0 8px', color: '#93c5fd' }}>|</span>
                      <strong>⏳ পরবর্তী ব্যাকআপ:</strong>{' '}
                      {getNextBackupDisplayText(backupConfig)}
                    </div>
                    {backupConfig.lastAutoBackupDate && (
                      <div style={{ fontSize: '12px', color: '#1d4ed8' }}>
                        💾 সর্বশেষ অটো-ব্যাকআপ: {new Date(backupConfig.lastAutoBackupDate).toLocaleString('bn-BD')}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button 
                className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                onClick={handleSaveBackupConfig}
                disabled={savingBackupConfig}
              >
                {savingBackupConfig ? '⏳ সংরক্ষণ হচ্ছে...' : '💾 সেটিংস সংরক্ষণ করুন'}
              </button>

              <button 
                className={`${styles.actionBtn} ${styles.btnOutline}`} 
                onClick={handleTestDriveConnection}
                disabled={testingDrive}
              >
                {testingDrive ? '⏳ পরীক্ষা হচ্ছে...' : '🔍 টেস্ট ড্রাইভ কানেকশন'}
              </button>

              {testDriveResult && (
                <div style={{
                  width: '100%',
                  marginTop: '14px',
                  padding: '14px 18px',
                  borderRadius: '10px',
                  background: testDriveResult.success ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${testDriveResult.success ? '#86efac' : '#fca5a5'}`,
                  color: testDriveResult.success ? '#15803d' : '#991b1b',
                  fontSize: '13px',
                  lineHeight: '1.6'
                }}>
                  <div style={{ fontWeight: 'bold', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <span>{testDriveResult.success ? '✅' : '❌'}</span>
                    <span style={{ wordBreak: 'break-word', whiteSpace: 'pre-line' }}>{testDriveResult.message}</span>
                  </div>
                  {testDriveResult.enableUrl && (
                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px dashed #fca5a5' }}>
                      <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#7f1d1d', fontWeight: 600 }}>
                        👉 নিচের লিঙ্কে ক্লিক করে Google Console-এ নীল রঙের <strong>'ENABLE'</strong> (চালু করুন) বাটনে চাপ দিন:
                      </p>
                      <a 
                        href={testDriveResult.enableUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '8px 16px',
                          background: '#2563eb',
                          color: '#ffffff',
                          borderRadius: '6px',
                          textDecoration: 'none',
                          fontWeight: 'bold',
                          fontSize: '12px',
                          boxShadow: '0 2px 4px rgba(37,99,235,0.25)'
                        }}
                      >
                        🚀 ১-ক্লিকে Google Drive API চালু (Enable) করুন
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick 4-Step Guide */}
            <div style={{ marginTop: '20px', padding: '14px', background: '#f1f5f9', borderRadius: '10px', fontSize: '12px', color: '#475569', lineHeight: '1.6' }}>
              <strong style={{ color: '#0f172a' }}>📖 মাল্টি-ক্লাউড ব্যাকআপ ও স্টোরেজ নির্দেশিকা:</strong>
              <ol style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                <li><strong>☁️ Cloudinary ব্যাকআপ (রেকমেন্ডেড):</strong> কোনো ১ ঘণ্টার লগইন মেয়াদ বা রিফ্রেশ টোকেন ছাড়া আজীবন স্বয়ংক্রিয় ব্যাকআপের জন্য এটি শ্রেষ্ঠ। আপনার ২৫ GB ফ্রি স্টোরেজে ডাটা স্বয়ংক্রিয়ভাবে জমা হতে থাকবে।</li>
                <li><strong>⭐ গুগল ড্রাইভ ব্যাকআপ (OAuth ২.০):</strong> যে জিমেইল দিয়ে ফায়ারবেস প্রজেক্ট খোলা, সেই অ্যাকাউন্টের মাধ্যমে আপনি সরাসরি আপনার ব্যক্তিগত গুগল ড্রাইভ ফোল্ডারে ব্যাকআপ পাঠাতে পারবেন।</li>
                <li><strong>📥 অফলাইন ব্যাকআপ:</strong> যেকোনো সময় নিচের <strong>'📥 Offline'</strong> বাটন দিয়ে যেকোনো স্কুলের ডাটা সরাসরি আপনার পিসিতে JSON ফাইল হিসেবে ডাউনলোড করতে পারবেন।</li>
                <li><strong>🚀 ডাবল ব্যাকআপ শিডিউল:</strong> আপনি চাইলে অটো-ব্যাকআপ গন্তব্য 'Both' সিলেক্ট করে একই সাথে Cloudinary এবং Google Drive উভয় ক্লাউডেই ফাইল সুরক্ষিত রাখতে পারেন।</li>
              </ol>
            </div>
          </div>

          {/* School-Wise Backup Actions & Table */}
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '17px', color: '#0f172a' }}>📋 সকল স্কুলের ক্লাউড ব্যাকআপ স্ট্যাটাস ও নিয়ন্ত্রণ</h4>
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>১-ক্লিকে Cloudinary, Google Drive অথবা কম্পিউটারে অফলাইন ব্যাকআপ নিন</p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button 
                  className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                  style={{ background: '#0284c7', borderColor: '#0284c7', fontSize: '12.5px', padding: '9px 15px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={handleBackupAllSchoolsToCloudinary}
                  title="কোনো মেয়াদহীন স্থায়ী Cloudinary স্টোরেজে সব স্কুলের ডাটা ব্যাকআপ নিন"
                >
                  <span>☁️</span> সব স্কুল Cloudinary ব্যাকআপ
                </button>

                <button 
                  className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                  style={{ background: '#16a34a', borderColor: '#16a34a', fontSize: '12.5px', padding: '9px 15px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={handleBackupAllSchoolsToGoogleDrive}
                  title="ব্যক্তিগত ৫ TB গুগল ড্রাইভে সব স্কুলের ব্যাকআপ পাঠান"
                >
                  <span>📁</span> সব স্কুল Drive ব্যাকআপ
                </button>

                <button 
                  className={`${styles.actionBtn} ${styles.btnOutline}`} 
                  style={{ background: '#f8fafc', borderColor: '#cbd5e1', color: '#0f172a', fontSize: '12.5px', padding: '9px 15px' }}
                  onClick={handleExportAllSchoolsOffline}
                  title="কোনো ক্লাউড লিমিট ছাড়াই সব স্কুলের ডাটা এক ক্লিকে কম্পিউটারে নামিয়ে নিন"
                >
                  📥 অফলাইন ডাউনলোড
                </button>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', textAlign: 'left' }}>
                  <th style={{ padding: '10px' }}>স্কুল আইডি ও নাম</th>
                  <th style={{ padding: '10px' }}>ক্লাউড ড্রাইভ লিংক</th>
                  <th style={{ padding: '10px' }}>সর্বশেষ ব্যাকআপের স্থিতি</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>১-ক্লিক অ্যাকশনসমূহ</th>
                </tr>
              </thead>
              <tbody>
                {schools.map(s => {
                  const targetFolder = s.googleDriveFolderUrl || backupConfig.masterFolderUrl;
                  const folderId = extractDriveFolderId(targetFolder);
                  const isBackingUpDrive = backingUpSchoolId === s.id;
                  const isBackingUpCloudinary = backingUpCloudinarySchoolId === s.id;

                  return (
                    <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '12px 10px' }}>
                        <div style={{ fontWeight: 'bold', color: '#0f172a' }}>{s.schoolNameEn}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {s.id} {s.schoolNameBn ? `• ${s.schoolNameBn}` : ''}</div>
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        {folderId ? (
                          <a 
                            href={`https://drive.google.com/drive/folders/${folderId}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            style={{ color: '#2563eb', fontWeight: '500', textDecoration: 'none' }}
                          >
                            📂 {s.googleDriveFolderUrl ? 'কাস্টম ফোল্ডার' : 'মাস্টার ফোল্ডার'} ↗
                          </a>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>মাস্টার ড্রাইভে জমা হবে</span>
                        )}
                      </td>
                      <td style={{ padding: '12px 10px' }}>
                        {s.lastBackupDate ? (
                          <div>
                            <div style={{ color: '#16a34a', fontWeight: 'bold' }}>
                              ✅ {new Date(s.lastBackupDate).toLocaleDateString('bn-BD')} {new Date(s.lastBackupDate).toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                              স্টোরেজ: <span style={{ fontWeight: 'bold', color: s.lastBackupStorage === 'Cloudinary' ? '#0284c7' : '#059669' }}>{s.lastBackupStorage || 'Google Drive'}</span>
                              {s.lastBackupFileUrl && (
                                <a 
                                  href={s.lastBackupFileUrl} 
                                  target="_blank" 
                                  rel="noreferrer" 
                                  style={{ marginLeft: '8px', color: '#2563eb', fontWeight: 'bold', textDecoration: 'underline' }}
                                  title="ব্যাকআপ ফাইলটি ডাউনলোড বা দেখতে ক্লিক করুন"
                                >
                                  [ডাউনলোড/ভিউ ↗]
                                </a>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#f59e0b', fontSize: '12px' }}>এখনও ব্যাকআপ নেওয়া হয়নি</span>
                        )}
                      </td>
                      <td style={{ padding: '12px 10px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button 
                          className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                          style={{ fontSize: '12px', padding: '6px 12px', background: '#0284c7', borderColor: '#0284c7' }}
                          onClick={() => handleBackupSchoolToCloudinary(s.id, s.schoolNameEn)}
                          disabled={isBackingUpCloudinary}
                          title="কোনো মেয়াদহীন স্থায়ী Cloudinary স্টোরেজে ১-ক্লিক ব্যাকআপ"
                        >
                          {isBackingUpCloudinary ? '⏳ আপলোড হচ্ছে...' : '☁️ Cloudinary'}
                        </button>
                        <button 
                          className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                          style={{ fontSize: '12px', padding: '6px 12px', marginLeft: '6px', background: '#059669', borderColor: '#059669' }}
                          onClick={() => handleBackupToGoogleDrive(s.id, s.schoolNameEn, s.googleDriveFolderUrl)}
                          disabled={isBackingUpDrive}
                          title="আপনার ব্যক্তিগত ৫ TB গুগল ড্রাইভে ব্যাকআপ"
                        >
                          {isBackingUpDrive ? '⏳...' : '📁 Drive'}
                        </button>
                        <button 
                          className={`${styles.actionBtn} ${styles.btnOutline}`} 
                          style={{ fontSize: '12px', padding: '6px 12px', marginLeft: '6px' }}
                          onClick={() => handleExportBackup(s.id, s.schoolNameEn)}
                          title="এই স্কুলের সম্পূর্ণ ডাটা অফলাইনে JSON ফাইল হিসেবে পিসিতে ডাউনলোড করুন"
                        >
                          📥 Offline
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {schools.length === 0 && (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>কোনো স্কুল পাওয়া যায়নি।</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}




      {/* Edit School Details Modal */}
      {editModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '540px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', padding: '24px 28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '20px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>✏️</span> স্কুল তথ্য ও কনফিগারেশন সম্পাদন
                </h2>
                <span style={{ fontSize: '12px', color: '#64748b' }}>Edit School Details & Configuration</span>
              </div>
              <button 
                type="button" 
                onClick={() => setEditModal({ isOpen: false, id: '', newId: '', schoolNameEn: '', schoolNameBn: '', adminEmail: '', expiry: '', customDomain: '', googleDriveFolderUrl: '' })} 
                style={{ background: 'none', border: 'none', fontSize: '26px', cursor: 'pointer', color: '#64748b', lineHeight: 1, padding: '0 4px' }}
                title="বন্ধ করুন"
              >
                &times;
              </button>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, paddingRight: '6px' }}>
              <div className={styles.formGroup} style={{ marginTop: '6px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>School ID / Code <span style={{ color: '#ef4444', fontSize: '11px' }}>(Warning: Changing this migrates data)</span></label>
                <input type="text" className={styles.formControl} value={editModal.newId} onChange={e => setEditModal({...editModal, newId: e.target.value.toLowerCase().replace(/\s+/g, '-')})} />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>School Name (English)</label>
                <input type="text" className={styles.formControl} value={editModal.schoolNameEn} onChange={e => setEditModal({...editModal, schoolNameEn: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>School Name (Bengali)</label>
                <input type="text" className={styles.formControl} value={editModal.schoolNameBn} onChange={e => setEditModal({...editModal, schoolNameBn: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>Admin Email</label>
                <input type="email" className={styles.formControl} value={editModal.adminEmail} onChange={e => setEditModal({...editModal, adminEmail: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>New Expiry Date</label>
                <input type="date" className={styles.formControl} value={editModal.expiry} onChange={e => setEditModal({...editModal, expiry: e.target.value})} />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>Custom Domain (Optional)</label>
                <input type="text" className={styles.formControl} value={editModal.customDomain} onChange={e => setEditModal({...editModal, customDomain: e.target.value})} placeholder="e.g., school.edu.bd" />
              </div>
              <div className={styles.formGroup} style={{ marginTop: '14px', marginBottom: '8px' }}>
                <label style={{ fontWeight: 600, color: '#334155' }}>📁 Google Drive Folder Link / ID (সাপ্তাহিক ব্যাকআপ ফোল্ডার)</label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={editModal.googleDriveFolderUrl || ''} 
                  onChange={e => setEditModal({...editModal, googleDriveFolderUrl: e.target.value})} 
                  placeholder="e.g., https://drive.google.com/drive/folders/1AbCdEf..." 
                />
                <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '4px' }}>
                  * এই স্কুলের ডাটা যে গুগল ড্রাইভ ফোল্ডারে ব্যাকআপ হবে তার লিংক
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #e2e8f0', justifyContent: 'flex-end', flexShrink: 0 }}>
              <button 
                type="button"
                className={`${styles.actionBtn} ${styles.btnOutline}`} 
                onClick={() => setEditModal({ isOpen: false, id: '', newId: '', schoolNameEn: '', schoolNameBn: '', adminEmail: '', expiry: '', customDomain: '', googleDriveFolderUrl: '' })}
              >
                বাতিল (Cancel)
              </button>
              <button 
                type="button"
                className={`${styles.actionBtn} ${styles.btnPrimary}`} 
                onClick={handleUpdateSchoolDetails}
                style={{ background: 'linear-gradient(135deg, #0284c7, #2563eb)', padding: '10px 22px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <span>💾</span> পরিবর্তন সংরক্ষণ করুন (Save Changes)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Firebase Setup Modal */}
      {firebaseModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '650px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h2 style={{ margin: 0, fontSize: '20px' }}>⚡ Firebase Project Configuration</h2>
              <button onClick={() => setFirebaseModal(prev => ({ ...prev, isOpen: false }))} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', color: '#64748b' }}>&times;</button>
            </div>
            <p style={{ color: '#64748b', fontSize: '13px', margin: '0 0 20px' }}>
              স্কুল: <strong>{firebaseModal.schoolName}</strong> ({firebaseModal.schoolId})
            </p>

            {/* Database Architecture Selector */}
            <div className={styles.formGroup}>
              <label style={{ fontWeight: 'bold' }}>ডাটাবেস টাইপ নির্বাচন করুন</label>
              <select 
                className={styles.formControl} 
                value={firebaseModal.databaseType} 
                onChange={e => setFirebaseModal({ ...firebaseModal, databaseType: e.target.value })}
              >
                <option value="Shared">🟢 Central Shared Firebase (Spark - ফ্রি ৫০k রিড/দিন শেয়ার্ড)</option>
                <option value="Dedicated">🔵 Dedicated Firebase Project (স্বতন্ত্র প্রজেক্ট - Spark বা Blaze)</option>
              </select>
            </div>

            {firebaseModal.databaseType === 'Dedicated' && (
              <>
                <div className={styles.formGroup}>
                  <label style={{ fontWeight: 'bold' }}>প্ল্যান টিয়ার (Plan Tier)</label>
                  <select 
                    className={styles.formControl} 
                    value={firebaseModal.planTier} 
                    onChange={e => setFirebaseModal({ ...firebaseModal, planTier: e.target.value })}
                  >
                    <option value="Spark">⚡ Dedicated Spark (নতুন প্রজেক্টে পৃথক ৫০,০০০ রিড/দিন সম্পূর্ণ ফ্রি)</option>
                    <option value="Blaze">🔥 Dedicated Blaze (Pay-as-you-go / কোনো লিমিট নেই)</option>
                  </select>
                </div>

                {/* 1-Click Paste Box */}
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '12px', border: '1px dashed #cbd5e1', marginBottom: '20px' }}>
                  <label style={{ fontWeight: 'bold', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', color: '#334155' }}>
                    <MdContentCopy size={16}/> 📋 1-Click Auto Paste (ফায়ারবেস কনসোল থেকে সরাসরি পেস্ট করুন):
                  </label>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 8px' }}>
                    Firebase Console &gt; Project Settings &gt; General &gt; Your apps &gt; Config অবজেক্টটি এখানে পেস্ট করলেই নিচের সকল ফিল্ড নিজে থেকেই পূরণ হয়ে যাবে:
                  </p>
                  <textarea 
                    className={styles.formControl} 
                    rows="3" 
                    placeholder='const firebaseConfig = { apiKey: "...", projectId: "...", ... };' 
                    onChange={e => {
                      if (e.target.value) handlePasteFirebaseJson(e.target.value);
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                  <div className={styles.formGroup}>
                    <label>Project ID *</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.projectId} onChange={e => setFirebaseModal({ ...firebaseModal, projectId: e.target.value })} placeholder="e.g. greenwood-school-prod" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>API Key *</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.apiKey} onChange={e => setFirebaseModal({ ...firebaseModal, apiKey: e.target.value })} placeholder="AIzaSy..." />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Auth Domain</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.authDomain} onChange={e => setFirebaseModal({ ...firebaseModal, authDomain: e.target.value })} placeholder="project.firebaseapp.com" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Storage Bucket</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.storageBucket} onChange={e => setFirebaseModal({ ...firebaseModal, storageBucket: e.target.value })} placeholder="project.appspot.com" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Messaging Sender ID</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.messagingSenderId} onChange={e => setFirebaseModal({ ...firebaseModal, messagingSenderId: e.target.value })} placeholder="123456789" />
                  </div>
                  <div className={styles.formGroup}>
                    <label>App ID</label>
                    <input type="text" className={styles.formControl} value={firebaseModal.appId} onChange={e => setFirebaseModal({ ...firebaseModal, appId: e.target.value })} placeholder="1:12345:web:..." />
                  </div>
                </div>

                {/* Connection Test Button & Status */}
                <div style={{ margin: '15px 0' }}>
                  <button 
                    type="button" 
                    className={`${styles.actionBtn} ${styles.btnOutline}`} 
                    onClick={handleTestConnection}
                    disabled={testStatus?.loading || !firebaseModal.projectId || !firebaseModal.apiKey}
                    style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                  >
                    <MdSpeed size={18}/> {testStatus?.loading ? 'টেস্ট করা হচ্ছে...' : '🔌 টেস্ট কানেকশন (Test Live Connection)'}
                  </button>

                  {testStatus && (
                    <div style={{ 
                      marginTop: '10px', 
                      padding: '12px', 
                      borderRadius: '8px', 
                      fontSize: '13px',
                      background: testStatus.success ? '#dcfce7' : '#fee2e2',
                      color: testStatus.success ? '#15803d' : '#b91c1c',
                      fontWeight: '600'
                    }}>
                      {testStatus.message}
                    </div>
                  )}
                </div>
              </>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '20px', justifyContent: 'flex-end' }}>
              <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => setFirebaseModal(prev => ({ ...prev, isOpen: false }))}>বাতিল</button>
              <button className={`${styles.actionBtn} ${styles.btnPrimary}`} onClick={handleSaveFirebaseSettings}>সেভ ও কনফিগার করুন</button>
            </div>
          </div>
        </div>
      )}

      {/* School Customization & Modules Modal */}
      {customModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <h2 style={{ margin: 0, fontSize: '20px' }}>🎨 School Customization & Features</h2>
              <button onClick={() => setCustomModal(prev => ({ ...prev, isOpen: false }))} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', color: '#64748b' }}>&times;</button>
            </div>
            <p style={{ color: '#64748b', fontSize: '13px', margin: '0 0 20px' }}>
              স্কুল: <strong>{customModal.schoolName}</strong> ({customModal.schoolId})
            </p>

            {/* 1. Report Card Template Selection */}
            <div className={styles.formGroup}>
              <label style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>
                📄 রিপোর্ট কার্ড টেমপ্লেট ডিজাইন নির্বাচন করুন
              </label>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 8px' }}>
                এই স্কুলের শিক্ষার্থী ও রেজাল্ট শিট তৈরিতে যে ডিজাইনটি ডিফল্ট হিসেবে ব্যবহৃত হবে:
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {[
                  { id: 'classic', name: '🏆 ক্লাসিক সার্টিফিকেট (মূল ডিজাইন)', desc: 'আপনার পূর্বের প্রিয় ডিজাইন (ভিন্টেজ বর্ডার, ওয়াটারমার্ক ও ফটো)' },
                  { id: 'modern', name: '🎨 মডার্ন কার্ড ও QR', desc: 'কালারফুল গ্রিড ও ভেরিফিকেশন QR কোড' },
                  { id: 'madrasa', name: '🕌 মাদ্রাসা মডেল', desc: 'কওমি/আলিয়া মাদ্রাসা ও ইসলামিক আখলাক' },
                  { id: 'creative', name: '🎈 কেজি ও প্রাক-প্রাথমিক', desc: 'স্টার ও কালারফুল প্রগ্রেস কার্ড' },
                  { id: 'standard', name: '📜 বোর্ড স্ট্যান্ডার্ড', desc: 'সরকারি ও সাধারণ বোর্ড মানানসই ফরম্যাট' }
                ].map(tmpl => (
                  <div 
                    key={tmpl.id}
                    onClick={() => setCustomModal({ ...customModal, reportCardTemplate: tmpl.id })}
                    style={{ 
                      border: customModal.reportCardTemplate === tmpl.id ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                      background: customModal.reportCardTemplate === tmpl.id ? '#eff6ff' : '#fff',
                      padding: '12px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#1e293b' }}>{tmpl.name}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{tmpl.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Public Website Theme Selection */}
            <div className={styles.formGroup} style={{ marginTop: '20px' }}>
              <label style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>
                🌐 পাবলিক ওয়েবসাইট থিম (Website Layout Theme)
              </label>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 8px' }}>
                স্কুলের পাবলিক ওয়েবসাইটটি স্থায়ীভাবে বাংলাদেশ জাতীয় তথ্য বাতায়ন স্ট্যান্ডার্ডে পরিচালিত হচ্ছে:
              </p>
              <div 
                style={{ 
                  border: '2px solid #16a34a',
                  background: '#f0fdf4',
                  padding: '14px',
                  borderRadius: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', color: '#15803d' }}>🏛️ সরকারি বাতায়ন স্ট্যান্ডার্ড (BD Govt Standard Portal)</div>
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>সবুজ-লাল হেডার, জাতীয় সঙ্গীত, ৬ কর্নার, সাইডবার ও হটলাইন (স্থায়ী একমাত্র থিম)</div>
                </div>
                <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '20px', fontWeight: 700 }}>
                  ✓ সক্রিয় থিম
                </span>
              </div>
            </div>

            <div className={styles.formGroup} style={{ marginTop: '20px' }}>
              <label style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>
                🌐 কাস্টম ডোমেইন (Custom Domain)
              </label>
              <input 
                type="text" 
                className={styles.formControl} 
                value={customModal.customDomain} 
                onChange={e => setCustomModal({ ...customModal, customDomain: e.target.value })} 
                placeholder="যেমন: school.edu.bd বা portal.myschool.com" 
              />
              <p style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                💡 স্কুলের ডোমেইন DNS কন্ট্রোল প্যানেলে গিয়ে <code>{typeof window !== 'undefined' ? window.location.host : 'mahinerp-3.pages.dev'}</code> এর দিকে CNAME রেকর্ড যুক্ত করলেই সরাসরি কাজ করবে।
              </p>
            </div>

            {/* 4. Footer Tech Credit Override */}
            <div className={styles.formGroup} style={{ marginTop: '20px' }}>
              <label style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a' }}>
                🏷️ ফুটার টেকনিক্যাল ক্রেডিট (White-Label Footer Credit)
              </label>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 8px' }}>
                এই স্কুলের ওয়েবসাইটের ফুটারে "পরিচালনায়: ..." হিসেবে যে নাম ও লিংক থাকবে (ফাঁকা রাখলে গ্লোবাল ক্রেডিট বসবে):
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px' }}>ক্রেডিট নাম (Label)</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={customModal.footerCreditText || ''} 
                    onChange={e => setCustomModal({ ...customModal, footerCreditText: e.target.value })} 
                    placeholder="e.g. MahinERP Smart System" 
                  />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#64748b', display: 'block', marginBottom: '4px' }}>ক্রেডিট লিংক (URL)</label>
                  <input 
                    type="url" 
                    className={styles.formControl} 
                    value={customModal.footerCreditUrl || ''} 
                    onChange={e => setCustomModal({ ...customModal, footerCreditUrl: e.target.value })} 
                    placeholder="e.g. https://mahinerp.com" 
                  />
                </div>
              </div>
            </div>

            {/* 5. Module Feature Flags & Plan Presets */}
            <div className={styles.formGroup} style={{ marginTop: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <label style={{ fontWeight: 'bold', fontSize: '14px', color: '#0f172a', margin: 0 }}>
                  🧩 প্যাকেজ ও মডিউল পারমিশন (Package & Feature Locks)
                </label>
              </div>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 10px' }}>
                ক্লায়েন্ট স্কুলের চুক্তি অনুযায়ী প্যাকেজ সিলেক্ট করুন অথবা নির্দিষ্ট মডিউল টিকচিহ্ন দিয়ে অন/অফ করুন:
              </p>

              {/* 1-Click Plan Presets */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setCustomModal({
                    ...customModal,
                    modules: {
                      hostel: false,
                      hr: false,
                      inventory: false,
                      accounts: false,
                      homework: true,
                      notices: true,
                      admitCard: false,
                      seatPlan: false,
                      documents: false,
                      imageManager: false,
                      website: false
                    }
                  })}
                  style={{ padding: '6px 12px', background: '#f0fdf4', border: '1px solid #86efac', color: '#16a34a', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  🟢 Starter Plan Preset
                </button>
                <button
                  type="button"
                  onClick={() => setCustomModal({
                    ...customModal,
                    modules: {
                      hostel: false,
                      hr: false,
                      inventory: false,
                      accounts: true,
                      homework: true,
                      notices: true,
                      admitCard: true,
                      seatPlan: true,
                      documents: true,
                      imageManager: true,
                      website: true,
                      library: true,
                      transport: true
                    }
                  })}
                  style={{ padding: '6px 12px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#2563eb', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  🔵 Standard / Growth Preset
                </button>
                <button
                  type="button"
                  onClick={() => setCustomModal({
                    ...customModal,
                    modules: {
                      hostel: true,
                      hr: true,
                      inventory: true,
                      accounts: true,
                      homework: true,
                      notices: true,
                      admitCard: true,
                      seatPlan: true,
                      documents: true,
                      imageManager: true,
                      website: true,
                      library: true,
                      transport: true
                    }
                  })}
                  style={{ padding: '6px 12px', background: '#faf5ff', border: '1px solid #d8b4fe', color: '#9333ea', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                  🟣 Enterprise / All Unlocked
                </button>
              </div>

              {/* All 13 Modules Matrix */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {[
                  { key: 'hostel', label: 'হোস্টেল ও বোর্ডিং ফি (Hostel)' },
                  { key: 'library', label: 'লাইব্রেরি সিস্টেম (Library)' },
                  { key: 'transport', label: 'পরিবহন ও রুট সিস্টেম (Transport)' },
                  { key: 'accounts', label: 'হিসাব ও ভাউচার (Accounts)' },
                  { key: 'inventory', label: 'ইনভেন্টরি ও সম্পদ (Inventory)' },
                  { key: 'hr', label: 'এইচআর ও শিক্ষক পেরোল (HR Payroll)' },
                  { key: 'homework', label: 'হোমওয়ার্ক ও অ্যাসাইনমেন্ট' },
                  { key: 'notices', label: 'নোটিশ বোর্ড ও সার্কুলার' },
                  { key: 'admitCard', label: 'অ্যাডমিট ও আইডি কার্ড' },
                  { key: 'seatPlan', label: 'পরীক্ষার সিট প্ল্যান' },
                  { key: 'documents', label: 'সার্টিফিকেট ও প্রশংসাপত্র' },
                  { key: 'imageManager', label: 'ইমেজ ও ফটো গ্যালারি' },
                  { key: 'website', label: 'ডায়নামিক ওয়েবসাইট ও CMS' }
                ].map(mod => (
                  <label 
                    key={mod.key} 
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: '8px', 
                      padding: '8px 12px', 
                      background: (customModal.modules?.[mod.key] ?? true) ? '#f8fafc' : '#fef2f2', 
                      borderRadius: '8px', 
                      cursor: 'pointer',
                      border: (customModal.modules?.[mod.key] ?? true) ? '1px solid #e2e8f0' : '1px solid #fecaca',
                      fontSize: '12.5px',
                      color: (customModal.modules?.[mod.key] ?? true) ? '#0f172a' : '#991b1b'
                    }}
                  >
                    <input 
                      type="checkbox" 
                      checked={customModal.modules?.[mod.key] ?? true}
                      onChange={e => setCustomModal({
                        ...customModal,
                        modules: { ...customModal.modules, [mod.key]: e.target.checked }
                      })}
                      style={{ width: '16px', height: '16px' }}
                    />
                    {mod.label}
                  </label>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '25px', justifyContent: 'flex-end' }}>
              <button className={`${styles.actionBtn} ${styles.btnOutline}`} onClick={() => setCustomModal(prev => ({ ...prev, isOpen: false }))}>বাতিল</button>
              <button className={`${styles.actionBtn} ${styles.btnPrimary}`} onClick={handleSaveCustomization}>কাস্টমাইজেশন সংরক্ষণ করুন</button>
            </div>
          </div>
        </div>
      )}
      {/* Action Loading Modal */}
      {actionLoading && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ textAlign: 'center' }}>
            <h2 style={{ marginBottom: '20px' }}>⏳ Processing</h2>
            <p style={{ color: '#475569', fontSize: '16px' }}>{actionMessage}</p>
            <p style={{ color: '#ef4444', fontSize: '14px', marginTop: '10px', fontWeight: 'bold' }}>Please do not close or refresh this tab.</p>
          </div>
        </div>
      )}

      {/* SaaS Invoice Creator Modal */}
      {saasInvoiceModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '540px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '18px' }}>💳 নতুন SaaS বিলিং ইনভয়েস তৈরি ও রিনিউয়াল</h2>
              <button onClick={() => setSaasInvoiceModal(prev => ({ ...prev, isOpen: false }))} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer', color: '#64748b' }}>&times;</button>
            </div>

            <div className={styles.formGroup}>
              <label>স্কুল নির্বাচন করুন</label>
              <select 
                className={styles.formControl}
                value={saasInvoiceModal.schoolId}
                onChange={e => {
                  const s = schools.find(x => x.id === e.target.value);
                  setSaasInvoiceModal({
                    ...saasInvoiceModal,
                    schoolId: e.target.value,
                    schoolName: s ? (s.schoolNameEn || s.id) : ''
                  });
                }}
              >
                <option value="">-- স্কুল সিলেক্ট করুন --</option>
                {schools.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.schoolNameEn} ({s.id}) - বর্তমান মেয়াদ: {s.subscriptionExpiry || 'নেই'}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formGroup}>
              <label>সাবস্ক্রিপশন প্ল্যান / বিবরণ</label>
              <select 
                className={styles.formControl}
                value={saasInvoiceModal.plan}
                onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, plan: e.target.value })}
              >
                <option value="Starter School (প্রাথমিক ও কিন্ডারগার্টেন)">Starter School (৳১৫,০০০/বছর)</option>
                <option value="Standard / Growth (গ্রোথ প্ল্যান)">Standard / Growth (৳৩৫,০০০/বছর)</option>
                <option value="Enterprise / Multi-Campus (এন্টারপ্রাইজ)">Enterprise / Dedicated Cloud (৳৭৫,০০০/বছর)</option>
                <option value="Custom Plan / Customized Extension">Custom Plan (কাস্টম প্যাকেজ)</option>
              </select>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className={styles.formGroup}>
                <label>টাকার পরিমাণ (BDT)</label>
                <input 
                  type="number"
                  className={styles.formControl}
                  value={saasInvoiceModal.amount}
                  onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, amount: e.target.value })}
                  placeholder="e.g. 15000"
                />
              </div>

              <div className={styles.formGroup}>
                <label>নবায়ন সময়কাল</label>
                <select 
                  className={styles.formControl}
                  value={saasInvoiceModal.durationMonths}
                  onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, durationMonths: parseInt(e.target.value, 10) })}
                >
                  <option value={1}>+১ মাস</option>
                  <option value={3}>+৩ মাস</option>
                  <option value={6}>+৬ মাস</option>
                  <option value={12}>+১২ মাস (১ বছর)</option>
                  <option value={24}>+২৪ মাস (২ বছর)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className={styles.formGroup}>
                <label>পেমেন্ট মাধ্যম</label>
                <select 
                  className={styles.formControl}
                  value={saasInvoiceModal.method}
                  onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, method: e.target.value })}
                >
                  <option value="bKash">bKash (বিকাশ)</option>
                  <option value="Nagad">Nagad (নগদ)</option>
                  <option value="Rocket">Rocket (রকেট)</option>
                  <option value="Bank Transfer">Bank Transfer (ব্যাংক ট্রান্সফার)</option>
                  <option value="Cash">Cash (নগদ ক্যাশ)</option>
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>TrxID / রেফারেন্স নং</label>
                <input 
                  type="text"
                  className={styles.formControl}
                  value={saasInvoiceModal.trxId}
                  onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, trxId: e.target.value })}
                  placeholder="e.g. 9J47AB812"
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label>পেমেন্ট পরিশোধের তারিখ</label>
              <input 
                type="date"
                className={styles.formControl}
                value={saasInvoiceModal.paymentDate}
                onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, paymentDate: e.target.value })}
              />
            </div>

            <div className={styles.formGroup}>
              <label>নোট / মন্তব্য (ঐচ্ছিক)</label>
              <input 
                type="text"
                className={styles.formControl}
                value={saasInvoiceModal.notes}
                onChange={e => setSaasInvoiceModal({ ...saasInvoiceModal, notes: e.target.value })}
                placeholder="e.g. বাৎসরিক সফটওয়্যার সাবস্ক্রিপশন ও ব্যাকআপ সার্ভিস"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button 
                type="button" 
                onClick={() => setSaasInvoiceModal(prev => ({ ...prev, isOpen: false }))} 
                className={`${styles.actionBtn} ${styles.btnOutline}`}
              >
                বাতিল
              </button>
              <button 
                type="button" 
                onClick={handleSaveSaasInvoice} 
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)' }}
              >
                💾 ইনভয়েস সেভ ও সাবস্ক্রিপশন নবায়ন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official SaaS Printable Money Receipt Modal */}
      {printMemoModal.isOpen && printMemoModal.invoice && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '650px', background: '#fff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
              <span style={{ fontSize: '13px', fontWeight: 'bold', color: '#64748b' }}>🖨️ অফিসিয়াল পেমেন্ট মেমো প্রিভিউ</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => window.print()}
                  className={`${styles.actionBtn} ${styles.btnPrimary}`}
                  style={{ background: '#2563eb' }}
                >
                  🖨️ প্রিন্ট করুন
                </button>
                <button 
                  onClick={() => setPrintMemoModal({ isOpen: false, invoice: null })}
                  className={`${styles.actionBtn} ${styles.btnOutline}`}
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div id="saas-printable-invoice" style={{ padding: '24px', border: '2px solid #0f172a', borderRadius: '12px', background: '#ffffff', color: '#0f172a' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #0f172a', paddingBottom: '16px', marginBottom: '16px' }}>
                <div>
                  <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 900, color: '#0284c7' }}>Mahin ERP</h1>
                  <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#475569', fontWeight: 600 }}>স্মার্ট মাল্টি-টেন্যান্ট স্কুল ম্যানেজমেন্ট ক্লাউড প্ল্যাটফর্ম</p>
                  <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b' }}>হেল্পলাইন: ০১৭০০-১২৩৪৫৬ | {typeof window !== 'undefined' ? window.location.origin : 'https://mahinerp-3.pages.dev'}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ display: 'inline-block', padding: '4px 12px', background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac', borderRadius: '20px', fontWeight: 900, fontSize: '13px', marginBottom: '4px' }}>
                    ✓ PAID / পরিশোধিত
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700 }}>নং: {printMemoModal.invoice.invoiceNo}</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>তারিখ: {printMemoModal.invoice.paymentDate}</div>
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>গ্রাহক শিক্ষাপ্রতিষ্ঠান:</div>
                <div style={{ fontSize: '17px', fontWeight: 900, color: '#0f172a' }}>{printMemoModal.invoice.schoolName}</div>
                <div style={{ fontSize: '12px', color: '#475569' }}>স্কুল কোড / আইডি: <strong>{printMemoModal.invoice.schoolId}</strong></div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
                <thead>
                  <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                    <th style={{ padding: '8px 12px', textAlign: 'left', fontSize: '12px' }}>বিবরণ / প্যাকেজ</th>
                    <th style={{ padding: '8px 12px', textAlign: 'center', fontSize: '12px' }}>মেয়াদকাল</th>
                    <th style={{ padding: '8px 12px', textAlign: 'right', fontSize: '12px' }}>মোট টাকা</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid #cbd5e1' }}>
                    <td style={{ padding: '12px', fontSize: '13px' }}>
                      <strong>{printMemoModal.invoice.plan}</strong>
                      <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{printMemoModal.invoice.notes || 'ক্লাউড হোস্টিং, স্বয়ংক্রিয় ব্যাকআপ ও সফটওয়্যার সাপোর্ট'}</div>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'center', fontSize: '13px', fontWeight: 600 }}>
                      +{printMemoModal.invoice.durationMonths || 12} মাস<br/>
                      <span style={{ fontSize: '10px', color: '#16a34a' }}>নবায়িত মেয়াদ: {printMemoModal.invoice.newExpiryDate}</span>
                    </td>
                    <td style={{ padding: '12px', textAlign: 'right', fontSize: '15px', fontWeight: 800 }}>
                      ৳{(printMemoModal.invoice.amount || 0).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: '#f1f5f9', borderRadius: '8px', marginBottom: '24px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: '#475569' }}>পেমেন্ট মাধ্যম: <strong>{printMemoModal.invoice.paymentMethod}</strong></div>
                  {printMemoModal.invoice.transactionId && (
                    <div style={{ fontSize: '11px', color: '#64748b' }}>TrxID / রেফারেন্স: <code>{printMemoModal.invoice.transactionId}</code></div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>মোট প্রদেয় ও পরিশোধিত:</div>
                  <div style={{ fontSize: '20px', fontWeight: 900, color: '#16a34a' }}>
                    ৳{(printMemoModal.invoice.amount || 0).toLocaleString()}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '40px', paddingTop: '16px', borderTop: '1px dashed #94a3b8', fontSize: '12px', color: '#475569' }}>
                <div style={{ textAlign: 'center', minWidth: '150px' }}>
                  <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px' }}>গ্রাহক / প্রতিষ্ঠান প্রধান</div>
                </div>
                <div style={{ textAlign: 'center', minWidth: '150px' }}>
                  <div style={{ borderTop: '1px solid #0f172a', paddingTop: '4px', fontWeight: 'bold' }}>অনুমোদিত স্বাক্ষর (Mahin SaaS)</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SMS Quota & Service Management Modal */}
      {smsModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: '480px', borderRadius: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                💬 এসএমএস কোটা ও ব্যালেন্স নিয়ন্ত্রণ
              </h2>
              <button onClick={() => setSmsModal(prev => ({ ...prev, isOpen: false }))} style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#64748b' }}>&times;</button>
            </div>

            <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
              <div style={{ fontSize: '13px', color: '#475569', marginBottom: '4px' }}>
                স্কুল: <strong style={{ color: '#0f172a' }}>{smsModal.schoolName}</strong> ({smsModal.schoolId})
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '13px' }}>
                <span>মোট নির্ধারিত কোটা: <strong>{smsModal.currentQuota.toLocaleString()} টি</strong></span>
                <span>বর্তমান ব্যালেন্স: <strong style={{ color: '#16a34a' }}>{smsModal.currentBalance.toLocaleString()} টি</strong></span>
              </div>
            </div>

            {/* Action Type Tabs */}
            <div style={{ display: 'flex', gap: '6px', background: '#f1f5f9', padding: '4px', borderRadius: '10px', marginBottom: '16px' }}>
              <button
                type="button"
                onClick={() => setSmsModal(prev => ({ ...prev, actionType: 'add', amount: 1000 }))}
                style={{
                  flex: 1,
                  padding: '8px 4px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: smsModal.actionType === 'add' ? '#2563eb' : 'transparent',
                  color: smsModal.actionType === 'add' ? '#ffffff' : '#64748b',
                  transition: 'all 0.2s'
                }}
              >
                ⚡ রিচার্জ (+ যোগ)
              </button>
              <button
                type="button"
                onClick={() => setSmsModal(prev => ({ ...prev, actionType: 'deduct', amount: 500 }))}
                style={{
                  flex: 1,
                  padding: '8px 4px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: smsModal.actionType === 'deduct' ? '#d97706' : 'transparent',
                  color: smsModal.actionType === 'deduct' ? '#ffffff' : '#64748b',
                  transition: 'all 0.2s'
                }}
              >
                ✂️ কমান (- কর্তন)
              </button>
              <button
                type="button"
                onClick={() => setSmsModal(prev => ({ ...prev, actionType: 'set', amount: smsModal.currentBalance }))}
                style={{
                  flex: 1,
                  padding: '8px 4px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: smsModal.actionType === 'set' ? '#0f172a' : 'transparent',
                  color: smsModal.actionType === 'set' ? '#ffffff' : '#64748b',
                  transition: 'all 0.2s'
                }}
              >
                🎯 নির্দিষ্ট ব্যালেন্স
              </button>
            </div>

            <div className={styles.formGroup}>
              <label style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>
                {smsModal.actionType === 'add' && 'যোগ করার জন্য এসএমএস সংখ্যা (Quota to Add)'}
                {smsModal.actionType === 'deduct' && 'কর্তন করার জন্য এসএমএস সংখ্যা (Quota to Deduct)'}
                {smsModal.actionType === 'set' && 'নতুন নির্ধারিত অবশিষ্ট ব্যালেন্স (New Balance)'}
              </label>
              <input 
                type="number"
                min="0"
                className={styles.formControl}
                value={smsModal.amount}
                onChange={e => setSmsModal({ ...smsModal, amount: e.target.value })}
                placeholder="e.g. 500"
                style={{ fontSize: '16px', fontWeight: 700, padding: '10px 14px' }}
              />
              
              {/* Quick Amount Chips */}
              <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                {smsModal.actionType === 'add' && [200, 500, 1000, 2000, 5000].map(amt => (
                  <button 
                    key={amt}
                    type="button"
                    onClick={() => setSmsModal({ ...smsModal, amount: amt })}
                    style={{ padding: '4px 10px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 700, color: '#1d4ed8' }}
                  >
                    +{amt}
                  </button>
                ))}
                {smsModal.actionType === 'deduct' && [100, 200, 500, 1000, 2000].map(amt => (
                  <button 
                    key={amt}
                    type="button"
                    onClick={() => setSmsModal({ ...smsModal, amount: amt })}
                    style={{ padding: '4px 10px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 700, color: '#b45309' }}
                  >
                    -{amt}
                  </button>
                ))}
                {smsModal.actionType === 'set' && [0, 500, 1000, 2000, 5000].map(amt => (
                  <button 
                    key={amt}
                    type="button"
                    onClick={() => setSmsModal({ ...smsModal, amount: amt })}
                    style={{ padding: '4px 10px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '11px', cursor: 'pointer', fontWeight: 700, color: '#334155' }}
                  >
                    {amt} টি
                  </button>
                ))}
              </div>
            </div>

            {/* Live Calculation Preview */}
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '10px 14px', borderRadius: '8px', marginTop: '14px' }}>
              <div style={{ fontSize: '12px', color: '#166534' }}>ফলাফল প্রিভিউ (Preview):</div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#15803d', marginTop: '2px' }}>
                আপডেটের পর নতুন ব্যালেন্স: {' '}
                {(() => {
                  const val = parseInt(smsModal.amount || 0, 10);
                  if (isNaN(val)) return smsModal.currentBalance;
                  if (smsModal.actionType === 'add') return (smsModal.currentBalance + val).toLocaleString();
                  if (smsModal.actionType === 'deduct') return Math.max(0, smsModal.currentBalance - val).toLocaleString();
                  return val.toLocaleString();
                })()} টি
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
              <button 
                type="button" 
                onClick={() => setSmsModal(prev => ({ ...prev, isOpen: false }))}
                className={`${styles.actionBtn} ${styles.btnOutline}`}
              >
                বাতিল
              </button>
              <button 
                type="button" 
                onClick={handleSaveSmsAdjustment}
                className={`${styles.actionBtn} ${styles.btnPrimary}`}
                style={{ 
                  background: smsModal.actionType === 'add' 
                    ? 'linear-gradient(135deg, #0284c7, #2563eb)' 
                    : (smsModal.actionType === 'deduct' ? 'linear-gradient(135deg, #d97706, #b45309)' : '#0f172a'),
                  padding: '9px 18px',
                  fontWeight: 700
                }}
              >
                {smsModal.actionType === 'add' && '⚡ কোটা রিচার্জ নিশ্চিত করুন'}
                {smsModal.actionType === 'deduct' && '✂️ কোটা কর্তন নিশ্চিত করুন'}
                {smsModal.actionType === 'set' && '💾 নতুন ব্যালেন্স নির্ধারণ করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminDashboard;
