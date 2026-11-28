/**
 * Report Card Templates Generator
 * Supports:
 * 1. Classic (মূল ও ক্লাসিক ডিজাইন - ভিন্টেজ সার্টিফিকেট বর্ডার, ওয়াটারমার্ক, ছবি ও স্ট্যাট কার্ড) -> DEFAULT
 * 2. Modern (আধুনিক গ্রেডিয়েন্ট ও কিউআর ভেরিফিকেশন সহ)
 * 3. Madrasa (ইসলামিক নূরানী/কওমি ঐতিহ্যবাহী ডিজাইন)
 * 4. Creative (কিন্ডারগার্টেন ও শিশু শ্রেণিগুলোর জন্য আকর্ষণীয় কালারফুল)
 * 5. Standard (সাধারণ বোর্ড মানসম্পন্ন মিনিমালিস্ট)
 */

export const ALL_REPORT_TEMPLATES = [
  { id: 'classic', name: '📜 ক্লাসিক রিপোর্ট কার্ড (Classic)', desc: 'আসল ও প্রথাগত ফ্রেম ডিজাইন' },
  { id: 'modern', name: '🌟 আধুনিক কিউআর (Modern QR)', desc: 'ডিজিটাল কিউআর ও হাই-কনট্রাস্ট' },
  { id: 'madrasa', name: '🕌 নূরানী ও কওমি (Madrasa Islamic)', desc: 'ইসলামিক সনদ ও মূল্যায়ন' },
  { id: 'creative', name: '🎈 ক্রিয়েটিভ কিডস (Kindergarten)', desc: 'কেজি ও শিশুদের রঙিন মূল্যায়ন' },
  { id: 'standard', name: '📋 সাধারণ বোর্ড (Standard Board)', desc: 'মাধ্যমিক/উচ্চ মাধ্যমিক বোর্ড ফরম্যাট' }
];

