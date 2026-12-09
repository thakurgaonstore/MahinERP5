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

// â•â•â•â•â•â•â•â• HTML/CSS QUICK SNIPPETS FOR CUSTOM PAGES â•â•â•â•â•â•â•â•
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
  <h3>âœ¨ à¦†à¦§à§à¦¨à¦¿à¦• à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à§à¦¯à¦¬à¦¸à§à¦¥à¦¾ à¦“ à¦¸à§à¦¯à§‹à¦—-à¦¸à§à¦¬à¦¿à¦§à¦¾</h3>
  <p>à¦†à¦®à¦¾à¦¦à§‡à¦° à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦¸à¦¾à¦°à§à¦¬à¦¿à¦• à¦®à§‡à¦§à¦¾ à¦¬à¦¿à¦•à¦¾à¦¶à§‡ à¦°à§Ÿà§‡à¦›à§‡ à¦¸à§à¦¦à¦•à§à¦· à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦®à¦¾à¦²à§à¦Ÿà¦¿à¦®à¦¿à¦¡à¦¿à§Ÿà¦¾ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦®à§‡à¦° à¦¸à§à¦¬à§à¦¯à¦¬à¦¸à§à¦¥à¦¾à¥¤</p>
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
    <h4>ðŸ›ï¸ à¦†à¦®à¦¾à¦¦à§‡à¦° à¦²à¦•à§à¦·à§à¦¯</h4>
    <p>à¦œà§à¦žà¦¾à¦¨à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦¸à¦®à¦¾à¦œ à¦“ à¦¨à§ˆà¦¤à¦¿à¦• à¦¶à¦¿à¦•à§à¦·à¦¾à§Ÿ à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦ªà§à¦°à¦œà¦¨à§à¦® à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¥¤</p>
  </div>
  <div class="custom-box">
    <h4>ðŸŽ¯ à¦†à¦®à¦¾à¦¦à§‡à¦° à¦‰à¦¦à§à¦¦à§‡à¦¶à§à¦¯</h4>
    <p>à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦…à¦¨à§à¦¤à¦°à§à¦¨à¦¿à¦¹à¦¿à¦¤ à¦®à§‡à¦§à¦¾à¦° à¦¸à¦°à§à¦¬à§‹à¦šà§à¦š à¦¬à¦¿à¦•à¦¾à¦¶ à¦¸à¦¾à¦§à¦¨ à¦•à¦°à¦¾à¥¤</p>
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
      <th>à¦¬à¦¿à¦·à§Ÿ / à¦–à¦¾à¦¤</th>
      <th>à¦¸à§à¦¬à¦¿à¦§à¦¾à¦° à¦¬à¦¿à¦¬à¦°à¦£</th>
      <th>à¦¸à¦®à§Ÿà¦¸à§‚à¦šà¦¿ / à¦¤à¦¥à§à¦¯</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦²à§à¦¯à¦¾à¦¬</strong></td>
      <td>à§«à§¦à¦Ÿà¦¿ à¦†à¦§à§à¦¨à¦¿à¦• à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦“ à¦¬à§à¦°à¦¡à¦¬à§à¦¯à¦¾à¦¨à§à¦¡ à¦‡à¦¨à§à¦Ÿà¦¾à¦°à¦¨à§‡à¦Ÿ</td>
      <td>à¦¸à¦•à¦¾à¦² à§¯:à§¦à§¦ - à¦¬à¦¿à¦•à¦¾à¦² à§ª:à§¦à§¦</td>
    </tr>
    <tr>
      <td><strong>à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨à¦¾à¦—à¦¾à¦°</strong></td>
      <td>à¦ªà¦¦à¦¾à¦°à§à¦¥, à¦°à¦¸à¦¾à§Ÿà¦¨ à¦“ à¦œà§€à¦¬à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨à§‡à¦° à¦†à¦§à§à¦¨à¦¿à¦• à¦¯à¦¨à§à¦¤à§à¦°à¦ªà¦¾à¦¤à¦¿</td>
      <td>à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦¿à¦• à¦•à§à¦²à¦¾à¦¸ à¦šà¦²à¦¾à¦•à¦¾à¦²à§€à¦¨</td>
    </tr>
  </tbody>
</table>`;

const SNIPPET_ALERT = `<div style="background: #eff6ff; border-left: 5px solid #2563eb; padding: 16px 20px; border-radius: 8px; margin: 20px 0;">
  <h4 style="margin: 0 0 6px 0; color: #1e40af; font-size: 16px;">ðŸ“Œ à¦¬à¦¿à¦¶à§‡à¦· à¦¦à§à¦°à¦·à§à¦Ÿà¦¬à§à¦¯</h4>
  <p style="margin: 0; color: #1e3a8a; font-size: 14.5px; line-height: 1.6;">
    à¦à¦–à¦¾à¦¨à§‡ à¦†à¦ªà¦¨à¦¾à¦° à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦—à§à¦°à§à¦¤à§à¦¬à¦ªà§‚à¦°à§à¦£ à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾ à¦¬à¦¾ à¦¤à¦¥à§à¦¯ à¦²à¦¿à¦–à§à¦¨à¥¤
  </p>
</div>`;

const SNIPPET_VIDEO = `<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%; border-radius: 12px; margin: 20px 0; box-shadow: 0 4px 16px rgba(0,0,0,0.12);">
  <iframe 
    src="https://www.youtube.com/embed/YOUR_VIDEO_ID" 
    title="à¦­à¦¿à¦¡à¦¿à¦“ à¦ªà§à¦²à§‡à§Ÿà¦¾à¦°" 
    style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0;" 
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
    allowfullscreen>
  </iframe>
