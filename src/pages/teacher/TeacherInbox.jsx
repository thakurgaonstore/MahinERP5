import React, { useState, useEffect } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { collection, query, getDocs, doc, updateDoc, limit } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { 
  MdChat, 
  MdSearch, 
  MdDateRange, 
  MdPerson, 
  MdArrowBack,
  MdClose,
  MdMarkEmailRead,
  MdOutlineMarkEmailUnread,
  MdCheckCircle,
  MdAccessTime
} from 'react-icons/md';

const TeacherInbox = () => {
  const { currentTeacher } = useTeacherAuth();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); // 'all' | 'unread'
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [updatingRead, setUpdatingRead] = useState(false);

  useEffect(() => {
    if (currentTeacher?.schoolId) {
      fetchMessages();
    }
  }, [currentTeacher]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'schools', currentTeacher.schoolId, 'direct_messages'), limit(100));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => {
        const m = d.data();
        // Check if message belongs to this teacher
        const isForThisTeacher = 
          m.recipientType === 'all_teachers' ||
          (
            (m.recipientType === 'teacher' || m.recipientType === 'staff' || !m.recipientType) &&
            (
              m.recipientId === currentTeacher.id ||
              (currentTeacher.staffId && m.recipientId === currentTeacher.staffId) ||
              (currentTeacher.phone && m.recipientPhone === currentTeacher.phone) ||
              (m.recipientName && (
                m.recipientName.trim().toLowerCase() === (currentTeacher.nameEn || '').trim().toLowerCase() ||
                m.recipientName.trim().toLowerCase() === (currentTeacher.nameBn || '').trim().toLowerCase()
              ))
            )
          );

        if (isForThisTeacher) {
          list.push({ id: d.id, ...m });
        }
      });

      // Sort newest first
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setMessages(list);
    } catch (err) {
      console.error("Error fetching teacher messages:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (msg) => {
    if (msg.read) return;
    setUpdatingRead(true);
    try {
      await updateDoc(doc(db, 'schools', currentTeacher.schoolId, 'direct_messages', msg.id), {
        read: true
      });
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, read: true } : m));
      if (selectedMessage && selectedMessage.id === msg.id) {
        setSelectedMessage(prev => ({ ...prev, read: true }));
      }
    } catch (err) {
      console.error("Error marking message as read:", err);
    } finally {
      setUpdatingRead(false);
    }
  };

  const handleOpenMessage = (msg) => {
    setSelectedMessage(msg);
    if (!msg.read) {
      handleMarkAsRead(msg);
    }
  };

  // Filtered messages
  const unreadCount = messages.filter(m => !m.read).length;

  const filteredMessages = messages.filter(m => {
    const matchesFilter = filterType === 'all' || (filterType === 'unread' && !m.read);
    const matchesSearch = !searchTerm.trim() || 
      (m.title && m.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.message && m.message.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.sender && m.sender.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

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
              <MdChat size={26} color="#ffffff" />
            </div>
            <div>
              <h2 style={styles.headerTitle}>ইনবক্স (Teacher Inbox)</h2>
              <p style={styles.headerSubtitle}>স্কুল প্রশাসন থেকে প্রেরিত সরাসরি বার্তা</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {unreadCount > 0 && (
              <div style={styles.unreadBadge}>
                {unreadCount} টি নতুন
              </div>
            )}
            <div style={styles.totalBadge}>
              মোট {messages.length}
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div style={styles.searchWrapper}>
          <MdSearch size={20} color="#94a3b8" style={{ marginLeft: '12px' }} />
          <input 
            type="text"
            placeholder="বার্তা বিষয় বা বিষয়বস্তু দিয়ে খুঁজুন..."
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

      {/* Filter Tabs */}
      <div style={styles.filterTabs}>
        <button
          onClick={() => setFilterType('all')}
          style={{
            ...styles.filterTabBtn,
            backgroundColor: filterType === 'all' ? '#059669' : '#ffffff',
            color: filterType === 'all' ? '#ffffff' : '#475569',
            borderColor: filterType === 'all' ? '#059669' : '#e2e8f0',
            boxShadow: filterType === 'all' ? '0 4px 12px rgba(5, 150, 105, 0.25)' : 'none'
          }}
        >
          📬 সকল বার্তা ({messages.length})
        </button>
        <button
          onClick={() => setFilterType('unread')}
          style={{
            ...styles.filterTabBtn,
            backgroundColor: filterType === 'unread' ? '#059669' : '#ffffff',
            color: filterType === 'unread' ? '#ffffff' : '#475569',
            borderColor: filterType === 'unread' ? '#059669' : '#e2e8f0',
            boxShadow: filterType === 'unread' ? '0 4px 12px rgba(5, 150, 105, 0.25)' : 'none'
          }}
        >
          ✉️ অপঠিত ({unreadCount})
        </button>
      </div>

      {/* Messages List */}
      {loading ? (
        <div style={styles.loadingBox}>
          <div style={styles.spinner}></div>
          <p style={{ marginTop: '12px', color: '#64748b', fontSize: '14px', fontWeight: '600' }}>
            বার্তা লোড হচ্ছে...
          </p>
        </div>
      ) : filteredMessages.length === 0 ? (
        <div style={styles.emptyCard}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>💬</div>
          <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#1e293b', margin: '0 0 6px 0' }}>
            {searchTerm ? 'কোনো বার্তা পাওয়া যায়নি' : filterType === 'unread' ? 'কোনো অপঠিত বার্তা নেই' : 'ইনবক্সে কোনো বার্তা নেই'}
          </h3>
          <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
            স্কুল অ্যাডমিন থেকে পাঠানো যেকোনো ব্যক্তিগত বা জরুরি বার্তা এখানে সরাসরি দেখতে পাবেন।
          </p>
        </div>
      ) : (
        <div style={styles.messagesList}>
          {filteredMessages.map((msg) => {
            const isUnread = !msg.read;
            return (
              <div 
                key={msg.id}
                style={{
                  ...styles.messageCard,
                  backgroundColor: isUnread ? '#f0fdf4' : '#ffffff',
                  borderColor: isUnread ? '#86efac' : '#f1f5f9'
                }}
                onClick={() => handleOpenMessage(msg)}
              >
                <div style={styles.cardHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {isUnread ? (
                      <span style={styles.unreadDot} title="নতুন অপঠিত বার্তা"></span>
                    ) : (
                      <MdCheckCircle size={16} color="#10b981" />
                    )}
                    <span style={styles.senderBadge}>
                      🏛️ {msg.sender || 'School Admin'}
                    </span>
                  </div>
                  <span style={styles.messageDate}>
                    <MdAccessTime size={13} style={{ marginRight: '4px' }} />
                    {msg.date || new Date(msg.createdAt || Date.now()).toLocaleDateString('bn-BD')}
                  </span>
                </div>

                <h3 style={{
                  ...styles.messageTitle,
                  color: isUnread ? '#065f46' : '#1e293b',
                  fontWeight: isUnread ? '800' : '700'
                }}>
                  {msg.title}
                </h3>

                <p style={styles.messageSnippet}>
                  {msg.message}
                </p>

                <div style={styles.cardFooter}>
                  <span style={{ fontSize: '11px', color: isUnread ? '#059669' : '#94a3b8', fontWeight: '600' }}>
                    {isUnread ? '● নতুন বার্তা' : '✓ পড়া হয়েছে'}
                  </span>
                  <button 
                    style={styles.openBtn}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenMessage(msg);
                    }}
                  >
                    পড়ুন ও বিস্তারিত →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Message View Modal */}
      {selectedMessage && (
        <div style={styles.modalOverlay} onClick={() => setSelectedMessage(null)}>
          <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={styles.senderBadge}>
                  🏛️ {selectedMessage.sender || 'School Admin'}
                </span>
                <span style={styles.messageDate}>
                  📅 {selectedMessage.date || new Date(selectedMessage.createdAt || Date.now()).toLocaleString('bn-BD')}
                </span>
              </div>
              <button 
                onClick={() => setSelectedMessage(null)} 
                style={styles.modalCloseBtn}
              >
                <MdClose size={20} />
              </button>
            </div>

            <div style={styles.modalBody}>
              <h2 style={styles.modalTitle}>{selectedMessage.title}</h2>
              
              <div style={styles.modalMeta}>
                <div><strong>প্রেরক:</strong> {selectedMessage.sender || 'বিদ্যালয় প্রশাসন (School Admin)'}</div>
                <div><strong>প্রাপক:</strong> {currentTeacher?.nameEn || currentTeacher?.nameBn} ({currentTeacher?.designation || 'শিক্ষক'})</div>
              </div>

              <div style={styles.modalMessageText}>
                {selectedMessage.message}
              </div>
            </div>

            <div style={styles.modalFooter}>
              {!selectedMessage.read ? (
                <button 
                  onClick={() => handleMarkAsRead(selectedMessage)}
                  disabled={updatingRead}
                  style={styles.markReadBtn}
                >
                  <MdMarkEmailRead size={18} /> পড়া হয়েছে চিহ্নিত করুন
                </button>
              ) : (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: '#059669', fontWeight: '600' }}>
                  <MdCheckCircle size={18} /> পড়া হয়েছে
                </span>
              )}
              <button 
                onClick={() => setSelectedMessage(null)}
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
    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    borderRadius: '24px',
    padding: '20px',
    color: '#ffffff',
    boxShadow: '0 10px 25px -5px rgba(5, 150, 105, 0.3)',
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
    color: '#d1fae5',
    margin: '2px 0 0 0',
    fontWeight: '500'
  },
  unreadBadge: {
    background: '#ef4444',
    color: '#ffffff',
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '800',
    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.4)'
  },
  totalBadge: {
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
  filterTabs: {
    display: 'flex',
    gap: '8px'
  },
  filterTabBtn: {
    padding: '8px 16px',
    borderRadius: '12px',
    fontSize: '13px',
    fontWeight: '700',
    border: '1.5px solid #e2e8f0',
    cursor: 'pointer',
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
    borderTopColor: '#059669',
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
  messagesList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  messageCard: {
    borderRadius: '20px',
    padding: '18px 20px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
    border: '1.5px solid',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '6px'
  },
  unreadDot: {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: '#10b981',
    boxShadow: '0 0 8px rgba(16, 185, 129, 0.8)'
  },
  senderBadge: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '6px',
    backgroundColor: '#ecfdf5',
    color: '#047857',
    border: '1px solid #a7f3d0'
  },
  messageDate: {
    fontSize: '12px',
    color: '#64748b',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center'
  },
  messageTitle: {
    fontSize: '16px',
    margin: '2px 0 0 0',
    lineHeight: '1.4'
  },
  messageSnippet: {
    fontSize: '13px',
    color: '#475569',
    lineHeight: '1.6',
    margin: 0,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: '6px',
    borderTop: '1px solid rgba(0,0,0,0.04)',
    fontSize: '12px'
  },
  openBtn: {
    background: 'none',
    border: 'none',
    color: '#059669',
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
    maxWidth: '600px',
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
    fontSize: '19px',
    fontWeight: '800',
    color: '#0f172a',
    margin: '0 0 14px 0',
    lineHeight: '1.4'
  },
  modalMeta: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '12px',
    color: '#64748b',
    backgroundColor: '#f8fafc',
    padding: '10px 14px',
    borderRadius: '12px',
    marginBottom: '16px'
  },
  modalMessageText: {
    fontSize: '15px',
    lineHeight: '1.8',
    color: '#334155',
    whiteSpace: 'pre-wrap',
    padding: '4px 0'
  },
  modalFooter: {
    padding: '16px 20px',
    borderTop: '1px solid #f1f5f9',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px'
  },
  markReadBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 14px',
    borderRadius: '10px',
    border: '1.5px solid #a7f3d0',
    backgroundColor: '#ecfdf5',
    color: '#047857',
    fontWeight: '700',
    fontSize: '13px',
    cursor: 'pointer'
  },
  closeBtn: {
    padding: '10px 20px',
    borderRadius: '12px',
    border: 'none',
    backgroundColor: '#059669',
    color: '#ffffff',
    fontWeight: '700',
    fontSize: '14px',
    cursor: 'pointer'
  }
};

export default TeacherInbox;