export function renderReportCardHtml({
  template = 'classic',
  info = {},
  selectedStudent = {},
  myResult = {},
  examName = '',
  selYear = '',
  isBn = true,
  L = {},
  rows = '',
  gradeTableRows = '',
  finalRemark = '',
  isPassed = true,
  printHeader = true,
  printFooter = true,
  schoolId = '',
  qrDataUrl = ''
}) {
  const fontClass = isBn ? 'bn-font' : 'en-font';
  const qrUrl = qrDataUrl || `https://api.qrserver.com/v1/create-qr-code/?size=85x85&data=${encodeURIComponent(
    (typeof window !== 'undefined' ? window.location.origin : 'https://mahinschool.web.app') +
      `/s/${schoolId}?verify=${selectedStudent.aRegId || selectedStudent.id}`
  )}`;
  const logoWatermark = info.logo || info.logoUrl || '';

  const studentName = isBn
    ? selectedStudent.aNameBn || selectedStudent.aNameEn || 'শিক্ষার্থীর নাম'
    : selectedStudent.aNameEn || selectedStudent.aNameBn || 'Student Name';
  const fatherName = isBn
    ? selectedStudent.aFatherNameBn || selectedStudent.aFatherNameEn || selectedStudent.aFatherBn || selectedStudent.aFatherEn || '-'
    : selectedStudent.aFatherNameEn || selectedStudent.aFatherNameBn || selectedStudent.aFatherEn || selectedStudent.aFatherBn || '-';
  const motherName = isBn
    ? selectedStudent.aMotherNameBn || selectedStudent.aMotherNameEn || selectedStudent.aMotherBn || selectedStudent.aMotherEn || '-'
    : selectedStudent.aMotherNameEn || selectedStudent.aMotherNameBn || selectedStudent.aMotherEn || selectedStudent.aMotherBn || '-';

  // 1. CLASSIC ORIGINAL DESIGN (ইউজারের আসল ও প্রিয় ক্লাসিক ডিজাইন - ভিন্টেজ বর্ডার, ছবি, ওয়াটারমার্ক ও ফিতার স্ট্যাটাস বক্স)
  if (template === 'classic' || !template) {
    return `<!DOCTYPE html>
    <html lang="${isBn ? 'bn' : 'en'}">
    <head>
      <meta charset="UTF-8">
      <title>Academic Transcript - ${selectedStudent.aRoll || selectedStudent.aRegId}</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Playfair+Display:wght@400;700&display=swap" rel="stylesheet">
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:'Segoe UI',Arial,sans-serif; background:white; padding:15px; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .bn-font { font-family:'Tiro Bangla',serif !important; }
        .en-font { font-family:'Playfair Display',serif !important; }
        .card { position:relative; min-height:270mm; }
        .watermark { position:fixed; top:50%; left:50%; transform:translate(-50%,-50%); display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:0; opacity:0.15; width:340px; height:340px; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .watermark-logo { width:100%; height:100%; object-fit:contain; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .header { text-align:center; padding-bottom:8px; margin-bottom:8px; position:relative; z-index:1; }
        .header img { height:68px; margin-bottom:4px; object-fit:contain; }
        .header h1 { margin:0 0 3px 0; color:#1e3a8a; font-size:23px; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; }
        .header p { margin:0; font-weight:600; font-size:12.5px; color:#64748b; }
        .exam-title { text-align:center; font-size:16px; font-weight:700; color:#1e40af; margin-bottom:8px; position:relative; z-index:1; }
        .title { text-align:center; font-weight:800; font-size:16.5px; text-decoration:underline; text-transform:uppercase; margin-bottom:14px; position:relative; z-index:1; color:#0f172a; }
        
        .top-section { display:flex; justify-content:space-between; gap:16px; margin-bottom:16px; position:relative; z-index:1; font-size:13px; }
        .info-table { width:100%; border-collapse:collapse; }
        .info-table td { padding:3.5px 0; border:none; vertical-align:top; }
        .info-table td.label { width:135px; font-weight:600; color:#475569; }
        .info-table td.colon { width:10px; color:#64748b; font-weight:bold; }
        .info-table td.val { font-weight:700; color:#0f172a; border-bottom:1px dashed #cbd5e1; padding-left:4px; }
        
        .grade-table-wrap { font-size:10px; margin-left:auto; width:210px; border-collapse:collapse; text-align:center; border:1.5px solid #1e3a8a; border-radius:4px; overflow:hidden; }
        .grade-table-wrap th, .grade-table-wrap td { border:1px solid #cbd5e1; padding:2px 4px; }
        .grade-table-wrap th { background:#1e3a8a; color:white; font-weight:bold; font-size:9.5px; }
        .grade-table-wrap tr:nth-child(even) td { background:#f8fafc; }
        
        .main-table { width:100%; border-collapse:collapse; position:relative; z-index:1; font-size:12px; margin-bottom:18px; border:1.5px solid #0f172a !important; }
        .main-table th, .main-table td { border:1px solid #334155 !important; padding:5px 5px; word-break:break-word; }
        .main-table thead tr { background-color:#1e3a8a !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
        .main-table th { 
          background-color:#1e3a8a !important; 
          color:#ffffff !important; 
          font-weight:800 !important; 
          text-align:center; 
          font-size:11.5px; 
          border:1.5px solid #0f172a !important; 
          padding:6px 4px;
          -webkit-print-color-adjust:exact !important; 
          print-color-adjust:exact !important; 
        }
        .main-table tbody tr:nth-child(even) td { background:#f8fafc; }
        
        .footer-boxes { display:grid; grid-template-columns:repeat(4, 1fr); gap:12px; position:relative; z-index:1; margin-top:14px; margin-bottom:26px; }
        .stat-box { border-radius:8px; background:#ffffff; overflow:hidden; display:flex; flex-direction:column; text-align:center; box-shadow:0 1px 3px rgba(0,0,0,0.06); -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .stat-box .stat-label { color:#ffffff; font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; padding:6px 4px; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        .stat-box .stat-val { padding:8px 4px; font-size:19px; font-weight:800; line-height:1.2; display:flex; align-items:center; justify-content:center; flex:1; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
        
        .stat-box.card-blue { border:2px solid #2563eb; background:#eff6ff; }
        .stat-box.card-blue .stat-label { background:#2563eb; border-bottom:1.5px solid #1d4ed8; }
        .stat-box.card-blue .stat-val { color:#1e40af; }

        .stat-box.card-gpa { border:2px solid #7c3aed; background:#faf5ff; }
        .stat-box.card-gpa .stat-label { background:#7c3aed; border-bottom:1.5px solid #6d28d9; }
        .stat-box.card-gpa .stat-val { color:#6d28d9; }

        .stat-box.card-rank { border:2px solid #0284c7; background:#f0f9ff; }
        .stat-box.card-rank .stat-label { background:#0284c7; border-bottom:1.5px solid #0369a1; }
        .stat-box.card-rank .stat-val { color:#0369a1; }

        .stat-box.card-pass { border:2px solid #059669; background:#f0fdf4; }
        .stat-box.card-pass .stat-label { background:#059669; border-bottom:1.5px solid #047857; }
        .stat-box.card-pass .stat-val { color:#15803d; }

        .stat-box.card-fail { border:2px solid #dc2626; background:#fef2f2; }
        .stat-box.card-fail .stat-label { background:#dc2626; border-bottom:1.5px solid #b91c1c; }
        .stat-box.card-fail .stat-val { color:#b91c1c; }
        
        .signatures { margin-top:40px; display:flex; justify-content:space-between; position:relative; z-index:1; padding:0 30px; }
        .sig { border-top:1.5px solid #475569; width:180px; text-align:center; font-weight:700; padding-top:5px; font-size:12.5px; color:#334155; }
        
        @media print { @page { size:A4 portrait; margin:7mm; } body{padding:0;} }
      </style>
    </head>
    <body class="${fontClass}">
      <div class="card">
        <div class="watermark">
          ${logoWatermark ? `<img src="${logoWatermark}" class="watermark-logo" alt="Watermark Logo" />` : ''}
        </div>
        
        <div class="header" style="display:flex; justify-content:center; align-items:center; position:relative; min-height:75px; ${printHeader ? '' : 'visibility:hidden;'}">
          <div style="position:absolute; left:0;">
            ${info.logo ? `<img src="${info.logo}" style="max-height:75px; max-width:130px; object-fit:contain;">` : ''}
          </div>
          <div style="flex:1; text-align:center; padding: 0 130px;">
            <h1 style="white-space:nowrap; margin:0 0 3px 0;">${isBn ? info.schoolNameBn : info.schoolName}</h1>
            <p style="margin:0;">${isBn ? info.address_bn : info.address_en}</p>
          </div>
        </div>
        
        <div class="exam-title">${examName} - ${selYear}</div>
        
        <div class="top-section">
          <div style="flex:1;">
            <div style="margin-bottom:8px; font-size:12.5px; color:#475569;">ID No. <b style="color:#0f172a;">${selectedStudent.aRegId || selectedStudent.id}</b></div>
            <div class="title">${L.title || 'ACADEMIC TRANSCRIPT'}</div>
            <table class="info-table">
              <tr><td class="label">${L.name}</td><td class="colon">:</td><td class="val">${studentName}</td></tr>
              <tr><td class="label">${L.fName}</td><td class="colon">:</td><td class="val">${fatherName}</td></tr>
              <tr><td class="label">${L.mName}</td><td class="colon">:</td><td class="val">${motherName}</td></tr>
              <tr><td class="label">${L.class}</td><td class="colon">:</td><td class="val">${selectedStudent.aClass || ''}${selectedStudent.aSection ? ` (${selectedStudent.aSection})` : ''}</td></tr>
              <tr><td class="label">${L.roll}</td><td class="colon">:</td><td class="val">${selectedStudent.aRoll || '-'}</td></tr>
            </table>
          </div>
          
          <div style="margin-left:16px; margin-top:-10px; display:flex; flex-direction:column; align-items:flex-end;">
            ${(selectedStudent.photoUrl || selectedStudent.imageUrl || selectedStudent.profileImg || selectedStudent.image || selectedStudent.photo) ? `<div style="margin-bottom:8px;"><img src="${selectedStudent.photoUrl || selectedStudent.imageUrl || selectedStudent.profileImg || selectedStudent.image || selectedStudent.photo}" style="height:85px; width:75px; object-fit:cover; border:2px solid #1e3a8a; border-radius:4px; padding:1px;"></div>` : '<div style="height:85px; width:75px; border:1.5px solid #cbd5e1; border-radius:4px; margin-bottom:8px; display:flex; align-items:center; justify-content:center; font-size:10px; color:#94a3b8; background:#f8fafc;">Photo</div>'}
            <table class="grade-table-wrap">
              <tr><th>Letter Grade</th><th>Class Interval</th><th>Grade Point</th></tr>
              ${gradeTableRows}
            </table>
          </div>
        </div>
        
        <table class="main-table">
          <thead>
            <tr>
              <th style="width:38px;">${L.sl}</th>
              <th>${L.sub}</th>
              <th style="width:70px;">${L.fm}</th>
              <th style="width:75px;">${L.om}</th>
              <th style="width:70px;">${L.hm}</th>
              <th style="width:65px;">${L.lg}</th>
              <th style="width:65px;">${L.gp}</th>
              <th style="width:90px;">${L.gpaW}</th>
              <th style="width:90px;">${L.gpa}</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
        
        <div class="footer-boxes">
           <div class="stat-box card-blue">
              <div class="stat-label">${L.totalMarks}</div>
              <div class="stat-val">${myResult.totalMarks || 0}</div>
           </div>
           <div class="stat-box card-gpa">
              <div class="stat-label">${L.finalGpa}</div>
              <div class="stat-val">${myResult.finalGPA?.toFixed(2) || '0.00'} <span style="font-size:13px; font-weight:700; color:${isPassed ? '#15803d' : '#dc2626'}; margin-left:4px;">(${myResult.finalGrade})</span></div>
           </div>
           <div class="stat-box card-rank">
              <div class="stat-label">${L.rank}</div>
              <div class="stat-val">${myResult.rank || '-'}</div>
           </div>
           <div class="stat-box ${isPassed ? 'card-pass' : 'card-fail'}">
              <div class="stat-label">${L.remark}</div>
              <div class="stat-val" style="font-size:14.5px; font-weight:800; word-break:break-word;">${finalRemark || '-'}</div>
           </div>
        </div>

        <div class="signatures" style="${printFooter ? '' : 'visibility:hidden;'}">
          <div class="sig">${L.tSig}</div>
          <div class="sig">${L.pSig}</div>
        </div>
      </div>
      <script>
        window.addEventListener('load', () => {
          const imgs = Array.from(document.images);
          Promise.all(imgs.map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(res => { img.onload = res; img.onerror = res; });
          })).then(() => {
            setTimeout(() => window.print(), 350);
          });
        });
      </script>
    </body>
    </html>`;
  }

  // Base Shared CSS for other templates
  const baseCss = `
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #1e293b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .bn-font { font-family: 'Hind Siliguri', 'SolaimanLipi', 'Noto Sans Bengali', sans-serif; }
    .en-font { font-family: 'Inter', system-ui, -apple-system, sans-serif; }
    .table-container table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    .table-container th, .table-container td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
    }
    .table-container th {
      background: #f1f5f9;
      font-weight: 700;
      color: #334155;
    }
  `;

  // 2. STANDARD MINIMALIST BOARD TEMPLATE
  if (template === 'standard') {
    return `<!DOCTYPE html>
    <html lang="${isBn ? 'bn' : 'en'}">
    <head>
      <meta charset="UTF-8">
      <title>${L.title || 'ACADEMIC TRANSCRIPT'} - ${studentName}</title>
      <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        ${baseCss}
        .page {
          border: 3px double #1e3a8a;
          padding: 16px 20px;
          min-height: 98vh;
          position: relative;
          background: #fff;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2px solid #1e3a8a;
          padding-bottom: 12px;
          margin-bottom: 14px;
        }
        .header-logo { width: 70px; height: 70px; object-fit: contain; }
        .header-info { text-align: center; flex: 1; margin: 0 14px; }
        .school-name { font-size: 22px; font-weight: 800; color: #1e3a8a; margin: 0; }
        .school-addr { font-size: 11px; color: #475569; margin: 3px 0 0 0; }
        .sheet-title {
          display: inline-block;
          background: #1e3a8a;
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          padding: 3px 18px;
          border-radius: 4px;
          margin-top: 6px;
          letter-spacing: 0.5px;
        }
        .grading-box table { font-size: 9px; border-collapse: collapse; text-align: center; }
        .grading-box th, .grading-box td { border: 1px solid #cbd5e1; padding: 2px 4px; }
        .grading-box th { background: #f8fafc; font-weight: 600; }
        .student-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr;
          gap: 6px 12px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 8px 12px;
          margin-bottom: 12px;
          font-size: 11.5px;
        }
        .field-label { font-weight: 700; color: #475569; }
        .field-val { font-weight: 600; color: #0f172a; }
        .stats-summary {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin-top: 12px;
        }
        .stat-card {
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 8px;
          text-align: center;
          background: #fafafa;
        }
        .stat-label { font-size: 10.5px; color: #64748b; font-weight: 700; text-transform: uppercase; }
        .stat-val { font-size: 16px; font-weight: 800; color: #1e3a8a; margin-top: 2px; }
        .signatures {
          display: flex;
          justify-content: space-between;
          margin-top: 36px;
          padding: 0 20px;
        }
        .sig-line {
          text-align: center;
          border-top: 1.5px dashed #475569;
          width: 140px;
          padding-top: 4px;
          font-size: 11px;
          font-weight: 700;
          color: #334155;
        }
        .watermark-box {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 340px;
          height: 340px;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          z-index: 0;
          opacity: 0.15;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .watermark-box img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      </style>
    </head>
    <body class="${fontClass}">
      <div class="page">
        <div class="watermark-box">
          ${logoWatermark ? `<img src="${logoWatermark}" alt="Watermark" />` : ''}
        </div>
        <div class="header" style="${printHeader ? '' : 'visibility:hidden;'}">
          <div>
            ${info.logo ? `<img src="${info.logo}" class="header-logo" alt="logo" />` : '<div style="width:70px;"></div>'}
          </div>
          <div class="header-info">
            <h1 class="school-name">${isBn ? info.schoolNameBn : info.schoolName}</h1>
            <p class="school-addr">${isBn ? info.address_bn : info.address_en}</p>
            <div class="sheet-title">${L.title || 'ACADEMIC TRANSCRIPT'}</div>
            <div style="font-size:12px; font-weight:700; color:#334155; margin-top:4px;">
              ${examName} - ${selYear}
            </div>
          </div>
          <div class="grading-box">
            <table>
              <thead><tr><th>Class Interval</th><th>Grade</th><th>Point</th></tr></thead>
              <tbody>${gradeTableRows}</tbody>
            </table>
          </div>
        </div>

        <div class="student-grid">
          <div><span class="field-label">${L.name}</span> <span class="field-val">${studentName}</span></div>
          <div><span class="field-label">${L.class}</span> <span class="field-val">${selectedStudent.aClass || '-'}</span></div>
          <div><span class="field-label">${L.roll}</span> <span class="field-val">${selectedStudent.aRoll || '-'}</span></div>
          <div><span class="field-label">${L.fName}</span> <span class="field-val">${fatherName}</span></div>
          <div><span class="field-label">শাখা / বিভাগ:</span> <span class="field-val">${selectedStudent.aSection || 'সাধারণ'}</span></div>
          <div><span class="field-label">ID / Reg:</span> <span class="field-val">${selectedStudent.aRegId || '-'}</span></div>
        </div>

        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th style="width:38px;">${L.sl}</th>
                <th>${L.sub}</th>
                <th style="width:70px;">${L.fm}</th>
                <th style="width:75px;">${L.om}</th>
                <th style="width:70px;">${L.hm}</th>
                <th style="width:65px;">${L.lg}</th>
                <th style="width:65px;">${L.gp}</th>
                <th style="width:90px;">${L.gpaW}</th>
                <th style="width:90px;">${L.gpa}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>

        <div class="stats-summary">
          <div class="stat-card">
            <div class="stat-label">${L.totalMarks}</div>
            <div class="stat-val">${myResult.totalMarks || 0}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${L.finalGpa}</div>
            <div class="stat-val">${myResult.finalGPA?.toFixed(2) || '0.00'} <span style="font-size:12px; color:${isPassed ? '#16a34a' : '#dc2626'};">(${myResult.finalGrade})</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">${L.rank}</div>
            <div class="stat-val">#${myResult.rank || '-'}</div>
          </div>
          <div class="stat-card" style="border-left: 3px solid ${isPassed ? '#16a34a' : '#dc2626'};">
            <div class="stat-label">${L.remark}</div>
            <div class="stat-val" style="font-size:13px; color:${isPassed ? '#15803d' : '#b91c1c'};">${finalRemark || '-'}</div>
          </div>
        </div>

        <div class="signatures" style="${printFooter ? '' : 'visibility:hidden;'}">
          <div class="sig-line">${L.tSig}</div>
          <div class="sig-line">পরীক্ষা নিয়ন্ত্রক</div>
          <div class="sig-line">${L.pSig}</div>
        </div>
      </div>
      <script>
        window.addEventListener('load', () => {
          const imgs = Array.from(document.images);
          Promise.all(imgs.map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(res => { img.onload = res; img.onerror = res; });
          })).then(() => {
            setTimeout(() => window.print(), 350);
          });
        });
      </script>
    </body>
    </html>`;
  }

  // 3. MODERN QR TEMPLATE (Bilingual, Watermark Logo, High-contrast for Color & Grayscale)
  if (template === 'modern') {
    const cardTitlePill = isBn 
      ? `রিপোর্ট কার্ড - ${examName} - ${selYear}` 
      : `Report Card - ${examName} - ${selYear}`;

    return `<!DOCTYPE html>
    <html lang="${isBn ? 'bn' : 'en'}">
    <head>
      <meta charset="UTF-8">
      <title>${cardTitlePill} - ${studentName}</title>
      <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
      <style>
        ${baseCss}
        .page {
          border: 2px solid #0f172a;
          border-radius: 8px;
          padding: 16px 20px;
          min-height: 98vh;
          position: relative;
          background: #ffffff;
          overflow: hidden;
        }
        .watermark-logo-box {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          opacity: 0.15;
          z-index: 0;
          pointer-events: none;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 340px;
          height: 340px;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .watermark-logo-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .watermark-text-box {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%) rotate(-30deg);
          font-size: 55px;
          font-weight: 800;
          color: rgba(15, 23, 42, 0.05);
          white-space: nowrap;
          z-index: 0;
          pointer-events: none;
        }
        .modern-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 2px solid #0f172a;
          padding-bottom: 12px;
          margin-bottom: 14px;
          position: relative;
          z-index: 1;
        }
        .header-school-name {
          font-size: 22px;
          font-weight: 800;
          color: #0f172a;
          margin: 0;
          line-height: 1.15;
        }
        .header-school-addr {
          font-size: 11.5px;
          color: #475569;
          margin: 3px 0 0;
          font-weight: 600;
        }
        .banner-pill {
          background: #0f172a;
          color: #ffffff;
          padding: 3.5px 16px;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 800;
          display: inline-block;
          margin-top: 5px;
          letter-spacing: 0.3px;
        }
        .verified-tag {
          font-size: 11px;
          font-weight: 700;
          color: #1e3a8a;
          border: 1px solid #93c5fd;
          background: #eff6ff;
          padding: 2px 10px;
          border-radius: 4px;
          display: inline-block;
          margin-top: 4px;
        }
        .profile-strip {
          display: flex;
          align-items: center;
          gap: 14px;
          background: #f8fafc;
          border: 1.5px solid #cbd5e1;
          border-radius: 8px;
          padding: 10px 14px;
          margin-bottom: 14px;
          position: relative;
          z-index: 1;
        }
        .student-avatar {
          width: 60px;
          height: 65px;
          border-radius: 4px;
          object-fit: cover;
          border: 1.5px solid #0f172a;
          background: #ffffff;
        }
        .profile-info {
          flex: 1;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 6px 14px;
          font-size: 11.5px;
        }
        .profile-info .lbl {
          color: #475569;
          font-weight: 600;
          font-size: 11px;
        }
        .profile-info .val {
          color: #0f172a;
          font-weight: 800;
          font-size: 12.5px;
        }
        .qr-box {
          text-align: center;
          border-left: 1px dashed #94a3b8;
          padding-left: 14px;
        }
        .qr-img {
          width: 62px;
          height: 62px;
          border-radius: 4px;
          border: 1px solid #cbd5e1;
          padding: 2px;
          background: #ffffff;
        }
        .qr-caption {
          font-size: 9.5px;
          font-weight: 800;
          color: #0f172a;
          margin-top: 2px;
        }
        .table-container {
          position: relative;
          z-index: 1;
        }
        .table-container th {
          background: #0f172a;
          color: #ffffff;
          font-weight: 800;
          border-color: #334155;
          text-align: center;
        }
        .table-container td {
          border-color: #94a3b8;
        }
        .table-container tr:nth-child(even) td {
          background: #f8fafc;
        }
        .kpi-row {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
          margin-top: 14px;
          position: relative;
          z-index: 1;
        }
        .kpi-card {
          background: #ffffff;
          border: 1.5px solid #0f172a;
          border-radius: 6px;
          text-align: center;
          overflow: hidden;
        }
        .kpi-title {
          background: #f1f5f9;
          border-bottom: 1px solid #cbd5e1;
          font-size: 11px;
          font-weight: 800;
          color: #0f172a;
          padding: 5px 6px;
          text-transform: uppercase;
        }
        .kpi-num {
          font-size: 18px;
          font-weight: 800;
          color: #0f172a;
          padding: 8px 4px;
          line-height: 1.2;
        }
        .modern-signatures {
          display: flex;
          justify-content: space-between;
          margin-top: 36px;
          padding: 0 20px;
          position: relative;
          z-index: 1;
        }
        .mod-sig-box {
          text-align: center;
          width: 150px;
          border-top: 1.5px solid #0f172a;
          padding-top: 5px;
          font-size: 11.5px;
          font-weight: 800;
          color: #0f172a;
        }
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          body { padding: 0; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .page { border: 2px solid #000000 !important; }
          .modern-header { border-bottom: 2px solid #000000 !important; }
          .table-container th { background: #000000 !important; color: #ffffff !important; }
          .kpi-card { border: 1.5px solid #000000 !important; }
          .kpi-title { background: #eeeeee !important; color: #000000 !important; border-bottom: 1px solid #000000 !important; }
          .mod-sig-box { border-top: 1.5px solid #000000 !important; color: #000000 !important; }
        }
      </style>
    </head>
    <body class="${fontClass}">
      <div class="page">
        <!-- Watermark Logo -->
        <div class="watermark-logo-box">
          ${logoWatermark ? `<img src="${logoWatermark}" class="watermark-logo-img" alt="Watermark" />` : ''}
        </div>

        <!-- Header -->
        <div class="modern-header" style="${printHeader ? '' : 'visibility:hidden;'}">
          <div style="display:flex; align-items:center; gap:16px;">
            ${info.logo ? `<img src="${info.logo}" style="width:68px; height:68px; object-fit:contain;" alt="logo" />` : ''}
            <div>
              <h1 class="header-school-name">${isBn ? (info.schoolNameBn || info.schoolName) : (info.schoolName || info.schoolNameBn)}</h1>
              <p class="header-school-addr">${isBn ? (info.address_bn || info.address_en) : (info.address_en || info.address_bn)}</p>
              <div class="banner-pill">${cardTitlePill}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:15px; font-weight:800; color:#0f172a;">${examName} - ${selYear}</div>
            <div class="verified-tag">${isBn ? '✓ ডিজিটাল রেকর্ড যাচাইকৃত' : '✓ Verified Digital Record'}</div>
          </div>
        </div>

        <!-- Student Profile Strip -->
        <div class="profile-strip">
          ${selectedStudent.photoUrl 
            ? `<img src="${selectedStudent.photoUrl}" class="student-avatar" alt="Photo" />`
            : `<div class="student-avatar" style="background:#f1f5f9; display:flex; align-items:center; justify-content:center; font-size:22px; color:#475569; font-weight:800;">${(studentName[0] || 'S').toUpperCase()}</div>`}
          <div class="profile-info">
            <div><span class="lbl">${L.name || (isBn ? 'শিক্ষার্থীর নাম:' : 'Student Name:')}</span> <br><strong class="val">${studentName}</strong></div>
            <div><span class="lbl">${L.class || (isBn ? 'শ্রেণি ও শাখা:' : 'Class & Section:')}</span> <br><strong class="val">${selectedStudent.aClass || '-'}${selectedStudent.aSection ? ` (${selectedStudent.aSection})` : ''}</strong></div>
            <div><span class="lbl">${L.roll || (isBn ? 'রোল নং:' : 'Roll No.:')}</span> <br><strong class="val">${selectedStudent.aRoll || '-'}</strong></div>
            <div><span class="lbl">${L.fName || (isBn ? 'পিতার নাম:' : "Father's Name:")}</span> <br><strong class="val">${fatherName}</strong></div>
            <div><span class="lbl">${L.reg || (isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No:')}</span> <br><strong class="val">${selectedStudent.aRegId || '-'}</strong></div>
            <div><span class="lbl">${L.term || (isBn ? 'পরীক্ষা:' : 'Examination:')}</span> <br><strong class="val">${examName} (${selYear})</strong></div>
          </div>
          <div class="qr-box">
            <img src="${qrUrl}" class="qr-img" alt="QR Verify" />
            <div class="qr-caption">${isBn ? 'সনদ যাচাই QR' : 'Scan to Verify'}</div>
          </div>
        </div>

        <!-- Marks Table -->
        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th style="width:38px;">${L.sl}</th>
                <th>${L.sub}</th>
                <th style="width:70px;">${L.fm}</th>
                <th style="width:75px;">${L.om}</th>
                <th style="width:70px;">${L.hm}</th>
                <th style="width:65px;">${L.lg}</th>
                <th style="width:65px;">${L.gp}</th>
                <th style="width:90px;">${L.gpaW}</th>
                <th style="width:90px;">${L.gpa}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>

        <!-- KPI / Summary Cards -->
        <div class="kpi-row">
          <div class="kpi-card">
            <div class="kpi-title">${L.totalMarks || (isBn ? 'মোট নম্বর' : 'Total Marks')}</div>
            <div class="kpi-num">${myResult.totalMarks || 0}</div>
          </div>
          <div class="kpi-card" style="border-left: 4px solid ${isPassed ? '#16a34a' : '#dc2626'};">
            <div class="kpi-title">${L.finalGpa || (isBn ? 'ফাইনাল জিপিএ' : 'Final GPA')}</div>
            <div class="kpi-num" style="color: ${isPassed ? '#15803d' : '#dc2626'};">
              ${myResult.finalGPA?.toFixed(2) || '0.00'} <span style="font-size:13px; font-weight:800; color:${isPassed ? '#15803d' : '#dc2626'};">(${myResult.finalGrade})</span>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-title">${L.rank || (isBn ? 'মেধা স্থান' : 'Merit Position')}</div>
            <div class="kpi-num">#${myResult.rank || '-'}</div>
          </div>
          <div class="kpi-card" style="border-left: 4px solid ${isPassed ? '#16a34a' : '#dc2626'};">
            <div class="kpi-title">${L.remark || (isBn ? 'ফলাফল ও মন্তব্য' : 'Remarks')}</div>
            <div class="kpi-num" style="font-size:13.5px; color:${isPassed ? '#15803d' : '#b91c1c'};">
              ${finalRemark || '-'}
            </div>
          </div>
        </div>

        <!-- Signatures -->
        <div class="modern-signatures" style="${printFooter ? '' : 'visibility:hidden;'}">
          <div class="mod-sig-box">${L.tSig || (isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher')}</div>
          <div class="mod-sig-box">${L.cSig || (isBn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Exam Controller')}</div>
          <div class="mod-sig-box">${L.pSig || (isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Headmaster / Principal')}</div>
        </div>
      </div>
      <script>
        window.addEventListener('load', () => {
          const imgs = Array.from(document.images);
          Promise.all(imgs.map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(res => { img.onload = res; img.onerror = res; });
          })).then(() => {
            setTimeout(() => window.print(), 350);
          });
        });
      </script>
    </body>
    </html>`;
  }

  // 4. MADRASA ISLAMIC TEMPLATE (কওমি ও নূরানী মাদরাসা মডেল)
  if (template === 'madrasa') {
    const gpa = Number(myResult.finalGPA || 0);
    const grade = (myResult.finalGrade || '').trim().toUpperCase();
    const isFail = !isPassed || grade === 'F' || (myResult.failCount && myResult.failCount > 0);

    // Dynamic Akhlaq based on student/result data or GPA tier
    let akhlaqText = '';
    let namazText = '';

    if (selectedStudent.akhlaq || myResult.akhlaq) {
      akhlaqText = selectedStudent.akhlaq || myResult.akhlaq;
    } else if (isBn) {
      if (isFail) akhlaqText = 'সংশোধন ও অভিভাবকীয় বিশেষ নজরদারি আবশ্যক';
      else if (grade === 'A+' || gpa >= 5) akhlaqText = 'উত্তম ও অনুকরণীয়';
      else if (grade === 'A' || gpa >= 4) akhlaqText = 'উত্তম ও প্রশংসনীয়';
      else if (grade === 'A-' || gpa >= 3.5) akhlaqText = 'সন্তোষজনক ও ভদ্র';
      else if (grade === 'B' || gpa >= 3) akhlaqText = 'সন্তোষজনক';
      else akhlaqText = 'চলনসই / আরও যত্নবান হওয়া আবশ্যক';
    } else {
      if (isFail) akhlaqText = 'Requires Correction & Supervision';
      else if (grade === 'A+' || gpa >= 5) akhlaqText = 'Excellent & Exemplary';
      else if (grade === 'A' || gpa >= 4) akhlaqText = 'Good & Praiseworthy';
      else if (grade === 'A-' || gpa >= 3.5) akhlaqText = 'Satisfactory & Well Behaved';
      else if (grade === 'B' || gpa >= 3) akhlaqText = 'Satisfactory';
      else akhlaqText = 'Acceptable / Needs Improvement';
    }

    if (selectedStudent.namaz || myResult.namaz) {
      namazText = selectedStudent.namaz || myResult.namaz;
    } else if (isBn) {
      if (isFail) namazText = 'পাঁচ ওয়াক্ত নামাজে কঠোরভাবে পাবন্দ হওয়ার নির্দেশ';
      else if (grade === 'A+' || gpa >= 5) namazText = 'জামাতে নিয়মিত ও পাবন্দ';
      else if (grade === 'A' || gpa >= 4) namazText = 'নিয়মিত ও সচেতন';
      else if (grade === 'A-' || gpa >= 3.5) namazText = 'নিয়মিত হওয়ার সচেষ্ট';
      else if (grade === 'B' || gpa >= 3) namazText = 'নিয়মিত হওয়ার তাগিদ দেওয়া হলো';
      else namazText = 'নামাজে পাবন্দি ও অধিক যত্ন প্রয়োজন';
    } else {
      if (isFail) namazText = 'Strictly Urged to Attend 5 Daily Prayers';
      else if (grade === 'A+' || gpa >= 5) namazText = 'Regular in Congregation & Steadfast';
      else if (grade === 'A' || gpa >= 4) namazText = 'Regular & Punctual';
      else if (grade === 'A-' || gpa >= 3.5) namazText = 'Striving to be Regular';
      else if (grade === 'B' || gpa >= 3) namazText = 'Advised to be Regular';
      else namazText = 'Needs Care & Attention to Salah';
    }

    const defaultGradeTableRows = `
      <tr><td style="font-weight:bold;">A+</td><td>80-100</td><td>5.00</td></tr>
      <tr><td style="font-weight:bold;">A</td><td>70-79</td><td>4.00</td></tr>
      <tr><td style="font-weight:bold;">A-</td><td>60-69</td><td>3.50</td></tr>
      <tr><td style="font-weight:bold;">B</td><td>50-59</td><td>3.00</td></tr>
      <tr><td style="font-weight:bold;">C</td><td>40-49</td><td>2.00</td></tr>
      <tr><td style="font-weight:bold;">D</td><td>33-39</td><td>1.00</td></tr>
      <tr><td style="font-weight:bold;color:#dc2626;">F</td><td>0-32</td><td>0.00</td></tr>
    `;
    const safeGradeRows = gradeTableRows && gradeTableRows.trim().length > 0 ? gradeTableRows : defaultGradeTableRows;

    return `<!DOCTYPE html>
    <html lang="${isBn ? 'bn' : 'en'}">
    <head>
      <meta charset="UTF-8">
      <title>${isBn ? 'কওমি ও নূরানী মাদরাসা সনদ' : 'Qawmi & Noorani Madrasa Certificate'} - ${studentName}</title>
      <link href="https://fonts.googleapis.com/css2?family=Amiri:wght@700&family=Hind+Siliguri:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
      <style>
        ${baseCss}
        .page {
          border: 3.5px double #065f46;
          outline: 1.5px solid #d97706;
          outline-offset: -6px;
          padding: 16px 20px;
          min-height: 98vh;
          position: relative;
          background: #fffdfc;
          box-sizing: border-box;
        }
        .watermark-logo-box {
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 340px;
          height: 340px;
          opacity: 0.15;
          pointer-events: none;
          z-index: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .watermark-logo-img {
          width: 100%;
          height: 100%;
          object-fit: contain;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .watermark-text-box {
          position: absolute;
          top: 52%;
          left: 50%;
          transform: translate(-50%, -50%) rotate(-25deg);
          font-size: 46px;
          font-weight: 800;
          color: rgba(6, 95, 70, 0.04);
          white-space: nowrap;
          z-index: 0;
          pointer-events: none;
        }
        .bismillah {
          text-align: center;
          font-family: 'Amiri', serif;
          font-size: 23px;
          font-weight: 700;
          color: #065f46;
          margin: 0 0 4px 0;
          letter-spacing: 1px;
          line-height: 1.2;
        }
        .madrasa-header {
          text-align: center;
          border-bottom: 2px solid #065f46;
          padding-bottom: 8px;
          margin-bottom: 10px;
          position: relative;
          z-index: 1;
        }
        .madrasa-name { 
          font-size: 23px; 
          font-weight: 800; 
          color: #065f46; 
          margin: 0; 
          letter-spacing: 0.3px;
        }
        .madrasa-sub { 
          font-size: 11.5px; 
          color: #78350f; 
          font-weight: 600; 
          margin: 2px 0 0 0; 
        }
        .sanad-badge {
          display: inline-block;
          background: #065f46;
          color: #fef3c7;
          border: 1px solid #d97706;
          font-size: 12.5px;
          font-weight: 700;
          padding: 3px 18px;
          border-radius: 4px;
          margin-top: 5px;
          letter-spacing: 0.3px;
        }
        .exam-session-line {
          font-size: 12.5px;
          font-weight: 800;
          color: #065f46;
          margin-top: 4px;
        }

        /* Top Student Meta + Grade Scale & QR */
        .madrasa-meta-wrap {
          display: flex;
          gap: 12px;
          align-items: stretch;
          margin-bottom: 10px;
          position: relative;
          z-index: 1;
        }
        .student-box-madrasa {
          flex: 1;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 5px 12px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 6px;
          padding: 7px 12px;
          font-size: 11.5px;
        }
        .meta-item {
          display: flex;
          align-items: baseline;
          gap: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .meta-label {
          color: #166534;
          font-weight: 700;
          font-size: 11px;
          flex-shrink: 0;
        }
        .meta-val {
          color: #0f172a;
          font-weight: 700;
          font-size: 11.5px;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .madrasa-right-panel {
          display: flex;
          gap: 8px;
          flex-shrink: 0;
          align-items: stretch;
        }
        .madrasa-grade-table {
          width: 175px;
          border-collapse: collapse;
          text-align: center;
          font-size: 9.5px;
          border: 1px solid #065f46;
          border-radius: 4px;
          overflow: hidden;
          background: #ffffff;
        }
        .madrasa-grade-table th {
          background: #065f46;
          color: #ffffff;
          font-weight: 700;
          padding: 2.5px 3px;
          border: 1px solid #047857;
          font-size: 9px;
        }
        .madrasa-grade-table td {
          border: 1px solid #e2e8f0;
          padding: 1.5px 3px;
          font-weight: 600;
          color: #1e293b;
          font-size: 9px;
        }
        .madrasa-grade-table tr:nth-child(even) td {
          background: #f8fafc;
        }
        .madrasa-qr-box {
          width: 78px;
          background: #ffffff;
          border: 1px solid #bbf7d0;
          border-radius: 6px;
          padding: 4px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }
        .madrasa-qr-img {
          width: 64px;
          height: 64px;
          object-fit: contain;
        }
        .madrasa-qr-text {
          font-size: 8px;
          font-weight: 800;
          color: #065f46;
          margin-top: 2px;
          line-height: 1.1;
        }

        /* Marks Table */
        .table-container {
          position: relative;
          z-index: 1;
        }
        .table-container th {
          background: #065f46;
          color: #ffffff;
          font-weight: 700;
          border-color: #047857;
          font-size: 11px;
          padding: 5px 4px;
        }
        .table-container td {
          padding: 4px 6px;
          font-size: 11.5px;
        }

        /* Akhlaq & Result KPI Box (2 distinct lines) */
        .akhlaq-box {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1.1fr;
          gap: 8px;
          align-items: center;
          margin-top: 10px;
          background: #fefce8;
          border: 1.5px solid #fef08a;
          padding: 8px 12px;
          border-radius: 6px;
          position: relative;
          z-index: 1;
        }
        .akhlaq-text-col {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .akhlaq-line {
          font-size: 11px;
          line-height: 1.35;
          display: flex;
          align-items: baseline;
        }
        .akhlaq-label {
          color: #854d0e;
          font-weight: 800;
          flex-shrink: 0;
        }
        .akhlaq-val {
          color: #166534;
          font-weight: 700;
          margin-left: 5px;
        }

        .kpi-cell {
          text-align: center;
          background: #ffffff;
          border: 1px solid #fef08a;
          border-radius: 4px;
          padding: 4px 5px;
        }
        .kpi-cell-lbl {
          font-size: 9.5px;
          font-weight: 700;
          color: #854d0e;
          text-transform: uppercase;
        }
        .kpi-cell-val {
          font-size: 14px;
          font-weight: 800;
          color: #065f46;
          margin-top: 2px;
        }
        .text-pass { color: #166534; }
        .text-fail { color: #dc2626; }
        .text-remark { 
          font-size: 11.5px; 
          font-weight: 700; 
          color: #065f46; 
          line-height: 1.2; 
        }

        .dua-footer {
          text-align: center;
          font-size: 11px;
          color: #065f46;
          font-weight: 700;
          margin-top: 12px;
          font-family: 'Amiri', 'Hind Siliguri', serif;
          position: relative;
          z-index: 1;
        }
        .madrasa-sigs {
          display: flex;
          justify-content: space-between;
          margin-top: 28px;
          padding: 0 20px;
          position: relative;
          z-index: 1;
        }
        .m-sig {
          text-align: center;
          width: 140px;
          border-top: 1.5px solid #065f46;
          padding-top: 4px;
          font-size: 11px;
          font-weight: 700;
          color: #065f46;
        }

        @media print {
          @page { size: A4 portrait; margin: 7mm; }
          body { padding: 0; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .page { border: 3px double #065f46 !important; outline: 1px solid #d97706 !important; outline-offset: -5px; min-height: 98vh; }
          .madrasa-header { border-bottom: 2px solid #065f46 !important; }
          .table-container th { background: #065f46 !important; color: #ffffff !important; }
          .sanad-badge { background: #065f46 !important; color: #fef3c7 !important; border: 1px solid #d97706 !important; }
          .m-sig { border-top: 1.5px solid #065f46 !important; color: #065f46 !important; }
        }
      </style>
    </head>
    <body class="${fontClass}">
      <div class="page">
        <!-- Watermark Logo -->
        <div class="watermark-logo-box">
          ${logoWatermark ? `<img src="${logoWatermark}" class="watermark-logo-img" alt="Watermark" />` : ''}
        </div>

        <div class="bismillah">بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
        <div class="madrasa-header" style="${printHeader ? '' : 'visibility:hidden;'}">
          <h1 class="madrasa-name">${isBn ? (info.schoolNameBn || info.schoolName) : (info.schoolName || info.schoolNameBn)}</h1>
          <p class="madrasa-sub">${isBn ? (info.address_bn || info.address || 'শিক্ষা ও আদর্শের মিলনমেলা') : (info.address_en || info.address || 'Center of Islamic Education & Moral Excellence')}</p>
          <div class="sanad-badge">${isBn ? 'নূরানী ও কওমি বিভাগ — মূল্যায়ন ও ফলাফল পত্র' : 'NOORANI & QAWMI SECTION — EVALUATION & TRANSCRIPT'}</div>
          <div class="exam-session-line">
            ${examName} • ${isBn ? 'শিক্ষাবর্ষ:' : 'Academic Session:'} ${selYear}
          </div>
        </div>

        <!-- Student Meta, Grading Chart, QR -->
        <div class="madrasa-meta-wrap">
          <div class="student-box-madrasa">
            <div class="meta-item"><span class="meta-label">${isBn ? 'তালিবুল ইলম (শিক্ষার্থী):' : 'Student Name:'}</span> <strong class="meta-val">${studentName}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'শ্রেণি / জামাত:' : 'Class / Jamat:'}</span> <strong class="meta-val">${selectedStudent.aClass || '-'}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'পিতার নাম:' : "Father's Name:"}</span> <strong class="meta-val">${fatherName}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'শাখা / বিভাগ:' : 'Section / Group:'}</span> <strong class="meta-val">${selectedStudent.aSection || (isBn ? 'হিফজ / কিতাব' : 'General')}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'মাতার নাম:' : "Mother's Name:"}</span> <strong class="meta-val">${motherName}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'দাখেলা / রোল নং:' : 'Roll No.:'}</span> <strong class="meta-val">${selectedStudent.aRoll || '-'}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No:'}</span> <strong class="meta-val">${selectedStudent.aRegId || '-'}</strong></div>
            <div class="meta-item"><span class="meta-label">${isBn ? 'শিক্ষাবর্ষ:' : 'Academic Year:'}</span> <strong class="meta-val">${selYear}</strong></div>
          </div>

          <div class="madrasa-right-panel">
            <table class="madrasa-grade-table">
              <thead>
                <tr>
                  <th>${isBn ? 'মান' : 'Grade'}</th>
                  <th>${isBn ? 'নম্বর ব্যাপ্তি' : 'Marks'}</th>
                  <th>${isBn ? 'পয়েন্ট' : 'Point'}</th>
                </tr>
              </thead>
              <tbody>
                ${safeGradeRows}
              </tbody>
            </table>

            <div class="madrasa-qr-box">
              <img src="${qrUrl}" class="madrasa-qr-img" alt="QR Verify" />
              <div class="madrasa-qr-text">${isBn ? 'সনদ যাচাই QR' : 'Scan to Verify'}</div>
            </div>
          </div>
        </div>

        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th style="width:38px;">${L.sl || (isBn ? 'ক্রমিক' : 'Sl')}</th>
                <th>${isBn ? 'কিতাব / বিষয়ের নাম' : 'Subject / Kitab'}</th>
                <th style="width:70px;">${isBn ? 'পূর্ণমান' : 'Full Marks'}</th>
                <th style="width:75px;">${isBn ? 'প্রাপ্ত নম্বর' : 'Obtained'}</th>
                <th style="width:70px;">${isBn ? 'সর্বোচ্চ' : 'Highest'}</th>
                <th style="width:65px;">${isBn ? 'মান (Grade)' : 'Grade'}</th>
                <th style="width:65px;">${isBn ? 'পয়েন্ট' : 'Point'}</th>
                <th style="width:90px;">${isBn ? 'জিপিএ (ঐচ্ছিক ছাড়া)' : 'GPA (Excl. 4th)'}</th>
                <th style="width:90px;">${isBn ? 'মোট জিপিএ' : 'Total GPA'}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>

        <!-- Akhlaq, Namaz & Result Evaluation Box (2 distinct lines) -->
        <div class="akhlaq-box">
          <div class="akhlaq-text-col">
            <div class="akhlaq-line">
              <strong class="akhlaq-label">${isBn ? 'আখলাক ও শিষ্টাচার:' : 'Character & Conduct:'}</strong>
              <span class="akhlaq-val">${akhlaqText}</span>
            </div>
            <div class="akhlaq-line">
              <strong class="akhlaq-label">${isBn ? 'নামাজ ও আমল:' : 'Salah & Practice:'}</strong>
              <span class="akhlaq-val">${namazText}</span>
            </div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-cell-lbl">${isBn ? 'মোট প্রাপ্ত নম্বর' : 'Total Marks'}</div>
            <div class="kpi-cell-val">${myResult.totalMarks || 0}</div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-cell-lbl">${isBn ? 'ফলাফল মান ও জিপিএ' : 'Grade & GPA'}</div>
            <div class="kpi-cell-val ${isPassed ? 'text-pass' : 'text-fail'}">
              ${myResult.finalGrade} (${Number(myResult.finalGPA || 0).toFixed(2)})
            </div>
          </div>

          <div class="kpi-cell">
            <div class="kpi-cell-lbl">${isBn ? 'মূল্যায়ন মন্তব্য' : 'Remarks'}</div>
            <div class="kpi-cell-val text-remark">
              ${finalRemark || (isPassed ? (isBn ? 'উত্তীর্ণ' : 'Passed') : (isBn ? 'অনুত্তীর্ণ' : 'Failed'))}
            </div>
          </div>
        </div>

        <div class="dua-footer">
          ${isBn 
            ? `"رَبِّ زِدْنِي عِلْمًا" — আল্লাহ তা'আলা তালিবুল ইলমকে দ্বীনি ইলমে প্রজ্ঞা ও উত্তম চরিত্র দান করুন। আমিন।` 
            : `"رَبِّ زِدْنِي عِلْمًا" — May Allah bless the student with beneficial knowledge and noble character.`}
        </div>

        <div class="madrasa-sigs" style="${printFooter ? '' : 'visibility:hidden;'}">
          <div class="m-sig">${isBn ? 'উস্তাদ / শ্রেণি শিক্ষক' : 'Class Teacher'}</div>
          <div class="m-sig">${isBn ? "নাজেমে তা'লীমাত" : 'Nazim-e-Taleemat'}</div>
          <div class="m-sig">${isBn ? 'মুহতামিম / প্রিন্সিপাল' : 'Muhtamim / Principal'}</div>
        </div>
      </div>
      <script>
        window.addEventListener('load', () => {
          const imgs = Array.from(document.images);
          Promise.all(imgs.map(img => {
            if (img.complete) return Promise.resolve();
            return new Promise(res => { img.onload = res; img.onerror = res; });
          })).then(() => {
            setTimeout(() => window.print(), 350);
          });
        });
      </script>
    </body>
    </html>`;
  }

  // 5. CREATIVE KIDS / KINDERGARTEN TEMPLATE (কিন্ডারগার্টেন ও কেজি মডেল)
  const gpa = Number(myResult.finalGPA || 0);
  const grade = (myResult.finalGrade || '').trim().toUpperCase();
  const isFail = !isPassed || grade === 'F' || (myResult.failCount && myResult.failCount > 0);

  let attendanceText = '';
  let creativityText = '';
  let defaultRemarkText = '';

  if (isBn) {
    if (isFail) {
      attendanceText = 'উপস্থিতিতে যত্ন ও নিয়মিত হওয়া প্রয়োজন';
      creativityText = 'বিশেষ উৎসাহ ও দিকনির্দেশনা আবশ্যক';
      defaultRemarkText = 'পড়াশোনায় বিশেষ মনোযোগ ও নিয়মিত অনুশীলন জরুরি।';
    } else if (grade === 'A+' || gpa >= 5) {
      attendanceText = 'নিয়মিত ও অত্যন্ত মনোযোগী';
      creativityText = 'অসাধারণ উদ্ভাবনী ও স্বতঃস্ফূর্ত';
      defaultRemarkText = 'অসাধারণ ফলাফল! শিশুর এই মেধা ও আগ্রহ সত্যিই প্রশংসনীয়।';
    } else if (grade === 'A' || gpa >= 4) {
      attendanceText = 'নিয়মিত ও সুশৃঙ্খল';
      creativityText = 'খুব সুন্দর ও কর্মচঞ্চল';
      defaultRemarkText = 'চমৎকার ফলাফল। শ্রেণিকক্ষে সক্রিয় অংশগ্রহণ বজায় রাখুক।';
    } else if (grade === 'A-' || gpa >= 3.5) {
      attendanceText = 'সন্তোষজনক ও অনুগত';
      creativityText = 'উদ্যমী ও আগ্রহী';
      defaultRemarkText = 'ভালো হয়েছে। বর্ণমালা ও হাতের লেখায় আরেকটু যত্ন নিলে আরো ভালো করবে।';
    } else if (grade === 'B' || gpa >= 3) {
      attendanceText = 'সন্তোষজনক';
      creativityText = 'ভালো আগ্রহ ও বিকাশমান';
      defaultRemarkText = 'সন্তোষজনক অগ্রগতি। নিয়মিত পাঠাভ্যাস অব্যাহত রাখা প্রয়োজন।';
    } else {
      attendanceText = 'নিয়মিত উপস্থিতিতে আরও যত্নবান হতে হবে';
      creativityText = 'উৎসাহ ও নিয়মিত চর্চা প্রয়োজন';
      defaultRemarkText = 'নিয়মিত অনুশীলনের মাধ্যমে আরো উন্নতির সুযোগ রয়েছে।';
    }
  } else {
    if (isFail) {
      attendanceText = 'Needs Better Regularity & Care';
      creativityText = 'Needs Guidance & Encouragement';
      defaultRemarkText = 'Requires special care and steady practice at home.';
    } else if (grade === 'A+' || gpa >= 5) {
      attendanceText = 'Regular, Punctual & Highly Attentive';
      creativityText = 'Outstanding, Creative & Enthusiastic';
      defaultRemarkText = 'Outstanding performance! Keep up the wonderful learning spirit.';
    } else if (grade === 'A' || gpa >= 4) {
      attendanceText = 'Regular & Well-Disciplined';
      creativityText = 'Very Active & Imaginative';
      defaultRemarkText = 'Great result. Very cooperative and active in class activities.';
    } else if (grade === 'A-' || gpa >= 3.5) {
      attendanceText = 'Satisfactory & Well Behaved';
      creativityText = 'Enthusiastic & Interested';
      defaultRemarkText = 'Good progress. Practice reading and handwriting regularly.';
    } else if (grade === 'B' || gpa >= 3) {
      attendanceText = 'Satisfactory';
      creativityText = 'Developing Skills & Good Effort';
      defaultRemarkText = 'Satisfactory progress. Continue steady daily learning.';
    } else {
      attendanceText = 'Needs Improvement in Regularity';
      creativityText = 'Needs Encouragement & Practice';
      defaultRemarkText = 'Needs more focus and steady guidance to improve.';
    }
  }

  const studentPhoto = selectedStudent.photoUrl || selectedStudent.imageUrl || selectedStudent.profileImg || selectedStudent.image || selectedStudent.photo || '';

  return `<!DOCTYPE html>
  <html lang="${isBn ? 'bn' : 'en'}">
  <head>
    <meta charset="UTF-8">
    <title>${isBn ? 'ফলাফল ও মূল্যায়ন পত্র' : 'Evaluation & Report Card'} - ${studentName}</title>
    <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700;800&family=Quicksand:wght@600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
    <style>
      ${baseCss}
      .page {
        border: 3.5px solid #f43f5e;
        border-radius: 14px;
        padding: 16px 20px;
        min-height: 98vh;
        position: relative;
        background: #ffffff;
        box-sizing: border-box;
      }
      .watermark-logo-box {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 340px;
        height: 340px;
        opacity: 0.15;
        pointer-events: none;
        z-index: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .watermark-logo-img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .watermark-text-box {
        position: absolute;
        top: 52%;
        left: 50%;
        transform: translate(-50%, -50%) rotate(-25deg);
        font-size: 46px;
        font-weight: 800;
        color: rgba(225, 29, 72, 0.04);
        white-space: nowrap;
        z-index: 0;
        pointer-events: none;
      }
      .kid-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%);
        border: 1.5px solid #f43f5e;
        border-radius: 10px;
        padding: 10px 16px;
        margin-bottom: 12px;
        position: relative;
        z-index: 1;
      }
      .kid-title { font-size: 22px; font-weight: 800; color: #e11d48; margin: 0; }
      .kid-sub { font-size: 11.5px; color: #881337; margin: 2px 0 0 0; }
      .fun-badge {
        background: #f43f5e;
        color: #ffffff;
        padding: 3px 14px;
        border-radius: 9999px;
        font-size: 11.5px;
        font-weight: 700;
        display: inline-block;
        margin-top: 4px;
        letter-spacing: 0.3px;
      }
      .kid-tag {
        font-size: 10px;
        font-weight: 700;
        color: #9d174d;
        background: #ffffff;
        border: 1px solid #fbcfe8;
        padding: 2px 8px;
        border-radius: 12px;
        display: inline-block;
        margin-top: 3px;
      }

      /* Student Profile Strip with Photo */
      .kid-profile-strip {
        display: flex;
        gap: 12px;
        align-items: stretch;
        margin-bottom: 12px;
        position: relative;
        z-index: 1;
      }
      .kid-photo-wrap {
        width: 78px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .kid-photo {
        width: 76px;
        height: 86px;
        object-fit: cover;
        border-radius: 8px;
        border: 2px solid #f43f5e;
        padding: 1px;
        background: #ffffff;
      }
      .kid-photo-placeholder {
        width: 76px;
        height: 86px;
        border-radius: 8px;
        border: 2px dashed #f43f5e;
        background: #fff1f2;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
        font-weight: 800;
        color: #e11d48;
      }
      .kid-student-box {
        flex: 1;
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 6px 14px;
        background: #fdf2f8;
        border: 1.5px solid #fbcfe8;
        border-radius: 8px;
        padding: 8px 14px;
        font-size: 11.5px;
      }
      .k-lbl {
        color: #9d174d;
        font-weight: 700;
        font-size: 11px;
      }
      .k-val {
        color: #0f172a;
        font-weight: 700;
        margin-left: 4px;
      }

      /* Marks Table */
      .table-container {
        position: relative;
        z-index: 1;
      }
      .table-container th {
        background: #e11d48;
        color: #ffffff;
        font-weight: 700;
        border-color: #be123c;
        font-size: 11px;
        padding: 5px 4px;
      }
      .table-container td {
        padding: 4.5px 6px;
        font-size: 11.5px;
      }

      /* High-Contrast Bottom Assessment Cards */
      .creative-badges {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        margin-top: 12px;
        position: relative;
        z-index: 1;
      }
      .c-badge {
        background: #ffffff;
        border: 1.5px solid #cbd5e1;
        border-radius: 8px;
        padding: 8px 12px;
        text-align: center;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
      }
      .c-badge-title { 
        font-size: 11px; 
        font-weight: 800; 
        color: #9d174d;
        border-bottom: 1px solid #f1f5f9;
        padding-bottom: 4px;
        margin-bottom: 5px;
        text-transform: uppercase;
        letter-spacing: 0.2px;
      }
      .c-badge-eval { 
        font-size: 12px; 
        font-weight: 700; 
        color: #1e293b;
        line-height: 1.35;
      }
      .c-highlight {
        color: ${isPassed ? '#15803d' : '#dc2626'};
      }

      .kid-sigs {
        display: flex;
        justify-content: space-between;
        margin-top: 30px;
        padding: 0 20px;
        position: relative;
        z-index: 1;
      }
      .kid-sig {
        text-align: center;
        width: 150px;
        border-top: 1.5px dashed #f43f5e;
        padding-top: 4px;
        font-size: 11.5px;
        font-weight: 700;
        color: #be123c;
      }

      @media print {
        @page { size: A4 portrait; margin: 7mm; }
        body { padding: 0; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .page { border: 2.5px solid #f43f5e !important; min-height: 98vh; }
        .kid-header { border: 1.5px solid #f43f5e !important; background: #fff1f2 !important; }
        .table-container th { background: #e11d48 !important; color: #ffffff !important; }
        .c-badge { border: 1.5px solid #cbd5e1 !important; background: #ffffff !important; }
        .kid-sig { border-top: 1.5px dashed #f43f5e !important; color: #be123c !important; }
      }
    </style>
  </head>
  <body class="${fontClass}">
    <div class="page">
      <!-- Watermark Logo -->
      <div class="watermark-logo-box">
        ${logoWatermark ? `<img src="${logoWatermark}" class="watermark-logo-img" alt="Watermark" />` : ''}
      </div>

      <div class="kid-header" style="${printHeader ? '' : 'visibility:hidden;'}">
        <div style="display:flex; align-items:center; gap:14px;">
          ${info.logo ? `<img src="${info.logo}" style="width:60px; height:60px; object-fit:contain;" alt="logo" />` : ''}
          <div>
            <h1 class="kid-title">${isBn ? (info.schoolNameBn || info.schoolName) : (info.schoolName || info.schoolNameBn)}</h1>
            <p class="kid-sub">${isBn ? (info.address_bn || info.address_en || info.address || 'প্লে, নার্সারি ও কেজি বিভাগ') : (info.address_en || info.address_bn || info.address || 'Play, Nursery & Kindergarten Section')}</p>
            <div class="fun-badge">${isBn ? `ফলাফল ও মূল্যায়ন পত্র • ${selYear}` : `Evaluation & Report Card • ${selYear}`}</div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:16px; font-weight:800; color:#e11d48;">${examName}</div>
          <div style="font-size:12px; font-weight:700; color:#475569; margin-top:3px;">
            ${isBn ? 'শিক্ষাবর্ষ:' : 'Academic Session:'} ${selYear}
          </div>
          <div class="kid-tag">${isBn ? 'কিন্ডারগার্টেন ও কেজি শাখা' : 'Kindergarten & Pre-Primary'}</div>
        </div>
      </div>

      <!-- Student Profile Strip with Photo -->
      <div class="kid-profile-strip">
        <div class="kid-photo-wrap">
          ${studentPhoto 
            ? `<img src="${studentPhoto}" class="kid-photo" alt="Photo" />` 
            : `<div class="kid-photo-placeholder">${(studentName[0] || 'S').toUpperCase()}</div>`
          }
        </div>
        <div class="kid-student-box">
          <div><span class="k-lbl">${isBn ? 'শিক্ষার্থীর নাম:' : 'Student Name:'}</span> <strong class="k-val">${studentName}</strong></div>
          <div><span class="k-lbl">${isBn ? 'শ্রেণি:' : 'Class:'}</span> <strong class="k-val">${selectedStudent.aClass || 'Play/KG'}</strong></div>
          <div><span class="k-lbl">${isBn ? 'পিতার নাম:' : "Father's Name:"}</span> <strong class="k-val">${fatherName}</strong></div>
          <div><span class="k-lbl">${isBn ? 'রোল নং:' : 'Roll No.:'}</span> <strong class="k-val">${selectedStudent.aRoll || '-'}</strong></div>
          <div><span class="k-lbl">${isBn ? 'মাতার নাম:' : "Mother's Name:"}</span> <strong class="k-val">${motherName}</strong></div>
          <div><span class="k-lbl">${isBn ? 'শাখা:' : 'Section:'}</span> <strong class="k-val">${selectedStudent.aSection || (isBn ? 'সাধারণ' : 'General')}</strong></div>
          <div><span class="k-lbl">${isBn ? 'রেজিস্ট্রেশন নং:' : 'Registration No:'}</span> <strong class="k-val">${selectedStudent.aRegId || '-'}</strong></div>
          <div><span class="k-lbl">${isBn ? 'মেধা স্থান:' : 'Merit Position:'}</span> <strong class="k-val">#${myResult.rank || (isBn ? '১ম' : '1st')}</strong></div>
        </div>
      </div>

      <div class="table-container">
        <table>
          <thead>
            <tr>
              <th style="width:38px;">${L.sl || (isBn ? 'ক্রমিক' : 'Sl')}</th>
              <th>${isBn ? 'পাঠ / বিষয়' : 'Subject / Activity'}</th>
              <th style="width:70px;">${isBn ? 'পূর্ণমান' : 'Full Marks'}</th>
              <th style="width:75px;">${isBn ? 'অর্জিত নম্বর' : 'Obtained'}</th>
              <th style="width:70px;">${isBn ? 'সর্বোচ্চ' : 'Highest'}</th>
              <th style="width:65px;">${isBn ? 'গ্রেড' : 'Grade'}</th>
              <th style="width:65px;">${isBn ? 'পয়েন্ট' : 'Point'}</th>
              <th style="width:90px;">${isBn ? 'জিপিএ (ঐচ্ছিক ছাড়া)' : 'GPA (Excl. 4th)'}</th>
              <th style="width:90px;">${isBn ? 'মোট জিপিএ' : 'Total GPA'}</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>

      <!-- High-Contrast Assessment Cards -->
      <div class="creative-badges">
        <div class="c-badge">
          <div class="c-badge-title">${isBn ? 'উপস্থিতি ও নিয়মানুবর্তিতা' : 'Attendance & Conduct'}</div>
          <div class="c-badge-eval">${attendanceText}</div>
        </div>
        <div class="c-badge">
          <div class="c-badge-title">${isBn ? 'সৃজনশীলতা ও সহপাঠ্য' : 'Creativity & Co-curricular'}</div>
          <div class="c-badge-eval">${creativityText}</div>
        </div>
        <div class="c-badge">
          <div class="c-badge-title">${isBn ? 'ফলাফল ও শিক্ষক মন্তব্য' : "Result & Teacher's Remarks"}</div>
          <div class="c-badge-eval c-highlight">${finalRemark || defaultRemarkText}</div>
        </div>
      </div>

      <div class="kid-sigs" style="${printFooter ? '' : 'visibility:hidden;'}">
        <div class="kid-sig">${isBn ? 'শ্রেণি শিক্ষক / শিক্ষিকা' : 'Class Teacher'}</div>
        <div class="kid-sig">${isBn ? 'অভিভাবকের স্বাক্ষর' : "Guardian's Signature"}</div>
        <div class="kid-sig">${isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Principal / Headmaster'}</div>
      </div>
    </div>
    <script>
      window.addEventListener('load', () => {
        const imgs = Array.from(document.images);
        Promise.all(imgs.map(img => {
          if (img.complete) return Promise.resolve();
          return new Promise(res => { img.onload = res; img.onerror = res; });
        })).then(() => {
          setTimeout(() => window.print(), 350);
        });
      });
    </script>
  </body>
  </html>`;
}
