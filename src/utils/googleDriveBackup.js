/**
 * ==============================================================================
 * MAHIN ERP - GOOGLE DRIVE BACKUP UTILITY
 * ==============================================================================
 * Automates exporting school tenant data to Google Drive via Service Account OAuth2.
 * Pure Web Crypto implementation (zero heavy dependencies).
 */

/**
 * Extracts raw Google Drive folder ID from full URL or returns ID as-is.
 * Supports:
 * - https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz
 * - https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz
 * - Raw ID string
 */
export function extractDriveFolderId(input) {
  if (!input) return '';
  const trimmed = String(input).trim();
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch && idMatch[1]) return idMatch[1];
  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  return trimmed;
}

function base64UrlEncode(str) {
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function arrayBufferToBase64Url(buffer) {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return base64UrlEncode(binary);
}

export function cleanPrivateKeyPem(raw) {
  if (!raw) return '';
  let str = String(raw).trim();

  // If user pasted a full JSON file or snippet containing "private_key"
  if (str.includes('"private_key"')) {
    try {
      const fixed = str.startsWith('{') ? str : (str.endsWith('}') ? `{${str}` : `{${str}}`);
      const parsed = JSON.parse(fixed);
      if (parsed.private_key) return parsed.private_key.replace(/\\n/g, '\n');
    } catch {
      // Regex extraction if JSON parse fails
      const match = str.match(/"private_key"\s*:\s*"([\s\S]*?)(?<!\\)"/);
      if (match && match[1]) {
        return match[1].replace(/\\n/g, '\n');
      }
    }
  }

  // Look for standard PEM block with -----BEGIN ... PRIVATE KEY-----
  const pemMatch = str.match(/-----BEGIN (?:RSA )?PRIVATE KEY-----([\s\S]*?)(?:-----END (?:RSA )?PRIVATE KEY-----|$)/);
  if (pemMatch) {
    const header = "-----BEGIN PRIVATE KEY-----";
    const footer = "-----END PRIVATE KEY-----";
    const body = pemMatch[1]
      .replace(/\\n/g, '\n')
      .replace(/[^A-Za-z0-9+/=]/g, '');
    return `${header}\n${body}\n${footer}`;
  }

  return str.replace(/\\n/g, '\n');
}

export function extractClientEmailFromInput(input) {
  if (!input) return '';
  const str = String(input);
  const match = str.match(/"client_email"\s*:\s*"([^"]+)"/);
  if (match && match[1]) return match[1].trim();
  const emailRegex = /([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.iam\.gserviceaccount\.com)/;
  const emailMatch = str.match(emailRegex);
  if (emailMatch && emailMatch[1]) return emailMatch[1].trim();
  return '';
}

function pemToArrayBuffer(pem) {
  const cleanPem = cleanPrivateKeyPem(pem);
  const base64Match = cleanPem.match(/-----BEGIN (?:RSA )?PRIVATE KEY-----([\s\S]*?)-----END (?:RSA )?PRIVATE KEY-----/);
  let base64 = base64Match ? base64Match[1].replace(/[^A-Za-z0-9+/=]/g, '') : cleanPem.replace(/[^A-Za-z0-9+/=]/g, '');

  while (base64.length % 4 !== 0) {
    base64 += '=';
  }

  const binary = atob(base64);
  const buffer = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    buffer[i] = binary.charCodeAt(i);
  }
  return buffer.buffer;
}

/**
 * Obtains an OAuth2 Access Token from Google using a Service Account Private Key.
 */
