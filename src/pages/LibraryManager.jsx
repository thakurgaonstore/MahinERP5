import React, { useState, useEffect } from 'react';
import { collection, addDoc, getDocs, doc, getDoc, updateDoc, deleteDoc, serverTimestamp, query, where, orderBy } from 'firebase/firestore';
import { db } from '../firebase/config';
import styles from './LibraryManager.module.css';
import { useAuth } from '../context/AuthContext';
import { 
  MdLocalLibrary, MdMenuBook, MdSearch, MdAdd, MdRefresh, 
  MdAssignmentReturn, MdWarning, MdCheckCircle, MdEdit, MdDelete, 
  MdQrCodeScanner, MdPrint, MdShare
} from 'react-icons/md';
import { toast } from 'react-hot-toast';

const CATEGORIES = [
  'পাঠ্যবই (Textbook)',
  'গল্প ও সাহিত্য (Literature & Fiction)',
  'বিজ্ঞান ও প্রযুক্তি (Science & Tech)',
  'গণিত ও যুক্তিবিদ্যা (Mathematics)',
  'সাধারণ জ্ঞান ও তথ্যকোষ (General Knowledge)',
  'ইতিহাস ও ঐতিহ্য (History & Heritage)',
  'ইসলামিক ও ধর্মীয় (Religious & Islamic)',
  'ইংরেজি ভাষা ও সাহিত্য (English)',
  'শিশুতোষ ও কিশোর সাহিত্য (Children)',
  'অন্যান্য (Others)'
];

