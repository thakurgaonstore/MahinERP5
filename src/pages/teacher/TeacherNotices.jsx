import React, { useState, useEffect } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { collection, query, getDocs, doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { printOfficialNotice } from '../../utils/printNoticeHelper';
import { 
  MdNotificationsActive, 
  MdSearch, 
  MdDateRange, 
  MdPerson, 
  MdCategory, 
  MdArrowBack,
  MdClose,
  MdPrint
} from 'react-icons/md';

const TeacherNotices = () => {
  const { currentTeacher } = useTeacherAuth();
  const navigate = useNavigate();

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [schoolProfile, setSchoolProfile] = useState(null);

  useEffect(() => {
    if (currentTeacher?.schoolId) {
      fetchNotices();
    }
  }, [currentTeacher]);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'schools', currentTeacher.schoolId, 'notices'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => {
        const data = d.data();
        // Filter notices meant for teachers or all
        const target = data.target || 'all';
        if (target === 'all' || target === 'teachers' || target === 'staff') {
          list.push({ id: d.id, ...data });
        }
      });
      // Sort newest first
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setNotices(list);
    } catch (err) {
      console.error("Error fetching teacher notices:", err);
    } finally {
      setLoading(false);
    }
  };

  // Get distinct categories
  const categories = ['all', ...new Set(notices.map(n => n.category || 'সাধারণ').filter(Boolean))];

  // Filtered notices
  const filteredNotices = notices.filter(n => {
    const matchesCategory = selectedCategory === 'all' || (n.category || 'সাধারণ') === selectedCategory;
    const matchesSearch = !searchTerm.trim() || 
      (n.title && n.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (n.content && n.content.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const getCategoryBadgeStyle = (category) => {
    switch (category) {
      case 'জরুরি':
        return { background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5' };
      case 'ছুটি':
        return { background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0' };
      case 'পরীক্ষা':
        return { background: '#e0e7ff', color: '#4338ca', border: '1px solid #c7d2fe' };
      case 'অনুষ্ঠান':
        return { background: '#fdf4ff', color: '#c026d3', border: '1px solid #f5d0fe' };
      default:
        return { background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' };
    }
  };

  const handlePrintNotice = async (n) => {
    let sInfo = schoolProfile;
    if (!sInfo && currentTeacher?.schoolId) {
      try {
        const rootSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId));
        const setSnap = await getDoc(doc(db, 'schools', currentTeacher.schoolId, 'settings', 'global'));
        sInfo = { ...(rootSnap.exists() ? rootSnap.data() : {}), ...(setSnap.exists() ? setSnap.data() : {}) };
        setSchoolProfile(sInfo);
      } catch (e) {
        console.error("Error fetching school profile:", e);
      }
    }
    printOfficialNotice({
      notice: n,
      schoolInfo: {
        nameBn: sInfo?.schoolNameBn || sInfo?.schoolName || currentTeacher?.schoolName || 'বিদ্যালয়ের নোটিশ বোর্ড',
        nameEn: sInfo?.schoolNameEn || '',
        logoUrl: sInfo?.logoUrl || sInfo?.logo || currentTeacher?.schoolLogo || '',
        eiin: sInfo?.eiin || '',
        schoolCode: sInfo?.schoolCode || '',
        address: sInfo?.addressBn || sInfo?.addressEn || sInfo?.address || '',
        phone: sInfo?.phone || sInfo?.mobile || '',
        email: sInfo?.email || ''
      }
    });
  };

  return (
    <div style={styles.container}>
      {/* Header Banner */}
      <div style={styles.headerCard}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              onClick={() => navigate('/teacher')} 
              style={styles.backBtn}
              title="হোমে ফিরুন"
            >
              <MdArrowBack size={20} />
            </button>
            <div style={styles.headerIconWrapper}>
              <MdNotificationsActive size={26} color="#ffffff" />
            </div>
            <div>
              <h2 style={styles.headerTitle}>নোটিশ বোর্ড (Notice Board)</h2>
              <p style={styles.headerSubtitle}>শিক্ষক ও বিদ্যালয় সম্পর্কিত সকল বিজ্ঞপ্তি</p>
            </div>
          </div>
          <div style={styles.noticeCountBadge}>
            মোট {notices.length} টি
          </div>
        </div>

        {/* Search Bar */}
        <div style={styles.searchWrapper}>
          <MdSearch size={20} color="#94a3b8" style={{ marginLeft: '12px' }} />
          <input 
            type="text"
            placeholder="নোটিশ খুঁজুন (শিরোনাম বা বিষয়)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.searchInput}
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} style={styles.clearSearchBtn}>
              <MdClose size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div style={styles.categoryScroll}>
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat;
          const label = cat === 'all' ? 'সকল নোটিশ' : cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              style={{
                ...styles.categoryPill,
                backgroundColor: isSelected ? '#4f46e5' : '#ffffff',
                color: isSelected ? '#ffffff' : '#475569',
                boxShadow: isSelected ? '0 4px 12px rgba(79, 70, 229, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
                borderColor: isSelected ? '#4f46e5' : '#e2e8f0'
              }}
            >
              {cat === 'all' && '📋 '}
              {cat === 'জরুরি' && '🚨 '}
              {cat === 'ছুটি' && '🏖️ '}
              {cat === 'পরীক্ষা' && '📝 '}
              {label}
            </button>
          );
        })}
      </div>

      {/* Notice List */}
      {loading ? (
        <div style={styles.loadingBox}>
          <div style={styles.spinner}></div>
          <p style={{ marginTop: '12px', color: '#64748b', fontSize: '14px', fontWeight: '600' }}>
            নোটিশ লোড হচ্ছে...
          </p>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div style={styles.emptyCard}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📢</div>
          <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: '0 0 6px 0' }}>
            {searchTerm ? 'কোনো নোটিশ পাওয়া যায়নি' : 'বর্তমানে কোনো নোটিশ নেই'}
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
            {searchTerm ? 'অন্য কোনো শব্দ দিয়ে পুনরায় অনুসন্ধান করুন।' : 'বিদ্যালয় কর্তৃপক্ষ নোটিশ প্রকাশ করলে এখানে দেখতে পাবেন।'}
          </p>
        </div>
      ) : (
        <div style={styles.noticeList}>
          {filteredNotices.map((n) => {
            const badgeStyle = getCategoryBadgeStyle(n.category || 'সাধারণ');
            return (
              <div 
                key={n.id} 
                style={styles.noticeCard}
                onClick={() => setSelectedNotice(n)}
              >
                <div style={styles.noticeCardTop}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ ...styles.categoryBadge, ...badgeStyle }}>
                      <MdCategory size={12} style={{ marginRight: '4px' }} />
                      {n.category || 'সাধারণ'}
                    </span>
                    {n.target === 'teachers' && (
                      <span style={styles.targetBadgeTeacher}>
                        🧑‍🏫 শিক্ষকদের জন্য
                      </span>
                    )}
                    {n.target === 'all' && (
                      <span style={styles.targetBadgeAll}>
                        👥 সকলের জন্য
                      </span>
                    )}
                  </div>
                  <div style={styles.noticeDate}>
                    <MdDateRange size={14} style={{ marginRight: '4px' }} />
                    {n.date || new Date(n.createdAt || Date.now()).toLocaleDateString('bn-BD')}
                  </div>
                </div>

                <h3 style={styles.noticeTitle}>
                  {n.title}
                </h3>

                <p style={styles.noticeSnippet}>
                  {n.content}
                </p>

                <div style={styles.noticeCardFooter}>
                  <span style={styles.noticeAuthor}>
                    <MdPerson size={14} style={{ marginRight: '4px' }} />
                    {n.author || 'School Admin'}
                  </span>
                  <button 
                    style={styles.viewDetailBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedNotice(n);
                    }}
                  >
                    বিস্তারিত পড়ুন →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Notice Detail Modal */}
      {selectedNotice && (
        <div style={styles.modalOverlay} onClick={() => setSelectedNotice(null)}>
          <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ ...styles.categoryBadge, ...getCategoryBadgeStyle(selectedNotice.category || 'সাধারণ') }}>
                  {selectedNotice.category || 'সাধারণ'}
                </span>
                <span style={styles.noticeDate}>
                  📅 {selectedNotice.date || new Date(selectedNotice.createdAt || Date.now()).toLocaleDateString('bn-BD')}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button 
                  onClick={() => handlePrintNotice(selectedNotice)} 
                  style={styles.modalActionBtn}
                  title="প্রিন্ট করুন"
                >
                  <MdPrint size={18} />
                </button>
                <button 
                  onClick={() => setSelectedNotice(null)} 
                  style={styles.modalCloseBtn}
                >
                  <MdClose size={20} />
                </button>
              </div>
            </div>

            <div style={styles.modalBody}>
              <h2 style={styles.modalTitle}>{selectedNotice.title}</h2>
              <div style={styles.modalMeta}>
                <span>✍️ প্রেরক: <strong>{selectedNotice.author || 'বিদ্যালয় প্রশাসন'}</strong></span>
                <span>🎯 প্রাপক: <strong>{selectedNotice.target === 'teachers' ? 'শিক্ষকবৃন্দ' : 'সকলের জন্য'}</strong></span>
              </div>
              <div style={styles.modalContent}>
                {selectedNotice.content}
              </div>
            </div>

            <div style={styles.modalFooter}>
              <button 
                onClick={() => setSelectedNotice(null)}
                style={styles.closeBtn}
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  container: {
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    maxWidth: '800px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box'
  },
  headerCard: {
    background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    borderRadius: '24px',
    padding: '20px',
    color: '#ffffff',
    boxShadow: '0 10px 25px -5px rgba(79, 70, 229, 0.3)',
    position: 'relative',
    overflow: 'hidden'
  },
  backBtn: {
    width: '38px',
    height: '38px',
    borderRadius: '12px',
    background: 'rgba(255, 255, 255, 0.2)',
    border: 'none',
    color: '#ffffff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    backdropFilter: 'blur(8px)',
    transition: 'all 0.2s'
  },
  headerIconWrapper: {
    width: '46px',
    height: '46px',
    borderRadius: '14px',
    background: 'rgba(255, 255, 255, 0.25)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(8px)'
  },
  headerTitle: {
    fontSize: '20px',
    fontWeight: '800',
    margin: 0,
    letterSpacing: '-0.02em'
  },
  headerSubtitle: {
    fontSize: '12px',
    color: '#e0e7ff',
    margin: '2px 0 0 0',
    fontWeight: '500'
  },
  noticeCountBadge: {
    background: 'rgba(255, 255, 255, 0.25)',
    color: '#ffffff',
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '700',
    backdropFilter: 'blur(4px)'
  },
  searchWrapper: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: '14px',
    padding: '4px 8px',
    marginTop: '12px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
  },
  searchInput: {
    flex: 1,
    border: 'none',
    outline: 'none',
    padding: '10px 10px',
    fontSize: '14px',
    color: '#1e293b',
    background: 'transparent'
  },
  clearSearchBtn: {
    background: '#f1f5f9',
    border: 'none',
    borderRadius: '50%',
    width: '24px',
    height: '24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: '#64748b'
  },
  categoryScroll: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    paddingBottom: '4px',
    WebkitOverflowScrolling: 'touch'
  },
  categoryPill: {
    padding: '8px 16px',
    borderRadius: '12px',
    fontSize: '13px',
    fontWeight: '700',
    border: '1.5px solid #e2e8f0',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)'
  },
  loadingBox: {
    padding: '40px 20px',
    textAlign: 'center',
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #f1f5f9'
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px solid #e2e8f0',
    borderTopColor: '#4f46e5',
    borderRadius: '50%',
    margin: '0 auto',
    animation: 'spin 0.8s linear infinite'
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    padding: '40px 20px',
    textAlign: 'center',
    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
    border: '1px solid #f1f5f9'
  },
  noticeList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  noticeCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    padding: '20px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
    border: '1px solid #f1f5f9',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  noticeCardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px'
  },
  categoryBadge: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '6px',
    display: 'inline-flex',
    alignItems: 'center'
  },
  targetBadgeTeacher: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '6px',
    backgroundColor: '#ede9fe',
    color: '#7c3aed',
    border: '1px solid #ddd6fe'
  },
  targetBadgeAll: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '6px',
    backgroundColor: '#e0f2fe',
    color: '#0284c7',
    border: '1px solid #bae6fd'
  },
  noticeDate: {
    fontSize: '12px',
    color: '#64748b',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center'
  },
  noticeTitle: {
    fontSize: '16px',
    fontWeight: '800',
    color: '#0f172a',
    margin: 0,
    lineHeight: '1.4'
  },
  noticeSnippet: {
    fontSize: '13px',
    color: '#475569',
    lineHeight: '1.6',
    margin: 0,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  },
  noticeCardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '8px',
    borderTop: '1px solid #f8fafc',
    fontSize: '12px'
  },
  noticeAuthor: {
    color: '#94a3b8',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center'
  },
  viewDetailBtn: {
    background: 'none',
    border: 'none',
    color: '#4f46e5',
    fontWeight: '700',
    cursor: 'pointer',
    padding: 0,
    fontSize: '12px'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    zIndex: 1000
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    maxWidth: '650px',
    width: '100%',
    maxHeight: '90vh',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    overflow: 'hidden'
  },
  modalHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  modalActionBtn: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    color: '#475569',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  modalCloseBtn: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    border: 'none',
    backgroundColor: '#f1f5f9',
    color: '#475569',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer'
  },
  modalBody: {
    padding: '24px',
    overflowY: 'auto'
  },
  modalTitle: {
    fontSize: '20px',
    fontWeight: '800',
    color: '#0f172a',
    margin: '0 0 12px 0',
    lineHeight: '1.4'
  },
  modalMeta: {
    display: 'flex',
    gap: '16px',
    flexWrap: 'wrap',
    fontSize: '12px',
    color: '#64748b',
    backgroundColor: '#f8fafc',
    padding: '10px 14px',
    borderRadius: '12px',
    marginBottom: '20px'
  },
  modalContent: {
    fontSize: '15px',
    lineHeight: '1.8',
    color: '#334155',
    whiteSpace: 'pre-wrap'
  },
  modalFooter: {
    padding: '16px 20px',
    borderTop: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'flex-end'
  },
  closeBtn: {
    padding: '10px 20px',
    borderRadius: '12px',
    border: 'none',
    backgroundColor: '#4f46e5',
    color: '#ffffff',
    fontWeight: '700',
    fontSize: '14px',
    cursor: 'pointer'
  }
};

export default TeacherNotices;
