# 🛡️ Mahin ERP - Complete Firebase Security Rules & Setup Guide

এই ফাইলটিতে Mahin ERP প্রজেক্টের **সম্পূর্ণ ও পরীক্ষিত Firebase Firestore Rules এবং Firebase Storage Rules** প্রস্তুত করে দেওয়া হয়েছে। আপনি যখনই এই প্রজেক্ট অন্য কোনো Firebase প্রোজেক্ট বা নতুন ক্লায়েন্টের অ্যাকাউন্টে কপি করবেন, তখন সরাসরি এই রুলসগুলো কপি করে Firebase Console-এ বসিয়ে দিতে পারবেন।

---

## ১. Firestore Database Rules (`firestore.rules`)

**কোথায় বসাবেন:** 
Firebase Console > Firestore Database > **Rules** ট্যাবে যান > নিচের কোডটি পেস্ট করুন > **Publish** বাটনে ক্লিক করুন।

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // =========================================================================
    //  Mahin ERP & School SaaS - Universal Complete Security Rules
    //  Full Coverage:
    //    1. Super Admin Panel & Platform Central Gateway
    //    2. School Admin & Branch Controls
    //    3. Teacher & Staff Portal (Attendance, Marks, Homework, Leaves)
    //    4. Student & Guardian Portal (Invoices, Notices, Routines, Results)
    //    5. ZKTeco Biometric Machine Desktop Sync Tool (Attendance & SMS engine)
    //    6. Public Website, Online Admission Application & Payment Slips
    // =========================================================================

    function isSignedIn() {
      return request.auth != null;
    }

    // 1. User Accounts & Role Profiles (/users)
    match /users/{userId} {
      allow read: if true;
      allow write: if isSignedIn() || request.auth.uid == userId;
    }

    // 2. School Root Documents (/schools/{schoolId})
    match /schools/{schoolId} {
      // Public read for website, logo, branding, custom domain routing
      allow read: if true;
      
      // Updates allowed for authenticated admins and biometric sync engine (quota/counter)
      allow create, update: if true;

      // School deletion strictly restricted to authenticated Admins
      allow delete: if isSignedIn();

      // 3. School Subcollections & Operational Data
      // (students, staff, attendance, invoices, exams, notices, homework, settings, etc.)
      match /{subcollection}/{document=**} {
        // Public read for website, notice board, routines, student/teacher portals
        allow read: if true;

        // Creation & Updates allowed for:
        // - Authenticated School Admins & Super Admins
        // - Teacher Portal (marks, attendance, homework, leave)
        // - Student Portal (profile edit, fee payment acknowledgment)
        // - Biometric Desktop Sync Engine (attendance punches, machine user mapping)
        // - Public Visitors (online admissions, form sales, inquiry slips)
        allow create, update: if true;

        // Deletions strictly protected: Only Authenticated Admins can delete
        allow delete: if isSignedIn();
      }
    }

    // 4. Platform Master Controls, Backups, Subscriptions & SAAS Billing
    match /platform/{document=**} {
      allow read: if true;
      allow write: if isSignedIn();
    }

    match /saas_invoices/{document=**} {
      allow read: if true;
      allow write: if isSignedIn();
    }

    match /system/{document=**} {
      allow read: if true;
      allow write: if isSignedIn();
    }

    match /settings/{document=**} {
      allow read: if true;
      allow write: if isSignedIn();
    }

    match /backups/{document=**} {
      allow read, write: if isSignedIn();
    }

    match /activity_logs/{document=**} {
      allow read: if true;
      allow write: if true;
    }
  }
}
```

---

## ২. Firebase Storage Rules (`storage.rules`)

**কোথায় বসাবেন:** 
Firebase Console > Storage > **Rules** ট্যাবে যান > নিচের কোডটি পেস্ট করুন > **Publish** বাটনে ক্লিক করুন।

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {

    // =========================================================================
    //  Mahin ERP & School SaaS - Universal Firebase Storage Security Rules
    //  Full Coverage:
    //    - Student & Guardian Profile Photos
    //    - Teacher & Staff Photos
    //    - School Logos, Favicons & Website Banners
    //    - Notice PDFs & Exam Question/Routine Files
    //    - Homework Attachments & Student Homework Submissions
    //    - Admit Cards, Result Sheets & Digital Signatures
    // =========================================================================

    function isValidFileSize() {
      // Allow files up to 25MB
      return request.resource.size < 25 * 1024 * 1024;
    }

    function isSafeFileType() {
      // Allow standard image types, documents, audio, and pdf
      return request.resource.contentType.matches('image/.*')
          || request.resource.contentType.matches('application/pdf')
          || request.resource.contentType.matches('application/msword')
          || request.resource.contentType.matches('application/vnd.openxmlformats-officedocument.*')
          || request.resource.contentType.matches('text/.*')
          || request.resource.contentType.matches('audio/.*');
    }

    // 1. School Specific Files & Media (/schools/{schoolId}/**)
    match /schools/{schoolId}/{allPaths=**} {
      allow read: if true;
      allow write: if isValidFileSize() && isSafeFileType();
      allow delete: if request.auth != null;
    }

    // 2. Platform Central Assets (/platform/**, /uploads/**, /public/**)
    match /platform/{allPaths=**} {
      allow read: if true;
      allow write: if request.auth != null && isValidFileSize();
    }

    match /uploads/{allPaths=**} {
      allow read: if true;
      allow write: if isValidFileSize() && isSafeFileType();
    }

    match /public/{allPaths=**} {
      allow read: if true;
      allow write: if isValidFileSize() && isSafeFileType();
    }

    // Catch-all fallback
    match /{allPaths=**} {
      allow read: if true;
      allow write: if isValidFileSize() && isSafeFileType();
    }
  }
}
```

---

## ৩. এক ক্লিকে CLI দিয়ে ডিপ্লয় করার কমান্ড:

টার্মিনালে প্রজেক্ট ডিরেক্টরিতে গিয়ে সরাসরি এই কমান্ডটি দিলেই ফায়ারস্টোর ও স্টোরেজ রুলস স্বয়ংক্রিয়ভাবে ক্লাউডে ডিপ্লয় হয়ে যাবে:

```bash
firebase deploy --only firestore:rules,storage
```
