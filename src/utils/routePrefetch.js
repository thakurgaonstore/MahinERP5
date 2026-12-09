/**
 * Route Chunk Prefetcher
 * Downloads lazy-loaded Vite page chunks gently in the background on idle
 * and immediately when hovering/focusing any sidebar menu item.
 */

const prefetchedPaths = new Set();

const ROUTE_LOADERS = {
  '/dashboard': () => import('../pages/DashboardHome'),
  '/dashboard/students': () => import('../pages/AdmissionSystem'),
  '/dashboard/admission-forms': () => import('../pages/AdmissionFormSales'),
  '/dashboard/attendance': () => import('../pages/AttendanceSystem'),
  '/dashboard/invoices': () => import('../pages/InvoiceFeeCollection'),
  '/dashboard/hostel': () => import('../pages/HostelManager'),
  '/dashboard/library': () => import('../pages/LibraryManager'),
  '/dashboard/transport': () => import('../pages/TransportManager'),
  '/dashboard/accounts': () => import('../pages/AccountsInventory'),
  '/dashboard/inventory': () => import('../pages/InventoryManager'),
  '/dashboard/hr': () => import('../pages/HRPayroll'),
  '/dashboard/homework': () => import('../pages/HomeworkManager'),
  '/dashboard/notices': () => import('../pages/NoticeManager'),
  '/dashboard/academic': () => import('../pages/AcademicSettings'),
  '/dashboard/marks': () => import('../pages/MarksEntry'),
  '/dashboard/result': () => import('../pages/ResultReportCard'),
  '/dashboard/admit-id-card': () => import('../pages/AdmitIdCardGenerator'),
  '/dashboard/seat-plan': () => import('../pages/SeatPlanManager'),
  '/dashboard/documents': () => import('../pages/CertificateGenerator'),
  '/dashboard/image-manager': () => import('../pages/ImageManager'),
  '/dashboard/website': () => import('../pages/WebsiteCmsManager'),
  '/dashboard/notifications': () => import('../pages/NotificationSystem'),
  '/dashboard/settings': () => import('../pages/SchoolClientConfig'),
  '/dashboard/data-migration': () => import('../pages/DataMigration')
};

const CORE_PREFETCH_ORDER = [
  '/dashboard/students',
  '/dashboard/invoices',
  '/dashboard/inventory',
  '/dashboard/attendance',
  '/dashboard/accounts',
  '/dashboard/marks',
  '/dashboard/result',
  '/dashboard/academic',
  '/dashboard/notices',
  '/dashboard/settings'
];

export const prefetchDashboardRoute = (path) => {
  if (!path || prefetchedPaths.has(path)) return;
  const loader = ROUTE_LOADERS[path];
  if (!loader) return;
  prefetchedPaths.add(path);
  loader().catch(() => {
    prefetchedPaths.delete(path);
  });
};

export const scheduleCoreRoutePrefetch = (allowedPaths = []) => {
  const allowedSet = new Set(allowedPaths);
  const queue = CORE_PREFETCH_ORDER.filter(p => allowedSet.size === 0 || allowedSet.has(p));
  if (queue.length === 0) return () => {};

  let cancelled = false;
  let timerId = null;

  const runBatch = (idx) => {
    if (cancelled || idx >= queue.length) return;
    prefetchDashboardRoute(queue[idx]);
    if (queue[idx + 1]) prefetchDashboardRoute(queue[idx + 1]);
    timerId = setTimeout(() => runBatch(idx + 2), 450);
  };

  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const idleId = window.requestIdleCallback(() => runBatch(0), { timeout: 1500 });
    return () => {
      cancelled = true;
      window.cancelIdleCallback(idleId);
      if (timerId) clearTimeout(timerId);
    };
  }

  timerId = setTimeout(() => runBatch(0), 900);
  return () => {
    cancelled = true;
    if (timerId) clearTimeout(timerId);
  };
};

