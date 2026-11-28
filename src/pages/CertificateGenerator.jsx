import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where, doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import styles from './CertificateGenerator.module.css';

const CertificateGenerator = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [activeTab, setActiveTab] = useState('cert');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchClass, setSearchClass] = useState('');
  const [student, setStudent] = useState(null);
  const [classesList, setClassesList] = useState([]);
  const [schoolInfo, setSchoolInfo] = useState({});

  const currentYearStr = new Date().getFullYear().toString();
  const todayIso = new Date().toISOString().split('T')[0];

  const [certForm, setCertForm] = useState({ year: currentYearStr, term: 'Final Term', issueDate: todayIso });
  const [testForm, setTestForm] = useState({ year: currentYearStr, issueDate: todayIso });
  
  // Transfer Certificate (TC) State
  const [tcForm, setTcForm] = useState({
    tcNo: `TC-${currentYearStr}-001`,
    admissionYear: (new Date().getFullYear() - 1).toString(),
    leavingReason: 'পিতার চাকরির বদলিজনিত কারণে',
    leavingReasonEn: "Due to father's transfer of job",
    character: 'উত্তম ও সন্তোষজনক',
    characterEn: 'Good and satisfactory',
    duesCleared: 'অত্র বিদ্যালয়ের যাবতীয় পাওনা পরিশোধিত',
    duesClearedEn: 'All school dues cleared up to date',
    lastClassPassed: '',
    promotedToClass: '',
    lastAttendanceDate: todayIso,
    issueDate: todayIso
  });

  // Studentship / Prottayon Form State
  const [prottayonForm, setProttayonForm] = useState({
    serialNo: `PR-${currentYearStr}-001`,
    purpose: 'ব্যাংক একাউন্ট খোলার নিমিত্তে',
    purposeEn: 'For opening student bank account',
    dob: '',
    issueDate: todayIso
  });

  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        let merged = {};
        const rootSnap = await getDoc(doc(db, 'schools', schoolId));
        if (rootSnap.exists()) merged = { ...rootSnap.data() };
        const schoolSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
        if (schoolSnap.exists()) merged = { ...merged, ...schoolSnap.data() };
        setSchoolInfo(merged);

        const acadSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'academic'));
        if (acadSnap.exists() && acadSnap.data().classes) {
          setClassesList(acadSnap.data().classes);
        }
      } catch (e) {
        console.error(e);
      }
    };
    if (schoolId) fetchConfigs();
  }, [schoolId]);

  const handleSearch = async () => {
    if (!searchQuery && !searchClass) {
      alert("Please enter a name, ID, Roll, or select a class!");
      return;
    }
    
    try {
      let qSt;
      if (searchClass) {
        qSt = query(collection(db, 'schools', schoolId, 'students'), where('aClass', '==', searchClass));
      } else {
        qSt = query(collection(db, 'schools', schoolId, 'students'));
      }

      const snap = await getDocs(qSt);
      let found = [];
      const sq = searchQuery.toLowerCase().trim();

      snap.forEach(d => {
        const data = d.data();
        if (
          !searchQuery ||
          data.aNameEn?.toLowerCase().includes(sq) ||
          data.aNameBn?.includes(sq) ||
          data.aRegId?.toLowerCase().includes(sq) ||
          String(data.aRoll) === sq ||
          data.aMobile?.includes(sq)
        ) {
          found.push({ id: d.id, ...data });
        }
      });

      if (found.length === 0) {
        toast.error("কোনো শিক্ষার্থী পাওয়া যায়নি!");
        setStudent(null);
      } else {
        const selected = found[0];
        setStudent(selected);
        toast.success(`শিক্ষার্থী পাওয়া গেছে: ${selected.aNameEn || selected.aNameBn}`);
        // Pre-fill DOB and class if available
        if (selected.aDob) {
          setProttayonForm(prev => ({ ...prev, dob: selected.aDob }));
        }
        setTcForm(prev => ({
          ...prev,
          lastClassPassed: selected.aClass || '',
          tcNo: `TC-${currentYearStr}-${selected.aRoll || '001'}`
        }));
      }
    } catch (e) {
      console.error(e);
      toast.error("সার্চ করতে সমস্যা হয়েছে।");
    }
  };

  const handlePrint = (type, lang) => {
    if (!student) return alert('Please search and select a student first!');
    
    const isBn = lang === 'bn';
    const sName = isBn 
      ? (schoolInfo.schoolNameBn || schoolInfo.schoolName || userProfile?.schoolNameBn || userProfile?.schoolName || 'স্কুলের নাম') 
      : (schoolInfo.schoolNameEn || schoolInfo.schoolName || userProfile?.schoolNameEn || userProfile?.schoolName || schoolInfo.schoolNameBn || 'School Name');
    const sAddress = isBn 
      ? (schoolInfo.addressBn || schoolInfo.address || userProfile?.address || '') 
      : (schoolInfo.addressEn || schoolInfo.address || userProfile?.address || '');
    const sLogo = schoolInfo.logoUrl || schoolInfo.logo || userProfile?.logoUrl || userProfile?.logo || '';
    const bgImg = sLogo || schoolInfo.bgImageUrl || schoolInfo.watermarkUrl || '';
    const sEiin = schoolInfo.eiin ? `EIIN: ${schoolInfo.eiin}` : '';
    const sPhone = schoolInfo.phone || schoolInfo.mobile || '';
    const sEmail = schoolInfo.email || '';
    
    let html = '';

    // ========================================================
    // 1. COURSE COMPLETION CERTIFICATE
    // ========================================================
    if (type === 'cert') {
      const title = isBn ? "কোর্স সম্পন্ন সনদপত্র" : "COURSE COMPLETION CERTIFICATE";
      const termBn = certForm.term === '1st Term' ? '১ম সাময়িক' : certForm.term === '2nd Term' ? '২য় সাময়িক' : certForm.term === 'Final Term' ? 'বার্ষিক' : certForm.term;
      const termName = isBn ? termBn : certForm.term;
      const certNo = `${certForm.year.toString().slice(-2)}-${student.aRegId || student.aRoll}`;

      const fatherHTML = isBn ? `<b>${student.aFatherBn || student.aFatherEn || '___'}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aFatherEn || '___'}</span>`;
      const motherHTML = isBn ? `<b>${student.aMotherBn || student.aMotherEn || '___'}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aMotherEn || '___'}</span>`;
      const termHTML = isBn ? `<b>${termName}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${termName}</span>`;
      const classHTML = isBn ? `<b>${student.aClass}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aClass}</span>`;
      const schoolHTMLBody = isBn ? `<b>${sName}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${sName}</span>`;
      const topSchoolNameHTML = isBn ? sName : `<span class="en-cursive" style="font-size: 55px; font-weight: normal;">${sName}</span>`;

      const stNameHTML = isBn 
        ? `<span class="student-name bn-name">${student.aNameBn || student.aNameEn}</span>`
        : `<span class="student-name en-name">${student.aNameEn}</span>`;

      const bodyTxt = isBn 
        ? `প্রত্যয়ন করা যাচ্ছে যে, ${stNameHTML}, পিতা: ${fatherHTML}, মাতা: ${motherHTML}, 
           সফলতার সাথে ${schoolHTMLBody} হতে ${classHTML} শ্রেণির ${termHTML} (${certForm.year}) পরীক্ষায় উত্তীর্ণ হয়েছে। তার রোল নম্বর: ${student.aRoll}, রেজিস্ট্রেশন: ${student.aRegId || '-' }। আমরা তার সর্বাঙ্গীন সাফল্য কামনা করি।`
        : `This is to certify that ${stNameHTML}, Son/Daughter of ${fatherHTML} and ${motherHTML}, 
           has successfully completed the ${termHTML} of Class ${classHTML} in the year <b>${certForm.year}</b> from ${schoolHTMLBody}. His/Her Roll No is ${student.aRoll}, Reg ID: ${student.aRegId || '-'}. We wish him/her every success in life.`;

      html = `<!DOCTYPE html><html><head><title>Certificate</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Great+Vibes&display=swap" rel="stylesheet">
      <style>
          body { font-family: ${isBn ? "'Tiro Bangla'" : "'Playfair Display'"}, serif; margin: 0; padding: 0; background: #fff; color:#333; }
          .cert-container { width: 1050px; height: 750px; margin: 0 auto; padding: 40px; position: relative; border: 15px solid #d4af37; box-sizing: border-box; background: white; text-align: center; display:flex; flex-direction:column; justify-content:center;}
          .cert-container::after { content:''; position:absolute; top:10px; left:10px; right:10px; bottom:10px; border: 2px solid #0f172a; pointer-events:none; }
          .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.14; width: 440px; max-height: 440px; object-fit: contain; z-index: 0; pointer-events:none; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .content { position: relative; z-index: 1; padding: 20px 60px;}
          .cert-no { position: absolute; top: 20px; left: 60px; font-size: 16px; font-weight: bold; color: #555; }
          .logo { height: 100px; margin-bottom:10px; }
          .school-name { font-size: 45px; font-weight: bold; color: #0f172a; margin-bottom: 5px; }
          .address { font-size: 18px; color: #555; margin-bottom: 25px; }
          .cert-title { font-size: 35px; font-weight: bold; color: #d4af37; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 40px; border-bottom: 2px solid #d4af37; display:inline-block; padding-bottom:10px;}
          .body-text { font-size: 24px; line-height: 1.8; text-align: justify; margin-bottom: 60px; }
          .en-cursive { font-family: 'Great Vibes', cursive; font-weight: normal; color: #0f172a; }
          .student-name { font-weight: bold; color: #0f172a; padding: 0 10px; border-bottom: 1px dotted #333; display: inline-block; line-height: 1.2; }
          .en-name { font-family: 'Great Vibes', cursive; font-size: 42px; font-weight: normal; }
          .bn-name { font-size: 30px; }
          .footer { display: flex; justify-content: space-between; margin-top: 50px; padding: 0 40px; }
          .sig-box { border-top: 2px solid #333; width: 250px; text-align: center; padding-top: 10px; font-size: 18px; font-weight: bold; }
          @media print { @page { size: A4 landscape; margin: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .cert-container{ width:100%; height:99vh; border:none;} }
      </style></head><body>
          <div class="cert-container">
              ${bgImg ? `<img src="${bgImg}" class="watermark" alt="Logo Watermark" />` : ''}
              <div class="content">
                  <div class="cert-no">${isBn ? 'সনদ নং' : 'Cert No'}: ${certNo}</div>
                  ${sLogo ? `<img src="${sLogo}" class="logo">` : ''}
                  <div class="school-name">${topSchoolNameHTML}</div>
                  <div class="address">${sAddress}</div>
                  <div class="cert-title">${title}</div>
                  <div class="body-text">${bodyTxt}</div>
                  <div class="footer">
                      <div>
                        <div style="font-size:16px; font-weight:normal; margin-bottom:40px;">${isBn ? 'তারিখ: ' : 'Date: '}${certForm.issueDate}</div>
                        <div class="sig-box">${isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}</div>
                      </div>
                      <div style="display:flex; flex-direction:column; justify-content:flex-end;">
                        <div class="sig-box">${isBn ? 'অধ্যক্ষ/প্রধান শিক্ষক' : 'Principal / Headmaster'}</div>
                      </div>
                  </div>
              </div>
          </div>
          <script>setTimeout(()=>window.print(), 800);</script>
      </body></html>`;

    // ========================================================
    // 2. TESTIMONIAL (প্রশংসাপত্র)
    // ========================================================
    } else if (type === 'test') {
      const title = isBn ? "প্রশংসাপত্র" : "TESTIMONIAL";
      const testNo = `${testForm.year.toString().slice(-2)}-${student.aRegId || student.aRoll}`;

      const fatherHTML = isBn ? `<b>${student.aFatherBn || student.aFatherEn || '___'}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aFatherEn || '___'}</span>`;
      const motherHTML = isBn ? `<b>${student.aMotherBn || student.aMotherEn || '___'}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aMotherEn || '___'}</span>`;
      const classHTML = isBn ? `<b>${student.aClass}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${student.aClass}</span>`;
      const schoolHTMLBody = isBn ? `<b>${sName}</b>` : `<span class="en-cursive" style="font-size: 36px; line-height: 0.8; padding: 0 5px;">${sName}</span>`;
      const topSchoolNameHTML = isBn ? sName : `<span class="en-cursive" style="font-size: 55px; font-weight: normal;">${sName}</span>`;

      const stNameHTML = isBn 
        ? `<span class="student-name bn-name">${student.aNameBn || student.aNameEn}</span>`
        : `<span class="student-name en-name">${student.aNameEn}</span>`;

      const bodyTxt = isBn 
        ? `এই মর্মে প্রশংসাপত্র প্রদান করা যাচ্ছে যে, ${stNameHTML}, পিতা: ${fatherHTML}, মাতা: ${motherHTML}, 
           আমাদের বিদ্যালয়ের ${classHTML} শ্রেণির একজন নিয়মিত ছাত্র/ছাত্রী। তার রোল নম্বর: ${student.aRoll}, রেজিস্ট্রেশন: ${student.aRegId || '-' }। 
           আমার জানামতে সে সৎ, চরিত্রবান এবং রাষ্ট্রবিরোধী কোনো কাজে কখনো লিপ্ত ছিল না। আমি তার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও মঙ্গল কামনা করছি।`
        : `This is to certify that ${stNameHTML}, Son/Daughter of ${fatherHTML} and ${motherHTML}, 
           has been a regular student of Class ${classHTML} in our school. His/Her Roll No is ${student.aRoll}, Reg ID: ${student.aRegId || '-'}. 
           To the best of my knowledge, he/she bears a good moral character and has never taken part in any activity subversive to the state or discipline. I wish him/her every success in life.`;

      html = `<!DOCTYPE html><html><head><title>Testimonial</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Playfair+Display:ital,wght@0,400;0,700;1,400&family=Great+Vibes&display=swap" rel="stylesheet">
      <style>
          body { font-family: ${isBn ? "'Tiro Bangla'" : "'Playfair Display'"}, serif; margin: 0; padding: 0; background: #fff; color:#333; }
          .cert-container { width: 1050px; height: 750px; margin: 0 auto; padding: 40px; position: relative; border: 10px solid #0f172a; box-sizing: border-box; background: white; text-align: center; display:flex; flex-direction:column; justify-content:center;}
          .cert-container::after { content:''; position:absolute; top:15px; left:15px; right:15px; bottom:15px; border: 1px dashed #d4af37; pointer-events:none; }
          .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.14; width: 440px; max-height: 440px; object-fit: contain; z-index: 0; pointer-events:none; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .content { position: relative; z-index: 1; padding: 20px 60px;}
          .cert-no { position: absolute; top: 20px; left: 60px; font-size: 16px; font-weight: bold; color: #555; }
          .logo { height: 90px; margin-bottom:10px; }
          .school-name { font-size: 40px; font-weight: bold; color: #0f172a; margin-bottom: 5px; }
          .address { font-size: 16px; color: #555; margin-bottom: 25px; }
          .cert-title { font-size: 30px; font-weight: bold; color: white; background: #0f172a; display:inline-block; padding:8px 30px; border-radius: 30px; letter-spacing: 2px; margin-bottom: 40px; }
          .body-text { font-size: 24px; line-height: 1.9; text-align: justify; margin-bottom: 70px; }
          .en-cursive { font-family: 'Great Vibes', cursive; font-weight: normal; color: #0f172a; }
          .student-name { font-weight: bold; color: #0f172a; padding: 0 10px; border-bottom: 1px dotted #333; display: inline-block; line-height: 1.2; }
          .en-name { font-family: 'Great Vibes', cursive; font-size: 42px; font-weight: normal; }
          .bn-name { font-size: 30px; }
          .footer { display: flex; justify-content: space-between; margin-top: 50px; padding: 0 40px; }
          .sig-box { border-top: 2px solid #333; width: 250px; text-align: center; padding-top: 10px; font-size: 18px; font-weight: bold; }
          @media print { @page { size: A4 landscape; margin: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .cert-container{ width:100%; height:99vh; border:none;} }
      </style></head><body>
          <div class="cert-container">
              ${bgImg ? `<img src="${bgImg}" class="watermark" alt="Logo Watermark" />` : ''}
              <div class="content">
                  <div class="cert-no">${isBn ? 'সনদ নং' : 'Serial No'}: ${testNo}</div>
                  ${sLogo ? `<img src="${sLogo}" class="logo">` : ''}
                  <div class="school-name">${topSchoolNameHTML}</div>
                  <div class="address">${sAddress}</div>
                  <div><div class="cert-title">${title}</div></div>
                  <div class="body-text">${bodyTxt}</div>
                  <div class="footer">
                      <div>
                        <div style="font-size:16px; font-weight:normal; margin-bottom:40px;">${isBn ? 'তারিখ: ' : 'Date: '}${testForm.issueDate}</div>
                      </div>
                      <div style="display:flex; flex-direction:column; justify-content:flex-end;">
                        <div class="sig-box">${isBn ? 'অধ্যক্ষ/প্রধান শিক্ষক' : 'Principal / Headmaster'}</div>
                      </div>
                  </div>
              </div>
          </div>
          <script>setTimeout(()=>window.print(), 800);</script>
      </body></html>`;

    // ========================================================
    // 3. TRANSFER CERTIFICATE (ছাড়পত্র / TC) - Official A4 Portrait
    // ========================================================
    } else if (type === 'tc') {
      const tcNo = tcForm.tcNo || `TC-${currentYearStr}-${student.aRoll || '001'}`;
      const stName = isBn ? (student.aNameBn || student.aNameEn) : student.aNameEn;
      const fatherName = isBn ? (student.aFatherBn || student.aFatherEn || '-') : (student.aFatherEn || '-');
      const motherName = isBn ? (student.aMotherBn || student.aMotherEn || '-') : (student.aMotherEn || '-');
      const stClass = student.aClass || tcForm.lastClassPassed || '-';
      const stSection = student.aSection || '-';
      const stRoll = student.aRoll || '-';
      const stReg = student.aRegId || student.idCardNo || '-';
      const reason = isBn ? tcForm.leavingReason : tcForm.leavingReasonEn;
      const character = isBn ? tcForm.character : tcForm.characterEn;
      const dues = isBn ? tcForm.duesCleared : tcForm.duesClearedEn;
      const dob = student.aDob || '-';

      html = `<!DOCTYPE html><html><head><title>Transfer Certificate (TC)</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: ${isBn ? "'Tiro Bangla', sans-serif" : "'Inter', sans-serif"}; margin: 0; padding: 20px; background: #fff; color: #1e293b; }
        .tc-box {
          width: 800px;
          margin: 0 auto;
          padding: 40px 50px;
          border: 4px double #0f172a;
          position: relative;
          background: #fff;
          box-sizing: border-box;
          min-height: 1040px;
        }
        .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 25px; position: relative; }
        .logo-img { height: 80px; position: absolute; left: 0; top: 0; }
        .school-title { font-size: 28px; font-weight: bold; color: #0f172a; margin: 0 0 5px 0; }
        .school-meta { font-size: 14px; color: #475569; margin: 2px 0; }
        .doc-badge {
          display: inline-block;
          background: #0f172a;
          color: #fff;
          font-size: 18px;
          font-weight: bold;
          padding: 6px 28px;
          border-radius: 4px;
          margin: 15px 0 5px 0;
          letter-spacing: 1px;
        }
        .meta-row { display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 20px; color: #334155; }
        .tc-table { width: 100%; border-collapse: collapse; margin-bottom: 25px; font-size: 15px; }
        .tc-table td { padding: 9px 12px; border: 1px solid #cbd5e1; }
        .tc-table td.label-col { width: 38%; font-weight: 600; background: #f8fafc; color: #1e293b; }
        .tc-table td.val-col { width: 62%; font-weight: 500; color: #0f172a; }
        .remarks-para { font-size: 14px; line-height: 1.8; text-align: justify; margin: 20px 0; color: #334155; }
        .sig-section { display: flex; justify-content: space-between; margin-top: 70px; padding-top: 10px; }
        .sig-item { text-align: center; width: 200px; }
        .sig-line { border-top: 1.5px solid #334155; padding-top: 8px; font-size: 13px; font-weight: bold; color: #0f172a; }
        .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.14; width: 350px; height: 350px; object-fit: contain; pointer-events: none; z-index: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body { padding: 0; }
          .tc-box { width: 100%; min-height: 98vh; border: 3px double #000; }
        }
      </style></head><body>
        <div class="tc-box">
          ${sLogo ? `<img src="${sLogo}" class="watermark" />` : ''}
          <div class="header">
            ${sLogo ? `<img src="${sLogo}" class="logo-img" />` : ''}
            <h1 class="school-title">${sName}</h1>
            <p class="school-meta">${sAddress}</p>
            ${sEiin ? `<p class="school-meta">${sEiin} | ${sPhone}</p>` : ''}
            <div><span class="doc-badge">${isBn ? 'বিদ্যালয় ত্যাগের ছাড়পত্র (TC)' : 'TRANSFER CERTIFICATE (TC)'}</span></div>
          </div>

          <div class="meta-row">
            <div>${isBn ? 'ছাড়পত্র নং' : 'TC No'}: <b>${tcNo}</b></div>
            <div>${isBn ? 'ইস্যুর তারিখ' : 'Issue Date'}: <b>${tcForm.issueDate}</b></div>
          </div>

          <table class="tc-table">
            <tr>
              <td class="label-col">১. ${isBn ? 'শিক্ষার্থীর নাম' : "Student's Name"}</td>
              <td class="val-col"><b>${stName}</b></td>
            </tr>
            <tr>
              <td class="label-col">২. ${isBn ? 'পিতার নাম' : "Father's Name"}</td>
              <td class="val-col">${fatherName}</td>
            </tr>
            <tr>
              <td class="label-col">৩. ${isBn ? 'মাতার নাম' : "Mother's Name"}</td>
              <td class="val-col">${motherName}</td>
            </tr>
            <tr>
              <td class="label-col">৪. ${isBn ? 'শ্রেণি ও শাখা' : 'Class & Section'}</td>
              <td class="val-col"><b>${isBn ? 'শ্রেণি: ' : 'Class: '}${stClass}</b> | ${isBn ? 'শাখা: ' : 'Sec: '}${stSection}</td>
            </tr>
            <tr>
              <td class="label-col">৫. ${isBn ? 'রোল নং ও রেজিস্ট্রেশন আইডি' : 'Roll & Student ID'}</td>
              <td class="val-col">${isBn ? 'রোল: ' : 'Roll: '}<b>${stRoll}</b> | ${isBn ? 'আইডি: ' : 'ID: '}<b>${stReg}</b></td>
            </tr>
            <tr>
              <td class="label-col">৬. ${isBn ? 'জন্ম তারিখ (ভর্তি রেজিস্টার অনুযায়ী)' : 'Date of Birth'}</td>
              <td class="val-col">${dob}</td>
            </tr>
            <tr>
              <td class="label-col">৭. ${isBn ? 'ভর্তির শিক্ষাবর্ষ' : 'Admission Year'}</td>
              <td class="val-col">${tcForm.admissionYear}</td>
            </tr>
            <tr>
              <td class="label-col">৮. ${isBn ? 'অত্র বিদ্যালয়ে শেষ উপস্থিতির তারিখ' : 'Date of Last Attendance'}</td>
              <td class="val-col">${tcForm.lastAttendanceDate}</td>
            </tr>
            <tr>
              <td class="label-col">৯. ${isBn ? 'বিদ্যালয় ত্যাগের কারণ' : 'Reason for Leaving School'}</td>
              <td class="val-col">${reason}</td>
            </tr>
            <tr>
              <td class="label-col">১০. ${isBn ? 'বিদ্যালয়ের বকেয়া পাওনা' : 'School Dues Clearance'}</td>
              <td class="val-col">${dues}</td>
            </tr>
            <tr>
              <td class="label-col">১১. ${isBn ? 'আচরণ ও নৈতিক চরিত্র' : 'Conduct & Moral Character'}</td>
              <td class="val-col"><b>${character}</b></td>
            </tr>
          </table>

          <div class="remarks-para">
            ${isBn 
              ? `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, উপরে বর্ণিত তথ্যাবলি অত্র বিদ্যালয়ের অফিশিয়াল রেজিস্টার অনুযায়ী সঠিক। অত্র বিদ্যালয়ে অধ্যয়নকালে শিক্ষার্থী শৃঙ্খলাবিরোধী কোনো কর্মকাণ্ডে লিপ্ত ছিল না। আমরা তার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও মঙ্গল কামনা করি।`
              : `This is to certify that the above mentioned information is authentic as per the official register of this institution. During his/her stay in this institution, he/she bore a good moral character. We wish him/her all the best in future endeavors.`
            }
          </div>

          <div class="sig-section">
            <div class="sig-item">
              <div class="sig-line">${isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}</div>
            </div>
            <div class="sig-item">
              <div class="sig-line">${isBn ? 'যাচাইকারী / অফিস সহকারী' : 'Verified By / Clerk'}</div>
            </div>
            <div class="sig-item">
              <div class="sig-line">${isBn ? 'অধ্যক্ষ / প্রধান শিক্ষক' : 'Principal / Headmaster'}</div>
            </div>
          </div>
        </div>
        <script>setTimeout(() => window.print(), 600);</script>
      </body></html>`;

    // ========================================================
    // 4. STUDENTSHIP / PROTTAYON PATRA (প্রত্যয়ন পত্র)
    // ========================================================
    } else if (type === 'prottayon') {
      const serialNo = prottayonForm.serialNo || `PR-${currentYearStr}-${student.aRoll || '001'}`;
      const stName = isBn ? (student.aNameBn || student.aNameEn) : student.aNameEn;
      const fatherName = isBn ? (student.aFatherBn || student.aFatherEn || '___') : (student.aFatherEn || '___');
      const motherName = isBn ? (student.aMotherBn || student.aMotherEn || '___') : (student.aMotherEn || '___');
      const stClass = student.aClass || '-';
      const stSection = student.aSection || '-';
      const stRoll = student.aRoll || '-';
      const stReg = student.aRegId || student.idCardNo || '-';
      const purpose = isBn ? prottayonForm.purpose : prottayonForm.purposeEn;
      const dob = prottayonForm.dob || student.aDob || '-';

      html = `<!DOCTYPE html><html><head><title>Studentship Certificate</title>
      <link href="https://fonts.googleapis.com/css2?family=Tiro+Bangla:wght@400;700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        body { font-family: ${isBn ? "'Tiro Bangla', serif" : "'Inter', sans-serif"}; margin: 0; padding: 25px; background: #fff; color: #1e293b; }
        .cert-box {
          width: 800px;
          margin: 0 auto;
          padding: 40px 50px;
          border: 3px solid #0f172a;
          position: relative;
          background: #fff;
          box-sizing: border-box;
          min-height: 1000px;
        }
        .cert-box::before {
          content: '';
          position: absolute;
          top: 8px; left: 8px; right: 8px; bottom: 8px;
          border: 1px solid #d4af37;
          pointer-events: none;
        }
        .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 25px; position: relative; }
        .logo-img { height: 80px; position: absolute; left: 0; top: 0; }
        .school-title { font-size: 28px; font-weight: bold; color: #0f172a; margin: 0 0 5px 0; }
        .school-meta { font-size: 14px; color: #475569; margin: 2px 0; }
        .doc-badge {
          display: inline-block;
          background: #0f172a;
          color: #d4af37;
          font-size: 20px;
          font-weight: bold;
          padding: 8px 32px;
          border-radius: 6px;
          margin: 15px 0 5px 0;
          letter-spacing: 1px;
        }
        .meta-row { display: flex; justify-content: space-between; font-size: 14px; font-weight: 600; margin-bottom: 35px; color: #334155; }
        .body-text {
          font-size: 18px;
          line-height: 2.2;
          text-align: justify;
          color: #0f172a;
          margin-bottom: 50px;
        }
        .highlight { font-weight: bold; text-decoration: underline; color: #0f172a; }
        .sig-section { display: flex; justify-content: space-between; margin-top: 100px; padding: 0 20px; }
        .sig-item { text-align: center; width: 220px; }
        .sig-line { border-top: 1.5px solid #0f172a; padding-top: 8px; font-size: 14px; font-weight: bold; color: #0f172a; }
        .watermark { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.14; width: 350px; height: 350px; object-fit: contain; pointer-events: none; z-index: 0; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body { padding: 0; }
          .cert-box { width: 100%; min-height: 98vh; border: 3px solid #000; }
        }
      </style></head><body>
        <div class="cert-box">
          ${sLogo ? `<img src="${sLogo}" class="watermark" />` : ''}
          <div class="header">
            ${sLogo ? `<img src="${sLogo}" class="logo-img" />` : ''}
            <h1 class="school-title">${sName}</h1>
            <p class="school-meta">${sAddress}</p>
            ${sEiin ? `<p class="school-meta">${sEiin} | ${sPhone}</p>` : ''}
            <div><span class="doc-badge">${isBn ? 'প্রত্যয়ন পত্র' : 'STUDENTSHIP CERTIFICATE'}</span></div>
          </div>

          <div class="meta-row">
            <div>${isBn ? 'স্মারক / প্রত্যয়ন নং' : 'Ref / Memo No'}: <b>${serialNo}</b></div>
            <div>${isBn ? 'তারিখ' : 'Date'}: <b>${prottayonForm.issueDate}</b></div>
          </div>

          <div class="body-text">
            ${isBn ? `
              এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <span class="highlight">${stName}</span>, 
              পিতা: <span class="highlight">${fatherName}</span>, 
              মাতা: <span class="highlight">${motherName}</span>, 
              অত্র বিদ্যালয়ের <span class="highlight">${stClass}</span> শ্রেণির একজন নিয়মিত শিক্ষার্থী। 
              তার শ্রেণি রোল নম্বর: <span class="highlight">${stRoll}</span> এবং 
              রেজিস্ট্রেশন / শিক্ষার্থী আইডি: <span class="highlight">${stReg}</span>। 
              ${dob !== '-' ? `বিদ্যালয়ে সংরক্ষিত ভর্তি রেজিস্টার অনুযায়ী তার জন্ম তারিখ: <span class="highlight">${dob}</span>।` : ''}
              <br/><br/>
              আমাদের জানামতে সে অত্যন্ত সুবোধ, চরিত্রবান এবং অত্র বিদ্যালয়ের একজন পাঠনিষ্ঠ শিক্ষার্থী। বিদ্যালয়ের কোনো আইন বা শৃঙ্খলাবিরোধী কার্যকলাপে সে কখনো লিপ্ত ছিল না। 
              <br/><br/>
              <span class="highlight">${purpose}</span> তার আবেদনের প্রেক্ষিতে এই প্রত্যয়ন পত্র প্রদান করা হলো।
              <br/><br/>
              আমরা তার জীবনের সর্বাঙ্গীন সাফল্য, শিক্ষা জীবনের উত্তরোত্তর সমৃদ্ধি ও উজ্জ্বল ভবিষ্যৎ কামনা করি।
            ` : `
              This is to certify that <span class="highlight">${stName}</span>, 
              Son/Daughter of <span class="highlight">${fatherName}</span> and 
              <span class="highlight">${motherName}</span>, is a bonafide and regular student of Class 
              <span class="highlight">${stClass}</span> (Section: ${stSection}) in our institution. 
              His/Her Class Roll No is <span class="highlight">${stRoll}</span> and Student ID / Reg No is <span class="highlight">${stReg}</span>. 
              ${dob !== '-' ? `According to the admission register of the school, his/her date of birth is: <span class="highlight">${dob}</span>.` : ''}
              <br/><br/>
              To the best of my knowledge and belief, he/she bears a good moral character and has taken part in no activity subversive to the state or discipline. 
              <br/><br/>
              This certificate is issued upon request <span class="highlight">${purpose}</span>. 
              <br/><br/>
              We wish him/her every success and a bright future in all aspects of life.
            `}
          </div>

          <div class="sig-section">
            <div class="sig-item">
              <div class="sig-line">${isBn ? 'যাচাইকারী / অফিস সহকারী' : 'Verified By / Clerk'}</div>
            </div>
            <div class="sig-item">
              <div class="sig-line">${isBn ? 'অধ্যক্ষ / প্রধান শিক্ষক' : 'Principal / Headmaster'}</div>
            </div>
          </div>
        </div>
        <script>setTimeout(() => window.print(), 600);</script>
      </body></html>`;
    }

    const w = window.open('','_blank'); 
    if(!w) alert("Please allow Pop-ups to print."); else { w.document.write(html); w.document.close(); }
  };

  return (
    <div className={styles.certApp}>
      <div className={styles.searchBar}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <input 
            type="text" 
            className={styles.formControl} 
            placeholder="স্টুডেন্ট আইডি, নাম, রোল বা মোবাইল নম্বর দিয়ে খুঁজুন..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            onClick={(e) => e.target.focus()}
            autoComplete="off"
            style={{ width: '100%', paddingRight: '36px' }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStudent(null);
              }}
              title="মুছে ফেলুন"
              style={{
                position: 'absolute',
                right: '10px',
                background: '#e2e8f0',
                border: 'none',
                borderRadius: '50%',
                width: '22px',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: '12px',
                color: '#64748b'
              }}
            >
              ✕
            </button>
          )}
        </div>
        <select className={styles.formControl} style={{ maxWidth: '200px' }} value={searchClass} onChange={e=>setSearchClass(e.target.value)}>
          <option value="">All Classes</option>
          {classesList.map(c => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
        </select>
        <button className={styles.btnPrimary} onClick={handleSearch}>🔍 Search</button>
      </div>

      {student && (
        <div className={styles.profileCard}>
          <img src={student.aPhotoUrl || 'https://via.placeholder.com/80'} alt="Profile" className={styles.profileImg} />
          <div className={styles.profileInfo}>
            <h3>{student.aNameEn} {student.aNameBn ? `(${student.aNameBn})` : ''}</h3>
            <p>ID: {student.aRegId || student.idCardNo || '-'} &nbsp;|&nbsp; Class: {student.aClass} &nbsp;|&nbsp; Roll: {student.aRoll} &nbsp;|&nbsp; Mobile: {student.aMobile || '-'}</p>
          </div>
        </div>
      )}

      {student && (
        <div className={styles.tabs}>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'cert' ? styles.active : ''}`}
            onClick={() => setActiveTab('cert')}
          >
            🏅 Course Certificate
          </button>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'test' ? styles.active : ''}`}
            onClick={() => setActiveTab('test')}
          >
            📋 Testimonial (প্রশংসাপত্র)
          </button>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'tc' ? styles.active : ''}`}
            onClick={() => setActiveTab('tc')}
          >
            📜 Transfer Certificate (ছাড়পত্র / TC)
          </button>
          <button 
            className={`${styles.tabBtn} ${activeTab === 'prottayon' ? styles.active : ''}`}
            onClick={() => setActiveTab('prottayon')}
          >
            📑 প্রত্যয়ন পত্র (Studentship)
          </button>
        </div>
      )}

      {/* 1. COURSE CERTIFICATE TAB */}
      {student && activeTab === 'cert' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>🏅 Certificate Generation (Landscape A4)</h3>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Exam Year</label>
              <input type="text" className={styles.formControl} value={certForm.year} onChange={e=>setCertForm({...certForm, year: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>Exam Term</label>
              <select className={styles.formControl} value={certForm.term} onChange={e=>setCertForm({...certForm, term: e.target.value})}>
                <option value="Final Term">Final Term</option>
                <option value="1st Term">1st Term</option>
                <option value="2nd Term">2nd Term</option>
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Issue Date</label>
              <input type="date" className={styles.formControl} value={certForm.issueDate} onChange={e=>setCertForm({...certForm, issueDate: e.target.value})} />
            </div>
          </div>
          <div className={styles.actionBtns}>
            <button className={styles.btnBn} onClick={() => handlePrint('cert', 'bn')}>🖨️ বাংলায় জেনারেট করুন</button>
            <button className={styles.btnEn} onClick={() => handlePrint('cert', 'en')}>🖨️ Generate in English</button>
          </div>
        </div>
      )}

      {/* 2. TESTIMONIAL TAB */}
      {student && activeTab === 'test' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📋 Testimonial Generation (Landscape A4)</h3>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Exam Year (Optional)</label>
              <input type="text" className={styles.formControl} value={testForm.year} onChange={e=>setTestForm({...testForm, year: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>Issue Date</label>
              <input type="date" className={styles.formControl} value={testForm.issueDate} onChange={e=>setTestForm({...testForm, issueDate: e.target.value})} />
            </div>
          </div>
          <div className={styles.actionBtns}>
            <button className={styles.btnBn} onClick={() => handlePrint('test', 'bn')}>🖨️ বাংলায় জেনারেট করুন</button>
            <button className={styles.btnEn} onClick={() => handlePrint('test', 'en')}>🖨️ Generate in English</button>
          </div>
        </div>
      )}

      {/* 3. TRANSFER CERTIFICATE (TC) TAB */}
      {student && activeTab === 'tc' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📜 Transfer Certificate (ছাড়পত্র / TC) Generation (Portrait A4)</h3>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>ছাড়পত্র নং (TC No)</label>
              <input type="text" className={styles.formControl} value={tcForm.tcNo} onChange={e=>setTcForm({...tcForm, tcNo: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>ভর্তির শিক্ষাবর্ষ (Admission Year)</label>
              <input type="text" className={styles.formControl} value={tcForm.admissionYear} onChange={e=>setTcForm({...tcForm, admissionYear: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>ছাড়পত্রের কারণ (বাংলায়)</label>
              <input type="text" className={styles.formControl} value={tcForm.leavingReason} onChange={e=>setTcForm({...tcForm, leavingReason: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>Reason for Leaving (English)</label>
              <input type="text" className={styles.formControl} value={tcForm.leavingReasonEn} onChange={e=>setTcForm({...tcForm, leavingReasonEn: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>আচরণ ও চরিত্র (Character)</label>
              <input type="text" className={styles.formControl} value={tcForm.character} onChange={e=>setTcForm({...tcForm, character: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>বকেয়া সংক্রান্ত তথ্য (Dues Clearance)</label>
              <input type="text" className={styles.formControl} value={tcForm.duesCleared} onChange={e=>setTcForm({...tcForm, duesCleared: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>শেষ উপস্থিতির তারিখ</label>
              <input type="date" className={styles.formControl} value={tcForm.lastAttendanceDate} onChange={e=>setTcForm({...tcForm, lastAttendanceDate: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>ছাড়পত্র ইস্যুর তারিখ</label>
              <input type="date" className={styles.formControl} value={tcForm.issueDate} onChange={e=>setTcForm({...tcForm, issueDate: e.target.value})} />
            </div>
          </div>
          <div className={styles.actionBtns}>
            <button className={styles.btnBn} onClick={() => handlePrint('tc', 'bn')}>🖨️ বাংলায় ছাড়পত্র (TC) প্রিন্ট করুন</button>
            <button className={styles.btnEn} onClick={() => handlePrint('tc', 'en')}>🖨️ Print Transfer Certificate (English)</button>
          </div>
        </div>
      )}

      {/* 4. STUDENTSHIP / PROTTAYON TAB */}
      {student && activeTab === 'prottayon' && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>📑 শিক্ষার্থী প্রত্যয়ন পত্র (Studentship / Character) Generation (Portrait A4)</h3>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>স্মারক / প্রত্যয়ন নং (Memo / Ref No)</label>
              <input type="text" className={styles.formControl} value={prottayonForm.serialNo} onChange={e=>setProttayonForm({...prottayonForm, serialNo: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>জন্ম তারিখ (Date of Birth)</label>
              <input type="text" className={styles.formControl} placeholder="DD-MM-YYYY" value={prottayonForm.dob} onChange={e=>setProttayonForm({...prottayonForm, dob: e.target.value})} />
            </div>
            <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
              <label>প্রত্যয়নের উদ্দেশ্য (বাংলায়)</label>
              <input type="text" className={styles.formControl} value={prottayonForm.purpose} onChange={e=>setProttayonForm({...prottayonForm, purpose: e.target.value})} />
            </div>
            <div className={styles.formGroup} style={{ gridColumn: 'span 2' }}>
              <label>Purpose of Certificate (English)</label>
              <input type="text" className={styles.formControl} value={prottayonForm.purposeEn} onChange={e=>setProttayonForm({...prottayonForm, purposeEn: e.target.value})} />
            </div>
            <div className={styles.formGroup}>
              <label>ইস্যুর তারিখ</label>
              <input type="date" className={styles.formControl} value={prottayonForm.issueDate} onChange={e=>setProttayonForm({...prottayonForm, issueDate: e.target.value})} />
            </div>
          </div>
          <div className={styles.actionBtns}>
            <button className={styles.btnBn} onClick={() => handlePrint('prottayon', 'bn')}>🖨️ বাংলায় প্রত্যয়ন পত্র প্রিন্ট করুন</button>
            <button className={styles.btnEn} onClick={() => handlePrint('prottayon', 'en')}>🖨️ Print Studentship Certificate (English)</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CertificateGenerator;
