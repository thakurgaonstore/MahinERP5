# MahinERP-3 - School Management System (Firebase + Cloudflare Pages)

Smart Multi-Tenant School Management & Student Portal ERP.

## 🚀 Features
- **Multi-Tenant SaaS Architecture**: Shared / Dedicated tenant support.
- **Admin & SuperAdmin Portal**: School configuration, branch management, fee structures, user roles.
- **Teacher & Student Portals**: Attendance, marks, homework, result report cards, admit cards, fee collection.
- **Unified Cloudflare Worker Gateway**: Centralized SMS (Greenweb, BulkSMSBD, MimSMS) & Online Payment processing (bKash, SSLCOMMERZ, Shurjopay).
- **PWA & Offline Ready**: Fast caching and offline support.

---

## 🛠 Cloudflare Pages Deployment Guide

### 1. Build Settings
- **Framework preset**: `Vite`
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Node.js Version**: `20` or higher

### 2. Environment Variables (.env / Cloudflare Pages Settings)
Add the following Environment Variables in Cloudflare Pages (`Settings > Environment variables`):

```env
VITE_FIREBASE_API_KEY=AIzaSyD138mnaXq6w6LOZn6CHqpIkGXtOvOnNHM
VITE_FIREBASE_AUTH_DOMAIN=mahinerp3.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=mahinerp3
VITE_FIREBASE_STORAGE_BUCKET=mahinerp3.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=814584481378
VITE_FIREBASE_APP_ID=1:814584481378:web:f040a5ec60e54821c6333b
VITE_WORKER_GATEWAY_URL=https://mahinerp-school.shopthakurgaon.workers.dev
```

### 3. SPA Routing
A `public/_redirects` file is included in this repository with:
```
/*    /index.html   200
```
This ensures React Router client-side routes resolve properly on Cloudflare Pages.
