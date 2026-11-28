/**
 * Default configurations and presets for Bangladesh Government Standard Education Web Portal
 */

export const DEFAULT_NATIONAL_ANTHEM_URL = '/audio/national_anthem.oga';

export const DEFAULT_SERVICE_CORNERS = [
  {
    id: 'students',
    title: 'শিক্ষার্থী ও অভিভাবক কর্নার',
    icon: '🧑‍🎓',
    items: [
      { title: 'শিক্ষার্থী লগইন (স্মার্ট পোর্টাল)', url: '/portalerp?tab=student' },
      { title: 'অভিভাবক লগইন ও উপস্থিতি চেক', url: '/portalerp?tab=student' },
      { title: 'অনলাইন ফলাফল ও মার্কশীট অনুসন্ধান', url: '/page/results' },
      { title: 'অনলাইন ভর্তি আবেদন', url: '#admission' },
      { title: 'পরীক্ষার এডমিট কার্ড ডাউনলোড', url: '/portalerp?tab=student' }
    ]
  },
  {
    id: 'teachers',
    title: 'শিক্ষক ও স্টাফদের কর্নার',
    icon: '👨‍🏫',
    items: [
      { title: 'শিক্ষক লগইন (Teacher Portal)', url: '/portalerp?tab=teacher' },
      { title: 'স্কুল এডমিন ও স্টাফ লগইন', url: '/schoolerp' },
      { title: 'সম্মানিত শিক্ষক মণ্ডলীর তালিকা', url: '/page/teachers' },
      { title: 'কর্মকর্তা ও কর্মচারীদের তালিকা', url: '/page/teachers' },
      { title: 'ডিজিটাল মার্কস ও হাজিরা এন্ট্রি', url: '/portalerp?tab=teacher' }
    ]
  },
  {
    id: 'downloads',
    title: 'সকল ডাউনলোড ও ফরম',
    icon: '📥',
    items: [
      { title: 'ভর্তি ফরম ডাউনলোড ও নির্দেশিকা', url: '/page/downloads' },
      { title: 'বার্ষিক পরীক্ষার রুটিন ও সিলেবাস', url: '/page/downloads' },
      { title: 'প্রশংসাপত্র ও প্রত্যয়নপত্র আবেদন ফরম', url: '/page/downloads' },
      { title: 'ছুটির আবেদন ফরম', url: '/page/downloads' },
      { title: 'প্রতিষ্ঠানের প্রসপেক্টাস', url: '/page/downloads' }
    ]
  },
  {
    id: 'academic',
    title: 'একাডেমিক তথ্য ও সুযোগ',
    icon: '🎓',
    items: [
      { title: 'প্রতিষ্ঠানের সংক্ষিপ্ত ইতিহাস', url: '#about' },
      { title: 'পাবলিক পরীক্ষার ফলাফল (JSC/SSC)', url: '#notices' },
      { title: 'ফটো ও বিজ্ঞান মেলা গ্যালারি', url: '#gallery' },
      { title: 'কম্পিউটার ল্যাব ও বিজ্ঞানাগার', url: '#about' },
      { title: 'লাইব্রেরি ও রিডিং রুম সুবিধা', url: '#about' }
    ]
  },
  {
    id: 'rules',
    title: 'আইন, বিধি ও সিটিজেন চার্টার',
    icon: '⚖️',
    items: [
      { title: 'নাগরিক সেবা সনদ (Citizen Charter)', url: '#about' },
      { title: 'প্রতিষ্ঠানের সাধারণ আচরণবিধি', url: '#about' },
      { title: 'শিক্ষা মন্ত্রণালয়ের নীতিমালা ও প্রজ্ঞাপন ↗', url: 'https://moedu.gov.bd' },
      { title: 'মাউশি অধিদপ্তরের পরিপত্র ↗', url: 'https://dshe.gov.bd' }
    ]
  },
  {
    id: 'apa',
    title: 'কর্মসম্পাদন ব্যবস্থাপনা ও উদ্ভাবন',
    icon: '📊',
    items: [
      { title: 'বার্ষিক কর্মসম্পাদন চুক্তি (APA)', url: '#about' },
      { title: 'ডিজিটাল ক্যাম্পাস উদ্ভাবনী কার্যক্রম', url: '#about' },
      { title: 'সেবা সহজিকরণ ও অভিযোগ প্রতিকার', url: '#about' },
      { title: 'টেকসই উন্নয়ন লক্ষ্যমাত্রা (SDG-4)', url: '#about' }
    ]
  }
];