export async function getGoogleOAuthToken(clientEmail, privateKeyPem) {
  let email = (clientEmail || '').trim();
  let key = privateKeyPem;

  if (!email || (key && key.includes('"client_email"'))) {
    const extractedEmail = extractClientEmailFromInput(key);
    if (extractedEmail) email = extractedEmail;
  }
  key = cleanPrivateKeyPem(key);

  if (!email || !key) {
    throw new Error("Service Account Email এবং Private Key প্রয়োজন!");
  }

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claim = {
    iss: clientEmail.trim(),
    scope: "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedClaim = base64UrlEncode(JSON.stringify(claim));
  const unsignedToken = `${encodedHeader}.${encodedClaim}`;

  const keyBuffer = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBuffer,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(unsignedToken)
  );

  const encodedSignature = arrayBufferToBase64Url(signatureBuffer);
  const jwt = `${unsignedToken}.${encodedSignature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt
    })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || "Google OAuth টোকেন পেতে সমস্যা হয়েছে");
  }
  return data.access_token;
}

/**
 * Uploads a JSON file into a specific Google Drive folder.
 */
export async function uploadJsonToDrive(accessToken, folderId, fileName, jsonData) {
  const metadata = {
    name: fileName,
    mimeType: "application/json"
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = "-------MahinERP_Backup_Boundary_" + Date.now();
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;

  const jsonStr = typeof jsonData === 'string' ? jsonData : JSON.stringify(jsonData, null, 2);

  const multipartRequestBody =
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    jsonStr +
    closeDelimiter;

  const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink,size", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`
    },
    body: multipartRequestBody
  });

  const data = await res.json();
  if (!res.ok) {
    let errorMsg = data.error?.message || "Google Drive ফাইলে আপলোড ব্যর্থ হয়েছে";
    if (res.status === 401 || errorMsg.includes("Invalid Credentials") || errorMsg.includes("invalid authentication credentials")) {
      errorMsg = "গুগল ড্রাইভ কানেকশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে ড্রাইভ ব্যাকআপ পেজ থেকে 'রিকানেক্ট' বাটনে ক্লিক করে আবার ড্রাইভ কানেক্ট করুন।";
    } else if (errorMsg.includes("storage quota") || errorMsg.includes("storageQuotaExceeded")) {
      errorMsg = "গুগল সার্ভিস একাউন্টের পার্সোনাল স্টোরেজ কোটা ০ MB। ব্যক্তিগত @gmail.com ড্রাইভ ফোল্ডারে সার্ভিস একাউন্ট দিয়ে ফাইল তৈরির অনুমতি গুগল দেয় না। এটি ব্যবহার করতে ফোল্ডারটিকে কোনো Google Workspace 'Shared Drive' (শেয়ার্ড ড্রাইভ)-এ রাখতে হবে অথবা ১-ক্লিক ড্রাইভ (OAuth) ব্যবহার করুন।";
    } else if (errorMsg.includes("Google Drive API has not been used") || errorMsg.includes("is disabled")) {
      errorMsg = `Google Cloud প্রজেক্টে 'Google Drive API' বন্ধ (Disabled) রয়েছে। এটি সক্রিয় (Enable) না করা পর্যন্ত ফাইল ব্যাকআপ সম্ভব নয়।\n\nলিঙ্ক: ${errorMsg}`;
    }
    throw new Error(errorMsg);
  }
  return data;
}

/**
 * Initiates 1-Click Google OAuth2 login via Firebase with Drive scope.
 * Returns { accessToken, userEmail, userName, photoURL, expiresAt }
 */
export async function signInWithGoogleDriveScope() {
  const { initializeApp, getApps } = await import('firebase/app');
  const { GoogleAuthProvider, signInWithPopup, getAuth, signOut } = await import('firebase/auth');
  const { primaryFirebaseConfig, defaultAuth } = await import('../firebase/config');

  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive');
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({
    prompt: 'select_account consent'
  });

  let token = null;
  let userEmail = '';
  let userName = '';
  let photoURL = '';

  // Use a dedicated secondary app for OAuth so it never logs the admin out or conflicts with password auth
  const oauthAppName = 'DriveOAuthApp';
  let oauthApp = getApps().find(a => a.name === oauthAppName);
  if (!oauthApp) {
    oauthApp = initializeApp(primaryFirebaseConfig, oauthAppName);
  }
  const oauthAuth = getAuth(oauthApp);

  try {
    const res = await signInWithPopup(oauthAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(res);
    token = credential?.accessToken;
    userEmail = res.user?.email || '';
    userName = res.user?.displayName || '';
    photoURL = res.user?.photoURL || '';
    try { await signOut(oauthAuth); } catch(e) {}
  } catch (popupErr) {
    console.warn("Secondary OAuth Auth popup fallback:", popupErr);
    if (popupErr.code === 'auth/popup-closed-by-user' || popupErr.code === 'auth/cancelled-popup-request') {
      throw popupErr;
    }
    const res = await signInWithPopup(defaultAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(res);
    token = credential?.accessToken;
    userEmail = res.user?.email || '';
    userName = res.user?.displayName || '';
    photoURL = res.user?.photoURL || '';
  }

  if (!token) {
    throw new Error("গুগল ড্রাইভ অ্যাক্সেস টোকেন পাওয়া যায়নি। নিশ্চিত করুন যে পপআপে ড্রাইভ পারমিশন অনুমোদন (Allow) করেছেন।");
  }

  return {
    accessToken: token,
    userEmail: userEmail,
    userName: userName,
    photoURL: photoURL,
    connectedAt: new Date().toISOString(),
    expiresAt: Date.now() + 3600 * 1000
  };
}

/**
 * Loads Google Identity Services (GIS) client script dynamically.
 */
export function loadGisScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve(window.google);
    const existing = document.getElementById('gsi-client-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      return;
    }
    const script = document.createElement('script');
    script.id = 'gsi-client-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error("Google Identity Services স্ক্রিপ্ট লোড হতে পারেনি"));
    document.head.appendChild(script);
  });
}

