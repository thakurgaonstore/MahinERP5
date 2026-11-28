import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster, toast } from 'react-hot-toast';
import ProtectedRoute from './components/ProtectedRoute';
import PageLoader from './components/PageLoader';
import ErrorBoundary from './components/ErrorBoundary';
import { StudentAuthProvider } from './context/StudentAuthContext';
import { TeacherAuthProvider } from './context/TeacherAuthContext';
import { resolveCustomDomain } from './utils/domainResolver';
import './App.css';

// Override global alert
window.alert = (msg) => {
  toast(msg, { 
    duration: 4000, 
    position: 'top-center',
    style: {
      borderRadius: '10px',
      background: '#333',
      color: '#fff',
      fontSize: '14px'
    }
  });
};

// Lazy-loaded Client Layout & Pages (Code-Split for sub-second performance)
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const DashboardHome = lazy(() => import('./pages/DashboardHome'));
const SchoolClientConfig = lazy(() => import('./pages/SchoolClientConfig'));
const AdmissionSystem = lazy(() => import('./pages/AdmissionSystem'));
const AdmissionFormSales = lazy(() => import('./pages/AdmissionFormSales'));
const InvoiceFeeCollection = lazy(() => import('./pages/InvoiceFeeCollection'));
const HostelManager = lazy(() => import('./pages/HostelManager'));
const HostelFeeCollection = lazy(() => import('./pages/HostelFeeCollection'));
const Accounts = lazy(() => import('./pages/AccountsInventory'));
const InventoryManager = lazy(() => import('./pages/InventoryManager'));
const AttendanceSystem = lazy(() => import('./pages/AttendanceSystem'));
const MarksEntry = lazy(() => import('./pages/MarksEntry'));
const ResultReportCard = lazy(() => import('./pages/ResultReportCard'));
const AdmitIdCardGenerator = lazy(() => import('./pages/AdmitIdCardGenerator'));
const SeatPlanManager = lazy(() => import('./pages/SeatPlanManager'));
const NotificationSystem = lazy(() => import('./pages/NotificationSystem'));
const HRPayroll = lazy(() => import('./pages/HRPayroll'));
const StudentPortal = lazy(() => import('./pages/portal/StudentPortal'));
const TeacherPortal = lazy(() => import('./pages/portal/TeacherPortal'));
const PortalERP = lazy(() => import('./pages/portal/PortalERP'));
const AcademicSettings = lazy(() => import('./pages/AcademicSettings'));
const CertificateGenerator = lazy(() => import('./pages/CertificateGenerator'));
const ImageManager = lazy(() => import('./pages/ImageManager'));
const Login = lazy(() => import('./pages/Login'));
const HomeworkManager = lazy(() => import('./pages/HomeworkManager'));
const DataMigration = lazy(() => import('./pages/DataMigration'));
const AccessDenied = lazy(() => import('./pages/AccessDenied'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const NoticeManager = lazy(() => import('./pages/NoticeManager'));
const SchoolPWAHub = lazy(() => import('./pages/SchoolPWAHub'));
const SchoolPublicWebsite = lazy(() => import('./pages/public/SchoolPublicWebsite'));
const WebsiteCmsManager = lazy(() => import('./pages/WebsiteCmsManager'));
const LibraryManager = lazy(() => import('./pages/LibraryManager'));
const TransportManager = lazy(() => import('./pages/TransportManager'));

// Lazy-loaded Teacher Portal
const TeacherLayout = lazy(() => import('./pages/teacher/TeacherLayout'));
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'));
const TeacherAttendance = lazy(() => import('./pages/teacher/TeacherAttendance'));
const TeacherHomework = lazy(() => import('./pages/teacher/TeacherHomework'));
const TeacherMarks = lazy(() => import('./pages/teacher/TeacherMarks'));
const TeacherSettings = lazy(() => import('./pages/teacher/TeacherSettings'));
const TeacherLeave = lazy(() => import('./pages/teacher/TeacherLeave'));
const TeacherNotices = lazy(() => import('./pages/teacher/TeacherNotices'));
const TeacherInbox = lazy(() => import('./pages/teacher/TeacherInbox'));

// Lazy-loaded Super Admin Layout & Pages
const SuperAdminLayout = lazy(() => import('./layouts/SuperAdminLayout'));
const SuperAdminDashboard = lazy(() => import('./pages/SuperAdminDashboard'));

// Root Route: Automatically serves School PWA Hub if on a custom domain, else platform Landing Page
const RootRoute = () => {
  const [customTenant, setCustomTenant] = React.useState(null);
  const [resolving, setResolving] = React.useState(true);

  React.useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const tenant = await resolveCustomDomain();
        if (isMounted && tenant?.schoolId) {
          setCustomTenant(tenant);
        }
      } catch (err) {
        console.error("Domain resolution error:", err);
      } finally {
        if (isMounted) setResolving(false);
      }
    })();
    return () => { isMounted = false; };
  }, []);

  if (resolving) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#0f172a', color: '#94a3b8' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', marginBottom: '8px' }}>🏫 Connecting...</div>
          <div style={{ fontSize: '14px' }}>Loading School Portal</div>
        </div>
      </div>
    );
  }

  if (customTenant && customTenant.schoolId) {
    return (
      <TeacherAuthProvider>
        <StudentAuthProvider>
          <SchoolPublicWebsite initialSchoolId={customTenant.schoolId} isCustomDomain={true} />
        </StudentAuthProvider>
      </TeacherAuthProvider>
    );
  }

  return <LandingPage />;
};

