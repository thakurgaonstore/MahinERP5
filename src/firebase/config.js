import { initializeApp, getApps } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const createFastFirestore = (app) => {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager()
      })
    });
  } catch {
    return getFirestore(app);
  }
};

// Primary Shared Firebase configuration loaded from environment variables (.env.local)
export const primaryFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBxuDWGlluO5StMqqHTU01Pg0MWiQpDO_Q",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mahinerp5.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mahinerp5",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mahinerp5.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "570442110274",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:570442110274:web:707f9d55f5ec717ef4e4db"
};

// Initialize Primary Shared Firebase
export const defaultApp = initializeApp(primaryFirebaseConfig);
export const defaultAuth = getAuth(defaultApp);
// Ensure robust 60+ min / local persistence
setPersistence(defaultAuth, browserLocalPersistence).catch(err => {
  console.warn("Failed to set browserLocalPersistence:", err);
});
export const defaultDb = createFastFirestore(defaultApp);

// Active pointer for Multi-Tenant Hybrid architecture
let activeDb = defaultDb;
let activeAuth = defaultAuth;
let activeTenantId = 'shared';

// Cache for dedicated tenant Firebase app instances
const tenantInstancesCache = new Map();

/**
 * Gets or initializes a dedicated Firebase project instance for a tenant.
 */
export const getDedicatedTenantFirebase = (tenantConfig, tenantId) => {
  if (!tenantConfig || !tenantConfig.projectId) {
    return { app: defaultApp, db: defaultDb, auth: defaultAuth };
  }
  const appName = `tenant_${tenantId || tenantConfig.projectId}`;
  if (tenantInstancesCache.has(appName)) {
    return tenantInstancesCache.get(appName);
  }
  
  const existingApp = getApps().find(a => a.name === appName);
  const app = existingApp || initializeApp(tenantConfig, appName);
  const dbInstance = getFirestore(app);
  const authInstance = getAuth(app);
  
  const bundle = { app, db: dbInstance, auth: authInstance };
  tenantInstancesCache.set(appName, bundle);
  return bundle;
};

/**
 * Switch the active database and auth to a dedicated tenant's Firebase project.
 */
export const switchActiveTenantDb = (customDb, customAuth, tenantId = 'dedicated') => {
  activeDb = customDb || defaultDb;
  activeAuth = customAuth || defaultAuth;
  activeTenantId = tenantId;
  console.log(`[Multi-Tenant] Switched active database to: ${tenantId}`);
};

/**
 * Reset back to the primary shared Firebase database.
 */
export const resetActiveTenantDb = () => {
  activeDb = defaultDb;
  activeAuth = defaultAuth;
  activeTenantId = 'shared';
  console.log('[Multi-Tenant] Reset active database to primary shared instance');
};

export const getActiveDb = () => activeDb;
export const getActiveAuth = () => activeAuth;
export const getActiveTenantId = () => activeTenantId;

// Smart Proxy for Firestore: Allows all existing code importing `db` to dynamically execute against whichever Firebase project is active
export const db = new Proxy(defaultDb, {
  get(target, prop, receiver) {
    const current = activeDb || target;
    const val = Reflect.get(current, prop, current);
    return typeof val === 'function' ? val.bind(current) : val;
  }
});

// Smart Proxy for Firebase Auth
export const auth = new Proxy(defaultAuth, {
  get(target, prop, receiver) {
    const current = activeAuth || target;
    const val = Reflect.get(current, prop, current);
    return typeof val === 'function' ? val.bind(current) : val;
  }
});

export default defaultApp;