const LibraryManager = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [activeTab, setActiveTab] = useState('catalog'); // 'catalog' | 'issues' | 'overdue'
  const [books, setBooks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Book Modal
  const [bookModal, setBookModal] = useState({
    isOpen: false,
    isEdit: false,
    id: null,
    title: '',
    author: '',
    isbn: '',
    category: CATEGORIES[0],
    publisher: '',
    rackNo: '',
    totalCopies: 5,
    price: '',
    description: ''
  });

  // Issue Modal
  const [issueModal, setIssueModal] = useState({
    isOpen: false,
    studentId: '',
    studentName: '',
    studentClass: '',
    studentRoll: '',
    guardianPhone: '',
    bookId: '',
    bookTitle: '',
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    dailyFine: 5,
    notes: ''
  });

  // Return Modal
  const [returnModal, setReturnModal] = useState({
    isOpen: false,
    issue: null,
    returnDate: new Date().toISOString().split('T')[0],
    calculatedFine: 0,
    waiveFine: false,
    actionType: 'paid', // 'paid' | 'invoice_due' | 'waived'
    notes: ''
  });

  useEffect(() => {
    if (schoolId) {
      fetchBooks();
      fetchIssues();
      fetchStudentsAndClasses();
    }
  }, [schoolId]);

  const fetchBooks = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'library_books'));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setBooks(list);
    } catch (e) {
      console.error("Error fetching books:", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchIssues = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'library_issues'));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => new Date(b.issueDate || 0) - new Date(a.issueDate || 0));
      setIssues(list);
    } catch (e) {
      console.error("Error fetching issues:", e);
    }
  };

  const fetchStudentsAndClasses = async () => {
    try {
      const stuSnap = await getDocs(collection(db, 'students'));
      const stuList = [];
      const classSet = new Set();
      stuSnap.forEach(d => {
        const data = d.data();
        if (!data.schoolId || data.schoolId === schoolId) {
          stuList.push({ id: d.id, ...data });
          if (data.className) classSet.add(data.className);
          else if (data.class) classSet.add(data.class);
        }
      });
      setStudents(stuList);
      setClasses(Array.from(classSet).sort());
    } catch (e) {
      console.error("Error fetching students:", e);
    }
  };

  // Save Book (Add or Edit)
  const handleSaveBook = async (e) => {
    e.preventDefault();
    if (!bookModal.title.trim()) {
      toast.error("বইয়ের নাম লিখুন!");
      return;
    }
    const total = parseInt(bookModal.totalCopies || 1, 10);

    try {
      const bookData = {
        title: bookModal.title.trim(),
        author: bookModal.author.trim(),
        isbn: bookModal.isbn.trim() || `BK-${Date.now().toString().slice(-5)}`,
        category: bookModal.category,
        publisher: bookModal.publisher.trim(),
        rackNo: bookModal.rackNo.trim(),
        totalCopies: total,
        price: parseFloat(bookModal.price || 0),
        description: bookModal.description.trim(),
        updatedAt: serverTimestamp()
      };

      if (bookModal.isEdit && bookModal.id) {
        // preserve currently available copies proportion
        const existingBook = books.find(b => b.id === bookModal.id);
        const issuedCount = (existingBook?.totalCopies || 0) - (existingBook?.availableCopies !== undefined ? existingBook.availableCopies : (existingBook?.totalCopies || 0));
        bookData.availableCopies = Math.max(0, total - issuedCount);

        await updateDoc(doc(db, 'schools', schoolId, 'library_books', bookModal.id), bookData);
        toast.success("বইয়ের তথ্য আপডেট হয়েছে!");
      } else {
        bookData.availableCopies = total;
        bookData.createdAt = serverTimestamp();
        await addDoc(collection(db, 'schools', schoolId, 'library_books'), bookData);
        toast.success("নতুন বই লাইব্রেরিতে যুক্ত হয়েছে!");
      }

      setBookModal({ isOpen: false, isEdit: false, id: null, title: '', author: '', isbn: '', category: CATEGORIES[0], publisher: '', rackNo: '', totalCopies: 5, price: '', description: '' });
      fetchBooks();
    } catch (err) {
      toast.error("বই সংরক্ষণে ত্রুটি: " + err.message);
    }
  };

  const handleDeleteBook = async (bookId, title) => {
    if (!window.confirm(`আপনি কি নিশ্চিত যে "${title}" বইটি লাইব্রেরি থেকে মুছে ফেলতে চান?`)) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'library_books', bookId));
      toast.success("বই মুছে ফেলা হয়েছে");
      fetchBooks();
    } catch (e) {
      toast.error("মুছতে ব্যর্থ: " + e.message);
    }
  };

  // Issue Book to Student
  const handleIssueBook = async (e) => {
    e.preventDefault();
    if (!issueModal.studentId || !issueModal.bookId) {
      toast.error("শিক্ষার্থী এবং বই উভয়টি নির্বাচন করুন!");
      return;
    }

    const selectedBook = books.find(b => b.id === issueModal.bookId);
    if (!selectedBook || (selectedBook.availableCopies !== undefined && selectedBook.availableCopies <= 0)) {
      toast.error("এই বইয়ের কোনো কপি বর্তমানে অবশিষ্ট নেই (Out of Stock)!");
      return;
    }

    try {
      const issueRecord = {
        studentId: issueModal.studentId,
        studentName: issueModal.studentName,
        studentClass: issueModal.studentClass,
        studentRoll: issueModal.studentRoll,
        guardianPhone: issueModal.guardianPhone || '',
        bookId: issueModal.bookId,
        bookTitle: issueModal.bookTitle || selectedBook.title,
        isbn: selectedBook.isbn || '',
        issueDate: issueModal.issueDate,
        dueDate: issueModal.dueDate,
        dailyFine: parseFloat(issueModal.dailyFine || 5),
        status: 'Issued', // 'Issued' | 'Returned'
        notes: issueModal.notes,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'schools', schoolId, 'library_issues'), issueRecord);

      // Decrement available copies in book catalog
      const newAvail = Math.max(0, (selectedBook.availableCopies !== undefined ? selectedBook.availableCopies : selectedBook.totalCopies) - 1);
      await updateDoc(doc(db, 'schools', schoolId, 'library_books', issueModal.bookId), {
        availableCopies: newAvail
      });

      toast.success(`"${selectedBook.title}" সফলভাবে ${issueModal.studentName}-কে ইস্যু করা হয়েছে!`);
      setIssueModal({ isOpen: false, studentId: '', studentName: '', studentClass: '', studentRoll: '', guardianPhone: '', bookId: '', bookTitle: '', issueDate: new Date().toISOString().split('T')[0], dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], dailyFine: 5, notes: '' });
      fetchBooks();
      fetchIssues();
    } catch (err) {
      toast.error("বই ইস্যু করতে সমস্যা: " + err.message);
    }
  };

  // Open Return Modal & compute late fine
  const openReturnModal = (issue) => {
    const today = new Date();
    const dueDate = new Date(issue.dueDate);
    const diffTime = today - dueDate;
    const overdueDays = diffTime > 0 ? Math.ceil(diffTime / (1000 * 60 * 60 * 24)) : 0;
    const fine = overdueDays * (issue.dailyFine || 5);

    setReturnModal({
      isOpen: true,
      issue,
      returnDate: new Date().toISOString().split('T')[0],
      calculatedFine: fine,
      overdueDays,
      waiveFine: fine === 0,
      actionType: fine > 0 ? 'invoice_due' : 'paid',
      notes: ''
    });
  };

  // Complete Book Return
  const handleConfirmReturn = async () => {
    if (!returnModal.issue) return;
    const issue = returnModal.issue;

    try {
      const finalFine = returnModal.waiveFine ? 0 : returnModal.calculatedFine;

      await updateDoc(doc(db, 'schools', schoolId, 'library_issues', issue.id), {
        status: 'Returned',
        returnedDate: returnModal.returnDate,
        finePaid: finalFine,
        fineAction: returnModal.actionType, // 'paid', 'invoice_due', 'waived'
        returnNotes: returnModal.notes || '',
        updatedAt: serverTimestamp()
      });

      // Increment available copies in book catalog
      const bookSnap = await getDoc(doc(db, 'schools', schoolId, 'library_books', issue.bookId));
      if (bookSnap.exists()) {
        const bData = bookSnap.data();
        const newAvail = Math.min(bData.totalCopies || 10, (bData.availableCopies || 0) + 1);
        await updateDoc(doc(db, 'schools', schoolId, 'library_books', issue.bookId), {
          availableCopies: newAvail
        });
      }

      // If action is 'invoice_due', record under student library dues so student fee invoice auto-detects it!
      if (finalFine > 0 && returnModal.actionType === 'invoice_due') {
        await addDoc(collection(db, 'schools', schoolId, 'student_library_dues'), {
          studentId: issue.studentId,
          studentName: issue.studentName,
          studentClass: issue.studentClass,
          studentRoll: issue.studentRoll,
          bookTitle: issue.bookTitle,
          amount: finalFine,
          status: 'Unpaid',
          date: returnModal.returnDate,
          createdAt: serverTimestamp()
        });
        toast.success(`বই জমা হয়েছে এবং ৳${finalFine} লাইব্রেরি জরিমানা স্টুডেন্টের ফি বকেয়া হিসেবে যুক্ত হয়েছে!`);
      } else {
        toast.success("বই সফলভাবে লাইব্রেরিতে জমা নেওয়া হয়েছে!");
      }

      setReturnModal({ isOpen: false, issue: null, returnDate: '', calculatedFine: 0, waiveFine: false, actionType: 'paid', notes: '' });
      fetchBooks();
      fetchIssues();
    } catch (err) {
      toast.error("বই জমা নিতে সমস্যা: " + err.message);
    }
  };

  // WhatsApp Reminder for Overdue Book
  const handleSendWhatsAppReminder = (issue) => {
    const days = Math.ceil((new Date() - new Date(issue.dueDate)) / (1000 * 60 * 60 * 24));
    const msg = `আসসালামু আলাইকুম। সম্মানিত অভিভাবক/শিক্ষার্থী (${issue.studentName}, শ্রেণি: ${issue.studentClass}, রোল: ${issue.studentRoll})।\n\nবিদ্যালয়ের লাইব্রেরি থেকে ইস্যুকৃত "${issue.bookTitle}" বইটি ফেরত দেওয়ার নির্ধারিত তারিখ (${issue.dueDate}) পেরিয়ে গেছে (${days} দিন বিলম্ব)।\n\nঅনতিবিলম্বে বইটি লাইব্রেরিতে জমা দিয়ে জরিমানা পরিশোধ বা নবায়ন করার জন্য অনুরোধ করা হলো।\n\n- লাইব্রেরি বিভাগ`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  // Computed Stats
  const totalBooksCount = books.length;
  const totalCopiesCount = books.reduce((sum, b) => sum + Number(b.totalCopies || 0), 0);
  const currentlyIssuedCount = issues.filter(i => i.status === 'Issued').length;
  const overdueIssues = issues.filter(i => {
    if (i.status !== 'Issued') return false;
    return new Date(i.dueDate) < new Date();
  });

  // Filtered Books
  const filteredBooks = books.filter(b => {
    const matchesSearch = (b.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (b.author || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (b.isbn || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (b.rackNo || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCat = selectedCategory === 'all' || b.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1>
            <MdLocalLibrary style={{ color: '#0284c7' }} />
            ডিজিটাল লাইব্রেরি ম্যানেজমেন্ট সিস্টেম
          </h1>
          <p>বই ক্যাটালগ, শিক্ষার্থী বই ইস্যু, ফেরত এবং বিলম্ব জরিমানা ট্র্যাকার</p>
        </div>
        <div className={styles.headerActions}>
          <button 
            onClick={() => setBookModal({ isOpen: true, isEdit: false, id: null, title: '', author: '', isbn: '', category: CATEGORIES[0], publisher: '', rackNo: '', totalCopies: 5, price: '', description: '' })}
            className={styles.btnPrimary}
          >
            <MdAdd size={18} /> নতুন বই এন্ট্রি
          </button>
          <button 
            onClick={() => setIssueModal(prev => ({ ...prev, isOpen: true }))}
            className={styles.btnSuccess}
          >
            <MdMenuBook size={18} /> বই ইস্যু করুন
          </button>
          <button onClick={() => { fetchBooks(); fetchIssues(); }} className={styles.btnOutline}>
            <MdRefresh size={18} /> রিফ্রেশ
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#e0f2fe', color: '#0284c7' }}>
            <MdMenuBook />
          </div>
          <div className={styles.statInfo}>
            <h3>{totalBooksCount}</h3>
            <p>মোট বইয়ের টাইটেল</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#dcfce7', color: '#16a34a' }}>
            <MdLocalLibrary />
          </div>
          <div className={styles.statInfo}>
            <h3>{totalCopiesCount}</h3>
            <p>মোট ফিজিক্যাল কপি</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fef3c7', color: '#d97706' }}>
            <MdAssignmentReturn />
          </div>
          <div className={styles.statInfo}>
            <h3>{currentlyIssuedCount}</h3>
            <p>বর্তমানে শিক্ষার্থীদের কাছে ইস্যুকৃত</p>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ background: '#fee2e2', color: '#dc2626' }}>
            <MdWarning />
          </div>
          <div className={styles.statInfo}>
            <h3>{overdueIssues.length}</h3>
            <p>মেয়াদোত্তীর্ণ / বিলম্বিত ফেরত</p>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className={styles.tabsBar}>
        <button 
          onClick={() => setActiveTab('catalog')} 
          className={`${styles.tabBtn} ${activeTab === 'catalog' ? styles.tabBtnActive : ''}`}
        >
          <MdMenuBook size={18} /> বইয়ের ক্যাটালগ ({books.length})
        </button>
        <button 
          onClick={() => setActiveTab('issues')} 
          className={`${styles.tabBtn} ${activeTab === 'issues' ? styles.tabBtnActive : ''}`}
        >
          <MdAssignmentReturn size={18} /> ইস্যু ও রিটার্ন রেজিস্টার ({issues.length})
        </button>
        <button 
          onClick={() => setActiveTab('overdue')} 
          className={`${styles.tabBtn} ${activeTab === 'overdue' ? styles.tabBtnActive : ''}`}
        >
          <MdWarning size={18} /> মেয়াদোত্তীর্ণ ও জরিমানা ({overdueIssues.length})
        </button>
      </div>

      {/* TAB 1: BOOK CATALOG */}
      {activeTab === 'catalog' && (
        <div>
          {/* Filter Bar */}
          <div className={styles.filterBar}>
            <div className={styles.searchBox}>
              <MdSearch size={22} style={{ color: '#94a3b8' }} />
              <input 
                type="text"
                placeholder="বইয়ের নাম, লেখক, ISBN কোড বা র্যাক নম্বর দিয়ে খুঁজুন..."
                className={styles.inputControl}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <div>
              <select 
                className={styles.selectControl}
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
              >
                <option value="all">সকল ক্যাটাগরি (All Categories)</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {/* Book Cards Grid */}
          <div className={styles.bookGrid}>
            {filteredBooks.map(b => {
              const avail = b.availableCopies !== undefined ? b.availableCopies : b.totalCopies;
              const isOut = avail <= 0;
              return (
                <div key={b.id} className={styles.bookCard}>
                  <div>
                    <div className={styles.bookCardTop}>
                      <div>
                        <h3 className={styles.bookTitle}>{b.title}</h3>
                        <p className={styles.bookAuthor}>লেখক: {b.author || 'অজানা'}</p>
                      </div>
                      <span className={`${styles.badge} ${isOut ? styles.badgeRed : styles.badgeGreen}`}>
                        {isOut ? 'স্টক শেষ' : `উপলব্ধ: ${avail}/${b.totalCopies}`}
                      </span>
                    </div>

                    <div className={styles.bookMeta}>
                      <div className={styles.bookMetaRow}>
                        <span>ক্যাটাগরি:</span>
                        <strong>{b.category}</strong>
                      </div>
                      <div className={styles.bookMetaRow}>
                        <span>ISBN / কোড:</span>
                        <code>{b.isbn}</code>
                      </div>
                      {b.rackNo && (
                        <div className={styles.bookMetaRow}>
                          <span>র্যাক / আলমারি:</span>
                          <strong>{b.rackNo}</strong>
                        </div>
                      )}
                      {b.publisher && (
                        <div className={styles.bookMetaRow}>
                          <span>প্রকাশনী:</span>
                          <span>{b.publisher}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={styles.bookCardActions}>
                    <button 
                      onClick={() => {
                        setIssueModal(prev => ({
                          ...prev,
                          isOpen: true,
                          bookId: b.id,
                          bookTitle: b.title
                        }));
                      }}
                      disabled={isOut}
                      className={styles.btnSmall}
                      style={{ background: isOut ? '#cbd5e1' : '#0284c7', color: '#fff', cursor: isOut ? 'not-allowed' : 'pointer' }}
                    >
                      <MdMenuBook /> ইস্যু
                    </button>
                    <button 
                      onClick={() => {
                        setBookModal({
                          isOpen: true,
                          isEdit: true,
                          id: b.id,
                          title: b.title,
                          author: b.author || '',
                          isbn: b.isbn || '',
                          category: b.category || CATEGORIES[0],
                          publisher: b.publisher || '',
                          rackNo: b.rackNo || '',
                          totalCopies: b.totalCopies || 1,
                          price: b.price || '',
                          description: b.description || ''
                        });
                      }}
                      className={styles.btnSmall}
                      style={{ background: '#f1f5f9', color: '#334155' }}
                    >
                      <MdEdit /> এডিট
                    </button>
                    <button 
                      onClick={() => handleDeleteBook(b.id, b.title)}
                      className={styles.btnSmall}
                      style={{ background: '#fee2e2', color: '#dc2626' }}
                    >
                      <MdDelete /> মুছুন
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredBooks.length === 0 && (
            <div style={{ textAlign: 'center', padding: '50px 20px', background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', color: '#64748b' }}>
              <MdMenuBook size={48} style={{ color: '#cbd5e1', marginBottom: '12px' }} />
              <h3>কোনো বই পাওয়া যায়নি</h3>
              <p>উপরে "নতুন বই এন্ট্রি" বোতামে চাপ দিয়ে বই যুক্ত করুন।</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ISSUE & RETURN REGISTER */}
      {activeTab === 'issues' && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>বইয়ের নাম ও কোড</th>
                <th>শিক্ষার্থী পরিচিতি</th>
                <th>ইস্যুর তারিখ</th>
                <th>ফেরতের শেষ তারিখ</th>
                <th>স্ট্যাটাস</th>
                <th>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {issues.map(iss => {
                const isReturned = iss.status === 'Returned';
                const isOver = !isReturned && new Date(iss.dueDate) < new Date();
                const daysOver = isOver ? Math.ceil((new Date() - new Date(iss.dueDate)) / (1000 * 60 * 60 * 24)) : 0;

                return (
                  <tr key={iss.id}>
                    <td>
                      <div style={{ fontWeight: 800, color: '#0f172a' }}>{iss.bookTitle}</div>
                      <div style={{ fontSize: '11.5px', color: '#64748b' }}>ISBN: {iss.isbn || 'N/A'}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{iss.studentName}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        শ্রেণি: {iss.studentClass} | রোল: {iss.studentRoll} | ID: {iss.studentId}
                      </div>
                    </td>
                    <td>{iss.issueDate}</td>
                    <td>
                      <span style={{ fontWeight: isOver ? 800 : 500, color: isOver ? '#dc2626' : '#1e293b' }}>
                        {iss.dueDate}
                      </span>
                    </td>
                    <td>
                      {isReturned ? (
                        <span className={`${styles.badge} ${styles.badgeGreen}`}>
                          ✓ জমা দেওয়া হয়েছে ({iss.returnedDate})
                        </span>
                      ) : isOver ? (
                        <div>
                          <span className={`${styles.badge} ${styles.badgeRed}`}>
                            ⚠️ {daysOver} দিন বিলম্ব (জরিমানা: ৳{daysOver * (iss.dailyFine || 5)})
                          </span>
                        </div>
                      ) : (
                        <span className={`${styles.badge} ${styles.badgeBlue}`}>
                          📖 ইস্যুকৃত (সক্রিয়)
                        </span>
                      )}
                    </td>
                    <td>
                      {!isReturned ? (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <button 
                            onClick={() => openReturnModal(iss)}
                            className={styles.btnSmall}
                            style={{ background: '#16a34a', color: '#fff' }}
                          >
                            ↩️ বই জমা নিন
                          </button>
                          {isOver && (
                            <button 
                              onClick={() => handleSendWhatsAppReminder(iss)}
                              className={styles.btnSmall}
                              style={{ background: '#25d366', color: '#fff' }}
                              title="হোয়াটসঅ্যাপ রিমাইন্ডার পাঠান"
                            >
                              📲 WhatsApp
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#16a34a', fontWeight: 'bold' }}>
                          জমা সম্পন্ন {iss.finePaid > 0 && `(জরিমানা: ৳${iss.finePaid})`}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {issues.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                    এখনো কোনো বই ইস্যু করা হয়নি।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: OVERDUE & FINES */}
      {activeTab === 'overdue' && (
        <div className={styles.tableWrapper}>
          <div style={{ padding: '16px 20px', background: '#fff1f2', borderBottom: '1px solid #fecdd3', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#be123c', fontWeight: 800 }}>
              <MdWarning size={22} />
              <span>মেয়াদোত্তীর্ণ বইয়ের তালিকা ও বকেয়া জরিমানা সামারি</span>
            </div>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#be123c' }}>
              মোট বিলম্বিত বই: {overdueIssues.length} টি
            </span>
          </div>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>শিক্ষার্থী</th>
                <th>বইয়ের নাম</th>
                <th>নির্ধারিত ফেরতের তারিখ</th>
                <th>বিলম্বের দিন</th>
                <th>প্রত্যাশিত জরিমানা</th>
                <th>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {overdueIssues.map(iss => {
                const daysOver = Math.ceil((new Date() - new Date(iss.dueDate)) / (1000 * 60 * 60 * 24));
                const fine = daysOver * (iss.dailyFine || 5);

                return (
                  <tr key={iss.id}>
                    <td>
                      <strong>{iss.studentName}</strong>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        শ্রেণি: {iss.studentClass} | রোল: {iss.studentRoll}
                      </div>
                    </td>
                    <td>{iss.bookTitle}</td>
                    <td style={{ color: '#dc2626', fontWeight: 700 }}>{iss.dueDate}</td>
                    <td>
                      <span className={`${styles.badge} ${styles.badgeRed}`}>
                        {daysOver} দিন
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: '#dc2626', fontSize: '15px' }}>
                        ৳{fine}
                      </strong>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          onClick={() => openReturnModal(iss)}
                          className={styles.btnSmall}
                          style={{ background: '#16a34a', color: '#fff' }}
                        >
                          ↩️ জমা নিন
                        </button>
                        <button 
                          onClick={() => handleSendWhatsAppReminder(iss)}
                          className={styles.btnSmall}
                          style={{ background: '#25d366', color: '#fff' }}
                        >
                          📲 WhatsApp
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {overdueIssues.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: '#16a34a', fontWeight: 'bold' }}>
                    🎉 কোনো বই মেয়াদোত্তীর্ণ নেই! সকল শিক্ষার্থী সময়মতো বই জমা দিয়েছে।
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT BOOK */}
      {bookModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>{bookModal.isEdit ? '✏️ বইয়ের তথ্য পরিবর্তন' : '📚 নতুন বই যুক্ত করুন'}</h2>
              <button 
                onClick={() => setBookModal(prev => ({ ...prev, isOpen: false }))} 
                className={styles.modalCloseBtn}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSaveBook} className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label>বইয়ের নাম (Book Title) *</label>
                <input 
                  type="text"
                  required
                  className={styles.inputControl}
                  value={bookModal.title}
                  onChange={e => setBookModal({ ...bookModal, title: e.target.value })}
                  placeholder="যেমন: সঞ্চয়িতা, আনন্দ পাঠ, কিশোর বিজ্ঞান"
                />
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>লেখক / রচয়িতা (Author)</label>
                  <input 
                    type="text"
                    className={styles.inputControl}
                    value={bookModal.author}
                    onChange={e => setBookModal({ ...bookModal, author: e.target.value })}
                    placeholder="যেমন: রবীন্দ্রনাথ ঠাকুর"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>ক্যাটাগরি / বিভাগ</label>
                  <select 
                    className={styles.selectControl}
                    style={{ width: '100%' }}
                    value={bookModal.category}
                    onChange={e => setBookModal({ ...bookModal, category: e.target.value })}
                  >
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>ISBN বা বইয়ের কোড</label>
                  <input 
                    type="text"
                    className={styles.inputControl}
                    value={bookModal.isbn}
                    onChange={e => setBookModal({ ...bookModal, isbn: e.target.value })}
                    placeholder="ফাঁকা রাখলে অটো জেনারেট হবে"
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>র্যাক / সেলফ নম্বর</label>
                  <input 
                    type="text"
                    className={styles.inputControl}
                    value={bookModal.rackNo}
                    onChange={e => setBookModal({ ...bookModal, rackNo: e.target.value })}
                    placeholder="যেমন: Rack-A3, Shelf-02"
                  />
                </div>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>মোট ফিজিক্যাল কপি (Total Copies) *</label>
                  <input 
                    type="number"
                    min="1"
                    required
                    className={styles.inputControl}
                    value={bookModal.totalCopies}
                    onChange={e => setBookModal({ ...bookModal, totalCopies: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>বইয়ের মূল্য / ক্রয়মূল্য (টাকা)</label>
                  <input 
                    type="number"
                    className={styles.inputControl}
                    value={bookModal.price}
                    onChange={e => setBookModal({ ...bookModal, price: e.target.value })}
                    placeholder="e.g. 250"
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label>প্রকাশনী (Publisher)</label>
                <input 
                  type="text"
                  className={styles.inputControl}
                  value={bookModal.publisher}
                  onChange={e => setBookModal({ ...bookModal, publisher: e.target.value })}
                  placeholder="যেমন: অনন্যা প্রকাশনী, অনুপম"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button 
                  type="button" 
                  onClick={() => setBookModal(prev => ({ ...prev, isOpen: false }))} 
                  className={styles.btnOutline}
                >
                  বাতিল
                </button>
                <button type="submit" className={styles.btnPrimary}>
                  💾 সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ISSUE BOOK */}
      {issueModal.isOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>📖 শিক্ষার্থীকে বই ইস্যু করুন</h2>
              <button 
                onClick={() => setIssueModal(prev => ({ ...prev, isOpen: false }))} 
                className={styles.modalCloseBtn}
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleIssueBook} className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label>বই নির্বাচন করুন *</label>
                <select 
                  className={styles.selectControl}
                  style={{ width: '100%' }}
                  required
                  value={issueModal.bookId}
                  onChange={e => {
                    const b = books.find(x => x.id === e.target.value);
                    setIssueModal({
                      ...issueModal,
                      bookId: e.target.value,
                      bookTitle: b ? b.title : ''
                    });
                  }}
                >
                  <option value="">-- বই সিলেক্ট করুন --</option>
                  {books.map(b => {
                    const av = b.availableCopies !== undefined ? b.availableCopies : b.totalCopies;
                    return (
                      <option key={b.id} value={b.id} disabled={av <= 0}>
                        {b.title} (অবশিষ্ট: {av} কপি) - {b.category}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label>শিক্ষার্থী নির্বাচন করুন *</label>
                <select 
                  className={styles.selectControl}
                  style={{ width: '100%' }}
                  required
                  value={issueModal.studentId}
                  onChange={e => {
                    const s = students.find(x => x.id === e.target.value);
                    if (s) {
                      setIssueModal({
                        ...issueModal,
                        studentId: s.id,
                        studentName: s.nameBn || s.nameEn || s.name || s.studentName || 'Student',
                        studentClass: s.className || s.class || '',
                        studentRoll: s.roll || s.rollNo || '',
                        guardianPhone: s.phone || s.guardianPhone || s.mobile || ''
                      });
                    }
                  }}
                >
                  <option value="">-- শিক্ষার্থী সিলেক্ট করুন --</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.nameBn || s.nameEn || s.name} | শ্রেণি: {s.className || s.class} | রোল: {s.roll || s.rollNo} (ID: {s.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.formGroup}>
                  <label>ইস্যুর তারিখ</label>
                  <input 
                    type="date"
                    required
                    className={styles.inputControl}
                    value={issueModal.issueDate}
                    onChange={e => setIssueModal({ ...issueModal, issueDate: e.target.value })}
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>ফেরতের শেষ তারিখ (Due Date)</label>
                  <input 
                    type="date"
                    required
                    className={styles.inputControl}
                    value={issueModal.dueDate}
                    onChange={e => setIssueModal({ ...issueModal, dueDate: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label>বিলম্ব জরিমানা (দৈনিক টাকা)</label>
                <input 
                  type="number"
                  min="0"
                  className={styles.inputControl}
                  value={issueModal.dailyFine}
                  onChange={e => setIssueModal({ ...issueModal, dailyFine: e.target.value })}
                  placeholder="e.g. 5"
                />
                <p style={{ fontSize: '11px', color: '#64748b', margin: '4px 0 0' }}>
                  নির্ধারিত তারিখের পরে জমা দিলে প্রতি দিনের জন্য এই পরিমাণ জরিমানা হিসাব হবে।
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button 
                  type="button" 
                  onClick={() => setIssueModal(prev => ({ ...prev, isOpen: false }))} 
                  className={styles.btnOutline}
                >
                  বাতিল
                </button>
                <button type="submit" className={styles.btnSuccess}>
                  ✓ বই ইস্যু নিশ্চিত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RETURN BOOK & FINE */}
      {returnModal.isOpen && returnModal.issue && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2>↩️ বই জমা গ্রহণ ও জরিমানা নিষ্পত্তি</h2>
              <button 
                onClick={() => setReturnModal(prev => ({ ...prev, isOpen: false }))} 
                className={styles.modalCloseBtn}
              >
                &times;
              </button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', marginBottom: '16px' }}>
                <div style={{ fontWeight: 800, fontSize: '16px', color: '#0f172a' }}>{returnModal.issue.bookTitle}</div>
                <div style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                  শিক্ষার্থী: <strong>{returnModal.issue.studentName}</strong> | শ্রেণি: {returnModal.issue.studentClass} | রোল: {returnModal.issue.studentRoll}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                  ইস্যু: {returnModal.issue.issueDate} | শেষ মেয়াদ: {returnModal.issue.dueDate}
                </div>
              </div>

              {returnModal.overdueDays > 0 ? (
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', padding: '14px', borderRadius: '10px', marginBottom: '16px' }}>
                  <div style={{ color: '#be123c', fontWeight: 800, fontSize: '14px' }}>
                    ⚠️ {returnModal.overdueDays} দিন বিলম্ব হয়েছে!
                  </div>
                  <div style={{ fontSize: '13px', color: '#881337', marginTop: '4px' }}>
                    দৈনিক জরিমানা ৳{returnModal.issue.dailyFine || 5} হিসাবে মোট জরিমানা: <strong>৳{returnModal.calculatedFine}</strong>
                  </div>

                  <div style={{ marginTop: '12px' }}>
                    <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
                      জরিমানা পরিশোধের পদ্ধতি:
                    </label>
                    <select 
                      className={styles.selectControl}
                      style={{ width: '100%' }}
                      value={returnModal.actionType}
                      onChange={e => setReturnModal({ ...returnModal, actionType: e.target.value })}
                    >
                      <option value="invoice_due">💳 স্টুডেন্ট ফি ইনভয়েসে বকেয়া যুক্ত করুন (Invoice Due)</option>
                      <option value="paid">💵 এখনই লাইব্রেরি কাউন্টারে নগদ পরিশোধ করা হয়েছে (Cash Paid)</option>
                      <option value="waived">🎁 বিশেষ বিবেচনায় জরিমানা মওকুফ (Waived)</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '12px', borderRadius: '10px', marginBottom: '16px', color: '#166534', fontWeight: 700 }}>
                  ✓ সময়মতো ফেরত দেওয়া হয়েছে। কোনো বিলম্ব জরিমানা নেই।
                </div>
              )}

              <div className={styles.formGroup}>
                <label>বই জমার তারিখ</label>
                <input 
                  type="date"
                  className={styles.inputControl}
                  value={returnModal.returnDate}
                  onChange={e => setReturnModal({ ...returnModal, returnDate: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                <button 
                  type="button" 
                  onClick={() => setReturnModal(prev => ({ ...prev, isOpen: false }))} 
                  className={styles.btnOutline}
                >
                  বাতিল
                </button>
                <button 
                  type="button" 
                  onClick={handleConfirmReturn} 
                  className={styles.btnSuccess}
                >
                  ✓ জমা গ্রহণ সম্পন্ন করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryManager;

