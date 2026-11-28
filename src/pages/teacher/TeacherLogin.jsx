import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTeacherAuth } from '../../context/TeacherAuthContext';
import { MdSchool, MdPhoneIphone, MdLockOutline } from 'react-icons/md';

const TeacherLogin = () => {
  const navigate = useNavigate();
  const { currentTeacher, loginTeacher } = useTeacherAuth();
  
  const [schoolCode, setSchoolCode] = useState(() => localStorage.getItem('lastSchoolId') || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (currentTeacher) {
      navigate('/teacher', { replace: true });
    }
  }, [currentTeacher, navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!schoolCode || !phone || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');

    const res = await loginTeacher(schoolCode, phone, password);
    if (res.success) {
      if (res.role === 'Accountant' || res.role === 'Staff' || res.role === 'Admin') {
        navigate('/dashboard');
      } else {
        navigate('/teacher');
      }
    } else {
      setError(res.message);
    }
    setLoading(false);
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.header}>
          <div style={styles.iconWrap}>
            👨‍🏫
          </div>
          <h1 style={styles.title}>Teacher Portal</h1>
          <p style={styles.subtitle}>Sign in to manage classes & students</p>
        </div>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>School Code</label>
            <div style={styles.inputWrapper}>
              <MdSchool style={styles.inputIcon} />
              <input
                type="text"
                placeholder="e.g. s-001"
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Mobile Number</label>
            <div style={styles.inputWrapper}>
              <MdPhoneIphone style={styles.inputIcon} />
              <input
                type="text"
                placeholder="Enter your registered mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.inputGroup}>
            <label style={styles.label}>Password</label>
            <div style={styles.inputWrapper}>
              <MdLockOutline style={styles.inputIcon} />
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={styles.input}
              />
            </div>
          </div>

          <button type="submit" disabled={loading} style={styles.button}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

const styles = {
  container: {
    minHeight: '100vh',
    width: '100vw',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    padding: '20px',
    boxSizing: 'border-box'
  },
  card: {
    width: '100%',
    maxWidth: '400px',
    backgroundColor: '#ffffff',
    borderRadius: '24px',
    padding: '32px 24px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
    border: '1px solid #f1f5f9',
    boxSizing: 'border-box'
  },
  header: {
    textAlign: 'center',
    marginBottom: '32px'
  },
  iconWrap: {
    width: '80px',
    height: '80px',
    margin: '0 auto 16px',
    backgroundColor: '#dbeafe',
    color: '#3b82f6',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '40px',
    boxShadow: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)'
  },
  title: {
    fontSize: '24px',
    fontWeight: '800',
    color: '#1e293b',
    margin: '0 0 4px 0'
  },
  subtitle: {
    fontSize: '14px',
    color: '#64748b',
    margin: '0'
  },
  error: {
    backgroundColor: '#fef2f2',
    color: '#dc2626',
    padding: '12px',
    borderRadius: '12px',
    fontSize: '14px',
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: '24px',
    border: '1px solid #fee2e2'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px'
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  label: {
    fontSize: '14px',
    fontWeight: '700',
    color: '#475569'
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center'
  },
  inputIcon: {
    position: 'absolute',
    left: '14px',
    color: '#94a3b8',
    fontSize: '20px'
  },
  input: {
    width: '100%',
    padding: '14px 14px 14px 44px',
    borderRadius: '12px',
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc',
    fontSize: '15px',
    color: '#334155',
    outline: 'none',
    transition: 'all 0.2s ease',
    boxSizing: 'border-box'
  },
  button: {
    marginTop: '8px',
    width: '100%',
    padding: '14px',
    backgroundColor: '#2563eb',
    color: 'white',
    border: 'none',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    boxShadow: '0 4px 6px -1px rgba(37, 99, 235, 0.4), 0 2px 4px -2px rgba(37, 99, 235, 0.4)',
    transition: 'transform 0.1s ease, background-color 0.2s ease'
  }
};

export default TeacherLogin;
