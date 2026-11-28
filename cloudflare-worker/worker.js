/**
 * ==============================================================================
 * MAHIN ERP - UNIFIED MULTI-TENANT GATEWAY WORKER (Cloudflare Worker)
 * ==============================================================================
 * Handles SMS & Payment Gateways for all school tenants (MahinERP-1, 2, 4 & all schools).
 * 
 * SMS Gateways Supported:
 *  1. Greenweb (greenweb.com.bd)
 *  2. BulkSMSBD (bulksmsbd.net)
 *  3. MimSMS (mimsms.com) / Generic Gateway
 * 
 * Payment Gateways Supported:
 *  1. bKash (Tokenized PGW Checkout)
 *  2. SSLCOMMERZ (v4 Hosted Checkout)
 *  3. Shurjopay (SPG v2.0)
 * ==============================================================================
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-School-Id',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json;charset=UTF-8',
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    // 1. Handle CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '');

    try {
      // ------------------------------------------------------------------------
      // ROOT HEALTH CHECK
      // ------------------------------------------------------------------------
      if (pathname === '' || pathname === '/') {
        return jsonResponse({
          status: 'online',
          service: 'Mahin ERP Unified SMS & Payment Gateway Worker',
          version: '2.0.0',
          endpoints: [
            '/api/sms/send',
            '/api/sms/balance',
            '/api/payment/bkash/create',
            '/api/payment/bkash/execute',
            '/api/payment/sslcommerz/init',
            '/api/payment/sslcommerz/validate',
            '/api/payment/shurjopay/init',
            '/api/payment/shurjopay/verify',
          ],
        });
      }

      // ------------------------------------------------------------------------
      // SMS GATEWAY DISPATCHER
      // ------------------------------------------------------------------------
      if (pathname === '/api/sms/send' && request.method === 'POST') {
        const body = await request.json();
        return await handleSmsSend(body);
      }

      if (pathname === '/api/sms/balance' && request.method === 'POST') {
        const body = await request.json();
        return await handleSmsBalance(body);
      }

      // ------------------------------------------------------------------------
      // PAYMENT: BKASH
      // ------------------------------------------------------------------------
      if (pathname === '/api/payment/bkash/create' && request.method === 'POST') {
        const body = await request.json();
        return await handleBkashCreate(body);
      }

      if (pathname === '/api/payment/bkash/execute' && request.method === 'POST') {
        const body = await request.json();
        return await handleBkashExecute(body);
      }

      // ------------------------------------------------------------------------
      // PAYMENT: SSLCOMMERZ
      // ------------------------------------------------------------------------
      if (pathname === '/api/payment/sslcommerz/init' && request.method === 'POST') {
        const body = await request.json();
        return await handleSslcommerzInit(body);
      }

      if (pathname === '/api/payment/sslcommerz/validate' && request.method === 'POST') {
        const body = await request.json();
        return await handleSslcommerzValidate(body);
      }

      // ------------------------------------------------------------------------
      // PAYMENT: SHURJOPAY
      // ------------------------------------------------------------------------
      if (pathname === '/api/payment/shurjopay/init' && request.method === 'POST') {
        const body = await request.json();
        return await handleShurjopayInit(body);
      }

      if (pathname === '/api/payment/shurjopay/verify' && request.method === 'POST') {
        const body = await request.json();
        return await handleShurjopayVerify(body);
      }

      return jsonResponse({ error: 'Endpoint not found' }, 404);
    } catch (err) {
      console.error('Worker General Error:', err);
      return jsonResponse({ success: false, error: err.message || 'Internal Gateway Error' }, 500);
    }
  },
};

// ==============================================================================
// 1. SMS GATEWAYS (Greenweb, BulkSMSBD, MimSMS, Generic)
// ==============================================================================
async function handleSmsSend(body) {
  const { provider = 'bulksmsbd', apiKey, senderId, to, message, smsApiUrl } = body;

  if (!to || !message) {
    return jsonResponse({ success: false, error: 'Recipient phone (to) and message are required' }, 400);
  }

  // Sanitize BD phone number (e.g. 01700000000 or 8801700000000)
  let cleanNumber = to.replace(/[^0-9]/g, '');
  if (cleanNumber.startsWith('880')) {
    cleanNumber = cleanNumber.substring(2); // standard 11 digits 01...
  }

  // 1. GREENWEB (greenweb.com.bd)
  if (provider.toLowerCase() === 'greenweb') {
    if (!apiKey) return jsonResponse({ success: false, error: 'Greenweb token (apiKey) is required' }, 400);

    const formData = new URLSearchParams();
    formData.append('token', apiKey);
    formData.append('to', cleanNumber);
    formData.append('message', message);

    const res = await fetch('https://api.greenweb.com.bd/api.php', {
      method: 'POST',
      body: formData,
    });
    const text = await res.text();
    const isSuccess = !text.toLowerCase().includes('error') && 
                      !text.toLowerCase().includes('invalid') && 
                      (text.startsWith('Ok:') || text.toLowerCase().includes('ok') && !text.toLowerCase().includes('token') || text.toLowerCase().includes('success'));

    return jsonResponse({
      success: isSuccess,
      provider: 'Greenweb',
      rawResponse: text,
      message: isSuccess ? 'SMS Sent Successfully' : text,
    });
  }

  // 2. BULKSMSBD (bulksmsbd.net)
  if (provider.toLowerCase() === 'bulksmsbd') {
    if (!apiKey) return jsonResponse({ success: false, error: 'BulkSMSBD api_key is required' }, 400);

    const targetUrl = new URL(smsApiUrl || 'http://bulksmsbd.net/api/smsapi');
    targetUrl.protocol = 'https:'; // Enforce HTTPS
    targetUrl.searchParams.append('api_key', apiKey);
    targetUrl.searchParams.append('type', 'text');
    targetUrl.searchParams.append('number', cleanNumber);
    if (senderId) targetUrl.searchParams.append('senderid', senderId);
    targetUrl.searchParams.append('message', message);

    const res = await fetch(targetUrl.toString());
    const data = await res.json().catch(async () => ({ raw: await res.text() }));

    const isSuccess = data?.response_code === 202 || data?.response_code === '202' || data?.status === 'success';
    return jsonResponse({
      success: isSuccess,
      provider: 'BulkSMSBD',
      rawResponse: data,
      message: data?.success_message || (isSuccess ? 'SMS Sent' : 'Failed to send SMS'),
    });
  }

  // 3. MIMSMS (mimsms.com)
  if (provider.toLowerCase() === 'mimsms') {
    if (!apiKey) return jsonResponse({ success: false, error: 'MimSMS ApiKey is required' }, 400);

    const payload = {
      ApiKey: apiKey,
      SenderId: senderId || 'Non-Masking',
      MobileNumber: cleanNumber.startsWith('880') ? cleanNumber : `88${cleanNumber}`,
      Message: message,
    };

    const res = await fetch('https://api.mimsms.com/api/SmsSending/Send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(async () => ({ raw: await res.text() }));
    const isSuccess = data?.StatusCode === '200' || data?.Status === 'Success' || data?.statusCode === 200;

    return jsonResponse({
      success: isSuccess,
      provider: 'MimSMS',
      rawResponse: data,
      message: data?.Message || (isSuccess ? 'SMS Sent' : 'Failed'),
    });
  }

  // 4. GENERIC HTTP GET/POST GATEWAY
  if (smsApiUrl) {
    const targetUrl = new URL(smsApiUrl);
    targetUrl.searchParams.append('apiKey', apiKey || '');
    if (senderId) targetUrl.searchParams.append('senderId', senderId);
    targetUrl.searchParams.append('mobile', cleanNumber);
    targetUrl.searchParams.append('message', message);

    const res = await fetch(targetUrl.toString());
    const text = await res.text();
    return jsonResponse({
      success: res.ok,
      provider: 'Generic',
      rawResponse: text,
      message: res.ok ? 'SMS request dispatched' : 'Gateway HTTP Error',
    });
  }

  return jsonResponse({ success: false, error: `Unknown SMS provider: ${provider}` }, 400);
}

async function handleSmsBalance(body) {
  const { provider = 'bulksmsbd', apiKey } = body;
  if (!apiKey) return jsonResponse({ success: false, error: 'API Key is required' }, 400);

  if (provider.toLowerCase() === 'greenweb') {
    const res = await fetch(`https://api.greenweb.com.bd/grebSMS/service.php?balance=true&token=${apiKey}`);
    const text = await res.text();
    return jsonResponse({ success: true, provider: 'Greenweb', balance: text.trim() });
  }

  if (provider.toLowerCase() === 'bulksmsbd') {
    const res = await fetch(`https://bulksmsbd.net/api/getBalanceApi?api_key=${apiKey}`);
    const data = await res.json().catch(() => null);
    return jsonResponse({ success: true, provider: 'BulkSMSBD', balance: data?.balance || 'N/A', raw: data });
  }

  return jsonResponse({ success: false, error: 'Balance query not supported for this provider' }, 400);
}

// ==============================================================================
// 2. PAYMENT: BKASH TOKENIZED CHECKOUT
// ==============================================================================
async function handleBkashCreate(body) {
  const { appKey, appSecret, username, password, amount, invoiceNumber, callbackURL, isSandbox = false } = body;

  if (!appKey || !appSecret || !username || !password || !amount) {
    return jsonResponse({ success: false, error: 'Missing bKash merchant credentials or amount' }, 400);
  }

  const baseUrl = isSandbox 
    ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
    : 'https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout';

  // 1. Grant Token
  const tokenRes = await fetch(`${baseUrl}/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      username,
      password,
    },
    body: JSON.stringify({ app_key: appKey, app_secret: appSecret }),
  });
  const tokenData = await tokenRes.json();

  if (!tokenData.id_token) {
    return jsonResponse({ success: false, error: 'Failed to authenticate with bKash', details: tokenData }, 401);
  }

  const idToken = tokenData.id_token;

  // 2. Create Payment
  const createRes = await fetch(`${baseUrl}/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: idToken,
      'x-app-key': appKey,
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: invoiceNumber || 'ERP-FEE',
      callbackURL: callbackURL || 'https://mahinerp-school.pages.dev/dashboard/invoices',
      amount: String(amount),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: invoiceNumber || `INV-${Date.now()}`,
    }),
  });
  const createData = await createRes.json();

  if (createData.statusCode === '0000' && createData.bkashURL) {
    return jsonResponse({
      success: true,
      paymentID: createData.paymentID,
      bkashURL: createData.bkashURL,
      idToken,
    });
  }

  return jsonResponse({ success: false, error: createData.statusMessage || 'bKash Create Payment Failed', details: createData }, 400);
}

async function handleBkashExecute(body) {
  const { appKey, idToken, paymentID, isSandbox = false } = body;

  if (!appKey || !idToken || !paymentID) {
    return jsonResponse({ success: false, error: 'Missing appKey, idToken, or paymentID' }, 400);
  }

  const baseUrl = isSandbox 
    ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
    : 'https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout';

  const res = await fetch(`${baseUrl}/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: idToken,
      'x-app-key': appKey,
    },
    body: JSON.stringify({ paymentID }),
  });
  const data = await res.json();

  const isSuccess = data.statusCode === '0000' && data.transactionStatus === 'Completed';
  return jsonResponse({
    success: isSuccess,
    trxID: data.trxID,
    amount: data.amount,
    customerMsisdn: data.customerMsisdn,
    paymentID: data.paymentID,
    rawResponse: data,
  });
}

// ==============================================================================
// 3. PAYMENT: SSLCOMMERZ
// ==============================================================================
async function handleSslcommerzInit(body) {
  const {
    storeId,
    storePassword,
    amount,
    tranId,
    successUrl,
    failUrl,
    cancelUrl,
    customerName = 'Student Parent',
    customerPhone = '01700000000',
    isSandbox = false,
  } = body;

  if (!storeId || !storePassword || !amount || !tranId) {
    return jsonResponse({ success: false, error: 'Missing storeId, storePassword, amount, or tranId' }, 400);
  }

  const apiUrl = isSandbox
    ? 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php'
    : 'https://securepay.sslcommerz.com/gwprocess/v4/api.php';

  const params = new URLSearchParams();
  params.append('store_id', storeId);
  params.append('store_passwd', storePassword);
  params.append('total_amount', String(amount));
  params.append('currency', 'BDT');
  params.append('tran_id', tranId);
  params.append('success_url', successUrl);
  params.append('fail_url', failUrl);
  params.append('cancel_url', cancelUrl);
  params.append('ipn_url', successUrl);
  params.append('cus_name', customerName);
  params.append('cus_email', 'parent@school.com');
  params.append('cus_add1', 'Dhaka');
  params.append('cus_city', 'Dhaka');
  params.append('cus_country', 'Bangladesh');
  params.append('cus_phone', customerPhone);
  params.append('shipping_method', 'NO');
  params.append('product_name', 'School Fee Payment');
  params.append('product_category', 'Education');
  params.append('product_profile', 'non-physical-goods');

  const res = await fetch(apiUrl, {
    method: 'POST',
    body: params,
  });
  const data = await res.json().catch(async () => ({ raw: await res.text() }));

  if (data.status === 'SUCCESS' && data.GatewayPageURL) {
    return jsonResponse({
      success: true,
      gatewayUrl: data.GatewayPageURL,
      sessionKey: data.sessionkey,
    });
  }

  return jsonResponse({ success: false, error: data.failedreason || 'SSLCommerz Session Init Failed', details: data }, 400);
}

async function handleSslcommerzValidate(body) {
  const { storeId, storePassword, valId, isSandbox = false } = body;

  if (!storeId || !storePassword || !valId) {
    return jsonResponse({ success: false, error: 'Missing storeId, storePassword, or valId' }, 400);
  }

  const apiUrl = isSandbox
    ? 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php'
    : 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

  const queryUrl = `${apiUrl}?val_id=${valId}&store_id=${storeId}&store_passwd=${storePassword}&v=1&format=json`;
  const res = await fetch(queryUrl);
  const data = await res.json();

  const isSuccess = data.status === 'VALID' || data.status === 'VALIDATED';
  return jsonResponse({
    success: isSuccess,
    tranId: data.tran_id,
    valId: data.val_id,
    amount: data.amount,
    bankTranId: data.bank_tran_id,
    cardType: data.card_type,
    rawResponse: data,
  });
}

// ==============================================================================
// 4. PAYMENT: SHURJOPAY (SPG v2.0)
// ==============================================================================
async function handleShurjopayInit(body) {
  const {
    username,
    password,
    amount,
    orderId,
    customerName = 'Student Parent',
    customerPhone = '01700000000',
    returnUrl,
    cancelUrl,
    isSandbox = false,
  } = body;

  if (!username || !password || !amount || !orderId) {
    return jsonResponse({ success: false, error: 'Missing shurjopay credentials, amount, or orderId' }, 400);
  }

  const baseUrl = isSandbox 
    ? 'https://sandbox.shurjopayment.com/api' 
    : 'https://engine.shurjopayment.com/api';

  // 1. Get Token
  const tokenRes = await fetch(`${baseUrl}/get_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const tokenData = await tokenRes.json();

  if (!tokenData.token) {
    return jsonResponse({ success: false, error: 'Failed to authenticate with Shurjopay', details: tokenData }, 401);
  }

  const token = tokenData.token;
  const storeId = tokenData.store_id;

  // 2. Secret Pay (Initiate Payment)
  const payRes = await fetch(`${baseUrl}/secret-pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      prefix: 'SP',
      token,
      return_url: returnUrl || 'https://mahinerp-school.pages.dev/dashboard/invoices',
      cancel_url: cancelUrl || 'https://mahinerp-school.pages.dev/dashboard/invoices',
      store_id: storeId,
      amount: String(amount),
      order_id: orderId,
      currency: 'BDT',
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_address: 'Dhaka',
      customer_city: 'Dhaka',
      client_ip: '127.0.0.1',
    }),
  });
  const payData = await payRes.json();

  if (payData.checkout_url) {
    return jsonResponse({
      success: true,
      checkoutUrl: payData.checkout_url,
      spOrderId: payData.sp_order_id,
      token,
    });
  }

  return jsonResponse({ success: false, error: payData.message || 'Shurjopay Init Failed', details: payData }, 400);
}

async function handleShurjopayVerify(body) {
  const { orderId, token, isSandbox = false } = body;

  if (!orderId || !token) {
    return jsonResponse({ success: false, error: 'Missing orderId or token' }, 400);
  }

  const baseUrl = isSandbox 
    ? 'https://sandbox.shurjopayment.com/api' 
    : 'https://engine.shurjopayment.com/api';

  const res = await fetch(`${baseUrl}/verification`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ order_id: orderId }),
  });
  const data = await res.json();

  const item = Array.isArray(data) ? data[0] : data;
  const isSuccess = item?.sp_code === '1000' || item?.sp_massage === 'Success';

  return jsonResponse({
    success: isSuccess,
    spCode: item?.sp_code,
    bankTrxId: item?.bank_trx_id,
    amount: item?.amount,
    orderId: item?.order_id,
    rawResponse: data,
  });
}
