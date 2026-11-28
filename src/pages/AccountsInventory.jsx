import React, { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, doc, getDoc, setDoc, getDocs, addDoc, query, orderBy, deleteDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import styles from './AccountsInventory.module.css';
import { MdSpaceDashboard, MdAddCircleOutline, MdHistory, MdClose, MdTrendingUp, MdBarChart, MdPieChart, MdSettings, MdPrint, MdDelete } from 'react-icons/md';

const Accounts = () => {
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  
  const [accTab, setAccTab] = useState('dash');

  const userRole = (userProfile?.role || '').toLowerCase();
  const isRestrictedRole = userRole === 'accountant' || userRole === 'staff';

  // Global Settings for Printing
  const [schoolInfo, setSchoolInfo] = useState({});

  // Accounts Data
  const [funds, setFunds] = useState({});
  const [incomeCats, setIncomeCats] = useState([]);
  const [expenseCats, setExpenseCats] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [lifetimeIncome, setLifetimeIncome] = useState(0);
  const [lifetimeExpense, setLifetimeExpense] = useState(0);
  
  // Settings Form State
  const [newIncCat, setNewIncCat] = useState('');
  const [newExpCat, setNewExpCat] = useState('');
  const [newFund, setNewFund] = useState('');

  // Transaction Form
  const [tDate, setTDate] = useState(new Date().toISOString().split('T')[0]);
  const [tType, setTType] = useState('Income');
  const [tCategory, setTCategory] = useState('');
  const [tFund, setTFund] = useState('');
  const [tAmount, setTAmount] = useState('');
  const [tRef, setTRef] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [saving, setSaving] = useState(false);

  // History & Search
  const [searchQ, setSearchQ] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 20;

  // Modal
  const [modalTxn, setModalTxn] = useState(null);

  // Report Filters
  const [repYear, setRepYear] = useState(new Date().getFullYear().toString());
  const [repMonth, setRepMonth] = useState((new Date().getMonth() + 1).toString().padStart(2, '0'));
  const [pnlFilter, setPnlFilter] = useState('all'); // 'all', 'month', 'year'

  // Archive
  const [archiveYear, setArchiveYear] = useState('');
  const [isArchiving, setIsArchiving] = useState(false);

  useEffect(() => {
    fetchAccountsData();
    fetchSchoolInfo();
  }, []);

  const fetchSchoolInfo = async () => {
    try {
      const snap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (snap.exists()) setSchoolInfo(snap.data());
    } catch(e) {}
  };

  const fetchAccountsData = async () => {
    try {
      // 1. Fetch config (funds, categories)
      const settingsRef = doc(db, 'schools', schoolId, 'settings', 'accounts');
      const setSnap = await getDoc(settingsRef);
      let d = {};
      if (setSnap.exists()) {
        d = setSnap.data();
        setFunds(d.funds || { 'Cash Counter': 0 });
        setIncomeCats(d.incomeCats || []);
        setExpenseCats(d.expenseCats || []);
        
        if (d.incomeCats?.length > 0) setTCategory(d.incomeCats[0]);
        if (Object.keys(d.funds || {}).length > 0) setTFund(Object.keys(d.funds)[0]);
      } else {
        // Initialize default
        const def = { funds: { 'Cash Counter': 0, 'Bank Account': 0, 'bKash': 0 }, incomeCats: ['Student Fee', 'Donation'], expenseCats: ['Utility Bill', 'Staff Salary', 'Inventory Purchase'] };
        await setDoc(settingsRef, def);
        d = def;
        setFunds(def.funds); setIncomeCats(def.incomeCats); setExpenseCats(def.expenseCats);
        setTCategory(def.incomeCats[0]); setTFund(Object.keys(def.funds)[0]);
      }

      // 2. Fetch transactions
      const q = query(collection(db, 'schools', schoolId, 'transactions'), orderBy('createdAt', 'desc'));
      const tSnap = await getDocs(q);
      const list = [];
      let calcInc = 0;
      let calcExp = 0;
      tSnap.forEach(docSnap => {
        const tx = docSnap.data();
        list.push({ id: docSnap.id, ...tx });
        if (tx.type === 'Income') calcInc += Number(tx.amount || 0);
        if (tx.type === 'Expense') calcExp += Number(tx.amount || 0);
      });
      setTransactions(list);

      let totalInc = d.lifetimeIncome !== undefined ? d.lifetimeIncome : calcInc;
      let totalExp = d.lifetimeExpense !== undefined ? d.lifetimeExpense : calcExp;
      
      if (d.lifetimeIncome === undefined) {
         await setDoc(settingsRef, { lifetimeIncome: totalInc, lifetimeExpense: totalExp }, { merge: true });
      }
      setLifetimeIncome(totalInc);
      setLifetimeExpense(totalExp);
    } catch (e) {
      console.error("Error fetching accounts:", e);
    }
  };

  useEffect(() => {
    if (tType === 'Transfer') {
      const fundKeys = Object.keys(funds);
      if (fundKeys.length > 0) setTCategory(fundKeys[0]); // Category becomes To Fund
    } else if (tType === 'Income') {
      if (incomeCats.length > 0) setTCategory(incomeCats[0]);
    } else {
      if (expenseCats.length > 0) setTCategory(expenseCats[0]);
    }
  }, [tType, incomeCats, expenseCats, funds]);

  const saveSettings = async (updates) => {
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'), updates, { merge: true });
      fetchAccountsData();
    } catch(e) {
      console.error(e);
      alert("Error saving settings");
    }
  };

  const handleAddSetting = (type) => {
    if (type === 'income' && newIncCat) {
      if (!incomeCats.includes(newIncCat)) saveSettings({ incomeCats: [...incomeCats, newIncCat] });
      setNewIncCat('');
    } else if (type === 'expense' && newExpCat) {
      if (!expenseCats.includes(newExpCat)) saveSettings({ expenseCats: [...expenseCats, newExpCat] });
      setNewExpCat('');
    } else if (type === 'fund' && newFund) {
      if (!funds[newFund]) saveSettings({ funds: { ...funds, [newFund]: 0 } });
      setNewFund('');
    }
  };

  const handleDeleteSetting = (type, val) => {
    if (!window.confirm(`Are you sure you want to remove ${val}?`)) return;
    if (type === 'income') {
      saveSettings({ incomeCats: incomeCats.filter(c => c !== val) });
    } else if (type === 'expense') {
      saveSettings({ expenseCats: expenseCats.filter(c => c !== val) });
    } else if (type === 'fund') {
      const f = { ...funds };
      delete f[val];
      saveSettings({ funds: f });
    }
  };

  const saveTransaction = async () => {
    if (!tAmount || Number(tAmount) <= 0) return alert("সঠিক টাকার পরিমাণ দিন!");
    setSaving(true);
    try {
      let updatedFunds = { ...funds };
      let numAmt = Number(tAmount);
      let updatedLifetimeIncome = lifetimeIncome;
      let updatedLifetimeExpense = lifetimeExpense;

      if (tType === 'Income') {
        updatedFunds[tFund] = (updatedFunds[tFund] || 0) + numAmt;
        updatedLifetimeIncome += numAmt;
      } else if (tType === 'Expense') {
        updatedFunds[tFund] = (updatedFunds[tFund] || 0) - numAmt;
        updatedLifetimeExpense += numAmt;
      } else if (tType === 'Transfer') {
        updatedFunds[tFund] = (updatedFunds[tFund] || 0) - numAmt;
        updatedFunds[tCategory] = (updatedFunds[tCategory] || 0) + numAmt; 
      }

      const txnData = {
        date: tDate,
        voucher: 'V-' + Date.now().toString().slice(-6),
        type: tType,
        category: tCategory,
        fund: tFund,
        amount: numAmt,
        ref: tRef,
        desc: tDesc,
        entryBy: userProfile?.name ? `${userProfile.name} (${userProfile.role || 'Admin'})` : (currentUser?.email || 'admin'),
        staffId: userProfile?.staffId || '',
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'schools', schoolId, 'transactions'), txnData);
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'), { funds: updatedFunds, lifetimeIncome: updatedLifetimeIncome, lifetimeExpense: updatedLifetimeExpense }, { merge: true });

      alert("Transaction saved successfully!");
      setTAmount(''); setTRef(''); setTDesc('');
      setAccTab('dash');
      fetchAccountsData();
    } catch (e) {
      console.error(e);
      alert("Error saving transaction");
    }
    setSaving(false);
  };

  const deleteTransaction = async (txn) => {
    if (isRestrictedRole) {
      return alert("🚫 নিরাপত্তা নোটিশ: অডিট ও অর্থ সুরক্ষা নীতির কারণে ট্রানজ্যাকশন ডিলিট করার ক্ষমতা শুধুমাত্র প্রধান শিক্ষক বা স্কুল অ্যাডমিনের রয়েছে।");
    }
    if (!window.confirm("Are you sure you want to delete this transaction? This will reverse the fund balance.")) return;
    try {
      let updatedFunds = { ...funds };
      let updatedLifetimeIncome = lifetimeIncome;
      let updatedLifetimeExpense = lifetimeExpense;

      if (txn.type === 'Income') {
        updatedFunds[txn.fund] -= txn.amount;
        updatedLifetimeIncome -= txn.amount;
      } else if (txn.type === 'Expense') {
        updatedFunds[txn.fund] += txn.amount;
        updatedLifetimeExpense -= txn.amount;
      } else if (txn.type === 'Transfer') {
        updatedFunds[txn.fund] += txn.amount;
        updatedFunds[txn.category] -= txn.amount;
      }
      
      await deleteDoc(doc(db, 'schools', schoolId, 'transactions', txn.id));
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'), { funds: updatedFunds, lifetimeIncome: updatedLifetimeIncome, lifetimeExpense: updatedLifetimeExpense }, { merge: true });
      fetchAccountsData();
      setModalTxn(null);
    } catch(e) {
      alert("Error deleting transaction");
    }
  };

  const handleArchive = async () => {
    if (isRestrictedRole) {
      return alert("🚫 নিরাপত্তা নোটিশ: ডাটা আর্কাইভ বা পুরানো রেকর্ড মোছার অনুমতি শুধুমাত্র প্রধান শিক্ষকের রয়েছে।");
    }
    if (!archiveYear) return alert("Select a year to delete data.");
    if (!window.confirm(`Are you SURE you want to delete all transaction records for the year ${archiveYear}?\n\n(Don't worry: Your Global Fund Balances, Lifetime Income, and Lifetime Expense will NOT change.)`)) return;

    setIsArchiving(true);
    try {
      const q = query(collection(db, 'schools', schoolId, 'transactions'));
      const qs = await getDocs(q);
      const toDelete = [];
      qs.forEach(d => {
        if (d.data().date && d.data().date.startsWith(archiveYear)) {
          toDelete.push(d.id);
        }
      });

      if (toDelete.length === 0) {
        alert(`No transactions found for the year ${archiveYear}.`);
        setIsArchiving(false);
        return;
      }

      // Delete sequentially to avoid 500-limit batch errors
      for (const id of toDelete) {
        await deleteDoc(doc(db, 'schools', schoolId, 'transactions', id));
      }

      alert(`Successfully deleted ${toDelete.length} transaction records for ${archiveYear}.\nSummary balances remain intact.`);
      fetchAccountsData();
      setArchiveYear('');
    } catch (e) {
      console.error(e);
      alert("Error deleting old transactions.");
    }
    setIsArchiving(false);
  };

  // Stats Logic
  const today = new Date().toISOString().split('T')[0];
  const thisMonth = today.slice(0, 7);
  const thisYear = today.slice(0, 4);

  let tIn = 0, tOut = 0, mIn = 0, mOut = 0, yIn = 0, yOut = 0;
  transactions.forEach(t => {
    if (t.type === 'Income') {
      if (t.date === today) tIn += t.amount;
      if (t.date.startsWith(thisMonth)) mIn += t.amount;
      if (t.date.startsWith(thisYear)) yIn += t.amount;
    } else if (t.type === 'Expense') {
      if (t.date === today) tOut += t.amount;
      if (t.date.startsWith(thisMonth)) mOut += t.amount;
      if (t.date.startsWith(thisYear)) yOut += t.amount;
    }
  });

  const filteredHistory = transactions.filter(t => 
    t.voucher.toLowerCase().includes(searchQ.toLowerCase()) || 
    (t.desc || '').toLowerCase().includes(searchQ.toLowerCase()) ||
    (t.ref || '').toLowerCase().includes(searchQ.toLowerCase()) ||
    t.category.toLowerCase().includes(searchQ.toLowerCase())
  );
  
  const totalPages = Math.ceil(filteredHistory.length / rowsPerPage) || 1;
  const paginatedHistory = filteredHistory.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const formatDate = (ds) => {
    if (!ds) return '';
    const parts = ds.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return ds;
  };

  // --- Reports Logic ---
  const monthlyData = {};
  transactions.forEach(t => {
    if (repYear !== 'All' && !t.date.startsWith(repYear)) return;
    
    const ym = t.date.slice(0, 7);
    if (!monthlyData[ym]) monthlyData[ym] = { income: 0, expense: 0 };
    if (t.type === 'Income') monthlyData[ym].income += t.amount;
    if (t.type === 'Expense') monthlyData[ym].expense += t.amount;
  });
  let monthlyList = Object.keys(monthlyData).sort().reverse().map(ym => ({
    month: ym,
    income: monthlyData[ym].income,
    expense: monthlyData[ym].expense,
    net: monthlyData[ym].income - monthlyData[ym].expense
  }));
  if (repMonth !== 'All' && repYear !== 'All') {
    const targetYM = `${repYear}-${repMonth}`;
    monthlyList = monthlyList.filter(m => m.month === targetYM);
  }

  const yearlyData = {};
  transactions.forEach(t => {
    const y = t.date.slice(0, 4);
    if (repYear !== 'All' && y !== repYear) return;

    if (!yearlyData[y]) yearlyData[y] = { income: 0, expense: 0 };
    if (t.type === 'Income') yearlyData[y].income += t.amount;
    if (t.type === 'Expense') yearlyData[y].expense += t.amount;
  });
  const yearlyList = Object.keys(yearlyData).sort().reverse().map(y => ({
    year: y,
    income: yearlyData[y].income,
    expense: yearlyData[y].expense,
    net: yearlyData[y].income - yearlyData[y].expense
  }));

  let totalRevenue = 0, totalCosts = 0;
  const pnlCategoryData = {};
  transactions.forEach(t => {
    const y = t.date.slice(0, 4);
    const m = t.date.slice(5, 7);
    
    if (pnlFilter === 'year' && y !== repYear) return;
    if (pnlFilter === 'month' && (y !== repYear || m !== repMonth)) return;

    if (t.type === 'Income') {
      totalRevenue += t.amount;
      pnlCategoryData[t.category] = (pnlCategoryData[t.category] || 0) + t.amount;
    }
    if (t.type === 'Expense') {
      totalCosts += t.amount;
      pnlCategoryData[t.category] = (pnlCategoryData[t.category] || 0) + t.amount;
    }
  });
  const pnlList = Object.keys(pnlCategoryData).map(c => {
    const isInc = incomeCats.includes(c) || transactions.find(tx=>tx.category===c)?.type === 'Income';
    return {
      category: c,
      type: isInc ? 'Income' : 'Expense',
      amount: pnlCategoryData[c]
    }
  }).sort((a,b) => b.amount - a.amount);
  const netProfit = totalRevenue - totalCosts;

  const availableYears = [...new Set(transactions.map(t => t.date.slice(0, 4)))].sort().reverse();
  if (!availableYears.includes(new Date().getFullYear().toString())) availableYears.unshift(new Date().getFullYear().toString());


  // --- Print Handler ---
  const handlePrint = (reportType) => {
    const schName = schoolInfo.schoolNameEn || 'Smart School';
    const sLogo = schoolInfo.logoUrl ? `<img src="${schoolInfo.logoUrl}" style="height:60px; object-fit:contain; margin-bottom:10px;">` : '';
    
    let reportTitle = '';
    let reportHTML = '';

    if (reportType === 'monthly') {
      reportTitle = 'Monthly Income & Expense Report';
      reportHTML = `<table style="width:100%; border-collapse:collapse; margin-top:20px;">
        <thead><tr style="background:#f1f5f9; text-align:left;"><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Month</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Total Income</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Total Expense</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Net Balance</th></tr></thead>
        <tbody>
          ${monthlyList.map(m => `<tr><td style="padding:10px; border-bottom:1px solid #e2e8f0;">${m.month}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0; color:#10b981;">৳ ${m.income.toLocaleString('en-IN')}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0; color:#ef4444;">৳ ${m.expense.toLocaleString('en-IN')}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0;">৳ ${m.net.toLocaleString('en-IN')}</td></tr>`).join('')}
        </tbody>
      </table>`;
    } else if (reportType === 'yearly') {
      reportTitle = 'Yearly Income & Expense Report';
      reportHTML = `<table style="width:100%; border-collapse:collapse; margin-top:20px;">
        <thead><tr style="background:#f1f5f9; text-align:left;"><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Year</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Total Income</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Total Expense</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Net Balance</th></tr></thead>
        <tbody>
          ${yearlyList.map(y => `<tr><td style="padding:10px; border-bottom:1px solid #e2e8f0;">${y.year}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0; color:#10b981;">৳ ${y.income.toLocaleString('en-IN')}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0; color:#ef4444;">৳ ${y.expense.toLocaleString('en-IN')}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0;">৳ ${y.net.toLocaleString('en-IN')}</td></tr>`).join('')}
        </tbody>
      </table>`;
    } else if (reportType === 'pnl') {
      reportTitle = 'Profit & Loss Statement';
      reportHTML = `
      <div style="display:flex; justify-content:space-between; gap:20px; margin-top:20px;">
        <div style="flex:1; padding:20px; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#166534;">Total Revenue</h4><div style="font-size:24px; font-weight:bold; color:#10b981;">৳ ${totalRevenue.toLocaleString('en-IN')}</div>
        </div>
        <div style="flex:1; padding:20px; background:#fef2f2; border:1px solid #fecaca; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:#991b1b;">Total Costs</h4><div style="font-size:24px; font-weight:bold; color:#ef4444;">৳ ${totalCosts.toLocaleString('en-IN')}</div>
        </div>
        <div style="flex:1; padding:20px; background:${netProfit>=0?'#eff6ff':'#fef2f2'}; border:1px solid ${netProfit>=0?'#bfdbfe':'#fecaca'}; border-radius:10px;">
          <h4 style="margin:0 0 10px 0; color:${netProfit>=0?'#1e40af':'#991b1b'};">Net ${netProfit>=0?'Profit':'Loss'}</h4><div style="font-size:24px; font-weight:bold; color:${netProfit>=0?'#1d4ed8':'#b91c1c'};">৳ ${Math.abs(netProfit).toLocaleString('en-IN')}</div>
        </div>
      </div>
      <h4 style="margin-top:30px;">Category Wise Breakdown</h4>
      <table style="width:100%; border-collapse:collapse; margin-top:10px;">
        <thead><tr style="background:#f1f5f9; text-align:left;"><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Category</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Type</th><th style="padding:10px; border-bottom:2px solid #cbd5e1;">Amount</th></tr></thead>
        <tbody>
          ${pnlList.map(c => `<tr><td style="padding:10px; border-bottom:1px solid #e2e8f0;">${c.category}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0;">${c.type}</td><td style="padding:10px; border-bottom:1px solid #e2e8f0; font-weight:bold;">৳ ${c.amount.toLocaleString('en-IN')}</td></tr>`).join('')}
        </tbody>
      </table>`;
    }

    const html = `<!DOCTYPE html><html><head><title>${reportTitle}</title>
    <style>body{font-family:sans-serif; padding:20px; color:#333;}</style></head><body>
      <div style="text-align:center; border-bottom:2px solid #000; padding-bottom:15px; margin-bottom:20px;">
        ${sLogo}
        <h1 style="margin:0;">${schName}</h1>
        <h3 style="margin:5px 0 0 0; color:#555;">${reportTitle}</h3>
        <p style="margin:5px 0 0 0; font-size:12px;">Printed on: ${new Date().toLocaleString()}</p>
      </div>
      ${reportHTML}
      <script>window.print();</script>
    </body></html>`;
    
    const w = window.open();
    w.document.write(html);
    w.document.close();
  };


  return (
    <div>
      <div style={{marginTop: '20px'}}></div>

      <div className={styles.subTabs}>
        <button className={`${styles.subTabBtn} ${accTab === 'dash' ? styles.active : ''}`} onClick={() => setAccTab('dash')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdSpaceDashboard size={20} /> Dashboard</button>
        <button className={`${styles.subTabBtn} ${accTab === 'entry' ? styles.active : ''}`} onClick={() => setAccTab('entry')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdAddCircleOutline size={20} /> New Entry</button>
        <button className={`${styles.subTabBtn} ${accTab === 'history' ? styles.active : ''}`} onClick={() => { setAccTab('history'); setCurrentPage(1); setSearchQ(''); }} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdHistory size={20} /> Transaction History</button>
        <div style={{width: '2px', background: '#e2e8f0', margin: '0 5px'}}></div>
        <button className={`${styles.subTabBtn} ${accTab === 'monthly' ? styles.active : ''}`} onClick={() => setAccTab('monthly')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdBarChart size={20} /> Monthly Report</button>
        <button className={`${styles.subTabBtn} ${accTab === 'yearly' ? styles.active : ''}`} onClick={() => setAccTab('yearly')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdTrendingUp size={20} /> Yearly Report</button>
        <button className={`${styles.subTabBtn} ${accTab === 'pnl' ? styles.active : ''}`} onClick={() => setAccTab('pnl')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdPieChart size={20} /> Profit & Loss</button>
        {!isRestrictedRole && (
          <>
            <div style={{width: '2px', background: '#e2e8f0', margin: '0 5px'}}></div>
            <button className={`${styles.subTabBtn} ${accTab === 'settings' ? styles.active : ''}`} onClick={() => setAccTab('settings')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdSettings size={20} /> Settings</button>
            <button className={`${styles.subTabBtn} ${accTab === 'archive' ? styles.active : ''}`} onClick={() => setAccTab('archive')} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><MdDelete size={20} /> Old Data Delete</button>
          </>
        )}
      </div>

      <div className={styles.card}>
        {accTab === 'dash' && (
          <div>
            <div className={styles.dashboardGrid}>
              {Object.keys(funds).sort().map(fName => {
                const lName = fName.toLowerCase();
                const bgClass = lName.includes('bkash') ? styles.bkash : (lName.includes('nagad') ? styles.nagad : (lName.includes('bank') ? styles.bank : ''));
                return (
                  <div key={fName} className={`${styles.balanceCard} ${bgClass}`}>
                    <div className={styles.bcTitle}>{fName}</div>
                    <div className={styles.bcAmount}>৳ {(funds[fName] || 0).toLocaleString('en-IN')}</div>
                  </div>
                );
              })}
            </div>

            <div className={styles.dashboardGrid} style={{ marginTop: '20px' }}>
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>আজকের আয় (Today)</h4><div className={`${styles.amt} ${styles.statIn}`}>৳ {tIn.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>আজকের ব্যয় (Today)</h4><div className={`${styles.amt} ${styles.statOut}`}>৳ {tOut.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>মাসিক আয় (This Month)</h4><div className={`${styles.amt} ${styles.statIn}`}>৳ {mIn.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>মাসিক ব্যয় (This Month)</h4><div className={`${styles.amt} ${styles.statOut}`}>৳ {mOut.toLocaleString('en-IN')}</div></div>
              </div>
              
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>বাৎসরিক আয় ({thisYear})</h4><div className={`${styles.amt} ${styles.statIn}`}>৳ {yIn.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statInfo}><h4>বাৎসরিক ব্যয় ({thisYear})</h4><div className={`${styles.amt} ${styles.statOut}`}>৳ {yOut.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox} style={{ background: 'var(--accent-blue)', color: 'white' }}>
                <div className={styles.statInfo}><h4 style={{ color: 'white' }}>সর্বমোট আয় (Total)</h4><div className={`${styles.amt}`} style={{ color: 'white' }}>৳ {lifetimeIncome.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox} style={{ background: 'var(--accent-orange)', color: 'white' }}>
                <div className={styles.statInfo}><h4 style={{ color: 'white' }}>সর্বমোট ব্যয় (Total)</h4><div className={`${styles.amt}`} style={{ color: 'white' }}>৳ {lifetimeExpense.toLocaleString('en-IN')}</div></div>
              </div>
            </div>

            <h3 className={styles.cardTitle} style={{ marginTop: '20px' }}>Recent 30 Transactions</h3>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Date</th><th>Voucher No</th><th>Type</th><th>Category</th><th>Fund</th><th>Amount</th></tr>
                </thead>
                <tbody>
                  {transactions.slice(0, 30).map(t => (
                    <tr key={t.id}>
                      <td>{formatDate(t.date)}</td>
                      <td style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>{t.voucher}</td>
                      <td><span className={`${styles.badge} ${t.type === 'Income' ? styles.in : (t.type === 'Expense' ? styles.out : styles.trf)}`}>{t.type}</span></td>
                      <td>{t.type === 'Transfer' ? `To: ${t.category}` : t.category}</td>
                      <td><b>{t.fund}</b></td>
                      <td style={{ fontWeight: 'bold' }}>৳ {t.amount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr><td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>No transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {accTab === 'entry' && (
          <div>
            <h3 className={styles.cardTitle}>নতুন আয়, ব্যয় বা ফান্ড ট্রান্সফার</h3>
            <div className={styles.formGrid}>
              <div className={styles.formGroup}><label>তারিখ (Date)</label><input type="date" className={styles.formControl} value={tDate} onChange={e=>setTDate(e.target.value)} /></div>
              <div className={styles.formGroup}>
                <label>ধরন (Type)</label>
                <select className={styles.formControl} value={tType} onChange={e=>setTType(e.target.value)}>
                  <option value="Income">Income (আয়)</option>
                  <option value="Expense">Expense (ব্যয়)</option>
                  <option value="Transfer">Fund Transfer (স্থানান্তর)</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>{tType === 'Transfer' ? 'যে ফান্ডে যাবে (To Fund)' : 'খাত (Category)'}</label>
                <select className={styles.formControl} value={tCategory} onChange={e=>setTCategory(e.target.value)}>
                  {tType === 'Transfer' && Object.keys(funds).map(f => <option key={f} value={f}>{f}</option>)}
                  {tType === 'Income' && incomeCats.map(c => <option key={c} value={c}>{c}</option>)}
                  {tType === 'Expense' && expenseCats.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>{tType === 'Transfer' ? 'যে ফান্ড থেকে যাবে (From Fund)' : 'ফান্ড (Fund)'}</label>
                <select className={styles.formControl} value={tFund} onChange={e=>setTFund(e.target.value)}>
                  {Object.keys(funds).map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
              <div className={styles.formGroup}><label>পরিমাণ (Amount ৳)</label><input type="number" className={styles.formControl} value={tAmount} onChange={e=>setTAmount(e.target.value)} /></div>
              <div className={styles.formGroup}><label>রেফারেন্স (Ref / Bill)</label><input type="text" className={styles.formControl} value={tRef} onChange={e=>setTRef(e.target.value)} /></div>
            </div>
            <div className={styles.formGroup} style={{ marginBottom: '15px' }}><label>বিস্তারিত বিবরণ</label><input type="text" className={styles.formControl} value={tDesc} onChange={e=>setTDesc(e.target.value)} /></div>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={saveTransaction} disabled={saving}>{saving ? '⏳ Saving...' : '💾 সেভ করুন'}</button>
          </div>
        )}

        {accTab === 'history' && (
          <div>
            <div className={styles.searchBar}>
              <input 
                type="text" 
                className={styles.formControl} 
                placeholder="ভাউচার নং, রেফারেন্স বা বিবরণ দিয়ে খুঁজুন..." 
                value={searchQ}
                onChange={(e) => { setSearchQ(e.target.value); setCurrentPage(1); }}
              />
              <button className={`${styles.btn} ${styles.btnPrimary}`}>🔍 Search</button>
            </div>
            
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Date</th><th>Voucher No</th><th>Type</th><th>Category</th><th>Fund</th><th>Amount</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {paginatedHistory.map(t => (
                    <tr key={t.id}>
                      <td>{formatDate(t.date)}</td>
                      <td style={{ fontWeight: 'bold' }}>{t.voucher}</td>
                      <td><span className={`${styles.badge} ${t.type === 'Income' ? styles.in : (t.type === 'Expense' ? styles.out : styles.trf)}`}>{t.type}</span></td>
                      <td>{t.type === 'Transfer' ? `To: ${t.category}` : t.category}</td>
                      <td><b>{t.fund}</b></td>
                      <td style={{ fontWeight: 'bold' }}>৳ {t.amount.toLocaleString('en-IN')}</td>
                      <td>
                        <button 
                          style={{ background: 'var(--bg-main)', border: '1px solid var(--border-color)', padding: '5px 10px', borderRadius: '5px', cursor: 'pointer' }}
                          onClick={() => setModalTxn(t)}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                  {paginatedHistory.length === 0 && (
                    <tr><td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>No transactions found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.pagination}>
              <button className={styles.pageBtn} onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Previous</button>
              <span style={{ fontWeight: 'bold', color: 'var(--text-secondary)' }}>Page {currentPage} of {totalPages}</span>
              <button className={styles.pageBtn} onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</button>
            </div>
          </div>
        )}

        {accTab === 'monthly' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', marginBottom: 0 }}>📊 Monthly Income & Expense Report</h3>
              <div style={{ display: 'flex', gap: '10px' }}>
                <select className={styles.formControl} value={repYear} onChange={e=>setRepYear(e.target.value)} style={{ width: 'auto' }}>
                  <option value="All">All Years</option>
                  {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <select className={styles.formControl} value={repMonth} onChange={e=>setRepMonth(e.target.value)} style={{ width: 'auto' }}>
                  <option value="All">All Months</option>
                  {Array.from({length: 12}, (_, i) => {
                    const m = (i + 1).toString().padStart(2, '0');
                    const mName = new Date(0, i).toLocaleString('default', { month: 'short' });
                    return <option key={m} value={m}>{m} ({mName})</option>
                  })}
                </select>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => handlePrint('monthly')}><MdPrint size={18} /> Print</button>
              </div>
            </div>
            <div style={{ overflowX: 'auto', marginTop: '20px' }}>
              <table>
                <thead>
                  <tr><th>Month (YYYY-MM)</th><th>Total Income</th><th>Total Expense</th><th>Net Balance</th></tr>
                </thead>
                <tbody>
                  {monthlyList.map(m => (
                    <tr key={m.month}>
                      <td style={{ fontWeight: 'bold' }}>{m.month}</td>
                      <td className={styles.statIn} style={{ fontWeight: 'bold' }}>৳ {m.income.toLocaleString('en-IN')}</td>
                      <td className={styles.statOut} style={{ fontWeight: 'bold' }}>৳ {m.expense.toLocaleString('en-IN')}</td>
                      <td className={m.net >= 0 ? styles.statIn : styles.statOut} style={{ fontWeight: 'bold' }}>৳ {m.net.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {monthlyList.length === 0 && (
                    <tr><td colSpan="4" style={{ textAlign: 'center', padding: '20px' }}>No monthly records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {accTab === 'yearly' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', marginBottom: 0 }}>📈 Yearly Income & Expense Report</h3>
              <div style={{ display: 'flex', gap: '10px' }}>
                <select className={styles.formControl} value={repYear} onChange={e=>setRepYear(e.target.value)} style={{ width: 'auto' }}>
                  <option value="All">All Years</option>
                  {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => handlePrint('yearly')}><MdPrint size={18} /> Print</button>
              </div>
            </div>
            <div style={{ overflowX: 'auto', marginTop: '20px' }}>
              <table>
                <thead>
                  <tr><th>Year</th><th>Total Income</th><th>Total Expense</th><th>Net Balance</th></tr>
                </thead>
                <tbody>
                  {yearlyList.map(y => (
                    <tr key={y.year}>
                      <td style={{ fontWeight: 'bold' }}>{y.year}</td>
                      <td className={styles.statIn} style={{ fontWeight: 'bold' }}>৳ {y.income.toLocaleString('en-IN')}</td>
                      <td className={styles.statOut} style={{ fontWeight: 'bold' }}>৳ {y.expense.toLocaleString('en-IN')}</td>
                      <td className={y.net >= 0 ? styles.statIn : styles.statOut} style={{ fontWeight: 'bold' }}>৳ {y.net.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {yearlyList.length === 0 && (
                    <tr><td colSpan="4" style={{ textAlign: 'center', padding: '20px' }}>No yearly records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {accTab === 'pnl' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', marginBottom: 0 }}>💼 Category Wise Income & Expense</h3>
              <div style={{ display: 'flex', gap: '10px' }}>
                <select className={styles.formControl} value={pnlFilter} onChange={e=>setPnlFilter(e.target.value)} style={{ width: 'auto' }}>
                  <option value="all">All Time</option>
                  <option value="year">Specific Year</option>
                  <option value="month">Specific Month</option>
                </select>
                {(pnlFilter === 'year' || pnlFilter === 'month') && (
                  <select className={styles.formControl} value={repYear} onChange={e=>setRepYear(e.target.value)} style={{ width: 'auto' }}>
                    {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                )}
                {pnlFilter === 'month' && (
                  <select className={styles.formControl} value={repMonth} onChange={e=>setRepMonth(e.target.value)} style={{ width: 'auto' }}>
                    {Array.from({length: 12}, (_, i) => {
                      const m = (i + 1).toString().padStart(2, '0');
                      const mName = new Date(0, i).toLocaleString('default', { month: 'short' });
                      return <option key={m} value={m}>{m} ({mName})</option>
                    })}
                  </select>
                )}
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => handlePrint('pnl')}><MdPrint size={18} /> Print</button>
              </div>
            </div>
            
            <div className={styles.dashboardGrid} style={{ marginTop: '20px' }}>
              <div className={styles.statBox} style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                <div className={styles.statInfo}><h4 style={{ color: '#166534' }}>Total Revenue</h4><div className={`${styles.amt} ${styles.statIn}`}>৳ {totalRevenue.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox} style={{ background: '#fef2f2', borderColor: '#fecaca' }}>
                <div className={styles.statInfo}><h4 style={{ color: '#991b1b' }}>Total Costs (Expense)</h4><div className={`${styles.amt} ${styles.statOut}`}>৳ {totalCosts.toLocaleString('en-IN')}</div></div>
              </div>
              <div className={styles.statBox} style={{ background: netProfit >= 0 ? '#eff6ff' : '#fef2f2', borderColor: netProfit >= 0 ? '#bfdbfe' : '#fecaca' }}>
                <div className={styles.statInfo}>
                  <h4 style={{ color: netProfit >= 0 ? '#1e40af' : '#991b1b' }}>Net {netProfit >= 0 ? 'Profit' : 'Loss'}</h4>
                  <div className={styles.amt} style={{ color: netProfit >= 0 ? '#1d4ed8' : '#b91c1c' }}>৳ {Math.abs(netProfit).toLocaleString('en-IN')}</div>
                </div>
              </div>
            </div>

            <h3 className={styles.cardTitle} style={{ marginTop: '30px', fontSize: '16px', borderBottom: 'none' }}>Category Wise Breakdown</h3>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Category</th><th>Type</th><th>Total Amount</th></tr>
                </thead>
                <tbody>
                  {pnlList.map(c => (
                    <tr key={c.category}>
                      <td style={{ fontWeight: 'bold' }}>{c.category}</td>
                      <td><span className={`${styles.badge} ${c.type === 'Income' ? styles.in : styles.out}`}>{c.type}</span></td>
                      <td style={{ fontWeight: 'bold' }}>৳ {c.amount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {pnlList.length === 0 && (
                    <tr><td colSpan="3" style={{ textAlign: 'center', padding: '20px' }}>No categories found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {accTab === 'settings' && (
          <div>
            <h3 className={styles.cardTitle}>⚙️ Accounts Settings</h3>
            
            <div className={styles.dashboardGrid}>
              <div className={styles.statBox} style={{ display: 'block' }}>
                <h4>Income Categories</h4>
                <div style={{ display: 'flex', gap: '5px', margin: '15px 0' }}>
                  <input type="text" className={styles.formControl} value={newIncCat} onChange={e=>setNewIncCat(e.target.value)} placeholder="New Category" />
                  <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={()=>handleAddSetting('income')}>Add</button>
                </div>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {incomeCats.map(c => (
                    <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px', borderBottom: '1px solid #e2e8f0' }}>
                      {c} <button style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }} onClick={()=>handleDeleteSetting('income', c)}><MdDelete /></button>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.statBox} style={{ display: 'block' }}>
                <h4>Expense Categories</h4>
                <div style={{ display: 'flex', gap: '5px', margin: '15px 0' }}>
                  <input type="text" className={styles.formControl} value={newExpCat} onChange={e=>setNewExpCat(e.target.value)} placeholder="New Category" />
                  <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={()=>handleAddSetting('expense')}>Add</button>
                </div>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {expenseCats.map(c => (
                    <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px', borderBottom: '1px solid #e2e8f0' }}>
                      {c} <button style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }} onClick={()=>handleDeleteSetting('expense', c)}><MdDelete /></button>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.statBox} style={{ display: 'block' }}>
                <h4>Funds / Bank Accounts</h4>
                <div style={{ display: 'flex', gap: '5px', margin: '15px 0' }}>
                  <input type="text" className={styles.formControl} value={newFund} onChange={e=>setNewFund(e.target.value)} placeholder="e.g., Dutch Bangla Bank" />
                  <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={()=>handleAddSetting('fund')}>Add</button>
                </div>
                <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                  {Object.keys(funds).map(f => (
                    <div key={f} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px', borderBottom: '1px solid #e2e8f0' }}>
                      {f} (৳{funds[f].toLocaleString('en-IN')}) <button style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer' }} onClick={()=>handleDeleteSetting('fund', f)}><MdDelete /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

          </div>
        )}

        {accTab === 'archive' && (
          <div>
            <h3 className={styles.cardTitle} style={{ color: 'var(--accent-red)' }}>Old Data Delete (Archive)</h3>
            <div style={{ background: '#fef2f2', border: '1px solid #f87171', padding: '20px', borderRadius: '8px', color: '#991b1b', marginBottom: '20px' }}>
              <h4 style={{ margin: '0 0 10px 0' }}>⚠️ Warning: Delete Old Transactions</h4>
              <p style={{ margin: 0, lineHeight: '1.6' }}>
                এখান থেকে কোনো নির্দিষ্ট বছরের সকল বিস্তারিত লেনদেনের রেকর্ড ডিলেট করা যাবে। 
                <br/>
                <b>আপনার ফান্ডের বর্তমান ব্যালেন্স (জের) এবং ড্যাশবোর্ডের সর্বমোট আয়-ব্যয়ের হিসেবে কোনো পরিবর্তন হবে না।</b> শুধুমাত্র ডাটাবেস খালি করতে চাইলে অনেক পুরোনো ডাটা ডিলেট করতে পারেন।
              </p>
            </div>
            
            <div style={{ display: 'flex', gap: '15px', alignItems: 'flex-end', maxWidth: '500px' }}>
              <div className={styles.formGroup} style={{ flex: 1 }}>
                <label>বছর নির্বাচন করুন (Select Year)</label>
                <select className={styles.formControl} value={archiveYear} onChange={e => setArchiveYear(e.target.value)}>
                  <option value="">-- Select Year --</option>
                  {[...Array(10)].map((_, i) => {
                    const y = new Date().getFullYear() - i;
                    return <option key={y} value={y}>{y}</option>;
                  })}
                </select>
              </div>
              <button 
                onClick={handleArchive} 
                disabled={isArchiving || !archiveYear}
                style={{ padding: '12px 20px', background: 'var(--accent-red)', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                {isArchiving ? '⏳ Deleting...' : '🗑️ Delete Records'}
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Modal for Transaction Details */}
      {modalTxn && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <button 
              style={{ position: 'absolute', right: '20px', top: '20px', border: 'none', background: 'none', cursor: 'pointer', color: '#94a3b8' }}
              onClick={() => setModalTxn(null)}
            >
              <MdClose size={24} />
            </button>
            <h3 style={{ marginBottom: '20px', color: '#1e293b', borderBottom: '1px solid #cbd5e1', paddingBottom: '10px' }}>ভাউচার বিস্তারিত</h3>
            
            <div className={styles.detRow}><span>Voucher No:</span> <strong style={{ color: '#2563eb' }}>{modalTxn.voucher}</strong></div>
            <div className={styles.detRow}><span>Date:</span> <strong>{formatDate(modalTxn.date)}</strong></div>
            <div className={styles.detRow}><span>Type:</span> <strong>{modalTxn.type}</strong></div>
            <div className={styles.detRow}><span>Amount:</span> <strong style={{ fontSize: '18px' }}>৳ {modalTxn.amount.toLocaleString('en-IN')}</strong></div>
            
            <div className={styles.detRow}>
              <span>Account:</span> 
              <span>
                {modalTxn.type === 'Transfer' 
                  ? <><span style={{color:'#64748b'}}>From:</span> <b>{modalTxn.fund}</b> <br/><span style={{color:'#64748b'}}>To:</span> <b>{modalTxn.category}</b></>
                  : <><span style={{color:'#64748b'}}>Fund:</span> <b>{modalTxn.fund}</b> <br/><span style={{color:'#64748b'}}>Cat:</span> <b>{modalTxn.category}</b></>
                }
              </span>
            </div>
            
            <div className={styles.detRow}><span>Reference:</span> <span>{modalTxn.ref || '-'}</span></div>
            <div className={styles.detRow}><span>Description:</span> <span>{modalTxn.desc || '-'}</span></div>
            <div className={styles.detRow}><span>Entry By:</span> <span style={{ fontSize: '12px', color: '#64748b' }}>{modalTxn.entryBy}</span></div>
            
            <div style={{ marginTop: '20px', textAlign: 'right' }}>
              {!isRestrictedRole ? (
                <button 
                  onClick={() => deleteTransaction(modalTxn)}
                  style={{ background: '#ef4444', color: 'white', border: 'none', padding: '8px 15px', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                  <MdDelete style={{ verticalAlign: 'middle', marginRight: '5px' }} /> Delete Transaction
                </button>
              ) : (
                <div style={{ fontSize: '12px', color: '#64748b', fontStyle: 'italic', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px' }}>
                  <span>🔒 অডিট নিরাপত্তা: ট্রানজ্যাকশন মোছার ক্ষমতা শুধুমাত্র স্কুল অ্যাডমিনের রয়েছে।</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Accounts;