function App() {
  return (
    <>
      <Toaster />
      <ErrorBoundary>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
            {/* Public Routes */}
            <Route path="/" element={<RootRoute />} />
            <Route path="/login" element={<AccessDenied />} />
            <Route path="/schoolerp" element={<Login />} />
            <Route path="/mahinerp" element={<Login />} />
            
            {/* Main Dashboard Layout Routes (Protected for School Tenants & Super Admin) */}
            <Route path="/dashboard" element={
              <ProtectedRoute allowedRoles={['super_admin', 'school_admin', 'admin', 'Accountant', 'Staff', 'teacher']}>
                <DashboardLayout />
              </ProtectedRoute>
            }>
              <Route index element={<DashboardHome />} />
              <Route path="students" element={<AdmissionSystem />} />
              <Route path="admission-forms" element={<AdmissionFormSales />} />
              <Route path="form-sales" element={<Navigate to="/dashboard/admission-forms" replace />} />
              <Route path="attendance" element={<AttendanceSystem />} />
              <Route path="invoices" element={<InvoiceFeeCollection />} />
              <Route path="hostel" element={<HostelManager />} />
              <Route path="hostel-fees" element={<Navigate to="/dashboard/invoices" replace />} />
              <Route path="library" element={<LibraryManager />} />
              <Route path="transport" element={<TransportManager />} />
              <Route path="accounts" element={<Accounts />} />
              <Route path="inventory" element={<InventoryManager />} />
              <Route path="hr" element={<HRPayroll />} />
              <Route path="notifications" element={<NotificationSystem />} />
              <Route path="notices" element={<NoticeManager />} />
              <Route path="homework" element={<HomeworkManager />} />
              <Route path="settings" element={<SchoolClientConfig />} />
              <Route path="data-migration" element={<DataMigration />} />
              <Route path="marks" element={<MarksEntry />} />
              <Route path="result" element={<ResultReportCard />} />
              <Route path="admit-id-card" element={<AdmitIdCardGenerator />} />
              <Route path="seat-plan" element={<SeatPlanManager />} />
              <Route path="documents" element={<CertificateGenerator />} />
              <Route path="academic" element={<AcademicSettings />} />
              <Route path="image-manager" element={<ImageManager />} />
              <Route path="website" element={<WebsiteCmsManager />} />
            </Route>

            {/* Super Admin Routes */}
            <Route path="/super-admin" element={
              <ProtectedRoute allowedRoles={['super_admin']}>
                <SuperAdminLayout />
              </ProtectedRoute>
            }>
              <Route index element={<SuperAdminDashboard />} />
              <Route path="schools" element={<SuperAdminDashboard />} />
              <Route path="*" element={<SuperAdminDashboard />} />
            </Route>

            {/* Unified Teacher & Student Portal */}
            <Route path="/portalerp" element={
              <TeacherAuthProvider>
                <StudentAuthProvider>
                  <PortalERP />
                </StudentAuthProvider>
              </TeacherAuthProvider>
            } />

            {/* Standalone Student & Parent Portal */}
            <Route path="/students" element={
              <StudentAuthProvider>
                <StudentPortal />
              </StudentAuthProvider>
            } />
            <Route path="/portal" element={<Navigate to="/portalerp" replace />} />
            
            {/* Teacher Portal */}
            <Route path="/teacher/*" element={
              <TeacherAuthProvider>
                <Routes>
                  <Route path="login" element={<Navigate to="/portalerp?tab=teacher" replace />} />
                  <Route path="" element={<TeacherLayout />}>
                    <Route index element={<TeacherDashboard />} />
                    <Route path="attendance" element={<TeacherAttendance />} />
                    <Route path="homework" element={<TeacherHomework />} />
                    <Route path="marks" element={<TeacherMarks />} />
                    <Route path="leave" element={<TeacherLeave />} />
                    <Route path="notices" element={<TeacherNotices />} />
                    <Route path="inbox" element={<TeacherInbox />} />
                    <Route path="settings" element={<TeacherSettings />} />
                  </Route>
                </Routes>
              </TeacherAuthProvider>
            } />

            {/* Shorthand / Direct Dashboard Route Redirects */}
            <Route path="/admission-forms" element={<Navigate to="/dashboard/admission-forms" replace />} />
            <Route path="/form-sales" element={<Navigate to="/dashboard/admission-forms" replace />} />
            <Route path="/notices" element={<Navigate to="/dashboard/notices" replace />} />
            <Route path="/attendance" element={<Navigate to="/dashboard/attendance" replace />} />
            <Route path="/invoices" element={<Navigate to="/dashboard/invoices" replace />} />
            <Route path="/hostel" element={<Navigate to="/dashboard/hostel" replace />} />
            <Route path="/hostel-fees" element={<Navigate to="/dashboard/invoices" replace />} />
            <Route path="/accounts" element={<Navigate to="/dashboard/accounts" replace />} />
            <Route path="/inventory" element={<Navigate to="/dashboard/inventory" replace />} />
            <Route path="/hr" element={<Navigate to="/dashboard/hr" replace />} />
            <Route path="/homework" element={<Navigate to="/dashboard/homework" replace />} />
            <Route path="/academic" element={<Navigate to="/dashboard/academic" replace />} />
            <Route path="/marks" element={<Navigate to="/dashboard/marks" replace />} />
            <Route path="/result" element={<Navigate to="/dashboard/result" replace />} />
            <Route path="/admit-id-card" element={<Navigate to="/dashboard/admit-id-card" replace />} />
            <Route path="/seat-plan" element={<Navigate to="/dashboard/seat-plan" replace />} />
            <Route path="/documents" element={<Navigate to="/dashboard/documents" replace />} />
            <Route path="/settings" element={<Navigate to="/dashboard/settings" replace />} />
            <Route path="/notifications" element={<Navigate to="/dashboard/notifications" replace />} />
            <Route path="/website" element={<Navigate to="/dashboard/website" replace />} />

            {/* School Public Website (Domain/:schoolId/home and Domain/s/:schoolId/home) */}
            <Route path="/s/:schoolId/home" element={<SchoolPublicWebsite />} />
            <Route path="/:schoolId/home" element={<SchoolPublicWebsite />} />
            <Route path="/home" element={<SchoolPublicWebsite isCustomDomain={true} />} />

            {/* School Public Website Custom Pages */}
            <Route path="/s/:schoolId/page/:pageSlug" element={<SchoolPublicWebsite />} />
            <Route path="/:schoolId/page/:pageSlug" element={<SchoolPublicWebsite />} />
            <Route path="/page/:pageSlug" element={<SchoolPublicWebsite isCustomDomain={true} />} />

            {/* Direct Public Routes for Results & Downloads */}
            <Route path="/s/:schoolId/results" element={<SchoolPublicWebsite pageSlugOverride="results" />} />
            <Route path="/:schoolId/results" element={<SchoolPublicWebsite pageSlugOverride="results" />} />
            <Route path="/results" element={<SchoolPublicWebsite pageSlugOverride="results" isCustomDomain={true} />} />

            <Route path="/s/:schoolId/downloads" element={<SchoolPublicWebsite pageSlugOverride="downloads" />} />
            <Route path="/:schoolId/downloads" element={<SchoolPublicWebsite pageSlugOverride="downloads" />} />
            <Route path="/downloads" element={<SchoolPublicWebsite pageSlugOverride="downloads" isCustomDomain={true} />} />

            {/* Unified School PWA App & Portal Hub (Domain/s/:schoolId and Domain/:schoolId) */}
            <Route path="/s/:schoolId" element={
              <TeacherAuthProvider>
                <StudentAuthProvider>
                  <SchoolPWAHub />
                </StudentAuthProvider>
              </TeacherAuthProvider>
            } />
            <Route path="/:schoolId" element={
              <TeacherAuthProvider>
                <StudentAuthProvider>
                  <SchoolPWAHub />
                </StudentAuthProvider>
              </TeacherAuthProvider>
            } />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  </>
);
}

export default App;
