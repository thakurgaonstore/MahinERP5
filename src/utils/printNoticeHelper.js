/**
 * Resolves standard Bangladeshi school notice badge title
 * e.g.
 * - 'সাধারণ' -> 'সাধারণ বিজ্ঞপ্তি'
 * - 'পরীক্ষা' -> 'পরীক্ষা সংক্রান্ত বিজ্ঞপ্তি'
 * - 'ছুটি' -> 'ছুটি সংক্রান্ত বিজ্ঞপ্তি'
 * - 'জরুরি' -> 'জরুরি বিজ্ঞপ্তি'
 * - 'ফি সংক্রান্ত' -> 'ফি সংক্রান্ত বিজ্ঞপ্তি'
 */
export function getNoticeBadgeTitle(category) {
  if (!category) return 'বিজ্ঞপ্তি';
  const cat = category.trim();

  // "সাধারণ" or "সাধারন" -> strictly "সাধারণ বিজ্ঞপ্তি"
  if (cat === 'সাধারণ' || cat === 'সাধারন' || cat === 'সাধারণ নোটিশ' || cat === 'সাধারন নোটিশ') {
    return 'সাধারণ বিজ্ঞপ্তি';
  }

  // "জরুরি" -> "জরুরি বিজ্ঞপ্তি"
  if (cat === 'জরুরি' || cat === 'জরুরি ঘোষণা' || cat === 'জরুরী') {
    return 'জরুরি বিজ্ঞপ্তি';
  }

  // If it already ends with or contains 'সংক্রান্ত', e.g. 'ফি সংক্রান্ত'
  if (cat.includes('সংক্রান্ত')) {
    const clean = cat.replace(/বিজ্ঞপ্তি|নোটিশ/g, '').trim();
    return `${clean} বিজ্ঞপ্তি`;
  }

  // For other categories like 'পরীক্ষা', 'ছুটি', 'ভর্তি'
  const clean = cat.replace(/বিজ্ঞপ্তি|নোটিশ/g, '').trim();
  return `${clean} সংক্রান্ত বিজ্ঞপ্তি`;
}

/**
 * Official School Notice Printer
 * Generates an isolated, beautiful official letterhead notice and triggers browser print
 * Prevents full-page leakage and multiple blank pages (fixing the 9-page bug)
 * 
 * @param {Object} params
 * @param {Object} params.notice - The notice object (title, content, date, createdAt, target, category, attachmentUrl, attachmentType)
 * @param {Object} params.schoolInfo - School information (nameBn, nameEn, logoUrl, eiin, schoolCode, address, phone, email)
 */
