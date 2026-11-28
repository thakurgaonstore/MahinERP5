import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, query, where, getDocs, orderBy, doc, getDoc, limit } from 'firebase/firestore';
import styles from './AdmitIdCardGenerator.module.css';
import { useAuth } from '../context/AuthContext';
import QRCode from 'qrcode';

const AdmitIdCardGenerator = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [schoolInfo, setSchoolInfo] = useState({});
  
  const [classesList, setClassesList] = useState([]);
  const [form, setForm] = useState({
    year: new Date().getFullYear().toString(),
    className: '',
    section: '',
    exam: '1st Term Examination',
    rolls: 'all',
    lang: 'bn',
    cardSide: 'both',
    customIdBg: '',
    customIdBackBg: ''
  });
  const [loading, setLoading] = useState(false);

  const fetchConfigs = async () => {
    if (!schoolId) return;
    try {
      // School Info
      const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (schoolSnap.exists()) setSchoolInfo(schoolSnap.data());

      // Classes
      let loadedClasses = [];
      const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
      if (acadSnap.exists()) {
        const data = acadSnap.data();
        if (data.classes && data.classes.length > 0) {
          loadedClasses = data.classes;
        }
      }

      // Fallback 1: Extract unique classes from students collection if academic settings has no classes
      if (!loadedClasses || loadedClasses.length === 0) {
        try {
          const stSnap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(250)));
          const classMap = new Map();
          stSnap.forEach(d => {
            const s = d.data();
            if (s.aClass) {
              if (!classMap.has(s.aClass)) classMap.set(s.aClass, new Set());
              if (s.aSection) classMap.get(s.aClass).add(s.aSection);
            }
          });
          if (classMap.size > 0) {
            loadedClasses = Array.from(classMap.entries()).map(([cName, secSet]) => ({
              name: cName,
              section: Array.from(secSet).join(',')
            }));
          }
        } catch (err) {
          console.error("Error fetching students for class fallback:", err);
        }
      }

      // Fallback 2: Standard classes if still empty
      if (!loadedClasses || loadedClasses.length === 0) {
        const defaultNames = ['Play', 'Nursery', 'KG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];
        loadedClasses = defaultNames.map(name => ({ name, section: 'A,B' }));
      }

      setClassesList(loadedClasses);
    } catch (err) {
      console.error('Error fetching configs:', err);
    }
  };

  useEffect(() => {
    if (schoolId) fetchConfigs();
  }, [schoolId]);

  const toBanglaNum = (num) => {
    const bn = {'0':'০','1':'১','2':'২','3':'৩','4':'৪','5':'৫','6':'৬','7':'৭','8':'৮','9':'৯'};
    return String(num ?? '').replace(/\d/g, d => bn[d]);
  };

  const EXAM_NAMES_BN = {
    '1st Term Examination': '১ম সাময়িক পরীক্ষা',
    '2nd Term Examination': '২য় সাময়িক পরীক্ষা',
    'Final Examination': 'বার্ষিক পরীক্ষা',
    'Test Examination': 'নির্বাচনী পরীক্ষা'
  };

  const handleGenerate = async (type) => {
    if (!form.className) return alert("শ্রেণি নির্বাচন করুন!");
    setLoading(true);

    try {
      let qSt;
      if (form.section) {
        qSt = query(collection(db, 'schools', schoolId, 'students'), 
          where('aClass', '==', form.className),
          where('aSection', '==', form.section)
        );
      } else {
        qSt = query(collection(db, 'schools', schoolId, 'students'), 
          where('aClass', '==', form.className)
        );
      }
      const stSnap = await getDocs(qSt);
      let students = [];
      stSnap.forEach(d => students.push({ id: d.id, ...d.data() }));

      if (form.rolls.toLowerCase() !== 'all') {
        const rollArray = form.rolls.split(',').map(r => r.trim());
        students = students.filter(st => rollArray.includes(String(st.aRoll)));
      }

      if (students.length === 0) {
        alert("নির্বাচিত শ্রেণিতে কোনো শিক্ষার্থী পাওয়া যায়নি!");
        setLoading(false);
        return;
      }

      // Sort by roll
      students.sort((a, b) => Number(a.aRoll || 0) - Number(b.aRoll || 0));

      if (type === 'id') await printIDCards(students);
      else if (type === 'admit') printAdmitCards(students);

    } catch (e) {
      console.error(e);
      alert("Error generating cards");
    }
    setLoading(false);
  };

  // ==========================================
  // 1. ID CARDS PRINT
  // ==========================================
  const printIDCards = async (students) => {
    const lang = form.lang;
    const cardSide = form.cardSide || 'both'; // 'both' | 'front'
    const T = { 
      bn: { 
        cardTitle: 'শিক্ষার্থী পরিচয়পত্র',
        name: 'নাম:', 
        id: 'আইডি নং:',
        class: 'শ্রেণি:', 
        section: 'শাখা:', 
        roll: 'রোল:', 
        blood: 'রক্তের গ্রুপ:', 
        father: 'পিতার নাম:', 
        mobile: 'মোবাইল:', 
        principal: 'অধ্যক্ষের স্বাক্ষর', 
        authorized: 'কর্তৃপক্ষের স্বাক্ষর',
        qrTitle: 'হাজিরা ও পরিচয় যাচাই QR', 
        scan: 'স্ক্যান করে তথ্য যাচাই করুন', 
        valid: 'কার্ডের মেয়াদ:', 
        year: 'শিক্ষাবর্ষ:', 
        contact: 'ফোন:', 
        email: 'ইমেইল:',
        web: 'ওয়েব:',
        rulesTitle: 'সাধারণ নির্দেশনাবলী:',
        r1: '১. এই পরিচয়পত্রটি বিদ্যালয়ে সর্বদা সাথে রাখা আবশ্যক।',
        r2: '২. কার্ডটি হারিয়ে গেলে অবিলম্বে কর্তৃপক্ষকে জানাতে হবে।',
        r3: '৩. এই কার্ডটি অন্য কারো নিকট হস্তান্তরযোগ্য নয়।',
        r4: '৪. কার্ডটি পাওয়া গেলে বিদ্যালয় অফিসে জমা দেওয়ার অনুরোধ রইল।'
      }, 
      en: { 
        cardTitle: 'STUDENT ID CARD',
        name: 'Name:', 
        id: 'Student ID:',
        class: 'Class:', 
        section: 'Section:', 
        roll: 'Roll No:', 
        blood: 'Blood Group:', 
        father: "Father's Name:", 
        mobile: 'Mobile:', 
        principal: 'Principal Signature', 
        authorized: 'Authorized Sign',
        qrTitle: 'Attendance & Verification QR', 
        scan: 'Scan to verify student details', 
        valid: 'Valid Upto:', 
        year: 'Session:', 
        contact: 'Phone:', 
        email: 'Email:',
        web: 'Web:',
        rulesTitle: 'Instructions:',
        r1: '1. This card must be carried at all times on campus.',
        r2: '2. Report immediately to the office if lost or damaged.',
        r3: '3. This card is non-transferable.',
        r4: '4. If found, please return to the school office.'
      }
    }[lang];
    
    const schName = lang === 'bn' ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : (schoolInfo.schoolNameEn || schoolInfo.schoolNameBn);
    const sLogo = schoolInfo.logoUrl || '';
    const address = lang === 'bn' ? (schoolInfo.addressBn || schoolInfo.addressEn) : (schoolInfo.addressEn || schoolInfo.addressBn);
    const phone = schoolInfo.phone || '';
    const email = schoolInfo.email || '';
    const website = schoolInfo.website || '';
    const principalSign = schoolInfo.principalSign || '';
    const authoritySign = schoolInfo.authoritySign || schoolInfo.authSign || schoolInfo.headmasterSign || schoolInfo.principalSign || '';
    const displayYear = lang === 'bn' ? toBanglaNum(form.year || schoolInfo.currentSession || new Date().getFullYear()) : (form.year || schoolInfo.currentSession || new Date().getFullYear());
    
    const frontBg = form.customIdBg || schoolInfo.idCardBg || '';
    const backBg = form.customIdBackBg || schoolInfo.idCardBackBg || frontBg || '';

    // Generate Base64 QR code for each student upfront for instant rendering
    const qrMap = {};
    await Promise.all(students.map(async st => {
      const stReg = st.aRegId || st.idCardNo || st.id || st.aRoll || 'ID';
      try {
        qrMap[st.id] = await QRCode.toDataURL(String(stReg), { width: 140, margin: 1 });
      } catch (e) {
        qrMap[st.id] = '';
      }
    }));

    let allCardsHTML = '';
    
    students.forEach(st => {
      const stName = lang === 'bn' ? (st.aNameBn || st.aNameEn) : (st.aNameEn || st.aNameBn);
      const fName = lang === 'bn' ? (st.aFatherBn || st.aFatherEn) : (st.aFatherEn || st.aFatherBn);
      const roll = lang === 'bn' ? toBanglaNum(st.aRoll) : st.aRoll;
      const photoUrl = st.aPhotoUrl || st.photoUrl || 'https://via.placeholder.com/150';
      const stReg = st.aRegId || st.idCardNo || st.id || roll;
      const blood = st.aBlood || '-';
      const mobile = st.aMobile || st.mobile || '-';
      
      const frontHTML = `
        <div class="card card-front ${frontBg ? 'has-bg' : 'default-design'}" ${frontBg ? `style="background-image: url('${frontBg}');"` : ''}>
          <!-- Header -->
          <div class="card-header">
            ${sLogo ? `<img class="school-logo" src="${sLogo}" alt="Logo">` : ''}
            <div class="school-header-text">
              <h2 class="school-title">${schName}</h2>
              ${address ? `<p class="school-address">${address}</p>` : ''}
            </div>
          </div>
          
          <!-- Badge -->
          <div class="card-badge-container">
            <span class="card-badge">${T.cardTitle}</span>
          </div>

          <!-- Body: Photo & Name -->
          <div class="card-body">
            <div class="photo-wrapper">
              <img class="student-photo" src="${photoUrl}" alt="${stName}" onerror="this.src='https://via.placeholder.com/150'">
            </div>
            <div class="student-name">${stName}</div>
            
            <!-- Details Table -->
            <div class="details-box">
              <table class="details-table">
                <tbody>
                  <tr>
                    <td class="lbl">${T.id}</td>
                    <td class="val id-val">${stReg}</td>
                  </tr>
                  <tr>
                    <td class="lbl">${T.class}</td>
                    <td class="val">${st.aClass}${st.aSection ? ` (${st.aSection})` : ''}</td>
                  </tr>
                  <tr>
                    <td class="lbl">${T.roll}</td>
                    <td class="val"><strong>${roll}</strong> &nbsp;|&nbsp; <span class="blood-lbl">${T.blood}</span> <span class="blood-tag">${blood}</span></td>
                  </tr>
                  <tr>
                    <td class="lbl">${T.father}</td>
                    <td class="val">${fName || '-'}</td>
                  </tr>
                  <tr>
                    <td class="lbl">${T.mobile}</td>
                    <td class="val">${mobile}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Footer -->
          <div class="card-footer">
            <div class="session-tag">${T.year} <strong>${displayYear}</strong></div>
            <div class="signature-box">
              ${principalSign ? `<img class="sign-img" src="${principalSign}" alt="Sign">` : '<div class="sign-blank"></div>'}
              <span class="sign-label">${T.principal}</span>
            </div>
          </div>
        </div>
      `;

      const backHTML = `
        <div class="card card-back ${backBg ? 'has-bg' : 'default-design'}" ${backBg ? `style="background-image: url('${backBg}');"` : ''}>
          <!-- Back School Header -->
          <div class="back-school-header">
            ${sLogo ? `<img class="back-logo" src="${sLogo}" alt="Logo">` : ''}
            <div class="back-school-meta">
              <h3 class="back-school-name">${schName}</h3>
              ${address ? `<p class="back-school-addr">${address}</p>` : ''}
              <div class="back-contact-lines">
                ${phone ? `<span>${T.contact} ${phone}</span>` : ''}
                ${email ? `<span>${T.email} ${email}</span>` : ''}
                ${website ? `<span>${T.web} ${website}</span>` : ''}
              </div>
            </div>
          </div>

          <!-- QR Code Section -->
          <div class="qr-box">
            <img class="qr-code-img" src="${qrMap[st.id] || ''}" alt="Attendance QR">
            <div class="qr-text">${T.qrTitle}</div>
            <div class="qr-subtext">${T.scan}</div>
            <div class="qr-id-badge">ID: ${stReg}</div>
          </div>

          <!-- Rules Section -->
          <div class="rules-card">
            <div class="rules-head">${T.rulesTitle}</div>
            <div class="rules-item">${T.r1}</div>
            <div class="rules-item">${T.r2}</div>
            <div class="rules-item">${T.r3}</div>
            <div class="rules-item">${T.r4}</div>
          </div>

          <!-- Back Footer -->
          <div class="back-card-footer">
            <div class="valid-box">
              <span class="valid-text">${T.valid} ${lang === 'bn' ? `৩১ ডিসেম্বর ${displayYear}` : `31 Dec ${displayYear}`}</span>
            </div>
            <div class="auth-sign">
              ${authoritySign ? `<img class="auth-sign-img" src="${authoritySign}" alt="Sign">` : '<div class="auth-sign-blank"></div>'}
              <span class="auth-label">${T.authorized}</span>
            </div>
          </div>
        </div>
      `;

      if (cardSide === 'both') {
        allCardsHTML += `
          <div class="id-card-pair">
            ${frontHTML}
            ${backHTML}
          </div>
        `;
      } else {
        allCardsHTML += `
          <div class="id-card-single">
            ${frontHTML}
          </div>
        `;
      }
    });
    
    const fullHTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Print Student ID Cards - ${schName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700;800&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { 
      size: A4 portrait; 
      margin: 8mm; 
    }
    * { 
      box-sizing: border-box; 
      -webkit-print-color-adjust: exact !important; 
      print-color-adjust: exact !important; 
      color-adjust: exact !important; 
    }
    body { 
      font-family: 'Hind Siliguri', 'Inter', -apple-system, sans-serif; 
      margin: 0; 
      padding: 0; 
      background: #f1f5f9; 
    }
    
    /* Toolbar for preview */
    .no-print-toolbar {
      position: sticky;
      top: 0;
      left: 0;
      right: 0;
      background: #0f172a;
      color: #fff;
      padding: 10px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      z-index: 99999;
      box-shadow: 0 2px 10px rgba(0,0,0,0.25);
    }
    .print-btn {
      background: #2563eb;
      color: #fff;
      border: none;
      padding: 8px 24px;
      font-size: 14px;
      font-weight: 700;
      border-radius: 6px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .print-btn:hover { background: #1d4ed8; }
    .print-tips {
      font-size: 13px;
      color: #94a3b8;
    }
    
    @media print {
      .no-print-toolbar { display: none !important; }
      body { background: transparent !important; }
      .container { padding: 0 !important; }
    }

    .container {
      padding: 15px 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6mm;
    }

    /* PAIR LAYOUT: Foldable / Side-by-side */
    .id-card-pair {
      display: flex;
      flex-direction: row;
      width: 109mm;
      height: 86mm;
      page-break-inside: avoid;
      break-inside: avoid;
      border: 1px dashed #94a3b8;
      border-radius: 5px;
      overflow: hidden;
      background: #ffffff;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      position: relative;
    }

    .id-card-single {
      display: inline-block;
      page-break-inside: avoid;
      break-inside: avoid;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      border-radius: 5px;
      overflow: hidden;
    }

    /* CARD DIMENSIONS (CR-80 Portrait: 54mm x 86mm) */
    .card {
      width: 54mm;
      height: 86mm;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 2.5mm 3mm;
      background: #ffffff;
    }
    
    .card-front {
      border-right: 1px dashed #94a3b8;
    }

    /* BACKGROUND IMAGE STYLES */
    .card.has-bg {
      background-size: 100% 100% !important;
      background-position: center center !important;
      background-repeat: no-repeat !important;
    }

    /* Semi-transparent protective panels when background image is present */
    .card.has-bg .card-header {
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 2px 4px;
    }
    .card.has-bg .details-box {
      background: rgba(255, 255, 255, 0.90);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 3px 5px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.05);
    }
    .card.has-bg .card-footer {
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 2px 4px;
    }
    .card.has-bg .back-school-header {
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 2px 4px;
    }
    .card.has-bg .qr-box {
      background: rgba(255, 255, 255, 0.92);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 3px 4px;
    }
    .card.has-bg .rules-card {
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 3px 5px;
    }
    .card.has-bg .back-card-footer {
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(1.5px);
      border-radius: 4px;
      padding: 2px 4px;
    }

    /* DEFAULT DESIGN (No Background Image) */
    .card.default-design {
      background: #ffffff;
    }
    .card.default-design .card-header {
      background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%);
      color: #ffffff;
      border-radius: 4px;
      padding: 3px 4px;
      margin-bottom: 1px;
    }
    .card.default-design .card-header .school-title {
      color: #ffffff;
    }
    .card.default-design .card-header .school-address {
      color: #cbd5e1;
    }
    .card.default-design .back-school-header {
      background: linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%);
      color: #ffffff;
      border-radius: 4px;
      padding: 3px 4px;
      margin-bottom: 2px;
    }
    .card.default-design .back-school-header .back-school-name {
      color: #ffffff;
    }
    .card.default-design .back-school-header .back-school-addr,
    .card.default-design .back-school-header .back-contact-lines {
      color: #cbd5e1;
    }
    .card.default-design .details-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 2.5px 4px;
    }
    .card.default-design .rules-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 2.5px 4px;
    }

    /* FRONT CARD HEADER */
    .card-header {
      display: flex;
      align-items: center;
      gap: 5px;
      text-align: center;
    }
    .school-logo {
      height: 28px;
      width: 28px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .school-header-text {
      flex: 1;
      overflow: hidden;
    }
    .school-title {
      margin: 0;
      font-size: 9.5px;
      font-weight: 800;
      line-height: 1.15;
      text-transform: uppercase;
      color: #0f172a;
    }
    .school-address {
      margin: 1px 0 0 0;
      font-size: 6.5px;
      line-height: 1.1;
      color: #64748b;
    }

    /* BADGE */
    .card-badge-container {
      text-align: center;
      margin: 1.5px 0;
    }
    .card-badge {
      display: inline-block;
      background: #1e40af;
      color: #ffffff;
      font-size: 7px;
      font-weight: 700;
      letter-spacing: 0.5px;
      padding: 1px 8px;
      border-radius: 8px;
      text-transform: uppercase;
    }

    /* PHOTO & NAME */
    .photo-wrapper {
      width: 23mm;
      height: 27mm;
      margin: 0 auto;
      border: 1.5px solid #1e40af;
      border-radius: 4px;
      overflow: hidden;
      background: #e2e8f0;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
    }
    .student-photo {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .student-name {
      text-align: center;
      font-size: 10.5px;
      font-weight: 800;
      color: #0f172a;
      margin: 2px 0 2px 0;
      line-height: 1.2;
    }

    /* DETAILS TABLE */
    .details-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.8px;
      line-height: 1.35;
    }
    .details-table tr {
      border-bottom: 0.5px solid #f1f5f9;
    }
    .details-table tr:last-child {
      border-bottom: none;
    }
    .details-table td {
      padding: 1px 0;
      vertical-align: middle;
    }
    .details-table .lbl {
      color: #475569;
      font-weight: 600;
      width: 32%;
      white-space: nowrap;
    }
    .details-table .val {
      color: #0f172a;
      font-weight: 600;
    }
    .details-table .id-val {
      color: #1e40af;
      font-weight: 800;
    }
    .blood-tag {
      color: #dc2626;
      font-weight: 800;
    }
    .blood-lbl {
      color: #64748b;
      font-size: 7px;
    }

    /* FRONT FOOTER */
    .card-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 1.5px;
      margin-top: 1.5px;
    }
    .session-tag {
      font-size: 7px;
      color: #475569;
    }
    .session-tag strong {
      color: #0f172a;
    }
    .signature-box {
      text-align: center;
      min-width: 22mm;
    }
    .sign-img {
      max-height: 16px;
      max-width: 22mm;
      display: block;
      margin: 0 auto;
      object-fit: contain;
    }
    .sign-blank {
      height: 14px;
    }
    .sign-label {
      display: block;
      border-top: 1px solid #334155;
      font-size: 6.8px;
      font-weight: 700;
      color: #0f172a;
      padding-top: 1px;
    }

    /* BACK CARD */
    .back-school-header {
      display: flex;
      align-items: center;
      gap: 4px;
      text-align: center;
    }
    .back-logo {
      height: 22px;
      width: 22px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .back-school-meta {
      flex: 1;
      overflow: hidden;
    }
    .back-school-name {
      margin: 0;
      font-size: 9px;
      font-weight: 800;
      line-height: 1.15;
      text-transform: uppercase;
      color: #0f172a;
    }
    .back-school-addr {
      margin: 1px 0 0 0;
      font-size: 6.2px;
      color: #64748b;
      line-height: 1.1;
    }
    .back-contact-lines {
      margin-top: 1px;
      font-size: 6px;
      color: #475569;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px;
      line-height: 1.1;
    }

    /* QR BOX */
    .qr-box {
      text-align: center;
      margin: 2px 0;
    }
    .qr-code-img {
      width: 23mm;
      height: 23mm;
      display: block;
      margin: 0 auto;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 1.5px;
      background: #ffffff;
    }
    .qr-text {
      font-size: 7px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 1.5px;
    }
    .qr-subtext {
      font-size: 5.8px;
      color: #64748b;
    }
    .qr-id-badge {
      display: inline-block;
      background: #e0f2fe;
      color: #0369a1;
      font-size: 7px;
      font-weight: 800;
      padding: 0.5px 6px;
      border-radius: 4px;
      margin-top: 1px;
    }

    /* RULES */
    .rules-card {
      margin: 2px 0;
    }
    .rules-head {
      font-size: 6.8px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 1.5px;
    }
    .rules-item {
      font-size: 6.2px;
      line-height: 1.25;
      color: #334155;
      margin-bottom: 1px;
    }

    /* BACK FOOTER */
    .back-card-footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 1.5px;
      margin-top: 1.5px;
    }
    .valid-box {
      font-size: 6.8px;
      font-weight: 700;
      color: #0f172a;
    }
    .auth-sign {
      text-align: center;
      min-width: 22mm;
    }
    .auth-sign-img {
      max-height: 16px;
      max-width: 22mm;
      display: block;
      margin: 0 auto;
      object-fit: contain;
    }
    .auth-sign-blank {
      height: 14px;
    }
    .auth-label {
      display: block;
      border-top: 1px solid #334155;
      font-size: 6.8px;
      font-weight: 700;
      color: #0f172a;
      padding-top: 1px;
    }
  </style>
