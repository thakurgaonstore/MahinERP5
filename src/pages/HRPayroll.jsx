import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './HRPayroll.module.css';
import { db } from '../firebase/config';
import { doc, getDoc, collection, getDocs, setDoc, updateDoc, deleteDoc, query, where, orderBy, limit } from 'firebase/firestore';
import { syncTransactionToAccounts } from '../utils/accountsSync';
import { useAuth } from '../context/AuthContext';
import { uploadImageSmart } from '../utils/imageUploadHelper';

const HRPayroll = () => {
  const navigate = useNavigate();
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const [activeTab, setActiveTab] = useState('dashboard');
  const [staffList, setStaffList] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  
  // Add Staff State
  const [staffId, setStaffId] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [dob, setDob] = useState('');
  const [phone, setPhone] = useState('');
  const [nid, setNid] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [education, setEducation] = useState('');
  const [presentAddress, setPresentAddress] = useState('');
  const [permanentAddress, setPermanentAddress] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Teacher');
  const [designation, setDesignation] = useState('');
  const [joinDate, setJoinDate] = useState('');
  const [rfid, setRfid] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [sysConfig, setSysConfig] = useState(null);
  
  const [salaryBreakdown, setSalaryBreakdown] = useState({
    basic: 0, rent: 0, medical: 0, transport: 0, other: 0
  });
  const [saving, setSaving] = useState(false);

  const [funds, setFunds] = useState({});
  const [payFund, setPayFund] = useState('');
  const [selectedStaffToPay, setSelectedStaffToPay] = useState('');
  const [salaryMonth, setSalaryMonth] = useState('August');
  const [salaryYear, setSalaryYear] = useState('2026');
  const [bonus, setBonus] = useState(0);
  const [bonusRemarks, setBonusRemarks] = useState('');
  
  const [tax, setTax] = useState(0);
  const [otherDeduction, setOtherDeduction] = useState(0);
  const [deductionRemarks, setDeductionRemarks] = useState('');
  
  const [ledgerLogs, setLedgerLogs] = useState([]);
  const [ledgerStaffFilter, setLedgerStaffFilter] = useState('');
  
  const [stfSelect, setStfSelect] = useState('');
  const [stfStartDate, setStfStartDate] = useState('');
  const [stfEndDate, setStfEndDate] = useState('');
  const [stfReport, setStfReport] = useState(null);

  // Leave Management State
  const [leaveApps, setLeaveApps] = useState([]);

  // Dashboard Stats
  const activeStaffCount = staffList.filter(s => s.status === 'Active').length;
  const currentYear = new Date().getFullYear().toString();
  const totalPaidThisYear = ledgerLogs
    .filter(log => log.year === currentYear)
    .reduce((sum, log) => sum + (Number(log.amount) || 0), 0);

  useEffect(() => {
    fetchFunds();
    fetchStaff();
    fetchLedger();
    fetchConfig();
    fetchLeaves();
    fetchTodayAttendance();
  }, []);

  const fetchTodayAttendance = async () => {
    setLoadingAttendance(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const snap = await getDoc(doc(db, 'schools', schoolId, 'staff_attendance', todayStr));
      if (snap.exists()) {
        setTodayAttendance(snap.data());
      } else {
        setTodayAttendance(null);
      }
    } catch (e) {
      console.error("Error fetching today's staff attendance:", e);
    } finally {
      setLoadingAttendance(false);
    }
  };

  const fetchLeaves = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'leave_applications'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
      setLeaveApps(list);
    } catch(e) {
      console.error(e);
    }
  };

  const fetchConfig = async () => {
    try {
      const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (snap.exists()) setSysConfig(snap.data());
    } catch(e) {}
  };

  const fetchFunds = async () => {
    try {
      const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'));
      if (snap.exists()) {
        const f = snap.data().funds || { 'Cash Counter': 0 };
        setFunds(f);
        if (Object.keys(f).length > 0) setPayFund(Object.keys(f)[0]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchStaff = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'staff'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      setStaffList(list);
    } catch(e) {
      console.error("Error fetching staff:", e);
    }
  };

  const fetchLedger = async () => {
    try {
      const q = query(collection(db, 'schools', schoolId, 'transactions'), 
                where('category', '==', 'Staff Salary'));
      const snap = await getDocs(q);
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      
      // Sort by createdAt descending in JS to avoid composite index error
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      
      setLedgerLogs(list.slice(0, 24)); // Last 24 records
    } catch(e) {
      console.error(e);
    }
  };

  const handleSalaryChange = (e) => {
    const { name, value } = e.target;
    setSalaryBreakdown(prev => ({ ...prev, [name]: Number(value) }));
  };

  const calcTotal = () => {
    return Object.values(salaryBreakdown).reduce((a, b) => a + b, 0);
  };

  const handleEditStaff = (st) => {
    setStaffId(st.staffId);
    setNameEn(st.nameEn);
    setNameBn(st.nameBn || '');
    setDob(st.dob || '');
    setPhone(st.phone || '');
    setNid(st.nid || '');
    setFatherName(st.fatherName || '');
    setMotherName(st.motherName || '');
    setEducation(st.education || '');
    setPresentAddress(st.presentAddress || '');
    setPermanentAddress(st.permanentAddress || '');
    setImageUrl(st.imageUrl || '');
    setPassword(st.password || '');
    setRole(st.role || 'Teacher');
    setDesignation(st.designation || '');
    setJoinDate(st.joinDate || '');
    setRfid(st.rfid || st.aRfid || '');
    setSalaryBreakdown(st.salaryBreakdown || { basic: 0, rent: 0, medical: 0, transport: 0, other: 0 });
    setActiveTab('add');
  };

  const handlePrintProfile = (st) => {
    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Staff Profile: ${st.staffId}</title>
        <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
            th { background-color: #f1f5f9; width: 35%; }
        </style>
    </head>
    <body>
        ${getSchoolHeaderHtml('STAFF PROFILE')}
        ${st.imageUrl ? `<div style="text-align: center; margin-bottom: 20px;"><img src="${st.imageUrl}" alt="Profile Image" style="width: 120px; height: 120px; object-fit: cover; border-radius: 8px; border: 2px solid #cbd5e1;" /></div>` : ''}
        <table>
            <tbody>
                <tr><th>Staff ID</th><td><b>${st.staffId}</b></td></tr>
                <tr><th>RFID / বায়োমেট্রিক আইডি</th><td><b>${st.rfid || st.aRfid || '-'}</b></td></tr>
                <tr><th>Name (English)</th><td>${st.nameEn}</td></tr>
                <tr><th>Name (Bangla)</th><td>${st.nameBn || '-'}</td></tr>
                <tr><th>Father's Name</th><td>${st.fatherName || '-'}</td></tr>
                <tr><th>Mother's Name</th><td>${st.motherName || '-'}</td></tr>
                <tr><th>NID Number</th><td>${st.nid || '-'}</td></tr>
                <tr><th>Educational Qualification</th><td>${st.education || '-'}</td></tr>
                <tr><th>Present Address</th><td>${st.presentAddress || '-'}</td></tr>
                <tr><th>Permanent Address</th><td>${st.permanentAddress || '-'}</td></tr>
                <tr><th>Role / Designation</th><td>${st.role} / ${st.designation || '-'}</td></tr>
                <tr><th>Phone</th><td>${st.phone}</td></tr>
                <tr><th>Date of Birth</th><td>${formatDateDDMMYYYY(st.dob) || '-'}</td></tr>
                <tr><th>Joining Date</th><td>${formatDateDDMMYYYY(st.joinDate) || '-'}</td></tr>
                <tr><th>Status</th><td>${st.status || 'Active'}</td></tr>
                <tr><th>Basic Salary</th><td>Tk. ${(st.salaryBreakdown?.basic || 0).toLocaleString('en-IN')}</td></tr>
                <tr><th>Total Gross Salary</th><td><b>Tk. ${(st.totalSalary || 0).toLocaleString('en-IN')}</b></td></tr>
            </tbody>
        </table>
        <div style="margin-top: 50px; text-align: center; font-size: 12px; color: #64748b;">This is a system generated profile.</div>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
    </body>
    </html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingImg(true);
    try {
      const result = await uploadImageSmart(file, {
        schoolId,
        folder: 'staff',
        fileName: staffId || 'staff',
        schoolConfig: sysConfig
      });

      if (result.success) {
        setImageUrl(result.url);
      } else {
        alert("Image upload failed: " + (result.error || "Unknown error"));
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert("An error occurred during upload.");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveStaff = async () => {
    if (!staffId || !nameEn || !phone) return alert("Please fill Staff ID, Name and Phone!");
    setSaving(true);
    try {
      const staffData = {
        staffId, nameEn, nameBn, dob, phone, role, designation, joinDate,
        rfid: (rfid || '').trim(), aRfid: (rfid || '').trim(),
        nid, fatherName, motherName, education, presentAddress, permanentAddress, imageUrl, password,
        salaryBreakdown,
        totalSalary: calcTotal(),
        status: 'Active',
        createdAt: new Date().toISOString()
      };
      
      // Save using staffId as document ID
      await setDoc(doc(db, 'schools', schoolId, 'staff', staffId), staffData);
      
      alert("Staff Information saved successfully!");
      fetchStaff();
      setActiveTab('list');
      
      // Reset
      setStaffId(''); setNameEn(''); setNameBn(''); setDob(''); setPhone(''); setDesignation(''); setJoinDate(''); setRfid('');
      setNid(''); setFatherName(''); setMotherName(''); setEducation(''); setPresentAddress(''); setPermanentAddress(''); setImageUrl(''); setPassword('');
      setSalaryBreakdown({basic: 0, rent: 0, medical: 0, transport: 0, other: 0});
    } catch(e) {
      console.error(e);
      alert("Failed to save staff data.");
    }
    setSaving(false);
  };

  const handleDeleteStaff = async (id) => {
    if (!window.confirm("Are you sure you want to delete this staff member? This action cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'staff', id));
      alert("Staff deleted successfully!");
      fetchStaff();
    } catch (e) {
      console.error(e);
      alert("Failed to delete staff.");
    }
  };

  const handlePaySalary = async () => {
    if (!payFund) return alert("Select a fund to pay from!");
    if (!selectedStaffToPay) return alert("Select a staff member!");
    
    const staff = staffList.find(s => s.staffId === selectedStaffToPay);
    if (!staff) return;

    const basePayable = staff.totalSalary || 0;
    const netPayable = basePayable + Number(bonus) - Number(tax) - Number(otherDeduction);
    
    try {
      const slipId = `PAY-${Date.now().toString().slice(-4)}`;
      const monthPart = salaryMonth;
      const yearPart = salaryYear;

      await syncTransactionToAccounts(db, schoolId, {
        type: 'Expense',
        category: 'Staff Salary',
        amount: netPayable,
        fund: payFund,
        desc: `Salary for ${staff.nameEn} (${salaryMonth} ${salaryYear})`,
        ref: slipId,
        entryBy: currentUser?.email || 'admin',
        // Extra info saved to ledger
        staffId: staff.staffId,
        staffName: staff.nameEn,
        designation: staff.designation,
        month: monthPart,
        year: yearPart,
        basic: staff.salaryBreakdown.basic || 0,
        rent: staff.salaryBreakdown.rent || 0,
        medical: staff.salaryBreakdown.medical || 0,
        transport: staff.salaryBreakdown.transport || 0,
        other: staff.salaryBreakdown.other || 0,
        bonus: Number(bonus),
        bonusRemarks,
        tax: Number(tax),
        otherDeduction: Number(otherDeduction),
        deductionRemarks
      });
      
      alert(`Salary Payment successful! Deducted ৳${netPayable.toLocaleString('en-IN')} from ${payFund}.`);
      fetchLedger();
      
      // Auto print slip
      printPaySlip({
        slipId,
        date: new Date().toLocaleDateString('en-GB'),
        staffId: staff.staffId,
        nameEn: staff.nameEn,
        designation: staff.designation,
        month: monthPart,
        year: yearPart,
        basic: staff.salaryBreakdown.basic || 0,
        rent: staff.salaryBreakdown.rent || 0,
        medical: staff.salaryBreakdown.medical || 0,
        transport: staff.salaryBreakdown.transport || 0,
        other: staff.salaryBreakdown.other || 0,
        bonus: Number(bonus),
        tax: Number(tax),
        otherDeduction: Number(otherDeduction),
        deductionRemarks,
        total: netPayable,
        fund: payFund
      });

      setSelectedStaffToPay('');
      setBonus(0); setBonusRemarks('');
      setTax(0); setOtherDeduction(0); setDeductionRemarks('');
    } catch (error) {
      console.error(error);
      alert("Error processing payment");
    }
  };

  const getSchoolHeaderHtml = (docTitle) => {
    const sName = sysConfig?.schoolNameEn || sysConfig?.schoolNameBn || userProfile?.schoolName || 'Mahin ERP School';
    const sLogo = sysConfig?.logoUrl || sysConfig?.profileImg || userProfile?.logoUrl || '';
    const sAddress = sysConfig?.address || userProfile?.address || '';
    return `
        <div class="header" style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 15px; margin-bottom: 20px;">
            ${sLogo ? `<img src="${sLogo}" alt="Logo" style="height:60px; margin-bottom:10px;" />` : ''}
            <h1 style="margin: 0; font-size: 24px; color: #0f172a; text-transform: uppercase;">${sName}</h1>
            ${sAddress ? `<p style="margin: 5px 0 10px 0; font-size: 12px; color: #475569;">${sAddress}</p>` : ''}
            <p class="title" style="margin: 5px 0 0 0; font-size: 14px; font-weight: bold; color: #3b82f6; letter-spacing: 1px; background:#e0f2fe; display:inline-block; padding:6px 20px; border-radius:20px;">${docTitle}</p>
        </div>
    `;
  };

  const formatDateDDMMYYYY = (dateStr) => {
    if(!dateStr) return '';
    const d = new Date(dateStr);
    if(isNaN(d)) return dateStr; // fallback
    const day = String(d.getDate()).padStart(2, '0');
    const mon = String(d.getMonth()+1).padStart(2, '0');
    return `${day}-${mon}-${d.getFullYear()}`;
  };

  const formatAmt = (val) => {
    const n = Number(val);
    return (isNaN(n) || n === 0) ? '-' : n.toLocaleString('en-IN');
  };

  const printPaySlip = (d) => {
    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Pay Slip: ${d.slipId}</title>
        <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; -webkit-print-color-adjust: exact; print-color-adjust: exact;}
            .slip-container { border: 2px solid #cbd5e1; padding: 25px; border-radius: 8px; width: 100%; max-width: 180mm; margin: 0 auto; box-sizing: border-box;}
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px; font-size: 13px; }
            .info-box { background: #f8fafc; padding: 12px; border: 1px solid #e2e8f0; border-radius: 5px; line-height:1.6; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 40px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
            th { background-color: #f1f5f9; }
            .sign-area { display: flex; justify-content: space-between; margin-top: 50px; font-size: 12px; font-weight: bold;}
            .sign-box { border-top: 1px solid #000; width: 150px; text-align: center; padding-top: 5px; }
        </style>
    </head>
    <body>
        <div class="slip-container">
            ${getSchoolHeaderHtml('SALARY PAY SLIP')}
            <div class="info-grid">
                <div class="info-box">
                    <b>Employee Name:</b> ${d.nameEn} <br>
                    <b>Employee ID:</b> ${d.staffId} <br>
                    <b>Designation:</b> ${d.designation || 'Staff'}
                </div>
                <div class="info-box" style="text-align:right;">
                    <b>Slip No:</b> #${d.slipId} <br>
                    <b>Date:</b> ${d.date} <br>
                    <b>Salary Month:</b> <span style="color:#3b82f6; font-weight:bold;">${d.month}, ${d.year}</span>
                </div>
            </div>
            <table>
                <thead><tr><th style="width:50%;">Earnings Details</th><th style="text-align:right;">Amount (BDT)</th><th style="width:50%; border-left:2px solid #cbd5e1;">Deduction Details</th><th style="text-align:right;">Amount (BDT)</th></tr></thead>
                <tbody>
                    <tr>
                        <td>Basic Salary</td><td style="text-align:right;">${formatAmt(d.basic)}</td>
                        <td style="border-left:2px solid #cbd5e1;">Income Tax</td><td style="text-align:right; color:#ef4444;">${formatAmt(d.tax)}</td>
                    </tr>
                    <tr>
                        <td>House Rent</td><td style="text-align:right;">${formatAmt(d.rent)}</td>
                        <td style="border-left:2px solid #cbd5e1;">Other Deductions</td><td style="text-align:right; color:#ef4444;">${formatAmt(d.otherDeduction)}</td>
                    </tr>
                    <tr>
                        <td>Medical Allowance</td><td style="text-align:right;">${formatAmt(d.medical)}</td>
                        <td style="border-left:2px solid #cbd5e1;">${d.deductionRemarks ? 'Remarks: ' + d.deductionRemarks : ''}</td><td style="text-align:right;"></td>
                    </tr>
                    <tr>
                        <td>Transport & Others</td><td style="text-align:right;">${formatAmt(Number(d.transport||0) + Number(d.other||0))}</td>
                        <td style="border-left:2px solid #cbd5e1;"></td><td></td>
                    </tr>
                    ${d.bonus > 0 ? `<tr><td>Bonus (${d.bonusRemarks || ''})</td><td style="text-align:right;">${formatAmt(d.bonus)}</td><td style="border-left:2px solid #cbd5e1;"></td><td></td></tr>` : ''}
                    <tr style="background:#e0f2fe; font-weight:bold; font-size:15px;">
                        <td colspan="3">NET PAYABLE AMOUNT</td><td style="text-align:right; color:#0f172a;">Tk. ${formatAmt(d.total)}</td>
                    </tr>
                </tbody>
            </table>
            <div style="font-size:11px; color:#64748b; text-align:center;">* Paid via ${d.fund}. This is a system generated pay slip.</div>
            <div class="sign-area">
                <div class="sign-box">Employee Signature</div>
                <div class="sign-box">Authorized Signature</div>
            </div>
        </div>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
    </body>
    </html>`;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const fetchStatement = async () => {
    if(!stfSelect || !stfStartDate || !stfEndDate) return alert("Select staff and both dates");
    try {
      const q = query(collection(db, 'schools', schoolId, 'transactions'), 
                where('category', '==', 'Staff Salary'));
      const snap = await getDocs(q);
      const list = [];
      let totalPaid = 0;
      snap.forEach(d => {
        const data = d.data();
        if(data.staffId === stfSelect && data.date >= stfStartDate && data.date <= stfEndDate) {
            list.push(data);
            totalPaid += (Number(data.amount) || 0);
        }
      });
      
      list.sort((a, b) => new Date(a.date) - new Date(b.date)); // chronological order
      
      const staff = staffList.find(s => s.staffId === stfSelect);
      setStfReport({ staff, fromDate: stfStartDate, toDate: stfEndDate, records: list, totalPaid });
    } catch(e) {
      console.error(e);
      alert("Error generating statement");
    }
  };

  const printYearlyStatement = () => {
    if(!stfReport) return;
    const { staff, fromDate, toDate, records, totalPaid } = stfReport;
    let rows = "";
    records.forEach(r => {
        const ded = (Number(r.tax)||0) + (Number(r.otherDeduction)||0);
        rows += `<tr><td>${r.date}</td><td>${r.ref}</td><td><b>${r.month} ${r.year}</b></td><td style="text-align:right;">${formatAmt(r.basic)}</td><td style="text-align:right; color:#ef4444;">${ded>0 ? formatAmt(ded) : '-'}</td><td style="text-align:right; font-weight:bold;">${formatAmt(r.amount)}</td></tr>`;
    });
    
    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Staff Statement</title>
        <style>
            @page { size: A4 portrait; margin: 15mm; }
            body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; -webkit-print-color-adjust: exact; print-color-adjust: exact;}
            .info-box { background: #f8fafc; padding: 15px; border: 1px solid #e2e8f0; border-radius: 5px; margin-bottom: 20px; font-size: 13px; display:flex; justify-content:space-between;}
            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 30px; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
            th { background-color: #f1f5f9; }
            .meta { text-align: right; font-size: 11px; color: #64748b; margin-top: -10px; margin-bottom:10px;}
        </style>
    </head>
    <body>
        ${getSchoolHeaderHtml(`Employee Salary Statement <br><span style="font-size:12px; font-weight:normal; color:#475569;">(${formatDateDDMMYYYY(fromDate)} to ${formatDateDDMMYYYY(toDate)})</span>`)}
        <div class="meta">Print Date: ${formatDateDDMMYYYY(new Date())}</div>
        <div class="info-box">
            <div>
                <b>Name:</b> ${staff.nameEn} <br>
                <b>Employee ID:</b> ${staff.staffId} <br>
            </div>
            <div style="text-align:right;">
                <b>Designation:</b> ${staff.designation || 'Staff'} <br>
                <b>Phone:</b> ${staff.phone} <br>
            </div>
        </div>
        <table>
            <thead><tr><th>Payment Date</th><th>PaySlip No.</th><th>Salary Month</th><th style="text-align:right;">Basic Pay</th><th style="text-align:right;">Deductions</th><th style="text-align:right;">Net Disbursed</th></tr></thead>
            <tbody>
                ${rows.length > 0 ? rows : `<tr><td colspan="6" style="text-align:center;">No records found</td></tr>`}
                <tr style="background:#e0f2fe; font-weight:bold; font-size:15px;">
                    <td colspan="5" style="text-align:right;">TOTAL DISBURSEMENT:</td>
                    <td style="text-align:right; color:#0f172a;">Tk. ${formatAmt(totalPaid)}</td>
                </tr>
            </tbody>
        </table>
        <div style="font-size:11px; color:#64748b; text-align:center;">This is a system generated salary ledger. No signature is required.</div>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
    </body>
    </html>`;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleUpdateLeaveStatus = async (leaveId, status) => {
    try {
      const remark = window.prompt(`Enter remark for ${status} (optional):`, '');
      if (remark === null) return; // cancelled
      
      await updateDoc(doc(db, 'schools', schoolId, 'leave_applications', leaveId), {
        status,
        adminRemarks: remark,
        approvedAt: new Date().toISOString()
      });
      fetchLeaves();
      alert(`Leave application ${status}!`);
    } catch (e) {
      console.error(e);
      alert("Failed to update status");
    }
  };

  const handlePrintLeaveForm = (lv) => {
    const staff = staffList.find(s => s.staffId === lv.staffId) || {};
    
    // Formatting ID to YYMMDDHHMMSS if it's not already
    let displayId = lv.id;
    if (displayId.length > 15 && lv.appliedAt?.toDate) {
      const d = lv.appliedAt.toDate();
      const pad = n => String(n).padStart(2, '0');
      displayId = `${String(d.getFullYear()).slice(-2)}${pad(d.getMonth()+1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    }

    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>Leave Application Form - ${lv.staffName}</title>
        <style>
            @page { size: A4 portrait; margin: 20mm; }
            body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #1e293b; font-size: 14px; line-height: 1.6; }
            .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #cbd5e1; padding-bottom: 15px; }
            .staff-info { display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 25px; font-size: 13px; }
            .section { margin-bottom: 25px; }
            .row { display: flex; margin-bottom: 10px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 5px; }
            .label { width: 30%; font-weight: bold; }
            .val { width: 70%; }
            .reason-box { border: 1px solid #cbd5e1; padding: 15px; border-radius: 5px; min-height: 80px; background: #f8fafc; }
            .signatures { display: flex; justify-content: space-between; margin-top: 80px; font-weight: bold; text-align: center; }
            .sig-line { border-top: 1px solid #000; width: 200px; padding-top: 10px; }
        </style>
    </head>
    <body>
        ${getSchoolHeaderHtml('OFFICIAL LEAVE APPLICATION FORM')}
        
        <div class="staff-info">
            <div>
                <b>Applicant Name:</b> ${lv.staffName} <br>
                <b>Designation:</b> ${staff.designation || 'Staff'}
            </div>
            <div style="text-align: right;">
                <b>Applicant ID:</b> ${lv.staffId} <br>
                <b>Mobile Number:</b> ${staff.phone || 'N/A'}
            </div>
        </div>
        
        <div class="section">
            <div class="row"><div class="label">Application ID:</div><div class="val">${displayId}</div></div>
            <div class="row"><div class="label">Date of Application:</div><div class="val">${lv.appliedAt?.toDate ? lv.appliedAt.toDate().toLocaleDateString() : 'N/A'}</div></div>
        </div>

        <div class="section">
            <div class="row"><div class="label">Leave Type:</div><div class="val"><b>${lv.leaveType}</b></div></div>
            <div class="row"><div class="label">Leave Duration:</div><div class="val">${lv.startDate} to ${lv.endDate} (${lv.days} Days)</div></div>
        </div>

        <div class="section">
            <div style="font-weight: bold; margin-bottom: 8px;">Reason for Leave:</div>
            <div class="reason-box">${lv.reason}</div>
        </div>

        <div class="section">
            <div class="row"><div class="label">Application Status:</div><div class="val" style="color: ${lv.status==='Approved'?'#10b981':lv.status==='Rejected'?'#ef4444':'#f59e0b'}; font-weight:bold;">${lv.status.toUpperCase()}</div></div>
            ${lv.adminRemarks ? `<div class="row"><div class="label">Admin Remarks:</div><div class="val">${lv.adminRemarks}</div></div>` : ''}
        </div>

        <div class="signatures">
            <div class="sig-line">Applicant Signature<br><span style="font-size:11px; font-weight:normal;">(Date: ............................)</span></div>
            <div class="sig-line">Authorized Signatory<br><span style="font-size:11px; font-weight:normal;">(Principal / HR Head)</span></div>
        </div>
        <script>setTimeout(() => { window.print(); window.close(); }, 500);<\/script>
    </body>
    </html>`;
    const printWindow = window.open('', '_blank');
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className={styles.hrApp}>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${activeTab === 'dashboard' ? styles.active : ''}`} onClick={() => setActiveTab('dashboard')}>📊 Dashboard</button>
        <button className={`${styles.tab} ${activeTab === 'list' ? styles.active : ''}`} onClick={() => setActiveTab('list')}>👥 Staff Directory</button>
        <button className={`${styles.tab} ${activeTab === 'add' ? styles.active : ''}`} onClick={() => setActiveTab('add')}>➕ Add / Update</button>
        <button className={`${styles.tab} ${activeTab === 'attendance' ? styles.active : ''}`} onClick={() => { setActiveTab('attendance'); fetchTodayAttendance(); }}>⏰ Attendance</button>
        <button className={`${styles.tab} ${activeTab === 'payroll' ? styles.active : ''}`} onClick={() => setActiveTab('payroll')}>💸 Process Salary</button>
        <button className={`${styles.tab} ${activeTab === 'leave' ? styles.active : ''}`} onClick={() => setActiveTab('leave')}>📝 Leave Mgmt.</button>
        <button className={`${styles.tab} ${activeTab === 'history' ? styles.active : ''}`} onClick={() => setActiveTab('history')}>📜 Ledger</button>
        <button className={`${styles.tab} ${activeTab === 'statement' ? styles.active : ''}`} onClick={() => setActiveTab('statement')}>📈 Yearly</button>
      </div>

      {activeTab === 'dashboard' && (
        <div className={styles.dashboardContainer}>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>👥</div>
            <div className={styles.statInfo}>
              <h4>Active Staff</h4>
              <h2>{activeStaffCount}</h2>
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>💰</div>
            <div className={styles.statInfo}>
              <h4>Total Paid ({currentYear})</h4>
              <h2>৳ {totalPaidThisYear.toLocaleString('en-IN')}</h2>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'list' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>Staff Directory & Search</div>
          <input type="text" className={styles.formControl} placeholder="Search by ID, Name or Phone..." style={{ marginBottom: '20px' }} />
          
          <div className={styles.tableResponsive}>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Phone</th>
                  <th>Total Salary</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {staffList.map(st => (
                  <tr key={st.id}>
                    <td>
                      <b>{st.staffId}</b>
                      {(st.rfid || st.aRfid) && (
                        <span style={{ display: 'block', fontSize: '11px', color: '#0284c7', background: '#f0f9ff', border: '1px solid #bae6fd', padding: '1px 6px', borderRadius: '4px', width: 'fit-content', marginTop: '3px' }}>
                          RFID: {st.rfid || st.aRfid}
                        </span>
                      )}
                    </td>
                    <td>{st.nameEn}<br/><small>{st.nameBn}</small></td>
                    <td>{st.role}</td>
                    <td>{st.phone}</td>
                    <td>৳ {st.totalSalary?.toLocaleString('en-IN')}</td>
                    <td><span className={`${styles.badge} ${st.status === 'Active' ? styles.badgeActive : ''}`}>{st.status || 'Active'}</span></td>
                    <td>
                      <button className={styles.btn} style={{ background: '#e2e8f0', color: '#333', marginRight: '5px' }} onClick={() => handleEditStaff(st)}>✏️ Edit</button>
                      <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginRight: '5px' }} onClick={() => handlePrintProfile(st)}>🖨️ Profile</button>
                      <button className={styles.btn} style={{ background: '#fee2e2', color: '#dc2626' }} onClick={() => handleDeleteStaff(st.staffId)}>🗑️ Delete</button>
                    </td>
                  </tr>
                ))}
                {staffList.length === 0 && (
                  <tr><td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>No staff found. Please add a new staff.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div className={styles.cardTitle} style={{ margin: 0 }}>⏰ Today's Staff Attendance (শিক্ষক/কর্মচারী দৈনিক হাজিরা)</div>
              <p style={{ margin: '5px 0 0 0', color: '#64748b', fontSize: '13px' }}>
                তারিখ: {new Date().toLocaleDateString('bn-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            <button 
              className={styles.btn} 
              style={{ background: '#2563eb', color: '#ffffff', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              onClick={() => navigate('/dashboard/attendance')}
            >
              📅 ওপেন স্মার্ট হাজিরা সিস্টেম (Open Attendance System)
            </button>
          </div>

          {loadingAttendance ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>⏳ আজকের হাজিরা লোড হচ্ছে...</div>
          ) : todayAttendance ? (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '15px', marginBottom: '20px' }}>
                <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '8px', border: '1px solid #cbd5e1', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>মোট স্টাফ</div>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a' }}>{todayAttendance.totalStaff || 0}</div>
                </div>
                <div style={{ background: '#ecfdf5', padding: '15px', borderRadius: '8px', border: '1px solid #86efac', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#047857', fontWeight: 'bold' }}>উপস্থিত</div>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: '#059669' }}>{todayAttendance.presentCount || 0}</div>
                </div>
                <div style={{ background: '#fef2f2', padding: '15px', borderRadius: '8px', border: '1px solid #fca5a5', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#b91c1c', fontWeight: 'bold' }}>অনুপস্থিত</div>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: '#dc2626' }}>{todayAttendance.absentCount || 0}</div>
                </div>
                <div style={{ background: '#fffbeb', padding: '15px', borderRadius: '8px', border: '1px solid #fde68a', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#b45309', fontWeight: 'bold' }}>বিলম্ব (Late)</div>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: '#d97706' }}>{todayAttendance.lateCount || 0}</div>
                </div>
                <div style={{ background: '#eff6ff', padding: '15px', borderRadius: '8px', border: '1px solid #bfdbfe', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 'bold' }}>ছুটি (Leave)</div>
                  <div style={{ fontSize: '24px', fontWeight: '800', color: '#2563eb' }}>{todayAttendance.leaveCount || 0}</div>
                </div>
              </div>

              <div className={styles.tableResponsive}>
                <table>
                  <thead>
                    <tr>
                      <th>Staff ID</th>
                      <th>নাম (Name)</th>
                      <th>পদবি (Role & Designation)</th>
                      <th>স্ট্যাটাস (Status)</th>
                      <th>প্রবেশ সময় (In-Time)</th>
                      <th>মন্তব্য</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(todayAttendance.records || []).map((r, i) => (
                      <tr key={i}>
                        <td><b>{r.staffId}</b></td>
                        <td>{r.nameEn} {r.nameBn && <small style={{ color: '#64748b' }}>({r.nameBn})</small>}</td>
                        <td>{r.role} - <small>{r.designation || '-'}</small></td>
                        <td>
                          <span style={{
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontWeight: 'bold',
                            fontSize: '12px',
                            background: r.status === 'Present' ? '#d1fae5' : r.status === 'Absent' ? '#fee2e2' : r.status === 'Late' ? '#fef3c7' : '#e0e7ff',
                            color: r.status === 'Present' ? '#065f46' : r.status === 'Absent' ? '#991b1b' : r.status === 'Late' ? '#92400e' : '#3730a3'
                          }}>
                            {r.status}
                          </span>
                        </td>
                        <td>{r.inTime || '-'}</td>
                        <td>{r.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', background: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
              <div style={{ fontSize: '36px', marginBottom: '10px' }}>📋</div>
              <h4 style={{ margin: '0 0 6px', color: '#0f172a' }}>আজকের শিক্ষক/কর্মচারী হাজিরা এখনও সংরক্ষিত হয়নি</h4>
              <p style={{ margin: '0 0 16px', color: '#64748b', fontSize: '13.5px' }}>
                ম্যানুয়ালি হাজিরা নিতে অথবা ডিভাইস / এক্সেল ফাইল থেকে হাজিরা ইম্পোর্ট করতে স্মার্ট হাজিরা সিস্টেমে যান।
              </p>
              <button 
                className={styles.btn} 
                style={{ background: '#2563eb', color: '#ffffff', padding: '10px 24px', borderRadius: '8px', fontWeight: 'bold' }}
                onClick={() => navigate('/dashboard/attendance')}
              >
                👉 Take Staff Attendance Now
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab === 'leave' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>Leave Applications</div>
          
          <div className={styles.tableResponsive}>
            <table>
              <thead>
                <tr>
                  <th>Date Applied</th>
                  <th>Staff ID & Name</th>
                  <th>Leave Details</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {leaveApps.map(lv => (
                  <tr key={lv.id}>
                    <td>{lv.appliedAt?.toDate ? lv.appliedAt.toDate().toLocaleDateString() : 'N/A'}</td>
                    <td><b>{lv.staffId}</b><br/>{lv.staffName}</td>
                    <td>
                      <span className={styles.badge}>{lv.leaveType}</span><br/>
                      <small>{lv.startDate} to {lv.endDate} ({lv.days} Days)</small>
                    </td>
                    <td style={{ maxWidth: '200px', whiteSpace: 'normal' }}>{lv.reason}</td>
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold',
                        backgroundColor: lv.status === 'Approved' ? '#d1fae5' : lv.status === 'Rejected' ? '#fee2e2' : '#fef3c7',
                        color: lv.status === 'Approved' ? '#047857' : lv.status === 'Rejected' ? '#b91c1c' : '#b45309'
                      }}>
                        {lv.status}
                      </span>
                    </td>
                    <td>
                      {lv.status === 'Pending' && (
                        <div style={{ display: 'flex', gap: '5px', marginBottom: '5px' }}>
                          <button className={`${styles.btn} ${styles.btnSuccess}`} style={{ padding: '4px 8px', fontSize: '12px' }} onClick={() => handleUpdateLeaveStatus(lv.id, 'Approved')}>Approve</button>
                          <button className={`${styles.btn} ${styles.btnDanger}`} style={{ padding: '4px 8px', fontSize: '12px', background: '#ef4444' }} onClick={() => handleUpdateLeaveStatus(lv.id, 'Rejected')}>Reject</button>
                        </div>
                      )}
                      <button className={`${styles.btn} ${styles.btnOutline}`} style={{ padding: '4px 8px', fontSize: '12px', width: '100%', border: '1px solid #cbd5e1' }} onClick={() => handlePrintLeaveForm(lv)}>
                        🖨️ Print Form
                      </button>
                    </td>
                  </tr>
                ))}
                {leaveApps.length === 0 && (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>No leave applications found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'add' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>➕ Add New Staff</div>
          
          <h4 className={styles.sectionTitle}>1. Personal Information</h4>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}><label>Staff ID (Required)</label><input type="text" className={styles.formControl} value={staffId} onChange={e=>setStaffId(e.target.value)} placeholder="e.g. 26-TCH-001" /></div>
            <div className={styles.formGroup}><label>Name (English)</label><input type="text" className={styles.formControl} value={nameEn} onChange={e=>setNameEn(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Name (Bangla)</label><input type="text" className={styles.formControl} value={nameBn} onChange={e=>setNameBn(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Phone Number</label><input type="text" className={styles.formControl} value={phone} onChange={e=>setPhone(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Date of Birth</label><input type="date" className={styles.formControl} value={dob} onChange={e=>setDob(e.target.value)} /></div>
            <div className={styles.formGroup}><label>NID Number</label><input type="text" className={styles.formControl} value={nid} onChange={e=>setNid(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Father's Name</label><input type="text" className={styles.formControl} value={fatherName} onChange={e=>setFatherName(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Mother's Name</label><input type="text" className={styles.formControl} value={motherName} onChange={e=>setMotherName(e.target.value)} /></div>
            <div className={styles.formGroup}><label>Last Educational Qualification</label><input type="text" className={styles.formControl} value={education} onChange={e=>setEducation(e.target.value)} placeholder="e.g. MA, B.Ed" /></div>
            <div className={styles.formGroup}>
              <label>Profile Image (Upload)</label>
              <input type="file" className={styles.formControl} onChange={handleImageUpload} accept="image/*" />
              {uploadingImg && <span style={{fontSize: '12px', color: '#f59e0b'}}>Uploading...</span>}
              {imageUrl && <div style={{marginTop: '10px'}}><img src={imageUrl} alt="Profile" style={{height: '60px', borderRadius: '4px', objectFit: 'cover', border: '1px solid #cbd5e1'}} /></div>}
            </div>
            <div className={styles.formGroup}><label>Present Address</label><textarea className={styles.formControl} rows="2" value={presentAddress} onChange={e=>setPresentAddress(e.target.value)}></textarea></div>
            <div className={styles.formGroup}><label>Permanent Address</label><textarea className={styles.formControl} rows="2" value={permanentAddress} onChange={e=>setPermanentAddress(e.target.value)}></textarea></div>
          </div>

          <h4 className={styles.sectionTitle}>2. Professional Information</h4>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>System Role</label>
              <select className={styles.formControl} value={role} onChange={e=>setRole(e.target.value)}>
                <option value="Teacher">Teacher (TCH)</option>
                <option value="Admin">Admin (ADM)</option>
                <option value="Accountant">Accountant (ACC)</option>
                <option value="Staff">Staff (STF)</option>
              </select>
            </div>
            <div className={styles.formGroup}><label>Designation</label><input type="text" className={styles.formControl} value={designation} onChange={e=>setDesignation(e.target.value)} placeholder="e.g. Assistant Teacher" /></div>
            <div className={styles.formGroup}><label>Joining Date</label><input type="date" className={styles.formControl} value={joinDate} onChange={e=>setJoinDate(e.target.value)} /></div>
            <div className={styles.formGroup}><label>RFID / বায়োমেট্রিক আইডি (মেশিনের নম্বর)</label><input type="text" className={styles.formControl} value={rfid} onChange={e=>setRfid(e.target.value)} placeholder="যেমন: 77 বা মেশিনের নম্বর" /></div>
            <div className={styles.formGroup}>
              <label>Portal Login Password</label>
              <input type="text" className={styles.formControl} value={password} onChange={e=>setPassword(e.target.value)} placeholder="e.g. 123456" />
            </div>
          </div>

          <h4 className={styles.sectionTitle}>3. Salary Breakdown (৳)</h4>
          <div className={`${styles.formGrid} ${styles.salaryGrid}`}>
            <div className={styles.formGroup}><label>Basic Salary</label><input type="number" name="basic" value={salaryBreakdown.basic} onChange={handleSalaryChange} className={styles.formControl} /></div>
            <div className={styles.formGroup}><label>House Rent</label><input type="number" name="rent" value={salaryBreakdown.rent} onChange={handleSalaryChange} className={styles.formControl} /></div>
            <div className={styles.formGroup}><label>Medical</label><input type="number" name="medical" value={salaryBreakdown.medical} onChange={handleSalaryChange} className={styles.formControl} /></div>
            <div className={styles.formGroup}><label>Transport</label><input type="number" name="transport" value={salaryBreakdown.transport} onChange={handleSalaryChange} className={styles.formControl} /></div>
            <div className={styles.formGroup}><label>Other</label><input type="number" name="other" value={salaryBreakdown.other} onChange={handleSalaryChange} className={styles.formControl} /></div>
            <div className={styles.formGroup}>
              <label>Total Gross Salary</label>
              <input type="number" value={calcTotal()} readOnly className={styles.formControl} style={{ background: '#dcfce7', fontWeight: '800', color: '#15803d', borderColor: '#16a34a' }} />
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ fontSize: '15px', padding: '15px', width: '100%' }} onClick={handleSaveStaff} disabled={saving}>
              {saving ? '⏳ Saving...' : '💾 Save Staff Information'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'payroll' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>💸 Process Salary Payment (Integrates with Accounts)</div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Select Staff</label>
              <select className={styles.formControl} value={selectedStaffToPay} onChange={e=>setSelectedStaffToPay(e.target.value)}>
                <option value="">-- Select --</option>
                {staffList.map(st => (
                  <option key={st.id} value={st.staffId}>{st.nameEn} ({st.staffId})</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Salary Month</label>
              <select className={styles.formControl} value={salaryMonth} onChange={e=>setSalaryMonth(e.target.value)}>
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Salary Year</label>
              <select className={styles.formControl} value={salaryYear} onChange={e=>setSalaryYear(e.target.value)}>
                {[2025, 2026, 2027, 2028, 2029, 2030].map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Accounts Fund (Deducts from this account)</label>
              <select className={styles.formControl} value={payFund} onChange={e=>setPayFund(e.target.value)}>
                {Object.keys(funds).map(f => <option key={f} value={f}>{f} (Bal: {funds[f]})</option>)}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>Bonus / Incentive (৳)</label>
              <input type="number" className={styles.formControl} value={bonus} onChange={e=>setBonus(e.target.value)} />
            </div>
            <div className={styles.formGroup}>
              <label>Bonus Remarks</label>
              <input type="text" className={styles.formControl} value={bonusRemarks} onChange={e=>setBonusRemarks(e.target.value)} placeholder="e.g. Eid Bonus" />
            </div>
            <div className={styles.formGroup}>
              <label>Income Tax Deduct (৳)</label>
              <input type="number" className={styles.formControl} value={tax} onChange={e=>setTax(e.target.value)} style={{ borderColor: '#ef4444' }} />
            </div>
            <div className={styles.formGroup}>
              <label>Other Deduction (৳)</label>
              <input type="number" className={styles.formControl} value={otherDeduction} onChange={e=>setOtherDeduction(e.target.value)} style={{ borderColor: '#ef4444' }} />
            </div>
            <div className={styles.formGroup}>
              <label>Deduction Remarks</label>
              <input type="text" className={styles.formControl} value={deductionRemarks} onChange={e=>setDeductionRemarks(e.target.value)} placeholder="e.g. Late fee" />
            </div>
          </div>
          
          <div className={styles.payableBox}>
            <span className={styles.payableLabel}>Net Payable Amount:</span>
            <span className={styles.payableValue}>
              ৳ {((staffList.find(s => s.staffId === selectedStaffToPay)?.totalSalary || 0) + Number(bonus) - Number(tax) - Number(otherDeduction)).toLocaleString('en-IN')}
            </span>
          </div>
          <button className={`${styles.btn} ${styles.btnSuccess}`} style={{ width: '100%', fontSize: '15px', padding: '15px' }} onClick={handlePaySalary}>
            ✅ Confirm Payment & Print Slip
          </button>
        </div>
      )}

      {activeTab === 'history' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>📜 Salary Disbursement Ledger</div>
          <div style={{ marginBottom: '15px' }}>
            <select className={styles.formControl} value={ledgerStaffFilter} onChange={e=>setLedgerStaffFilter(e.target.value)}>
                <option value="">-- All Staff --</option>
                {staffList.map(st => <option key={st.id} value={st.staffId}>{st.nameEn} ({st.staffId})</option>)}
            </select>
          </div>
          <div className={styles.tableResponsive}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>PaySlip ID</th>
                  <th>Name / ID</th>
                  <th>Month</th>
                  <th>Fund Account</th>
                  <th>Total Paid</th>
                </tr>
              </thead>
              <tbody>
                {ledgerLogs.filter(l => ledgerStaffFilter ? l.staffId === ledgerStaffFilter : true).map((log) => (
                  <tr key={log.id}>
                    <td>{formatDateDDMMYYYY(log.date)}</td>
                    <td><b>{log.ref}</b></td>
                    <td>{log.staffName}<br/><small>{log.staffId}</small></td>
                    <td>{log.month}-{log.year}</td>
                    <td>{log.fund}</td>
                    <td><b>৳ {log.amount.toLocaleString('en-IN')}</b></td>
                    <td>
                      <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => printPaySlip({
                        slipId: log.ref, date: formatDateDDMMYYYY(log.date), staffId: log.staffId, nameEn: log.staffName,
                        designation: log.designation, month: log.month, year: log.year, total: log.amount,
                        basic: log.basic, rent: log.rent, medical: log.medical, transport: log.transport,
                        other: log.other, bonus: log.bonus, bonusRemarks: log.bonusRemarks,
                        tax: log.tax, otherDeduction: log.otherDeduction, deductionRemarks: log.deductionRemarks,
                        fund: log.fund
                      })}>🖨️ Slip</button>
                    </td>
                  </tr>
                ))}
                {ledgerLogs.filter(l => ledgerStaffFilter ? l.staffId === ledgerStaffFilter : true).length === 0 && (
                  <tr><td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>No recent salary logs found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'statement' && (
        <div className={styles.card}>
          <div className={styles.cardTitle}>📊 Generate Staff Yearly Statement</div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label>Select Staff / Teacher</label>
              <select className={styles.formControl} value={stfSelect} onChange={e=>setStfSelect(e.target.value)}>
                <option value="">-- Select Staff --</option>
                {staffList.map(st => <option key={st.id} value={st.staffId}>{st.nameEn} ({st.staffId})</option>)}
              </select>
            </div>
            <div className={styles.formGroup}>
              <label>From Date</label>
              <input type="date" className={styles.formControl} value={stfStartDate} onChange={e=>setStfStartDate(e.target.value)} />
            </div>
            <div className={styles.formGroup}>
              <label>To Date</label>
              <input type="date" className={styles.formControl} value={stfEndDate} onChange={e=>setStfEndDate(e.target.value)} />
            </div>
            <div className={styles.formGroup} style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className={`${styles.btn} ${styles.btnPrimary}`} style={{ width: '100%', padding: '12px' }} onClick={fetchStatement}>
                🔍 Generate Report
              </button>
            </div>
          </div>
          
          {stfReport && (
            <div style={{ marginTop: '25px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                <div>
                  <h3 style={{ color: '#0f172a', margin: 0 }}>{stfReport.staff.nameEn}</h3>
                  <p style={{ color: '#64748b', fontSize: '14px', margin: 0 }}>Salary Report ({formatDateDDMMYYYY(stfReport.fromDate)} to {formatDateDDMMYYYY(stfReport.toDate)})</p>
                </div>
                <button className={`${styles.btn} ${styles.btnSuccess}`} onClick={printYearlyStatement}>🖨️ Print Statement</button>
              </div>
              <div className={styles.tableResponsive}>
                <table>
                  <thead>
                    <tr><th>Date</th><th>PaySlip ID</th><th>Salary Month</th><th>Basic</th><th>Bonus</th><th>Net Paid</th><th>Fund Ac.</th></tr>
                  </thead>
                  <tbody>
                    {stfReport.records.length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center' }}>No salary records found for selected dates.</td></tr>
                    ) : (
                      <>
                        {stfReport.records.map((r, i) => (
                          <tr key={i}>
                            <td>{formatDateDDMMYYYY(r.date)}</td>
                            <td style={{ fontFamily: 'monospace', color: '#3b82f6' }}>{r.ref}</td>
                            <td><b>{r.month} {r.year}</b></td>
                            <td>৳ {r.basic}</td>
                            <td>৳ {r.bonus || 0}</td>
                            <td style={{ fontWeight: 'bold' }}>৳ {r.amount}</td>
                            <td>{r.fund}</td>
                          </tr>
                        ))}
                        <tr>
                          <td colSpan="5" style={{ textAlign: 'right', fontWeight: 'bold' }}>Total Disbursed:</td>
                          <td colSpan="2" style={{ fontWeight: 'bold', color: '#10b981', fontSize: '16px' }}>৳ {stfReport.totalPaid.toLocaleString('en-IN')}</td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HRPayroll;