/**
 * Requests a Google Drive Access Token using Google Identity Services (GIS) and a Web Client ID.
 */
export async function requestGisDriveToken(clientId) {
  await loadGisScript();
  return new Promise((resolve, reject) => {
    try {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/drive.file',
        callback: (resp) => {
          if (resp.error) {
            return reject(new Error(resp.error_description || resp.error));
          }
          resolve({
            accessToken: resp.access_token,
            expiresAt: Date.now() + (parseInt(resp.expires_in, 10) || 3600) * 1000,
            connectedAt: new Date().toISOString()
          });
        }
      });
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Automatically creates a folder in Google Drive (in root or inside parentFolderId).
 * Returns { id, name, webViewLink, folderUrl }
 */
export async function createDriveFolder(accessToken, folderName = 'MahinERP-SchoolData', parentFolderId = null) {
  const metadata = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder'
  };
  if (parentFolderId) {
    metadata.parents = [parentFolderId];
  }

  const res = await fetch('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name,webViewLink', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(metadata)
  });

  const data = await res.json();
  if (!res.ok) {
    let errorMsg = data.error?.message || 'গুগল ড্রাইভে ফোল্ডার তৈরি করতে ব্যর্থ হয়েছে';
    if (errorMsg.includes("Google Drive API has not been used") || errorMsg.includes("is disabled")) {
      errorMsg = `Google Cloud প্রজেক্টে 'Google Drive API' বন্ধ রয়েছে। দয়া করে চালু করুন:\n${errorMsg}`;
    }
    throw new Error(errorMsg);
  }

  return {
    id: data.id,
    name: data.name,
    webViewLink: data.webViewLink || `https://drive.google.com/drive/folders/${data.id}`,
    folderUrl: `https://drive.google.com/drive/folders/${data.id}`
  };
}

/**
 * Tests connection to Google Drive and verifies folder access.
 * Supports both direct OAuth accessToken and Service Account credentials.
 */
