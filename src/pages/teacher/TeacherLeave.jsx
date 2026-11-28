import React, { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, query, where, getDocs, setDoc, doc, serverTimestamp, orderBy } from 'firebase/firestore';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { MdAdd, MdRefresh, MdCheckCircle, MdCancel, MdPending, MdHistory } from 'react-icons/md';

const TeacherLeave = () => {
  const { currentTeacher } = useTeacherAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [showForm, setShowForm] = useState(false);
  
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [totalDaysTaken, setTotalDaysTaken] = useState(0);

  useEffect(() => {
    fetchLeaves();
  }, []);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const q = query(
        collection(db, 'schools', currentTeacher.schoolId, 'leave_applications'),
        where('staffId', '==', currentTeacher.staffId)
      );
      const snap = await getDocs(q);
      let list = [];
      let totalApprovedDays = 0;
      
      snap.forEach(doc => {
        const data = doc.data();
        list.push({ id: doc.id, ...data });
        if (data.status === 'Approved') {
          totalApprovedDays += (data.days || 0);
        }
      });
      
      // Sort in JS because of composite index limitations
      list.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
      
      setLeaves(list);
      setTotalDaysTaken(totalApprovedDays);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason) return alert("Please fill all required fields.");
    
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both days
    
    if (end < start) return alert("End date cannot be before start date.");

    setApplying(true);
    try {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const customId = `${String(now.getFullYear()).slice(-2)}${pad(now.getMonth()+1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

      await setDoc(doc(db, 'schools', currentTeacher.schoolId, 'leave_applications', customId), {
        staffId: currentTeacher.staffId,
        staffName: currentTeacher.nameEn,
        leaveType,
        startDate,
        endDate,
        days: diffDays,
        reason,
        status: 'Pending',
        appliedAt: serverTimestamp(),
        adminRemarks: ''
      });
      alert("Leave application submitted successfully!");
      setShowForm(false);
      setStartDate('');
      setEndDate('');
      setReason('');
      fetchLeaves();
    } catch (e) {
      console.error(e);
      alert("Failed to apply for leave.");
    }
    setApplying(false);
  };

  const getStatusIcon = (status) => {
    switch(status) {
      case 'Approved': return <MdCheckCircle color="#10b981" size={20} />;
      case 'Rejected': return <MdCancel color="#ef4444" size={20} />;
      default: return <MdPending color="#f59e0b" size={20} />;
    }
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'Approved': return '#d1fae5';
      case 'Rejected': return '#fee2e2';
      default: return '#fef3c7';
    }
  };

  const getStatusTextColor = (status) => {
    switch(status) {
      case 'Approved': return '#047857';
      case 'Rejected': return '#b91c1c';
      default: return '#b45309';
    }
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.headerTitle}>Leave Management</h2>
      
      {/* Top Stat Card */}
      <div style={styles.statCard}>
        <div style={styles.statInfo}>
          <div style={styles.statTitle}>Total Approved Leaves (This Year)</div>
          <div style={styles.statValue}>{totalDaysTaken} Days</div>
        </div>
        <button style={styles.applyBtn} onClick={() => setShowForm(!showForm)}>
          <MdAdd size={20} /> {showForm ? 'Cancel Application' : 'Apply for Leave'}
        </button>
      </div>

      {/* Application Form */}
      {showForm && (
        <form style={styles.formCard} onSubmit={handleApply}>
          <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', color: '#1e293b' }}>New Leave Application</h3>
          
          <div style={styles.formGroup}>
            <label style={styles.label}>Leave Type</label>
            <select style={styles.input} value={leaveType} onChange={e=>setLeaveType(e.target.value)}>
              <option>Casual Leave</option>
              <option>Sick Leave</option>
              <option>Maternity/Paternity Leave</option>
              <option>Emergency Leave</option>
              <option>Unpaid Leave</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Start Date</label>
              <input type="date" style={styles.input} value={startDate} onChange={e=>setStartDate(e.target.value)} required />
            </div>
            <div style={styles.formGroup}>
              <label style={styles.label}>End Date</label>
              <input type="date" style={styles.input} value={endDate} onChange={e=>setEndDate(e.target.value)} required />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Reason for Leave</label>
            <textarea style={styles.input} rows="3" value={reason} onChange={e=>setReason(e.target.value)} required placeholder="Briefly explain why you need this leave..." />
          </div>

          <button type="submit" style={styles.submitBtn} disabled={applying}>
            {applying ? 'Submitting...' : 'Submit Application'}
          </button>
        </form>
      )}

      {/* History List */}
      <div style={styles.historyCard}>
        <div style={styles.historyHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', fontWeight: '600' }}>
            <MdHistory size={24} color="#6366f1" /> Leave History
          </div>
          <button style={styles.refreshBtn} onClick={fetchLeaves}>
            <MdRefresh size={20} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>Loading applications...</div>
        ) : leaves.length === 0 ? (
          <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>No leave applications found.</div>
        ) : (
          <div style={styles.list}>
            {leaves.map((l) => (
              <div key={l.id} style={styles.listItem}>
                <div style={styles.itemMain}>
                  <div style={styles.itemTitle}>{l.leaveType}</div>
                  <div style={styles.itemDates}>
                    {l.startDate} to {l.endDate} ({l.days} {l.days > 1 ? 'days' : 'day'})
                  </div>
                  <div style={styles.itemReason}>{l.reason}</div>
                  {l.adminRemarks && (
                    <div style={styles.itemRemarks}><strong>Admin Note:</strong> {l.adminRemarks}</div>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '6px', 
                    padding: '6px 12px', borderRadius: '20px', fontSize: '14px', fontWeight: 'bold',
                    backgroundColor: getStatusColor(l.status), color: getStatusTextColor(l.status)
                  }}>
                    {getStatusIcon(l.status)} {l.status}
                  </div>
                  <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                    Applied: {l.appliedAt?.toDate ? l.appliedAt.toDate().toLocaleDateString() : 'Just now'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    padding: '20px',
    paddingBottom: '100px', // For mobile bottom nav
    maxWidth: '800px',
    margin: '0 auto'
  },
  headerTitle: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: '20px',
    marginTop: 0
  },
  statCard: {
    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
    borderRadius: '16px',
    padding: '24px',
    color: 'white',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    boxShadow: '0 10px 25px -5px rgba(99, 102, 241, 0.4)'
  },
  statInfo: {},
  statTitle: {
    fontSize: '14px',
    opacity: 0.9,
    marginBottom: '5px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px'
  },
  statValue: {
    fontSize: '32px',
    fontWeight: '800'
  },
  applyBtn: {
    backgroundColor: 'white',
    color: '#4f46e5',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '10px',
    fontWeight: '600',
    fontSize: '14px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
  },
  formCard: {
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '20px',
    marginBottom: '20px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
    border: '1px solid #e2e8f0'
  },
  formGroup: {
    marginBottom: '15px'
  },
  label: {
    display: 'block',
    fontSize: '14px',
    fontWeight: '600',
    color: '#475569',
    marginBottom: '8px'
  },
  input: {
    width: '100%',
    padding: '12px',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    fontSize: '15px',
    fontFamily: 'inherit',
    boxSizing: 'border-box'
  },
  submitBtn: {
    width: '100%',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    padding: '14px',
    borderRadius: '10px',
    fontWeight: 'bold',
    fontSize: '16px',
    cursor: 'pointer',
    marginTop: '10px'
  },
  historyCard: {
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
    border: '1px solid #e2e8f0'
  },
  historyHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    paddingBottom: '15px',
    borderBottom: '1px solid #e2e8f0'
  },
  refreshBtn: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    padding: '5px',
    display: 'flex',
    alignItems: 'center'
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: '15px'
  },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '15px',
    borderRadius: '12px',
    backgroundColor: '#f8fafc',
    border: '1px solid #f1f5f9'
  },
  itemMain: {
    flex: 1
  },
  itemTitle: {
    fontSize: '16px',
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: '4px'
  },
  itemDates: {
    fontSize: '14px',
    color: '#64748b',
    marginBottom: '8px'
  },
  itemReason: {
    fontSize: '15px',
    color: '#334155',
    lineHeight: '1.4'
  },
  itemRemarks: {
    fontSize: '14px',
    color: '#ef4444',
    marginTop: '8px',
    padding: '8px',
    backgroundColor: '#fef2f2',
    borderRadius: '6px'
  }
};

export default TeacherLeave;
