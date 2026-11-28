import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { currentUser, userProfile, loading } = useAuth();

  // If still actively initializing auth state
  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
        <div style={{ width: 38, height: 38, border: '3px solid #e2e8f0', borderTopColor: '#4f46e5', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <p style={{ marginTop: '12px', color: '#64748b', fontSize: '14px', fontWeight: 500 }}>লোড হচ্ছে...</p>
        <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // Not logged in -> redirect to appropriate portal
  if (!currentUser) {
    const isSuperAdminOnly = allowedRoles && allowedRoles.includes('super_admin') && !allowedRoles.includes('school_admin');
    // Keep super admin URL secret: unauthorized requests to /super-admin go to homepage
    return <Navigate to={isSuperAdminOnly ? "/" : "/schoolerp"} replace />;
  }

  // Fallback profile if userProfile is momentarily null while currentUser exists
  const isSuperAdminEmail = (em) => {
    if (!em) return false;
    const clean = em.trim().toLowerCase();
    const envAdmin = (import.meta.env.VITE_SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
    return clean === 'mahin.webservice@gmail.com' || (envAdmin && clean === envAdmin);
  };

  const activeProfile = userProfile || {
    role: currentUser.isStaff 
      ? (currentUser.role || 'Staff') 
      : (isSuperAdminEmail(currentUser.email) ? 'super_admin' : 'school_admin'),
    schoolId: currentUser.schoolId || localStorage.getItem('lastSchoolId') || null,
    email: currentUser.email,
    isStaff: !!currentUser.isStaff
  };

  if (allowedRoles) {
    const role = (activeProfile.role || '').toLowerCase();
    const isSuperAdmin = role === 'super_admin' || isSuperAdminEmail(currentUser?.email);

    // Super Admin has master authority to view any dashboard / school admin view
    const isAllowed = isSuperAdmin || allowedRoles.some(r => {
      const rLower = r.toLowerCase();
      return rLower === role || (role === 'admin' && rLower === 'school_admin');
    });

    if (!isAllowed) {
      if (isSuperAdmin) return <Navigate to="/super-admin" replace />;
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
