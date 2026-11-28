/**
 * Lightweight Cryptographic Helper using native Web Crypto API.
 * Compatible with browsers, PWA Service Workers, and modern JS runtimes.
 * Zero external dependencies, near-instant cryptographic hashing.
 */

const SALT = 'mahin_erp_secure_salt_2026_bd';

/**
 * In-memory fallback storage if sessionStorage is inaccessible
 */
const inMemoryStorage = new Map();

function getStorageItem(key) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
      return globalThis.sessionStorage.getItem(key);
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
    return inMemoryStorage.get(key) || null;
  } catch (e) {
    return inMemoryStorage.get(key) || null;
  }
}

function setStorageItem(key, val) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
      globalThis.sessionStorage.setItem(key, val);
      return;
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, val);
      return;
    }
    inMemoryStorage.set(key, val);
  } catch (e) {
    inMemoryStorage.set(key, val);
  }
}

function removeStorageItem(key) {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.sessionStorage) {
      globalThis.sessionStorage.removeItem(key);
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.removeItem(key);
    }
    inMemoryStorage.delete(key);
  } catch (e) {
    inMemoryStorage.delete(key);
  }
}

/**
 * Generates a SHA-256 hex string for a given plain password.
 * @param {string} password 
 * @returns {Promise<string>}
 */
export async function hashPassword(password) {
  if (!password || typeof password !== 'string') return '';
  const trimmed = password.trim();
  if (!trimmed) return '';

  try {
    const cryptoApi = (typeof globalThis !== 'undefined' && globalThis.crypto) 
      ? globalThis.crypto 
      : (typeof window !== 'undefined' ? window.crypto : null);

    if (cryptoApi?.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(trimmed + SALT);
      const hashBuffer = await cryptoApi.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (err) {
    console.error("Native subtle crypto hashing error:", err);
  }

  // Pure JS fallback hashing algorithm if subtle crypto is completely absent
  let hash = 0;
  const str = trimmed + SALT;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return 'fallback_' + Math.abs(hash).toString(16);
}

/**
 * Checks if entered password matches stored password.
 * Supports:
 * 1. Plain text comparison (for legacy accounts)
 * 2. SHA-256 hash comparison
 * @param {string} inputPassword 
 * @param {string} storedPassword 
 * @returns {Promise<{ matches: boolean, isLegacyPlain: boolean }>}
 */
export async function verifyPassword(inputPassword, storedPassword) {
  const cleanInput = (inputPassword || '').trim();
  const cleanStored = (storedPassword || '').trim();

  if (!cleanInput || !cleanStored) {
    return { matches: false, isLegacyPlain: false };
  }

  // 1. Check if matches stored directly as plain text (legacy accounts)
  if (cleanInput === cleanStored) {
    return { matches: true, isLegacyPlain: true };
  }

  // 2. Check if input hashed matches stored hash
  const inputHash = await hashPassword(cleanInput);
  if (inputHash === cleanStored) {
    return { matches: true, isLegacyPlain: false };
  }

  return { matches: false, isLegacyPlain: false };
}

/**
 * Client-side Brute-force lockout manager.
 * Prevents rapid automated password guessing attacks without requiring Cloud Functions.
 */
const LOCKOUT_KEY_PREFIX = 'merp_lockout_';
const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 180; // 3 minutes

export function checkLoginLockout(identifier) {
  try {
    const key = LOCKOUT_KEY_PREFIX + (identifier || 'global').replace(/[^a-zA-Z0-9_]/g, '');
    const data = getStorageItem(key);
    if (!data) return { isLocked: false, remainingSeconds: 0 };

    const { attempts, lockedUntil } = JSON.parse(data);
    const now = Date.now();

    if (lockedUntil && now < lockedUntil) {
      const remainingSeconds = Math.ceil((lockedUntil - now) / 1000);
      return { isLocked: true, remainingSeconds };
    }

    if (lockedUntil && now >= lockedUntil) {
      // Lockout expired, reset
      removeStorageItem(key);
      return { isLocked: false, remainingSeconds: 0 };
    }

    return { isLocked: false, attempts: attempts || 0 };
  } catch (e) {
    return { isLocked: false, remainingSeconds: 0 };
  }
}

export function recordFailedLogin(identifier) {
  try {
    const key = LOCKOUT_KEY_PREFIX + (identifier || 'global').replace(/[^a-zA-Z0-9_]/g, '');
    const data = getStorageItem(key);
    let attempts = 0;
    if (data) {
      const parsed = JSON.parse(data);
      attempts = (parsed.attempts || 0);
    }

    attempts += 1;

    if (attempts >= MAX_ATTEMPTS) {
      const lockedUntil = Date.now() + (LOCKOUT_SECONDS * 1000);
      setStorageItem(key, JSON.stringify({ attempts, lockedUntil }));
      return { isLocked: true, remainingSeconds: LOCKOUT_SECONDS };
    } else {
      setStorageItem(key, JSON.stringify({ attempts, lockedUntil: null }));
      return { isLocked: false, remainingAttempts: MAX_ATTEMPTS - attempts };
    }
  } catch (e) {
    return { isLocked: false };
  }
}

export function clearLoginLockout(identifier) {
  try {
    const key = LOCKOUT_KEY_PREFIX + (identifier || 'global').replace(/[^a-zA-Z0-9_]/g, '');
    removeStorageItem(key);
  } catch (e) {}
}