export const DEFAULT_GOVT_NAV_MENU = [
  {
    title: 'প্রচ্ছদ',
    url: '#home',
    subItems: []
  },
  {
    title: 'পরিচিতি',
    url: '#about',
    subItems: [
      { title: 'প্রতিষ্ঠানের ইতিহাস ও ঐতিহ্য', url: '#about' },
      { title: 'লক্ষ্য ও উদ্দেশ্য', url: '#about' },
      { title: 'প্রধান উপদেষ্টার বাণী', url: '#speeches' },
      { title: 'সভাপতির বাণী', url: '#speeches' },
      { title: 'অধ্যক্ষ / প্রধান শিক্ষকের বাণী', url: '#speeches' },
      { title: 'গভর্নিং বডি ও শিক্ষকবৃন্দ', url: '#corners' },
      { title: 'সিটিজেন চার্টার (নাগরিক সেবা)', url: '#corners' }
    ]
  },
  {
    title: 'একাডেমিক',
    url: '#corners',
    subItems: [
      { title: 'শ্রেণি ও শাখাভিত্তিক তথ্য', url: '#corners' },
      { title: 'ক্লাস রুটিন ও পাঠ পরিকল্পনা', url: '/page/downloads' },
      { title: 'বার্ষিক ছুটির তালিকা ও ক্যালেন্ডার', url: '/page/downloads' },
      { title: 'অনলাইন ফলাফল ও মার্কশীট অনুসন্ধান', url: '/page/results' },
      { title: 'মেধা তালিকা ও কৃতি শিক্ষার্থী', url: '#achievers' }
    ]
  },
  {
    title: 'ভর্তি কার্যক্রম',
    url: '#admission',
    subItems: [
      { title: 'অনলাইনে ভর্তি আবেদন করুন', url: '#admission' },
      { title: 'ভর্তি বিজ্ঞপ্তি ও নিয়মাবলী', url: '#notices' },
      { title: 'ফি ও বেতন কাঠামো', url: '#corners' },
      { title: 'ভর্তি পরীক্ষার ফলাফল অনুসন্ধান', url: '/page/results' }
    ]
  },
  {
    title: 'নোটিশ বোর্ড',
    url: '#notices',
    subItems: [
      { title: 'সকল নোটিশ', url: '#notices' },
      { title: 'সাধারণ নোটিশ', url: '#notices' },
      { title: 'পরীক্ষার নোটিশ', url: '#notices' },
      { title: 'ভর্তি সংক্রান্ত নোটিশ', url: '#notices' },
      { title: 'ছুটির নোটিশ', url: '#notices' }
    ]
  },
  {
    title: 'ফলাফল',
    url: '/page/results',
    subItems: [
      { title: 'অনলাইন ফলাফল ও নম্বরপত্র অনুসন্ধান', url: '/page/results' },
      { title: 'ভর্তি পরীক্ষার ফলাফল', url: '/page/results' },
      { title: 'মেধা তালিকা ও কৃতি শিক্ষার্থী', url: '#achievers' }
    ]
  },
  {
    title: 'ডাউনলোড',
    url: '/page/downloads',
    subItems: [
      { title: 'সিলেবাস ও পাঠ্যক্রম', url: '/page/downloads' },
      { title: 'ক্লাস ও পরীক্ষার রুটিন', url: '/page/downloads' },
      { title: 'বাৎসরিক ছুটির ক্যালেন্ডার', url: '/page/downloads' },
      { title: 'প্রসপেক্টাস ও ভর্তি নির্দেশিকা', url: '/page/downloads' },
      { title: 'সকল আবেদন ফরম', url: '/page/downloads' }
    ]
  },
  {
    title: 'গ্যালারি',
    url: '#gallery',
    subItems: [
      { title: 'স্থিরচিত্র / ফটো গ্যালারি', url: '#gallery' },
      { title: 'ভিডিও গ্যালারি ও ক্যাম্পাস ভিডিও', url: '#gallery' }
    ]
  },
  {
    title: 'যোগাযোগ',
    url: '#contact',
    subItems: []
  }
];

