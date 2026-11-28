import { collection, query, where, getDocs, limit, doc, getDoc } from 'firebase/firestore';
import { defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb, resetActiveTenantDb } from '../firebase/config';

// Hostnames that belong to the core platform and should not be treated as tenant custom domains
const PLATFORM_HOSTNAMES = [
  'localhost',
  '127.0.0.1',
  'mahinschool.web.app',
  'mahinschool.firebaseapp.com',
  'sms1.thakurgaonshop.com',
  'thakurgaonshop.com',
  'mahinerp-school.pages.dev',
  'mahinerp3.web.app',
  'mahinerp3.firebaseapp.com'
];

/**
 * Checks if current hostname is a custom domain
 */
export const isCustomDomain = () => {
  const urlParams = new URLSearchParams(window.location.search);
  const testDomain = urlParams.get('custom_domain') || urlParams.get('test_domain');
  if (testDomain) return testDomain.toLowerCase().trim();

  const hostname = window.location.hostname.toLowerCase();
  if (
    PLATFORM_HOSTNAMES.includes(hostname) ||
    hostname.endsWith('.web.app') ||
    hostname.endsWith('.firebaseapp.com') ||
    hostname.endsWith('.pages.dev') ||
    hostname.endsWith('.workers.dev') ||
    hostname.endsWith('.github.io') ||
    hostname.includes('localhost')
  ) {
    return null;
  }
  return hostname;
};

/**
 * Resolves a custom domain or subdomain to its registered school tenant profile.
 * Employs local caching + multi-tier fallback (exact domain, www variants, subdomain doc ID, schoolCode, website).
 */
export const resolveCustomDomain = async () => {
  const domain = isCustomDomain();
  if (!domain) return null;

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase().trim();
  const domainNoWww = cleanDomain.replace(/^www\./, '');
  const domainWithWww = 'www.' + domainNoWww;
  const domainVariants = [...new Set([cleanDomain, domainNoWww, domainWithWww])];

  const cacheKey = `custom_domain_${cleanDomain}`;
  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      // Cache valid for 30 minutes
      if (parsed && parsed.schoolId && (Date.now() - (parsed.cachedAt || 0) < 30 * 60 * 1000)) {
        applyTenantEnvironment(parsed);
        return parsed;
      }
    } catch (e) {
      console.warn("Error reading cached domain config:", e);
    }
  }

  try {
    // ── Tier 1: Query customDomain field with variants ──
    const q1 = query(
      collection(defaultDb, 'schools'),
      where('customDomain', 'in', domainVariants),
      limit(1)
    );
    const snap1 = await getDocs(q1);

    if (!snap1.empty) {
      const schoolDoc = snap1.docs[0];
      const data = {
        schoolId: schoolDoc.id,
        ...schoolDoc.data(),
        cachedAt: Date.now()
      };

      localStorage.setItem(cacheKey, JSON.stringify(data));
      applyTenantEnvironment(data);
      return data;
    }

    // ── Tier 2: Subdomain doc ID extraction (e.g. 'ilham.thakurgaonshop.com' -> 'ilham') ──
    const candidateId = domainNoWww.split('.')[0];
    const systemSubdomains = ['www', 'app', 'api', 'admin', 'portal', 'sms', 'sms1', 'mail', 'ftp', 'shop'];
    
    if (candidateId && !systemSubdomains.includes(candidateId)) {
      // 2a. Direct Document by ID
      try {
        const docRef = doc(defaultDb, 'schools', candidateId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = {
            schoolId: docSnap.id,
            ...docSnap.data(),
            cachedAt: Date.now()
          };
          localStorage.setItem(cacheKey, JSON.stringify(data));
          applyTenantEnvironment(data);
          return data;
        }
      } catch (err2) {
        console.warn("Subdomain doc lookup error:", err2);
      }

      // 2b. Match by schoolCode
      try {
        const qCode = query(
          collection(defaultDb, 'schools'),
          where('schoolCode', '==', candidateId),
          limit(1)
        );
        const snapCode = await getDocs(qCode);
        if (!snapCode.empty) {
          const schoolDoc = snapCode.docs[0];
          const data = {
            schoolId: schoolDoc.id,
            ...schoolDoc.data(),
            cachedAt: Date.now()
          };
          localStorage.setItem(cacheKey, JSON.stringify(data));
          applyTenantEnvironment(data);
          return data;
        }
      } catch (errCode) {
        console.warn("SchoolCode query error:", errCode);
      }
    }

    // ── Tier 3: Query website field fallback ──
    try {
      const qWeb = query(
        collection(defaultDb, 'schools'),
        where('website', 'in', domainVariants),
        limit(1)
      );
      const snapWeb = await getDocs(qWeb);
      if (!snapWeb.empty) {
        const schoolDoc = snapWeb.docs[0];
        const data = {
          schoolId: schoolDoc.id,
          ...schoolDoc.data(),
          cachedAt: Date.now()
        };
        localStorage.setItem(cacheKey, JSON.stringify(data));
        applyTenantEnvironment(data);
        return data;
      }
    } catch (errWeb) {}

  } catch (error) {
    console.error("Error resolving custom domain from Firebase:", error);
  }

  return null;
};

/**
 * Dynamically updates document title and favicon links
 */
export const updateSchoolBranding = ({ nameEn, nameBn, logoUrl }) => {
  if (typeof document === 'undefined') return;

  const schoolTitle = (nameEn || nameBn || '').trim();
  if (schoolTitle) {
    document.title = schoolTitle;
  }

  const logo = logoUrl;
  if (logo) {
    const iconSelectors = ["link[rel='icon']", "link[rel='shortcut icon']", "link[rel='apple-touch-icon']", "link[rel*='icon']"];
    let updated = false;
    iconSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        el.href = logo;
        updated = true;
      });
    });
    if (!updated) {
      const link = document.createElement('link');
      link.rel = 'icon';
      link.href = logo;
      document.head.appendChild(link);
    }
  }
};

/**
 * Applies tenant branding (Tab title, favicon) and switches database if dedicated Firebase is configured
 */
export const applyTenantEnvironment = (tenantData) => {
  if (!tenantData) return;

  const schoolName = (tenantData.schoolNameEn || tenantData.schoolNameBn || tenantData.schoolName || 'School Portal').trim();
  document.title = schoolName;

  // Update favicon if custom logo exists
  const logo = tenantData.logoUrl || tenantData.logo;
  if (logo) {
    updateSchoolBranding({ nameEn: tenantData.schoolNameEn, nameBn: tenantData.schoolNameBn, logoUrl: logo });
  }

  // Switch database if dedicated
  if (tenantData.databaseType === 'Dedicated' && tenantData.dedicatedFirebaseConfig?.projectId) {
    try {
      const dedicated = getDedicatedTenantFirebase(tenantData.dedicatedFirebaseConfig, tenantData.schoolId);
      switchActiveTenantDb(dedicated.db, dedicated.auth, tenantData.schoolId);
    } catch (err) {
      console.error("Failed to connect to dedicated tenant database:", err);
    }
  } else {
    resetActiveTenantDb();
  }
};
