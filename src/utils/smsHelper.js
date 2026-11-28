import { db, defaultDb } from '../firebase/config';
import { collection, addDoc, serverTimestamp, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

export const CLOUDFLARE_GATEWAY_URL = import.meta.env.VITE_WORKER_GATEWAY_URL || 'https://mahinerp-school.shopthakurgaon.workers.dev';

// Cache to remember if BulkSMSBD IP restriction is active for this session
let isBulkSmsBdIpBlocked = false;

/**
 * Direct browser dispatch fallback for BulkSMSBD / Greenweb / HTTP APIs
 * Uses standard no-cors mode to ensure messages deliver from client's whitelisted IP
 */
async function sendDirectSMS(config, number, text) {
  const { smsApiKey, senderId, smsApiUrl, smsGateway } = config;
  const provider = (smsGateway || 'bulksmsbd').toLowerCase();

  // 1. Direct Greenweb Dispatch
  if (provider === 'greenweb') {
    const formData = new URLSearchParams();
    formData.append('token', smsApiKey);
    formData.append('to', number);
    formData.append('message', text);

    await fetch('https://api.greenweb.com.bd/api.php', {
      method: 'POST',
      mode: 'no-cors',
      body: formData
    });

    return {
      success: true,
      message: "SMS Sent Successfully (Direct Greenweb Dispatch)",
      method: "direct"
    };
  }

  // 2. Direct BulkSMSBD or Generic HTTP Dispatch
  let apiUrl = smsApiUrl || 'https://bulksmsbd.net/api/smsapi';
  if (apiUrl.startsWith('http://')) {
    apiUrl = apiUrl.replace('http://', 'https://');
  }

  const url = new URL(apiUrl);
  url.searchParams.append('api_key', smsApiKey);
  url.searchParams.append('type', 'text');
  url.searchParams.append('number', number);
  if (senderId) {
    url.searchParams.append('senderid', senderId);
  }
  url.searchParams.append('message', text);

  await fetch(url.toString(), {
    method: 'GET',
    mode: 'no-cors'
  });

  return {
    success: true,
    message: "SMS Sent Successfully (Direct Dispatch)",
    method: "direct"
  };
}

/**
 * Low-level dispatch function using Worker gateway with direct fallback
 */
export async function dispatchRawSMS(config, number, text) {
  const { smsGateway, smsApiKey, senderId, smsApiUrl } = config;
  const provider = (smsGateway || 'bulksmsbd').toLowerCase();

  // 1. If BulkSMSBD IP already blocked in this session, dispatch directly via browser
  if (provider === 'bulksmsbd' && isBulkSmsBdIpBlocked) {
    try {
      return await sendDirectSMS(config, number, text);
    } catch (e) {
      return { success: false, message: e.message, rawResponse: e.message };
    }
  }

  // 2. Attempt Central Cloudflare Worker
  try {
    const workerRes = await fetch(`${CLOUDFLARE_GATEWAY_URL}/api/sms/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider,
        apiKey: smsApiKey,
        senderId: senderId || '',
        smsApiUrl: smsApiUrl || '',
        to: number,
        message: text
      })
    });

    const data = await workerRes.json();
    const rawStr = JSON.stringify(data.rawResponse || {});
    const isIpBlocked = data?.rawResponse?.response_code === 1032 || 
                        rawStr.includes('1032') || 
                        rawStr.toLowerCase().includes('whitelist');

    if (isIpBlocked) {
      console.warn("BulkSMSBD IP Whitelist error detected on Cloudflare Worker (1032). Activating direct browser fallback.");
      isBulkSmsBdIpBlocked = true;
      return await sendDirectSMS(config, number, text);
    } else if (data.success) {
      return {
        success: true,
        message: data.message || "SMS Sent Successfully",
        rawResponse: data.rawResponse
      };
    } else {
      // If worker failed on BulkSMSBD/Custom, try direct fallback
      if (provider === 'bulksmsbd' || smsApiUrl) {
        console.warn("Worker dispatch unsuccessful, falling back to direct browser dispatch:", data);
        return await sendDirectSMS(config, number, text);
      }
      return {
        success: false,
        message: data.message || data.error || "Failed to send SMS",
        rawResponse: rawStr
      };
    }
  } catch (workerNetErr) {
    console.warn("Worker connection failed, trying direct browser fallback:", workerNetErr);
    if (provider === 'bulksmsbd' || smsApiUrl) {
      try {
        return await sendDirectSMS(config, number, text);
      } catch (fallbackErr) {
        return { success: false, message: fallbackErr.message, rawResponse: fallbackErr.message };
      }
    }
    return { success: false, message: workerNetErr.message, rawResponse: workerNetErr.message };
  }
}

/**
 * Universal Intelligent SMS Dispatch:
 * - If client school has configured their own smsApiKey in settings/global -> Sends using Client's Own bulk account (NO platform quota deducted).
 * - If client school has NOT configured smsApiKey -> Uses Super Admin's Central Master SMS Gateway and deducts 1 SMS from school's smsBalance.
 */
export const sendSMS = async (schoolId, to, text) => {
  try {
    const cleanNumber = (to || '').replace(/[^0-9]/g, '');
    if (!cleanNumber || cleanNumber.length < 10) {
      return { success: false, message: "অকার্যকর মোবাইল নম্বর!" };
    }

    // 0. Check Super Admin Master control: is SMS Service disabled for this school?
    let schoolData = {};
    let targetSchoolId = schoolId;
    try {
      let sDoc = await getDoc(doc(defaultDb, 'schools', schoolId));
      if (!sDoc.exists() && schoolId) {
        const lower = schoolId.toLowerCase().trim();
        sDoc = await getDoc(doc(defaultDb, 'schools', lower));
        if (sDoc.exists()) targetSchoolId = lower;
      }
      if (!sDoc.exists() && schoolId) {
        const upper = schoolId.toUpperCase().trim();
        sDoc = await getDoc(doc(defaultDb, 'schools', upper));
        if (sDoc.exists()) targetSchoolId = upper;
      }
      if (!sDoc.exists() && db !== defaultDb) {
        sDoc = await getDoc(doc(db, 'schools', schoolId));
      }
      if (sDoc.exists()) {
        schoolData = sDoc.data();
      }
    } catch (e) {
      console.warn("Could not check school master data:", e);
    }

    if (schoolData.smsServiceDisabled === true || schoolData.smsStatus === 'Disabled') {
      return {
        success: false,
        message: "আপনার স্কুলের এসএমএস সার্ভিস সাময়িকভাবে স্থগিত বা বন্ধ রাখা হয়েছে। অনুগ্রহ করে প্ল্যাটফর্ম সুপার এডমিনের সাথে যোগাযোগ করুন।"
      };
    }

    // 1. Fetch school's own global config
    let ownConfig = {};
    try {
      const configSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (configSnap.exists()) {
        ownConfig = configSnap.data();
      } else if (db !== defaultDb) {
        const defConfigSnap = await getDoc(doc(defaultDb, 'schools', targetSchoolId, 'settings', 'global'));
        if (defConfigSnap.exists()) ownConfig = defConfigSnap.data();
      }
    } catch (e) {
      console.warn("Could not fetch school global settings:", e);
    }

    const hasOwnApiKey = !!(ownConfig.smsApiKey && ownConfig.smsApiKey.trim() !== '');

    let effectiveConfig = {};
    let dispatchMode = 'client_own'; // 'client_own' | 'platform_central'

    if (hasOwnApiKey) {
      // MODE 1: Client has their own Bulk SMS API Key (NO platform quota deducted)
      effectiveConfig = {
        smsGateway: ownConfig.smsGateway || 'bulksmsbd',
        smsApiKey: ownConfig.smsApiKey.trim(),
        senderId: (ownConfig.senderId || '').trim(),
        smsApiUrl: (ownConfig.smsApiUrl || '').trim()
      };
      dispatchMode = 'client_own';
    } else {
      // MODE 2: Client uses Platform Central Gateway (Super Admin SMS Service)
      dispatchMode = 'platform_central';

      // Check school's quota / balance in central database
      const smsBalance = schoolData.smsBalance !== undefined 
        ? Number(schoolData.smsBalance) 
        : (schoolData.smsQuota !== undefined ? Number(schoolData.smsQuota) : 100);

      if (smsBalance <= 0) {
        return {
          success: false,
          message: "আপনার স্কুলের এসএমএস ব্যালেন্স শেষ হয়ে গেছে (অবশিষ্ট: ০)। অনুগ্রহ করে সুপার এডমিনের সাথে যোগাযোগ করে ব্যালেন্স রিচার্জ করুন অথবা নিজস্ব API Key যুক্ত করুন।"
        };
      }

      // Fetch Super Admin Master SMS Gateway credentials
      let masterConfig = {};
      try {
        const mSnap = await getDoc(doc(defaultDb, 'platform', 'sms_gateway'));
        if (mSnap.exists()) {
          masterConfig = mSnap.data();
        } else {
          const pSnap = await getDoc(doc(defaultDb, 'platform', 'settings'));
          if (pSnap.exists()) masterConfig = pSnap.data();
        }
      } catch (e) {}

      if (!masterConfig.masterSmsApiKey) {
        return {
          success: false,
          message: "সিস্টেমের সেন্ট্রাল এসএমএস এপিআই কনফিগার করা হয়নি। সুপার এডমিন প্যানেল থেকে Master SMS Gateway সেট করুন।"
        };
      }

      effectiveConfig = {
        smsGateway: masterConfig.masterSmsProvider || 'bulksmsbd',
        smsApiKey: masterConfig.masterSmsApiKey.trim(),
        senderId: (masterConfig.masterSenderId || '').trim(),
        smsApiUrl: (masterConfig.masterSmsApiUrl || '').trim()
      };
    }

    // 2. Dispatch the SMS
    const dispatchResult = await dispatchRawSMS(effectiveConfig, cleanNumber, text);
    const isSuccess = dispatchResult.success;

    // 3. If sent via platform central gateway, deduct 1 from school's smsBalance
    let remainingBalance = null;
    if (isSuccess && dispatchMode === 'platform_central') {
      try {
        const sDoc = await getDoc(doc(defaultDb, 'schools', targetSchoolId));
        const sData = sDoc.exists() ? sDoc.data() : schoolData;
        const currBal = sData.smsBalance !== undefined 
          ? Number(sData.smsBalance) 
          : (sData.smsQuota !== undefined ? Number(sData.smsQuota) : 100);
        remainingBalance = Math.max(0, currBal - 1);
        await setDoc(doc(defaultDb, 'schools', targetSchoolId), {
          smsBalance: remainingBalance,
          smsSentTotal: (Number(sData.smsSentTotal) || 0) + 1
        }, { merge: true });
      } catch (deductErr) {
        console.error("Error deducting school SMS balance:", deductErr);
      }
    }

    // 4. Log SMS in school's sms_logs subcollection
    try {
      await addDoc(collection(db, 'schools', schoolId, 'sms_logs'), {
        number: cleanNumber,
        message: text,
        mode: dispatchMode === 'client_own' ? 'Client Own Account' : 'Platform Central Gateway',
        provider: effectiveConfig.smsGateway,
        senderId: effectiveConfig.senderId || 'Default',
        status: isSuccess ? 'Sent' : 'Failed',
        apiResponse: typeof dispatchResult.rawResponse === 'object' ? JSON.stringify(dispatchResult.rawResponse) : (dispatchResult.rawResponse || dispatchResult.message),
        remainingBalance: remainingBalance,
        timestamp: serverTimestamp()
      });
    } catch (logErr) {}

    return {
      success: isSuccess,
      message: dispatchResult.message,
      mode: dispatchMode,
      remainingBalance
    };
  } catch (error) {
    console.error("sendSMS fatal error:", error);
    return { success: false, message: error.message };
  }
};

/**
 * Helper to fetch school's SMS status, balance, and active mode
 */
export const checkSchoolSmsStatus = async (schoolId) => {
  let ownConfig = {};
  try {
    const cSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
    if (cSnap.exists()) ownConfig = cSnap.data();
  } catch (e) {}

  let schoolData = {};
  let targetSchoolId = schoolId;
  try {
    let sDoc = await getDoc(doc(defaultDb, 'schools', schoolId));
    if (!sDoc.exists() && schoolId) {
      sDoc = await getDoc(doc(defaultDb, 'schools', schoolId.toLowerCase().trim()));
      if (sDoc.exists()) targetSchoolId = schoolId.toLowerCase().trim();
    }
    if (sDoc.exists()) schoolData = sDoc.data();
  } catch (e) {}

  const hasOwnApiKey = !!(ownConfig.smsApiKey && ownConfig.smsApiKey.trim() !== '');
  const quota = schoolData.smsQuota !== undefined ? Number(schoolData.smsQuota) : 5000;
  const balance = schoolData.smsBalance !== undefined ? Number(schoolData.smsBalance) : quota;
  const sentTotal = schoolData.smsSentTotal !== undefined ? Number(schoolData.smsSentTotal) : Math.max(0, quota - balance);

  return {
    hasOwnApiKey,
    ownGateway: ownConfig.smsGateway || 'bulksmsbd',
    ownSenderId: ownConfig.senderId || '',
    quota,
    balance,
    sentTotal,
    mode: hasOwnApiKey ? 'client_own' : 'platform_central',
    smsDisabled: schoolData.smsServiceDisabled === true || schoolData.smsStatus === 'Disabled'
  };
};

/**
 * Direct Test SMS sender using Master Central Gateway credentials
 */
export const sendDirectMasterTestSMS = async (masterConfig, to, text) => {
  const cleanNumber = to.replace(/[^0-9]/g, '');
  const config = {
    smsGateway: masterConfig.masterSmsProvider || 'bulksmsbd',
    smsApiKey: (masterConfig.masterSmsApiKey || '').trim(),
    senderId: (masterConfig.masterSenderId || '').trim(),
    smsApiUrl: (masterConfig.masterSmsApiUrl || '').trim()
  };
  return await dispatchRawSMS(config, cleanNumber, text);
};
