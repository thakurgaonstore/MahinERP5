import React, { useState } from 'react';
import { MdFileDownload, MdSearch } from 'react-icons/md';
import { FaFilePdf, FaDownload } from 'react-icons/fa';
import { DEFAULT_DOWNLOADS } from '../../utils/govtWebsiteDefaults';
import styles from './GovtWebsiteTheme.module.css';

const DynamicDownloadsCenter = ({ websiteData, isGovt = true }) => {
  const [dlCategoryFilter, setDlCategoryFilter] = useState('সকল');
  const [searchTerm, setSearchTerm] = useState('');

  const rawDownloads = (websiteData?.academicDownloads && websiteData.academicDownloads.length > 0)
    ? websiteData.academicDownloads
    : (websiteData?.downloads && websiteData.downloads.length > 0)
      ? websiteData.downloads
      : DEFAULT_DOWNLOADS;

  const categories = ['সকল', 'সিলেবাস', 'রুটিন', 'ক্যালেন্ডার', 'প্রসপেক্টাস', 'ফরম'];

  const filteredDownloads = rawDownloads.filter(item => {
    // 1. Category Filter
    let catMatch = true;
    if (dlCategoryFilter === 'সিলেবাস') catMatch = item.category === 'Syllabus' || item.title?.includes('সিলেবাস');
    else if (dlCategoryFilter === 'রুটিন') catMatch = item.category === 'Routine' || item.title?.includes('রুটিন');
    else if (dlCategoryFilter === 'ক্যালেন্ডার') catMatch = item.category === 'Calendar' || item.title?.includes('ক্যালেন্ডার');
    else if (dlCategoryFilter === 'প্রসপেক্টাস') catMatch = item.category === 'Prospectus' || item.title?.includes('প্রসপেক্টাস');
    else if (dlCategoryFilter === 'ফরম') catMatch = item.category === 'Form' || item.title?.includes('ফরম');

    // 2. Search Term Filter
    let searchMatch = true;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      searchMatch = (item.title || '').toLowerCase().includes(q) || (item.category || '').toLowerCase().includes(q);
    }

    return catMatch && searchMatch;
  });

  const getBadgeClass = (cat) => {
    if (cat === 'Syllabus') return styles.dlCategorySyllabus;
    if (cat === 'Routine') return styles.dlCategoryRoutine;
    if (cat === 'Calendar') return styles.dlCategoryCalendar;
    if (cat === 'Prospectus') return styles.dlCategoryProspectus;
    return styles.dlCategoryForm;
  };

  const getBadgeLabel = (cat) => {
    if (cat === 'Syllabus') return 'সিলেবাস';
    if (cat === 'Routine') return 'ক্লাস রুটিন';
    if (cat === 'Calendar') return 'ছুটির ক্যালেন্ডার';
    if (cat === 'Prospectus') return 'প্রসপেক্টাস';
    return 'ফরম ও প্রত্যয়ন';
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '10px 0 30px 0' }}>
      {/* Header and Filter Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#006a4e', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MdFileDownload style={{ fontSize: '26px' }} />
            {websiteData?.downloadsTitle || 'একাডেমিক ডাউনলোড ও সিলেবাস সেন্টার'}
          </h2>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
            প্রতিষ্ঠান কর্তৃক প্রকাশিত অফিসিয়াল ক্লাস রুটিন, সিলেবাস, বাৎসরিক ক্যালেন্ডার ও আবেদন ফরম ডাউনলোড করুন।
          </p>
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', minWidth: '240px' }}>
          <input
            type="text"
            placeholder="ফাইল খুঁজুন..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '8px 12px 8px 34px', borderRadius: '20px', border: '1.5px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
          />
          <MdSearch style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '18px' }} />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className={styles.downloadsFilter} style={{ marginBottom: '20px' }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`${styles.dlFilterBtn} ${dlCategoryFilter === cat ? styles.dlFilterBtnActive : ''}`}
            onClick={() => setDlCategoryFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Downloads Grid */}
      {filteredDownloads.length === 0 ? (
        <div style={{ background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '12px', padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
          <MdFileDownload style={{ fontSize: '42px', color: '#94a3b8', marginBottom: '8px' }} />
          <div style={{ fontSize: '15px', fontWeight: 600 }}>এই ক্যাটাগরিতে কোনো ডাউনলোড ফাইল পাওয়া যায়নি</div>
          <p style={{ fontSize: '13px', margin: '4px 0 0 0' }}>অনুগ্রহ করে অন্য কোনো ক্যাটাগরি বা অনুসন্ধানী শব্দ দিয়ে চেষ্টা করুন।</p>
        </div>
      ) : (
        <div className={styles.downloadsGrid}>
          {filteredDownloads.map((item, idx) => (
            <div key={item.id || idx} className={styles.downloadCard} style={{ background: '#ffffff' }}>
              <div>
                <span className={`${styles.dlCategoryBadge} ${getBadgeClass(item.category)}`}>
                  {getBadgeLabel(item.category)}
                </span>
                <h4 className={styles.dlTitle}>{item.title}</h4>
              </div>
              <div className={styles.dlFooter}>
                <span className={styles.dlMetaText}>
                  📅 {item.date || '২০২৬'} {item.fileSize ? `| 📦 ${item.fileSize}` : ''}
                </span>
                {item.fileUrl ? (
                  <a 
                    href={item.fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className={styles.dlBtn}
                    download
                  >
                    <FaFilePdf /> ডাউনলোড
                  </a>
                ) : (
                  <button 
                    type="button" 
                    className={styles.dlBtn}
                    onClick={() => alert('ডাউনলোড ফাইল শীঘ্রই বিদ্যালয় কর্তৃক সরাসরি যুক্ত করা হবে।')}
                  >
                    <FaDownload /> ডাউনলোড
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DynamicDownloadsCenter;