</div>`;

const DEFAULT_MENU_ITEMS = [
  { title: 'à¦¹à§‹à¦®', url: '#home' },
  { title: 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦•à¦¥à¦¾', url: '#about' },
  { title: 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡', url: '#notices' },
  { title: 'à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦•', url: '#academic' },
  { title: 'à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨', url: '#admission' },
  { title: 'à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿', url: '#gallery' },
  { title: 'à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦—', url: '#contact' }
];

const DEFAULT_GOVT_MENU_ITEMS = [
  { title: 'à¦ªà§à¦°à¦šà§à¦›à¦¦', url: '#home' },
  { title: 'à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸', url: '#about' },
  { title: 'à¦¶à¦¿à¦•à§à¦·à¦•à¦®à¦£à§à¦¡à¦²à§€', url: '#about' },
  { title: 'à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦à¦¡à¦®à¦¿à¦¶à¦¨', url: '#admission' },
  { title: 'à¦«à¦Ÿà§‹ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿', url: '#gallery' },
  { title: 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡', url: '#notices' },
  { title: 'à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¤à¦¥à§à¦¯', url: '#corners' },
  { title: 'à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦—', url: '#contact' }
];

const DEFAULT_TICKER_ITEMS = [
  { text: 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·à§‡ à§¬à¦·à§à¦  à¦¥à§‡à¦•à§‡ à§¯à¦® à¦¶à§à¦°à§‡à¦£à¦¿à¦¤à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨à§‡ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦šà¦²à¦›à§‡! à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦œà¦¾à¦¨à¦¤à§‡ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡ à¦¦à§‡à¦–à§à¦¨à¥¤', link: '#admission' },
  { text: 'à¦¸à¦•à¦² à¦¶à¦¿à¦•à§à¦·à¦•, à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à¦¦à§‡à¦° à¦œà¦¨à§à¦¯ à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦² à¦¸à¦•à§à¦°à¦¿à§Ÿ à¦°à§Ÿà§‡à¦›à§‡à¥¤', link: '#notices' }
];

const DEFAULT_QUICK_LINKS = [
  { title: 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¸à¦®à§à¦ªà¦°à§à¦•à§‡', url: '#about' },
  { title: 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡', url: '#notices' },
  { title: 'à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿', url: '#admission' },
  { title: 'à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦²', url: '/portalerp' },
  { title: 'à¦¸à§à¦•à§à¦² à¦‡à¦†à¦°à¦ªà¦¿ à¦²à¦—à¦‡à¦¨', url: '/schoolerp' }
];

const DEFAULT_USEFUL_LINKS = [
  { title: 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ', url: 'https://moedu.gov.bd' },
  { title: 'à¦®à¦¾à¦‰à¦¶à¦¿ à¦…à¦§à¦¿à¦¦à¦ªà§à¦¤à¦°', url: 'https://dshe.gov.bd' },
  { title: 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à§‹à¦°à§à¦¡', url: 'https://dhakaeducationboard.gov.bd' },
  { title: 'à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦«à¦²à¦¾à¦«à¦²', url: 'http://www.educationboardresults.gov.bd' }
];

const DEFAULT_SLIDES = [
  {
    id: 's1',
    bgImg: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1600&auto=format&fit=crop',
    tag: 'à¦†à¦§à§à¦¨à¦¿à¦• à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦ªà§€à¦ ',
    title: 'à¦œà§à¦žà¦¾à¦¨, à¦¶à§ƒà¦™à§à¦–à¦²à¦¾ à¦“ à¦†à¦¦à¦°à§à¦¶',
    highlight: 'à¦®à¦¾à¦¨à§à¦· à¦—à§œà¦¾à¦° à¦ªà§à¦°à¦¤à§à¦¯à§Ÿà§‡',
    subtitle: 'à¦®à¦¾à¦¨à¦¸à¦®à§à¦®à¦¤ à¦†à¦§à§à¦¨à¦¿à¦• à¦¶à¦¿à¦•à§à¦·à¦¾, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿ à¦“ à¦¨à§ˆà¦¤à¦¿à¦•à¦¤à¦¾à¦° à¦¸à¦®à¦¨à§à¦¬à§Ÿà§‡ à¦à¦•à¦Ÿà¦¿ à¦†à¦¦à¦°à§à¦¶ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à¥¤ à¦†à¦ªà¦¨à¦¾à¦° à¦¸à¦¨à§à¦¤à¦¾à¦¨à§‡à¦° à¦¸à§à¦¬à¦ªà§à¦¨ à¦ªà§‚à¦°à¦£à§‡à¦° à¦¨à¦¿à¦°à§à¦­à¦°à¦¯à§‹à¦—à§à¦¯ à¦ à¦¿à¦•à¦¾à¦¨à¦¾à¥¤',
    specs: [
      { value: 'à§§à§¨à§¦à§¦+', label: 'à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€' },
      { value: 'à§ªà§«+', label: 'à¦¶à¦¿à¦•à§à¦·à¦•-à¦¶à¦¿à¦•à§à¦·à¦¿à¦•à¦¾' },
      { value: 'à§§à§¦à§¦%', label: 'à¦ªà¦¾à¦¸à§‡à¦° à¦¹à¦¾à¦°' },
      { value: 'à§¨à§ª+', label: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦®' }
    ],
    pills: ['à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦²à§à¦¯à¦¾à¦¬', 'à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨à¦¾à¦—à¦¾à¦°', 'à¦¸à¦®à§ƒà¦¦à§à¦§ à¦²à¦¾à¦‡à¦¬à§à¦°à§‡à¦°à¦¿', 'à¦¸à¦¿à¦¸à¦¿à¦Ÿà¦¿à¦­à¦¿ à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸', 'à¦¸à¦¹à¦¶à¦¿à¦•à§à¦·à¦¾ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦®'],
    btn1Text: 'à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ â†—',
    btn1Link: '#admission',
    btn2Text: 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡',
    btn2Link: '#notices',
    deviceStat1Val: 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦²',
    deviceStat1Lbl: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸',
    deviceStat2Val: 'à§§à§¦à§¦%',
    deviceStat2Lbl: 'à¦¸à¦¾à¦«à¦²à§à¦¯'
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
    headerBadgeLine1: 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
    headerBadgeLine2: 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ à¦“ à¦®à¦¾à¦‰à¦¶à¦¿ à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤',
    headerBadgeLine3: 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨',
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
    newsTicker: 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·à§‡ à§¬à¦·à§à¦  à¦¥à§‡à¦•à§‡ à§¯à¦® à¦¶à§à¦°à§‡à¦£à¦¿à¦¤à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦šà¦²à¦›à§‡! à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¦à§‡à¦–à§à¦¨à¥¤',
    isAdmissionOpen: true,
    admissionSession: 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·',
    admissionClosedTitle: 'à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦¸à§à¦¥à¦—à¦¿à¦¤ à¦°à§Ÿà§‡à¦›à§‡',
    admissionClosedMessage: 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·à§‡à¦° à¦­à¦°à§à¦¤à¦¿ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦¶à§à¦°à§ à¦¹à¦²à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨à§‡ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à¦® à¦ªà§‚à¦°à¦£ à¦•à¦°à¦¾ à¦¯à¦¾à¦¬à§‡à¥¤ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦œà¦°à§à¦°à¦¿ à¦¤à¦¥à§à¦¯à§‡à¦° à¦œà¦¨à§à¦¯ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ à¦…à¦«à¦¿à¦¸à§‡ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦•à¦°à¦¾à¦° à¦…à¦¥à¦¬à¦¾ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡ à¦²à¦•à§à¦·à§à¦¯ à¦°à¦¾à¦–à¦¾à¦° à¦…à¦¨à§à¦°à§‹à¦§ à¦•à¦°à¦¾ à¦¹à¦šà§à¦›à§‡à¥¤',
    chiefAdviser: {
      cardTitle: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
      name: 'à¦¡. à¦®à§à¦¹à¦¾à¦®à§à¦®à¦¦ à¦‡à¦‰à¦¨à§‚à¦¸',
      title: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
      role: 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
      photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
      speech: 'à¦à¦•à¦Ÿà¦¿ à¦¬à§ˆà¦·à¦®à§à¦¯à¦¹à§€à¦¨, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦“ à¦¸à¦®à§ƒà¦¦à§à¦§ à¦¨à¦¤à§à¦¨ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¬à¦¿à¦¨à¦¿à¦°à§à¦®à¦¾à¦£à§‡ à¦—à§à¦£à¦—à¦¤ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦•à¦²à§à¦ª à¦¨à§‡à¦‡à¥¤ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦•à§‡ à¦¸à§à¦¨à¦¾à¦—à¦°à¦¿à¦• à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦—à§œà§‡ à¦¤à§à¦²à¦¤à§‡ à¦¹à¦¬à§‡à¥¤',
      fullSpeech: 'à¦à¦•à¦Ÿà¦¿ à¦¬à§ˆà¦·à¦®à§à¦¯à¦¹à§€à¦¨, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦“ à¦¸à¦®à§ƒà¦¦à§à¦§ à¦¨à¦¤à§à¦¨ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¬à¦¿à¦¨à¦¿à¦°à§à¦®à¦¾à¦£à§‡ à¦—à§à¦£à¦—à¦¤ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦•à¦²à§à¦ª à¦¨à§‡à¦‡à¥¤ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦•à§‡ à¦¸à§Ž, à¦¦à§‡à¦¶à¦ªà§à¦°à§‡à¦®à¦¿à¦• à¦“ à¦¦à¦•à§à¦· à¦¨à¦¾à¦—à¦°à¦¿à¦• à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¦° à¦²à¦•à§à¦·à§à¦¯à§‡ à¦¸à¦•à¦² à¦¶à¦¿à¦•à§à¦·à¦•, à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à¦•à§‡ à¦à¦•à§à¦¯à¦¬à¦¦à§à¦§à¦­à¦¾à¦¬à§‡ à¦•à¦¾à¦œ à¦•à¦°à¦¤à§‡ à¦¹à¦¬à§‡à¥¤',
      visible: true
    },
    nationalAnthemUrl: DEFAULT_NATIONAL_ANTHEM_URL,
    serviceCorners: DEFAULT_SERVICE_CORNERS,
    androidAppUrl: '',
    showTeachersSection: true,
    showTeacherPhone: false,
    teachersSectionTitle: 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿',
    teachersSectionSubtitle: 'à¦œà§à¦žà¦¾à¦¨, à¦®à§‚à¦²à§à¦¯à¦¬à§‹à¦§ à¦“ à¦¦à¦•à§à¦·à¦¤à¦¾à¦° à¦†à¦²à§‹à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦—à§œà¦¾à¦° à¦¨à¦¿à¦¬à§‡à¦¦à¦¿à¦¤à¦ªà§à¦°à¦¾à¦£ à¦•à¦¾à¦°à¦¿à¦—à¦°',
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
      title: 'à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•à§‡à¦° à¦¬à¦¾à¦£à§€',
      name: '',
      designation: 'à¦…à¦§à§à¦¯à¦•à§à¦· / à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•',
      photo: '',
      message: '',
      fullMessage: ''
    },
    president: {
      title: 'à¦¸à¦­à¦¾à¦ªà¦¤à¦¿à¦° à¦¬à¦¾à¦£à§€',
      name: '',
      designation: 'à¦¸à¦­à¦¾à¦ªà¦¤à¦¿, à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾ à¦ªà¦°à§à¦·à¦¦',
      photo: '',
      message: '',
      fullMessage: ''
    },
    about: {
      title: 'à¦à¦¤à¦¿à¦¹à§à¦¯ à¦“ à¦†à¦§à§à¦¨à¦¿à¦•à¦¤à¦¾à¦° à¦®à§‡à¦²à¦¬à¦¨à§à¦§à¦¨à§‡ à¦à¦• à¦†à¦¦à¦°à§à¦¶ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦ªà§€à¦ ',
      description: 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà¦Ÿà¦¿ à¦…à¦¤à§à¦° à¦…à¦žà§à¦šà¦²à§‡à¦° à¦…à¦¨à§à¦¯à¦¤à¦® à¦¸à§‡à¦°à¦¾ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦ªà§€à¦ ...',
      vision: 'à¦à¦•à¦Ÿà¦¿ à¦¸à§à¦¶à¦¿à¦•à§à¦·à¦¿à¦¤, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿à¦®à¦¨à¦¸à§à¦• à¦“ à¦¦à§‡à¦¶à¦ªà§à¦°à§‡à¦®à¦¿à¦• à¦†à¦—à¦¾à¦®à§€ à¦ªà§à¦°à¦œà¦¨à§à¦® à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¥¤',
      stats: [
        { label: 'à¦®à§‹à¦Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€', value: 'à§§à§¨à§¦à§¦+' },
        { label: 'à¦¦à¦•à§à¦· à¦¶à¦¿à¦•à§à¦·à¦•', value: 'à§ªà§«+' },
        { label: 'à¦¬à§‹à¦°à§à¦¡ à¦ªà¦¾à¦¸à§‡à¦° à¦¹à¦¾à¦°', value: 'à§§à§¦à§¦%' },
        { label: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦®', value: 'à§¨à§ª+' }
      ]
    },
    milestoneCounters: DEFAULT_STATS_COUNTERS,
    achieversTitle: 'ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Hall of Fame)',
    achievers: DEFAULT_ACHIEVERS,
    downloadsTitle: 'ðŸ“¥ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°',
    academicDownloads: DEFAULT_DOWNLOADS,
    clubsTitle: 'ðŸŽ¯ à¦¸à¦¹-à¦¶à¦¿à¦•à§à¦·à¦¾ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦“ à¦•à§à¦²à¦¾à¦¬ à¦¸à¦®à§‚à¦¹',
    clubs: DEFAULT_CLUBS,
    gallery: [
      { url: 'https://images.unsplash.com/photo-1577896851231-70ef18881754?w=800&auto=format&fit=crop', title: 'à¦¬à¦¾à¦°à§à¦·à¦¿à¦• à¦•à§à¦°à§€à§œà¦¾ à¦ªà§à¦°à¦¤à¦¿à¦¯à§‹à¦—à¦¿à¦¤à¦¾' },
      { url: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800&auto=format&fit=crop', title: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦® à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦®' },
      { url: 'https://images.unsplash.com/photo-1546410531-bb4caa6b424d?w=800&auto=format&fit=crop', title: 'à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨ à¦®à§‡à¦²à¦¾ à¦“ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨à§€' }
    ],
    showVideoGallery: false,
    videoGalleryTitle: 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“ à¦šà¦¿à¦¤à§à¦°',
    videoGallerySubtitle: 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¬à¦¿à¦­à¦¿à¦¨à§à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦®, à¦¸à¦¾à¦‚à¦¸à§à¦•à§ƒà¦¤à¦¿à¦• à¦…à¦¨à§à¦·à§à¦ à¦¾à¦¨ à¦“ à¦¸à§à¦®à§ƒà¦¤à¦¿à¦®à§Ÿ à¦®à§à¦¹à§‚à¦°à§à¦¤à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“à¦šà¦¿à¦¤à§à¦°',
    videoGallery: [
      { url: '', title: 'à¦¬à¦¾à¦°à§à¦·à¦¿à¦• à¦•à§à¦°à§€à§œà¦¾ à¦“ à¦¸à¦¾à¦‚à¦¸à§à¦•à§ƒà¦¤à¦¿à¦• à¦ªà§à¦°à¦¤à¦¿à¦¯à§‹à¦—à¦¿à¦¤à¦¾' },
      { url: '', title: 'à¦¡à¦¿à¦œà¦¿ã‚¿ãƒ« à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦® à¦“ à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨ à¦‰à§Žà¦¸à¦¬' },
      { url: '', title: 'à¦œà¦¾à¦¤à§€à¦¯à¦¼ à¦¦à¦¿à¦¬à¦¸ à¦“ à¦¬à¦¿à¦¦à¦¾à¦¯à¦¼ à¦¸à¦‚à¦¬à¦°à§à¦§à¦¨à¦¾ à¦…à¦¨à§à¦·à§à¦ à¦¾à¦¨' }
    ],
    footer: {
      footerBg: '#071026',
      footerTextColor: '#94a3b8',
      footerHeadingColor: '#ffffff',
      aboutText: 'à¦à¦•à¦Ÿà¦¿ à¦…à¦¨à¦¨à§à¦¯ à¦“ à¦†à¦§à§à¦¨à¦¿à¦• à¦¶à¦¿à¦•à§à¦·à¦¾à¦²à§Ÿ, à¦¯à§‡à¦–à¦¾à¦¨à§‡ à¦®à¦¾à¦¨à¦¸à¦®à§à¦®à¦¤ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦“ à¦¨à§ˆà¦¤à¦¿à¦•à¦¤à¦¾à¦° à¦®à§‡à¦²à¦¬à¦¨à§à¦§à¦¨ à¦˜à¦Ÿà§‡à¥¤',
      quickLinks: DEFAULT_QUICK_LINKS,
      usefulLinks: DEFAULT_USEFUL_LINKS,
      social: {
        facebook: '',
        youtube: '',
        whatsapp: '',
        twitter: ''
      },
      copyrightText: `Â© ${new Date().getFullYear()} à¦¸à¦•à¦² à¦¸à§à¦¬à¦¤à§à¦¬ à¦¸à¦‚à¦°à¦•à§à¦·à¦¿à¦¤à¥¤`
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
          headerBadgeLine1: webData.headerBadgeLine1 || 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
          headerBadgeLine2: webData.headerBadgeLine2 || 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ à¦“ à¦®à¦¾à¦‰à¦¶à¦¿ à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤',
          headerBadgeLine3: webData.headerBadgeLine3 || 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨',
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
          admissionSession: webData.admissionSession || 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·',
          admissionClosedTitle: webData.admissionClosedTitle || 'à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦¸à§à¦¥à¦—à¦¿à¦¤ à¦°à§Ÿà§‡à¦›à§‡',
          admissionClosedMessage: webData.admissionClosedMessage || 'à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·à§‡à¦° à¦­à¦°à§à¦¤à¦¿ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦¶à§à¦°à§ à¦¹à¦²à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨à§‡ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à¦® à¦ªà§‚à¦°à¦£ à¦•à¦°à¦¾ à¦¯à¦¾à¦¬à§‡à¥¤ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦œà¦°à§à¦°à¦¿ à¦¤à¦¥à§à¦¯à§‡à¦° à¦œà¦¨à§à¦¯ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ à¦…à¦«à¦¿à¦¸à§‡ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦•à¦°à¦¾à¦° à¦…à¦¥à¦¬à¦¾ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡ à¦²à¦•à§à¦·à§à¦¯ à¦°à¦¾à¦–à¦¾à¦° à¦…à¦¨à§à¦°à§‹à¦§ à¦•à¦°à¦¾ à¦¹à¦šà§à¦›à§‡à¥¤',
          chiefAdviser: {
            ...prev.chiefAdviser,
            cardTitle: webData.chiefAdviser?.cardTitle || webData.chiefAdviser?.title || prev.chiefAdviser?.cardTitle || 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
            name: webData.chiefAdviser?.name || prev.chiefAdviser?.name || 'à¦¡. à¦®à§à¦¹à¦¾à¦®à§à¦®à¦¦ à¦‡à¦‰à¦¨à§‚à¦¸',
            title: webData.chiefAdviser?.title || prev.chiefAdviser?.title || 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
            role: webData.chiefAdviser?.role || prev.chiefAdviser?.role || 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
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
            title: webData.principal?.title || 'à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•à§‡à¦° à¦¬à¦¾à¦£à§€',
            name: webData.principal?.name || globalData.principalBn || '',
            designation: webData.principal?.designation || 'à¦…à¦§à§à¦¯à¦•à§à¦· / à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•',
            photo: webData.principal?.photo || globalData.principalSign || '',
            message: webData.principal?.message || '',
            fullMessage: webData.principal?.fullMessage || ''
          },
          president: {
            ...prev.president,
            title: webData.president?.title || 'à¦¸à¦­à¦¾à¦ªà¦¤à¦¿à¦° à¦¬à¦¾à¦£à§€',
            name: webData.president?.name || '',
            designation: webData.president?.designation || 'à¦¸à¦­à¦¾à¦ªà¦¤à¦¿, à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾ à¦ªà¦°à§à¦·à¦¦',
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
          achieversTitle: webData.achieversTitle || 'ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Hall of Fame)',
          achievers: (Array.isArray(webData.achievers) && webData.achievers.length > 0)
            ? webData.achievers
            : DEFAULT_ACHIEVERS,
          downloadsTitle: webData.downloadsTitle || 'ðŸ“¥ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°',
          academicDownloads: (Array.isArray(webData.academicDownloads) && webData.academicDownloads.length > 0)
            ? webData.academicDownloads
            : (Array.isArray(webData.downloads) && webData.downloads.length > 0)
              ? webData.downloads
              : DEFAULT_DOWNLOADS,
          clubsTitle: webData.clubsTitle || 'ðŸŽ¯ à¦¸à¦¹-à¦¶à¦¿à¦•à§à¦·à¦¾ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦“ à¦•à§à¦²à¦¾à¦¬ à¦¸à¦®à§‚à¦¹',
          clubs: (Array.isArray(webData.clubs) && webData.clubs.length > 0)
            ? webData.clubs
            : DEFAULT_CLUBS,
          gallery: webData.gallery || prev.gallery,
          showVideoGallery: Boolean(webData.showVideoGallery),
          videoGalleryTitle: webData.videoGalleryTitle || prev.videoGalleryTitle || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“ à¦šà¦¿à¦¤à§à¦°',
          videoGallerySubtitle: webData.videoGallerySubtitle || prev.videoGallerySubtitle || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¬à¦¿à¦­à¦¿à¦¨à§à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦®, à¦¸à¦¾à¦‚à¦¸à§à¦•à§ƒà¦¤à¦¿à¦• à¦…à¦¨à§à¦·à§à¦ à¦¾à¦¨ à¦“ à¦¸à§à¦®à§ƒà¦¤à¦¿à¦®à§Ÿ à¦®à§à¦¹à§‚à¦°à§à¦¤à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“à¦šà¦¿à¦¤à§à¦°',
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
          teachersSectionTitle: webData.teachersSectionTitle || prev.teachersSectionTitle || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿',
          teachersSectionSubtitle: webData.teachersSectionSubtitle || prev.teachersSectionSubtitle || 'à¦œà§à¦žà¦¾à¦¨, à¦®à§‚à¦²à§à¦¯à¦¬à§‹à¦§ à¦“ à¦¦à¦•à§à¦·à¦¤à¦¾à¦° à¦†à¦²à§‹à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦—à§œà¦¾à¦° à¦¨à¦¿à¦¬à§‡à¦¦à¦¿à¦¤à¦ªà§à¦°à¦¾à¦£ à¦•à¦¾à¦°à¦¿à¦—à¦°',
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
      toast.success(`à¦†à¦¬à§‡à¦¦à¦¨à§‡à¦° à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¿à¦¤ à¦¹à§Ÿà§‡à¦›à§‡: ${newStatus === 'approved' ? 'à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤' : newStatus === 'rejected' ? 'à¦¬à¦¾à¦¤à¦¿à¦²' : 'à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨'}`);
    } catch (e) {
      console.error(e);
      toast.error('à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦¬à§à¦¯à¦°à§à¦¥ à¦¹à§Ÿà§‡à¦›à§‡à¥¤');
    }
  };

  const handleDeleteAdmission = async (appId) => {
    if (!window.confirm("à¦†à¦ªà¦¨à¦¿ à¦•à¦¿ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à¦à¦‡ à¦†à¦¬à§‡à¦¦à¦¨à¦Ÿà¦¿ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¤à§‡ à¦šà¦¾à¦¨?")) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'online_admissions', appId));
      setAdmissionsList(prev => prev.filter(item => item.id !== appId));
      if (selectedAdmission?.id === appId) setSelectedAdmission(null);
      toast.success('à¦†à¦¬à§‡à¦¦à¦¨ à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤');
    } catch (e) {
      console.error(e);
      toast.error('à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤');
    }
  };

  const handlePrintAdmissionSlip = (app) => {
    if (!app) return;
    const printWindow = window.open('', '_blank', 'width=880,height=960');
    if (!printWindow) {
      toast.error('à¦ªà¦ª-à¦†à¦ª à¦‰à¦‡à¦¨à§à¦¡à§‹ à¦¬à§à¦²à¦• à¦•à¦°à¦¾ à¦°à§Ÿà§‡à¦›à§‡à¥¤ à¦¬à§à¦°à¦¾à¦‰à¦œà¦¾à¦°à§‡ Pop-up allow à¦•à¦°à§à¦¨à¥¤');
      return;
    }

    const appliedDateStr = app.appliedAt
      ? (app.appliedAt.toDate ? app.appliedAt.toDate() : new Date(app.appliedAt)).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })
      : (app.createdAt ? new Date(app.createdAt).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }) : 'à¦†à¦œ');

    const html = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8">
        <title>à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦¸à§à¦¬à§€à¦•à§ƒà¦¤à¦¿à¦ªà¦¤à§à¦° - ${app.trackingId || 'Application'}</title>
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
            <h1 class="school-name">${cmsData.schoolNameBn || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦®'}</h1>
            <div class="school-sub">${cmsData.schoolNameEn || ''}</div>
            <div class="school-contact">
              ${cmsData.eiin ? `EIIN: ${cmsData.eiin} | ` : ''}
              ${cmsData.topAddress || ''} | à¦«à§‹à¦¨: ${cmsData.topPhone || ''}
            </div>
          </div>

          <div style="text-align: center;">
            <span class="slip-badge">à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à¦® / à¦¸à§à¦¬à§€à¦•à§ƒà¦¤à¦¿à¦ªà¦¤à§à¦°</span>
          </div>

          <div class="tracking-box">
            <div>
              <strong>à¦†à¦¬à§‡à¦¦à¦¨ à¦Ÿà§à¦°à§à¦¯à¦¾à¦•à¦¿à¦‚ à¦¨à¦®à§à¦¬à¦°:</strong>
              <div class="tracking-id">${app.trackingId || 'N/A'}</div>
            </div>
            <div style="text-align: right;">
              <div><strong>à¦†à¦¬à§‡à¦¦à¦¨à§‡à¦° à¦¤à¦¾à¦°à¦¿à¦–:</strong> ${appliedDateStr}</div>
              <div><strong>à¦†à¦¬à§‡à¦¦à¦¨à§‡à¦° à¦…à¦¬à¦¸à§à¦¥à¦¾:</strong> ${app.status === 'approved' ? 'à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤' : app.status === 'rejected' ? 'à¦¬à¦¾à¦¤à¦¿à¦²' : 'à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨ (Pending)'}</div>
            </div>
          </div>

          <table>
            <tr>
              <th>à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦¨à¦¾à¦® (à¦¬à¦¾à¦‚à¦²à¦¾)</th>
              <td><strong>${app.studentNameBn || ''}</strong></td>
            </tr>
            <tr>
              <th>à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦¨à¦¾à¦® (à¦‡à¦‚à¦°à§‡à¦œà¦¿)</th>
              <td>${app.studentNameEn || 'â€”'}</td>
            </tr>
            <tr>
              <th>à¦­à¦°à§à¦¤à¦¿ à¦‡à¦šà§à¦›à§à¦• à¦¶à§à¦°à§‡à¦£à¦¿</th>
              <td><strong style="color: #0f766e;">${app.desiredClass || ''}</strong></td>
            </tr>
            <tr>
              <th>à¦²à¦¿à¦™à§à¦—</th>
              <td>${app.gender || ''}</td>
            </tr>
            <tr>
              <th>à¦ªà¦¿à¦¤à¦¾à¦° à¦¨à¦¾à¦®</th>
              <td>${app.fatherName || 'â€”'}</td>
            </tr>
            <tr>
              <th>à¦®à¦¾à¦¤à¦¾à¦° à¦¨à¦¾à¦®</th>
              <td>${app.motherName || 'â€”'}</td>
            </tr>
            <tr>
              <th>à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦°</th>
              <td><strong>${app.mobile || ''}</strong></td>
            </tr>
            <tr>
              <th>à¦¬à¦¿à¦•à¦²à§à¦ª / à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦• à¦®à§‹à¦¬à¦¾à¦‡à¦²</th>
              <td>${app.guardianMobile || 'â€”'}</td>
            </tr>
            <tr>
              <th>à¦ à¦¿à¦•à¦¾à¦¨à¦¾</th>
              <td>${app.address || 'â€”'}</td>
            </tr>
            <tr>
              <th>à¦ªà§‚à¦°à§à¦¬à¦¬à¦°à§à¦¤à§€ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦®</th>
              <td>${app.previousSchool || 'â€”'}</td>
            </tr>
          </table>

          <div class="instructions">
            <strong>à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾:</strong> à¦à¦‡ à¦¸à§à¦¬à§€à¦•à§ƒà¦¤à¦¿à¦ªà¦¤à§à¦°à¦Ÿà¦¿ à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦•à¦°à§‡ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨à¥¤ à¦­à¦°à§à¦¤à¦¿ à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦«à¦²à¦¾à¦«à¦², à¦®à§Œà¦–à¦¿à¦• à¦¸à¦¾à¦•à§à¦·à¦¾à§Žà¦•à¦¾à¦° à¦“ à¦šà§‚à§œà¦¾à¦¨à§à¦¤ à¦­à¦°à§à¦¤à¦¿à¦° à¦¸à¦®à§Ÿ à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦•à¦¾à¦—à¦œà¦ªà¦¤à§à¦°à¦¸à¦¹ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡ à¦‰à¦ªà¦¸à§à¦¥à¦¿à¦¤ à¦¹à¦¤à§‡ à¦¹à¦¬à§‡à¥¤
          </div>

          <div class="sig-row">
            <div class="sig-block">
              à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à§‡à¦° à¦¸à§à¦¬à¦¾à¦•à§à¦·à¦°
            </div>
            <div class="sig-block">
              à¦­à¦°à§à¦¤à¦¿ à¦•à¦®à¦¿à¦Ÿà¦¿à¦° à¦…à¦¨à§à¦®à§‹à¦¦à¦¨
            </div>
            <div class="sig-block">
              à¦…à¦§à§à¦¯à¦•à§à¦· / à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•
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
        toast.success('à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦¸à¦«à¦² à¦¹à§Ÿà§‡à¦›à§‡!');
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
            gallery: [...prev.gallery, { url: res.url, title: 'à¦¨à¦¤à§à¦¨ à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸ à¦›à¦¬à¦¿' }]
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
        toast.error(res.error || 'à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦¬à§à¦¯à¦°à§à¦¥ à¦¹à§Ÿà§‡à¦›à§‡à¥¤');
      }
    } catch (err) {
      console.error("Upload error:", err);
      toast.error('à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¦à§‡à¦–à¦¾ à¦¦à¦¿à§Ÿà§‡à¦›à§‡à¥¤');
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
      toast.error('à¦¸à§à¦•à§à¦² à¦†à¦‡à¦¡à¦¿ à¦¸à¦¨à¦¾à¦•à§à¦¤ à¦•à¦°à¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤ à¦…à¦¨à§à¦—à§à¦°à¦¹ à¦•à¦°à§‡ à¦ªà§à¦¨à¦°à¦¾à§Ÿ à¦²à¦—à¦‡à¦¨ à¦•à¦°à§à¦¨à¥¤');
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
        headerBadgeLine1: cmsData.headerBadgeLine1 || 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
        headerBadgeLine2: cmsData.headerBadgeLine2 || 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ à¦“ à¦®à¦¾à¦‰à¦¶à¦¿ à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤',
        headerBadgeLine3: cmsData.headerBadgeLine3 || 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨',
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
        teachersSectionTitle: cmsData.teachersSectionTitle || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿',
        teachersSectionSubtitle: cmsData.teachersSectionSubtitle || 'à¦œà§à¦žà¦¾à¦¨, à¦®à§‚à¦²à§à¦¯à¦¬à§‹à¦§ à¦“ à¦¦à¦•à§à¦·à¦¤à¦¾à¦° à¦†à¦²à§‹à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦—à§œà¦¾à¦° à¦¨à¦¿à¦¬à§‡à¦¦à¦¿à¦¤à¦ªà§à¦°à¦¾à¦£ à¦•à¦¾à¦°à¦¿à¦—à¦°',
        teachersDisplayFilter: cmsData.teachersDisplayFilter || 'all',
        teachersPerPage: Number(cmsData.teachersPerPage) || 8,
        showVideoGallery: Boolean(cmsData.showVideoGallery),
        videoGalleryTitle: cmsData.videoGalleryTitle || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“ à¦šà¦¿à¦¤à§à¦°',
        videoGallerySubtitle: cmsData.videoGallerySubtitle || '',
        videoGallery: (cmsData.videoGallery || []).map(v => ({
          url: (v.url || '').trim(),
          title: (v.title || '').trim()
        })),
        milestoneCounters: (cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS).map(c => ({
          id: c.id || '',
          icon: c.icon || 'ðŸŽ“',
          value: c.value || '',
          label: c.label || '',
          desc: c.desc || ''
        })),
        achieversTitle: cmsData.achieversTitle || 'ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Hall of Fame)',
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
        downloadsTitle: cmsData.downloadsTitle || 'ðŸ“¥ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°',
        academicDownloads: (cmsData.academicDownloads || DEFAULT_DOWNLOADS).map(d => ({
          id: d.id || `dl_${Date.now()}`,
          title: d.title || '',
          category: d.category || 'Syllabus',
          fileUrl: d.fileUrl || '',
          date: d.date || '',
          fileSize: d.fileSize || ''
        })),
        clubsTitle: cmsData.clubsTitle || 'ðŸŽ¯ à¦¸à¦¹-à¦¶à¦¿à¦•à§à¦·à¦¾ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦“ à¦•à§à¦²à¦¾à¦¬ à¦¸à¦®à§‚à¦¹',
        clubs: (cmsData.clubs || DEFAULT_CLUBS).map(cl => ({
          id: cl.id || `club_${Date.now()}`,
          name: cl.name || '',
          category: cl.category || 'Scouts',
          icon: cl.icon || 'ðŸ…',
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

      toast.success('à¦“à¦¯à¦¼à§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦¸à¦‚à¦°à¦•à§à¦·à¦¿à¦¤ à¦¹à¦¯à¦¼à§‡à¦›à§‡!');
    } catch (err) {
      console.error("Error saving CMS data:", err);
      toast.error('à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¦à§‡à¦–à¦¾ à¦¦à¦¿à§Ÿà§‡à¦›à§‡: ' + (err.message || 'à¦…à¦¨à¦¾à¦•à¦¾à¦™à§à¦•à§à¦·à¦¿à¦¤ à¦¤à§à¦°à§à¦Ÿà¦¿'));
    } finally {
      setSaving(false);
    }
  };

  // Custom Page Management Helpers (Strict 15-page limit)
  const MAX_CUSTOM_PAGES = 15;

  const handleOpenCreatePage = () => {
    if ((cmsData.customPages?.length || 0) >= MAX_CUSTOM_PAGES) {
      toast.error('à¦¸à¦°à§à¦¬à§‹à¦šà§à¦š à§§à§«à¦Ÿà¦¿à¦° à¦¬à§‡à¦¶à¦¿ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¯à§‹à¦— à¦•à¦°à¦¾ à¦¸à¦®à§à¦­à¦¬ à¦¨à§Ÿà¥¤ à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à¦¤à§‡ à¦ªà§‚à¦°à§à¦¬à§‡à¦° à¦•à§‹à¦¨à§‹ à¦ªà§‡à¦œ à¦®à§à¦›à§à¦¨à¥¤');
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
    toast.success('à¦•à§‹à¦¡ à¦¸à§à¦¨snippet à¦¯à§‹à¦— à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
  };

  const handleSaveCustomPage = async () => {
    if (!customPageForm.title.trim()) {
      toast.error('à¦ªà§‡à¦œà§‡à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title) à¦²à¦¿à¦–à§à¦¨à¥¤');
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
      toast.error(`'${cleanSlug}' à¦¸à§à¦²à¦¾à¦—à¦Ÿà¦¿ à¦‡à¦¤à§‹à¦®à¦§à§à¦¯à§‡ à¦…à¦¨à§à¦¯ à¦ªà§‡à¦œà§‡ à¦¬à§à¦¯à¦¬à¦¹à§ƒà¦¤ à¦¹à§Ÿà§‡à¦›à§‡à¥¤ à¦­à¦¿à¦¨à§à¦¨ à¦¸à§à¦²à¦¾à¦— à¦¦à¦¿à¦¨à¥¤`);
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
        toast.error(`à¦¸à¦°à§à¦¬à§‹à¦šà§à¦š ${MAX_CUSTOM_PAGES}à¦Ÿà¦¿à¦° à¦¬à§‡à¦¶à¦¿ à¦ªà§‡à¦œ à¦¯à§‹à¦— à¦•à¦°à¦¾ à¦¯à¦¾à¦¬à§‡ à¦¨à¦¾à¥¤`);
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

      toast.success(editingCustomPage ? 'âœ… à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦•à§à¦²à¦¾à¦‰à¦¡à§‡ à¦†à¦ªà¦¡à§‡à¦Ÿ à¦¹à§Ÿà§‡à¦›à§‡!' : 'âœ… à¦¨à¦¤à§à¦¨ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¸à¦«à¦²à¦­à¦¾à¦¬à§‡ à¦•à§à¦²à¦¾à¦‰à¦¡à§‡ à¦¸à¦‚à¦°à¦•à§à¦·à¦¿à¦¤ à¦¹à§Ÿà§‡à¦›à§‡!');
      setCustomPageModalOpen(false);
    } catch (err) {
      console.error("Direct save custom page error:", err);
      toast.error('à¦•à§à¦²à¦¾à¦‰à¦¡à§‡ à¦¸à§‡à¦­ à¦•à¦°à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤ à¦¨à¦¿à¦šà§‡ "à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨" à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨à¥¤');
      setCustomPageModalOpen(false);
    } finally {
      setSavingCustomPage(false);
    }
  };

  const handleDeleteCustomPage = async (pageId) => {
    if (!window.confirm('à¦†à¦ªà¦¨à¦¿ à¦•à¦¿ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤à¦­à¦¾à¦¬à§‡ à¦à¦‡ à¦ªà§‡à¦œà¦Ÿà¦¿ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¤à§‡ à¦šà¦¾à¦¨?')) return;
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
      toast.success('âœ… à¦ªà§‡à¦œà¦Ÿà¦¿ à¦¸à§à¦¥à¦¾à§Ÿà§€à¦­à¦¾à¦¬à§‡ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
    } catch (err) {
      console.error("Direct delete custom page error:", err);
      toast.error('à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¾à¦° à¦ªà¦° à¦•à§à¦²à¦¾à¦‰à¦¡à§‡ à¦†à¦ªà¦¡à§‡à¦Ÿ à¦•à¦°à¦¤à§‡ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤');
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
    toast.success('ðŸ“‹ à¦ªà§‡à¦œà§‡à¦° à¦ªà§‚à¦°à§à¦£à¦¾à¦™à§à¦— à¦²à¦¿à¦‚à¦• à¦•à¦ªà¦¿ à¦¹à§Ÿà§‡à¦›à§‡!');
  };

  const handleAddPageToMenu = (page) => {
    const pageUrl = `/page/${page.slug}`;
    const choice = window.prompt(`'${page.title}' à¦ªà§‡à¦œà¦Ÿà¦¿ à¦•à§‹à¦¨ à¦®à§‚à¦² à¦®à§‡à¦¨à§à¦° à¦…à¦§à§€à¦¨à§‡ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¯à§à¦•à§à¦¤ à¦•à¦°à¦¤à§‡ à¦šà¦¾à¦¨?\n\nâ€¢ à¦¨à¦¤à§à¦¨ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦®à§‡à¦¨à§ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¯à§à¦•à§à¦¤ à¦•à¦°à¦¤à§‡ à¦²à¦¿à¦–à§à¦¨: new\nâ€¢ à¦…à¦¥à¦¬à¦¾ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦®à§‡à¦¨à§à¦° à¦¨à¦®à§à¦¬à¦° à¦²à¦¿à¦–à§à¦¨ (à§§ à¦¥à§‡à¦•à§‡ ${cmsData.header.menuItems?.length || 0}):`, 'new');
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
      toast.success(`'${page.title}' à¦¨à¦¤à§à¦¨ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦®à§‡à¦¨à§ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¯à§à¦•à§à¦¤ à¦¹à§Ÿà§‡à¦›à§‡! à¦¸à§‡à¦­ à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨à¥¤`);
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
        toast.success(`'${page.title}' à¦ªà§‡à¦œà¦Ÿà¦¿ '${target.title}' à¦®à§‡à¦¨à§à¦° à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¯à§à¦•à§à¦¤ à¦¹à§Ÿà§‡à¦›à§‡! à¦¸à§‡à¦­ à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨à¥¤`);
      } else {
        toast.error('à¦¸à¦ à¦¿à¦• à¦®à§‡à¦¨à§ à¦¨à¦®à§à¦¬à¦° à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤');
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
          tag: 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾',
          title: 'à¦¨à¦¤à§à¦¨ à¦¦à¦¿à¦—à¦¨à§à¦¤à§‡à¦° à¦‰à¦¨à§à¦®à§‹à¦šà¦¨',
          highlight: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦®',
          subtitle: 'à¦†à¦§à§à¦¨à¦¿à¦• à¦¸à§à¦¯à§‹à¦—-à¦¸à§à¦¬à¦¿à¦§à¦¾ à¦¸à¦®à§à¦¬à¦²à¦¿à¦¤ à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸à§‡ à¦†à¦ªà¦¨à¦¾à¦° à¦¸à¦¨à§à¦¤à¦¾à¦¨ à¦—à§œà§‡ à¦‰à¦ à¦¬à§‡ à¦‰à¦œà§à¦œà§à¦¬à¦² à¦­à¦¬à¦¿à¦·à§à¦¯à¦¤à§‡à¦° à¦ªà§à¦°à¦¤à§à¦¯à§Ÿà§‡à¥¤',
          specs: [
            { value: 'à§§à§¦à§¦à§¦+', label: 'à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€' },
            { value: 'à§ªà§¦+', label: 'à¦¶à¦¿à¦•à§à¦·à¦•' },
            { value: 'à§§à§¦à§¦%', label: 'à¦¸à¦¾à¦«à¦²à§à¦¯' },
            { value: 'à§¨à§¦+', label: 'à¦²à§à¦¯à¦¾à¦¬' }
          ],
          pills: ['à¦®à¦¾à¦²à§à¦Ÿà¦¿à¦®à¦¿à¦¡à¦¿à§Ÿà¦¾ à¦•à§à¦²à¦¾à¦¸à¦°à§à¦®', 'à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦²à§à¦¯à¦¾à¦¬'],
          btn1Text: 'à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ â†—',
          btn1Link: '#admission',
          btn2Text: 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡',
          btn2Link: '#notices',
          deviceStat1Val: 'à¦¸à§à¦®à¦¾à¦°à§à¦Ÿ',
          deviceStat1Lbl: 'à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸',
          deviceStat2Val: 'à§§à§¦à§¦%',
          deviceStat2Lbl: 'à¦¸à¦¾à¦«à¦²à§à¦¯'
        }
      ]
    }));
  };

  const handleDeleteSlide = (idx) => {
    if (cmsData.slides.length <= 1) {
      toast.error('à¦•à¦®à¦ªà¦•à§à¦·à§‡ à§§à¦Ÿà¦¿ à¦¸à§à¦²à¦¾à¦‡à¦¡ à¦¥à¦¾à¦•à¦¤à§‡ à¦¹à¦¬à§‡à¥¤');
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
        à¦¤à¦¥à§à¦¯ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* â•â•â•â•â•â•â•â• HEADER BAR â•â•â•â•â•â•â•â• */}
      <div className={styles.headerCard}>
        <div>
          <h1 className={styles.headerTitle}>
            <MdLanguage style={{ fontSize: '28px' }} />
            à¦“à¦¯à¦¼à§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¨à¦¿à¦¯à¦¼à¦¨à§à¦¤à§à¦°à¦£ à¦“ CMS à¦®à§à¦¯à¦¾à¦¨à§‡à¦œà¦¾à¦°
          </h1>
          <p className={styles.headerSubtitle}>
            à¦†à¦ªà¦¨à¦¾à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à¦¯à¦¼à§‡à¦° à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦“à¦¯à¦¼à§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¸à§à¦²à¦¾à¦‡à¦¡à¦¾à¦°, à¦¬à¦¾à¦£à§€, à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿, à¦›à¦¬à¦¿ à¦“ à¦«à§à¦Ÿà¦¾à¦° à¦¤à¦¥à§à¦¯ à¦à¦–à¦¾à¦¨ à¦¥à§‡à¦•à§‡ à¦¸à¦¹à¦œà§‡ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨à¥¤
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          {isSuperAdmin && availableSchools.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>ðŸ« à¦¸à§à¦•à§à¦² à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨:</span>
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
            <MdOpenInNew /> à¦²à¦¾à¦‡à¦­ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¦à§‡à¦–à§à¦¨
          </a>

          <button 
            className={styles.saveBtnTop}
            onClick={handleSaveAll}
            disabled={saving}
          >
            <MdSave /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
          </button>
        </div>
      </div>

      {/* â•â•â•â•â•â•â•â• NAVIGATION TABS â•â•â•â•â•â•â•â• */}
      <div className={styles.tabsNav}>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'theme' ? styles.active : ''}`}
          onClick={() => setActiveTab('theme')}
        >
          <MdPalette /> à¦¥à¦¿à¦® à¦“ à¦²à§‡à¦†à¦‰à¦Ÿ (Theme Layout)
        </button>
        <button 
          className={`${styles.tabBtn} ${(activeTab === 'header' || activeTab === 'general') ? styles.active : ''}`}
          onClick={() => setActiveTab('header')}
        >
          <MdInfo /> à¦¹à§‡à¦¡à¦¾à¦° à¦“ à¦®à§‡à¦¨à§ à¦¸à§‡à¦Ÿà¦¿à¦‚
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'pages' ? styles.active : ''}`}
          onClick={() => setActiveTab('pages')}
        >
          <MdArticle /> ðŸ“„ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ ({cmsData.customPages?.length || 0}/à§§à§«)
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'slider' ? styles.active : ''}`}
          onClick={() => setActiveTab('slider')}
        >
          <MdViewCarousel /> à¦¹à¦¿à¦°à§‹ à¦¸à§à¦²à¦¾à¦‡à¦¡à¦¾à¦°
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'messages' ? styles.active : ''}`}
          onClick={() => setActiveTab('messages')}
        >
          <MdMessage /> à¦¬à¦¾à¦£à§€ à¦“ à¦¬à¦¾à¦°à§à¦¤à¦¾
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'corners' ? styles.active : ''}`}
          onClick={() => setActiveTab('corners')}
        >
          <MdAssignmentTurnedIn /> ðŸ›ï¸ à¦¸à§‡à¦¬à¦¾ à¦•à¦°à§à¦¨à¦¾à¦° ({cmsData.serviceCorners?.length || 6})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'about' ? styles.active : ''}`}
          onClick={() => setActiveTab('about')}
        >
          <MdSchool /> à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦“ à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'gallery' ? styles.active : ''}`}
          onClick={() => setActiveTab('gallery')}
        >
          <MdPhotoLibrary /> à¦«à¦Ÿà§‹ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'teachers' ? styles.active : ''}`}
          onClick={() => setActiveTab('teachers')}
        >
          <MdGroups /> ðŸ‘¨â€ðŸ« à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¸à§à¦Ÿà¦¾à¦«
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'achievers' ? styles.active : ''}`}
          onClick={() => setActiveTab('achievers')}
        >
          <FaTrophy /> ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ ({cmsData.achievers?.length || 0})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'downloads' ? styles.active : ''}`}
          onClick={() => setActiveTab('downloads')}
        >
          <MdFileDownload /> ðŸ“¥ à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦° ({cmsData.academicDownloads?.length || 0})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'footer' ? styles.active : ''}`}
          onClick={() => setActiveTab('footer')}
        >
          <MdLink /> à¦«à§à¦Ÿà¦¾à¦° à¦¸à§‡à¦Ÿà¦¿à¦‚
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'admission' ? styles.active : ''}`}
          onClick={() => setActiveTab('admission')}
        >
          <MdAssignmentTurnedIn /> à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ ({admissionsList.length})
        </button>
        <button 
          className={`${styles.tabBtn} ${activeTab === 'seo' ? styles.active : ''}`}
          onClick={() => setActiveTab('seo')}
        >
          <MdSearch /> ðŸ” à¦à¦¸à¦‡à¦“ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ (SEO)
        </button>
      </div>

      {/* â•â•â•â•â•â•â•â• TAB CONTENT â•â•â•â•â•â•â•â• */}
      <div className={styles.contentCard}>
        {/* â”€â”€ TAB 0: THEME & LAYOUT SELECTION â”€â”€ */}
        {activeTab === 'theme' && (
          <div>
            <h2 className={styles.sectionHeading}>à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¥à¦¿à¦® à¦“ à¦²à§‡à¦†à¦‰à¦Ÿ (Official Govt Theme)</h2>
            <p className={styles.subCardDesc} style={{ marginBottom: '20px' }}>
              à¦†à¦ªà¦¨à¦¾à¦° à¦¶à¦¿à¦•à§à¦·à¦¾ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà¦Ÿà¦¿ à¦¸à§à¦¥à¦¾à§Ÿà§€à¦­à¦¾à¦¬à§‡ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦œà¦¾à¦¤à§€à§Ÿ à¦¤à¦¥à§à¦¯ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦¨à§à¦¡à¦¾à¦°à§à¦¡ (BD Govt Standard Portal) à¦…à¦¨à§à¦¯à¦¾à§Ÿà§€ à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¿à¦¤ à¦¹à¦šà§à¦›à§‡à¥¤ à¦¸à¦¿à¦¸à§à¦Ÿà§‡à¦®à§‡à¦° à¦†à¦§à§à¦¨à¦¿à¦• à¦¥à¦¿à¦® à¦…à¦ªà¦¶à¦¨ à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£à¦­à¦¾à¦¬à§‡ à¦…à¦ªà¦¸à¦¾à¦°à¦£ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤
            </p>

            <div style={{ maxWidth: '820px' }}>
              {/* Theme: Bangladesh Govt Standard Web Portal */}
              <div 
                className={`${styles.themeCard} ${styles.themeCardActive}`}
                style={{ borderColor: '#006a4e', boxShadow: '0 4px 20px rgba(0, 106, 78, 0.12)' }}
              >
                <div className={styles.themeCardHeader}>
                  <div>
                    <h3 className={styles.themeTitle} style={{ color: '#006a4e' }}>ðŸ›ï¸ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¥à¦¿à¦® (BD Govt Standard Portal)</h3>
                    <p className={styles.themeDesc}>à¦œà¦¾à¦¤à§€à§Ÿ à¦¤à¦¥à§à¦¯ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦¨à§à¦¡à¦¾à¦°à§à¦¡ à¦…à¦¨à§à¦¯à¦¾à§Ÿà§€ à¦¸à¦¬à§à¦œ à¦“ à¦²à¦¾à¦² à¦¥à¦¿à¦®, à¦¸à¦¿à¦•à§à¦¸-à¦•à¦°à§à¦¨à¦¾à¦° à¦—à§à¦°à¦¿à¦¡, à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾à¦° à¦¬à¦¾à¦£à§€ à¦“ à¦œà¦°à§à¦°à¦¿ à¦¹à¦Ÿà¦²à¦¾à¦‡à¦¨à¦¸à¦¹ à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦²à§à¦•à¥¤ à¦à¦Ÿà¦¿ à¦¸à¦¿à¦¸à§à¦Ÿà§‡à¦®à§‡à¦° à¦à¦•à¦®à¦¾à¦¤à§à¦° à¦“ à¦¸à§à¦¥à¦¾à§Ÿà§€ à¦¥à¦¿à¦®à¥¤</p>
                  </div>
                  <span className={styles.themeActiveBadge} style={{ background: '#006a4e' }}>âœ“ à¦¸à¦¿à¦¸à§à¦Ÿà§‡à¦®à§‡à¦° à¦à¦•à¦®à¦¾à¦¤à§à¦° à¦“ à¦¸à§à¦¥à¦¾à§Ÿà§€ à¦¥à¦¿à¦®</span>
                </div>

                <div 
                  className={styles.themePreviewFrame}
                  style={{ background: '#ffffff', color: '#1e293b', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderTop: '4px solid #006a4e', borderRadius: '8px' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: '#006a4e', color: '#fff', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>ðŸ›ï¸</div>
                      <strong style={{ fontSize: '14px', color: '#006a4e' }}>{cmsData.schoolNameBn || 'à¦†à¦²-à¦¹à§à¦¦à¦¾ à¦‡à¦¸à¦²à¦¾à¦®à¦¿à¦• à¦•à¦¿à¦¡à¦¸ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿'}</strong>
                    </div>
                    <span style={{ fontSize: '10.5px', background: '#fef08a', color: '#713f12', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°</span>
                  </div>
                  <div style={{ background: '#006a4e', color: '#fff', padding: '6px 10px', fontSize: '12px', display: 'flex', justifyContent: 'space-between', borderRadius: '4px', margin: '10px 0' }}>
                    <span>ðŸ  à¦ªà§à¦°à¦šà§à¦›à¦¦ | à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ | à¦¨à§‹à¦Ÿà¦¿à¦¶ | à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• | à¦«à¦²à¦¾à¦«à¦²</span>
                    <span style={{ background: '#da291c', padding: '2px 8px', borderRadius: '3px', fontWeight: 600 }}>à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦² à¦²à¦—à¦‡à¦¨</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                    <span style={{ fontSize: '10px', background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>ðŸ§‘â€ðŸŽ“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦•à¦°à§à¦¨à¦¾à¦°</span>
                    <span style={{ fontSize: '10px', background: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>ðŸ‘¨â€ðŸ« à¦¶à¦¿à¦•à§à¦·à¦• à¦•à¦°à§à¦¨à¦¾à¦°</span>
                    <span style={{ fontSize: '10px', background: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca', padding: '4px 6px', borderRadius: '4px', textAlign: 'center', fontWeight: 600 }}>ðŸš¨ à§©à§©à§©/à§¯à§¯à§¯ à¦¹à¦Ÿà¦²à¦¾à¦‡à¦¨</span>
                  </div>
                </div>

                <ul className={styles.themeFeatures}>
                  <li className={styles.themeFeatureItem}>âœ“ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦œà¦¾à¦¤à§€à§Ÿ à¦¤à¦¥à§à¦¯ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¸à§à¦Ÿà§à¦¯à¦¾à¦¨à§à¦¡à¦¾à¦°à§à¦¡ (National Web Portal) à¦…à¦¨à§à¦¯à¦¾à§Ÿà§€ à¦¨à¦¿à¦°à§à¦®à¦¿à¦¤</li>
                  <li className={styles.themeFeatureItem}>âœ“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€, à¦¶à¦¿à¦•à§à¦·à¦•, à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡, à¦†à¦‡à¦¨ à¦“ à¦•à¦°à§à¦®à¦¸à¦®à§à¦ªà¦¾à¦¦à¦¨à¦¸à¦¹ à¦¸à¦¿à¦•à§à¦¸-à¦•à¦°à§à¦¨à¦¾à¦° à¦—à§à¦°à¦¿à¦¡ à¦¬à¦•à§à¦¸</li>
                  <li className={styles.themeFeatureItem}>âœ“ à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾, à¦¸à¦­à¦¾à¦ªà¦¤à¦¿ à¦“ à¦…à¦§à§à¦¯à¦•à§à¦·à§‡à¦° à¦ªà§à¦°à¦¤à¦¿à¦•à§ƒà¦¤à¦¿ à¦“ à¦¬à¦¾à¦£à§€ à¦¸à§‡à¦•à¦¶à¦¨</li>
                  <li className={styles.themeFeatureItem}>âœ“ à§©à§©à§©, à§¯à§¯à§¯, à§§à§¦à§¯, à§§à§¦à§¬ à¦¸à¦¹ à¦¸à¦•à¦² à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦œà¦°à§à¦°à¦¿ à¦¸à§‡à¦¬à¦¾ à¦¹à¦Ÿà¦²à¦¾à¦‡à¦¨ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨</li>
                  <li className={styles.themeFeatureItem}>âœ“ à¦œà¦¾à¦¤à§€à§Ÿ à¦¸à¦‚à¦—à§€à¦¤ (à¦†à¦®à¦¾à¦° à¦¸à§‹à¦¨à¦¾à¦° à¦¬à¦¾à¦‚à¦²à¦¾) à¦…à¦¡à¦¿à¦“ à¦ªà§à¦²à§‡à§Ÿà¦¾à¦° à¦“ à¦ªà§à¦°à¦œà§à¦žà¦¾à¦ªà¦¨ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨</li>
                </ul>

                <div className={styles.themeCardFooter}>
                  <span style={{ fontSize: '13px', color: '#006a4e', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    âœ“ à¦¸à§à¦¥à¦¾à§Ÿà§€à¦­à¦¾à¦¬à§‡ à¦¸à¦•à§à¦°à¦¿à§Ÿ
                  </span>

                  <a 
                    href={publicWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.previewBtn}
                    style={{ padding: '8px 16px', fontSize: '13px', borderColor: '#006a4e', color: '#006a4e' }}
                  >
                    <MdOpenInNew /> à¦²à¦¾à¦‡à¦­ à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¦à§‡à¦–à§à¦¨
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB 1: HEADER & MENU SETTINGS â”€â”€ */}
        {(activeTab === 'header' || activeTab === 'general') && (
          <div>
            <h2 className={styles.sectionHeading}>à¦¹à§‡à¦¡à¦¾à¦°, à¦Ÿà¦ªà¦¬à¦¾à¦° à¦“ à¦®à§‡à¦¨à§ à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨</h2>
            
            {/* SubCard 1: Branding & Identity */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdSchool /> à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦“ à¦¬à§à¦°à§à¦¯à¦¾à¦¨à§à¦¡à¦¿à¦‚</h3>
                  <p className={styles.subCardDesc}>à¦²à§‹à¦—à§‹, à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦®, à¦¸à§à¦²à§‹à¦—à¦¾à¦¨ à¦“ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦¨à¦®à§à¦¬à¦° à¦¨à¦¿à¦°à§à¦§à¦¾à¦°à¦£ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                {/* Logo Upload Box */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦²à§‹à¦—à§‹ (Header & Circular Logo)</label>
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
                        <MdCloudUpload /> {uploadingField === 'logoUrl' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦¨à¦¤à§à¦¨ à¦²à§‹à¦—à§‹ à¦†à¦ªà¦²à§‹à¦¡'}
                        <input 
                          type="file" 
                          accept="image/*" 
                          style={{ display: 'none' }}
                          onChange={e => handleImageUpload(e, 'logoUrl')}
                        />
                      </label>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦²à§‹à¦—à§‹à¦Ÿà¦¿ à¦—à§‹à¦² à¦«à§à¦°à§‡à¦®à§‡à¦° à¦­à§‡à¦¤à¦° à¦šà¦®à§Žà¦•à¦¾à¦°à¦­à¦¾à¦¬à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤</div>
                    </div>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦® (à¦¬à¦¾à¦‚à¦²à¦¾à¦¯à¦¼) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.schoolNameBn}
                    onChange={e => setCmsData({ ...cmsData, schoolNameBn: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦® (à¦‡à¦‚à¦°à§‡à¦œà¦¿à¦¤à§‡)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.schoolNameEn}
                    onChange={e => setCmsData({ ...cmsData, schoolNameEn: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦¡à§‹à¦®à§‡à¦‡à¦¨ (Custom Domain)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="e.g., faruknagarschool.edu.bd"
                    value={cmsData.customDomain || ''}
                    onChange={e => setCmsData({ ...cmsData, customDomain: e.target.value })}
                  />
                  <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                    {cmsData.customDomain ? (
                      <span style={{ color: '#0d9488', fontWeight: 600 }}>ðŸŒ à¦²à¦¾à¦‡à¦­ à¦²à¦¿à¦‚à¦•: https://{cmsData.customDomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '')}</span>
                    ) : (
                      <span>à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦¡à§‹à¦®à§‡à¦‡à¦¨ à¦¨à¦¾ à¦¥à¦¾à¦•à¦²à§‡ à¦¸à¦¿à¦¸à§à¦Ÿà§‡à¦®à§‡à¦° à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦²à¦¿à¦™à§à¦•: {window.location.origin}/s/{schoolId}/home</span>
                    )}
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¨à¦¾à¦® à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦®à§‹à¦¡ (Display Language Mode) *</label>
                  <select
                    className={styles.input}
                    value={cmsData.nameDisplayMode || 'both'}
                    onChange={e => setCmsData({ ...cmsData, nameDisplayMode: e.target.value })}
                  >
                    <option value="both">à¦‰à¦­à¦¯à¦¼à¦‡ (à¦¬à¦¾à¦‚à¦²à¦¾ à¦ªà§à¦°à¦§à¦¾à¦¨ + à¦‡à¦‚à¦°à§‡à¦œà¦¿ à¦¸à¦¾à¦¬-à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦²)</option>
                    <option value="bn_only">à¦¶à§à¦§à§à¦®à¦¾à¦¤à§à¦° à¦¬à¦¾à¦‚à¦²à¦¾ à¦¨à¦¾à¦® (Only Bangla Name)</option>
                    <option value="en_only">à¦¶à§à¦§à§à¦®à¦¾à¦¤à§à¦° à¦‡à¦‚à¦°à§‡à¦œà¦¿ à¦¨à¦¾à¦® (Only English Name)</option>
                  </select>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦¶à§à¦§à§à¦®à¦¾à¦¤à§à¦° à¦¬à¦¾à¦‚à¦²à¦¾ à¦¬à¦¾ à¦¶à§à¦§à§à¦®à¦¾à¦¤à§à¦° à¦‡à¦‚à¦°à§‡à¦œà¦¿ à¦…à¦¥à¦¬à¦¾ à¦‰à¦­à§Ÿ à¦¨à¦¾à¦® à¦à¦•à¦¸à¦¾à¦¥à§‡ à¦¦à§‡à¦–à¦¾à¦¨à§‹à¦° à¦œà¦¨à§à¦¯ à¦¨à¦¿à¦°à§à¦¬à¦¾à¦šà¦¨ à¦•à¦°à§à¦¨à¥¤
                  </div>
                </div>

                {/* Right Header Badge & Custom Banner Configuration */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f8fafc', padding: '18px 20px', borderRadius: '12px', border: '1px solid #cbd5e1', marginTop: '12px' }}>
                  <label className={styles.label} style={{ fontSize: '15px', color: '#006a4e', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                    ðŸ›ï¸ à¦¹à§‡à¦¡à¦¾à¦°à§‡à¦° à¦¡à¦¾à¦¨à¦ªà¦¾à¦¶à§‡à¦° à¦¬à§à¦¯à¦¾à¦œ à¦“ à¦¤à¦¥à§à¦¯ à¦•à¦°à§à¦¨à¦¾à¦° (Right Header Badge & Custom Banner)
                  </label>
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: '4px 0 14px' }}>
                    à¦¹à§‡à¦¡à¦¾à¦°à§‡à¦° à¦¡à¦¾à¦¨à¦ªà¦¾à¦¶à§‡ à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦…à¦¨à§à¦®à§‹à¦¦à¦¨ à¦¬à§à¦¯à¦¾à¦œ, à¦­à¦°à§à¦¤à¦¿ à¦šà¦²à¦›à§‡ à¦›à§‹à¦Ÿ à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦¬à¦¾ à¦°à¦œà¦¤ à¦œà§Ÿà¦¨à§à¦¤à§€/à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¬à¦¾à¦°à§à¦·à¦¿à¦•à§€ à¦²à§‹à¦—à§‹ à¦“ à¦¤à¦¥à§à¦¯ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦•à¦°à§à¦¨à¥¤
                  </p>

                  <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦®à§‹à¦¡ (Badge Style)</label>
                      <select
                        className={styles.input}
                        value={cmsData.headerBadgeType || 'text_logo'}
                        onChange={e => setCmsData({ ...cmsData, headerBadgeType: e.target.value })}
                      >
                        <option value="text_logo">ðŸ›ï¸ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦“ à¦¸à¦¿à¦²à¦®à§‹à¦¹à¦°/à¦²à§‹à¦—à§‹ à¦¬à§à¦¯à¦¾à¦œ (Text & Logo)</option>
                        <option value="banner">ðŸ–¼ï¸ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦—à§à¦°à¦¾à¦«à¦¿à¦• à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° (à¦­à¦°à§à¦¤à¦¿ à¦šà¦²à¦›à§‡ / à¦°à¦œà¦¤ à¦œà§Ÿà¦¨à§à¦¤à§€ à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦‡à¦¤à§à¦¯à¦¾à¦¦à¦¿)</option>
                        <option value="hidden">ðŸš« à¦¬à¦¨à§à¦§ à¦°à¦¾à¦–à§à¦¨ (Hide Badge)</option>
                      </select>
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦•à§à¦²à¦¿à¦• à¦²à¦¿à¦‚à¦• (à¦à¦šà§à¦›à¦¿à¦•)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="à¦¯à§‡à¦®à¦¨: #admission à¦¬à¦¾ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦²à¦¿à¦‚à¦• à¦¬à¦¾ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ URL"
                        value={cmsData.headerBadgeLink || ''}
                        onChange={e => setCmsData({ ...cmsData, headerBadgeLink: e.target.value })}
                      />
                    </div>
                  </div>

                  {cmsData.headerBadgeType === 'banner' ? (
                    <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px dashed #0f766e' }}>
                      <label className={styles.label}>à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦‡à¦®à§‡à¦œ à¦†à¦ªà¦²à§‹à¦¡ (Custom Banner Image)</label>
                      <div className={styles.imageUploadBox}>
                        {cmsData.headerBadgeBannerUrl ? (
                          <img 
                            src={cmsData.headerBadgeBannerUrl} 
                            alt="Header Banner Preview" 
                            style={{ maxHeight: '65px', maxWidth: '240px', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '6px' }} 
                          />
                        ) : (
                          <div style={{ width: '180px', height: '60px', background: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#64748b' }}>
                            à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦›à¦¬à¦¿ à¦¨à§‡à¦‡
                          </div>
                        )}
                        <div>
                          <label className={styles.uploadBtn}>
                            <MdCloudUpload /> {uploadingField === 'headerBadgeBannerUrl' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡'}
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
                            placeholder="à¦…à¦¥à¦¬à¦¾ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦‡à¦®à§‡à¦œ URL à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à§à¦¨"
                            value={cmsData.headerBadgeBannerUrl || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeBannerUrl: e.target.value })}
                          />
                          <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                            à¦ªà§à¦°à¦¸à§à¦¤à¦¾à¦¬à¦¿à¦¤ à¦¸à¦¾à¦‡à¦œ: 240px x 65px (à¦¯à§‡à¦®à¦¨: 'à¦­à¦°à§à¦¤à¦¿ à¦šà¦²à¦›à§‡' à¦¬à¦¾ 'à¦°à¦œà¦¤ à¦œà§Ÿà¦¨à§à¦¤à§€' à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦°)à¥¤
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : cmsData.headerBadgeType !== 'hidden' ? (
                    <div style={{ background: '#ffffff', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                      <div className={styles.formGrid}>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>à§§à¦® à¦²à¦¾à¦‡à¦¨ (à¦¶à§€à¦°à§à¦· à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="à¦¯à§‡à¦®à¦¨: à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦° à¦¬à¦¾ à¦°à¦œà¦¤ à¦œà§Ÿà¦¨à§à¦¤à§€ à¦‰à§Žà¦¸à¦¬"
                            value={cmsData.headerBadgeLine1 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine1: e.target.value })}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>à§¨à§Ÿ à¦²à¦¾à¦‡à¦¨ (à¦®à¦§à§à¦¯à¦® à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="à¦¯à§‡à¦®à¦¨: à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ à¦“ à¦®à¦¾à¦‰à¦¶à¦¿ à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤ à¦¬à¦¾ à§¨à§« à¦¬à¦›à¦° à¦ªà§‚à¦°à§à¦¤à¦¿"
                            value={cmsData.headerBadgeLine2 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine2: e.target.value })}
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.label}>à§©à§Ÿ à¦²à¦¾à¦‡à¦¨ (à¦¨à¦¿à¦šà§‡à¦° à¦¹à¦¾à¦‡à¦²à¦¾à¦‡à¦Ÿ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ)</label>
                          <input 
                            type="text" 
                            className={styles.input}
                            placeholder="à¦¯à§‡à¦®à¦¨: à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¬à¦¾ à¦­à¦°à§à¦¤à¦¿ à¦šà¦²à¦›à§‡"
                            value={cmsData.headerBadgeLine3 || ''}
                            onChange={e => setCmsData({ ...cmsData, headerBadgeLine3: e.target.value })}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: '12px' }}>
                        <label className={styles.label}>à¦¬à§à¦¯à¦¾à¦œ à¦²à§‹à¦—à§‹ / à¦¸à¦¿à¦²à¦®à§‹à¦¹à¦° à¦›à¦¬à¦¿ (Badge Logo)</label>
                        <div className={styles.imageUploadBox}>
                          {cmsData.headerBadgeLogoUrl ? (
                            <img 
                              src={cmsData.headerBadgeLogoUrl} 
                              alt="Badge Logo" 
                              style={{ width: '60px', height: '60px', objectFit: 'contain', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '2px' }} 
                            />
                          ) : (
                            <div style={{ width: '60px', height: '60px', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
                              ðŸ‡§ðŸ‡©
                            </div>
                          )}
                          <div>
                            <label className={styles.uploadBtn}>
                              <MdCloudUpload /> {uploadingField === 'headerBadgeLogoUrl' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦²à§‹à¦—à§‹ à¦†à¦ªà¦²à§‹à¦¡'}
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
                              placeholder="à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°à§‡à¦° à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦®à¦¨à§‹à¦—à§à¦°à¦¾à¦® à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦¦à§‡à¦–à¦¾à¦¬à§‡"
                              value={cmsData.headerBadgeLogoUrl || ''}
                              onChange={e => setCmsData({ ...cmsData, headerBadgeLogoUrl: e.target.value })}
                            />
                            <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                              à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°à§‡à¦° à¦†à¦¸à¦² à¦­à§‡à¦•à§à¦Ÿà¦° à¦®à¦¨à§‹à¦—à§à¦°à¦¾à¦® à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤ à¦†à¦ªà¦¨à¦¿ à¦šà¦¾à¦‡à¦²à§‡ à¦°à¦œà¦¤ à¦œà§Ÿà¦¨à§à¦¤à§€ à¦¬à¦¾ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¬à¦¿à¦¶à§‡à¦· à¦²à§‹à¦—à§‹ à¦¦à¦¿à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¸à§à¦²à§‹à¦—à¦¾à¦¨ / à¦Ÿà§à¦¯à¦¾à¦—à¦²à¦¾à¦‡à¦¨ (à¦¬à¦¾à¦‚à¦²à¦¾à¦¯à¦¼)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦à¦•à¦Ÿà¦¿ à¦†à¦§à§à¦¨à¦¿à¦• à¦‡à¦¸à¦²à¦¾à¦®à¦¿à¦• à¦¶à¦¿à¦•à§à¦·à¦¾ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨"
                    value={cmsData.sloganBn || ''}
                    onChange={e => setCmsData({ ...cmsData, sloganBn: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    à¦¬à¦¾à¦‚à¦²à¦¾ à¦­à¦¾à¦·à¦¾ à¦¨à¦¿à¦°à§à¦¬à¦¾à¦šà¦¿à¦¤ à¦¥à¦¾à¦•à¦²à§‡ à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦à¦‡ à¦¬à¦¾à¦‚à¦²à¦¾ à¦¸à§à¦²à§‹à¦—à¦¾à¦¨à¦Ÿà¦¿ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¸à§à¦²à§‹à¦—à¦¾à¦¨ / à¦Ÿà§à¦¯à¦¾à¦—à¦²à¦¾à¦‡à¦¨ (à¦‡à¦‚à¦°à§‡à¦œà¦¿à¦¤à§‡ - English Slogan)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: An Ideal Modern Educational Institution"
                    value={cmsData.sloganEn || ''}
                    onChange={e => setCmsData({ ...cmsData, sloganEn: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '4px' }}>
                    à¦‡à¦‚à¦°à§‡à¦œà¦¿ à¦­à¦¾à¦·à¦¾ à¦¨à¦¿à¦°à§à¦¬à¦¾à¦šà¦¿à¦¤ à¦¥à¦¾à¦•à¦²à§‡ à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦à¦‡ à¦‡à¦‚à¦°à§‡à¦œà¦¿ à¦¸à§à¦²à§‹à¦—à¦¾à¦¨à¦Ÿà¦¿ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤
                  </div>
                </div>

                {/* EIIN & School Code Header Controls */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f8fafc', padding: '16px 20px', borderRadius: '10px', border: '1px solid #e2e8f0', marginTop: '8px' }}>
                  <label className={styles.label} style={{ fontSize: '14.5px', color: '#0f766e', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    ðŸ›ï¸ à¦¹à§‡à¦¡à¦¾à¦°à§‡ EIIN à¦“ à¦¸à§à¦•à§à¦² à¦•à§‹à¦¡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦¨à¦¿à§Ÿà¦¨à§à¦¤à§à¦°à¦£
                  </label>
                  <p style={{ fontSize: '12px', color: '#64748b', margin: '4px 0 14px' }}>
                    à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦ à¦¿à¦•à¦¾à¦¨à¦¾à¦° à¦ªà¦¾à¦¶à§‡ EIIN à¦¨à¦®à§à¦¬à¦° à¦“ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨ à¦•à§‹à¦¡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡ à¦•à¦¿à¦¨à¦¾ à¦¤à¦¾ à¦à¦–à¦¾à¦¨ à¦¥à§‡à¦•à§‡ à¦¨à¦¿à¦°à§à¦§à¦¾à¦°à¦£ à¦“ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤
                  </p>

                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label className={styles.label} style={{ margin: 0 }}>ðŸ›ï¸ EIIN (à¦‡à¦†à¦‡à¦†à¦‡à¦à¦¨) à¦¨à¦®à§à¦¬à¦°</label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#0f766e', fontWeight: 600 }}>
                          <input 
                            type="checkbox"
                            checked={cmsData.showEiin !== false}
                            onChange={e => setCmsData({ ...cmsData, showEiin: e.target.checked })}
                          />
                          à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦¦à§‡à¦–à¦¾à¦¨
                        </label>
                      </div>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="à¦¯à§‡à¦®à¦¨: à§§à§©à§®à§¯à§¨à§¦"
                        value={cmsData.eiin || ''}
                        onChange={e => setCmsData({ ...cmsData, eiin: e.target.value })}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <label className={styles.label} style={{ margin: 0 }}>ðŸ·ï¸ à¦¸à§à¦•à§à¦² à¦•à§‹à¦¡ (School Code)</label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer', color: '#0f766e', fontWeight: 600 }}>
                          <input 
                            type="checkbox"
                            checked={cmsData.showSchoolCode !== false}
                            onChange={e => setCmsData({ ...cmsData, showSchoolCode: e.target.checked })}
                          />
                          à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦¦à§‡à¦–à¦¾à¦¨
                        </label>
                      </div>
                      <input 
                        type="text" 
                        className={styles.input}
                        placeholder="à¦¯à§‡à¦®à¦¨: à§ªà§«à§¦à§¨"
                        value={cmsData.schoolCode || ''}
                        onChange={e => setCmsData({ ...cmsData, schoolCode: e.target.value })}
                      />
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: '#047857', background: '#ecfdf5', padding: '8px 12px', borderRadius: '6px', marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>ðŸ’¡ <b>à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰:</b> à¦¹à§‡à¦¡à¦¾à¦°à§‡ à¦ à¦¿à¦•à¦¾à¦¨à¦¾à¦° à¦ªà¦¾à¦¶à§‡ ðŸ“ {cmsData.topAddress || 'à¦ à¦¿à¦•à¦¾à¦¨à¦¾'} &nbsp;|&nbsp; {cmsData.showEiin !== false && cmsData.eiin ? `ðŸ›ï¸ EIIN: ${cmsData.eiin}` : ''} {cmsData.showSchoolCode !== false && cmsData.schoolCode ? ` | ðŸ·ï¸ à¦¸à§à¦•à§à¦² à¦•à§‹à¦¡: ${cmsData.schoolCode}` : ''} à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦¸à§à¦¨à§à¦¦à¦°à¦­à¦¾à¦¬à§‡ à¦«à§à¦Ÿà§‡ à¦‰à¦ à¦¬à§‡à¥¤</span>
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 2: Top Bar Settings & Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> à¦Ÿà¦ª à¦¬à¦¾à¦° à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨ à¦“ à¦•à¦¾à¦²à¦¾à¦° (Top Bar)</h3>
                  <p className={styles.subCardDesc}>à¦Ÿà¦ªà¦¬à¦¾à¦°à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦«à§‹à¦¨, à¦‡à¦®à§‡à¦‡à¦², à¦ªà§‚à¦°à§à¦£ à¦ à¦¿à¦•à¦¾à¦¨à¦¾ à¦“ à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦° à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>à¦Ÿà¦ª à¦¬à¦¾à¦° à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦Ÿà¦ª à¦¬à¦¾à¦° à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦Ÿà¦ªà¦¬à¦¾à¦° à¦«à§‹à¦¨ / à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦°</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.topPhone}
                    onChange={e => setCmsData({ ...cmsData, topPhone: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦Ÿà¦ªà¦¬à¦¾à¦° à¦‡à¦®à§‡à¦‡à¦² à¦à¦¡à§à¦°à§‡à¦¸</label>
                  <input 
                    type="email" 
                    className={styles.input}
                    value={cmsData.topEmail}
                    onChange={e => setCmsData({ ...cmsData, topEmail: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontWeight: 700 }}>
                    <FaWhatsapp style={{ fontSize: '18px' }} /> à¦…à¦«à¦¿à¦¸à¦¿à¦¯à¦¼à¦¾à¦² WhatsApp à¦¨à¦®à§à¦¬à¦° (Floating & Contact) *
                  </label>
                  <input 
                    type="tel" 
                    placeholder="à¦¯à§‡à¦®à¦¨: 01700123456"
                    className={styles.input}
                    value={cmsData.whatsappNumber || ''}
                    onChange={e => setCmsData({ ...cmsData, whatsappNumber: e.target.value })}
                  />
                  <div style={{ fontSize: '11.5px', color: '#15803d', marginTop: '4px' }}>
                    à¦“à¦¯à¦¼à§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¨à¦¿à¦šà§‡à¦° à¦­à¦¾à¦¸à¦®à¦¾à¦¨ (Floating) WhatsApp à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦“ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦¸à§‡à¦•à¦¶à¦¨à§‡ à¦à¦‡ à¦¨à¦®à§à¦¬à¦°à§‡ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦šà§à¦¯à¦¾à¦Ÿ à¦¶à§à¦°à§ à¦¹à¦¬à§‡à¥¤
                  </div>
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦ªà§‚à¦°à§à¦£à¦¾à¦™à§à¦— à¦ à¦¿à¦•à¦¾à¦¨à¦¾ (à¦Ÿà¦ªà¦¬à¦¾à¦°à§‡ à¦¡à¦¾à¦¨à¦ªà¦¾à¦¶à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤)</label>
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
                    à¦—à§à¦—à¦² à¦®à§à¦¯à¦¾à¦ª à¦à¦®à¦¬à§‡à¦¡ à¦•à§‹à¦¡ à¦¬à¦¾ à¦²à¦¿à¦‚à¦• (à¦à¦šà§à¦›à¦¿à¦•)
                  </label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦ à¦¿à¦•à¦¾à¦¨à¦¾ à¦…à¦¨à§à¦¯à¦¾à§Ÿà§€ à¦²à¦¾à¦‡à¦­ à¦—à§à¦—à¦² à¦®à§à¦¯à¦¾à¦ª à¦¤à§ˆà¦°à¦¿ à¦¹à¦¬à§‡"
                    value={cmsData.googleMapEmbedUrl || ''}
                    onChange={e => setCmsData({ ...cmsData, googleMapEmbedUrl: e.target.value })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                    à¦¸à§à¦•à§à¦² à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦¸à§‡à¦•à¦¶à¦¨à§‡ à¦à¦‡ à¦—à§à¦—à¦² à¦®à§à¦¯à¦¾à¦ªà¦Ÿà¦¿ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤ à¦†à¦ªà¦¨à¦¿ à¦šà¦¾à¦‡à¦²à§‡ Google Maps Embed à¦²à¦¿à¦‚à¦• à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨ à¦…à¦¥à¦¬à¦¾ à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦ à¦¿à¦•à¦¾à¦¨à¦¾ à¦…à¦¨à§à¦¯à¦¾à§Ÿà§€ à¦®à§à¦¯à¦¾à¦ª à¦¤à§ˆà¦°à¦¿ à¦¹à¦¬à§‡à¥¤
                  </div>
                </div>
              </div>
            </div>

            {/* SubCard 3: Header Background & Menu Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> à¦¹à§‡à¦¡à¦¾à¦° à¦“ à¦®à§‡à¦¨à§ à¦•à¦¾à¦²à¦¾à¦° à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸</h3>
                  <p className={styles.subCardDesc}>à¦¹à§‡à¦¡à¦¾à¦°à§‡à¦° à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦° à¦à¦¬à¦‚ à¦®à§‡à¦¨à§ à¦²à¦¿à¦‚à¦•à§‡à¦° à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦“ à¦¹à§‹à¦­à¦¾à¦° à¦•à¦¾à¦²à¦¾à¦° à¦¨à¦¿à¦°à§à¦¬à¦¾à¦šà¦¨ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>à¦¹à§‡à¦¡à¦¾à¦° à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦¹à§‡à¦¡à¦¾à¦° à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦² à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦®à§‡à¦¨à§ à¦²à¦¿à¦‚à¦• à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦®à§‡à¦¨à§ à¦²à¦¿à¦‚à¦• à¦¹à§‹à¦­à¦¾à¦° à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <h3 className={styles.subCardTitle}><MdLink /> à¦¹à§‡à¦¡à¦¾à¦° à¦®à§‡à¦¨à§ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Navigation Menu)</h3>
                  <p className={styles.subCardDesc}>à¦¹à§‡à¦¡à¦¾à¦° à¦®à§‡à¦¨à§à¦° à¦¨à¦¾à¦® à¦“ à¦²à¦¿à¦‚à¦• (#home, #about, #notices, #academic, #admission, #gallery, #contact) à¦•à¦¾à¦¸à§à¦Ÿà¦®à¦¾à¦‡à¦œ à¦•à¦°à§à¦¨à¥¤</p>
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
                            { title: 'à¦¨à¦¤à§à¦¨ à¦®à§‡à¦¨à§', url: '#home' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> à¦¨à¦¤à§à¦¨ à¦®à§‡à¦¨à§ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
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
                      toast.success('ðŸ‡§ðŸ‡© à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦®à§‡à¦¨à§ (à¦¡à§à¦°à¦ªà¦¡à¦¾à¦‰à¦¨ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¸à¦¹) à¦°à¦¿à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                    }}
                  >
                    ðŸ›ï¸ à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦®à§‡à¦¨à§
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
                      toast.success('ðŸŒŸ à¦†à¦§à§à¦¨à¦¿à¦• à¦®à§‡à¦¨à§ à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                    }}
                  >
                    ðŸŒŸ à¦†à¦§à§à¦¨à¦¿à¦• à¦®à§‡à¦¨à§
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
                      toast.success('à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦®à§‡à¦¨à§ à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                    }}
                  >
                    à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦°à¦¿à¦¸à§‡à¦Ÿ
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
                          placeholder="à¦®à§‡à¦¨à§ à¦¨à¦¾à¦® (à¦¯à§‡à¦®à¦¨: à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿)" 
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
                          placeholder="à¦²à¦¿à¦‚à¦• (à¦¯à§‡à¦®à¦¨: #about, #admission, /page/slug)" 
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
                          title="à¦à¦‡ à¦®à§‡à¦¨à§à¦° à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§à¦¸à¦®à§‚à¦¹ à¦¦à§‡à¦–à§à¦¨ à¦¬à¦¾ à¦à¦¡à¦¿à¦Ÿ à¦•à¦°à§à¦¨"
                        >
                          {isExpanded ? 'â–´ à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨' : `â–¾ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ (${subCount})`}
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
                          title="à¦à¦‡ à¦®à§‡à¦¨à§à¦Ÿà¦¿ à¦®à§à¦›à§à¦¨"
                        >
                          <MdDelete />
                        </button>
                      </div>

                      {/* Sub-Items Accordion Drawer */}
                      {isExpanded && (
                        <div style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '14px', marginTop: '8px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                            <strong style={{ fontSize: '13px', color: '#0f766e' }}>
                              ðŸ“‚ '{mItem.title || `à¦®à§‡à¦¨à§ ${mIdx + 1}`}' à¦à¦° à¦¡à§à¦°à¦ªà¦¡à¦¾à¦‰à¦¨ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ ({subCount}à¦Ÿà¦¿)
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
                                  subItems: [...currentSubs, { title: 'à¦¨à¦¤à§à¦¨ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§', url: '#about' }]
                                };
                                setCmsData({
                                  ...cmsData,
                                  header: { ...cmsData.header, menuItems: nextItems }
                                });
                              }}
                            >
                              <MdAdd /> + à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                            </button>
                          </div>

                          {subCount === 0 ? (
                            <div style={{ fontSize: '12.5px', color: '#64748b', fontStyle: 'italic', padding: '6px 0' }}>
                              à¦à¦‡ à¦®à§‡à¦¨à§à¦° à¦…à¦§à§€à¦¨à§‡ à¦•à§‹à¦¨à§‹ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¨à§‡à¦‡à¥¤ à¦‰à¦ªà¦°à§‡à¦° '+ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¯à§‹à¦— à¦•à¦°à§à¦¨' à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§‡ à¦¡à§à¦°à¦ªà¦¡à¦¾à¦‰à¦¨ à¦²à¦¿à¦‚à¦• à¦¯à§à¦•à§à¦¤ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤
                            </div>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                              {(mItem.subItems || []).map((sub, sIdx) => (
                                <div key={sIdx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>â€¢</span>
                                  <input 
                                    type="text" 
                                    placeholder="à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®" 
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
                                    placeholder="à¦²à¦¿à¦‚à¦• (#about, #corners, /page/slug)" 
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
                  <h3 className={styles.subCardTitle}><MdCampaign /> à¦¸à§à¦•à§à¦°à¦²à¦¿à¦‚ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦“ à¦¨à¦¿à¦‰à¦œ à¦Ÿà¦¿à¦•à¦¾à¦° (News Ticker with Links)</h3>
                  <p className={styles.subCardDesc}>à¦¹à§‡à¦¡à¦¾à¦°à§‡à¦° à¦¨à¦¿à¦šà§‡ à¦¸à§à¦•à§à¦°à¦² à¦¹à¦“à§Ÿà¦¾ à¦¬à§à¦°à§‡à¦•à¦¿à¦‚ à¦¨à§‹à¦Ÿà¦¿à¦¶à¦¸à¦®à§‚à¦¹ à¦¯à§à¦•à§à¦¤ à¦•à¦°à§à¦¨à¥¤ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¨à§‹à¦Ÿà¦¿à¦¶à§‡ à¦•à§à¦²à¦¿à¦•à¦¯à§‹à¦—à§à¦¯ à¦²à¦¿à¦‚à¦• à¦¦à§‡à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¥¤</p>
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
                          { text: 'à¦¨à¦¤à§à¦¨ à¦œà¦°à§à¦°à§€ à¦¨à§‹à¦Ÿà¦¿à¦¶...', link: '#notices' }
                        ]
                      }
                    });
                  }}
                >
                  <MdAdd /> à¦¨à¦¤à§à¦¨ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦Ÿà¦¿à¦•à¦¾à¦° à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                </button>
              </div>

              <div className={styles.itemList}>
                {(cmsData.header.tickerItems || []).map((tItem, tIdx) => (
                  <div key={tIdx} className={styles.tickerItemRow}>
                    <input 
                      type="text" 
                      placeholder="à¦¨à§‹à¦Ÿà¦¿à¦¶ / à¦¸à¦‚à¦¬à¦¾à¦¦à§‡à¦° à¦¬à¦¿à¦¬à¦°à¦£..." 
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
                      placeholder="à¦•à§à¦²à¦¿à¦•à¦¯à§‹à¦—à§à¦¯ à¦²à¦¿à¦‚à¦• (à¦¯à§‡à¦®à¦¨: #admission, #notices, https://...)" 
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

        {/* â”€â”€ TAB: CUSTOM PAGES (MAX 10 PAGES) â”€â”€ */}
        {activeTab === 'pages' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid #f1f5f9' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, border: 'none', padding: 0 }}>
                  <MdArticle style={{ color: '#0f766e', fontSize: '24px' }} />
                  à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œà¦¸à¦®à§‚à¦¹ (Custom Pages)
                </h2>
                <p className={styles.subCardDesc} style={{ marginTop: '4px' }}>
                  à¦†à¦ªà¦¨à¦¾à¦° à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦¬à¦¿à¦­à¦¿à¦¨à§à¦¨ à¦¸à§à¦¬à¦¿à¦§à¦¾ à¦¯à§‡à¦®à¦¨: à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦²à§à¦¯à¦¾à¦¬, à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨à¦¾à¦—à¦¾à¦°, à¦²à¦¾à¦‡à¦¬à§à¦°à§‡à¦°à¦¿, à¦¹à§‹à¦¸à§à¦Ÿà§‡à¦² à¦¸à§à¦¬à¦¿à¦§à¦¾, à¦¸à¦¹à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‡à¦¤à§à¦¯à¦¾à¦¦à¦¿ à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¯à§‹à¦— à¦•à¦°à§à¦¨à¥¤
                </p>
              </div>

              {/* 15 Pages Limit Indicator & Add Button */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ background: (cmsData.customPages?.length || 0) >= 15 ? '#fee2e2' : '#f0fdfa', border: `1px solid ${(cmsData.customPages?.length || 0) >= 15 ? '#fca5a5' : '#99f6e4'}`, padding: '6px 14px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, color: (cmsData.customPages?.length || 0) >= 15 ? '#b91c1c' : '#0f766e' }}>
                  à¦ªà§‡à¦œ à¦•à§‹à¦Ÿà¦¾: {cmsData.customPages?.length || 0} / à§§à§«à¦Ÿà¦¿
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
                  <MdAdd /> + à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨
                </button>
              </div>
            </div>

            {/* Warning when limit reached */}
            {(cmsData.customPages?.length || 0) >= 15 && (
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '12px 18px', borderRadius: '8px', fontSize: '13.5px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '20px' }}>âš ï¸</span>
                <span>
                  <strong>à¦²à¦¿à¦®à¦¿à¦Ÿ à¦ªà§‚à¦°à§à¦£:</strong> à¦†à¦ªà¦¨à¦¿ à¦¸à¦°à§à¦¬à§‹à¦šà§à¦š à§§à§«à¦Ÿà¦¿ à¦ªà§‡à¦œ à¦¯à§‹à¦— à¦•à¦°à¦¾à¦° à¦•à§‹à¦Ÿà¦¾ à¦ªà§‚à¦°à§à¦£ à¦•à¦°à§‡à¦›à§‡à¦¨ (à§§à§«/à§§à§«)à¥¤ à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¯à§‹à¦— à¦•à¦°à¦¾à¦° à¦ªà§‚à¦°à§à¦¬à§‡ à¦…à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦ªà§‡à¦œ à¦®à§à¦›à§‡ à¦«à§‡à¦²à§à¦¨à¥¤
                </span>
              </div>
            )}

            {/* Pages List */}
            {(!cmsData.customPages || cmsData.customPages.length === 0) ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #cbd5e1' }}>
                <div style={{ fontSize: '48px', marginBottom: '10px' }}>ðŸ“„</div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#334155', margin: '0 0 6px' }}>à¦à¦–à¦¨à§‹ à¦•à§‹à¦¨à§‹ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à¦¾ à¦¹à§Ÿà¦¨à¦¿</h3>
                <p style={{ fontSize: '13px', color: '#64748b', maxWidth: '480px', margin: '0 auto 16px' }}>
                  à¦†à¦ªà¦¨à¦¾à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¬à¦¿à¦¶à§‡à¦· à¦¸à§à¦¬à¦¿à¦§à¦¾, à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸, à¦¹à§‹à¦¸à§à¦Ÿà§‡à¦² à¦¬à¦¾ à¦²à¦¾à¦‡à¦¬à§à¦°à§‡à¦°à¦¿ à¦¨à¦¿à§Ÿà§‡ à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à¦¤à§‡ à¦‰à¦ªà¦°à§‡à¦° '+ à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨' à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨à¥¤
                </p>
                <button 
                  type="button" 
                  className={styles.addBtn}
                  style={{ display: 'inline-flex', padding: '8px 20px' }}
                  onClick={handleOpenCreatePage}
                >
                  <MdAdd /> à¦ªà§à¦°à¦¥à¦® à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨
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
                            {page.published ? 'âœ“ à¦ªà§à¦°à¦•à¦¾à¦¶à¦¿à¦¤' : 'à¦–à¦¸à§œà¦¾ (Draft)'}
                          </span>
                        </div>
                      ) : (
                        <div style={{ height: '70px', background: 'linear-gradient(135deg, #0f766e, #115e59)', color: '#ffffff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '22px' }}>ðŸ“„</span>
                          <span style={{ background: page.published ? 'rgba(255,255,255,0.2)' : '#64748b', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '4px' }}>
                            {page.published ? 'âœ“ à¦ªà§à¦°à¦•à¦¾à¦¶à¦¿à¦¤' : 'à¦–à¦¸à§œà¦¾'}
                          </span>
                        </div>
                      )}

                      <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b', margin: '0 0 6px' }}>{page.title}</h3>
                        <div style={{ fontSize: '12px', color: '#64748b', fontFamily: 'monospace', marginBottom: '12px' }}>
                          à¦¸à§à¦²à¦¾à¦—: <strong>{page.slug}</strong>
                        </div>
                        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 14px', flex: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {page.content ? page.content.substring(0, 120) + '...' : 'à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦¬à¦°à¦£ à¦¦à§‡à¦“à§Ÿà¦¾ à¦¹à§Ÿà¦¨à¦¿à¥¤'}
                        </p>

                        <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className={styles.addBtn}
                            style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1' }}
                            onClick={() => handleCopyPageUrl(page.slug)}
                            title="à¦ªà§‡à¦œ à¦²à¦¿à¦‚à¦• à¦•à¦ªà¦¿ à¦•à¦°à§à¦¨"
                          >
                            ðŸ“‹ à¦²à¦¿à¦‚à¦• à¦•à¦ªà¦¿
                          </button>

                          <button
                            type="button"
                            className={styles.addBtn}
                            style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' }}
                            onClick={() => handleAddPageToMenu(page)}
                            title="à¦¹à§‡à¦¡à¦¾à¦° à¦®à§‡à¦¨à§ à¦¬à¦¾ à¦¸à¦¾à¦¬-à¦®à§‡à¦¨à§à¦¤à§‡ à¦¯à§à¦•à§à¦¤ à¦•à¦°à§à¦¨"
                          >
                            âž• à¦®à§‡à¦¨à§à¦¤à§‡ à¦¯à§‹à¦—
                          </button>

                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className={styles.addBtn}
                              style={{ marginTop: 0, padding: '5px 10px', fontSize: '12px', background: '#0f766e', color: '#ffffff' }}
                              onClick={() => handleOpenEditPage(page)}
                            >
                              âœï¸ à¦à¦¡à¦¿à¦Ÿ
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

        {/* â”€â”€ TAB 2: HERO SLIDER â”€â”€ */}
        {activeTab === 'slider' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 className={styles.sectionHeading} style={{ margin: 0 }}>à¦¹à¦¿à¦°à§‹ à¦¸à§à¦²à¦¾à¦‡à¦¡à¦¾à¦° à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨</h2>
              <button className={styles.addBtn} onClick={handleAddSlide} style={{ marginTop: 0 }}>
                <MdAdd /> à¦¨à¦¤à§à¦¨ à¦¸à§à¦²à¦¾à¦‡à¦¡ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
              </button>
            </div>

            <div className={styles.slidesList}>
              {(cmsData.slides || []).map((slide, idx) => (
                <div key={slide.id || idx} className={styles.slideCard}>
                  <div className={styles.slideHeader}>
                    <div className={styles.slideTitle}>à¦¸à§à¦²à¦¾à¦‡à¦¡ #{idx + 1}</div>
                    <button 
                      className={styles.deleteBtn}
                      onClick={() => handleDeleteSlide(idx)}
                    >
                      <MdDelete /> à¦¡à¦¿à¦²à¦¿à¦Ÿ à¦•à¦°à§à¦¨
                    </button>
                  </div>

                  <div className={styles.formGrid}>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦Ÿà§à¦¯à¦¾à¦— / à¦¬à§à¦¯à¦¾à¦œ à¦²à§‡à¦–à¦¾ (Tag)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.tag || ''}
                        onChange={e => handleSlideChange(idx, 'tag', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦®à§‚à¦² à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.title || ''}
                        onChange={e => handleSlideChange(idx, 'title', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦¹à¦¾à¦‡à¦²à¦¾à¦‡à¦Ÿà§‡à¦¡ à¦¶à¦¬à§à¦¦ (Highlight Color)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.highlight || ''}
                        onChange={e => handleSlideChange(idx, 'highlight', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦‰à¦ª-à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® / à¦¬à¦°à§à¦£à¦¨à¦¾ (Subtitle)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.subtitle || ''}
                        onChange={e => handleSlideChange(idx, 'subtitle', e.target.value)}
                      />
                    </div>

                    <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                      <label className={styles.label}>à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦›à¦¬à¦¿ (Slider Image)</label>
                      <div className={styles.imageUploadBox}>
                        <img src={slide.bgImg} alt="Slide Preview" className={styles.imagePreview} style={{ width: '100px', height: '60px' }} />
                        <label className={styles.uploadBtn}>
                          <MdCloudUpload /> {uploadingField === `slideBg_${idx}` ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦›à¦¬à¦¿ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨'}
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
                      <label className={styles.label}>à§ªà¦Ÿà¦¿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨ (Key Specs Counters)</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                        {(slide.specs || DEFAULT_SLIDES[0].specs).map((spec, spIdx) => (
                          <div key={spIdx} style={{ background: '#ffffff', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                            <input 
                              type="text" 
                              placeholder="à¦®à¦¾à¦¨ (à¦¯à§‡à¦®à¦¨ à§§à§¨à§¦à§¦+)"
                              className={styles.input} 
                              style={{ marginBottom: '6px', fontWeight: 700 }}
                              value={spec.value || ''}
                              onChange={e => handleSlideSpecChange(idx, spIdx, 'value', e.target.value)}
                            />
                            <input 
                              type="text" 
                              placeholder="à¦²à§‡à¦¬à§‡à¦² (à¦¯à§‡à¦®à¦¨ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€)"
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
                      <label className={styles.label}>à¦¬à¦¾à¦Ÿà¦¨ à§§ à¦²à§‡à¦–à¦¾ (Button 1 Text)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn1Text || 'à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ â†—'}
                        onChange={e => handleSlideChange(idx, 'btn1Text', e.target.value)}
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦¬à¦¾à¦Ÿà¦¨ à§§ à¦²à¦¿à¦™à§à¦• (Button 1 Link)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn1Link || '#admission'}
                        onChange={e => handleSlideChange(idx, 'btn1Link', e.target.value)}
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦¬à¦¾à¦Ÿà¦¨ à§¨ à¦²à§‡à¦–à¦¾ (Button 2 Text)</label>
                      <input 
                        type="text" 
                        className={styles.input}
                        value={slide.btn2Text || 'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡'}
                        onChange={e => handleSlideChange(idx, 'btn2Text', e.target.value)}
                      />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.label}>à¦¬à¦¾à¦Ÿà¦¨ à§¨ à¦²à¦¿à¦™à§à¦• (Button 2 Link)</label>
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

        {/* â”€â”€ TAB 3: PRINCIPAL & PRESIDENT MESSAGES â”€â”€ */}
        {activeTab === 'messages' && (
          <div>
            <h2 className={styles.sectionHeading}>à¦¦à¦¿à¦•à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾ à¦“ à¦¶à§à¦­à§‡à¦šà§à¦›à¦¾ à¦¬à¦¾à¦£à§€ (à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦• / à¦¸à¦­à¦¾à¦ªà¦¤à¦¿ / à¦šà§‡à§Ÿà¦¾à¦°à¦®à§à¦¯à¦¾à¦¨)</h2>
            
            {/* Principal Box */}
            <div style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', color: '#0f766e' }}>
                à§§. à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦• / à¦…à¦§à§à¦¯à¦•à§à¦·à§‡à¦° à¦¤à¦¥à§à¦¯ à¦“ à¦¬à¦¾à¦£à§€
              </h3>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à¦¾à¦£à§€à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® / à¦•à¦¾à¦°à§à¦¡à§‡à¦° à¦¹à§‡à¦¡à¦¿à¦‚</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¡à¦¿à¦«à¦²à§à¦Ÿ: à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦•à§‡à¦° à¦¬à¦¾à¦£à§€"
                    value={cmsData.principal.title || ''}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, title: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¨à¦¾à¦® *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.principal.name}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, name: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦ªà¦¦à¦¬à¦¿</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.principal.designation}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, designation: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦›à¦¬à¦¿</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.principal.photo && (
                      <img src={cmsData.principal.photo} alt="Principal" className={styles.imagePreview} />
                    )}
                    <label className={styles.uploadBtn}>
                      <MdCloudUpload /> {uploadingField === 'principalPhoto' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦•à¦°à§à¦¨'}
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
                  <label className={styles.label}>à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¾à¦£à§€ (à¦¹à§‹à¦®à¦ªà§‡à¦œà§‡ à¦•à¦¾à¦°à§à¦¡à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    value={cmsData.principal.message}
                    onChange={e => setCmsData({ ...cmsData, principal: { ...cmsData.principal, message: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦¬à¦¾à¦£à§€ (à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¡à¦¾à§Ÿà¦²à¦—à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡ - HTML à¦¸à¦¾à¦ªà§‹à¦°à§à¦Ÿ à¦•à¦°à§‡)</label>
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
                à§¨. à¦¸à¦­à¦¾à¦ªà¦¤à¦¿ / à¦šà§‡à§Ÿà¦¾à¦°à¦®à§à¦¯à¦¾à¦¨ / à¦ªà¦°à¦¿à¦šà¦¾à¦²à¦¨à¦¾ à¦ªà¦°à§à¦·à¦¦à§‡à¦° à¦ªà§à¦°à¦§à¦¾à¦¨à§‡à¦° à¦¤à¦¥à§à¦¯ à¦“ à¦¬à¦¾à¦£à§€
              </h3>
              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à¦¾à¦£à§€à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® / à¦•à¦¾à¦°à§à¦¡à§‡à¦° à¦¹à§‡à¦¡à¦¿à¦‚ (à¦¯à§‡à¦®à¦¨: à¦¸à¦­à¦¾à¦ªà¦¤à¦¿à¦° à¦¬à¦¾à¦£à§€, à¦šà§‡à¦¯à¦¼à¦¾à¦°à¦®à§à¦¯à¦¾à¦¨à§‡à¦° à¦¬à¦¾à¦£à§€, à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¤à¦¾à¦° à¦¬à¦¾à¦£à§€)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¡à¦¿à¦«à¦²à§à¦Ÿ: à¦¸à¦­à¦¾à¦ªà¦¤à¦¿à¦° à¦¬à¦¾à¦£à§€"
                    value={cmsData.president.title || ''}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, title: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¨à¦¾à¦®</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.president.name}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, name: e.target.value } })}
                  />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦ªà¦¦à¦¬à¦¿</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.president.designation}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, designation: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦›à¦¬à¦¿</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.president.photo && (
                      <img src={cmsData.president.photo} alt="President" className={styles.imagePreview} />
                    )}
                    <label className={styles.uploadBtn}>
                      <MdCloudUpload /> {uploadingField === 'presidentPhoto' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦•à¦°à§à¦¨'}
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
                  <label className={styles.label}>à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¾à¦£à§€ (à¦¹à§‹à¦®à¦ªà§‡à¦œà§‡ à¦•à¦¾à¦°à§à¦¡à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    value={cmsData.president.message}
                    onChange={e => setCmsData({ ...cmsData, president: { ...cmsData.president, message: e.target.value } })}
                  />
                </div>
                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦¬à¦¾à¦£à§€ (à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¡à¦¾à§Ÿà¦²à¦—à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡ - HTML à¦¸à¦¾à¦ªà§‹à¦°à§à¦Ÿ à¦•à¦°à§‡)</label>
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
                  à§©. à¦¬à¦¿à¦¶à¦¿à¦·à§à¦Ÿ à¦¬à§à¦¯à¦•à§à¦¤à¦¿à¦° à¦¤à¦¥à§à¦¯ à¦“ à¦¦à¦¿à¦•à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾à¦®à§‚à¦²à¦• à¦¬à¦¾à¦£à§€ (à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ / à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à§€ / à¦°à¦¾à¦·à§à¦Ÿà§à¦°à¦ªà¦¤à¦¿ - à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¥à¦¿à¦®)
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
                  à¦¸à¦¾à¦‡à¦¡à¦¬à¦¾à¦°à§‡ à¦¬à¦¿à¦¶à¦¿à¦·à§à¦Ÿ à¦¬à§à¦¯à¦•à§à¦¤à¦¿à¦¤à§à¦¬à§‡à¦° (à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ / à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à§€ / à¦°à¦¾à¦·à§à¦Ÿà§à¦°à¦ªà¦¤à¦¿) à¦¤à¦¥à§à¦¯ à¦“ à¦¬à¦¾à¦£à§€ à¦•à¦¾à¦°à§à¦¡à¦Ÿà¦¿ à¦¦à§‡à¦–à¦¾à¦¨
                </label>
              </div>

              {/* Quick Presets */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center', background: '#f1f5f9', padding: '10px 14px', borderRadius: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>à¦¦à§à¦°à§à¦¤ à¦ªà§à¦°à¦¿à¦¸à§‡à¦Ÿ à¦²à§‹à¦¡:</span>
                <button
                  type="button"
                  style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => {
                    setCmsData({
                      ...cmsData,
                      chiefAdviser: {
                        ...cmsData.chiefAdviser,
                        cardTitle: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
                        name: 'à¦¡. à¦®à§à¦¹à¦¾à¦®à§à¦®à¦¦ à¦‡à¦‰à¦¨à§‚à¦¸',
                        title: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
                        role: 'à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°',
                        speech: 'à¦à¦•à¦Ÿà¦¿ à¦¬à§ˆà¦·à¦®à§à¦¯à¦¹à§€à¦¨, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦“ à¦¸à¦®à§ƒà¦¦à§à¦§ à¦¨à¦¤à§à¦¨ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¬à¦¿à¦¨à¦¿à¦°à§à¦®à¦¾à¦£à§‡ à¦—à§à¦£à¦—à¦¤ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦•à¦²à§à¦ª à¦¨à§‡à¦‡à¥¤ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦•à§‡ à¦¸à§à¦¨à¦¾à¦—à¦°à¦¿à¦• à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦—à§œà§‡ à¦¤à§à¦²à¦¤à§‡ à¦¹à¦¬à§‡à¥¤',
                        fullSpeech: 'à¦à¦•à¦Ÿà¦¿ à¦¬à§ˆà¦·à¦®à§à¦¯à¦¹à§€à¦¨, à¦ªà§à¦°à¦¯à§à¦•à§à¦¤à¦¿à¦­à¦¿à¦¤à§à¦¤à¦¿à¦• à¦“ à¦¸à¦®à§ƒà¦¦à§à¦§ à¦¨à¦¤à§à¦¨ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¬à¦¿à¦¨à¦¿à¦°à§à¦®à¦¾à¦£à§‡ à¦—à§à¦£à¦—à¦¤ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦•à§‹à¦¨à§‹ à¦¬à¦¿à¦•à¦²à§à¦ª à¦¨à§‡à¦‡à¥¤ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦•à§‡ à¦¸à§Ž, à¦¦à§‡à¦¶à¦ªà§à¦°à§‡à¦®à¦¿à¦• à¦“ à¦¦à¦•à§à¦· à¦¨à¦¾à¦—à¦°à¦¿à¦• à¦¹à¦¿à¦¸à§‡à¦¬à§‡ à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¦° à¦²à¦•à§à¦·à§à¦¯à§‡ à¦¸à¦•à¦² à¦¶à¦¿à¦•à§à¦·à¦•, à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à¦•à§‡ à¦à¦•à§à¦¯à¦¬à¦¦à§à¦§à¦­à¦¾à¦¬à§‡ à¦•à¦¾à¦œ à¦•à¦°à¦¤à§‡ à¦¹à¦¬à§‡à¥¤',
                        photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
                        visible: true
                      }
                    });
                    toast.success('à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ à¦ªà§à¦°à¦¿à¦¸à§‡à¦Ÿ à¦²à§‹à¦¡ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                  }}
                >
                  ðŸ›ï¸ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ à¦ªà§à¦°à¦¿à¦¸à§‡à¦Ÿ
                </button>
                <button
                  type="button"
                  style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                  onClick={() => {
                    setCmsData({
                      ...cmsData,
                      chiefAdviser: {
                        ...cmsData.chiefAdviser,
                        cardTitle: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
                        name: 'à¦…à¦§à§à¦¯à¦¾à¦ªà¦• à¦¡. à¦“à§Ÿà¦¾à¦¹à¦¿à¦¦à¦‰à¦¦à§à¦¦à¦¿à¦¨ à¦®à¦¾à¦¹à¦®à§à¦¦',
                        title: 'à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾',
                        role: 'à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ à¦“ à¦ªà¦°à¦¿à¦•à¦²à§à¦ªà¦¨à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ',
                        speech: 'à¦—à§à¦£à¦—à¦¤ à¦“ à¦¯à§à¦—à§‹à¦ªà¦¯à§‹à¦—à§€ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦®à¦¾à¦§à§à¦¯à¦®à§‡ à¦†à¦§à§à¦¨à¦¿à¦• à¦“ à¦•à¦°à§à¦®à¦®à§à¦–à§€ à¦œà§à¦žà¦¾à¦¨à¦¸à¦®à§à¦ªà¦¨à§à¦¨ à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦ªà§à¦°à¦œà¦¨à§à¦® à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¦‡ à¦†à¦®à¦¾à¦¦à§‡à¦° à¦ªà§à¦°à¦§à¦¾à¦¨ à¦…à¦™à§à¦—à§€à¦•à¦¾à¦°à¥¤',
                        fullSpeech: 'à¦—à§à¦£à¦—à¦¤ à¦“ à¦¯à§à¦—à§‹à¦ªà¦¯à§‹à¦—à§€ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦®à¦¾à¦§à§à¦¯à¦®à§‡ à¦†à¦§à§à¦¨à¦¿à¦•, à¦¨à§ˆà¦¤à¦¿à¦• à¦“ à¦•à¦°à§à¦®à¦®à§à¦–à§€ à¦œà§à¦žà¦¾à¦¨à¦¸à¦®à§à¦ªà¦¨à§à¦¨ à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦ªà§à¦°à¦œà¦¨à§à¦® à¦—à§œà§‡ à¦¤à§‹à¦²à¦¾à¦‡ à¦†à¦®à¦¾à¦¦à§‡à¦° à¦ªà§à¦°à¦§à¦¾à¦¨ à¦…à¦™à§à¦—à§€à¦•à¦¾à¦°à¥¤ à¦¸à¦•à¦² à¦ªà¦°à§à¦¯à¦¾à§Ÿà§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦¾ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à¦—à§à¦²à§‹à¦¤à§‡ à¦¸à§à¦·à§à¦ à§ à¦¶à¦¿à¦•à§à¦·à¦¾à¦° à¦ªà¦°à¦¿à¦¬à§‡à¦¶ à¦“ à¦¸à§à¦¬à¦šà§à¦›à¦¤à¦¾ à¦¬à¦œà¦¾à§Ÿ à¦°à¦¾à¦–à¦¤à§‡ à¦¹à¦¬à§‡à¥¤',
                        photo: cmsData.chiefAdviser?.photo || 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Muhammad_Yunus_2024.jpg/440px-Muhammad_Yunus_2024.jpg',
                        visible: true
                      }
                    });
                    toast.success('à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ / à¦®à¦¨à§à¦¤à§à¦°à§€ à¦ªà§à¦°à¦¿à¦¸à§‡à¦Ÿ à¦²à§‹à¦¡ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                  }}
                >
                  ðŸŽ“ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ / à¦®à¦¨à§à¦¤à§à¦°à§€ à¦ªà§à¦°à¦¿à¦¸à§‡à¦Ÿ
                </button>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦•à¦¾à¦°à§à¦¡à§‡à¦° à¦¶à§€à¦°à§à¦· à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Header Title) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à§€ à¦…à¦¥à¦¬à¦¾ à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾"
                    value={cmsData.chiefAdviser?.cardTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, cardTitle: e.target.value } })}
                  />
                  <div style={{ fontSize: '11px', color: '#64748b' }}>à¦•à¦¾à¦°à§à¦¡à§‡à¦° à¦‰à¦ªà¦°à§‡ à¦¸à¦¬à§à¦œ à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦°à§‡ à¦¯à¦¾ à¦²à§‡à¦–à¦¾ à¦¥à¦¾à¦•à¦¬à§‡à¥¤</div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¬à§à¦¯à¦•à§à¦¤à¦¿à¦° à¦¨à¦¾à¦® *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦…à¦§à§à¦¯à¦¾à¦ªà¦• à¦¡. à¦“à§Ÿà¦¾à¦¹à¦¿à¦¦à¦‰à¦¦à§à¦¦à¦¿à¦¨ à¦®à¦¾à¦¹à¦®à§à¦¦ à¦…à¦¥à¦¬à¦¾ à¦¡. à¦®à§à¦¹à¦¾à¦®à§à¦®à¦¦ à¦‡à¦‰à¦¨à§‚à¦¸"
                    value={cmsData.chiefAdviser?.name || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, name: e.target.value } })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦ªà¦¦à¦¬à¦¿ (Designation) *</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾ à¦…à¦¥à¦¬à¦¾ à¦®à¦¾à¦¨à¦¨à§€à§Ÿ à¦ªà§à¦°à¦§à¦¾à¦¨ à¦‰à¦ªà¦¦à§‡à¦·à§à¦Ÿà¦¾"
                    value={cmsData.chiefAdviser?.title || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, title: e.target.value } })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ / à¦¸à¦°à¦•à¦¾à¦° à¦²à¦¾à¦‡à¦¨ (Ministry / Role)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦¶à¦¿à¦•à§à¦·à¦¾ à¦®à¦¨à§à¦¤à§à¦°à¦£à¦¾à¦²à§Ÿ, à¦—à¦£à¦ªà§à¦°à¦œà¦¾à¦¤à¦¨à§à¦¤à§à¦°à§€ à¦¬à¦¾à¦‚à¦²à¦¾à¦¦à§‡à¦¶ à¦¸à¦°à¦•à¦¾à¦°"
                    value={cmsData.chiefAdviser?.role || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, role: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦ªà§à¦°à¦¤à¦¿à¦•à§ƒà¦¤à¦¿ / à¦›à¦¬à¦¿</label>
                  <div className={styles.imageUploadBox}>
                    {cmsData.chiefAdviser?.photo && (
                      <img src={cmsData.chiefAdviser.photo} alt="Leader" className={styles.imagePreview} style={{ width: '80px', height: '95px', objectFit: 'cover' }} />
                    )}
                    <div>
                      <label className={styles.uploadBtn}>
                        <MdCloudUpload /> {uploadingField === 'chiefAdviserPhoto' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡ à¦•à¦°à§à¦¨'}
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
                        placeholder="à¦…à¦¥à¦¬à¦¾ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦‡à¦®à§‡à¦œ à¦²à¦¿à¦‚à¦• (URL) à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à§à¦¨"
                        value={cmsData.chiefAdviser?.photo || ''}
                        onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, photo: e.target.value } })}
                        style={{ marginTop: '8px', fontSize: '12px' }}
                      />
                    </div>
                  </div>
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¾à¦£à§€ (à¦¹à§‹à¦®à¦ªà§‡à¦œà§‡ à¦¸à¦¾à¦‡à¦¡à¦¬à¦¾à¦°à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡)</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    placeholder="à¦¸à¦¾à¦‡à¦¡à¦¬à¦¾à¦°à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨à§‡à¦° à¦œà¦¨à§à¦¯ à§§-à§¨ à¦²à¦¾à¦‡à¦¨à§‡à¦° à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦•à§à¦¤à¦¬à§à¦¯"
                    value={cmsData.chiefAdviser?.speech || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, speech: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦¬à¦¾à¦£à§€ / à¦¦à¦¿à¦•à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾ (à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¡à¦¾à§Ÿà¦²à¦—à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡)</label>
                  <textarea 
                    rows="5" 
                    className={styles.textarea}
                    placeholder="à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦¦à¦¿à¦•à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾ à¦ªà§œà§à¦¨ à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à¦²à§‡ à¦¯à§‡ à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¬à¦•à§à¦¤à¦¬à§à¦¯ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡"
                    value={cmsData.chiefAdviser?.fullSpeech || ''}
                    onChange={e => setCmsData({ ...cmsData, chiefAdviser: { ...cmsData.chiefAdviser, fullSpeech: e.target.value } })}
                  />
                </div>

                {/* â”€â”€ National Anthem Configuration â”€â”€ */}
                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f0fdf4', padding: '18px', borderRadius: '10px', border: '1px solid #bbf7d0', marginTop: '12px' }}>
                  <label className={styles.label} style={{ fontSize: '15px', color: '#006a4e', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    ðŸŽµ à¦œà¦¾à¦¤à§€à§Ÿ à¦¸à¦‚à¦—à§€à¦¤ à¦…à¦¡à¦¿à¦“ à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨ (National Anthem - à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¥à¦¿à¦®)
                  </label>
                  
                  {/* Preset Buttons for Anthem */}
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                    <button 
                      type="button" 
                      onClick={() => {
                        setCmsData({ ...cmsData, nationalAnthemUrl: '/audio/national_anthem.oga' });
                        toast.success('à¦¸à¦®à¦¬à§‡à¦¤ à¦•à¦£à§à¦  (à¦­à§‹à¦•à¦¾à¦²) à¦…à¦¡à¦¿à¦“ à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                      }}
                      className={styles.saveBtnTop}
                      style={{ whiteSpace: 'nowrap', padding: '6px 12px', fontSize: '12px', background: '#006a4e' }}
                      title="à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦¸à¦®à¦¬à§‡à¦¤ à¦•à¦£à§à¦ à§‡à¦° à¦œà¦¾à¦¤à§€à§Ÿ à¦¸à¦‚à¦—à§€à¦¤"
                    >
                      ðŸŽµ à¦¸à¦®à¦¬à§‡à¦¤ à¦•à¦£à§à¦  (à¦­à§‹à¦•à¦¾à¦² - à¦°à¦¿à¦•à¦®à§‡à¦¨à§à¦¡à§‡à¦¡)
                    </button>
                    <button 
                      type="button" 
                      onClick={() => {
                        setCmsData({ ...cmsData, nationalAnthemUrl: '/audio/national_anthem_instrumental.oga' });
                        toast.success('à¦¬à¦¾à¦¦à§à¦¯à¦¯à¦¨à§à¦¤à§à¦° à¦¸à¦‚à¦¸à§à¦•à¦°à¦£ (à¦‡à¦¨à§à¦¸à¦Ÿà§à¦°à§à¦®à§‡à¦¨à§à¦Ÿà¦¾à¦²) à¦…à¦¡à¦¿à¦“ à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                      }}
                      className={styles.saveBtnTop}
                      style={{ whiteSpace: 'nowrap', padding: '6px 12px', fontSize: '12px', background: '#0284c7' }}
                      title="à¦¬à¦¾à¦¦à§à¦¯à¦¯à¦¨à§à¦¤à§à¦° à¦¸à¦‚à¦¸à§à¦•à¦°à¦£"
                    >
                      ðŸŽ· à¦¬à¦¾à¦¦à§à¦¯à¦¯à¦¨à§à¦¤à§à¦° à¦¸à¦‚à¦¸à§à¦•à¦°à¦£ (à¦‡à¦¨à§à¦¸à¦Ÿà§à¦°à§à¦®à§‡à¦¨à§à¦Ÿà¦¾à¦²)
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '10px', margin: '8px 0' }}>
                    <input 
                      type="text" 
                      className={styles.input}
                      placeholder="/audio/national_anthem.oga à¦…à¦¥à¦¬à¦¾ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦…à¦¡à¦¿à¦“ URL"
                      value={cmsData.nationalAnthemUrl || ''}
                      onChange={e => setCmsData({ ...cmsData, nationalAnthemUrl: e.target.value })}
                    />
                  </div>

                  <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '10px' }}>
                    à¦¹à§‹à¦®à¦ªà§‡à¦œà§‡ à¦œà¦¾à¦¤à§€à§Ÿ à¦¸à¦‚à¦—à§€à¦¤ à¦ªà§à¦²à§‡à§Ÿà¦¾à¦° à¦°à§Ÿà§‡à¦›à§‡à¥¤ à¦‰à¦ªà¦°à§‡à¦° à¦¬à¦¾à¦Ÿà¦¨ à¦¥à§‡à¦•à§‡ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦à¦•à¦Ÿà¦¿ à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦…à¦¡à¦¿à¦“ à¦¬à§‡à¦›à§‡ à¦¨à¦¿à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨ à¦…à¦¥à¦¬à¦¾ à¦†à¦ªà¦¨à¦¾à¦° à¦ªà¦›à¦¨à§à¦¦à¦®à¦¤à§‹ à¦…à¦¡à¦¿à¦“ à¦«à¦¾à¦‡à¦² à¦²à¦¿à¦‚à¦• à¦¦à¦¿à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤
                  </div>

                  <div>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>à¦²à¦¾à¦‡à¦­ à¦Ÿà§‡à¦¸à§à¦Ÿ à¦…à¦¡à¦¿à¦“ à¦ªà§à¦²à§‡à§Ÿà¦¾à¦°:</label>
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

        {/* â”€â”€ TAB: SERVICE CORNERS â”€â”€ */}
        {activeTab === 'corners' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ marginBottom: '4px' }}>
                  ðŸ›ï¸ à¦¸à§‡à¦¬à¦¾ à¦“ à¦¤à¦¥à§à¦¯ à¦•à¦°à§à¦¨à¦¾à¦° à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨ (Services & Information Grid)
                </h2>
                <p className={styles.subCardDesc}>
                  à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦¥à¦¿à¦®à§‡à¦° à§¬à¦Ÿà¦¿ à¦¬à¦•à§à¦¸à§‡à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®, à¦†à¦‡à¦•à¦¨ à¦à¦¬à¦‚ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦¬à¦•à§à¦¸à§‡à¦° à¦­à§‡à¦¤à¦°à§‡à¦° à¦²à¦¿à¦‚à¦•à¦¸à¦®à§‚à¦¹ à¦à¦–à¦¾à¦¨ à¦¥à§‡à¦•à§‡ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨à¥¤
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button 
                  type="button"
                  className={styles.addBtn}
                  style={{ marginTop: 0, padding: '8px 16px', background: '#0f766e', color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => {
                    if (window.confirm("à¦†à¦ªà¦¨à¦¿ à¦•à¦¿ à¦¨à¦¿à¦¶à§à¦šà¦¿à¦¤ à§¬à¦Ÿà¦¿ à¦•à¦°à§à¦¨à¦¾à¦°à§‡à¦° à¦¤à¦¥à§à¦¯ à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦…à¦¬à¦¸à§à¦¥à¦¾à§Ÿ à¦«à¦¿à¦°à¦¿à§Ÿà§‡ à¦¨à¦¿à¦¤à§‡ à¦šà¦¾à¦¨?")) {
                      setCmsData(prev => ({ ...prev, serviceCorners: DEFAULT_SERVICE_CORNERS }));
                      toast.success("à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦¸à§‡à¦¬à¦¾ à¦•à¦°à§à¦¨à¦¾à¦° à¦°à¦¿à¦¸à§à¦Ÿà§‹à¦° à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à¦¤à§‡ 'à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨' à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§à¦¨à¥¤");
                    }
                  }}
                >
                  <MdRefresh /> à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦•à¦°à§à¦¨à¦¾à¦° à¦°à¦¿à¦¸à§à¦Ÿà§‹à¦° à¦•à¦°à§à¦¨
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
                  <MdSave size={18} /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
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
                      à¦¬à¦•à§à¦¸ #{cIdx + 1}
                    </span>
                    <input 
                      type="text" 
                      placeholder="à¦†à¦‡à¦•à¦¨"
                      value={corner.icon || ''}
                      onChange={e => {
                        const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                        nextCorners[cIdx] = { ...nextCorners[cIdx], icon: e.target.value };
                        setCmsData(prev => ({ ...prev, serviceCorners: nextCorners }));
                      }}
                      style={{ width: '50px', padding: '6px', textAlign: 'center', fontSize: '16px', border: '1px solid #cbd5e1', borderRadius: '6px', flexShrink: 0 }}
                      title="à¦‡à¦®à§‹à¦œà¦¿ à¦¬à¦¾ à¦†à¦‡à¦•à¦¨"
                    />
                    <input 
                      type="text" 
                      placeholder="à¦¬à¦•à§à¦¸ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®"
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
                        à¦²à¦¿à¦‚à¦• à¦“ à¦¸à§‡à¦¬à¦¾à¦¸à¦®à§‚à¦¹ ({corner.items?.length || 0}à¦Ÿà¦¿):
                      </label>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>à¦¬à¦•à§à¦¸à§‡à¦° à¦­à§‡à¦¤à¦°à§‡à¦° à¦¬à¦¾à¦Ÿà¦¨à¦¸à¦®à§‚à¦¹</span>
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
                            placeholder="à¦¸à§‡à¦¬à¦¾à¦° à¦¨à¦¾à¦® (à¦¯à§‡à¦®à¦¨: à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦²à¦—à¦‡à¦¨)"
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
                            title="à¦à¦‡ à¦²à¦¿à¦‚à¦•à¦Ÿà¦¿ à¦®à§à¦›à§‡ à¦«à§‡à¦²à§à¦¨"
                          >
                            <MdDelete />
                          </button>
                        </div>

                        {/* Row 2: Link URL input + Quick Link Preset Dropdown */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input 
                            type="text" 
                            placeholder="à¦²à¦¿à¦‚à¦• (à¦¯à§‡à¦®à¦¨ /portalerp à¦¬à¦¾ #notices)"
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
                            title="à¦°à§‡à¦¡à¦¿à¦®à§‡à¦¡ à¦ªà§‡à¦œ à¦²à¦¿à¦‚à¦• à¦¨à¦¿à¦°à§à¦¬à¦¾à¦šà¦¨ à¦•à¦°à§à¦¨"
                          >
                            <option value="">âš¡ à¦•à§à¦‡à¦• à¦ªà§‡à¦œ à¦²à¦¿à¦‚à¦•...</option>
                            <option value="/page/results">ðŸ“Š à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦«à¦²à¦¾à¦«à¦² (à¦°à§‡à¦œà¦¾à¦²à§à¦Ÿ à¦ªà§‡à¦œ)</option>
                            <option value="/page/downloads">ðŸ“¥ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦ªà§‡à¦œ</option>
                            <option value="/portalerp?tab=student">ðŸŽ“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦²</option>
                            <option value="/portalerp?tab=teacher">ðŸ‘¨â€ðŸ« à¦¶à¦¿à¦•à§à¦·à¦• à¦ªà§‹à¦°à§à¦Ÿà¦¾à¦²</option>
                            <option value="/schoolerp">ðŸ« à¦¸à§à¦•à§à¦² à¦‡à¦†à¦°à¦ªà¦¿ à¦²à¦—à¦‡à¦¨</option>
                            <option value="#admission">ðŸ“ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦«à¦°à¦®</option>
                            <option value="#achievers">ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾</option>
                            <option value="#notices">ðŸ“¢ à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡</option>
                            <option value="#about">â„¹ï¸ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿</option>
                            <option value="#gallery">ðŸ–¼ï¸ à¦«à¦Ÿà§‹ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿</option>
                            <option value="#teachers">ðŸ‘¨â€ðŸ« à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¸à§à¦Ÿà¦¾à¦« à¦¤à¦¾à¦²à¦¿à¦•à¦¾</option>
                            <option value="#contact">ðŸ“ž à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦“ à¦¹à§‡à¦²à§à¦ªà¦¡à§‡à¦¸à§à¦•</option>
                          </select>
                        </div>
                      </div>
                    ))}

                    <button 
                      type="button"
                      onClick={() => {
                        const nextCorners = [...(cmsData.serviceCorners || DEFAULT_SERVICE_CORNERS)];
                        const nextItems = [...(nextCorners[cIdx].items || []), { title: 'à¦¨à¦¤à§à¦¨ à¦¸à§‡à¦¬à¦¾ à¦²à¦¿à¦‚à¦•', url: '#about' }];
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
                      <MdAdd /> à¦¨à¦¤à§à¦¨ à¦²à¦¿à¦‚à¦• à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Save Bar */}
            <div style={{ marginTop: '24px', padding: '16px 20px', background: '#f1f5f9', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', border: '1px solid #cbd5e1' }}>
              <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                ðŸ’¡ à¦Ÿà¦¿à¦ª: à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦•à¦°à§à¦¨à¦¾à¦°à§‡à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® à¦¬à¦¾ à¦²à¦¿à¦‚à¦• à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨à§‡à¦° à¦ªà¦° à¦¨à¦¿à¦šà§‡à¦° à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦•à§à¦²à¦¿à¦• à¦•à¦°à§‡ à¦•à§à¦²à¦¾à¦‰à¦¡à§‡ à¦¸à§‡à¦­ à¦•à¦°à§à¦¨à¥¤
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
                <MdSave size={18} /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
              </button>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB 4: ABOUT US & STATS â”€â”€ */}
        {activeTab === 'about' && (
          <div>
            <h2 className={styles.sectionHeading}>à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦“ à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨</h2>
            <div className={styles.formGrid}>
              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®</label>
                <input 
                  type="text" 
                  className={styles.input}
                  value={cmsData.about.title}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, title: e.target.value } })}
                />
              </div>

              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦®à§‚à¦² à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦“ à¦‡à¦¤à¦¿à¦¹à¦¾à¦¸</label>
                <textarea 
                  rows="4" 
                  className={styles.textarea}
                  value={cmsData.about.description}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, description: e.target.value } })}
                />
              </div>

              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>à¦²à¦•à§à¦·à§à¦¯ à¦“ à¦‰à¦¦à§à¦¦à§‡à¦¶à§à¦¯ (Vision / Mission)</label>
                <textarea 
                  rows="3" 
                  className={styles.textarea}
                  value={cmsData.about.vision}
                  onChange={e => setCmsData({ ...cmsData, about: { ...cmsData.about, vision: e.target.value } })}
                />
              </div>

              {/* 4 Stats */}
              <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                <label className={styles.label}>à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨ à¦•à¦¾à¦‰à¦¨à§à¦Ÿà¦¾à¦°à¦¸à¦®à§‚à¦¹</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px' }}>
                  {(cmsData.about.stats || []).map((st, sIdx) => (
                    <div key={sIdx} style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                      <input 
                        type="text" 
                        placeholder="à¦®à¦¾à¦¨ (à¦¯à§‡à¦®à¦¨ à§§à§¨à§¦à§¦+)"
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
                        placeholder="à¦²à§‡à¦¬à§‡à¦² (à¦¯à§‡à¦®à¦¨ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€)"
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
                      âš¡ à¦¹à§‹à¦®à¦ªà§‡à¦œ à¦²à¦¾à¦‡à¦­ à¦…à§à¦¯à¦¾à¦¨à¦¿à¦®à§‡à¦Ÿà§‡à¦¡ à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨ à¦•à¦¾à¦‰à¦¨à§à¦Ÿà¦¾à¦° (Milestone Counters)
                    </h4>
                    <span style={{ fontSize: '12px', color: '#15803d' }}>
                      à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦“ à¦®à¦¡à¦¾à¦°à§à¦¨ à¦¥à¦¿à¦®à§‡à¦° à¦¹à§‹à¦®à¦ªà§‡à¦œà§‡ à¦¬à§œ à¦•à¦°à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à§ªà¦Ÿà¦¿ à¦®à§‚à¦² à¦®à¦¾à¦‡à¦²à¦«à¦²à¦• à¦“ à¦…à¦°à§à¦œà¦¨
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCmsData(prev => ({ ...prev, milestoneCounters: DEFAULT_STATS_COUNTERS }))}
                    style={{ background: '#ffffff', border: '1px solid #86efac', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', color: '#15803d', cursor: 'pointer', fontWeight: 600 }}
                  >
                    ðŸ”„ à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦•à¦¾à¦‰à¦¨à§à¦Ÿà¦¾à¦° à¦°à¦¿à¦¸à§‡à¦Ÿ
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                  {(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS).map((mc, mIdx) => (
                    <div key={mc.id || mIdx} style={{ background: '#ffffff', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                        <input
                          type="text"
                          title="à¦†à¦‡à¦•à¦¨ à¦¬à¦¾ à¦‡à¦®à§‹à¦œà¦¿"
                          placeholder="à¦†à¦‡à¦•à¦¨"
                          style={{ width: '45px', textAlign: 'center', fontSize: '18px' }}
                          className={styles.input}
                          value={mc.icon || 'ðŸŽ“'}
                          onChange={e => {
                            const next = [...(cmsData.milestoneCounters || DEFAULT_STATS_COUNTERS)];
                            next[mIdx] = { ...next[mIdx], icon: e.target.value };
                            setCmsData({ ...cmsData, milestoneCounters: next });
                          }}
                        />
                        <input
                          type="text"
                          placeholder="à¦®à¦¾à¦¨ (à¦¯à§‡à¦®à¦¨ à§§à§«à§¦à§¦+)"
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
                        placeholder="à¦²à§‡à¦¬à§‡à¦² (à¦¯à§‡à¦®à¦¨ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€)"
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
                        placeholder="à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¿à¦¬à¦°à¦£ (à¦¯à§‡à¦®à¦¨ à¦ªà§à¦²à§‡ à¦¥à§‡à¦•à§‡ à¦¦à¦¶à¦® à¦¶à§à¦°à§‡à¦£à¦¿)"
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
                <MdSave size={18} /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦“ à¦ªà¦°à¦¿à¦¸à¦‚à¦–à§à¦¯à¦¾à¦¨ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
              </button>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB 5: GALLERY â”€â”€ */}
        {activeTab === 'gallery' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2 className={styles.sectionHeading} style={{ margin: 0 }}>à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸ à¦«à¦Ÿà§‹ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿</h2>
              <label className={styles.uploadBtn}>
                <MdAdd /> {uploadingField === 'galleryNew' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦¨à¦¤à§à¦¨ à¦›à¦¬à¦¿ à¦¯à§‹à¦— à¦•à¦°à§à¦¨'}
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
                      <MdDelete /> à¦®à§à¦›à§‡ à¦«à§‡à¦²à§à¦¨
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* â”€â”€ VIDEO GALLERY SECTION â”€â”€ */}
            <div style={{ marginTop: '45px', borderTop: '2px dashed #cbd5e1', paddingTop: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <MdVideocam style={{ color: '#ef4444' }} /> à¦•à§à¦¯à¦¾à¦®à§à¦ªà¦¾à¦¸ à¦­à¦¿à¦¡à¦¿à¦“ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿ (YouTube Videos)
                  </h2>
                  <p className={styles.subCardDesc}>
                    à¦‡à¦®à§‡à¦œ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿à¦° à¦¨à¦¿à¦šà§‡ à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦­à¦¿à¦¡à¦¿à¦“ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨à§‡à¦° à¦¸à§à¦¬à¦¿à¦§à¦¾à¥¤ à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦²à¦¿à¦‚à¦• à¦¬à¦¸à¦¿à§Ÿà§‡ à¦¦à¦¿à¦²à§‡à¦‡ à¦­à¦¿à¦¡à¦¿à¦“ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤
                  </p>
                </div>
                
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={() => {
                    const currentVideos = Array.isArray(cmsData.videoGallery) ? [...cmsData.videoGallery] : [];
                    setCmsData({
                      ...cmsData,
                      videoGallery: [...currentVideos, { url: '', title: `à¦¨à¦¤à§à¦¨ à¦­à¦¿à¦¡à¦¿à¦“ #${currentVideos.length + 1}` }]
                    });
                  }}
                  style={{ marginTop: 0 }}
                >
                  <MdAdd /> + à¦¨à¦¤à§à¦¨ à¦­à¦¿à¦¡à¦¿à¦“ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                </button>
              </div>

              {/* Toggle 1: Show/Hide Video Gallery */}
              <div style={{ padding: '16px 20px', background: cmsData.showVideoGallery ? '#f0fdf4' : '#fef2f2', border: `1px solid ${cmsData.showVideoGallery ? '#bbf7d0' : '#fecaca'}`, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', marginBottom: '20px' }}>
                <div>
                  <strong style={{ fontSize: '15px', color: cmsData.showVideoGallery ? '#166534' : '#991b1b', display: 'block', marginBottom: '3px' }}>
                    {cmsData.showVideoGallery ? 'âœ“ à¦­à¦¿à¦¡à¦¿à¦“ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦šà¦¾à¦²à§ à¦°à§Ÿà§‡à¦›à§‡' : 'âœ• à¦­à¦¿à¦¡à¦¿à¦“ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦¬à¦¨à§à¦§ (à¦¹à¦¾à¦‡à¦¡) à¦°à§Ÿà§‡à¦›à§‡'}
                  </strong>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    {cmsData.showVideoGallery 
                      ? 'à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦«à¦Ÿà§‹ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿à¦° à¦¨à¦¿à¦šà§‡ à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦­à¦¿à¦¡à¦¿à¦“ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤' 
                      : 'à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦­à¦¿à¦¡à¦¿à¦“ à¦¸à§‡à¦•à¦¶à¦¨à¦Ÿà¦¿ à¦²à§à¦•à¦¾à¦¨à§‹ à¦¥à¦¾à¦•à¦¬à§‡à¥¤ à¦šà¦¾à¦‡à¦²à§‡ à¦¯à§‡à¦•à§‹à¦¨à§‹ à¦¸à¦®à§Ÿ à¦šà¦¾à¦²à§ à¦•à¦°à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤'}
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
                    {cmsData.showVideoGallery ? 'à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦šà¦¾à¦²à§' : 'à¦¹à¦¾à¦‡à¦¡ à¦•à¦°à¦¾'}
                  </span>
                </label>
              </div>

              {/* Title & Subtitle Config */}
              <div className={styles.subCard} style={{ marginBottom: '20px' }}>
                <div className={styles.subCardHeader}>
                  <h3 className={styles.subCardTitle}>ðŸ“ à¦­à¦¿à¦¡à¦¿à¦“ à¦¸à§‡à¦•à¦¶à¦¨ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® à¦“ à¦¬à¦¿à¦¬à¦°à¦£</h3>
                </div>
                <div className={styles.formGrid}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>à¦¸à§‡à¦•à¦¶à¦¨ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®</label>
                    <input 
                      type="text" 
                      className={styles.input}
                      value={cmsData.videoGalleryTitle || ''}
                      onChange={e => setCmsData({ ...cmsData, videoGalleryTitle: e.target.value })}
                      placeholder="à¦¯à§‡à¦®à¦¨: à¦†à¦®à¦¾à¦¦à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“ à¦šà¦¿à¦¤à§à¦°"
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>à¦¸à¦¾à¦¬-à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® / à¦¬à¦¾à¦°à§à¦¤à¦¾</label>
                    <input 
                      type="text" 
                      className={styles.input}
                      value={cmsData.videoGallerySubtitle || ''}
                      onChange={e => setCmsData({ ...cmsData, videoGallerySubtitle: e.target.value })}
                      placeholder="à¦¯à§‡à¦®à¦¨: à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦¬à¦¿à¦­à¦¿à¦¨à§à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦“ à¦…à¦¨à§à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦­à¦¿à¦¡à¦¿à¦“à¦šà¦¿à¦¤à§à¦°"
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
                          <FaYoutube style={{ color: '#ef4444', fontSize: '16px' }} /> à¦­à¦¿à¦¡à¦¿à¦“ #{vIdx + 1}
                        </span>
                        <button 
                          type="button"
                          className={styles.deleteBtn}
                          style={{ padding: '3px 8px', fontSize: '12px' }}
                          onClick={() => {
                            const nextV = (cmsData.videoGallery || []).filter((_, i) => i !== vIdx);
                            setCmsData({ ...cmsData, videoGallery: nextV });
                          }}
                          title="à¦à¦‡ à¦­à¦¿à¦¡à¦¿à¦“à¦Ÿà¦¿ à¦®à§à¦›à§‡ à¦«à§‡à¦²à§à¦¨"
                        >
                          <MdDelete /> à¦®à§à¦›à§à¦¨
                        </button>
                      </div>

                      {/* Thumbnail Preview */}
                      {thumb ? (
                        <div style={{ position: 'relative', width: '100%', height: '140px', borderRadius: '8px', overflow: 'hidden', background: '#000' }}>
                          <img src={thumb} alt={vItem.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.3)' }}>
                            <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#ef4444', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>â–¶</div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ width: '100%', height: '100px', borderRadius: '8px', background: '#f8fafc', border: '1px dashed #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '13px' }}>
                          à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦²à¦¿à¦‚à¦• à¦¦à¦¿à¦²à§‡ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦¦à§‡à¦–à¦¤à§‡ à¦ªà¦¾à¦¬à§‡à¦¨
                        </div>
                      )}

                      <div className={styles.formGroup} style={{ marginBottom: 0 }}>
                        <label className={styles.label} style={{ fontSize: '12px' }}>à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦²à¦¿à¦‚à¦• (YouTube URL)</label>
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
                        <label className={styles.label} style={{ fontSize: '12px' }}>à¦­à¦¿à¦¡à¦¿à¦“à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title)</label>
                        <input 
                          type="text" 
                          className={styles.input}
                          placeholder="à¦¯à§‡à¦®à¦¨: à¦¬à¦¾à¦°à§à¦·à¦¿à¦• à¦•à§à¦°à§€à§œà¦¾ à¦ªà§à¦°à¦¤à¦¿à¦¯à§‹à¦—à¦¿à¦¤à¦¾"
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

        {/* â”€â”€ TAB: TEACHERS & STAFF â”€â”€ */}
        {activeTab === 'teachers' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0 }}>ðŸ‘¨â€ðŸ« à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦¸à§‡à¦Ÿà¦¿à¦‚</h2>
                <p className={styles.subCardDesc}>à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿à¦° à¦¨à¦¿à¦šà§‡ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€à¦¦à§‡à¦° à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦¬à¦¾ à¦¹à¦¾à¦‡à¦¡ à¦•à¦°à§à¦¨à¥¤</p>
              </div>
              <button 
                type="button" 
                onClick={() => navigate('/dashboard/hr')}
                className={styles.uploadBtn}
                style={{ background: '#0284c7', borderColor: '#0284c7', textDecoration: 'none' }}
              >
                ðŸ‘¨â€ðŸ’¼ à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¸à§à¦Ÿà¦¾à¦« à¦®à§à¦¯à¦¾à¦¨à§‡à¦œ à¦•à¦°à§à¦¨ â†—
              </button>
            </div>

            {/* SubCard 1: Display Toggle & Visibility */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}>ðŸ‘ï¸ à¦¸à§‡à¦•à¦¶à¦¨ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦¨à¦¿à§Ÿà¦¨à§à¦¤à§à¦°à¦£ (Visibility)</h3>
                  <p className={styles.subCardDesc}>à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿à¦° à¦¨à¦¿à¦š à¦¥à§‡à¦•à§‡ à¦à¦‡ à¦¸à§‡à¦•à¦¶à¦¨à¦Ÿà¦¿ à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦šà¦¾à¦²à§ à¦¬à¦¾ à¦¬à¦¨à§à¦§ (à¦¹à¦¾à¦‡à¦¡) à¦•à¦°à§‡ à¦°à¦¾à¦–à¦¤à§‡ à¦ªà¦¾à¦°à¦¬à§‡à¦¨à¥¤</p>
                </div>
              </div>

              <div style={{ padding: '16px 20px', background: cmsData.showTeachersSection !== false ? '#f0fdf4' : '#fef2f2', border: `1px solid ${cmsData.showTeachersSection !== false ? '#bbf7d0' : '#fecaca'}`, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: '15px', color: cmsData.showTeachersSection !== false ? '#166534' : '#991b1b', display: 'block', marginBottom: '4px' }}>
                    {cmsData.showTeachersSection !== false ? 'âœ… à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¸à§à¦Ÿà¦¾à¦« à¦¸à§‡à¦•à¦¶à¦¨ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦šà¦¾à¦²à§ à¦°à§Ÿà§‡à¦›à§‡' : 'ðŸš« à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦¸à§à¦Ÿà¦¾à¦« à¦¸à§‡à¦•à¦¶à¦¨ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦¹à¦¾à¦‡à¦¡ à¦•à¦°à¦¾ à¦°à§Ÿà§‡à¦›à§‡'}
                  </strong>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    {cmsData.showTeachersSection !== false ? 'à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦—à§à¦¯à¦¾à¦²à¦¾à¦°à¦¿à¦° à¦ à¦¿à¦• à¦¨à¦¿à¦šà§‡ à§¨ à¦¸à¦¾à¦°à¦¿à¦¤à§‡ à§ª+à§ª = à§® à¦œà¦¨ à¦•à¦°à§‡ à¦¶à¦¿à¦•à§à¦·à¦• à¦ªà§à¦°à¦¿à¦®à¦¿à§Ÿà¦¾à¦® à¦•à¦¾à¦°à§à¦¡à§‡ à¦ªà§‡à¦œà¦¿à¦¨à§‡à¦¶à¦¨ à¦¸à¦¹ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦šà§à¦›à§‡à¥¤' : 'à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦­à¦¿à¦œà¦¿à¦Ÿà¦°à¦¦à§‡à¦° à¦•à¦¾à¦›à§‡ à¦à¦‡ à¦¸à§‡à¦•à¦¶à¦¨à¦Ÿà¦¿ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡ à¦¨à¦¾à¥¤'}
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
                    {cmsData.showTeachersSection !== false ? 'à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦šà¦¾à¦²à§' : 'à¦¹à¦¾à¦‡à¦¡ à¦•à¦°à¦¾'}
                  </span>
                </label>
              </div>

              {/* Toggle 2: Show/Hide Mobile Numbers */}
              <div style={{ marginTop: '12px', padding: '14px 20px', background: cmsData.showTeacherPhone ? '#f0fdf4' : '#f8fafc', border: `1px solid ${cmsData.showTeacherPhone ? '#bbf7d0' : '#e2e8f0'}`, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
                <div>
                  <strong style={{ fontSize: '14.5px', color: cmsData.showTeacherPhone ? '#166534' : '#0f172a', display: 'block', marginBottom: '3px' }}>
                    ðŸ“± à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦° à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ (Show Teacher Phone Numbers)
                  </strong>
                  <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                    {cmsData.showTeacherPhone 
                      ? 'à¦Ÿà¦¿à¦šà¦¾à¦°à¦¦à§‡à¦° à¦•à¦¾à¦°à§à¦¡à§‡ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦•à¦² à¦•à¦°à¦¾à¦° à¦¬à¦¾à¦Ÿà¦¨ à¦“ à¦«à§‹à¦¨ à¦¨à¦®à§à¦¬à¦° à¦¦à§ƒà¦¶à§à¦¯à¦®à¦¾à¦¨ à¦¥à¦¾à¦•à¦¬à§‡à¥¤' 
                      : 'à¦—à§‹à¦ªà¦¨à§€à§Ÿà¦¤à¦¾à¦° à¦¸à§à¦¬à¦¾à¦°à§à¦¥à§‡ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦° à¦“ à¦•à¦² à¦¬à¦¾à¦Ÿà¦¨ à¦¹à¦¾à¦‡à¦¡ (à¦²à§à¦•à¦¾à¦¨à§‹) à¦¥à¦¾à¦•à¦¬à§‡à¥¤'}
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
                    {cmsData.showTeacherPhone ? 'à¦¨à¦®à§à¦¬à¦° à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦šà¦¾à¦²à§' : 'à¦¨à¦®à§à¦¬à¦° à¦¹à¦¾à¦‡à¦¡ à¦•à¦°à¦¾'}
                  </span>
                </label>
              </div>
            </div>

            {/* SubCard 2: Titles and Filter Options */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}>ðŸ“ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® à¦“ à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦° à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨</h3>
                  <p className={styles.subCardDesc}>à¦¸à§‡à¦•à¦¶à¦¨à§‡à¦° à¦®à§‚à¦² à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®, à¦¸à¦¾à¦¬-à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦² à¦à¦¬à¦‚ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨à§‡à¦° à¦§à¦°à¦¨ à¦¨à¦¿à¦°à§à¦§à¦¾à¦°à¦£ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¸à§‡à¦•à¦¶à¦¨à§‡à¦° à¦®à§‚à¦² à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Section Title)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿"
                    value={cmsData.teachersSectionTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, teachersSectionTitle: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦«à¦¿à¦²à§à¦Ÿà¦¾à¦° (Display Filter)</label>
                  <select
                    className={styles.input}
                    value={cmsData.teachersDisplayFilter || 'all'}
                    onChange={e => setCmsData({ ...cmsData, teachersDisplayFilter: e.target.value })}
                  >
                    <option value="all">à¦¸à¦•à¦² à¦¶à¦¿à¦•à§à¦·à¦• à¦“ à¦•à¦°à§à¦®à¦šà¦¾à¦°à§€ (All Faculty & Staff)</option>
                    <option value="teachers_only">à¦¶à§à¦§à§à¦®à¦¾à¦¤à§à¦° à¦¶à¦¿à¦•à§à¦·à¦•à¦¬à§ƒà¦¨à§à¦¦ (Teachers Only)</option>
                  </select>
                </div>
              </div>

              <div className={styles.formGroup} style={{ marginTop: '14px' }}>
                <label className={styles.label}>à¦¸à¦¾à¦¬-à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦² à¦¬à¦¾ à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¿à¦¬à¦°à¦£ (Subtitle)</label>
                <input 
                  type="text" 
                  className={styles.input}
                  placeholder="à¦œà§à¦žà¦¾à¦¨, à¦®à§‚à¦²à§à¦¯à¦¬à§‹à¦§ à¦“ à¦¦à¦•à§à¦·à¦¤à¦¾à¦° à¦†à¦²à§‹à§Ÿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦­à¦¬à¦¿à¦·à§à¦¯à§Ž à¦—à§œà¦¾à¦° à¦¨à¦¿à¦¬à§‡à¦¦à¦¿à¦¤à¦ªà§à¦°à¦¾à¦£ à¦•à¦¾à¦°à¦¿à¦—à¦°"
                  value={cmsData.teachersSectionSubtitle || ''}
                  onChange={e => setCmsData({ ...cmsData, teachersSectionSubtitle: e.target.value })}
                />
              </div>
            </div>

            {/* SubCard 3: Data Source Information */}
            <div className={styles.subCard} style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <span style={{ fontSize: '28px' }}>ðŸ’¡</span>
                <div>
                  <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: '0 0 6px 0' }}>
                    à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦¨à¦¾à¦®, à¦›à¦¬à¦¿ à¦“ à¦ªà¦¦à¦¬à¦¿ à¦•à§‹à¦¥à¦¾ à¦¥à§‡à¦•à§‡ à¦†à¦¸à¦›à§‡?
                  </h4>
                  <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 12px 0' }}>
                    à¦à¦‡ à¦•à¦¾à¦°à§à¦¡à¦—à§à¦²à§‹à¦° à¦¤à¦¥à§à¦¯ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦†à¦ªà¦¨à¦¾à¦° à¦¸à¦«à¦Ÿà¦“à§Ÿà§à¦¯à¦¾à¦°à§‡à¦° <strong>'HR & Payroll'</strong> à¦®à¦¡à¦¿à¦‰à¦² à¦¥à§‡à¦•à§‡ à¦°à¦¿à§Ÿà§‡à¦²-à¦Ÿà¦¾à¦‡à¦®à§‡ à¦†à¦¸à¦›à§‡à¥¤ à¦¨à¦¤à§à¦¨ à¦•à§‹à¦¨à§‹ à¦¶à¦¿à¦•à§à¦·à¦• à¦¬à¦¾ à¦¸à§à¦Ÿà¦¾à¦«à§‡à¦° à¦›à¦¬à¦¿ à¦¯à§à¦•à§à¦¤ à¦•à¦°à¦¾, à¦ªà¦¦à¦¬à¦¿ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à¦¾ à¦•à¦¿à¦‚à¦¬à¦¾ à¦«à§‹à¦¨ à¦¨à¦®à§à¦¬à¦° à¦†à¦ªà¦¡à§‡à¦Ÿ à¦•à¦°à¦¤à§‡ à¦¬à¦¾à¦®à¦ªà¦¾à¦¶à§‡à¦° à¦®à§‡à¦¨à§ à¦¥à§‡à¦•à§‡ <strong>HR & Payroll</strong>-à¦ à¦—à¦¿à§Ÿà§‡ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨à¥¤ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦¤à¦¾ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦†à¦ªà¦¡à§‡à¦Ÿ à¦¹à§Ÿà§‡ à¦¯à¦¾à¦¬à§‡à¥¤
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard/hr')}
                    className={styles.saveBtn}
                    style={{ padding: '8px 16px', fontSize: '13px', width: 'auto' }}
                  >
                    ðŸ‘¨â€ðŸ’¼ HR & Payroll-à¦ à¦—à¦¿à§Ÿà§‡ à¦¶à¦¿à¦•à§à¦·à¦• à¦¤à¦¥à§à¦¯ à¦¹à¦¾à¦²à¦¨à¦¾à¦—à¦¾à¦¦ à¦•à¦°à§à¦¨ â†—
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB: ACHIEVERS (à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾) â”€â”€ */}
        {activeTab === 'achievers' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FaTrophy style={{ color: '#eab308' }} /> à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Hall of Fame)
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                  à¦à¦¸à¦à¦¸à¦¸à¦¿, à¦¦à¦¾à¦–à¦¿à¦², à¦¬à§ƒà¦¤à§à¦¤à¦¿ à¦“ à¦ªà¦¾à¦¬à¦²à¦¿à¦• à¦ªà¦°à§€à¦•à§à¦·à¦¾à§Ÿ à¦¶à§€à¦°à§à¦· à¦«à¦²à¦¾à¦«à¦² à¦…à¦°à§à¦œà¦¨à¦•à¦¾à¦°à§€ à¦•à§ƒà¦¤à§€ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦¦à§‡à¦° à¦ªà§à¦°à§‹à¦«à¦¾à¦‡à¦² à¦“ à¦…à¦°à§à¦œà¦¨à¥¤
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCmsData(prev => ({ ...prev, achievers: DEFAULT_ACHIEVERS }))}
                  style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 14px', fontSize: '12.5px', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
                >
                  ðŸ”„ à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦²à§‹à¦¡ à¦•à¦°à§à¦¨
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const newAchiever = {
                      id: `ach_${Date.now()}`,
                      name: '',
                      nameEn: '',
                      exam: 'à¦à¦¸à¦à¦¸à¦¸à¦¿ à¦ªà¦°à§€à¦•à§à¦·à¦¾ (SSC)',
                      year: 'à§¨à§¦à§¨à§¬',
                      gpa: 'à§«.à§¦à§¦ (Golden A+)',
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
                  <MdAdd /> à¦¨à¦¤à§à¦¨ à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                </button>
              </div>
            </div>

            {/* Section Title Input */}
            <div className={styles.subCard} style={{ marginBottom: '20px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>à¦¸à§‡à¦•à¦¶à¦¨à§‡à¦° à¦®à§‚à¦² à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={cmsData.achieversTitle || ''}
                  onChange={e => setCmsData({ ...cmsData, achieversTitle: e.target.value })}
                  placeholder="à¦¯à§‡à¦®à¦¨: ðŸ† à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦“ à¦®à§‡à¦§à¦¾ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ (Hall of Fame)"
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
                        #{idx + 1} {ach.name || 'à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€'}
                      </span>
                      {ach.gpa && (
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#006a4e' }}>
                          ðŸ† {ach.gpa}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`à¦†à¦ªà¦¨à¦¿ à¦•à¦¿ "${ach.name || 'à¦à¦‡ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€'}"-à¦•à§‡ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦¥à§‡à¦•à§‡ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¤à§‡ à¦šà¦¾à¦¨?`)) {
                          const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                          next.splice(idx, 1);
                          setCmsData({ ...cmsData, achievers: next });
                        }
                      }}
                      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <MdDelete /> à¦¡à¦¿à¦²à¦¿à¦Ÿ à¦•à¦°à§à¦¨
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
                            ðŸŽ“
                          </div>
                        )}
                      </div>
                      <label style={{ display: 'inline-block', background: '#006a4e', color: '#ffffff', padding: '4px 10px', borderRadius: '4px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>
                        {uploadingField === `achieverImg_${idx}` ? 'à¦†à¦ªà¦²à§‹à¦¡...' : 'à¦›à¦¬à¦¿ à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨'}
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
                        <label className={styles.label}>à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦¨à¦¾à¦® (à¦¬à¦¾à¦‚à¦²à¦¾) *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.name || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à¦¤à¦¾à¦¨à¦­à§€à¦° à¦†à¦¹à¦®à§‡à¦¦"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>à¦ªà¦°à§€à¦•à§à¦·à¦¾ à¦¬à¦¾ à¦…à¦°à§à¦œà¦¨à§‡à¦° à¦¨à¦¾à¦® *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.exam || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], exam: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à¦à¦¸à¦à¦¸à¦¸à¦¿ à¦ªà¦°à§€à¦•à§à¦·à¦¾ / à¦Ÿà§à¦¯à¦¾à¦²à§‡à¦¨à§à¦Ÿà¦ªà§à¦² à¦¬à§ƒà¦¤à§à¦¤à¦¿"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>à¦œà¦¿à¦ªà¦¿à¦ à¦¬à¦¾ à¦¸à§à¦¬à§€à¦•à§ƒà¦¤à¦¿ *</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.gpa || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], gpa: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à§«.à§¦à§¦ (Golden A+)"
                          required
                        />
                      </div>

                      <div>
                        <label className={styles.label}>à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.year || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], year: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à§¨à§¦à§¨à§«"
                        />
                      </div>

                      <div>
                        <label className={styles.label}>à¦°à§‹à¦² à¦¬à¦¾ à¦°à§‡à¦œà¦¿ à¦¨à¦®à§à¦¬à¦° (à¦à¦šà§à¦›à¦¿à¦•)</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.roll || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], roll: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à§§à§¦à§¨à§§à§ªà§«"
                        />
                      </div>

                      <div>
                        <label className={styles.label}>à¦›à¦¬à¦¿à¦° à¦¸à¦°à¦¾à¦¸à¦°à¦¿ URL</label>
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
                        <label className={styles.label}>à¦…à¦¨à§à¦ªà§à¦°à§‡à¦°à¦£à¦¾à¦¦à¦¾à§Ÿà¦• à¦‰à¦•à§à¦¤à¦¿ / à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦…à¦¨à§à¦­à§‚à¦¤à¦¿</label>
                        <input
                          type="text"
                          className={styles.input}
                          value={ach.quote || ''}
                          onChange={e => {
                            const next = [...(cmsData.achievers || DEFAULT_ACHIEVERS)];
                            next[idx] = { ...next[idx], quote: e.target.value };
                            setCmsData({ ...cmsData, achievers: next });
                          }}
                          placeholder="à¦¯à§‡à¦®à¦¨: à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦†à¦¨à§à¦¤à¦°à¦¿à¦• à¦¦à¦¿à¦•à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾ à¦“ à¦•à¦ à§‹à¦° à¦ªà¦°à¦¿à¦¶à§à¦°à¦®à¦‡ à¦†à¦®à¦¾à¦° à¦¸à§‡à¦°à¦¾ à¦­à¦¿à¦¤à§à¦¤à¦¿..."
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
                <MdSave size={18} /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦•à§ƒà¦¤à¦¿ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
              </button>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB: DOWNLOADS (à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°) â”€â”€ */}
        {activeTab === 'downloads' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MdFileDownload style={{ color: '#006a4e', fontSize: '26px' }} /> à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°
                </h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                  à¦•à§à¦²à¦¾à¦¸ à¦°à§à¦Ÿà¦¿à¦¨, à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸, à¦›à§à¦Ÿà¦¿à¦° à¦¤à¦¾à¦²à¦¿à¦•à¦¾, à¦ªà§à¦°à¦¸à¦ªà§‡à¦•à§à¦Ÿà¦¾à¦¸ à¦“ à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦«à¦°à¦®à§‡à¦° à¦“à§Ÿà¦¾à¦¨-à¦•à§à¦²à¦¿à¦• à¦ªà¦¿à¦¡à¦¿à¦à¦« à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦²à¦¿à¦‚à¦•à¥¤
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCmsData(prev => ({ ...prev, academicDownloads: DEFAULT_DOWNLOADS }))}
                  style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 14px', fontSize: '12.5px', color: '#475569', cursor: 'pointer', fontWeight: 600 }}
                >
                  ðŸ”„ à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦¤à¦¾à¦²à¦¿à¦•à¦¾ à¦²à§‹à¦¡ à¦•à¦°à§à¦¨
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
                      fileSize: 'à§§.à§¦ MB'
                    };
                    setCmsData(prev => ({
                      ...prev,
                      academicDownloads: [newDownload, ...(prev.academicDownloads || [])]
                    }));
                  }}
                  className={styles.addBtn}
                  style={{ margin: 0 }}
                >
                  <MdAdd /> à¦¨à¦¤à§à¦¨ à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦«à¦¾à¦‡à¦² à¦¯à§‹à¦— à¦•à¦°à§à¦¨
                </button>
              </div>
            </div>

            {/* Section Title Input */}
            <div className={styles.subCard} style={{ marginBottom: '20px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>à¦¸à§‡à¦•à¦¶à¦¨à§‡à¦° à¦®à§‚à¦² à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title)</label>
                <input
                  type="text"
                  className={styles.input}
                  value={cmsData.downloadsTitle || ''}
                  onChange={e => setCmsData({ ...cmsData, downloadsTitle: e.target.value })}
                  placeholder="à¦¯à§‡à¦®à¦¨: ðŸ“¥ à¦à¦•à¦¾à¦¡à§‡à¦®à¦¿à¦• à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦°"
                />
              </div>
            </div>

            {/* Downloads List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {(cmsData.academicDownloads || DEFAULT_DOWNLOADS).map((dl, idx) => (
                <div key={dl.id || idx} style={{ background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '16px', boxShadow: '0 2px 6px rgba(0,0,0,0.03)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', borderBottom: '1px dashed #e2e8f0', paddingBottom: '8px' }}>
                    <span style={{ background: '#e0f2fe', color: '#0369a1', fontWeight: 800, padding: '3px 10px', borderRadius: '16px', fontSize: '12px' }}>
                      #{idx + 1} â€¢ {dl.category || 'Syllabus'}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`à¦†à¦ªà¦¨à¦¿ à¦•à¦¿ "${dl.title || 'à¦à¦‡ à¦«à¦¾à¦‡à¦²'}"-à¦Ÿà¦¿ à¦®à§à¦›à§‡ à¦«à§‡à¦²à¦¤à§‡ à¦šà¦¾à¦¨?`)) {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next.splice(idx, 1);
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }
                      }}
                      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '5px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      <MdDelete /> à¦¡à¦¿à¦²à¦¿à¦Ÿ à¦•à¦°à§à¦¨
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                    <div style={{ gridColumn: 'span 2' }}>
                      <label className={styles.label}>à¦«à¦¾à¦‡à¦²à§‡à¦° à¦¨à¦¾à¦® à¦¬à¦¾ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® *</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.title || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="à¦¯à§‡à¦®à¦¨: à¦¬à¦¾à¦°à§à¦·à¦¿à¦• à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ à¦“ à¦®à¦¾à¦¨à¦¬à¦¨à§à¦Ÿà¦¨ (à§¨à§¦à§¨à§¬)"
                        required
                      />
                    </div>

                    <div>
                      <label className={styles.label}>à¦•à§à¦¯à¦¾à¦Ÿà¦¾à¦—à¦°à¦¿</label>
                      <select
                        className={styles.select}
                        value={dl.category || 'Syllabus'}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], category: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                      >
                        <option value="Syllabus">à¦¸à¦¿à¦²à§‡à¦¬à¦¾à¦¸ (Syllabus)</option>
                        <option value="Routine">à¦•à§à¦²à¦¾à¦¸ à¦°à§à¦Ÿà¦¿à¦¨ (Routine)</option>
                        <option value="Calendar">à¦›à§à¦Ÿà¦¿à¦° à¦•à§à¦¯à¦¾à¦²à§‡à¦¨à§à¦¡à¦¾à¦° (Calendar)</option>
                        <option value="Prospectus">à¦ªà§à¦°à¦¸à¦ªà§‡à¦•à§à¦Ÿà¦¾à¦¸ (Prospectus)</option>
                        <option value="Form">à¦«à¦°à¦® à¦“ à¦ªà§à¦°à¦¤à§à¦¯à§Ÿà¦¨ (Form)</option>
                      </select>
                    </div>

                    <div>
                      <label className={styles.label}>à¦«à¦¾à¦‡à¦²à§‡à¦° à¦¸à¦¾à¦‡à¦œ</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.fileSize || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], fileSize: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="à¦¯à§‡à¦®à¦¨: à§§.à§® MB à¦¬à¦¾ à§®à§«à§¦ KB"
                      />
                    </div>

                    <div>
                      <label className={styles.label}>à¦ªà§à¦°à¦•à¦¾à¦¶à§‡à¦° à¦¤à¦¾à¦°à¦¿à¦–</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.date || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], date: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="à¦¯à§‡à¦®à¦¨: à§¨à§¦à§¨à§¬-à§¦à§§-à§§à§«"
                      />
                    </div>

                    <div style={{ gridColumn: 'span 2' }}>
                      <label className={styles.label}>à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦²à¦¿à¦‚à¦• (PDF / Google Drive / Cloudinary URL)</label>
                      <input
                        type="text"
                        className={styles.input}
                        value={dl.fileUrl || ''}
                        onChange={e => {
                          const next = [...(cmsData.academicDownloads || DEFAULT_DOWNLOADS)];
                          next[idx] = { ...next[idx], fileUrl: e.target.value };
                          setCmsData({ ...cmsData, academicDownloads: next });
                        }}
                        placeholder="https://drive.google.com/... à¦¬à¦¾ https://..."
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
                <MdSave size={18} /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦¸à§‡à¦¨à§à¦Ÿà¦¾à¦° à¦«à¦¾à¦‡à¦² à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
              </button>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB 6: FOOTER SETTINGS â”€â”€ */}
        {activeTab === 'footer' && (
          <div>
            <h2 className={styles.sectionHeading}>à¦«à§à¦Ÿà¦¾à¦° à¦¸à§‡à¦Ÿà¦¿à¦‚ à¦“ à¦²à¦¿à¦‚à¦• à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦°à§‡à¦¶à¦¨</h2>

            {/* SubCard 1: Footer Colors */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdPalette /> à¦«à§à¦Ÿà¦¾à¦° à¦•à¦¾à¦²à¦¾à¦° à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸</h3>
                  <p className={styles.subCardDesc}>à¦«à§à¦Ÿà¦¾à¦°à§‡à¦° à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦°, à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦•à¦¾à¦²à¦¾à¦° à¦à¦¬à¦‚ à¦•à¦²à¦¾à¦® à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®à§‡à¦° à¦•à¦¾à¦²à¦¾à¦° à¦ªà¦°à¦¿à¦¬à¦°à§à¦¤à¦¨ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.colorGrid}>
                <div className={styles.colorItem}>
                  <label className={styles.label}>à¦«à§à¦Ÿà¦¾à¦° à¦¬à§à¦¯à¦¾à¦•à¦—à§à¦°à¦¾à¦‰à¦¨à§à¦¡ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦«à§à¦Ÿà¦¾à¦° à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <label className={styles.label}>à¦«à§à¦Ÿà¦¾à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® à¦•à¦¾à¦²à¦¾à¦°</label>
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
                  <h3 className={styles.subCardTitle}><MdSchool /> à¦«à§à¦Ÿà¦¾à¦° à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦¬à¦•à§à¦¤à¦¬à§à¦¯ (Footer Bio)</h3>
                  <p className={styles.subCardDesc}>à¦«à§à¦Ÿà¦¾à¦°à§‡à¦° à¦ªà§à¦°à¦¥à¦® à¦•à¦²à¦¾à¦®à§‡ à¦²à§‹à¦—à§‹à¦° à¦¨à¦¿à¦šà§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿ à¦¬à¦¾à¦°à§à¦¤à¦¾à¥¤</p>
                </div>
              </div>
              <div className={styles.formGroup}>
                <textarea 
                  rows="3" 
                  className={styles.textarea}
                  placeholder="à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à¦¯à¦¼ à¦¸à¦®à§à¦ªà¦°à§à¦•à¦¿à¦¤ à¦¸à¦‚à¦•à§à¦·à¦¿à¦ªà§à¦¤ à¦¬à¦¿à¦¬à¦°à¦£..."
                  value={cmsData.footer.aboutText}
                  onChange={e => setCmsData({ ...cmsData, footer: { ...cmsData.footer, aboutText: e.target.value } })}
                />
              </div>
            </div>

            {/* SubCard 3: Quick Links / Footer Menu (Column 3) */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdLink /> à¦«à§à¦Ÿà¦¾à¦° à¦®à§‡à¦¨à§ / à¦¦à§à¦°à§à¦¤ à¦²à¦¿à¦‚à¦•à¦¸à¦®à§‚à¦¹ (Quick Links - Column 3)</h3>
                  <p className={styles.subCardDesc}>à¦«à§à¦Ÿà¦¾à¦°à§‡à¦° à¦¤à§ƒà¦¤à§€à§Ÿ à¦•à¦²à¦¾à¦®à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¦à§à¦°à§à¦¤ à¦²à¦¿à¦‚à¦•à¦¸à¦®à§‚à¦¹ (#about, #notices, #admission, /students à¦‡à¦¤à§à¦¯à¦¾à¦¦à¦¿)à¥¤</p>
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
                            { title: 'à¦¨à¦¤à§à¦¨ à¦²à¦¿à¦‚à¦•', url: '#home' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> à¦²à¦¿à¦‚à¦• à¦¯à§‹à¦— à¦•à¦°à§à¦¨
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
                      toast.success('à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦¦à§à¦°à§à¦¤ à¦²à¦¿à¦‚à¦• à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                    }}
                  >
                    à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦¦à§à¦°à§à¦¤ à¦²à¦¿à¦‚à¦• à¦°à¦¿à¦¸à§‡à¦Ÿ
                  </button>
                </div>
              </div>

              <div className={styles.itemList}>
                {(cmsData.footer.quickLinks || []).map((qLink, qIdx) => (
                  <div key={qIdx} className={styles.menuItemRow}>
                    <input 
                      type="text" 
                      placeholder="à¦²à¦¿à¦‚à¦•à§‡à¦° à¦¨à¦¾à¦®" 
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
                      placeholder="URL à¦¬à¦¾ à¦¸à§‡à¦•à¦¶à¦¨ (à¦¯à§‡à¦®à¦¨: #admission, /students)" 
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
                  <h3 className={styles.subCardTitle}><MdLink /> à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦²à¦¿à¦‚à¦•à¦¸à¦®à§‚à¦¹ (Useful Links - Column 2)</h3>
                  <p className={styles.subCardDesc}>à¦«à§à¦Ÿà¦¾à¦°à§‡à¦° à¦¦à§à¦¬à¦¿à¦¤à§€à§Ÿ à¦•à¦²à¦¾à¦®à§‡ à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦¸à¦°à¦•à¦¾à¦°à¦¿ à¦“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à§‹à¦°à§à¦¡ à¦¸à¦®à§à¦ªà¦°à§à¦•à¦¿à¦¤ à¦¬à¦¹à¦¿à¦ƒà¦¸à¦‚à¦¯à§‹à¦— à¦²à¦¿à¦‚à¦•à¦¸à¦®à§‚à¦¹à¥¤</p>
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
                            { title: 'à¦¨à¦¤à§à¦¨ à¦¦à¦°à¦•à¦¾à¦°à¦¿ à¦²à¦¿à¦‚à¦•', url: 'https://' }
                          ]
                        }
                      });
                    }}
                  >
                    <MdAdd /> à¦²à¦¿à¦‚à¦• à¦¯à§‹à¦— à¦•à¦°à§à¦¨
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
                      toast.success('à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦²à¦¿à¦‚à¦• à¦¸à§‡à¦Ÿ à¦•à¦°à¦¾ à¦¹à§Ÿà§‡à¦›à§‡!');
                    }}
                  >
                    à¦¡à¦¿à¦«à¦²à§à¦Ÿ à¦ªà§à¦°à§Ÿà§‹à¦œà¦¨à§€à§Ÿ à¦²à¦¿à¦‚à¦• à¦°à¦¿à¦¸à§‡à¦Ÿ
                  </button>
                </div>
              </div>

              <div className={styles.itemList}>
                {(cmsData.footer.usefulLinks || []).map((uLink, uIdx) => (
                  <div key={uIdx} className={styles.menuItemRow}>
                    <input 
                      type="text" 
                      placeholder="à¦²à¦¿à¦‚à¦•à§‡à¦° à¦¨à¦¾à¦®" 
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
                  <h3 className={styles.subCardTitle}><MdLanguage /> à¦¸à§‹à¦¶à§à¦¯à¦¾à¦² à¦®à¦¿à¦¡à¦¿à§Ÿà¦¾ à¦“ à¦•à¦ªà¦¿à¦°à¦¾à¦‡à¦Ÿ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸</h3>
                  <p className={styles.subCardDesc}>à¦«à§‡à¦¸à¦¬à§à¦•, à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬, à¦Ÿà§à¦‡à¦Ÿà¦¾à¦° à¦²à¦¿à¦‚à¦• à¦“ à¦«à§à¦Ÿà¦¾à¦° à¦•à¦ªà¦¿à¦°à¦¾à¦‡à¦Ÿ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦¨à¦¿à¦°à§à¦§à¦¾à¦°à¦£ à¦•à¦°à§à¦¨à¥¤</p>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦«à§‡à¦¸à¦¬à§à¦• à¦ªà§‡à¦œ à¦²à¦¿à¦‚à¦• (Facebook URL)</label>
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
                  <label className={styles.label}>à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦šà§à¦¯à¦¾à¦¨à§‡à¦² à¦²à¦¿à¦‚à¦• (YouTube URL)</label>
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
                  <label className={styles.label}>à¦Ÿà§à¦‡à¦Ÿà¦¾à¦° à¦²à¦¿à¦‚à¦• (Twitter / X URL)</label>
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
                    <FaWhatsapp style={{ fontSize: '18px' }} /> à¦«à§à¦Ÿà¦¾à¦° WhatsApp à¦¨à¦®à§à¦¬à¦°
                  </label>
                  <input 
                    type="text" 
                    placeholder="à¦¯à§‡à¦®à¦¨: 01700123456"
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
                    à¦«à§à¦Ÿà¦¾à¦° à¦¸à¦¾à¦®à¦¾à¦œà¦¿à¦• à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦— à¦†à¦‡à¦•à¦¨à§‡ WhatsApp à¦²à¦¿à¦‚à¦• à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à¦¬à§‡à¥¤
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦•à¦ªà¦¿à¦°à¦¾à¦‡à¦Ÿ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    value={cmsData.footer.copyrightText}
                    onChange={e => setCmsData({ ...cmsData, footer: { ...cmsData.footer, copyrightText: e.target.value } })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`} style={{ background: '#f0fdf4', padding: '16px', borderRadius: '8px', border: '1px solid #bbf7d0', marginTop: '12px' }}>
                  <label className={styles.label} style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
                    ðŸ“± à¦…à§à¦¯à¦¾à¦¨à§à¦¡à§à¦°à¦¯à¦¼à§‡à¦¡ à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦…à§à¦¯à¦¾à¦ª à¦‡à¦¨à¦¸à§à¦Ÿà¦² à¦²à¦¿à¦‚à¦• (Android Mobile App)
                  </label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¬à§à¦°à¦¾à¦‰à¦œà¦¾à¦°à§‡à¦° à¦…à¦Ÿà§‹ à¦…à§à¦¯à¦¾à¦¨à§à¦¡à§à¦°à¦¯à¦¼à§‡à¦¡ à¦…à§à¦¯à¦¾à¦ª à¦‡à¦¨à¦¸à§à¦Ÿà¦² à¦ªà¦ªà¦†à¦ª à¦•à¦¾à¦œ à¦•à¦°à¦¬à§‡ (à¦à¦šà§à¦›à¦¿à¦• Google Play à¦¬à¦¾ APK à¦²à¦¿à¦‚à¦•)"
                    value={cmsData.androidAppUrl || ''}
                    onChange={e => setCmsData({ ...cmsData, androidAppUrl: e.target.value })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', lineHeight: '1.5' }}>
                    à¦“à¦¯à¦¼à§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦«à§à¦Ÿà¦¾à¦°à§‡ "à¦…à§à¦¯à¦¾à¦¨à§à¦¡à§à¦°à¦¯à¦¼à§‡à¦¡ à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦…à§à¦¯à¦¾à¦ª à¦‡à¦¨à¦¸à§à¦Ÿà¦² à¦•à¦°à§à¦¨" à¦¬à¦¾à¦Ÿà¦¨ à¦°à§Ÿà§‡à¦›à§‡à¥¤ à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦…à§à¦¯à¦¾à¦¨à§à¦¡à§à¦°à¦¯à¦¼à§‡à¦¡ à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦°à¦•à¦¾à¦°à§€à¦°à¦¾ à¦à¦‡ à¦¬à¦¾à¦Ÿà¦¨à§‡ à¦à¦• à¦•à§à¦²à¦¿à¦• à¦•à¦°à¦²à§‡à¦‡ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦¤à¦¾à¦¦à§‡à¦° à¦«à§‹à¦¨à§‡ à¦…à§à¦¯à¦¾à¦ªà¦Ÿà¦¿ à¦¡à¦¾à¦‰à¦¨à¦²à§‹à¦¡ à¦“ à¦‡à¦¨à¦¸à§à¦Ÿà¦² à¦¹à§Ÿà§‡ à¦¯à¦¾à¦¬à§‡à¥¤ à¦†à¦ªà¦¨à¦¿ à¦šà¦¾à¦‡à¦²à§‡ à¦•à§‹à¦¨à§‹ à¦¨à¦¿à¦°à§à¦¦à¦¿à¦·à§à¦Ÿ à¦—à§à¦—à¦² à¦ªà§à¦²à§‡-à¦¸à§à¦Ÿà§‹à¦° à¦¬à¦¾ APK à¦²à¦¿à¦‚à¦•à¦“ à¦à¦–à¦¾à¦¨à§‡ à¦¦à¦¿à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* â”€â”€ TAB 7: ONLINE ADMISSION MANAGEMENT â”€â”€ */}
        {activeTab === 'admission' && (
          <div>
            <h2 className={styles.sectionHeading}>à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€ à¦¤à¦¥à§à¦¯ à¦¬à§à¦¯à¦¬à¦¸à§à¦¥à¦¾à¦ªà¦¨à¦¾</h2>

            {/* SubCard 1: Admission Status & Off-season Control */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdAssignmentTurnedIn /> à¦­à¦°à§à¦¤à¦¿ à¦«à¦°à¦® à¦šà¦¾à¦²à§ / à¦¬à¦¨à§à¦§ à¦“ à¦¦à¦¿à¦•-à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾</h3>
                  <p className={styles.subCardDesc}>
                    à¦­à¦°à§à¦¤à¦¿ à¦®à§Œà¦¸à§à¦® à¦¶à§‡à¦· à¦¹à¦²à§‡ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à§à¦® à¦¬à¦¨à§à¦§ à¦°à¦¾à¦–à§à¦¨à¥¤ à¦¬à¦¨à§à¦§ à¦¥à¦¾à¦•à¦²à§‡ à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à¦—à¦£ à¦¸à§à¦¨à§à¦¦à¦° à¦‡à¦¨à¦«à¦°à¦®à§‡à¦¶à¦¨ à¦•à¦¾à¦°à§à¦¡ à¦“ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦—à§‡à¦° à¦¤à¦¥à§à¦¯ à¦¦à§‡à¦–à¦¤à§‡ à¦ªà¦¾à¦¬à§‡à¦¨à¥¤
                  </p>
                </div>
              </div>

              {/* Status Banner */}
              <div className={`${styles.statusBanner} ${cmsData.isAdmissionOpen !== false ? styles.statusActive : styles.statusDisabled}`}>
                <div className={styles.statusPill}>
                  {cmsData.isAdmissionOpen !== false ? (
                    <span style={{ color: '#15803d' }}>ðŸŸ¢ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨à§‡ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à¦® à¦¸à¦•à§à¦°à¦¿à§Ÿ (à¦šà¦¾à¦²à§) à¦†à¦›à§‡</span>
                  ) : (
                    <span style={{ color: '#b91c1c' }}>ðŸ”´ à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨à§‡ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦«à¦°à¦® à¦¸à¦¾à¦®à§Ÿà¦¿à¦•à¦­à¦¾à¦¬à§‡ à¦¬à¦¨à§à¦§ (Disable) à¦°à§Ÿà§‡à¦›à§‡</span>
                  )}
                </div>
                <div>
                  {cmsData.isAdmissionOpen !== false ? (
                    <button 
                      type="button" 
                      onClick={() => setCmsData({ ...cmsData, isAdmissionOpen: false })} 
                      style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <MdClose /> à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨
                    </button>
                  ) : (
                    <button 
                      type="button" 
                      onClick={() => setCmsData({ ...cmsData, isAdmissionOpen: true })} 
                      style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', padding: '8px 16px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <MdCheck /> à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦ªà§à¦¨à¦°à¦¾à§Ÿ à¦šà¦¾à¦²à§ à¦•à¦°à§à¦¨
                    </button>
                  )}
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦· (Session Tag)</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à§¨à§¦à§¨à§¬ à¦¶à¦¿à¦•à§à¦·à¦¾à¦¬à¦°à§à¦·"
                    value={cmsData.admissionSession || ''}
                    onChange={e => setCmsData({ ...cmsData, admissionSession: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.label}>à¦­à¦°à§à¦¤à¦¿ à¦¬à¦¨à§à¦§ à¦¥à¦¾à¦•à¦¾à¦° à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®</label>
                  <input 
                    type="text" 
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: à¦¬à¦°à§à¦¤à¦®à¦¾à¦¨à§‡ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦¸à§à¦¥à¦—à¦¿à¦¤ à¦°à§Ÿà§‡à¦›à§‡"
                    value={cmsData.admissionClosedTitle || ''}
                    onChange={e => setCmsData({ ...cmsData, admissionClosedTitle: e.target.value })}
                  />
                </div>

                <div className={`${styles.formGroup} ${styles.fullWidth}`}>
                  <label className={styles.label}>à¦­à¦°à§à¦¤à¦¿ à¦¬à¦¨à§à¦§ à¦¥à¦¾à¦•à¦¾à¦° à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¬à¦¾à¦°à§à¦¤à¦¾ à¦“ à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾</label>
                  <textarea 
                    rows="3" 
                    className={styles.textarea}
                    placeholder="à¦­à¦°à§à¦¤à¦¿ à¦•à¦¾à¦°à§à¦¯à¦•à§à¦°à¦® à¦•à¦–à¦¨ à¦¶à§à¦°à§ à¦¹à¦¬à§‡ à¦…à¦¥à¦¬à¦¾ à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦—à§‡à¦° à¦¬à¦¿à¦·à§Ÿà§‡ à¦¨à¦¿à¦°à§à¦¦à§‡à¦¶à¦¨à¦¾..."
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
                  <MdSave /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦­à¦°à§à¦¤à¦¿ à¦¨à¦¿à§Ÿà¦¨à§à¦¤à§à¦°à¦£ à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
                </button>
              </div>
            </div>

            {/* SubCard 2: Applications List Table */}
            <div className={styles.subCard}>
              <div className={styles.subCardHeader}>
                <div>
                  <h3 className={styles.subCardTitle}><MdSchool /> à¦œà¦®à¦¾ à¦ªà§œà¦¾ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨à¦¸à¦®à§‚à¦¹</h3>
                  <p className={styles.subCardDesc}>
                    à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦• à¦“ à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦°à¦¾ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¥à§‡à¦•à§‡ à¦¯à§‡ à¦«à¦°à¦® à¦ªà§‚à¦°à¦£ à¦•à¦°à§‡à¦›à§‡à¦¨ à¦¤à¦¾ à¦¨à¦¿à¦šà§‡ à¦œà¦®à¦¾ à¦¹à§Ÿà§‡à¦›à§‡à¥¤ à¦à¦–à¦¾à¦¨ à¦¥à§‡à¦•à§‡ à¦…à¦¨à§à¦®à§‹à¦¦à¦¨, à¦¬à¦¾à¦¤à¦¿à¦² à¦¬à¦¾ à¦¸à§à¦²à¦¿à¦ª à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦•à¦°à§à¦¨à¥¤
                  </p>
                </div>
                <button 
                  type="button" 
                  onClick={fetchAdmissions} 
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#475569' }}
                >
                  <MdRefresh /> à¦°à¦¿à¦«à§à¦°à§‡à¦¶ à¦¤à¦¾à¦²à¦¿à¦•à¦¾
                </button>
              </div>

              {/* Stats Bar */}
              <div className={styles.statsBar}>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum}>{admissionsList.length}</div>
                  <div className={styles.statCardLbl}>à¦¸à¦°à§à¦¬à¦®à§‹à¦Ÿ à¦†à¦¬à§‡à¦¦à¦¨</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#d97706' }}>
                    {admissionsList.filter(a => !a.status || a.status === 'pending').length}
                  </div>
                  <div className={styles.statCardLbl}>à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨ (Pending)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#16a34a' }}>
                    {admissionsList.filter(a => a.status === 'approved').length}
                  </div>
                  <div className={styles.statCardLbl}>à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤ (Approved)</div>
                </div>
                <div className={styles.statCard}>
                  <div className={styles.statCardNum} style={{ color: '#dc2626' }}>
                    {admissionsList.filter(a => a.status === 'rejected').length}
                  </div>
                  <div className={styles.statCardLbl}>à¦¬à¦¾à¦¤à¦¿à¦²à¦•à§ƒà¦¤ (Rejected)</div>
                </div>
              </div>

              {/* Filter Row */}
              <div className={styles.filtersRow}>
                <div className={styles.filterChips}>
                  {[
                    { id: 'all', label: `à¦¸à¦•à¦² (${admissionsList.length})` },
                    { id: 'pending', label: `à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨ (${admissionsList.filter(a => !a.status || a.status === 'pending').length})` },
                    { id: 'approved', label: `à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤ (${admissionsList.filter(a => a.status === 'approved').length})` },
                    { id: 'rejected', label: `à¦¬à¦¾à¦¤à¦¿à¦² (${admissionsList.filter(a => a.status === 'rejected').length})` }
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
                    placeholder="à¦¨à¦¾à¦®, à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¬à¦¾ à¦Ÿà§à¦°à§à¦¯à¦¾à¦•à¦¿à¦‚ à¦†à¦‡à¦¡à¦¿..." 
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
                  à¦†à¦¬à§‡à¦¦à¦¨à§‡à¦° à¦¤à¦¥à§à¦¯ à¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...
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
                  à¦•à§‹à¦¨à§‹ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à¦†à¦¬à§‡à¦¦à¦¨ à¦ªà¦¾à¦“à§Ÿà¦¾ à¦¯à¦¾à§Ÿà¦¨à¦¿à¥¤
                </div>
              ) : (
                <div className={styles.tableContainer}>
                  <table className={styles.admissionsTable}>
                    <thead>
                      <tr>
                        <th>à¦•à§à¦°à¦®à¦¿à¦•</th>
                        <th>à¦Ÿà§à¦°à§à¦¯à¦¾à¦•à¦¿à¦‚ à¦¨à¦®à§à¦¬à¦°</th>
                        <th>à¦¶à¦¿à¦•à§à¦·à¦¾à¦°à§à¦¥à§€à¦° à¦¨à¦¾à¦®</th>
                        <th>à¦¶à§à¦°à§‡à¦£à¦¿ à¦“ à¦²à¦¿à¦™à§à¦—</th>
                        <th>à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦• à¦“ à¦®à§‹à¦¬à¦¾à¦‡à¦²</th>
                        <th>à¦¤à¦¾à¦°à¦¿à¦–</th>
                        <th>à¦¸à§à¦Ÿà§à¦¯à¦¾à¦Ÿà¦¾à¦¸</th>
                        <th style={{ textAlign: 'center' }}>à¦…à§à¦¯à¦¾à¦•à¦¶à¦¨</th>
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
                          : (app.createdAt ? new Date(app.createdAt).toLocaleDateString('bn-BD') : 'à¦†à¦œ');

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
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{app.gender || 'â€”'}</div>
                            </td>
                            <td>
                              <div>{app.fatherName || 'â€”'}</div>
                              <div style={{ fontSize: '12px', color: '#0284c7', fontWeight: 600 }}>{app.mobile}</div>
                            </td>
                            <td style={{ fontSize: '12px', color: '#64748b' }}>{dateStr}</td>
                            <td>
                              {app.status === 'approved' ? (
                                <span className={styles.badgeApproved}>à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤</span>
                              ) : app.status === 'rejected' ? (
                                <span className={styles.badgeRejected}>à¦¬à¦¾à¦¤à¦¿à¦²</span>
                              ) : (
                                <span className={styles.badgePending}>à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨</span>
                              )}
                            </td>
                            <td>
                              <div className={styles.actionBtns}>
                                <button
                                  type="button"
                                  onClick={() => setSelectedAdmission(app)}
                                  className={`${styles.actionIconBtn} ${styles.btnView}`}
                                  title="à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¦à§‡à¦–à§à¦¨"
                                >
                                  <MdVisibility />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintAdmissionSlip(app)}
                                  className={`${styles.actionIconBtn} ${styles.btnPrintSlip}`}
                                  title="à¦­à¦°à§à¦¤à¦¿ à¦¸à§à¦¬à§€à¦•à§ƒà¦¤à¦¿à¦ªà¦¤à§à¦° / à¦¸à§à¦²à¦¿à¦ª à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ à¦•à¦°à§à¦¨"
                                >
                                  <MdPrint />
                                </button>
                                {app.status !== 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAdmissionStatus(app.id, 'approved')}
                                    className={`${styles.actionIconBtn} ${styles.btnApprove}`}
                                    title="à¦†à¦¬à§‡à¦¦à¦¨ à¦…à¦¨à§à¦®à§‹à¦¦à¦¨ à¦•à¦°à§à¦¨"
                                  >
                                    <MdCheck />
                                  </button>
                                )}
                                {app.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateAdmissionStatus(app.id, 'rejected')}
                                    className={`${styles.actionIconBtn} ${styles.btnReject}`}
                                    title="à¦†à¦¬à§‡à¦¦à¦¨ à¦¬à¦¾à¦¤à¦¿à¦² à¦•à¦°à§à¦¨"
                                  >
                                    <MdClose />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAdmission(app.id)}
                                  className={`${styles.actionIconBtn} ${styles.btnReject}`}
                                  title="à¦†à¦¬à§‡à¦¦à¦¨ à¦®à§à¦›à§‡ à¦«à§‡à¦²à§à¦¨"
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

        {/* â”€â”€ TAB 10: SEO & GOOGLE SEARCH ENGINE OPTIMIZATION â”€â”€ */}
        {activeTab === 'seo' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
              <div>
                <h2 className={styles.sectionHeading} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <FaGoogle style={{ color: '#4285F4' }} /> à¦¸à¦¾à¦°à§à¦š à¦‡à¦žà§à¦œà¦¿à¦¨ à¦…à¦ªà¦Ÿà¦¿à¦®à¦¾à¦‡à¦œà§‡à¦¶à¦¨ à¦“ à¦—à§à¦—à¦² à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ (SEO Settings)
                </h2>
                <p className={styles.subCardDesc}>
                  à¦—à§à¦—à¦², à¦¬à¦¿à¦‚ à¦¸à¦¹ à¦¸à¦•à¦² à¦¸à¦¾à¦°à§à¦š à¦‡à¦žà§à¦œà¦¿à¦¨à§‡ à¦†à¦ªà¦¨à¦¾à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦¶à§€à¦°à§à¦· à¦«à¦²à¦¾à¦«à¦²à§‡ à¦¦à§‡à¦–à¦¾à¦¤à§‡ à¦à¦¬à¦‚ à¦«à§‡à¦¸à¦¬à§à¦• à¦¬à¦¾ à¦¹à§‹à§Ÿà¦¾à¦Ÿà¦¸à¦…à§à¦¯à¦¾à¦ªà§‡ à¦¶à§‡à§Ÿà¦¾à¦° à¦•à¦°à¦¾à¦° à¦¸à¦®à§Ÿ à¦†à¦•à¦°à§à¦·à¦£à§€à§Ÿ à¦•à¦¾à¦°à§à¦¡ à¦¶à§‹ à¦•à¦°à¦¾à¦° à¦œà¦¨à§à¦¯ à¦¨à¦¿à¦šà§‡à¦° à¦¸à§‡à¦Ÿà¦¿à¦‚à¦¸ à¦•à¦¨à¦«à¦¿à¦—à¦¾à¦° à¦•à¦°à§à¦¨à¥¤
                </p>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className={styles.saveBtnTop}
                  onClick={handleSaveAll}
                  disabled={saving}
                >
                  <MdSave /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦à¦¸à¦‡à¦“ à¦¤à¦¥à§à¦¯ à¦¸à§‡à¦­ à¦•à¦°à§à¦¨'}
                </button>
              </div>
            </div>

            {/* â•â•â• LIVE PREVIEW SECTION (SERP & SOCIAL CARD) â•â•â• */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '28px' }}>
              
              {/* Card 1: Google SERP Snippet Preview */}
              <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                    <FaGoogle style={{ color: '#ea4335' }} /> à¦—à§à¦—à¦² à¦¸à¦¾à¦°à§à¦š à¦°à§‡à¦œà¦¾à¦²à§à¦Ÿ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ (Google SERP)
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
                    {(cmsData.seo?.indexingMode === 'noindex') ? 'âš ï¸ à¦¨à§‹-à¦‡à¦¨à§à¦¡à§‡à¦•à§à¦¸ (à¦²à§à¦•à¦¾à¦¨à§‹)' : 'âœ“ à¦‡à¦¨à§à¦¡à§‡à¦•à§à¦¸à¦¯à§‹à¦—à§à¦¯ (à¦¸à¦•à§à¦°à¦¿à§Ÿ)'}
                  </span>
                </div>

                {/* Google Snippet Visual Simulation */}
                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                    <div style={{ width: '26px', height: '26px', borderRadius: '50%', background: '#fff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                      {cmsData.logoUrl ? (
                        <img src={cmsData.logoUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <span style={{ fontSize: '12px' }}>ðŸ«</span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.2 }}>
                      <div style={{ fontWeight: 600, color: '#1e293b' }}>{cmsData.schoolNameBn || cmsData.schoolNameEn || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ à¦¨à¦¾à¦®'}</div>
                      <div style={{ color: '#475569', fontSize: '11px', wordBreak: 'break-all' }}>
                        {cmsData.customDomain ? `https://${cmsData.customDomain}` : (publicWebsiteUrl || 'https://mahinerp-school.pages.dev')} â€º home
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
                    {cmsData.seo?.title || `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à¦¯à¦¼ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨'} | ${cmsData.sloganBn || cmsData.sloganEn || 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨'}`}
                  </a>

                  <p style={{ margin: 0, fontSize: '13.5px', color: '#4d5156', lineHeight: '1.5', wordBreak: 'break-word' }}>
                    {cmsData.seo?.description || (cmsData.about?.description ? cmsData.about.description.slice(0, 155) : `${cmsData.schoolNameBn || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ'} à¦à¦° à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨à¥¤ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿, à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡, à¦«à¦²à¦¾à¦«à¦² à¦“ à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦¤à¦¥à§à¦¯à¥¤ EIIN: ${cmsData.eiin || 'N/A'}`)}
                  </p>
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '10px' }}>
                  ðŸ’¡ à¦—à§à¦—à¦²à§‡ à¦¯à§‡à¦•à§‡à¦‰ à¦†à¦ªà¦¨à¦¾à¦° à¦¸à§à¦•à§à¦² à¦…à¦¨à§à¦¸à¦¨à§à¦§à¦¾à¦¨ à¦•à¦°à¦²à§‡ à¦ à¦¿à¦• à¦à¦‡ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰à¦Ÿà¦¿ à¦¦à§‡à¦–à¦¤à§‡ à¦ªà¦¾à¦¬à§‡à¦¨à¥¤
                </div>
              </div>

              {/* Card 2: Social Media (Facebook/WhatsApp) Preview */}
              <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                    <FaFacebookSquare style={{ color: '#1877f2' }} /> à¦¸à§‹à¦¶à§à¦¯à¦¾à¦² à¦•à¦¾à¦°à§à¦¡ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ (Facebook / WhatsApp)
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
                      1200 Ã— 630
                    </div>
                  </div>
                  <div style={{ padding: '12px', background: '#ffffff' }}>
                    <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600, marginBottom: '3px' }}>
                      {cmsData.customDomain || (typeof window !== 'undefined' ? window.location.hostname : 'mahinerp-school.pages.dev')}
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', lineHeight: 1.3, marginBottom: '4px' }}>
                      {cmsData.seo?.title || `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à¦¯à¦¼ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨'} | ${cmsData.sloganBn || 'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨'}`}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {cmsData.seo?.description || (cmsData.about?.description ? cmsData.about.description.slice(0, 120) : `${cmsData.schoolNameBn || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ'} à¦à¦° à¦…à¦«à¦¿à¦¸à¦¿à§Ÿà¦¾à¦² à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨à¥¤`)}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '10px' }}>
                  ðŸ’¬ à¦«à§‡à¦¸à¦¬à§à¦• à¦¬à¦¾ à¦®à§‡à¦¸à§‡à¦žà§à¦œà¦¾à¦° à¦¬à¦¾ à¦¹à§‹à§Ÿà¦¾à¦Ÿà¦¸à¦…à§à¦¯à¦¾à¦ªà§‡ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡à¦° à¦²à¦¿à¦™à§à¦• à¦¶à§‡à§Ÿà¦¾à¦° à¦•à¦°à¦²à§‡ à¦à¦‡ à¦›à¦¬à¦¿à¦Ÿà¦¿ à¦“ à¦¤à¦¥à§à¦¯ à¦­à§‡à¦¸à§‡ à¦‰à¦ à¦¬à§‡à¥¤
                </div>
              </div>

            </div>

            {/* â•â•â• FORM INPUTS SECTION â•â•â• */}
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ðŸ“ à¦®à§Œà¦²à¦¿à¦• à¦®à§‡à¦Ÿà¦¾ à¦Ÿà§à¦¯à¦¾à¦— à¦“ à¦¬à¦¿à¦¬à¦°à¦£ (Meta Tags)
              </h3>

              {/* Meta Title */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className={styles.label} style={{ margin: 0, fontWeight: 700 }}>
                    à¦®à§‡à¦Ÿà¦¾ à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦² (SEO Title)
                  </label>
                  <span style={{ 
                    fontSize: '12px', 
                    fontWeight: 600,
                    color: (cmsData.seo?.title?.length || 0) > 60 ? '#dc2626' : (cmsData.seo?.title?.length || 0) >= 30 ? '#059669' : '#64748b' 
                  }}>
                    {cmsData.seo?.title?.length || 0} / à§¬à§¦ à¦…à¦•à§à¦·à¦° (à¦¸à§à¦ªà¦¾à¦°à¦¿à¦¶à¦•à§ƒà¦¤: à§©à§¦-à§¬à§¦ à¦…à¦•à§à¦·à¦°)
                  </span>
                </div>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={`à¦¯à§‡à¦®à¦¨: ${cmsData.schoolNameBn || 'à¦«à¦¾à¦°à§à¦• à¦¨à¦—à¦° à¦‡à¦¸à¦®à¦¾à¦‡à¦² à¦¬à§‡à¦ªà¦¾à¦°à¦¿ à¦‰à¦šà§à¦š à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ'} | à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ à¦“ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿`}
                  value={cmsData.seo?.title || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, title: e.target.value }
                  })}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨à§‡à¦° à¦¨à¦¾à¦® à¦“ à¦¸à§à¦²à§‹à¦—à¦¾à¦¨ à¦¬à§à¦¯à¦¬à¦¹à¦¾à¦° à¦¹à¦¬à§‡à¥¤
                  </span>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#0f766e', fontSize: '12px', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                    onClick={() => {
                      const autoTitle = `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à¦¯à¦¼'} | à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨ (EIIN: ${cmsData.eiin || 'N/A'})`;
                      setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, title: autoTitle }
                      });
                    }}
                  >
                    à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿ à¦Ÿà¦¾à¦‡à¦Ÿà§‡à¦² à¦¬à¦¸à¦¾à¦¨
                  </button>
                </div>
              </div>

              {/* Meta Description */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className={styles.label} style={{ margin: 0, fontWeight: 700 }}>
                    à¦®à§‡à¦Ÿà¦¾ à¦¬à¦¿à¦¬à¦°à¦£ (Meta Description - Google Snippet)
                  </label>
                  <span style={{ 
                    fontSize: '12px', 
                    fontWeight: 600,
                    color: (cmsData.seo?.description?.length || 0) > 160 ? '#dc2626' : (cmsData.seo?.description?.length || 0) >= 110 ? '#059669' : '#d97706' 
                  }}>
                    {cmsData.seo?.description?.length || 0} / à§§à§¬à§¦ à¦…à¦•à§à¦·à¦° (à¦†à¦¦à¦°à§à¦¶: à§§à§§à§¦-à§§à§«à§« à¦…à¦•à§à¦·à¦°)
                  </span>
                </div>
                <textarea
                  rows="3"
                  className={styles.textarea}
                  placeholder="à¦†à¦ªà¦¨à¦¾à¦° à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ à¦¸à¦®à§à¦ªà¦°à§à¦•à§‡ à§§à§«à§¦-à§§à§¬à§¦ à¦…à¦•à§à¦·à¦°à§‡à¦° à¦à¦•à¦Ÿà¦¿ à¦†à¦•à¦°à§à¦·à¦£à§€à§Ÿ à¦¬à¦¿à¦¬à¦°à¦£ à¦²à¦¿à¦–à§à¦¨..."
                  value={cmsData.seo?.description || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, description: e.target.value }
                  })}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    à¦—à§à¦—à¦² à¦¸à¦¾à¦°à§à¦š à¦«à¦²à¦¾à¦«à¦²à§‡ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®à§‡à¦° à¦¨à¦¿à¦šà§‡ à¦à¦‡ à§¨ à¦²à¦¾à¦‡à¦¨ à¦•à¦¥à¦¾ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦¹à§Ÿà¥¤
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
                      const autoDesc = `${cmsData.schoolNameBn || cmsData.schoolNameEn || 'à¦†à¦®à¦¾à¦¦à§‡à¦° à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨'} à¦à¦° à¦…à¦«à¦¿à¦¶à¦¿à§Ÿà¦¾à¦² à¦¶à¦¿à¦•à§à¦·à¦¾ à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨à¥¤ à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿, à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡, à¦«à¦²à¦¾à¦«à¦², à¦°à§à¦Ÿà¦¿à¦¨ à¦“ à¦¶à¦¿à¦•à§à¦·à¦•à¦¦à§‡à¦° à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿à¥¤ EIIN: ${cmsData.eiin || 'N/A'}`;
                      setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, description: autoDesc.slice(0, 155) }
                      });
                    }}
                  >
                    âœ¨ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿ à¦à¦¸à¦‡à¦“ à¦¬à¦¿à¦¬à¦°à¦£ à¦¤à§ˆà¦°à¦¿ à¦•à¦°à§à¦¨
                  </button>
                </div>
              </div>

              {/* SEO Keywords */}
              <div className={styles.formGroup} style={{ marginBottom: '20px' }}>
                <label className={styles.label} style={{ fontWeight: 700 }}>
                  à¦à¦¸à¦‡à¦“ à¦•à§€-à¦“à§Ÿà¦¾à¦°à§à¦¡à¦¸à¦®à§‚à¦¹ (SEO Keywords)
                </label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="à¦•à¦®à¦¾ à¦¦à¦¿à§Ÿà§‡ à¦•à§€-à¦“à§Ÿà¦¾à¦°à§à¦¡ à¦²à¦¿à¦–à§à¦¨, à¦¯à§‡à¦®à¦¨: à¦«à¦¾à¦°à§à¦• à¦¨à¦—à¦° à¦¸à§à¦•à§à¦², à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿ à§¨à§¦à§¨à§¬, à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦«à¦²à¦¾à¦«à¦², EIIN 134040"
                  value={cmsData.seo?.keywords || ''}
                  onChange={e => setCmsData({
                    ...cmsData,
                    seo: { ...cmsData.seo, keywords: e.target.value }
                  })}
                />
                <div style={{ marginTop: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#475569', fontWeight: 600, marginRight: '8px' }}>
                    à¦à¦• à¦•à§à¦²à¦¿à¦•à§‡ à¦¯à§‹à¦— à¦•à¦°à§à¦¨:
                  </span>
                  {[
                    cmsData.schoolNameBn,
                    cmsData.schoolNameEn,
                    cmsData.eiin ? `EIIN ${cmsData.eiin}` : '',
                    'à¦…à¦¨à¦²à¦¾à¦‡à¦¨ à¦­à¦°à§à¦¤à¦¿',
                    'à¦¨à§‹à¦Ÿà¦¿à¦¶ à¦¬à§‹à¦°à§à¦¡',
                    'à¦¶à¦¿à¦•à§à¦·à¦• à¦ªà¦°à¦¿à¦šà¦¿à¦¤à¦¿',
                    'à¦ªà¦°à§€à¦•à§à¦·à¦¾à¦° à¦«à¦²à¦¾à¦«à¦²',
                    'à¦¡à¦¿à¦œà¦¿à¦Ÿà¦¾à¦² à¦¬à¦¾à¦¤à¦¾à§Ÿà¦¨',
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
                  à¦¸à§‹à¦¶à§à¦¯à¦¾à¦² à¦¶à§‡à§Ÿà¦¾à¦° à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° (Open Graph Image)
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
                      {uploadingField === 'seoOgImage' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦¨à¦¤à§à¦¨ à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦†à¦ªà¦²à§‹à¦¡'}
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
                      placeholder="à¦…à¦¥à¦¬à¦¾ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦›à¦¬à¦¿à¦° URL à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à§à¦¨"
                      value={cmsData.seo?.ogImage || ''}
                      onChange={e => setCmsData({
                        ...cmsData,
                        seo: { ...cmsData.seo, ogImage: e.target.value }
                      })}
                    />
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                      à¦¸à§à¦ªà¦¾à¦°à¦¿à¦¶à¦•à§ƒà¦¤ à¦¸à¦¾à¦‡à¦œ: à§§à§¨à§¦à§¦ Ã— à§¬à§©à§¦ à¦ªà¦¿à¦•à§à¦¸à§‡à¦² (JPG à¦¬à¦¾ PNG)à¥¤ à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦ªà§à¦°à¦¥à¦® à¦¸à§à¦²à¦¾à¦‡à¦¡à¦¾à¦° à¦‡à¦®à§‡à¦œà¦Ÿà¦¿ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦¬à§à¦¯à¦¬à¦¹à§ƒà¦¤ à¦¹à¦¬à§‡à¥¤
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* â•â•â• ADVANCED SEARCH ENGINE & VERIFICATION SECTION â•â•â• */}
            <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '24px', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#0f172a', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                âš™ï¸ à¦‡à¦¨à¦¡à§‡à¦•à§à¦¸à¦¿à¦‚ à¦ªà¦²à¦¿à¦¸à¦¿ à¦“ à¦—à§à¦—à¦² à¦“à§Ÿà§‡à¦¬à¦®à¦¾à¦¸à§à¦Ÿà¦¾à¦° à¦­à§‡à¦°à¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨ (Google Webmaster)
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
                
                {/* Search Engine Robots Indexing Policy */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    à¦°à§‹à¦¬à¦Ÿ à¦‡à¦¨à¦¡à§‡à¦•à§à¦¸à¦¿à¦‚ à¦ªà¦²à¦¿à¦¸à¦¿ (Search Robots Directive)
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
                        <strong>à¦—à§à¦—à¦² à¦¸à¦¾à¦°à§à¦šà§‡ à¦¦à§‡à¦–à¦¾à¦¬à§‡ (Index, Follow) - à¦¸à§à¦ªà¦¾à¦°à¦¿à¦¶à¦•à§ƒà¦¤</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>à¦—à§à¦—à¦², à¦¬à¦¿à¦‚ à¦¸à¦¹ à¦¸à¦¬ à¦¸à¦¾à¦°à§à¦š à¦‡à¦žà§à¦œà¦¿à¦¨ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦•à§à¦°à¦² à¦“ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¨ à¦•à¦°à¦¬à§‡à¥¤</div>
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
                        <strong style={{ color: '#b91c1c' }}>à¦¸à¦¾à¦°à§à¦š à¦‡à¦žà§à¦œà¦¿à¦¨ à¦¥à§‡à¦•à§‡ à¦²à§à¦•à¦¿à§Ÿà§‡ à¦°à¦¾à¦–à§à¦¨ (Noindex, Nofollow)</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>à¦¯à¦¦à¦¿ à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿ à¦à¦–à¦¨à§‹ à¦¨à¦¿à¦°à§à¦®à¦¾à¦£à¦¾à¦§à§€à¦¨ à¦¥à¦¾à¦•à§‡ à¦à¦¬à¦‚ à¦—à§à¦—à¦²à§‡ à¦¦à§‡à¦–à¦¾à¦¤à§‡ à¦¨à¦¾ à¦šà¦¾à¦¨à¥¤</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Canonical URL */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    à¦•à§à¦¯à¦¾à¦¨à§‹à¦¨à¦¿à¦•à¦¾à¦² à¦¡à§‹à¦®à§‡à¦‡à¦¨ URL (Canonical URL)
                  </label>
                  <input
                    type="url"
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: https://fnibhs.thakurgaonshop.com"
                    value={cmsData.seo?.canonicalUrl || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, canonicalUrl: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦¡à§‹à¦®à§‡à¦‡à¦¨ à¦“ à¦¸à¦¾à¦¬à¦¡à§‹à¦®à§‡à¦‡à¦¨ à¦¡à§à¦ªà§à¦²à¦¿à¦•à§‡à¦Ÿ à¦•à¦¨à§à¦Ÿà§‡à¦¨à§à¦Ÿ à¦¸à¦®à¦¸à§à¦¯à¦¾ à¦ªà§à¦°à¦¤à¦¿à¦°à§‹à¦§à§‡ à¦®à§‚à¦² à¦¡à§‹à¦®à§‡à¦‡à¦¨ URL à¦à¦–à¦¾à¦¨à§‡ à¦¦à¦¿à¦¨à¥¤ à¦–à¦¾à¦²à¦¿ à¦°à¦¾à¦–à¦²à§‡ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿ à¦®à§‚à¦² à¦²à¦¿à¦™à§à¦• à¦§à¦°à§‡ à¦¨à¦¿à¦¬à§‡à¥¤
                  </div>
                </div>

                {/* Google Search Console Verification */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    à¦—à§à¦—à¦² à¦¸à¦¾à¦°à§à¦š à¦•à¦¨à¦¸à§‹à¦² à¦­à§‡à¦°à¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨ à¦•à§‹à¦¡ (Google Site Verification)
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="HTML tag content à¦•à§‹à¦¡, à¦¯à§‡à¦®à¦¨: aBc123XyZ-9876543210"
                    value={cmsData.seo?.googleSiteVerification || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, googleSiteVerification: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    Google Search Console &gt; HTML Tag à¦­à§‡à¦°à¦¿à¦«à¦¿à¦•à§‡à¦¶à¦¨ à¦…à¦ªà¦¶à¦¨à§‡à¦° <code>content="..."</code> à¦à¦° à¦­à§‡à¦¤à¦°à§‡à¦° à¦•à§‹à¦¡à¦Ÿà¦¿ à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à§à¦¨à¥¤
                  </div>
                </div>

                {/* Google Analytics 4 (GA4) */}
                <div className={styles.formGroup}>
                  <label className={styles.label} style={{ fontWeight: 700 }}>
                    à¦—à§à¦—à¦² à¦à¦¨à¦¾à¦²à¦¿à¦Ÿà¦¿à¦•à§à¦¸ à¦®à§‡à¦œà¦¾à¦°à¦®à§‡à¦¨à§à¦Ÿ à¦†à¦‡à¦¡à¦¿ (Google Analytics GA4 ID)
                  </label>
                  <input
                    type="text"
                    className={styles.input}
                    placeholder="à¦¯à§‡à¦®à¦¨: G-XXXXXXXXXX"
                    value={cmsData.seo?.googleAnalyticsId || ''}
                    onChange={e => setCmsData({
                      ...cmsData,
                      seo: { ...cmsData.seo, googleAnalyticsId: e.target.value }
                    })}
                  />
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>
                    à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦•à¦¤à¦œà¦¨ à¦­à¦¿à¦œà¦¿à¦Ÿà¦° à¦à¦¸à§‡à¦›à§‡ à¦“ à¦•à§‹à¦¨ à¦ªà§‡à¦œ à¦ªà§œà¦›à§‡ à¦¤à¦¾ à¦Ÿà§à¦°à§à¦¯à¦¾à¦• à¦•à¦°à¦¤à§‡ GA4 à¦®à§‡à¦œà¦¾à¦°à¦®à§‡à¦¨à§à¦Ÿ à¦†à¦‡à¦¡à¦¿ à¦¦à¦¿à¦¨à¥¤
                  </div>
                </div>

              </div>
            </div>

            {/* â•â•â• GOOGLE SCHEMA.ORG STRUCTURED DATA STATUS â•â•â• */}
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '20px', display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#16a34a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                âœ“
              </div>
              <div>
                <h4 style={{ margin: '0 0 6px 0', color: '#166534', fontSize: '15px', fontWeight: 700 }}>
                  Schema.org Structured Data (EducationalOrganization) à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦¸à¦•à§à¦°à¦¿à§Ÿ à¦°à§Ÿà§‡à¦›à§‡
                </h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#15803d', lineHeight: '1.6' }}>
                  à¦—à§à¦—à¦² à¦¸à¦¾à¦°à§à¦š à¦‡à¦žà§à¦œà¦¿à¦¨à¦•à§‡ à¦†à¦ªà¦¨à¦¾à¦° à¦ªà§à¦°à¦¤à¦¿à¦·à§à¦ à¦¾à¦¨ à¦¸à¦®à§à¦ªà¦°à§à¦•à§‡ à¦¸à§à¦ªà¦·à§à¦Ÿ à¦§à¦¾à¦°à¦£à¦¾ à¦¦à¦¿à¦¤à§‡ à¦“ à¦—à§à¦—à¦² à¦¨à¦²à§‡à¦œ à¦ªà§à¦¯à¦¾à¦¨à§‡à¦²à§‡ à¦ªà§à¦°à¦¦à¦°à§à¦¶à¦¿à¦¤ à¦•à¦°à¦¤à§‡ Schema.org JSON-LD à¦¡à§‡à¦Ÿà¦¾ à¦¸à§à¦¬à§Ÿà¦‚à¦•à§à¦°à¦¿à§Ÿà¦­à¦¾à¦¬à§‡ à¦ªà§à¦°à¦¤à¦¿à¦Ÿà¦¿ à¦ªà§‡à¦œà§‡ à¦‡à¦¨à¦œà§‡à¦•à§à¦Ÿ à¦•à¦°à¦¾ à¦°à§Ÿà§‡à¦›à§‡à¥¤ à¦à¦¤à§‡ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿà§‡à¦° EIIN à¦¨à¦®à§à¦¬à¦°, à¦¯à§‹à¦—à¦¾à¦¯à§‹à¦—, à¦²à§‹à¦—à§‹ à¦“ à¦¸à§‹à¦¶à§à¦¯à¦¾à¦² à¦ªà§à¦°à§‹à¦«à¦¾à¦‡à¦² à¦¨à¦¿à¦°à§à¦­à§à¦²à¦­à¦¾à¦¬à§‡ à¦¶à¦¨à¦¾à¦•à§à¦¤ à¦¹à¦¬à§‡à¥¤
                </p>
              </div>
            </div>

          </div>
        )}

        {/* â•â•â•â•â•â•â•â• BOTTOM ACTION BAR â•â•â•â•â•â•â•â• */}
        <div className={styles.bottomActionBar}>
          <a 
            href={publicWebsiteUrl} 
            target="_blank" 
            rel="noopener noreferrer" 
            className={styles.previewBtn}
          >
            <MdOpenInNew /> à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦¦à§‡à¦–à§à¦¨
          </a>
          <button 
            className={styles.saveBtnTop}
            onClick={handleSaveAll}
            disabled={saving}
          >
            <MdSave /> {saving ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : 'à¦¸à¦•à¦² à¦¤à¦¥à§à¦¯ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨'}
          </button>
        </div>
      </div>

      {/* â•â•â•â•â•â•â•â• MODAL: ADMISSION APPLICANT DETAILS â•â•â•â•â•â•â•â• */}
      {selectedAdmission && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedAdmission(null)}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={() => setSelectedAdmission(null)}>âœ•</button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div>
                <span className={styles.sectionBadge} style={{ background: '#f0fdfa', color: '#0f766e' }}>
                  à¦Ÿà§à¦°à§à¦¯à¦¾à¦•à¦¿à¦‚: {selectedAdmission.trackingId || 'N/A'}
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
                  <span className={styles.badgeApproved}>à¦…à¦¨à§à¦®à§‹à¦¦à¦¿à¦¤</span>
                ) : selectedAdmission.status === 'rejected' ? (
                  <span className={styles.badgeRejected}>à¦¬à¦¾à¦¤à¦¿à¦²</span>
                ) : (
                  <span className={styles.badgePending}>à¦…à¦ªà§‡à¦•à§à¦·à¦®à¦¾à¦¨</span>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '18px', fontSize: '13.5px' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦­à¦°à§à¦¤à¦¿ à¦‡à¦šà§à¦›à§à¦• à¦¶à§à¦°à§‡à¦£à¦¿:</span>
                <strong style={{ color: '#0f766e', fontSize: '15px' }}>{selectedAdmission.desiredClass}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦²à¦¿à¦™à§à¦—:</span>
                <strong>{selectedAdmission.gender || 'â€”'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦ªà¦¿à¦¤à¦¾à¦° à¦¨à¦¾à¦®:</span>
                <strong>{selectedAdmission.fatherName || 'â€”'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦®à¦¾à¦¤à¦¾à¦° à¦¨à¦¾à¦®:</span>
                <strong>{selectedAdmission.motherName || 'â€”'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦®à§‹à¦¬à¦¾à¦‡à¦² à¦¨à¦®à§à¦¬à¦°:</span>
                <strong style={{ color: '#0284c7' }}>{selectedAdmission.mobile}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦…à¦­à¦¿à¦­à¦¾à¦¬à¦•à§‡à¦° à¦¬à¦¿à¦•à¦²à§à¦ª à¦«à§‹à¦¨:</span>
                <strong>{selectedAdmission.guardianMobile || 'â€”'}</strong>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦ à¦¿à¦•à¦¾à¦¨à¦¾:</span>
                <strong>{selectedAdmission.address || 'â€”'}</strong>
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>à¦ªà§‚à¦°à§à¦¬à¦¬à¦°à§à¦¤à§€ à¦¬à¦¿à¦¦à§à¦¯à¦¾à¦²à§Ÿ:</span>
                <strong>{selectedAdmission.previousSchool || 'â€”'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', paddingTop: '16px', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleUpdateAdmissionStatus(selectedAdmission.id, 'approved')}
                  style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0', padding: '6px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <MdCheck /> à¦…à¦¨à§à¦®à§‹à¦¦à¦¨
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateAdmissionStatus(selectedAdmission.id, 'rejected')}
                  style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '6px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <MdClose /> à¦¬à¦¾à¦¤à¦¿à¦²
                </button>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => handlePrintAdmissionSlip(selectedAdmission)}
                  style={{ background: '#0284c7', color: '#ffffff', border: 'none', padding: '7px 16px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <MdPrint /> à¦­à¦°à§à¦¤à¦¿ à¦¸à§à¦²à¦¿à¦ª à¦ªà§à¦°à¦¿à¦¨à§à¦Ÿ
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAdmission(null)}
                  style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1', padding: '7px 14px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer' }}
                >
                  à¦¬à¦¨à§à¦§ à¦•à¦°à§à¦¨
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* â•â•â•â•â•â•â•â• CUSTOM PAGE CREATE / EDIT MODAL â•â•â•â•â•â•â•â• */}
      {customPageModalOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', backdropFilter: 'blur(3px)' }}>
          <div style={{ background: '#ffffff', width: '100%', maxWidth: '840px', maxHeight: '92vh', borderRadius: '16px', overflowY: 'auto', padding: '24px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f766e', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MdArticle /> {editingCustomPage ? 'à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¸à¦®à§à¦ªà¦¾à¦¦à¦¨à¦¾' : 'à¦¨à¦¤à§à¦¨ à¦•à¦¾à¦¸à§à¦Ÿà¦® à¦ªà§‡à¦œ à¦¤à§ˆà¦°à¦¿ (à¦¸à¦°à§à¦¬à§‹à¦šà§à¦š à§§à§«à¦Ÿà¦¿)'}
              </h3>
              <button 
                type="button" 
                onClick={() => setCustomPageModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#64748b' }}
              >
                âœ•
              </button>
            </div>

            <div className={styles.formGrid} style={{ marginBottom: '14px' }}>
              <div className={styles.formGroup}>
                <label className={styles.label}>à¦ªà§‡à¦œà§‡à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦® (Title) *</label>
                <input 
                  type="text" 
                  className={styles.input}
                  placeholder="à¦¯à§‡à¦®à¦¨: à¦•à¦®à§à¦ªà¦¿à¦‰à¦Ÿà¦¾à¦° à¦²à§à¦¯à¦¾à¦¬ à¦“ à¦¬à¦¿à¦œà§à¦žà¦¾à¦¨à¦¾à¦—à¦¾à¦°"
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
                <label className={styles.label}>URL à¦¸à§à¦²à¦¾à¦— (Slug) *</label>
                <input 
                  type="text" 
                  className={styles.input}
                  style={{ fontFamily: 'monospace' }}
                  placeholder="à¦¯à§‡à¦®à¦¨: computer-lab"
                  value={customPageForm.slug}
                  onChange={e => setCustomPageForm({ ...customPageForm, slug: e.target.value })}
                />
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                  à¦²à¦¿à¦‚à¦• à¦¹à¦¬à§‡: /{schoolId}/page/<strong>{customPageForm.slug || 'slug'}</strong>
                </div>
              </div>
            </div>

            {/* Banner Cover Image */}
            <div className={styles.formGroup} style={{ marginBottom: '14px' }}>
              <label className={styles.label}>à¦•à¦­à¦¾à¦° / à¦¬à§à¦¯à¦¾à¦¨à¦¾à¦° à¦›à¦¬à¦¿ (à¦à¦šà§à¦›à¦¿à¦•)</label>
              <div className={styles.imageUploadBox}>
                {customPageForm.bannerImage ? (
                  <img src={customPageForm.bannerImage} alt="Banner Preview" style={{ width: '120px', height: '65px', objectFit: 'cover', borderRadius: '6px' }} />
                ) : (
                  <div style={{ width: '120px', height: '65px', background: '#f1f5f9', border: '1px dashed #cbd5e1', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#64748b' }}>
                    à¦›à¦¬à¦¿ à¦¨à§‡à¦‡
                  </div>
                )}
                <div>
                  <label className={styles.uploadBtn}>
                    <MdCloudUpload /> {uploadingField === 'customPageBanner' ? 'à¦†à¦ªà¦²à§‹à¦¡ à¦¹à¦šà§à¦›à§‡...' : 'à¦•à¦­à¦¾à¦° à¦›à¦¬à¦¿ à¦†à¦ªà¦²à§‹à¦¡'}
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
                    placeholder="à¦…à¦¥à¦¬à¦¾ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ à¦‡à¦®à§‡à¦œ URL à¦ªà§‡à¦¸à§à¦Ÿ à¦•à¦°à§à¦¨"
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
                  à¦ªà§‡à¦œà§‡à¦° à¦•à¦¨à¦Ÿà§‡à¦¨à§à¦Ÿ à¦“ à¦¡à¦¿à¦œà¦¾à¦‡à¦¨ (Content & Design) *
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
                    <MdTextFields /> à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ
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
                    <MdCode /> HTML à¦“ CSS à¦•à§‹à¦¡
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
                    <MdVisibility /> à¦²à¦¾à¦‡à¦­ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰
                  </button>
                </div>
              </div>

              {/* Quick Snippets Bar (Visible in HTML mode) */}
              {customPageEditorMode === 'html' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '8px', padding: '8px 10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>à¦°à§‡à¦¡à¦¿ à¦•à§‹à¦¡ à¦¸à§à¦¨à¦ªà§‡à¦Ÿ:</span>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_CARD)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + à¦¸à§à¦Ÿà¦¾à¦‡à¦²à¦¿à¦¶ à¦•à¦¾à¦°à§à¦¡
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_GRID)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + à§¨-à¦•à¦²à¦¾à¦® à¦—à§à¦°à¦¿à¦¡
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_TABLE)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + à¦Ÿà§‡à¦¬à¦¿à¦²
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_ALERT)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + à¦…à§à¦¯à¦¾à¦²à¦¾à¦°à§à¦Ÿ à¦¬à¦•à§à¦¸
                  </button>
                  <button
                    type="button"
                    onClick={() => insertCodeSnippet(SNIPPET_VIDEO)}
                    style={{ padding: '4px 9px', fontSize: '11px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '5px', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + à¦‡à¦‰à¦Ÿà¦¿à¦‰à¦¬ à¦­à¦¿à¦¡à¦¿à¦“
                  </button>
                </div>
              )}

              {/* Editor Modes Rendering */}
              {customPageEditorMode === 'preview' ? (
                <div style={{ border: '2px dashed #0284c7', borderRadius: '10px', padding: '18px', background: '#ffffff', minHeight: '260px', maxHeight: '420px', overflowY: 'auto' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#0284c7' }}>ðŸ‘ï¸ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦®à§‹à¦¡ (à¦“à§Ÿà§‡à¦¬à¦¸à¦¾à¦‡à¦Ÿà§‡ à¦¯à§‡à¦®à¦¨ à¦¦à§‡à¦–à¦¾à¦¬à§‡)</span>
                    <button
                      type="button"
                      onClick={() => setCustomPageEditorMode('html')}
                      style={{ padding: '3px 10px', fontSize: '11px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                    >
                      à¦•à§‹à¦¡ à¦à¦¡à¦¿à¦Ÿà¦°à§‡ à¦«à¦¿à¦°à§à¦¨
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
                    {customPageForm.title || 'à¦ªà§‡à¦œà§‡à¦° à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®'}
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
                      (à¦•à§‹à¦¨à§‹ à¦•à¦¨à¦Ÿà§‡à¦¨à§à¦Ÿ à¦²à§‡à¦–à¦¾ à¦¹à§Ÿà¦¨à¦¿à¥¤ à¦Ÿà§‡à¦•à§à¦¸à¦Ÿ à¦¬à¦¾ HTML à¦•à§‹à¦¡ à¦²à¦¿à¦–à§à¦¨ à¦à¦¬à¦‚ à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦¦à§‡à¦–à§à¦¨)
                    </div>
                  )}
                </div>
              ) : customPageEditorMode === 'html' ? (
                <div>
                  <textarea 
                    rows={12}
                    placeholder="<!-- à¦à¦–à¦¾à¦¨à§‡ à¦¸à¦®à§à¦ªà§‚à¦°à§à¦£ HTML à¦à¦¬à¦‚ CSS à¦•à§‹à¦¡ à¦²à¦¿à¦–à§à¦¨ -->&#10;<style>&#10;  .my-title { color: #0f766e; font-weight: bold; }&#10;</style>&#10;&#10;<div class='my-title'>&#10;  à¦¸à§à¦¬à¦¾à¦—à¦¤à¦® à¦†à¦®à¦¾à¦¦à§‡à¦° à¦¨à¦¤à§à¦¨ à¦ªà§‡à¦œà§‡&#10;</div>"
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
                    <span>ðŸ’¡ <strong>à¦Ÿà¦¿à¦ªà¦¸:</strong> à¦†à¦ªà¦¨à¦¿ à¦¸à¦°à¦¾à¦¸à¦°à¦¿ <code>&lt;style&gt;...&lt;/style&gt;</code> à¦Ÿà§à¦¯à¦¾à¦— à¦¸à¦¹ <code>&lt;div&gt;</code>, <code>&lt;table&gt;</code>, <code>&lt;iframe&gt;</code> à¦•à§‹à¦¡ à¦²à¦¿à¦–à¦¤à§‡ à¦ªà¦¾à¦°à§‡à¦¨à¥¤</span>
                    <button 
                      type="button" 
                      onClick={() => setCustomPageEditorMode('preview')} 
                      style={{ background: 'none', border: 'none', color: '#0284c7', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      à¦ªà§à¦°à¦¿à¦­à¦¿à¦‰ à¦¦à§‡à¦–à§à¦¨ â†—
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <textarea 
                    className={styles.textarea}
                    rows={8}
                    placeholder="à¦à¦–à¦¾à¦¨à§‡ à¦ªà§‡à¦œà§‡à¦° à¦¬à¦¿à¦¸à§à¦¤à¦¾à¦°à¦¿à¦¤ à¦¬à¦¿à¦¬à¦°à¦£ à¦²à¦¿à¦–à§à¦¨à¥¤ à¦¨à¦¤à§à¦¨ à¦ªà§à¦¯à¦¾à¦°à¦¾à¦—à§à¦°à¦¾à¦« à¦²à¦¿à¦–à¦¤à§‡ à¦à¦¨à§à¦Ÿà¦¾à¦° à¦šà¦¾à¦ªà§à¦¨à¥¤&#10;à¦Ÿà¦¿à¦ªà¦¸:&#10;# à¦ªà§à¦°à¦§à¦¾à¦¨ à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®&#10;## à¦‰à¦ª-à¦¶à¦¿à¦°à§‹à¦¨à¦¾à¦®&#10;* à¦¬à§à¦²à§‡à¦Ÿ à¦ªà§Ÿà§‡à¦¨à§à¦Ÿ"
                    value={customPageForm.content}
                    onChange={e => setCustomPageForm({ ...customPageForm, content: e.target.value })}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '11.5px', color: '#64748b' }}>
                    <span>à¦ªà§‡à¦œà§‡à¦° à¦¸à¦¾à¦§à¦¾à¦°à¦£ à¦ªà§à¦¯à¦¾à¦°à¦¾à¦—à§à¦°à¦¾à¦« à¦¬à¦¾ à¦¬à§à¦²à§‡à¦Ÿ à¦ªà§Ÿà§‡à¦¨à§à¦Ÿ à¦†à¦•à¦¾à¦°à§‡ à¦²à¦¿à¦–à§à¦¨à¥¤</span>
                    <button 
                      type="button" 
                      onClick={() => setCustomPageEditorMode('html')} 
                      style={{ background: 'none', border: 'none', color: '#0f766e', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      HTML/CSS à¦•à§‹à¦¡ à¦®à§‹à¦¡à§‡ à¦°à§‚à¦ªà¦¾à¦¨à§à¦¤à¦° à¦•à¦°à§à¦¨ â†—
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
                à¦ªà§‡à¦œà¦Ÿà¦¿ à¦ªà¦¾à¦¬à¦²à¦¿à¦•à¦²à¦¿ à¦ªà§à¦°à¦•à¦¾à¦¶ à¦•à¦°à§à¦¨ (Published)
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
                à¦¬à¦¾à¦¤à¦¿à¦²
              </button>
              <button 
                type="button" 
                className={styles.saveBtnTop}
                style={{ background: '#0f766e', opacity: savingCustomPage ? 0.7 : 1, cursor: savingCustomPage ? 'wait' : 'pointer' }}
                onClick={handleSaveCustomPage}
                disabled={savingCustomPage}
              >
                <MdCheckCircle /> {savingCustomPage ? 'à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦¹à¦šà§à¦›à§‡...' : (editingCustomPage ? 'à¦ªà§‡à¦œ à¦†à¦ªà¦¡à§‡à¦Ÿ à¦•à¦°à§à¦¨' : 'à¦ªà§‡à¦œ à¦¸à¦‚à¦°à¦•à§à¦·à¦£ à¦•à¦°à§à¦¨')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WebsiteCmsManager;