export const DEFAULT_SAMPLE_TEACHERS = [
  {
    id: 'demo_1',
    nameBn: 'মোঃ রফিকুল ইসলাম',
    nameEn: 'Md. Rafiqul Islam',
    designation: 'প্রধান শিক্ষক',
    role: 'Teacher',
    education: 'এম.এ (বাংলা), বি.এড (১ম শ্রেণি)',
    phone: '০১৭০০-০০০০০১',
    imageUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_2',
    nameBn: 'মোছাঃ নাসরিন আক্তার',
    nameEn: 'Nasrin Akter',
    designation: 'সহকারী প্রধান শিক্ষক',
    role: 'Teacher',
    education: 'এম.এসসি (গণিত), বি.এড',
    phone: '০১৭০০-০০০০০২',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_3',
    nameBn: 'আবু বকর সিদ্দিক',
    nameEn: 'Abu Bakar Siddique',
    designation: 'সিনিয়র শিক্ষক (ইংরেজি)',
    role: 'Teacher',
    education: 'এম.এ (ইংরেজি), ঢাকা বিশ্ববিদ্যালয়',
    phone: '০১৭০০-০০০০০৩',
    imageUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_4',
    nameBn: 'ফারহানা ইয়াসমিন',
    nameEn: 'Farhana Yasmin',
    designation: 'সিনিয়র শিক্ষক (বিজ্ঞান)',
    role: 'Teacher',
    education: 'বি.এসসি (পদার্থবিজ্ঞান), এম.এসসি',
    phone: '০১৭০০-০০০০০৪',
    imageUrl: 'https://images.unsplash.com/photo-1580894732454-d6a3e2e77b10?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_5',
    nameBn: 'মোঃ মাহমুদুল হাসান',
    nameEn: 'Md. Mahmudul Hasan',
    designation: 'সহকারী শিক্ষক (আইসিটি ও গণিত)',
    role: 'Teacher',
    education: 'বি.এসসি ইন সিএসই',
    phone: '০১৭০০-০০০০০৫',
    imageUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_6',
    nameBn: 'কামরুন নাহার',
    nameEn: 'Kamrun Nahar',
    designation: 'সহকারী শিক্ষক (সামাজিক বিজ্ঞান)',
    role: 'Teacher',
    education: 'এম.এস.এস (রাষ্ট্রবিজ্ঞান), বি.এড',
    phone: '০১৭০০-০০০০০৬',
    imageUrl: 'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_7',
    nameBn: 'মোহাম্মদ তারেক রহমান',
    nameEn: 'Md. Tareq Rahman',
    designation: 'সহকারী শিক্ষক (ব্যবসায় শিক্ষা)',
    role: 'Teacher',
    education: 'এম.কম (হিসাববিজ্ঞান)',
    phone: '০১৭০০-০০০০০৭',
    imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_8',
    nameBn: 'মোঃ হারুনুর রশিদ',
    nameEn: 'Md. Harunur Rashid',
    designation: 'অফিস সহকারী কাম হিসাবরক্ষক',
    role: 'Staff',
    education: 'স্নাতক (ডিগ্রি), ডিপ্লোমা ইন কম্পিউটার',
    phone: '০১৭০০-০০০০০৮',
    imageUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_9',
    nameBn: 'রেহানা পারভীন',
    nameEn: 'Rehana Parveen',
    designation: 'সহকারী শিক্ষক (ধর্ম ও নৈতিক শিক্ষা)',
    role: 'Teacher',
    education: 'কামিল (হাদিস)',
    phone: '০১৭০০-০০০০০৯',
    imageUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&auto=format&fit=crop'
  },
  {
    id: 'demo_10',
    nameBn: 'মোঃ মোশাররফ হোসেন',
    nameEn: 'Md. Mosharraf Hossain',
    designation: 'সহকারী শিক্ষক (শারীরিক শিক্ষা)',
    role: 'Teacher',
    education: 'বি.পি.এড',
    phone: '০১৭০০-০০০০১০',
    imageUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&auto=format&fit=crop'
  }
];