export function printOfficialNotice({ notice, schoolInfo = {} }) {
  if (!notice) return;

  const schoolNameBn = schoolInfo.nameBn || schoolInfo.schoolNameBn || 'বিদ্যালয়ের নোটিশ বোর্ড';
  const schoolNameEn = schoolInfo.nameEn || schoolInfo.schoolNameEn || '';
  const logoUrl = schoolInfo.logoUrl || schoolInfo.logo || '';
  const eiin = schoolInfo.eiin || '';
  const schoolCode = schoolInfo.schoolCode || '';
  const address = schoolInfo.address || schoolInfo.addressBn || '';
  const phone = schoolInfo.phone || '';
  const email = schoolInfo.email || '';

  // Safe Bangla date resolution
  let dateStr = '';
  if (notice.createdAt) {
    try {
      const d = typeof notice.createdAt === 'number' ? new Date(notice.createdAt) : notice.createdAt.toDate ? notice.createdAt.toDate() : new Date(notice.createdAt);
      dateStr = d.toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      dateStr = notice.date || 'তারিখ অপ্রাপ্য';
    }
  } else {
    dateStr = notice.date || new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  const recipientStr = notice.target === 'students' 
    ? 'সকল শিক্ষার্থী ও অভিভাবকবৃন্দ' 
    : notice.target === 'teachers' 
      ? 'সকল শিক্ষক-শিক্ষিকা ও কর্মচারী' 
      : 'সংশ্লিষ্ট সকলের অবগতির জন্য';

  const memoNo = notice.id 
    ? `স্মারক নং: নোবি/${notice.id.substring(0, 6).toUpperCase()}/${new Date().getFullYear()}` 
    : `স্মারক নং: বিজ্ঞপ্তি/${new Date().getFullYear()}`;

  const isImageAttachment = notice.attachmentUrl && (
    notice.attachmentType === 'image' || 
    (!notice.attachmentType && !notice.attachmentUrl.toLowerCase().includes('.pdf'))
  );

  const printWindow = window.open('', '_blank', 'width=900,height=960,menubar=no,toolbar=no,location=no,status=no');
  if (!printWindow) {
    alert('ব্রাউজারের পপ-আপ ব্লক করা আছে। অনুগ্রহ করে ব্রাউজার সেটিংসে পপ-আপ অ্যালাউ (Allow) করুন।');
    return;
  }

  const badgeText = getNoticeBadgeTitle(notice.category);

  const html = `
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="utf-8">
      <title>নোটিশ - ${notice.title || 'Official Notice'}</title>
      <style>
        @page {
          size: A4 portrait;
          margin: 14mm 16mm 14mm 16mm;
        }
        * {
          box-sizing: border-box;
        }
        body {
          font-family: 'SolaimanLipi', 'Kalpurush', 'Hind Siliguri', 'Nikosh', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          color: #0f172a;
          background: #ffffff;
          margin: 0;
          padding: 10px;
          line-height: 1.6;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .notice-container {
          border: 2px solid #0a2558;
          padding: 24px 28px;
          min-height: 940px;
          position: relative;
          background: #ffffff;
        }
        .letterhead {
          text-align: center;
          border-bottom: 2px solid #0a2558;
          padding-bottom: 14px;
          margin-bottom: 16px;
        }
        .school-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 16px;
          margin-bottom: 6px;
        }
        .school-logo {
          width: 72px;
          height: 72px;
          object-fit: cover;
          border-radius: 50%;
          border: 1px solid #cbd5e1;
        }
        .school-name-bn {
          font-size: 23pt;
          font-weight: 800;
          color: #0a2558;
          margin: 0;
          line-height: 1.2;
        }
        .school-name-en {
          font-size: 13pt;
          font-weight: 600;
          color: #475569;
          margin: 3px 0 0 0;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .school-meta {
          font-size: 10pt;
          color: #475569;
          margin-top: 6px;
          display: flex;
          justify-content: center;
          flex-wrap: wrap;
          gap: 12px;
        }
        .memo-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 11pt;
          color: #334155;
          margin-bottom: 14px;
          border-bottom: 1px dashed #cbd5e1;
          padding-bottom: 8px;
        }
        .badge-center {
          text-align: center;
          margin: 14px 0 18px 0;
        }
        .notice-badge {
          display: inline-block;
          font-size: 14pt;
          font-weight: 800;
          color: #0a2558;
          background: #f1f5f9;
          border: 1.5px solid #0a2558;
          padding: 3px 26px;
          border-radius: 4px;
          letter-spacing: 1px;
        }
        .recipient-line {
          font-size: 11.5pt;
          margin-bottom: 12px;
          color: #1e293b;
        }
        .notice-title {
          font-size: 16pt;
          font-weight: 700;
          color: #0f172a;
          margin: 14px 0 12px 0;
          text-decoration: underline;
          text-underline-offset: 4px;
        }
        .notice-content {
          font-size: 12.5pt;
          line-height: 1.8;
          color: #1e293b;
          white-space: pre-wrap;
          text-align: justify;
          margin-bottom: 20px;
        }
        .attachment-wrap {
          text-align: center;
          margin: 20px 0;
        }
        .attachment-img {
          max-width: 90%;
          max-height: 380px;
          object-fit: contain;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
        }
        .signatures-area {
          margin-top: 50px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding-top: 10px;
        }
        .sig-block {
          text-align: center;
          width: 220px;
          border-top: 1px dashed #475569;
          padding-top: 6px;
          font-size: 10.5pt;
          font-weight: 600;
          color: #334155;
          line-height: 1.4;
        }
        .bg-watermark {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 350px;
          height: 350px;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          z-index: 0;
          opacity: 0.14;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .bg-watermark img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .footer-watermark {
          position: absolute;
          bottom: 12px;
          left: 28px;
          right: 28px;
          text-align: center;
          font-size: 8.5pt;
          color: #94a3b8;
          border-top: 1px solid #e2e8f0;
          padding-top: 6px;
          z-index: 1;
        }
        @media print {
          body {
            padding: 0;
            background: #fff;
          }
          .notice-container {
            border: 2px solid #0a2558;
            min-height: auto;
          }
          .no-print {
            display: none !important;
          }
        }
      </style>
    </head>
    <body>
      <div class="notice-container">
        <!-- Logo Watermark Background -->
        <div class="bg-watermark">
          ${logoUrl ? `<img src="${logoUrl}" alt="Watermark Logo" />` : ''}
        </div>

        <!-- Letterhead Header -->
        <div class="letterhead" style="position: relative; z-index: 1;">
          <div class="school-brand">
            ${logoUrl ? `<img src="${logoUrl}" alt="Logo" class="school-logo" />` : ''}
            <div>
              <h1 class="school-name-bn">${schoolNameBn}</h1>
              ${schoolNameEn ? `<div class="school-name-en">${schoolNameEn}</div>` : ''}
            </div>
          </div>
          <div class="school-meta">
            ${eiin ? `<span><strong>EIIN:</strong> ${eiin}</span>` : ''}
            ${schoolCode ? `<span><strong>কোড:</strong> ${schoolCode}</span>` : ''}
            ${address ? `<span><strong>ঠিকানা:</strong> ${address}</span>` : ''}
            ${phone ? `<span><strong>ফোন:</strong> ${phone}</span>` : ''}
            ${email ? `<span><strong>ইমেইল:</strong> ${email}</span>` : ''}
          </div>
        </div>

        <!-- Memo & Date -->
        <div class="memo-bar">
          <div><strong>${memoNo}</strong></div>
          <div><strong>তারিখ:</strong> ${dateStr}</div>
        </div>

        <!-- Notice Badge -->
        <div class="badge-center">
          <span class="notice-badge">${badgeText}</span>
        </div>

        <!-- Recipient -->
        <div class="recipient-line">
          <strong>প্রাপক:</strong> ${recipientStr}
        </div>

        <!-- Subject / Title -->
        <div class="notice-title">
          বিষয়: ${notice.title || ''}
        </div>

        <!-- Notice Content -->
        <div class="notice-content">${notice.content || ''}</div>

        <!-- Image Attachment (if applicable) -->
        ${isImageAttachment ? `
          <div class="attachment-wrap">
            <img src="${notice.attachmentUrl}" alt="নোটিশ সংযুক্তি" class="attachment-img" />
          </div>
        ` : ''}

        <!-- Signatures -->
        <div class="signatures-area">
          <div class="sig-block">
            প্রশাসনিক কর্মকর্তা<br/>${schoolNameBn}
          </div>
          <div class="sig-block">
            অধ্যক্ষ / প্রধান শিক্ষক<br/>${schoolNameBn}
          </div>
        </div>

        <!-- Official digital stamp footer -->
        <div class="footer-watermark">
          এই বিজ্ঞপ্তিটি প্রতিষ্ঠানের ডিজিটাল পোর্টাল থেকে মুদ্রিত। সত্যতা যাচাই করতে ওয়েবসাইট ভিজিট করুন।
        </div>
      </div>

      <script>
        window.onload = function() {
          setTimeout(function() {
            window.focus();
            window.print();
          }, 300);
        };
      </script>
    </body>
    </html>
  `;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