export async function testDriveAccess(authInput, folderUrlOrId, legacyFolderUrl) {
  let token = '';

  // Handle flexible arguments:
  // 1) testDriveAccess(accessToken, folderUrl)
  // 2) testDriveAccess({ accessToken, ... }, folderUrl)
  // 3) testDriveAccess({ clientEmail, privateKey }, folderUrl)
  // 4) legacy: testDriveAccess(clientEmail, privateKeyPem, folderUrl)
  if (typeof authInput === 'string' && legacyFolderUrl) {
    // Legacy 3 arguments (clientEmail, privateKeyPem, folderUrl)
    token = await getGoogleOAuthToken(authInput, folderUrlOrId);
    folderUrlOrId = legacyFolderUrl;
  } else if (typeof authInput === 'string') {
    token = authInput.trim();
  } else if (authInput?.accessToken) {
    token = authInput.accessToken.trim();
  } else if (authInput?.clientEmail && authInput?.privateKey) {
    token = await getGoogleOAuthToken(authInput.clientEmail, authInput.privateKey);
  } else {
    throw new Error("কোনো বৈধ গুগল অ্যাক্সেস টোকেন বা সার্ভিস অ্যাকাউন্ট পাওয়া যায়নি!");
  }

  const folderId = extractDriveFolderId(folderUrlOrId);

  if (folderId) {
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${folderId}?supportsAllDrives=true&fields=id,name,capabilities,owners`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) {
      let rawMsg = data.error?.message || 'Access Denied';
      let errorMsg = `ফোল্ডার অ্যাক্সেস ব্যর্থ: ${rawMsg}`;
      if (rawMsg.includes("File not found")) {
        errorMsg = `ফোল্ডারটি পাওয়া যায়নি (${rawMsg})। নিশ্চিত করুন যে আপনার ৫ TB গুগল অ্যাকাউন্টে (${typeof authInput === 'object' && authInput?.oauthEmail ? authInput.oauthEmail : 'সংযুক্ত অ্যাকাউন্টে'}) এই ফোল্ডারটি রয়েছে। অথবা সহজ সমাধানের জন্য '✨ ৫ TB ড্রাইভে ১-ক্লিকে ফোল্ডার তৈরি করুন' বাটনে ক্লিক করুন।`;
      } else if (rawMsg.includes("Google Drive API has not been used") || rawMsg.includes("is disabled")) {
        errorMsg = `গুগল ক্লাউড প্রজেক্টে 'Google Drive API' বন্ধ (Disabled) রয়েছে। প্রথমবার ড্রাইভ ব্যবহার করার পূর্বে গুগলের এই সুইচটি চালু (Enable) করতে হবে:\n\n${rawMsg}`;
      }
      throw new Error(errorMsg);
    }
    return {
      success: true,
      folderId: data.id,
      folderName: data.name,
      canAddChildren: data.capabilities?.canAddChildren,
      message: `✅ সফল! ফোল্ডার '${data.name}' খুঁজে পাওয়া গেছে এবং ফাইল আপলোডের অনুমতি সক্রিয় আছে।`
    };
  }

  return { success: true, message: "✅ গুগল ড্রাইভে সফলভাবে কানেক্ট করা সম্ভব!" };
}

/**
 * Backs up all data of a single school tenant to Google Drive.
 * Supports both direct OAuth accessToken and Service Account credentials.
 */
export async function backupSchoolToDrive(schoolId, schoolName, folderInput, authInput) {
  // 1. Export school data using tenant manager
  const { exportTenantData } = await import('./tenantManager');
  const tenantData = await exportTenantData(schoolId);

  // 2. Format timestamped filename
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
  const fileName = `${schoolId}_backup_${dateStr}_${timeStr}.json`;

  // 3. Extract folder ID
  const folderId = extractDriveFolderId(folderInput);

  // 4. Authenticate - get valid token
  let token = '';
  if (typeof authInput === 'string') {
    token = authInput.trim();
  } else if (authInput?.accessToken) {
    token = authInput.accessToken.trim();
  } else if (authInput?.clientEmail && authInput?.privateKey) {
    token = await getGoogleOAuthToken(authInput.clientEmail, authInput.privateKey);
  } else {
    throw new Error("গুগল ড্রাইভ অথেনটিকেশন তথ্য পাওয়া যায়নি!");
  }

  // 5. Upload to Google Drive
  const uploadResult = await uploadJsonToDrive(token, folderId, fileName, tenantData);

  // 6. Record metadata in Firestore
  try {
    const { doc, updateDoc } = await import('firebase/firestore');
    const { db } = await import('../firebase/config');
    
    await updateDoc(doc(db, 'schools', schoolId), {
      lastBackupDate: new Date().toISOString(),
      lastBackupFileId: uploadResult.id,
      lastBackupFileUrl: uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.id}/view`,
      lastBackupSize: uploadResult.size || JSON.stringify(tenantData).length,
      lastBackupStatus: 'Success'
    });
  } catch (err) {
    console.warn("Could not save backup record to Firestore:", err);
  }

  return {
    success: true,
    fileId: uploadResult.id,
    fileName: uploadResult.name,
    fileUrl: uploadResult.webViewLink || `https://drive.google.com/file/d/${uploadResult.id}/view`,
    size: uploadResult.size || JSON.stringify(tenantData).length
  };
}