export const DEFAULT_SAMPLE_VIDEOS = [
  { url: 'https://www.youtube.com/watch?v=ScMzIvxBSi4', title: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা' },
  { url: 'https://www.youtube.com/watch?v=ScMzIvxBSi4', title: 'ডিজিটাল স্মার্ট ক্লাসরুম ও বিজ্ঞান উৎসব' },
  { url: 'https://www.youtube.com/watch?v=ScMzIvxBSi4', title: 'জাতীয় দিবস উদযাপন ও পুরস্কার বিতরণী' }
];

export const getYouTubeEmbedUrl = (rawUrl) => {
  if (!rawUrl) return '';
  const str = String(rawUrl).trim();
  if (str.includes('/embed/')) return str;
  const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/)|(?:\?|&)v=)([a-zA-Z0-9_-]{11})/i);
  return match && match[1] ? `https://www.youtube.com/embed/${match[1]}` : str;
};

export const getYouTubeThumbnailUrl = (rawUrl) => {
  if (!rawUrl) return '';
  const match = String(rawUrl).trim().match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|shorts\/|live\/)|(?:\?|&)v=)([a-zA-Z0-9_-]{11})/i);
  return match && match[1] ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : '';
};

// ════════ 1. ANIMATED MILESTONE STATS COUNTERS ════════
export const DEFAULT_STATS_COUNTERS = [
  { id: 'st_1', icon: '🧑‍🎓', value: '১৫০০+', label: 'বর্তমান শিক্ষার্থী', desc: 'প্লে থেকে দশম শ্রেণি' },
  { id: 'st_2', icon: '👨‍🏫', value: '৪৫+', label: 'অভিজ্ঞ শিক্ষক ও স্টাফ', desc: 'প্রশিক্ষণপ্রাপ্ত শিক্ষকমণ্ডলী' },
  { id: 'st_3', icon: '🏆', value: '৯৮.৫%', label: 'বোর্ড পাশের হার', desc: 'টানা ৫ বছরের শ্রেষ্ঠ সাফল্য' },
  { id: 'st_4', icon: '🏛️', value: '২৮ বছর', label: 'গৌরবময় ঐতিহ্য', desc: '১৯৯৮ সাল থেকে প্রতিষ্ঠিত' }
];

// ════════ 2. HALL OF FAME / ACHIEVERS LIST ════════
export const DEFAULT_ACHIEVERS = [
  {
    id: 'ach_1',
    name: 'তানভীর আহমেদ',
    nameEn: 'Tanvir Ahmed',
    exam: 'এসএসসি পরীক্ষা (SSC)',
    year: '২০২৫',
    gpa: '৫.০০ (Golden A+)',
    roll: '১০২১৪৫',
    image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&auto=format&fit=crop',
    quote: 'শিক্ষকদের অক্লান্ত পরিশ্রম ও দিকনির্দেশনায় আমি আজ এই সাফল্য অর্জন করেছি।'
  },
  {
    id: 'ach_2',
    name: 'সুমাইয়া জাহান',
    nameEn: 'Sumaiya Jahan',
    exam: 'দাখিল / এসএসসি',
    year: '২০২৫',
    gpa: '৫.০০ (Golden A+)',
    roll: '১০২১৮৮',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop',
    quote: 'প্রতিষ্ঠানের ডিজিটাল স্মার্ট ক্লাস ও পাঠাগারের সহায়তা আমার মেধা বিকাশে সাহায্য করেছে।'
  },
  {
    id: 'ach_3',
    name: 'মোঃ সাদমান সাকিব',
    nameEn: 'Md. Sadman Sakib',
    exam: 'ট্যালেন্টপুল বৃত্তি (মেধাবৃত্তি)',
    year: '২০২৪',
    gpa: 'ট্যালেন্টপুল বৃত্তি',
    roll: '২০৩৪১২',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop',
    quote: 'প্রতিষ্ঠানের বিশেষ কেয়ার ও নিয়মানুবর্তিতাই আমার সেরা ভিত্তি।'
  },
  {
    id: 'ach_4',
    name: 'নুসরাত জাহান মিম',
    nameEn: 'Nusrat Jahan Mim',
    exam: 'জেএসসি / জুনিয়র বৃত্তি',
    year: '২০২৪',
    gpa: '৫.০০ (A+)',
    roll: '১০৮৭৩৪',
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&auto=format&fit=crop',
    quote: 'সবার দোয়া ও শিক্ষকদের আন্তরিক সহযোগিতার জন্য কৃতজ্ঞ।'
  }
];

