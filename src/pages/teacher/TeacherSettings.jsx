import React, { useState } from 'react';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { db } from '../../firebase/config';
import { doc, updateDoc } from 'firebase/firestore';
import { MdLogout, MdLock, MdPerson, MdCheckCircle } from 'react-icons/md';
import { useNavigate } from 'react-router-dom';

import { hashPassword } from '../../utils/cryptoHelper';

const TeacherSettings = () => {
  const { currentTeacher, logoutTeacher, updateTeacherData } = useTeacherAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    setSuccessMsg('');
    try {
      const ref = doc(db, 'schools', currentTeacher.schoolId, 'staff', currentTeacher.id);
      const hashed = await hashPassword(password);
      await updateDoc(ref, { password: hashed });
      updateTeacherData({ password: hashed });
      setPassword('');
      setSuccessMsg('পাসওয়ার্ড সফলভাবে আপডেট করা হয়েছে!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (error) {
      console.error(error);
      alert('পাসওয়ার্ড আপডেট করতে সমস্যা হয়েছে');
    }
    setLoading(false);
  };

  const handleLogout = () => {
    logoutTeacher();
  };

  return (
    <div style={styles.container}>
      <h2 style={styles.pageTitle}>Settings</h2>

      <div style={styles.card}>
        <div style={styles.profileHeader}>
          <div style={styles.avatar}>
            <MdPerson size={40} />
          </div>
          <div>
            <h3 style={styles.name}>{currentTeacher?.nameEn}</h3>
            <p style={styles.designation}>{currentTeacher?.designation || 'Teacher'}</p>
          </div>
        </div>
        
        <div style={styles.infoGroup}>
          <div style={styles.infoLabel}>Mobile Number</div>
          <div style={styles.infoValue}>{currentTeacher?.phone}</div>
        </div>
        <div style={styles.infoGroup}>
          <div style={styles.infoLabel}>School Code</div>
          <div style={styles.infoValue}>{currentTeacher?.schoolId}</div>
        </div>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Change Password</h3>
        <form onSubmit={handleUpdatePassword}>
          <div style={styles.inputGroup}>
            <MdLock style={styles.inputIcon} />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              placeholder="New Password"
            />
          </div>
          {successMsg && (
            <div style={styles.successBadge}>
              <MdCheckCircle /> {successMsg}
            </div>
          )}
          <button type="submit" disabled={loading} style={styles.saveBtn}>
            {loading ? 'Saving...' : 'Update Password'}
          </button>
        </form>
      </div>

      <button onClick={handleLogout} style={styles.logoutBtn}>
        <MdLogout size={20} /> Logout
      </button>
    </div>
  );
};

const styles = {
  container: {
    padding: '20px',
    maxWidth: '800px',
    margin: '0 auto'
  },
  pageTitle: {
    fontSize: '22px',
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: '20px',
    marginTop: 0
  },
  card: {
    backgroundColor: 'white',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
    border: '1px solid #f1f5f9',
    marginBottom: '20px'
  },
  profileHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    marginBottom: '24px',
    paddingBottom: '20px',
    borderBottom: '1px solid #f1f5f9'
  },
  avatar: {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    backgroundColor: '#eff6ff',
    color: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  name: {
    margin: '0 0 4px 0',
    fontSize: '18px',
    fontWeight: '700',
    color: '#1e293b'
  },
  designation: {
    margin: 0,
    fontSize: '14px',
    color: '#64748b'
  },
  infoGroup: {
    marginBottom: '16px'
  },
  infoLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '4px'
  },
  infoValue: {
    fontSize: '15px',
    color: '#334155',
    fontWeight: '500'
  },
  cardTitle: {
    margin: '0 0 16px 0',
    fontSize: '16px',
    fontWeight: '700',
    color: '#1e293b'
  },
  inputGroup: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    marginBottom: '16px'
  },
  inputIcon: {
    position: 'absolute',
    left: '12px',
    color: '#94a3b8',
    fontSize: '20px'
  },
  input: {
    width: '100%',
    padding: '12px 12px 12px 40px',
    borderRadius: '10px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    fontSize: '15px',
    outline: 'none',
    boxSizing: 'border-box'
  },
  saveBtn: {
    width: '100%',
    padding: '12px',
    backgroundColor: '#10b981',
    color: 'white',
    border: 'none',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  successBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    color: '#059669',
    backgroundColor: '#d1fae5',
    padding: '10px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    marginBottom: '16px'
  },
  logoutBtn: {
    width: '100%',
    padding: '14px',
    backgroundColor: '#fee2e2',
    color: '#ef4444',
    border: '1px solid #fecaca',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px'
  }
};

export default TeacherSettings;
