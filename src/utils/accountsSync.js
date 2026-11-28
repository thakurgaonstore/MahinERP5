import { doc, getDoc, setDoc, addDoc, collection } from 'firebase/firestore';

/**
 * Synchronizes a transaction to the unified Accounts system.
 * 
 * @param {Object} db - Firestore database instance
 * @param {string} schoolId - Tenant ID
 * @param {Object} params - Transaction parameters
 * @param {string} params.type - "Income" or "Expense"
 * @param {string} params.category - The category (e.g., "Student Fee", "Staff Salary")
 * @param {number} params.amount - Amount of the transaction
 * @param {string} params.fund - The fund to deduct/add to (e.g., "Cash Counter")
 * @param {string} params.desc - Description
 * @param {string} params.ref - Reference (e.g., Invoice ID, Payroll ID)
 * @param {string} params.entryBy - Email or identifier of the user
 * @param {string} params.date - Date in YYYY-MM-DD format
 */
export const syncTransactionToAccounts = async (db, schoolId, params) => {
  const { type, category, amount, fund, desc, ref, entryBy, date, ...rest } = params;
  
  const numAmt = Number(amount);
  if (isNaN(numAmt) || numAmt <= 0) return; // Invalid amount

  try {
    // 1. Fetch current settings to get funds
    const settingsRef = doc(db, 'schools', schoolId, 'settings', 'accounts');
    const setSnap = await getDoc(settingsRef);
    let funds = {};
    
    if (setSnap.exists()) {
      funds = setSnap.data().funds || { 'Cash Counter': 0 };
    } else {
      funds = { 'Cash Counter': 0 };
    }

    let lifetimeIncome = setSnap.exists() ? (setSnap.data().lifetimeIncome || 0) : 0;
    let lifetimeExpense = setSnap.exists() ? (setSnap.data().lifetimeExpense || 0) : 0;

    // 2. Add/Deduct from fund and track lifetime totals
    const targetFund = fund || 'Cash Counter';
    if (type === 'Income') {
      funds[targetFund] = (funds[targetFund] || 0) + numAmt;
      lifetimeIncome += numAmt;
    } else if (type === 'Expense') {
      funds[targetFund] = (funds[targetFund] || 0) - numAmt;
      lifetimeExpense += numAmt;
    }

    // 3. Update settings
    await setDoc(settingsRef, { funds, lifetimeIncome, lifetimeExpense }, { merge: true });

    // 4. Create Transaction Document
    const txnData = {
      date: date || new Date().toISOString().split('T')[0],
      voucher: 'V-' + Date.now().toString().slice(-6),
      type: type,
      category: category,
      fund: targetFund,
      amount: numAmt,
      ref: ref || '',
      desc: desc || '',
      entryBy: entryBy || 'system',
      createdAt: new Date().toISOString(),
      ...rest
    };

    await addDoc(collection(db, 'schools', schoolId, 'transactions'), txnData);
    
    return { success: true, transaction: txnData };
  } catch (error) {
    console.error("Error syncing to accounts:", error);
    return { success: false, error };
  }
};