// ════════ 3. ACADEMIC DOWNLOADS & SYLLABI ════════
export const DEFAULT_DOWNLOADS = [
  {
    id: 'dl_1',
    title: 'বার্ষিক পরীক্ষার পূর্ণাঙ্গ সিলেবাস ও মানবন্টন (২০২৬)',
    category: 'Syllabus',
    fileUrl: '',
    date: '২০২৬-০১-১৫',
    fileSize: '১.৮ MB'
  },
  {
    id: 'dl_2',
    title: 'ক্লাস রুটিন ও সাপ্তাহিক সময়সূচি (সকল শ্রেণি)',
    category: 'Routine',
    fileUrl: '',
    date: '২০২৬-০১-১০',
    fileSize: '৮৫০ KB'
  },
  {
    id: 'dl_3',
    title: 'একাডেমিক ছুটির তালিকা ও বাৎসরিক ক্যালেন্ডার (২০২৬)',
    category: 'Calendar',
    fileUrl: '',
    date: '২০২৬-০১-০১',
    fileSize: '১.২ MB'
  },
  {
    id: 'dl_4',
    title: 'প্রতিষ্ঠানের পূর্ণাঙ্গ প্রসপেক্টাস ও ভর্তি নির্দেশিকা',
    category: 'Prospectus',
    fileUrl: '',
    date: '২০২৫-১২-২০',
    fileSize: '৩.৫ MB'
  },
  {
    id: 'dl_5',
    title: 'প্রশংসাপত্র ও প্রত্যয়নপত্র উত্তোলনের আবেদন ফরম',
    category: 'Form',
    fileUrl: '',
    date: '২০২৬-০১-০৫',
    fileSize: '৪২০ KB'
  }
];

// ════════ 4. CO-CURRICULAR & CLUBS ════════
export const DEFAULT_CLUBS = [
  {
    id: 'club_1',
    name: 'বাংলাদেশ স্কাউটস ও গার্ল গাইডস',
    category: 'Scouts',
    icon: '⚜️',
    description: 'নৈতিকতা, শৃঙ্খলা, মানবসেবা ও নেতৃত্ব বিকাশে শিক্ষার্থীদের সক্রিয় অংশগ্রহণ ও জাতীয় ক্যাম্পিং।',
    image: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop',
    badge: 'শৃঙ্খলা ও সেবা'
  },
  {
    id: 'club_2',
    name: 'বিজ্ঞান, রোবোটিক্স ও আইসিটি ক্লাব',
    category: 'Science',
    icon: '🔬',
    description: 'কোডিং, আধুনিক রোবোটিক্স ও বিজ্ঞান মেলার প্রজেক্ট উদ্ভাবনে শিক্ষার্থীদের হাতেকলমে প্রশিক্ষণ।',
    image: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?w=800&auto=format&fit=crop',
    badge: 'ডিজিটাল উদ্ভাবন'
  },
  {
    id: 'club_3',
    name: 'বিতর্ক ও সাহিত্য সংসদ',
    category: 'Debate',
    icon: '🗣️',
    description: 'যুক্তিবাদী মনন ও প্রমিত বাংলা উচ্চারণে শিক্ষার্থীদের জাতীয় ও আঞ্চলিক বিতর্ক প্রতিযোগিতায় অংশগ্রহণ।',
    image: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=800&auto=format&fit=crop',
    badge: 'যুক্তি ও প্রজ্ঞা'
  },
  {
    id: 'club_4',
    name: 'বার্ষিক ক্রীড়া ও অ্যাথলেটিক্স একাডেমি',
    category: 'Sports',
    icon: '⚽',
    description: 'ফুটবল, ক্রিকেট, হ্যান্ডবল, ভলিবল ও ইনডোর গেমসের আধুনিক প্রশিক্ষণ ও বার্ষিক আন্তঃস্কুল টুর্নামেন্ট।',
    image: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&auto=format&fit=crop',
    badge: 'সুস্থ দেহ, সুস্থ মন'
  },
  {
    id: 'club_5',
    name: 'সাংস্কৃতিক ও চারুকলা পরিষদ',
    category: 'Cultural',
    icon: '🎨',
    description: 'সংগীত, নৃত্য, নাটক, চিত্রাঙ্কন ও জাতীয় দিবসসমূহে বর্ণাঢ্য সাংস্কৃতিক পরিবেশনা।',
    image: 'https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?w=800&auto=format&fit=crop',
    badge: 'সংস্কৃতি ও ঐতিহ্য'
  }
];


