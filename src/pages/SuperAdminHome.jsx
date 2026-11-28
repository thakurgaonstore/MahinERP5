import React from 'react';
import styles from './DashboardHome.module.css';
import { MdOutlineBusiness, MdCheckCircleOutline, MdBlock } from 'react-icons/md';

const SuperAdminHome = () => {
  // Dummy data for schools (Client List)
  const schools = [
    { id: 'SCH001', name: 'Dhaka City High School', domain: 'dhakacity.mahinerp.com', status: 'Active', subEnd: '2027-01-01' },
    { id: 'SCH002', name: 'Rajshahi Model Academy', domain: 'rajshahimodel.mahinerp.com', status: 'Active', subEnd: '2026-12-15' },
    { id: 'SCH003', name: 'Sylhet Public School', domain: 'sylhetpublic.mahinerp.com', status: 'Inactive', subEnd: '2025-10-10' },
  ];

  return (
    <div className={styles.dashboardHome}>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.iconWrapper} ${styles.blueBg}`}>
            <MdOutlineBusiness />
          </div>
          <div className={styles.statInfo}>
            <span className={styles.statTitle}>Total Clients (Schools)</span>
            <span className={styles.statValue}>{schools.length}</span>
          </div>
        </div>
      </div>

      <div className={styles.chartCard}>
        <h3 className={styles.cardHeader}>Client Schools Management</h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
              <th style={{ padding: '12px' }}>School ID</th>
              <th style={{ padding: '12px' }}>School Name</th>
              <th style={{ padding: '12px' }}>Domain</th>
              <th style={{ padding: '12px' }}>Status</th>
              <th style={{ padding: '12px' }}>Action</th>
            </tr>
          </thead>
          <tbody>
            {schools.map(school => (
              <tr key={school.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <td style={{ padding: '12px', fontWeight: '500' }}>{school.id}</td>
                <td style={{ padding: '12px' }}>{school.name}</td>
                <td style={{ padding: '12px', color: 'var(--primary-color)' }}>{school.domain}</td>
                <td style={{ padding: '12px' }}>
                  <span style={{
                    padding: '4px 8px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    background: school.status === 'Active' ? 'rgba(5, 205, 153, 0.1)' : 'rgba(238, 93, 80, 0.1)',
                    color: school.status === 'Active' ? 'var(--accent-green)' : 'var(--accent-red)'
                  }}>
                    {school.status}
                  </span>
                </td>
                <td style={{ padding: '12px', display: 'flex', gap: '8px' }}>
                  <button style={{ background: 'var(--primary-color)', color: 'white', padding: '6px 12px', borderRadius: '4px' }}>Edit</button>
                  <button style={{ background: 'var(--accent-red)', color: 'white', padding: '6px 12px', borderRadius: '4px' }}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SuperAdminHome;
