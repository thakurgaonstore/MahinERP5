import React, { useState } from 'react';
import styles from './StudentPortal.module.css'; // Reuse existing styles
import { 
  MdPerson, 
  MdMenuBook, 
  MdOutlineAssignmentTurnedIn, 
  MdOutlineEventNote,
  MdVpnKey,
  MdClass
} from 'react-icons/md';

const TeacherPortal = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState('profile'); // profile, classes, marks, attendance, homework, password
  
  // Dummy state for demonstration
  const [assignedClasses] = useState([
    { class: 'Class 6', section: 'A', subject: 'Mathematics' },
    { class: 'Class 7', section: 'B', subject: 'Science' }
  ]);

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setActiveTab('profile');
  };

  if (!isLoggedIn) {
    return (
      <div className={styles.portalLayout}>
        <div className={styles.loginContainer}>
          <div className={styles.loginCard}>
            <div className={styles.loginIcon}>👨‍🏫</div>
            <h3 style={{ marginBottom: '20px', color: 'var(--primary-dark)' }}>Teacher Portal</h3>
            
            <div className={styles.formGroup}>
              <label>School ID / Code</label>
              <input type="text" className={styles.formControl} placeholder="e.g. 101" />
            </div>
            <div className={styles.formGroup}>
              <label>Teacher ID</label>
              <input type="text" className={styles.formControl} placeholder="e.g. T-1001" />
            </div>
            <div className={styles.formGroup}>
              <label>Password</label>
              <input type="password" className={styles.formControl} placeholder="Enter your password" />
            </div>
            
            <button className={styles.btnLogin} onClick={handleLogin}>
              🔐 Login to Portal
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.portalLayout}>
      <div className={styles.appHeader}>
        <div className={styles.userInfo}>
          <div className={styles.avatar}>T</div>
          <div>
            <h2>John Doe</h2>
            <div style={{ fontSize: '12px', opacity: 0.8 }}>ID: T-1001</div>
          </div>
        </div>
        <button className={styles.btnLogout} onClick={handleLogout}>Logout</button>
      </div>

      <div className={styles.appContent}>
        {/* Navigation Grid */}
        <div className={styles.menuGrid}>
          <div className={`${styles.menuItem} ${activeTab === 'profile' ? styles.active : ''}`} onClick={() => setActiveTab('profile')}>
            <MdPerson className={styles.menuIcon} />
            <div className={styles.menuText}>Profile</div>
          </div>
          <div className={`${styles.menuItem} ${activeTab === 'classes' ? styles.active : ''}`} onClick={() => setActiveTab('classes')}>
            <MdClass className={styles.menuIcon} />
            <div className={styles.menuText}>Assigned Classes</div>
          </div>
          <div className={`${styles.menuItem} ${activeTab === 'marks' ? styles.active : ''}`} onClick={() => setActiveTab('marks')}>
            <MdOutlineEventNote className={styles.menuIcon} />
            <div className={styles.menuText}>Marks Entry</div>
          </div>
          <div className={`${styles.menuItem} ${activeTab === 'attendance' ? styles.active : ''}`} onClick={() => setActiveTab('attendance')}>
            <MdOutlineAssignmentTurnedIn className={styles.menuIcon} />
            <div className={styles.menuText}>Attendance</div>
          </div>
          <div className={`${styles.menuItem} ${activeTab === 'homework' ? styles.active : ''}`} onClick={() => setActiveTab('homework')}>
            <MdMenuBook className={styles.menuIcon} />
            <div className={styles.menuText}>Homework</div>
          </div>
          <div className={`${styles.menuItem} ${activeTab === 'password' ? styles.active : ''}`} onClick={() => setActiveTab('password')}>
            <MdVpnKey className={styles.menuIcon} />
            <div className={styles.menuText}>Password</div>
          </div>
        </div>

        {/* Dynamic Content Area */}
        {activeTab === 'profile' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>📝 Teacher Profile</h3>
            <div style={{ padding: '20px', background: '#f8fafc', borderRadius: '10px' }}>
              <p><strong>Name:</strong> John Doe</p>
              <p><strong>Designation:</strong> Senior Assistant Teacher</p>
              <p><strong>Phone:</strong> 017XXXXXXX</p>
              <p><strong>Email:</strong> teacher@example.com</p>
            </div>
          </div>
        )}

        {activeTab === 'classes' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>🏫 Assigned Classes</h3>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #e2e8f0' }}>
                  <th style={{ padding: '12px' }}>Class</th>
                  <th style={{ padding: '12px' }}>Section</th>
                  <th style={{ padding: '12px' }}>Subject</th>
                </tr>
              </thead>
              <tbody>
                {assignedClasses.map((ac, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: '12px' }}>{ac.class}</td>
                    <td style={{ padding: '12px' }}>{ac.section}</td>
                    <td style={{ padding: '12px' }}>{ac.subject}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'marks' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>📊 Marks Entry</h3>
            <p>Select your assigned class and subject to enter marks.</p>
            <div className={styles.formGroup} style={{ marginTop: '15px' }}>
              <label>Select Subject</label>
              <select className={styles.formControl}>
                {assignedClasses.map((ac, idx) => (
                  <option key={idx} value={ac.subject}>{ac.class} ({ac.section}) - {ac.subject}</option>
                ))}
              </select>
            </div>
            <button className={styles.btnLogin} style={{ marginTop: '10px' }}>Load Students</button>
            <div style={{ marginTop: '20px', padding: '20px', background: '#f8fafc', borderRadius: '10px', textAlign: 'center' }}>
              Student list and marks entry form will appear here.
            </div>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>✅ Daily Attendance</h3>
            <div className={styles.formGroup} style={{ marginTop: '15px' }}>
              <label>Select Class</label>
              <select className={styles.formControl}>
                {assignedClasses.map((ac, idx) => (
                  <option key={idx} value={ac.class}>{ac.class} ({ac.section})</option>
                ))}
              </select>
            </div>
            <button className={styles.btnLogin} style={{ marginTop: '10px' }}>Load Students</button>
            <div style={{ marginTop: '20px', padding: '20px', background: '#f8fafc', borderRadius: '10px', textAlign: 'center' }}>
              Attendance register will appear here.
            </div>
          </div>
        )}

        {activeTab === 'homework' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>📚 Manage Homework</h3>
            <div className={styles.formGroup} style={{ marginTop: '15px' }}>
              <label>Homework Title</label>
              <input type="text" className={styles.formControl} placeholder="e.g. Chapter 1 Exercise" />
            </div>
            <div className={styles.formGroup}>
              <label>Details</label>
              <textarea className={styles.formControl} rows="4" placeholder="Description of the homework..."></textarea>
            </div>
            <button className={styles.btnLogin} style={{ marginTop: '10px' }}>Submit Homework</button>
          </div>
        )}

        {activeTab === 'password' && (
          <div className={styles.contentCard}>
            <h3 className={styles.cardTitle}>🔑 Change Password</h3>
            <div className={styles.formGroup} style={{ marginTop: '15px' }}>
              <label>Current Password</label>
              <input type="password" className={styles.formControl} />
            </div>
            <div className={styles.formGroup}>
              <label>New Password</label>
              <input type="password" className={styles.formControl} />
            </div>
            <div className={styles.formGroup}>
              <label>Confirm New Password</label>
              <input type="password" className={styles.formControl} />
            </div>
            <button className={styles.btnLogin} style={{ marginTop: '10px' }}>Update Password</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherPortal;