</head>
<body>
  <div class="no-print-toolbar">
    <div class="print-tips">
      💡 <strong>টিপস:</strong> দুই পাশ একসাথে প্রিন্ট হবে। প্রিন্ট শেষে মাঝখানের ড্যাশ (----) লাইন বরাবর ভাঁজ করে লেমিনেশন করুন।
    </div>
    <button class="print-btn" onclick="window.print()">
      🖨️ প্রিন্ট করুন (Print Now)
    </button>
  </div>
  <div class="container">
    ${allCardsHTML}
  </div>
  <script>
    window.addEventListener('load', () => {
      const imgs = Array.from(document.images);
      Promise.all(imgs.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(res => { img.onload = res; img.onerror = res; });
      })).then(() => {
        setTimeout(() => {
          window.print();
        }, 350);
      });
    });
  </script>
</body>
</html>`;

    const w = window.open('','_blank'); 
    w.document.write(fullHTML); 
    w.document.close();
  };

  // ==========================================
  // 2. ADMIT CARDS PRINT
  // ==========================================
  const printAdmitCards = (students) => {
    const lang = form.lang;
    const year = form.year;
    const examName = form.exam;

    const L = {
      bn: {
        title: 'প্রবেশপত্র (Admit Card)',
        name: 'শিক্ষার্থীর নাম',
        class: 'শ্রেণি',
        roll: 'রোল',
        reg: 'রেজিস্ট্রেশন',
        father: 'পিতার নাম',
        mother: 'মাতার নাম',
        sign1: 'শ্রেণি শিক্ষকের স্বাক্ষর',
        sign2: 'অধ্যক্ষের স্বাক্ষর',
        rulesTitle: 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:',
        rules: [
          '১. পরীক্ষা শুরুর অন্তত ১৫ মিনিট পূর্বে অবশ্যই পরীক্ষার হলে প্রবেশ করতে হবে।',
          '২. প্রবেশপত্র ছাড়া কোনো অবস্থাতেই পরীক্ষায় অংশগ্রহণ করতে দেওয়া হবে না।',
          '৩. পরীক্ষার হলে মোবাইল ফোন বা কোনো অননুমোদিত ডিজিটাল ডিভাইস সম্পূর্ণ নিষিদ্ধ।'
        ]
      },
      en: {
        title: 'Admit Card',
        name: 'Student Name',
        class: 'Class',
        roll: 'Roll No',
        reg: 'Reg ID',
        father: "Father's Name",
        mother: "Mother's Name",
        sign1: 'Class Teacher',
        sign2: 'Principal Signature',
        rulesTitle: 'Exam Instructions:',
        rules: [
          '1. Candidates must arrive at the hall 15 minutes before the exam.',
          '2. No student will be allowed to sit for exam without Admit Card.',
          '3. Mobile phones and unauthorized materials are strictly prohibited.'
        ]
      }
    }[lang];

    const schName = lang === 'bn' ? (schoolInfo.schoolNameBn || schoolInfo.schoolNameEn) : schoolInfo.schoolNameEn;
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || '';
    
    let examNameDisplay = examName; 
    if (lang === 'bn' && EXAM_NAMES_BN[examName]) examNameDisplay = EXAM_NAMES_BN[examName];
    const displayYear = lang === 'bn' ? toBanglaNum(year) : year;

    let allCardsHTML = '';
    students.forEach(s => {
        const stName = lang === 'bn' ? (s.aNameBn || s.aNameEn) : s.aNameEn;
        const fName = lang === 'bn' ? (s.aFatherBn || s.aFatherEn) : s.aFatherEn;
        const mName = lang === 'bn' ? (s.aMotherBn || s.aMotherEn) : s.aMotherEn;
        const roll = lang === 'bn' ? toBanglaNum(s.aRoll) : s.aRoll;
        
        allCardsHTML += `<div class="admit-card">
            <div class="watermark">${sLogo ? `<img src="${sLogo}" class="watermark-logo">` : ''}</div>
            <div class="header">${sLogo ? `<img class="logo" src="${sLogo}">` : ''}<div class="school-info"><h1>${schName}</h1><div class="card-title">${L.title} - ${displayYear}</div><p style="font-weight:bold; margin-top:2px;">${examNameDisplay}</p></div></div>
            <div class="student-details"><div class="info-column"><p><strong>${L.name}:</strong> ${stName}</p><p><strong>${L.father}:</strong> ${fName}</p><p><strong>${L.mother}:</strong> ${mName}</p><p><strong>${L.class}:</strong> ${s.aClass} (${s.aSection||'-'}) &nbsp; <strong>${L.roll}:</strong> ${roll}</p><p><strong>${L.reg}:</strong> ${s.aRegId || s.idCardNo || '-'}</p></div><img class="photo" src="${s.aPhotoUrl || s.photoUrl || 'https://via.placeholder.com/100'}"></div>
            <div class="conditions"><strong>${L.rulesTitle}</strong><ol>${L.rules.map(r=>`<li>${r}</li>`).join('')}</ol></div>
            <div class="signatures"><span class="signature-line">${L.sign1}</span><span class="signature-line">${L.sign2}</span></div>
        </div>`;
    });
    
    const fullHTML = `<!DOCTYPE html><html><head><title>Print Admit Cards</title><link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla&family=Inter:wght@400;600;700&display=swap" rel="stylesheet"><style>@page { size: A4 portrait; margin: 10mm; } body { font-family: ${lang === 'bn' ? "'Tiro Bangla', sans-serif" : "'Inter', sans-serif"}; margin: 0; padding: 0; } .admit-card { width: 100%; height: 133mm; border: 2px solid #000; padding: 15px; box-sizing: border-box; page-break-inside: avoid; margin-bottom: 10mm; position: relative; } .admit-card:nth-child(2n) { page-break-after: always; margin-bottom: 0; } .admit-card:last-child { page-break-after: auto; margin-bottom: 0; } .watermark { position: absolute; top: 55%; left: 50%; transform: translate(-50%, -50%); width: 230px; height: 230px; opacity: 0.14; pointer-events: none; z-index: 0; display: flex; align-items: center; justify-content: center; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; } .watermark-logo { width: 100%; height: 100%; object-fit: contain; } .header, .student-details, .conditions, .signatures { position: relative; z-index: 1; } .header { text-align: center; border-bottom: 2px solid #004d99; margin-bottom: 10px; position: relative; height: 95px; } .logo { height: 70px; position: absolute; left: 10px; top: 5px; } .school-info h1 { margin: 0; color: #004d99; font-size: 24px; text-transform: uppercase; } .card-title { background-color: #004d99 !important; color: white !important; padding: 5px 15px; border-radius: 15px; font-weight: bold; display: inline-block; margin-top:8px; -webkit-print-color-adjust: exact;} .student-details { display: flex; justify-content: space-between; } .info-column p { border-bottom: 1px dotted #ccc; margin: 5px 0; font-size:14px; } .info-column strong { color: #004d99; display:inline-block; width:100px;} .photo { width: 100px; height: 110px; border: 1px solid #ccc; object-fit: cover; padding:2px;} .signatures { margin-top: 40px; display: flex; justify-content: space-between; padding:0 20px;} .signature-line { border-top: 1px solid #000; width: 130px; text-align: center; font-weight: bold; font-size:12px; padding-top:2px;} .conditions { font-size: 12px; color: #555; border-top: 1px solid #ccc; padding-top: 5px; margin-top:10px; } .conditions ol { margin: 10px 0; padding-left: 20px; }</style></head><body>${allCardsHTML}<script>
      window.addEventListener('load', () => {
        const imgs = Array.from(document.images);
        Promise.all(imgs.map(img => {
          if (img.complete) return Promise.resolve();
          return new Promise(res => { img.onload = res; img.onerror = res; });
        })).then(() => {
          setTimeout(() => window.print(), 350);
        });
      });
    </script></body></html>`;
    const w = window.open('','_blank'); 
    if (w) {
      w.document.write(fullHTML); 
      w.document.close();
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2>💳 Admit & ID Card Generator</h2>
          <p>প্রবেশপত্র ও ডিজিটাল আইডি কার্ড জেনারেটর</p>
        </div>
        <button 
          type="button" 
          onClick={() => { fetchConfigs(); alert("ডাটা সফলভাবে রিফ্রেশ করা হয়েছে!"); }}
          style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '7px 14px', borderRadius: '10px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}
        >
          🔄 ডাটা রিফ্রেশ (Refresh)
        </button>
      </div>

      <div className={styles.card}>
        <div className={styles.langToggle}>
          <label className={styles.radioLabel}>
            <input 
              type="radio" 
              name="lang" 
              value="bn" 
              checked={form.lang === 'bn'} 
              onChange={(e) => setForm({...form, lang: e.target.value})} 
            /> বাংলা
          </label>
          <label className={styles.radioLabel}>
            <input 
              type="radio" 
              name="lang" 
              value="en" 
              checked={form.lang === 'en'} 
              onChange={(e) => setForm({...form, lang: e.target.value})} 
            /> English
          </label>
        </div>

        <div className={styles.formGrid}>
          <div className={styles.formGroup}>
            <label>শিক্ষাবর্ষ (Year)</label>
            <input type="text" value={form.year} onChange={(e) => setForm({...form, year: e.target.value})} />
          </div>
          
          <div className={styles.formGroup}>
            <label>মূল শ্রেণি (Primary Class) *</label>
            <select value={form.className} onChange={(e) => setForm({...form, className: e.target.value})}>
              <option value="">নির্বাচন করুন</option>
              {classesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          
          <div className={styles.formGroup}>
            <label>শাখা (Section)</label>
            <select value={form.section} onChange={(e) => setForm({...form, section: e.target.value})}>
              <option value="">-- All --</option>
              {classesList.find(c => c.name === form.className)?.section?.split(',').map((s, idx) => (
                <option key={idx} value={s.trim()}>{s.trim()}</option>
              ))}
            </select>
          </div>
          
          <div className={styles.formGroup}>
            <label>পরীক্ষা (Exam Title)</label>
            <select value={form.exam} onChange={(e) => setForm({...form, exam: e.target.value})}>
              <option value="1st Term Examination">১ম সাময়িক পরীক্ষা</option>
              <option value="2nd Term Examination">২য় সাময়িক পরীক্ষা</option>
              <option value="Final Examination">বার্ষিক পরীক্ষা</option>
              <option value="Test Examination">নির্বাচনী পরীক্ষা</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label>রোল নম্বর ফিল্টার (যেমন: 1, 2, 3 বা all)</label>
            <input type="text" value={form.rolls} onChange={(e) => setForm({...form, rolls: e.target.value})} />
          </div>

          <div className={styles.formGroup}>
            <label>আইডি কার্ড সাইড (Sides)</label>
            <select value={form.cardSide || 'both'} onChange={(e) => setForm({...form, cardSide: e.target.value})}>
              <option value="both">উভয় পাশ (ফ্রন্ট ও ব্যাক - পাশাপাশি)</option>
              <option value="front">শুধু ফ্রন্ট সাইড</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label>আইডি কার্ড ব্যাকগ্রাউন্ড ইমেজ URL (ঐচ্ছিক)</label>
            <input 
              type="text" 
              placeholder={schoolInfo.idCardBg ? "সেটিংসের ব্যাকগ্রাউন্ড সক্রিয় আছে" : "https://... (খালি রাখলে ডিফল্ট ডিজাইন)"} 
              value={form.customIdBg || ''} 
              onChange={(e) => setForm({...form, customIdBg: e.target.value})} 
            />
          </div>
        </div>

        <div className={styles.btnRow}>
          <button 
            className={`${styles.btn} ${styles.btnId}`} 
            onClick={() => handleGenerate('id')}
            disabled={loading}
          >
            {loading ? 'Processing...' : '💳 ID Card প্রিন্ট'}
          </button>
          <button 
            className={`${styles.btn} ${styles.btnAdmit}`} 
            onClick={() => handleGenerate('admit')}
            disabled={loading}
          >
            {loading ? 'Processing...' : '📄 Admit Card প্রিন্ট'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdmitIdCardGenerator;