/**
 * Calculates next Date object for scheduled backup.
 */
export function calculateNextBackupDate(config) {
  if (!config || config.autoBackupEnabled === false) return null;
  const now = new Date();
  const timeStr = config.backupTime || '00:00';
  const [targetHour, targetMinute] = timeStr.split(':').map(val => parseInt(val, 10) || 0);

  if (config.backupFrequency === 'daily') {
    const next = new Date(now);
    next.setHours(targetHour, targetMinute, 0, 0);
    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  if (config.backupFrequency === 'weekly' || !config.backupFrequency) {
    const daysMap = {
      'Sunday': 0, 'Monday': 1, 'Tuesday': 2, 'Wednesday': 3,
      'Thursday': 4, 'Friday': 5, 'Saturday': 6
    };
    const targetDayIndex = daysMap[config.backupDay || 'Friday'] ?? 5;
    const currentDayIndex = now.getDay();
    
    let daysUntil = (targetDayIndex - currentDayIndex + 7) % 7;
    const next = new Date(now);
    next.setDate(next.getDate() + daysUntil);
    next.setHours(targetHour, targetMinute, 0, 0);

    if (next <= now) {
      next.setDate(next.getDate() + 7);
    }
    return next;
  }

  if (config.backupFrequency === 'biweekly') {
    const base = config.lastAutoBackupDate ? new Date(config.lastAutoBackupDate) : now;
    const next = new Date(base);
    next.setDate(next.getDate() + 14);
    next.setHours(targetHour, targetMinute, 0, 0);
    if (next <= now) {
      next.setDate(now.getDate() + 1);
    }
    return next;
  }

  if (config.backupFrequency === 'monthly') {
    const next = new Date(now);
    next.setMonth(next.getMonth() + 1);
    next.setDate(1);
    next.setHours(targetHour, targetMinute, 0, 0);
    return next;
  }

  return null;
}

/**
 * Returns human-readable Bengali text for the schedule.
 */
export function formatBackupScheduleText(config) {
  if (!config || config.autoBackupEnabled === false) {
    return 'স্বয়ংক্রিয় ব্যাকআপ বন্ধ রয়েছে';
  }
  const dayNamesBn = {
    'Friday': 'শুক্রবার',
    'Saturday': 'শনিবার',
    'Sunday': 'রবিবার',
    'Monday': 'সোমবার',
    'Tuesday': 'মঙ্গলবার',
    'Wednesday': 'বুধবার',
    'Thursday': 'বৃহস্পতিবার'
  };
  const timeStr = config.backupTime || '00:00';
  let [h, m] = timeStr.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const timeFormatted = `${h}:${m < 10 ? '0' + m : m} ${ampm}`;

  if (config.backupFrequency === 'daily') {
    return `প্রতিদিন ${timeFormatted}`;
  }
  if (config.backupFrequency === 'weekly' || !config.backupFrequency) {
    const dayName = dayNamesBn[config.backupDay || 'Friday'] || 'শুক্রবার';
    return `প্রতি ${dayName} রাত ${timeFormatted}`;
  }
  if (config.backupFrequency === 'biweekly') {
    return `প্রতি ১৫ দিনে ১ বার (রাত ${timeFormatted})`;
  }
  if (config.backupFrequency === 'monthly') {
    return `প্রতি মাসের ১ তারিখ (রাত ${timeFormatted})`;
  }
  return 'শিডিউল সক্রিয়';
}

/**
 * Returns formatted Bengali text for next scheduled backup.
 */
export function getNextBackupDisplayText(config) {
  const next = calculateNextBackupDate(config);
  if (!next) return 'নির্ধারিত নেই';

  const dayNamesBn = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const dayName = dayNamesBn[next.getDay()];
  
  const dateFormatted = next.toLocaleDateString('bn-BD', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const timeFormatted = next.toLocaleTimeString('bn-BD', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });

  const diffMs = next.getTime() - Date.now();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const diffText = diffDays > 0 ? ` (আর ${diffDays} দিন পর)` : ' (আজকেই)';

  return `${dayName}, ${dateFormatted} ${timeFormatted}${diffText}`;
}
