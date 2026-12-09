import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../firebase/config';
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, getDoc, setDoc, query, where, limit } from 'firebase/firestore';
import styles from './InventoryManager.module.css';
import { 
  MdInventory, 
  MdAddShoppingCart, 
  MdList, 
  MdSpaceDashboard, 
  MdWarning, 
  MdSettings, 
  MdDelete, 
  MdPrint, 
  MdSearch, 
  MdFilterList, 
  MdCalendarToday, 
  MdDateRange, 
  MdTrendingUp, 
  MdTrendingDown, 
  MdReceipt, 
  MdPerson, 
  MdArrowUpward, 
  MdArrowDownward, 
  MdCheckCircle, 
  MdOutlineShoppingBag,
  MdEdit,
  MdFileDownload
} from 'react-icons/md';
import { syncTransactionToAccounts } from '../utils/accountsSync';
import { useAuth } from '../context/AuthContext';
import * as XLSX from 'xlsx';

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DEFAULT_CATEGORIES = [
  'Stationery', 
  'Books & Syllabus', 
  'Uniform & Badges', 
  'Electronics & ICT', 
  'Lab & Science Equipment', 
  'Sports & Games'
];

const InventoryManager = () => {
  const { currentUser, userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  const userRole = (userProfile?.role || '').toLowerCase();
  const isRestrictedRole = userRole === 'accountant' || userRole === 'staff';

  // ════════ MAIN NAVIGATION TABS ════════
  // 1. 'items_stock': Items & Stock Movement
  // 2. 'sales_consume': Sales & Internal Usage
  // 3. 'reports': Monthly & Yearly Reports
  // 4. 'settings': Inventory Settings
  const [activeTab, setActiveTab] = useState('items_stock');

  // Sub-tabs
  const [stockSubTab, setStockSubTab] = useState('table'); // 'table' | 'register' | 'stock_in' | 'stock_out' | 'logs'
  const [salesSubTab, setSalesSubTab] = useState('counter'); // 'counter' | 'consume' | 'history' | 'dues'

  // Master Data States
  const [items, setItems] = useState([]);
  const [logs, setLogs] = useState([]);
  const [funds, setFunds] = useState({});
  const [schoolInfo, setSchoolInfo] = useState({});
  const [students, setStudents] = useState([]);
  const [studentDues, setStudentDues] = useState([]);
  const [settings, setSettings] = useState({ categories: DEFAULT_CATEGORIES, threshold: 10 });
  const [loading, setLoading] = useState(true);

  // Search & Filter States
  const [stockSearch, setStockSearch] = useState('');
  const [selectedStockCategory, setSelectedStockCategory] = useState('All');
  const [duesFilter, setDuesFilter] = useState('All');

  // ════════ FORM STATES ════════
  // 1. Add / Register Item
  const [iName, setIName] = useState('');
  const [iCat, setICat] = useState('');
  const [iQty, setIQty] = useState('');
  const [iPrice, setIPrice] = useState('');
  const [iCostPrice, setICostPrice] = useState('');
  const [iAlertThreshold, setIAlertThreshold] = useState('');

  // 2. Stock In (Purchase / Restock)
  const [purchaseItem, setPurchaseItem] = useState('');
  const [purchaseQty, setPurchaseQty] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [purchaseFund, setPurchaseFund] = useState('');
  const [purchaseSupplier, setPurchaseSupplier] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [purchaseNote, setPurchaseNote] = useState('');

  // 3. Stock Out (Damage / Loss / Adjustment)
  const [stockOutItem, setStockOutItem] = useState('');
  const [stockOutQty, setStockOutQty] = useState('');
  const [stockOutReason, setStockOutReason] = useState('Damaged / Broken Goods');
  const [stockOutDate, setStockOutDate] = useState(() => new Date().toISOString().split('T')[0]);

  // 4. Sales State (Supports Single & Multi-Item Cart Invoice)
  const [sellItem, setSellItem] = useState('');
  const [sellQty, setSellQty] = useState('1');
  const [sellPrice, setSellPrice] = useState('');
  const [saleCart, setSaleCart] = useState([]);
  const [sellFund, setSellFund] = useState('');
  const [saleType, setSaleType] = useState('cash'); // 'cash' | 'credit'
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [paidNow, setPaidNow] = useState('');
  const [cashCustomerName, setCashCustomerName] = useState('');
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().split('T')[0]);

  // 5. Consume State (Internal School Issue)
  const [consumeItem, setConsumeItem] = useState('');
  const [consumeQty, setConsumeQty] = useState('');
  const [consumeRecipient, setConsumeRecipient] = useState('');
  const [consumeReason, setConsumeReason] = useState('');
  const [consumeDate, setConsumeDate] = useState(() => new Date().toISOString().split('T')[0]);

  // 6. Edit Item Modal State
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', category: '', unitPrice: '', costPrice: '', qty: '', alertThreshold: '' });

  // 7. Settings State
  const [newCat, setNewCat] = useState('');
  const [newThreshold, setNewThreshold] = useState('');

  // ════════ MONTHLY & YEARLY REPORTS STATE ════════
  const currentYearNum = new Date().getFullYear();
  const currentMonthNum = new Date().getMonth() + 1; // 1-12
  const [reportPeriod, setReportPeriod] = useState('monthly'); // 'monthly' | 'yearly' | 'all'
  const [selectedYear, setSelectedYear] = useState(currentYearNum);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthNum);
  const [reportCategory, setReportCategory] = useState('All');
  const [reportSearch, setReportSearch] = useState('');

  // Initial Data Fetch
  useEffect(() => {
    if (schoolId) {
      fetchMasterData();
    }
  }, [schoolId]);

  const fetchMasterData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchInventory(),
        fetchInventoryLogs(),
        fetchGlobalSettings(),
        fetchStudents(),
        fetchStudentDues()
      ]);
    } catch (e) {
      console.error("Error loading inventory master data:", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventory = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'inventory'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      setItems(list);
      if (list.length > 0) {
        setPurchaseItem(list[0].id);
        setStockOutItem(list[0].id);
        setConsumeItem(list[0].id);
        setSellItem(list[0].id);
      }
    } catch (e) {
      console.error("Error fetching inventory items:", e);
    }
  };

  const fetchInventoryLogs = async () => {
    try {
      const snap = await getDocs(collection(db, 'schools', schoolId, 'inventory_logs'));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));
      setLogs(list);
    } catch (e) {
      console.warn("Could not fetch inventory logs:", e);
    }
  };

  const fetchStudents = async () => {
    try {
      const snap = await getDocs(query(collection(db, 'schools', schoolId, 'students'), limit(400)));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.aClass || '').localeCompare(b.aClass || '') || (Number(a.aRoll || 0) - Number(b.aRoll || 0)));
      setStudents(list);
    } catch (e) {
      console.error("Error fetching students in inventory:", e);
    }
  };

  const fetchStudentDues = async () => {
    try {
      const snap = await getDocs(query(collection(db, 'schools', schoolId, 'student_inventory_dues'), limit(300)));
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setStudentDues(list);
    } catch (e) {
      console.error("Error fetching student dues in inventory:", e);
    }
  };

  const fetchGlobalSettings = async () => {
    try {
      // 1. Inventory Settings
      const setSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'inventory'));
      let currSettings = { 
        categories: DEFAULT_CATEGORIES, 
        threshold: 10 
      };
      if (setSnap.exists()) {
        const fetched = setSnap.data();
        currSettings = { 
          categories: fetched.categories?.length ? fetched.categories : DEFAULT_CATEGORIES,
          threshold: fetched.threshold !== undefined ? fetched.threshold : 10
        };
      } else {
        await setDoc(doc(db, 'schools', schoolId, 'settings', 'inventory'), currSettings);
      }
      setSettings(currSettings);
      setNewThreshold(currSettings.threshold.toString());
      if (currSettings.categories.length > 0) setICat(currSettings.categories[0]);

      // 2. Accounts Funds
      const accSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'accounts'));
      if (accSnap.exists()) {
        const f = accSnap.data().funds || { 'Cash Counter': 0 };
        setFunds(f);
        if (Object.keys(f).length > 0) {
          setPurchaseFund(Object.keys(f)[0]);
          setSellFund(Object.keys(f)[0]);
        }
      } else {
        setFunds({ 'Cash Counter': 0 });
        setPurchaseFund('Cash Counter');
        setSellFund('Cash Counter');
      }

      // 3. School Profile for Vouchers and Reports
      const globSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (globSnap.exists()) setSchoolInfo(globSnap.data());
    } catch (e) {
      console.error("Error fetching settings:", e);
    }
  };

  // Helper for Staff Name Display
  const getStaffDisplay = () => {
    const rawName = userProfile?.nameEn || userProfile?.name || userProfile?.nameBn || currentUser?.displayName || 'Admin';
    const cleanStaffName = rawName
      .replace(/\s*\((Accountant|Accounts|Staff|Admin|Teacher|school_admin|super_admin)\)/gi, '')
      .replace(/\s*\(ID:[^)]+\)/gi, '')
      .replace(/\s*\([A-Za-z0-9_-]+\)/gi, '')
      .trim() || 'Admin';
    const rawId = userProfile?.staffId || (userProfile?.role === 'school_admin' || userProfile?.role === 'admin' ? 'Admin' : (userProfile?.uid?.slice(-6) || ''));
    const cleanStaffId = String(rawId || '').replace(/^ID:\s*/i, '').replace(/[()]/g, '').trim();
    return cleanStaffId && cleanStaffId !== cleanStaffName ? `${cleanStaffName} (ID: ${cleanStaffId})` : cleanStaffName;
  };

  // ══════════════════════════════════════════════════════════
  // 1. ITEM REGISTRY & STOCK ACTIONS (TAB 1)
  // ══════════════════════════════════════════════════════════

  // Add / Register New Product
  const handleAddItem = async (e) => {
    if (e) e.preventDefault();
    if (!iName || !iCat) return alert('Please enter both item name and category.');
    const startQty = Number(iQty || 0);
    const uPrice = Number(iPrice || 0);
    const cPrice = Number(iCostPrice || uPrice || 0);

    try {
      const docRef = await addDoc(collection(db, 'schools', schoolId, 'inventory'), {
        name: iName.trim(),
        category: iCat,
        qty: startQty,
        unitPrice: uPrice,
        costPrice: cPrice,
        alertThreshold: iAlertThreshold ? Number(iAlertThreshold) : settings.threshold,
        createdAt: new Date().toISOString()
      });

      // Log initial stock movement if quantity > 0
      if (startQty > 0) {
        const txDate = new Date().toISOString().split('T')[0];
        await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), {
          type: 'in',
          actionName: 'Opening Stock',
          itemId: docRef.id,
          itemName: iName.trim(),
          category: iCat,
          qty: startQty,
          unitPrice: cPrice,
          totalAmount: startQty * cPrice,
          reason: 'Initial opening stock during item registration',
          date: txDate,
          year: Number(txDate.split('-')[0]),
          month: Number(txDate.split('-')[1]),
          entryBy: getStaffDisplay(),
          createdAt: new Date().toISOString()
        });
      }

      alert('Item registered successfully!');
      setIName('');
      setIQty('');
      setIPrice('');
      setICostPrice('');
      setIAlertThreshold('');
      fetchInventory();
      fetchInventoryLogs();
      setStockSubTab('table');
    } catch (e) {
      console.error(e);
      alert('Failed to register item.');
    }
  };

  // Stock In / Purchase Restock
  const handlePurchaseStock = async (e) => {
    if (e) e.preventDefault();
    if (!purchaseItem || !purchaseQty || !purchaseCost) {
      return alert('Please select item, quantity, and total purchase cost!');
    }
    
    try {
      const item = items.find(i => i.id === purchaseItem);
      if (!item) return;

      const addQty = Number(purchaseQty);
      const totalCostNum = Number(purchaseCost);
      const newQty = (Number(item.qty) || 0) + addQty;
      const unitCost = addQty > 0 ? (totalCostNum / addQty) : 0;

      // 1. Update item qty in inventory collection
      await updateDoc(doc(db, 'schools', schoolId, 'inventory', item.id), { 
        qty: newQty,
        costPrice: unitCost || item.costPrice || item.unitPrice || 0
      });

      // 2. Sync expense to Accounts if fund selected
      if (purchaseFund) {
        await syncTransactionToAccounts(db, schoolId, {
          type: 'Expense',
          category: 'Inventory Purchase',
          amount: totalCostNum,
          fund: purchaseFund,
          desc: `Purchase: ${addQty}x ${item.name} (${purchaseSupplier ? `Supplier: ${purchaseSupplier}` : ''})`,
          ref: `INV-IN-${Date.now().toString().slice(-4)}`,
          date: purchaseDate,
          entryBy: getStaffDisplay()
        });
      }

      // 3. Write structured audit log to inventory_logs
      const txDate = purchaseDate || new Date().toISOString().split('T')[0];
      await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), {
        type: 'in',
        actionName: 'Stock In (Purchase / Restock)',
        itemId: item.id,
        itemName: item.name,
        category: item.category || 'General',
        qty: addQty,
        unitPrice: unitCost,
        totalAmount: totalCostNum,
        fund: purchaseFund,
        supplier: purchaseSupplier || '',
        reason: purchaseNote || 'Purchased and added to warehouse stock',
        date: txDate,
        year: Number(txDate.split('-')[0]),
        month: Number(txDate.split('-')[1]),
        entryBy: getStaffDisplay(),
        createdAt: new Date().toISOString()
      });

      alert(`Successfully added ${addQty} units of '${item.name}' to stock!`);
      setPurchaseQty('');
      setPurchaseCost('');
      setPurchaseSupplier('');
      setPurchaseNote('');
      fetchInventory();
      fetchInventoryLogs();
      setStockSubTab('table');
    } catch (e) {
      console.error(e);
      alert('Failed to complete stock in.');
    }
  };

  // Stock Out / Damage Adjustment
  const handleStockOut = async (e) => {
    if (e) e.preventDefault();
    if (!stockOutItem || !stockOutQty) {
      return alert('Please select item and quantity to deduct!');
    }

    try {
      const item = items.find(i => i.id === stockOutItem);
      if (!item) return;

      const reduceQty = Number(stockOutQty);
      if ((item.qty || 0) < reduceQty) {
        return alert(`Insufficient stock! Current stock: ${item.qty} units`);
      }

      const newQty = item.qty - reduceQty;
      await updateDoc(doc(db, 'schools', schoolId, 'inventory', item.id), { qty: newQty });

      // Log to inventory_logs
      const txDate = stockOutDate || new Date().toISOString().split('T')[0];
      const estLoss = reduceQty * (item.costPrice || item.unitPrice || 0);

      await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), {
        type: 'out',
        actionName: 'Stock Out (Damage / Loss / Adjustment)',
        itemId: item.id,
        itemName: item.name,
        category: item.category || 'General',
        qty: reduceQty,
        unitPrice: item.costPrice || item.unitPrice || 0,
        totalAmount: estLoss,
        reason: stockOutReason || 'Damaged / expired goods adjusted from stock',
        date: txDate,
        year: Number(txDate.split('-')[0]),
        month: Number(txDate.split('-')[1]),
        entryBy: getStaffDisplay(),
        createdAt: new Date().toISOString()
      });

      alert(`Deducted ${reduceQty} units of '${item.name}' from stock.`);
      setStockOutQty('');
      fetchInventory();
      fetchInventoryLogs();
      setStockSubTab('table');
    } catch (e) {
      console.error(e);
      alert('Failed to deduct stock.');
    }
  };

  // Delete Item
  const handleDeleteItem = async (id, name) => {
    if (isRestrictedRole) {
      return alert("Security notice: Only Head Teacher or School Admin has permission to delete inventory items.");
    }
    if (!window.confirm(`Are you sure you want to permanently delete '${name}' from inventory?`)) return;
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'inventory', id));
      alert('Item deleted successfully.');
      fetchInventory();
    } catch (e) {
      console.error(e);
      alert('Failed to delete item.');
    }
  };

  // Edit Item Modal
  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    setEditForm({
      name: item.name || '',
      category: item.category || '',
      unitPrice: item.unitPrice || '',
      costPrice: item.costPrice || '',
      qty: item.qty || 0,
      alertThreshold: item.alertThreshold || settings.threshold
    });
  };

  const handleSaveEditItem = async (e) => {
    if (e) e.preventDefault();
    if (!editingItem) return;
    try {
      await updateDoc(doc(db, 'schools', schoolId, 'inventory', editingItem.id), {
        name: editForm.name.trim(),
        category: editForm.category,
        unitPrice: Number(editForm.unitPrice || 0),
        costPrice: Number(editForm.costPrice || 0),
        qty: Number(editForm.qty || 0),
        alertThreshold: Number(editForm.alertThreshold || settings.threshold)
      });
      alert('Item details updated successfully!');
      setEditingItem(null);
      fetchInventory();
    } catch (e) {
      console.error(e);
      alert('Failed to update item.');
    }
  };

  // ══════════════════════════════════════════════════════════
  // 2. SALES & INTERNAL CONSUMPTION ACTIONS (TAB 2)
  // ══════════════════════════════════════════════════════════

  const handleItemSelectForSale = (itemId) => {
    setSellItem(itemId);
    const item = items.find(i => i.id === itemId);
    const qtyToUse = Number(sellQty || 1);
    if (item) {
      if (!sellQty) setSellQty('1');
      setSellPrice((qtyToUse * (item.unitPrice || 0)).toString());
    }
  };

  const handleQtyChangeForSale = (qty) => {
    setSellQty(qty);
    const item = items.find(i => i.id === sellItem);
    if (item && qty !== '') {
      setSellPrice((Number(qty) * (item.unitPrice || 0)).toString());
    } else if (qty === '') {
      setSellPrice('');
    }
  };

  const cartGrandTotal = useMemo(
    () => saleCart.reduce((sum, c) => sum + (Number(c.totalPrice) || 0), 0),
    [saleCart]
  );

  // Add selected item to multi-item invoice cart
  const handleAddToSaleCart = () => {
    if (!sellItem) return alert('Please select an item to add!');
    const item = items.find(i => i.id === sellItem);
    if (!item) return;

    const addQty = Number(sellQty || 1);
    if (addQty <= 0) return alert('Quantity must be greater than 0!');

    const existingIdx = saleCart.findIndex(c => c.itemId === item.id);
    const alreadyInCartQty = existingIdx >= 0 ? Number(saleCart[existingIdx].qty) : 0;
    const totalRequestedQty = alreadyInCartQty + addQty;

    if ((item.qty || 0) < totalRequestedQty) {
      return alert(`Insufficient stock for "${item.name}"! Available: ${item.qty || 0}, Already in invoice: ${alreadyInCartQty}`);
    }

    const linePrice = sellPrice !== '' ? Number(sellPrice) : addQty * Number(item.unitPrice || 0);
    if (existingIdx >= 0) {
      setSaleCart(prev => prev.map((c, idx) => {
        if (idx !== existingIdx) return c;
        const newQty = c.qty + addQty;
        const newTotal = Number(c.totalPrice) + linePrice;
        return {
          ...c,
          qty: newQty,
          unitPrice: newQty > 0 ? Math.round((newTotal / newQty) * 100) / 100 : c.unitPrice,
          totalPrice: newTotal
        };
      }));
    } else {
      setSaleCart(prev => [
        ...prev,
        {
          itemId: item.id,
          itemName: item.name,
          category: item.category || 'General',
          qty: addQty,
          unitPrice: addQty > 0 ? Math.round((linePrice / addQty) * 100) / 100 : (item.unitPrice || 0),
          totalPrice: linePrice,
          availableStock: Number(item.qty || 0)
        }
      ]);
    }

    setSellQty('1');
    setSellPrice('');
    setSellItem('');
  };

  const handleUpdateCartItemQty = (itemId, rawQty) => {
    const newQty = Math.max(1, Number(rawQty || 1));
    const stockItem = items.find(i => i.id === itemId);
    const maxStock = Number(stockItem?.qty ?? 999999);
    if (newQty > maxStock) {
      return alert(`Maximum available stock for "${stockItem?.name || 'item'}" is ${maxStock} units!`);
    }
    setSaleCart(prev => prev.map(c => {
      if (c.itemId !== itemId) return c;
      const baseUnitPrice = Number(stockItem?.unitPrice ?? c.unitPrice ?? 0);
      return { ...c, qty: newQty, unitPrice: baseUnitPrice, totalPrice: Math.round(newQty * baseUnitPrice * 100) / 100 };
    }));
  };

  const handleUpdateCartItemPrice = (itemId, rawPrice) => {
    const newTotal = Math.max(0, Number(rawPrice || 0));
    setSaleCart(prev => prev.map(c => {
      if (c.itemId !== itemId) return c;
      return {
        ...c,
        totalPrice: newTotal,
        unitPrice: c.qty > 0 ? Math.round((newTotal / c.qty) * 100) / 100 : c.unitPrice
      };
    }));
  };

  const handleRemoveFromCart = (itemId) => {
    setSaleCart(prev => prev.filter(c => c.itemId !== itemId));
  };

  // Execute Sale (Cash or Credit — Single or Multi-Item Invoice)
  const handleSellStock = async (e, shouldPrint = false) => {
    if (e) e.preventDefault();

    // Build effective item list: use cart items + (if user selected a pending item not yet added, include it seamlessly)
    let effectiveCart = [...saleCart];
    if (sellItem && Number(sellQty || 0) > 0 && sellPrice !== '') {
      const pendingItem = items.find(i => i.id === sellItem);
      if (pendingItem) {
        const pQty = Number(sellQty);
        const pPrice = Number(sellPrice);
        const existingIdx = effectiveCart.findIndex(c => c.itemId === pendingItem.id);
        if (existingIdx >= 0) {
          effectiveCart[existingIdx] = {
            ...effectiveCart[existingIdx],
            qty: effectiveCart[existingIdx].qty + pQty,
            totalPrice: effectiveCart[existingIdx].totalPrice + pPrice
          };
        } else {
          effectiveCart.push({
            itemId: pendingItem.id,
            itemName: pendingItem.name,
            category: pendingItem.category || 'General',
            qty: pQty,
            unitPrice: pQty > 0 ? Math.round((pPrice / pQty) * 100) / 100 : (pendingItem.unitPrice || 0),
            totalPrice: pPrice
          });
        }
      }
    }

    if (effectiveCart.length === 0) {
      return alert('Please add at least one item to the invoice!');
    }

    // Re-validate stock across all items in the invoice before processing
    for (const c of effectiveCart) {
      const liveItem = items.find(i => i.id === c.itemId);
      if (!liveItem) return alert(`Item "${c.itemName}" not found in inventory!`);
      if ((liveItem.qty || 0) < Number(c.qty)) {
        return alert(`Insufficient stock for "${c.itemName}"! Current stock: ${liveItem.qty || 0} units`);
      }
    }

    try {
      const totalPrice = effectiveCart.reduce((sum, c) => sum + Number(c.totalPrice || 0), 0);
      const totalUnits = effectiveCart.reduce((sum, c) => sum + Number(c.qty || 0), 0);
      const sellerDisplay = getStaffDisplay();
      const txDate = saleDate || new Date().toISOString().split('T')[0];
      const invoiceNo = `INV-${Date.now().toString().slice(-6)}`;
      const itemsSummary = effectiveCart.map(c => `${c.itemName} x${c.qty}`).join(', ');
      const displayItemName = effectiveCart.length === 1
        ? effectiveCart[0].itemName
        : `${effectiveCart[0].itemName} (+${effectiveCart.length - 1} more)`;
      const cartItemsPayload = effectiveCart.map(c => ({
        itemId: c.itemId,
        itemName: c.itemName,
        category: c.category || 'General',
        qty: Number(c.qty),
        unitPrice: Number(c.unitPrice) || (Number(c.qty) > 0 ? Math.round((Number(c.totalPrice) / Number(c.qty)) * 100) / 100 : 0),
        totalAmount: Number(c.totalPrice)
      }));

      let createdReceiptData = null;

      if (saleType === 'cash') {
        if (!sellFund) return alert('Please select deposit fund for cash receipt!');

        // Deduct stock for all items in parallel
        await Promise.all(
          effectiveCart.map(c => {
            const liveItem = items.find(i => i.id === c.itemId);
            const newQty = Number(liveItem.qty || 0) - Number(c.qty);
            return updateDoc(doc(db, 'schools', schoolId, 'inventory', c.itemId), { qty: newQty });
          })
        );

        // Single consolidated Accounts income entry
        await syncTransactionToAccounts(db, schoolId, {
          type: 'Income',
          category: 'Inventory Sales',
          amount: totalPrice,
          fund: sellFund,
          desc: `Cash Sale (${invoiceNo}): ${itemsSummary} (${cashCustomerName || 'Counter Sale'})`,
          ref: invoiceNo,
          date: txDate,
          entryBy: sellerDisplay
        });

        // Single consolidated Inventory Invoice Log
        const logPayload = {
          invoiceNo,
          type: 'sale',
          actionName: 'Cash Sale',
          itemId: effectiveCart[0].itemId,
          itemName: displayItemName,
          itemsSummary,
          items: cartItemsPayload,
          category: effectiveCart.length === 1 ? effectiveCart[0].category : 'Multi-Item Sale',
          qty: totalUnits,
          unitPrice: totalUnits > 0 ? Math.round(totalPrice / totalUnits) : 0,
          totalAmount: totalPrice,
          paidAmount: totalPrice,
          dueAmount: 0,
          saleType: 'cash',
          recipient: cashCustomerName || 'Walk-in Counter Customer',
          fund: sellFund,
          date: txDate,
          year: Number(txDate.split('-')[0]),
          month: Number(txDate.split('-')[1]),
          entryBy: sellerDisplay,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), logPayload);
        createdReceiptData = logPayload;

        alert(`Cash invoice (${invoiceNo}) with ${effectiveCart.length} item(s) completed! Total: ৳${totalPrice}`);
      } else {
        // Credit sale to student (Single consolidated invoice + dues entry)
        if (!selectedStudentId) return alert('Please select a student for credit sale!');
        const st = students.find(s => s.id === selectedStudentId);
        if (!st) return alert('Student not found!');

        const paidAmt = Number(paidNow || 0);
        const dueAmt = Math.max(0, totalPrice - paidAmt);

        // Deduct stock for all items in parallel
        await Promise.all(
          effectiveCart.map(c => {
            const liveItem = items.find(i => i.id === c.itemId);
            const newQty = Number(liveItem.qty || 0) - Number(c.qty);
            return updateDoc(doc(db, 'schools', schoolId, 'inventory', c.itemId), { qty: newQty });
          })
        );

        // Single consolidated due document for tracking & fee-collection integration
        const dueDoc = {
          invoiceNo,
          studentId: st.id,
          studentRegId: st.aRegId || st.idCardNo || st.id || String(st.aRoll),
          studentName: st.aNameEn || st.aNameBn || '',
          studentClass: st.aClass || '',
          studentRoll: st.aRoll || '',
          studentSection: st.aSection || '',
          studentMobile: st.aMobile || st.mobile || '',
          itemName: itemsSummary,
          items: cartItemsPayload,
          itemId: effectiveCart[0].itemId,
          qty: totalUnits,
          unitPrice: totalUnits > 0 ? Math.round(totalPrice / totalUnits) : 0,
          totalPrice: totalPrice,
          paidAmount: paidAmt,
          dueAmount: dueAmt,
          status: dueAmt <= 0 ? 'Paid' : 'Due',
          soldBy: sellerDisplay,
          date: txDate,
          createdAt: new Date().toISOString()
        };

        const dueRef = await addDoc(collection(db, 'schools', schoolId, 'student_inventory_dues'), dueDoc);

        // Sync partial paid cash to accounts
        if (paidAmt > 0 && sellFund) {
          await syncTransactionToAccounts(db, schoolId, {
            type: 'Income',
            category: 'Inventory Sales',
            amount: paidAmt,
            fund: sellFund,
            desc: `Sale Receipt (${invoiceNo}): ${itemsSummary} -> ${st.aNameEn || st.aNameBn} (Due: ৳${dueAmt})`,
            ref: invoiceNo,
            date: txDate,
            entryBy: sellerDisplay
          });
        }

        // Single consolidated Inventory Log
        const logPayload = {
          invoiceNo,
          type: 'sale',
          actionName: 'Credit Sale (Student)',
          itemId: effectiveCart[0].itemId,
          itemName: displayItemName,
          itemsSummary,
          items: cartItemsPayload,
          category: effectiveCart.length === 1 ? effectiveCart[0].category : 'Multi-Item Sale',
          qty: totalUnits,
          unitPrice: totalUnits > 0 ? Math.round(totalPrice / totalUnits) : 0,
          totalAmount: totalPrice,
          paidAmount: paidAmt,
          dueAmount: dueAmt,
          saleType: 'credit',
          recipient: `${st.aNameEn || st.aNameBn} (Class: ${st.aClass}, Roll: ${st.aRoll})`,
          studentClass: st.aClass || '',
          studentRoll: st.aRoll || '',
          recipientId: st.id,
          dueRefId: dueRef.id,
          fund: sellFund,
          date: txDate,
          year: Number(txDate.split('-')[0]),
          month: Number(txDate.split('-')[1]),
          entryBy: sellerDisplay,
          createdAt: new Date().toISOString()
        };
        await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), logPayload);
        createdReceiptData = logPayload;

        alert(`Credit invoice (${invoiceNo}) recorded for ${effectiveCart.length} item(s)!\nStudent: ${st.aNameEn || st.aNameBn} (Class: ${st.aClass}, Roll: ${st.aRoll})\nTotal: ৳${totalPrice} | Paid: ৳${paidAmt} | Due: ৳${dueAmt}`);
      }

      if (shouldPrint && createdReceiptData) {
        handlePrintSaleReceipt(createdReceiptData);
      }

      setSaleCart([]);
      setSellItem('');
      setSellQty('1'); 
      setSellPrice('');
      setPaidNow('');
      setCashCustomerName('');
      setSelectedStudentId('');
      fetchInventory();
      fetchInventoryLogs();
      fetchStudentDues();
      setSalesSubTab(saleType === 'credit' ? 'dues' : 'history');
    } catch (e) {
      console.error(e);
      alert('Failed to process sale.');
    }
  };

  // Internal School Consumption / Issue
  const handleConsumeStock = async (e) => {
    if (e) e.preventDefault();
    if (!consumeItem || !consumeQty || !consumeRecipient) {
      return alert('Please provide item, quantity, and recipient / department!');
    }

    try {
      const item = items.find(i => i.id === consumeItem);
      if (!item) return;

      const cQty = Number(consumeQty);
      if ((item.qty || 0) < cQty) {
        return alert(`Insufficient stock! Current stock: ${item.qty} units`);
      }

      const newQty = item.qty - cQty;
      await updateDoc(doc(db, 'schools', schoolId, 'inventory', item.id), { qty: newQty });

      const txDate = consumeDate || new Date().toISOString().split('T')[0];
      const estCost = cQty * (item.costPrice || item.unitPrice || 0);

      // Log to inventory_logs
      await addDoc(collection(db, 'schools', schoolId, 'inventory_logs'), {
        type: 'consume',
        actionName: 'Internal Issue (Consumption)',
        itemId: item.id,
        itemName: item.name,
        category: item.category || 'General',
        qty: cQty,
        unitPrice: item.costPrice || item.unitPrice || 0,
        totalAmount: estCost,
        recipient: consumeRecipient.trim(),
        reason: consumeReason || 'Issued for classroom or administrative usage',
        date: txDate,
        year: Number(txDate.split('-')[0]),
        month: Number(txDate.split('-')[1]),
        entryBy: getStaffDisplay(),
        createdAt: new Date().toISOString()
      });

      alert(`Successfully recorded issue of ${cQty} units of '${item.name}'!`);
      setConsumeQty('');
      setConsumeRecipient('');
      setConsumeReason('');
      fetchInventory();
      fetchInventoryLogs();
      setSalesSubTab('history');
    } catch (e) {
      console.error(e);
      alert('Failed to record internal consumption.');
    }
  };

  // Student Dues Settlement
  const handleMarkDueAsPaid = async (due) => {
    if (!window.confirm(`Confirm full settlement of due ৳${due.dueAmount} for student '${due.studentName}'?`)) return;
    try {
      await updateDoc(doc(db, 'schools', schoolId, 'student_inventory_dues', due.id), {
        paidAmount: due.totalPrice,
        dueAmount: 0,
        status: 'Paid',
        settledAt: new Date().toISOString()
      });
      alert('Due marked as fully settled!');
      fetchStudentDues();
    } catch (e) {
      console.error(e);
      alert('Failed to record settlement.');
    }
  };

  // Print Sale Receipt (Supports both single-item and multi-item invoices)
  const handlePrintSaleReceipt = (data) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("Pop-up blocked. Please allow pop-ups in your browser settings.");
    const sName = schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || 'School Inventory';
    const sAddr = schoolInfo?.addressEn || schoolInfo?.addressBn || '';
    const sPhone = schoolInfo?.phone || '';
    const sLogo = schoolInfo?.logoUrl || schoolInfo?.logo || '';

    const lineItems = (Array.isArray(data.items) && data.items.length > 0)
      ? data.items
      : [{
          itemName: data.itemName || 'Inventory Item',
          qty: Number(data.qty || 1),
          unitPrice: data.unitPrice || Math.round((Number(data.totalAmount || data.totalPrice || 0)) / Math.max(1, Number(data.qty || 1))),
          totalAmount: Number(data.totalAmount || data.totalPrice || 0)
        }];

    const grandTotal = Number(data.totalAmount ?? data.totalPrice ?? lineItems.reduce((s, it) => s + Number(it.totalAmount || 0), 0));
    const paidAmount = data.paidAmount !== undefined ? Number(data.paidAmount) : grandTotal;
    const dueAmount = Number(data.dueAmount || 0);

    const itemRowsHtml = lineItems.map((it, idx) => {
      const q = Number(it.qty || 1);
      const lineTotal = Number(it.totalAmount ?? it.totalPrice ?? 0);
      const uPrice = Number(it.unitPrice ?? (q > 0 ? Math.round((lineTotal / q) * 100) / 100 : lineTotal));
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td><b>${it.itemName}</b></td>
          <td style="text-align:center;">${q}</td>
          <td style="text-align:right;">৳ ${uPrice}</td>
          <td style="text-align:right; font-weight:bold;">৳ ${lineTotal}</td>
        </tr>
      `;
    }).join('');

    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8"/>
      <title>Inventory Invoice - ${data.invoiceNo || data.itemName || 'Receipt'}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 20px; color: #1e293b; background: #fff; }
        .receipt { max-width: 560px; margin: 0 auto; border: 1px dashed #94a3b8; padding: 24px; border-radius: 10px; }
        .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px; }
        .logo { width: 55px; height: 55px; object-fit: contain; margin-bottom: 6px; }
        .s-name { font-size: 20px; font-weight: 800; color: #006a4e; margin: 0; }
        .s-sub { font-size: 12px; color: #64748b; margin-top: 3px; }
        .title-badge { background: #f1f5f9; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: 700; display: inline-block; margin-top: 8px; text-transform: uppercase; }
        .meta-grid { font-size: 13px; line-height: 1.7; margin-bottom: 16px; background: #f8fafc; padding: 10px 14px; border-radius: 8px; }
        table { width: 100%; border-collapse: collapse; font-size: 13.5px; margin: 16px 0; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
        th { background: #f1f5f9; font-weight: 700; }
        .footer-sig { margin-top: 40px; display: flex; justify-content: space-between; font-size: 12px; }
        .sig-box { border-top: 1px solid #94a3b8; width: 140px; text-align: center; padding-top: 4px; }
      </style>
    </head>
    <body>
      <div class="receipt">
        <div class="header">
          ${sLogo ? `<img src="${sLogo}" class="logo" />` : ''}
          <h2 class="s-name">${sName}</h2>
          <div class="s-sub">${sAddr} ${sPhone ? `| Phone: ${sPhone}` : ''}</div>
          <div class="title-badge">Inventory Sales & Issue Invoice</div>
        </div>
        <div class="meta-grid">
          ${data.invoiceNo ? `<div><b>Invoice No:</b> ${data.invoiceNo}</div>` : ''}
          <div><b>Date:</b> ${data.date || new Date().toISOString().split('T')[0]}</div>
          <div><b>Customer / Recipient:</b> ${data.recipient || data.studentName || 'Walk-in Customer'}</div>
          ${data.studentClass ? `<div><b>Class & Roll:</b> ${data.studentClass} | Roll: ${data.studentRoll}</div>` : ''}
          <div><b>Prepared By:</b> ${data.entryBy || data.soldBy || getStaffDisplay()}</div>
        </div>
        <table>
          <thead>
            <tr><th style="text-align:center; width:36px;">#</th><th>Item Description</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Unit Price</th><th style="text-align:right;">Total</th></tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
            <tr style="background: #f8fafc;">
              <td colspan="4" style="text-align:right;"><b>Grand Total (${lineItems.length} item${lineItems.length > 1 ? 's' : ''}):</b></td>
              <td style="text-align:right; font-weight:800;">৳ ${grandTotal}</td>
            </tr>
            <tr style="background: #f0fdf4;">
              <td colspan="4" style="text-align:right;"><b>Paid:</b></td>
              <td style="text-align:right; font-weight:bold; color: #16a34a;">৳ ${paidAmount}</td>
            </tr>
            ${(dueAmount > 0) ? `
            <tr style="background: #fef2f2;">
              <td colspan="4" style="text-align:right; color: #dc2626;"><b>Due Balance:</b></td>
              <td style="text-align:right; font-weight:bold; color: #dc2626;">৳ ${dueAmount}</td>
            </tr>` : ''}
          </tbody>
        </table>
        <div class="footer-sig">
          <div class="sig-box">Customer Signature</div>
          <div class="sig-box">Authorized Signature</div>
        </div>
      </div>
      <script>setTimeout(() => window.print(), 300);</script>
    </body>
    </html>`;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  // ══════════════════════════════════════════════════════════
  // 3. MONTHLY & YEARLY REPORTS COMPUTATION (TAB 3)
  // ══════════════════════════════════════════════════════════

  // Extract all distinct years available in logs
  const availableYears = useMemo(() => {
    const ySet = new Set([currentYearNum, currentYearNum - 1]);
    logs.forEach(l => {
      if (l.year) ySet.add(Number(l.year));
      else if (l.date) ySet.add(Number(l.date.split('-')[0]));
    });
    return Array.from(ySet).sort((a, b) => b - a);
  }, [logs, currentYearNum]);

  // Filter logs for selected period
  const filteredReportLogs = useMemo(() => {
    return logs.filter(l => {
      // 1. Year matching
      const lYear = Number(l.year || (l.date ? l.date.split('-')[0] : 0));
      if (reportPeriod !== 'all' && lYear !== Number(selectedYear)) return false;

      // 2. Month matching (only if monthly mode)
      if (reportPeriod === 'monthly') {
        const lMonth = Number(l.month || (l.date ? l.date.split('-')[1] : 0));
        if (lMonth !== Number(selectedMonth)) return false;
      }

      // 3. Category matching (handles multi-item invoices)
      if (reportCategory !== 'All') {
        const directMatch = l.category === reportCategory;
        const subItemMatch = Array.isArray(l.items) && l.items.some(it => it.category === reportCategory);
        if (!directMatch && !subItemMatch) return false;
      }

      // 4. Text search
      if (reportSearch) {
        const q = reportSearch.toLowerCase();
        const matchesName = (l.itemName || '').toLowerCase().includes(q) || (l.itemsSummary || '').toLowerCase().includes(q);
        const matchesRecipient = (l.recipient || '').toLowerCase().includes(q);
        const matchesReason = (l.reason || '').toLowerCase().includes(q);
        if (!matchesName && !matchesRecipient && !matchesReason) return false;
      }

      return true;
    });
  }, [logs, reportPeriod, selectedYear, selectedMonth, reportCategory, reportSearch]);

  // Aggregate KPI Metrics for the selected period
  const reportMetrics = useMemo(() => {
    let inQty = 0;
    let inAmount = 0;
    let saleQty = 0;
    let saleAmount = 0;
    let saleCash = 0;
    let saleDue = 0;
    let consumeQty = 0;
    let consumeAmount = 0;
    let damageQty = 0;
    let damageAmount = 0;

    filteredReportLogs.forEach(l => {
      const q = Number(l.qty || 0);
      const amt = Number(l.totalAmount || 0);

      if (l.type === 'in') {
        inQty += q;
        inAmount += amt;
      } else if (l.type === 'sale') {
        saleQty += q;
        saleAmount += amt;
        saleCash += Number(l.paidAmount || (l.saleType === 'cash' ? amt : 0));
        saleDue += Number(l.dueAmount || 0);
      } else if (l.type === 'consume') {
        consumeQty += q;
        consumeAmount += amt;
      } else if (l.type === 'out') {
        damageQty += q;
        damageAmount += amt;
      }
    });

    const currentStockVal = items.reduce((sum, i) => sum + (Number(i.qty || 0) * Number(i.unitPrice || 0)), 0);
    const currentStockQty = items.reduce((sum, i) => sum + Number(i.qty || 0), 0);

    return {
      inQty,
      inAmount,
      saleQty,
      saleAmount,
      saleCash,
      saleDue,
      consumeQty,
      consumeAmount,
      damageQty,
      damageAmount,
      currentStockVal,
      currentStockQty
    };
  }, [filteredReportLogs, items]);

  // Item-wise movement breakdown for the selected period
  const itemWiseReport = useMemo(() => {
    const map = {};

    // Initialize with all items or filtered category
    items.forEach(i => {
      if (reportCategory === 'All' || i.category === reportCategory) {
        map[i.id] = {
          id: i.id,
          name: i.name,
          category: i.category,
          unitPrice: i.unitPrice || 0,
          currentQty: i.qty || 0,
          currentValuation: (i.qty || 0) * (i.unitPrice || 0),
          inQty: 0,
          inVal: 0,
          saleQty: 0,
          saleVal: 0,
          consumeQty: 0,
          damageQty: 0
        };
      }
    });

    // Populate movements from filtered logs (supports multi-item invoices)
    filteredReportLogs.forEach(l => {
      if (l.type === 'sale' && Array.isArray(l.items) && l.items.length > 0) {
        l.items.forEach(sub => {
          if (reportCategory !== 'All' && (sub.category || 'General') !== reportCategory) return;
          const sid = sub.itemId || l.itemId;
          if (!map[sid]) {
            map[sid] = {
              id: sid,
              name: sub.itemName || 'Unknown Item',
              category: sub.category || 'General',
              unitPrice: sub.unitPrice || 0,
              currentQty: 0,
              currentValuation: 0,
              inQty: 0,
              inVal: 0,
              saleQty: 0,
              saleVal: 0,
              consumeQty: 0,
              damageQty: 0
            };
          }
          map[sid].saleQty += Number(sub.qty || 0);
          map[sid].saleVal += Number(sub.totalAmount || 0);
        });
        return;
      }

      const itemId = l.itemId;
      if (!map[itemId]) {
        map[itemId] = {
          id: itemId,
          name: l.itemName || 'Unknown Item',
          category: l.category || 'General',
          unitPrice: l.unitPrice || 0,
          currentQty: 0,
          currentValuation: 0,
          inQty: 0,
          inVal: 0,
          saleQty: 0,
          saleVal: 0,
          consumeQty: 0,
          damageQty: 0
        };
      }

      const q = Number(l.qty || 0);
      const amt = Number(l.totalAmount || 0);

      if (l.type === 'in') {
        map[itemId].inQty += q;
        map[itemId].inVal += amt;
      } else if (l.type === 'sale') {
        map[itemId].saleQty += q;
        map[itemId].saleVal += amt;
      } else if (l.type === 'consume') {
        map[itemId].consumeQty += q;
      } else if (l.type === 'out') {
        map[itemId].damageQty += q;
      }
    });

    return Object.values(map).sort((a, b) => (b.saleVal + b.inVal) - (a.saleVal + a.inVal));
  }, [items, filteredReportLogs, reportCategory]);

  // Print Monthly / Yearly Audit Report
  const handlePrintAuditReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("Pop-up blocked. Please allow pop-ups in your browser settings.");

    const sName = schoolInfo?.schoolNameEn || schoolInfo?.schoolNameBn || 'School Inventory';
    const sAddr = schoolInfo?.addressEn || schoolInfo?.addressBn || '';
    const sLogo = schoolInfo?.logoUrl || schoolInfo?.logo || '';

    const periodTitle = reportPeriod === 'monthly'
      ? `${MONTH_NAMES_EN[selectedMonth - 1]} ${selectedYear} (Monthly Statement)`
      : reportPeriod === 'yearly'
        ? `Year ${selectedYear} (Annual Statement)`
        : 'All-Time Inventory Statement';

    const itemRows = itemWiseReport.map((i, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><b>${i.name}</b></td>
        <td>${i.category}</td>
        <td style="text-align:center; color:#166534; font-weight:bold;">${i.inQty > 0 ? `+${i.inQty}` : '0'}</td>
        <td style="text-align:center; color:#1d4ed8; font-weight:bold;">${i.saleQty > 0 ? `-${i.saleQty}` : '0'}</td>
        <td style="text-align:center; color:#7e22ce;">${i.consumeQty > 0 ? `-${i.consumeQty}` : '0'}</td>
        <td style="text-align:center; font-weight:900; background:#f8fafc;">${i.currentQty}</td>
        <td style="text-align:right;">৳ ${i.unitPrice}</td>
        <td style="text-align:right; font-weight:bold;">৳ ${i.saleVal.toLocaleString('en-IN')}</td>
        <td style="text-align:right; font-weight:bold;">৳ ${i.currentValuation.toLocaleString('en-IN')}</td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8"/>
      <title>Inventory Audit Report - ${periodTitle}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 25px; color: #0f172a; background: #fff; }
        .header { text-align: center; border-bottom: 2px solid #006a4e; padding-bottom: 14px; margin-bottom: 20px; }
        .logo { width: 60px; height: 60px; object-fit: contain; margin-bottom: 6px; }
        .s-name { font-size: 22px; font-weight: 800; color: #006a4e; margin: 0; }
        .s-sub { font-size: 13px; color: #64748b; margin-top: 3px; }
        .report-title { font-size: 18px; font-weight: 800; margin-top: 10px; color: #0f172a; text-transform: uppercase; }
        
        .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
        .kpi-box { border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; text-align: center; }
        .kpi-title { font-size: 12px; font-weight: 700; color: #64748b; text-transform: uppercase; }
        .kpi-val { font-size: 20px; font-weight: 900; margin-top: 4px; }

        table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 15px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
        th { background: #f1f5f9; font-weight: 800; text-transform: uppercase; font-size: 11.5px; }
        
        .footer-sig { margin-top: 60px; display: flex; justify-content: space-between; font-size: 13px; font-weight: 700; }
        .sig-box { border-top: 1px solid #0f172a; width: 160px; text-align: center; padding-top: 6px; }
      </style>
    </head>
    <body>
      <div class="header">
        ${sLogo ? `<img src="${sLogo}" class="logo" />` : ''}
        <h1 class="s-name">${sName}</h1>
        <div class="s-sub">${sAddr}</div>
        <div class="report-title">📦 INVENTORY AUDIT & STOCK MOVEMENT STATEMENT</div>
        <div style="font-size: 13.5px; color: #475569; margin-top: 4px;">Period: <b>${periodTitle}</b> | Print Date: ${new Date().toLocaleDateString('en-US')}</div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-box" style="background:#f0fdf4; border-color:#86efac;">
          <div class="kpi-title" style="color:#166534;">TOTAL STOCK IN</div>
          <div class="kpi-val" style="color:#166534;">৳ ${reportMetrics.inAmount.toLocaleString('en-IN')}</div>
          <div style="font-size:11px; color:#166534;">Total Items: ${reportMetrics.inQty} pcs</div>
        </div>
        <div class="kpi-box" style="background:#eff6ff; border-color:#93c5fd;">
          <div class="kpi-title" style="color:#1e40af;">TOTAL SALES</div>
          <div class="kpi-val" style="color:#1e40af;">৳ ${reportMetrics.saleAmount.toLocaleString('en-IN')}</div>
          <div style="font-size:11px; color:#1e40af;">Sold: ${reportMetrics.saleQty} pcs</div>
        </div>
        <div class="kpi-box" style="background:#faf5ff; border-color:#d8b4fe;">
          <div class="kpi-title" style="color:#6b21a8;">INTERNAL USAGE</div>
          <div class="kpi-val" style="color:#6b21a8;">${reportMetrics.consumeQty} pcs</div>
          <div style="font-size:11px; color:#6b21a8;">Est. Cost: ৳ ${reportMetrics.consumeAmount.toLocaleString('en-IN')}</div>
        </div>
        <div class="kpi-box" style="background:#f8fafc; border-color:#cbd5e1;">
          <div class="kpi-title" style="color:#0f172a;">CURRENT STOCK VALUE</div>
          <div class="kpi-val" style="color:#0f172a;">৳ ${reportMetrics.currentStockVal.toLocaleString('en-IN')}</div>
          <div style="font-size:11px; color:#475569;">Stock: ${reportMetrics.currentStockQty} pcs</div>
        </div>
      </div>

      <h3 style="font-size:15px; margin: 20px 0 6px 0;">Item-wise Movement & Valuation Breakdown:</h3>
      <table>
        <thead>
          <tr>
            <th style="text-align:center;">#</th>
            <th>Item Name</th>
            <th>Category</th>
            <th style="text-align:center;">Stock In (+)</th>
            <th style="text-align:center;">Sales (-)</th>
            <th style="text-align:center;">Internal Usage (-)</th>
            <th style="text-align:center;">Current Stock</th>
            <th style="text-align:right;">Unit Price</th>
            <th style="text-align:right;">Sales Revenue</th>
            <th style="text-align:right;">Stock Valuation</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div class="footer-sig">
        <div class="sig-box">Inventory In-charge</div>
        <div class="sig-box">Accountant</div>
        <div class="sig-box">Principal / Head Teacher</div>
      </div>

      <script>setTimeout(() => window.print(), 300);</script>
    </body>
    </html>`;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Export to Excel / CSV
  const handleExportExcel = () => {
    const dataToExport = itemWiseReport.map((i, idx) => ({
      'SL': idx + 1,
      'Item Name': i.name,
      'Category': i.category,
      'Period Stock In (Qty)': i.inQty,
      'Purchase Cost (BDT)': i.inVal,
      'Period Sales (Qty)': i.saleQty,
      'Sales Revenue (BDT)': i.saleVal,
      'Internal Usage (Qty)': i.consumeQty,
      'Closing Stock (Qty)': i.currentQty,
      'Unit Price (BDT)': i.unitPrice,
      'Current Stock Value (BDT)': i.currentValuation
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventory_Report");
    const periodLabel = reportPeriod === 'monthly' ? `${selectedYear}_${selectedMonth}` : `${selectedYear}`;
    XLSX.writeFile(wb, `Inventory_Report_${periodLabel}.xlsx`);
  };

  // ══════════════════════════════════════════════════════════
  // 4. SETTINGS ACTIONS (TAB 4)
  // ══════════════════════════════════════════════════════════
  const saveSettings = async (updates) => {
    try {
      await setDoc(doc(db, 'schools', schoolId, 'settings', 'inventory'), updates, { merge: true });
      fetchGlobalSettings();
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddCategory = () => {
    if (!newCat.trim()) return;
    const cat = newCat.trim();
    if (!settings.categories.includes(cat)) {
      saveSettings({ categories: [...settings.categories, cat] });
    }
    setNewCat('');
  };

  const handleDeleteCategory = (cat) => {
    if (isRestrictedRole) {
      return alert("Security notice: Only Head Teacher or Admin has permission to delete categories.");
    }
    if (!window.confirm(`Are you sure you want to delete category '${cat}'?`)) return;
    saveSettings({ categories: settings.categories.filter(c => c !== cat) });
  };

  const handleUpdateThreshold = () => {
    if (!newThreshold || isNaN(newThreshold)) return;
    saveSettings({ threshold: Number(newThreshold) });
    alert("Low-stock alert threshold updated successfully!");
  };

  // Filtered inventory items for list view
  const filteredStockItems = useMemo(() => {
    return items.filter(i => {
      const matchesCat = selectedStockCategory === 'All' || i.category === selectedStockCategory;
      const matchesSearch = !stockSearch || (i.name || '').toLowerCase().includes(stockSearch.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [items, selectedStockCategory, stockSearch]);

  const lowStockCount = items.filter(i => i.qty <= (i.alertThreshold || settings.threshold)).length;
  const grandTotalValuation = items.reduce((sum, item) => sum + (item.qty * (item.unitPrice || 0)), 0);

  return (
    <div>
      {/* ════════ HEADER BANNER ════════ */}
      <div className={styles.moduleHeader}>
        <div>
          <h1>📦 Smart Inventory & Asset Management</h1>
          <p style={{ margin: '6px 0 0 0', color: '#cbd5e1', fontSize: '14px' }}>
            Item registry, purchase, sales counter, internal school usage, student dues & full monthly/yearly audit reports
          </p>
        </div>
        <div style={{ textAlign: 'right', zIndex: 1 }}>
          <div style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Total Stock Value</div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#10b981' }}>
            ৳ {grandTotalValuation.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* ════════ LOW STOCK ALERT BANNER ════════ */}
      {lowStockCount > 0 && (
        <div className={styles.alertBox}>
          <MdWarning className={styles.icon} />
          <span>
            <strong>Warning:</strong> Currently <strong>{lowStockCount} items</strong> have fallen below their low-stock threshold! Restocking is recommended.
          </span>
        </div>
      )}

      {/* ════════ MAIN FOUR SEGMENTED NAVIGATION TABS ════════ */}
      <div className={styles.subTabs}>
        <button 
          className={`${styles.subTabBtn} ${activeTab === 'items_stock' ? styles.active : ''}`} 
          onClick={() => setActiveTab('items_stock')} 
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <MdInventory size={20} />
          <span>1. Items & Stock Movement</span>
        </button>

        <button 
          className={`${styles.subTabBtn} ${activeTab === 'sales_consume' ? styles.active : ''}`} 
          onClick={() => setActiveTab('sales_consume')} 
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <MdAddShoppingCart size={20} />
          <span>2. Sales & Internal Usage</span>
        </button>

        <button 
          className={`${styles.subTabBtn} ${activeTab === 'reports' ? styles.active : ''}`} 
          onClick={() => setActiveTab('reports')} 
          style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
        >
          <MdSpaceDashboard size={20} />
          <span>3. Monthly & Yearly Reports</span>
        </button>

        {!isRestrictedRole && (
          <button 
            className={`${styles.subTabBtn} ${activeTab === 'settings' ? styles.active : ''}`} 
            onClick={() => setActiveTab('settings')} 
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <MdSettings size={20} />
            <span>4. Inventory Settings</span>
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════
          TAB 1: ITEMS & STOCK MOVEMENT
          ══════════════════════════════════════════════════════════ */}
      {activeTab === 'items_stock' && (
        <div className={styles.card}>
          {/* Sub Navigation Pills */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
            <div className={styles.pillSelector}>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${stockSubTab === 'table' ? styles.pillBtnActive : ''}`} 
                onClick={() => setStockSubTab('table')}
              >
                📋 Current Stock ({items.length})
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${stockSubTab === 'stock_in' ? styles.pillBtnActive : ''}`} 
                onClick={() => setStockSubTab('stock_in')}
              >
                📥 Stock In / Purchase
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${stockSubTab === 'stock_out' ? styles.pillBtnActive : ''}`} 
                onClick={() => setStockSubTab('stock_out')}
              >
                📤 Stock Out / Damage
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${stockSubTab === 'register' ? styles.pillBtnActive : ''}`} 
                onClick={() => setStockSubTab('register')}
              >
                ➕ New Item Register
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${stockSubTab === 'logs' ? styles.pillBtnActive : ''}`} 
                onClick={() => setStockSubTab('logs')}
              >
                🕒 Movement History
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                className={`${styles.btn} ${styles.btnPrimary}`} 
                style={{ padding: '8px 16px', fontSize: '13px' }} 
                onClick={() => setStockSubTab('stock_in')}
              >
                + Stock In
              </button>
              <button 
                className={styles.btn} 
                style={{ padding: '8px 16px', fontSize: '13px', background: '#f1f5f9', color: '#0f172a' }} 
                onClick={() => setStockSubTab('register')}
              >
                + New Item
              </button>
            </div>
          </div>

          {/* VIEW A: Current Inventory Table */}
          {stockSubTab === 'table' && (
            <div>
              {/* Filter & Search Bar */}
              <div className={styles.filterToolbar}>
                <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
                  <input 
                    type="text" 
                    placeholder="Search by item name..." 
                    className={styles.formControl} 
                    value={stockSearch} 
                    onChange={e => setStockSearch(e.target.value)} 
                    style={{ paddingLeft: '38px' }}
                  />
                  <MdSearch style={{ position: 'absolute', left: '12px', top: '16px', fontSize: '20px', color: '#94a3b8' }} />
                </div>

                <div style={{ minWidth: '180px' }}>
                  <select 
                    className={styles.formControl} 
                    value={selectedStockCategory} 
                    onChange={e => setSelectedStockCategory(e.target.value)}
                  >
                    <option value="All">All Categories</option>
                    {settings.categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              {/* Table */}
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Item Name</th>
                      <th>Category</th>
                      <th style={{ textAlign: 'center' }}>Current Stock</th>
                      <th style={{ textAlign: 'right' }}>Cost Price</th>
                      <th style={{ textAlign: 'right' }}>Selling Price</th>
                      <th style={{ textAlign: 'right' }}>Total Value</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStockItems.map((item, idx) => {
                      const isLow = (item.qty || 0) <= (item.alertThreshold || settings.threshold);
                      const isOut = (item.qty || 0) <= 0;
                      const itemVal = (item.qty || 0) * (item.unitPrice || 0);

                      return (
                        <tr key={item.id}>
                          <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                          <td style={{ fontWeight: '800', color: '#0f172a' }}>
                            <div>{item.name}</div>
                          </td>
                          <td style={{ color: '#475569', fontWeight: 600 }}>{item.category}</td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ 
                              padding: '4px 12px', 
                              borderRadius: '20px', 
                              fontSize: '13px', 
                              fontWeight: 800,
                              background: isOut ? '#fee2e2' : isLow ? '#fef3c7' : '#dcfce7',
                              color: isOut ? '#b91c1c' : isLow ? '#b45309' : '#15803d'
                            }}>
                              {item.qty} pcs
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', color: '#64748b' }}>৳ {item.costPrice || item.unitPrice || 0}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>৳ {item.unitPrice || 0}</td>
                          <td style={{ textAlign: 'right', fontWeight: 800, color: '#006a4e' }}>৳ {itemVal.toLocaleString('en-IN')}</td>
                          <td style={{ textAlign: 'center' }}>
                            {isOut ? (
                              <span style={{ fontSize: '11px', background: '#fee2e2', color: '#dc2626', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>Out of Stock</span>
                            ) : isLow ? (
                              <span style={{ fontSize: '11px', background: '#fef3c7', color: '#b45309', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>Low Stock</span>
                            ) : (
                              <span style={{ fontSize: '11px', background: '#dcfce7', color: '#166534', padding: '3px 8px', borderRadius: '4px', fontWeight: 700 }}>In Stock</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button 
                                onClick={() => handleOpenEditModal(item)} 
                                style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', color: '#0f172a' }}
                                title="Edit Item"
                              >
                                <MdEdit />
                              </button>
                              {!isRestrictedRole && (
                                <button 
                                  onClick={() => handleDeleteItem(item.id, item.name)} 
                                  style={{ background: '#fef2f2', border: '1px solid #fca5a5', padding: '6px 10px', borderRadius: '6px', cursor: 'pointer', color: '#dc2626' }}
                                  title="Delete Item"
                                >
                                  <MdDelete />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStockItems.length === 0 && (
                      <tr>
                        <td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                          No items found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VIEW B: Register New Item */}
          {stockSubTab === 'register' && (
            <div style={{ maxWidth: '640px', margin: '0 auto', background: '#f8fafc', padding: '30px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', margin: '0 0 20px 0' }}>
                <MdInventory style={{ color: '#006a4e' }} /> Register New Inventory Item
              </h3>
              <form onSubmit={handleAddItem}>
                <div className={styles.formGroup}>
                  <label>Item Name *</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={iName} 
                    onChange={e => setIName(e.target.value)} 
                    placeholder="e.g. A4 Paper, Exercise Book, School Diary, Tie, ID Ribbon" 
                    required 
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Category *</label>
                  <select 
                    className={styles.formControl} 
                    value={iCat} 
                    onChange={e => setICat(e.target.value)}
                    required
                  >
                    {settings.categories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Initial Stock Quantity</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={iQty} 
                      onChange={e => setIQty(e.target.value)} 
                      placeholder="0" 
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Low-Stock Alert Threshold</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={iAlertThreshold} 
                      onChange={e => setIAlertThreshold(e.target.value)} 
                      placeholder={`Default: ${settings.threshold}`} 
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Purchase / Cost Price (৳)</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={iCostPrice} 
                      onChange={e => setICostPrice(e.target.value)} 
                      placeholder="e.g. 50" 
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Selling Price (৳)</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={iPrice} 
                      onChange={e => setIPrice(e.target.value)} 
                      placeholder="e.g. 70" 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                  <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} style={{ flex: 1 }}>
                    ✓ Save Item
                  </button>
                  <button type="button" className={styles.btn} style={{ background: '#e2e8f0', color: '#334155' }} onClick={() => setStockSubTab('table')}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW C: Stock In Form */}
          {stockSubTab === 'stock_in' && (
            <div style={{ maxWidth: '640px', margin: '0 auto', background: '#f0fdf4', padding: '30px', borderRadius: '16px', border: '1.5px solid #a7f3d0' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', margin: '0 0 6px 0', color: '#166534' }}>
                <MdArrowUpward style={{ color: '#166534' }} /> Stock In & Purchase Entry
              </h3>
              <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#15803d' }}>
                Increase warehouse stock from purchases. Optionally sync total cost as an expense to Accounts Fund.
              </p>

              <form onSubmit={handlePurchaseStock}>
                <div className={styles.formGroup}>
                  <label>Select Item *</label>
                  <select 
                    className={styles.formControl} 
                    value={purchaseItem} 
                    onChange={e => setPurchaseItem(e.target.value)}
                    required
                  >
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} [Current Stock: {i.qty} pcs]
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Quantity to Add *</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={purchaseQty} 
                      onChange={e => setPurchaseQty(e.target.value)} 
                      placeholder="Units / Pieces" 
                      required 
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Total Purchase Cost (৳) *</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={purchaseCost} 
                      onChange={e => setPurchaseCost(e.target.value)} 
                      placeholder="Total BDT" 
                      required 
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Accounts Fund (Optional)</label>
                    <select 
                      className={styles.formControl} 
                      value={purchaseFund} 
                      onChange={e => setPurchaseFund(e.target.value)}
                    >
                      <option value="">Select Fund (Optional)</option>
                      {Object.keys(funds).map(f => <option key={f} value={f}>{f} (Balance: ৳{funds[f]})</option>)}
                    </select>
                  </div>
                  <div className={styles.formGroup}>
                    <label>Purchase Date</label>
                    <input 
                      type="date" 
                      className={styles.formControl} 
                      value={purchaseDate} 
                      onChange={e => setPurchaseDate(e.target.value)} 
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Supplier / Vendor Name</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={purchaseSupplier} 
                    onChange={e => setPurchaseSupplier(e.target.value)} 
                    placeholder="e.g. Modern Stationers, City Paper House" 
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Memo / Invoice Note</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={purchaseNote} 
                    onChange={e => setPurchaseNote(e.target.value)} 
                    placeholder="Memo # or purchase remarks" 
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                  <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} style={{ flex: 1, background: '#16a34a' }}>
                    📥 Confirm Stock In & Expense
                  </button>
                  <button type="button" className={styles.btn} style={{ background: '#e2e8f0', color: '#334155' }} onClick={() => setStockSubTab('table')}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW D: Stock Out / Damage Form */}
          {stockSubTab === 'stock_out' && (
            <div style={{ maxWidth: '640px', margin: '0 auto', background: '#fef2f2', padding: '30px', borderRadius: '16px', border: '1.5px solid #fecaca' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', margin: '0 0 6px 0', color: '#b91c1c' }}>
                <MdArrowDownward style={{ color: '#b91c1c' }} /> Stock Out & Damage Adjustment
              </h3>
              <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#991b1b' }}>
                Deduct damaged, broken, or expired items from warehouse inventory with audit reason tracking.
              </p>

              <form onSubmit={handleStockOut}>
                <div className={styles.formGroup}>
                  <label>Select Item *</label>
                  <select 
                    className={styles.formControl} 
                    value={stockOutItem} 
                    onChange={e => setStockOutItem(e.target.value)}
                    required
                  >
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} [Current Stock: {i.qty} pcs]
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Quantity to Deduct *</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={stockOutQty} 
                      onChange={e => setStockOutQty(e.target.value)} 
                      placeholder="Quantity" 
                      required 
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Date</label>
                    <input 
                      type="date" 
                      className={styles.formControl} 
                      value={stockOutDate} 
                      onChange={e => setStockOutDate(e.target.value)} 
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Reason / Description *</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={stockOutReason} 
                    onChange={e => setStockOutReason(e.target.value)} 
                    placeholder="e.g. Damaged due to rain / Expired ink" 
                    required 
                  />
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                  <button type="submit" className={`${styles.btn}`} style={{ flex: 1, background: '#dc2626', color: '#fff' }}>
                    📤 Deduct Stock
                  </button>
                  <button type="button" className={styles.btn} style={{ background: '#e2e8f0', color: '#334155' }} onClick={() => setStockSubTab('table')}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* VIEW E: Recent Stock In/Out Logs */}
          {stockSubTab === 'logs' && (
            <div>
              <h3 className={styles.cardTitle}>🕒 Recent Stock In & Stock Out History</h3>
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Item</th>
                      <th style={{ textAlign: 'center' }}>Quantity</th>
                      <th style={{ textAlign: 'right' }}>Cost / Value</th>
                      <th>Reason / Supplier</th>
                      <th>Entry By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs
                      .filter(l => l.type === 'in' || l.type === 'out')
                      .slice(0, 30)
                      .map(l => (
                        <tr key={l.id}>
                          <td style={{ fontSize: '13px', color: '#64748b' }}>{l.date || l.createdAt?.split('T')[0]}</td>
                          <td>
                            <span className={`${styles.badge} ${l.type === 'in' ? styles.in : styles.damage}`}>
                              {l.type === 'in' ? '📥 Stock In' : '📤 Stock Out'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 800 }}>
                            <div>{l.itemName}</div>
                            {Array.isArray(l.items) && l.items.length > 1 && (
                              <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 500, marginTop: '2px' }}>
                                {l.items.map(it => `${it.itemName} (×${it.qty})`).join(', ')}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 800, color: l.type === 'in' ? '#166534' : '#dc2626' }}>
                            {l.type === 'in' ? `+${l.qty}` : `-${l.qty}`} pcs
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>৳ {l.totalAmount?.toLocaleString('en-IN') || 0}</td>
                          <td style={{ fontSize: '13px', color: '#475569' }}>{l.reason || l.supplier || '-'}</td>
                          <td style={{ fontSize: '12px', color: '#64748b' }}>{l.entryBy || 'Admin'}</td>
                        </tr>
                      ))}
                    {logs.filter(l => l.type === 'in' || l.type === 'out').length === 0 && (
                      <tr>
                        <td colSpan="7" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                          No recent stock movement records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 2: SALES & INTERNAL USAGE
          ══════════════════════════════════════════════════════════ */}
      {activeTab === 'sales_consume' && (
        <div className={styles.card}>
          {/* Sub Navigation Pills */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '24px' }}>
            <div className={styles.pillSelector}>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${salesSubTab === 'counter' ? styles.pillBtnActive : ''}`} 
                onClick={() => setSalesSubTab('counter')}
              >
                💲 Sales Counter
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${salesSubTab === 'consume' ? styles.pillBtnActive : ''}`} 
                onClick={() => setSalesSubTab('consume')}
              >
                🏫 Internal Consumption / Issue
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${salesSubTab === 'history' ? styles.pillBtnActive : ''}`} 
                onClick={() => setSalesSubTab('history')}
              >
                📜 Sales & Issue History
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${salesSubTab === 'dues' ? styles.pillBtnActive : ''}`} 
                onClick={() => setSalesSubTab('dues')}
              >
                🎒 Student Dues Collection ({studentDues.filter(d => d.dueAmount > 0).length})
              </button>
            </div>
          </div>

          {/* SECTION A: Sales Counter */}
          {salesSubTab === 'counter' && (
            <div style={{ maxWidth: '680px', margin: '0 auto', background: '#eff6ff', padding: '30px', borderRadius: '16px', border: '1.5px solid #bfdbfe' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', margin: '0 0 10px 0', color: '#1e40af' }}>
                <MdAddShoppingCart style={{ color: '#1e40af' }} /> Product Sales Counter (Cash or Credit)
              </h3>
              
              {/* Sale Mode Selector */}
              <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', background: '#dbeafe', padding: '6px', borderRadius: '10px' }}>
                <button 
                  type="button" 
                  onClick={() => setSaleType('cash')}
                  style={{ 
                    flex: 1, 
                    padding: '10px', 
                    border: 'none', 
                    borderRadius: '8px', 
                    fontWeight: '800', 
                    cursor: 'pointer', 
                    background: saleType === 'cash' ? '#16a34a' : 'transparent', 
                    color: saleType === 'cash' ? '#ffffff' : '#1e3a8a', 
                    fontSize: '14px',
                    transition: 'all 0.2s'
                  }}
                >
                  💵 Cash Sale
                </button>
                <button 
                  type="button" 
                  onClick={() => setSaleType('credit')}
                  style={{ 
                    flex: 1, 
                    padding: '10px', 
                    border: 'none', 
                    borderRadius: '8px', 
                    fontWeight: '800', 
                    cursor: 'pointer', 
                    background: saleType === 'credit' ? '#2563eb' : 'transparent', 
                    color: saleType === 'credit' ? '#ffffff' : '#1e3a8a', 
                    fontSize: '14px',
                    transition: 'all 0.2s'
                  }}
                >
                  🎒 Student Credit Sale
                </button>
              </div>

              <form onSubmit={(e) => handleSellStock(e, false)}>
                <div style={{ background: '#ffffff', border: '1.5px solid #bfdbfe', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                  <div style={{ fontSize: '13.5px', fontWeight: '800', color: '#1e3a8a', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span>🛒 পণ্য যোগ করুন (একই ইনভয়েসে একাধিক পণ্য যোগ করা যাবে)</span>
                    {saleCart.length > 0 && (
                      <span style={{ background: '#dbeafe', color: '#1d4ed8', padding: '3px 10px', borderRadius: '999px', fontSize: '12px' }}>
                        {saleCart.length} টি পণ্য যুক্ত আছে
                      </span>
                    )}
                  </div>

                  <div className={styles.formGroup}>
                    <label>Select Item to Add {saleCart.length === 0 ? '*' : ''}</label>
                    <select 
                      className={styles.formControl} 
                      value={sellItem} 
                      onChange={e => handleItemSelectForSale(e.target.value)}
                      required={saleCart.length === 0}
                    >
                      <option value="">-- Choose Item --</option>
                      {items.map(i => (
                        <option key={i.id} value={i.id}>
                          {i.name} [Stock: {i.qty} pcs, Price: ৳{i.unitPrice}]
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '10px', alignItems: 'end' }}>
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>Quantity (Qty)</label>
                      <input 
                        type="number" 
                        min="1"
                        className={styles.formControl} 
                        value={sellQty} 
                        onChange={e => handleQtyChangeForSale(e.target.value)} 
                        placeholder="Qty" 
                        required={saleCart.length === 0}
                      />
                    </div>
                    <div className={styles.formGroup} style={{ margin: 0 }}>
                      <label>Line Price (৳)</label>
                      <input 
                        type="number" 
                        className={styles.formControl} 
                        value={sellPrice} 
                        onChange={e => setSellPrice(e.target.value)} 
                        placeholder="৳"
                        required={saleCart.length === 0}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddToSaleCart}
                      style={{
                        padding: '10px 16px',
                        background: '#0f766e',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '8px',
                        fontWeight: '800',
                        fontSize: '13.5px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        height: '42px'
                      }}
                    >
                      ➕ Add to Invoice
                    </button>
                  </div>

                  {/* Multi-Item Invoice Cart Table */}
                  {saleCart.length > 0 && (
                    <div style={{ marginTop: '14px', overflowX: 'auto', border: '1px solid #cbd5e1', borderRadius: '10px' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', background: '#fff' }}>
                        <thead>
                          <tr style={{ background: '#f1f5f9', color: '#0f172a' }}>
                            <th style={{ padding: '8px 10px' }}>Item</th>
                            <th style={{ padding: '8px 6px', textAlign: 'center', width: '75px' }}>Qty</th>
                            <th style={{ padding: '8px 8px', textAlign: 'right', width: '100px' }}>Total (৳)</th>
                            <th style={{ padding: '8px 6px', textAlign: 'center', width: '44px' }}>✕</th>
                          </tr>
                        </thead>
                        <tbody>
                          {saleCart.map(c => (
                            <tr key={c.itemId} style={{ borderTop: '1px solid #e2e8f0' }}>
                              <td style={{ padding: '8px 10px', fontWeight: '700', color: '#0f172a' }}>
                                {c.itemName}
                                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '500' }}>৳{c.unitPrice}/unit</div>
                              </td>
                              <td style={{ padding: '6px', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  min="1"
                                  value={c.qty}
                                  onChange={(e) => handleUpdateCartItemQty(c.itemId, e.target.value)}
                                  style={{ width: '60px', padding: '5px', textAlign: 'center', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '700' }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', textAlign: 'right' }}>
                                <input
                                  type="number"
                                  min="0"
                                  value={c.totalPrice}
                                  onChange={(e) => handleUpdateCartItemPrice(c.itemId, e.target.value)}
                                  style={{ width: '85px', padding: '5px', textAlign: 'right', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '800' }}
                                />
                              </td>
                              <td style={{ padding: '6px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromCart(c.itemId)}
                                  style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', fontWeight: '800' }}
                                  title="Remove item"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: '#eff6ff', borderTop: '2px solid #93c5fd' }}>
                            <td colSpan="2" style={{ padding: '10px', fontWeight: '800', color: '#1e3a8a', textAlign: 'right' }}>
                              সর্বমোট বিল (Invoice Total):
                            </td>
                            <td style={{ padding: '10px 8px', fontWeight: '900', color: '#1d4ed8', textAlign: 'right', fontSize: '15px' }}>
                              ৳ {cartGrandTotal}
                            </td>
                            <td />
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>

                {(() => {
                  const previewInvoiceTotal = cartGrandTotal + (sellItem && Number(sellQty || 0) > 0 && sellPrice !== '' ? Number(sellPrice) : 0);
                  return (
                    <>
                      {saleType === 'cash' ? (
                        <>
                          <div style={{ padding: '10px 14px', background: '#dcfce7', color: '#166534', borderRadius: '10px', marginBottom: '12px', fontWeight: '800', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>সর্বমোট ক্যাশ বিল ({saleCart.length + (sellItem && sellPrice !== '' ? 1 : 0)} আইটেম):</span>
                            <span style={{ fontSize: '17px' }}>৳ {previewInvoiceTotal}</span>
                          </div>
                          <div className={styles.formGroup}>
                            <label>Customer Name / Remarks</label>
                            <input 
                              type="text" 
                              className={styles.formControl} 
                              value={cashCustomerName} 
                              onChange={e => setCashCustomerName(e.target.value)} 
                              placeholder="e.g. Walk-in Customer, Guardian, Guest" 
                            />
                          </div>
                          <div className={styles.formGroup}>
                            <label>Deposit To Fund *</label>
                            <select 
                              className={styles.formControl} 
                              value={sellFund} 
                              onChange={e => setSellFund(e.target.value)}
                              required
                            >
                              {Object.keys(funds).map(f => <option key={f} value={f}>{f} (Balance: ৳{funds[f]})</option>)}
                            </select>
                          </div>
                        </>
                      ) : (
                        <div style={{ background: '#ffffff', border: '1.5px solid #bfdbfe', borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                          <div className={styles.formGroup}>
                            <label style={{ color: '#1e3a8a', fontWeight: '800' }}>Search & Select Student *</label>
                            <input 
                              type="text" 
                              placeholder="Search by name, roll, or class..." 
                              value={studentSearch} 
                              onChange={e => setStudentSearch(e.target.value)}
                              style={{ padding: '8px 12px', fontSize: '13px', width: '100%', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '8px' }}
                            />
                            <select 
                              className={styles.formControl} 
                              value={selectedStudentId} 
                              onChange={e => setSelectedStudentId(e.target.value)}
                              style={{ fontWeight: '700' }}
                              required
                            >
                              <option value="">-- Select Student --</option>
                              {students
                                .filter(s => {
                                  if (!studentSearch) return true;
                                  const term = studentSearch.toLowerCase();
                                  return (s.aNameBn || '').toLowerCase().includes(term) ||
                                    (s.aNameEn || '').toLowerCase().includes(term) ||
                                    String(s.aRoll || '').includes(term) ||
                                    (s.aClass || '').toLowerCase().includes(term) ||
                                    String(s.aRegId || '').toLowerCase().includes(term);
                                })
                                .slice(0, 60)
                                .map(s => (
                                  <option key={s.id} value={s.id}>
                                    {s.aNameEn || s.aNameBn} | Class: {s.aClass} | Roll: {s.aRoll}
                                  </option>
                                ))}
                            </select>
                          </div>

                          <div style={{ padding: '8px 12px', background: '#eff6ff', color: '#1e40af', borderRadius: '8px', marginBottom: '12px', fontWeight: '800', display: 'flex', justifyContent: 'space-between', fontSize: '13.5px' }}>
                            <span>ইনভয়েস মোট মূল্য:</span>
                            <span>৳ {previewInvoiceTotal}</span>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                            <div className={styles.formGroup} style={{ margin: 0 }}>
                              <label style={{ fontSize: '12.5px', color: '#166534', fontWeight: '700' }}>Paid Now (৳)</label>
                              <input 
                                type="number" 
                                placeholder="0 (Leave blank for full credit)" 
                                className={styles.formControl} 
                                value={paidNow} 
                                onChange={e => setPaidNow(e.target.value)} 
                              />
                            </div>
                            <div className={styles.formGroup} style={{ margin: 0 }}>
                              <label style={{ fontSize: '12.5px', color: '#dc2626', fontWeight: '700' }}>Remaining Due (৳)</label>
                              <div style={{ padding: '10px 14px', background: '#fee2e2', color: '#b91c1c', fontWeight: '900', borderRadius: '8px', fontSize: '15px' }}>
                                ৳ {Math.max(0, previewInvoiceTotal - Number(paidNow || 0))}
                              </div>
                            </div>
                          </div>

                          {Number(paidNow) > 0 && (
                            <div className={styles.formGroup} style={{ marginTop: '12px', marginBottom: 0 }}>
                              <label style={{ fontSize: '12px', color: '#1e3a8a', fontWeight: '700' }}>Fund for Paid Amount</label>
                              <select className={styles.formControl} value={sellFund} onChange={e => setSellFund(e.target.value)}>
                                {Object.keys(funds).map(f => <option key={f} value={f}>{f} (Balance: ৳{funds[f]})</option>)}
                              </select>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}

                <div className={styles.formGroup}>
                  <label>Sale Date</label>
                  <input 
                    type="date" 
                    className={styles.formControl} 
                    value={saleDate} 
                    onChange={e => setSaleDate(e.target.value)} 
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                  <button 
                    type="submit" 
                    className={`${styles.btn} ${styles.btnPrimary}`} 
                    style={{ width: '100%', background: saleType === 'credit' ? '#2563eb' : '#16a34a', fontSize: '15px' }}
                  >
                    {saleType === 'credit' ? '🎒 Confirm Credit Invoice' : '💵 Confirm Cash Invoice'}
                  </button>
                  <button 
                    type="button"
                    onClick={() => handleSellStock(null, true)}
                    className={`${styles.btn} ${styles.btnPrimary}`} 
                    style={{ width: '100%', background: '#0f172a', fontSize: '15px' }}
                  >
                    🖨️ Confirm & Print Invoice
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SECTION B: Internal School Consumption */}
          {salesSubTab === 'consume' && (
            <div style={{ maxWidth: '680px', margin: '0 auto', background: '#faf5ff', padding: '30px', borderRadius: '16px', border: '1.5px solid #e9d5ff' }}>
              <h3 className={styles.cardTitle} style={{ borderBottom: 'none', margin: '0 0 6px 0', color: '#7e22ce' }}>
                🏫 Internal Consumption / School Issue
              </h3>
              <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: '#6b21a8' }}>
                Issue stock for classroom, administrative, lab, library, or teacher usage (e.g. chalk, markers, paper, dusters).
              </p>

              <form onSubmit={handleConsumeStock}>
                <div className={styles.formGroup}>
                  <label>Select Item to Issue *</label>
                  <select 
                    className={styles.formControl} 
                    value={consumeItem} 
                    onChange={e => setConsumeItem(e.target.value)}
                    required
                  >
                    {items.map(i => (
                      <option key={i.id} value={i.id}>
                        {i.name} [Current Stock: {i.qty} pcs]
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className={styles.formGroup}>
                    <label>Quantity to Issue *</label>
                    <input 
                      type="number" 
                      className={styles.formControl} 
                      value={consumeQty} 
                      onChange={e => setConsumeQty(e.target.value)} 
                      placeholder="Units" 
                      required 
                    />
                  </div>
                  <div className={styles.formGroup}>
                    <label>Issue Date</label>
                    <input 
                      type="date" 
                      className={styles.formControl} 
                      value={consumeDate} 
                      onChange={e => setConsumeDate(e.target.value)} 
                    />
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>Issued To (Person / Department) *</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={consumeRecipient} 
                    onChange={e => setConsumeRecipient(e.target.value)} 
                    placeholder="e.g. Mr. Abdullah (Teacher), Exam Committee, Science Lab" 
                    required 
                  />
                </div>

                <div className={styles.formGroup}>
                  <label>Purpose / Remarks</label>
                  <input 
                    type="text" 
                    className={styles.formControl} 
                    value={consumeReason} 
                    onChange={e => setConsumeReason(e.target.value)} 
                    placeholder="e.g. Board exam paper preparation / Classroom whiteboard usage" 
                  />
                </div>

                <button 
                  type="submit" 
                  className={`${styles.btn}`} 
                  style={{ width: '100%', marginTop: '10px', background: '#7e22ce', color: '#fff', fontSize: '15px' }}
                >
                  ✓ Confirm Internal Issue
                </button>
              </form>
            </div>
          )}

          {/* SECTION C: Sales & Consumption History */}
          {salesSubTab === 'history' && (
            <div>
              <h3 className={styles.cardTitle}>📜 Recent Sales & Consumption History</h3>
              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Item</th>
                      <th style={{ textAlign: 'center' }}>Quantity</th>
                      <th style={{ textAlign: 'right' }}>Amount (৳)</th>
                      <th>Customer / Recipient</th>
                      <th>Entry By</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs
                      .filter(l => l.type === 'sale' || l.type === 'consume')
                      .slice(0, 40)
                      .map(l => (
                        <tr key={l.id}>
                          <td style={{ fontSize: '13px', color: '#64748b' }}>{l.date || l.createdAt?.split('T')[0]}</td>
                          <td>
                            <span className={`${styles.badge} ${l.type === 'sale' ? styles.sale : styles.consume}`}>
                              {l.type === 'sale' ? '💲 Sale' : '🏫 Issue'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 800 }}>
                            <div>{l.itemName}</div>
                            {Array.isArray(l.items) && l.items.length > 1 && (
                              <div style={{ fontSize: '11.5px', color: '#475569', fontWeight: 500, marginTop: '2px' }}>
                                {l.items.map(it => `${it.itemName} (×${it.qty})`).join(', ')}
                              </div>
                            )}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 800 }}>{l.qty} pcs</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>৳ {l.totalAmount?.toLocaleString('en-IN') || 0}</td>
                          <td style={{ fontSize: '13px', color: '#0f172a', fontWeight: 600 }}>{l.recipient || '-'}</td>
                          <td style={{ fontSize: '12px', color: '#64748b' }}>{l.entryBy || 'Admin'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button 
                              onClick={() => handlePrintSaleReceipt(l)} 
                              style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                            >
                              🖨️ Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    {logs.filter(l => l.type === 'sale' || l.type === 'consume').length === 0 && (
                      <tr>
                        <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                          No recent sales or issue records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION D: Student Dues Collection */}
          {salesSubTab === 'dues' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <h3 className={styles.cardTitle} style={{ margin: 0 }}>🎒 Student Inventory Dues Register</h3>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', fontWeight: '700', color: '#475569' }}>Filter:</span>
                  <select 
                    className={styles.formControl} 
                    value={duesFilter} 
                    onChange={e => setDuesFilter(e.target.value)}
                    style={{ width: 'auto', padding: '6px 12px', fontSize: '13px', fontWeight: '700' }}
                  >
                    <option value="All">All Records ({studentDues.length})</option>
                    <option value="Due">Unpaid / Due ({studentDues.filter(d => d.dueAmount > 0).length})</option>
                    <option value="Paid">Fully Settled ({studentDues.filter(d => d.dueAmount <= 0).length})</option>
                  </select>
                </div>
              </div>

              <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Class & Roll</th>
                      <th>Item</th>
                      <th style={{ textAlign: 'center' }}>Quantity</th>
                      <th style={{ textAlign: 'right' }}>Total Price</th>
                      <th style={{ textAlign: 'right' }}>Paid</th>
                      <th style={{ textAlign: 'right' }}>Due</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentDues
                      .filter(d => {
                        if (duesFilter === 'Due') return d.dueAmount > 0;
                        if (duesFilter === 'Paid') return d.dueAmount <= 0;
                        return true;
                      })
                      .map(d => (
                        <tr key={d.id}>
                          <td style={{ fontSize: '13px', color: '#64748b' }}>{d.date || d.createdAt?.split('T')[0]}</td>
                          <td style={{ fontWeight: 800 }}>
                            <div>{d.studentName}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {d.studentRegId}</div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{d.studentClass} (Roll: {d.studentRoll})</td>
                          <td style={{ fontWeight: 700, color: '#1e40af' }}>{d.itemName}</td>
                          <td style={{ textAlign: 'center', fontWeight: 800 }}>{d.qty}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>৳ {d.totalPrice}</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#16a34a' }}>৳ {d.paidAmount || 0}</td>
                          <td style={{ textAlign: 'right', fontWeight: 900, color: d.dueAmount > 0 ? '#dc2626' : '#16a34a' }}>
                            ৳ {d.dueAmount || 0}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span style={{ 
                              padding: '3px 10px', 
                              borderRadius: '12px', 
                              fontSize: '11.5px', 
                              fontWeight: 800,
                              background: d.dueAmount <= 0 ? '#dcfce7' : '#fee2e2',
                              color: d.dueAmount <= 0 ? '#166534' : '#991b1b'
                            }}>
                              {d.dueAmount <= 0 ? '✓ Paid' : '⚠️ Due'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button 
                                onClick={() => handlePrintSaleReceipt(d)} 
                                style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                              >
                                🖨️ Slip
                              </button>
                              {d.dueAmount > 0 && (
                                <button 
                                  onClick={() => handleMarkDueAsPaid(d)} 
                                  style={{ background: '#dcfce7', color: '#166534', border: '1px solid #86efac', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}
                                >
                                  ✓ Settle
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    {studentDues.length === 0 && (
                      <tr>
                        <td colSpan="10" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                          No student dues records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 3: MONTHLY & YEARLY REPORTS
          ══════════════════════════════════════════════════════════ */}
      {activeTab === 'reports' && (
        <div className={styles.card}>
          {/* Top Filter Bar */}
          <div className={styles.filterToolbar}>
            {/* Period Mode Selector */}
            <div className={styles.pillSelector}>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${reportPeriod === 'monthly' ? styles.pillBtnActive : ''}`}
                onClick={() => setReportPeriod('monthly')}
              >
                📅 Monthly Report
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${reportPeriod === 'yearly' ? styles.pillBtnActive : ''}`}
                onClick={() => setReportPeriod('yearly')}
              >
                📆 Yearly Report
              </button>
              <button 
                type="button" 
                className={`${styles.pillBtn} ${reportPeriod === 'all' ? styles.pillBtnActive : ''}`}
                onClick={() => setReportPeriod('all')}
              >
                🌐 All Time Statement
              </button>
            </div>

            {/* Year Selector */}
            {reportPeriod !== 'all' && (
              <div>
                <select 
                  className={styles.formControl} 
                  value={selectedYear} 
                  onChange={e => setSelectedYear(Number(e.target.value))}
                  style={{ width: '130px', fontWeight: 700 }}
                >
                  {availableYears.map(y => <option key={y} value={y}>Year {y}</option>)}
                </select>
              </div>
            )}

            {/* Month Selector (if Monthly) */}
            {reportPeriod === 'monthly' && (
              <div>
                <select 
                  className={styles.formControl} 
                  value={selectedMonth} 
                  onChange={e => setSelectedMonth(Number(e.target.value))}
                  style={{ width: '140px', fontWeight: 700 }}
                >
                  {MONTH_NAMES_EN.map((m, idx) => (
                    <option key={idx} value={idx + 1}>{m}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Category Filter */}
            <div>
              <select 
                className={styles.formControl} 
                value={reportCategory} 
                onChange={e => setReportCategory(e.target.value)}
                style={{ width: '160px' }}
              >
                <option value="All">All Categories</option>
                {settings.categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            {/* Search within Report */}
            <div style={{ flex: 1, minWidth: '180px' }}>
              <input 
                type="text" 
                placeholder="Filter by item, recipient or reason..." 
                className={styles.formControl} 
                value={reportSearch} 
                onChange={e => setReportSearch(e.target.value)} 
              />
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: '8px' }}>
              <button 
                type="button" 
                className={`${styles.btn} ${styles.btnPrimary}`} 
                onClick={handlePrintAuditReport}
                style={{ padding: '10px 18px', fontSize: '13.5px' }}
              >
                <MdPrint /> Print Report
              </button>
              <button 
                type="button" 
                className={styles.btn} 
                onClick={handleExportExcel}
                style={{ padding: '10px 18px', fontSize: '13.5px', background: '#0284c7', color: '#fff' }}
              >
                <MdFileDownload /> Export Excel
              </button>
            </div>
          </div>

          {/* ════════ 4 KEY METRICS KPI CARDS ════════ */}
          <div className={styles.reportGrid}>
            {/* Card 1: Stock In */}
            <div className={`${styles.reportCard} ${styles.reportCardIn}`}>
              <div className={styles.reportCardTitle} style={{ color: '#166534' }}>
                <MdArrowUpward /> Total Stock In
              </div>
              <div className={styles.reportCardVal} style={{ color: '#166534' }}>
                ৳ {reportMetrics.inAmount.toLocaleString('en-IN')}
              </div>
              <div className={styles.reportCardSub}>
                Received in stock: <strong>{reportMetrics.inQty} pcs</strong>
              </div>
            </div>

            {/* Card 2: Sales */}
            <div className={`${styles.reportCard} ${styles.reportCardSale}`}>
              <div className={styles.reportCardTitle} style={{ color: '#1e40af' }}>
                <MdOutlineShoppingBag /> Total Sales Revenue
              </div>
              <div className={styles.reportCardVal} style={{ color: '#1e40af' }}>
                ৳ {reportMetrics.saleAmount.toLocaleString('en-IN')}
              </div>
              <div className={styles.reportCardSub}>
                Sold: <strong>{reportMetrics.saleQty} pcs</strong> (Cash: ৳{reportMetrics.saleCash.toLocaleString('en-IN')})
              </div>
            </div>

            {/* Card 3: Internal Consumption */}
            <div className={`${styles.reportCard} ${styles.reportCardConsume}`}>
              <div className={styles.reportCardTitle} style={{ color: '#6b21a8' }}>
                <MdTrendingDown /> Internal Usage / Issue
              </div>
              <div className={styles.reportCardVal} style={{ color: '#6b21a8' }}>
                {reportMetrics.consumeQty} pcs
              </div>
              <div className={styles.reportCardSub}>
                Est. Cost: <strong>৳ {reportMetrics.consumeAmount.toLocaleString('en-IN')}</strong>
              </div>
            </div>

            {/* Card 4: Current Valuation */}
            <div className={`${styles.reportCard} ${styles.reportCardStock}`}>
              <div className={styles.reportCardTitle} style={{ color: '#0f172a' }}>
                <MdInventory /> Current Stock Value
              </div>
              <div className={styles.reportCardVal} style={{ color: '#0f172a' }}>
                ৳ {reportMetrics.currentStockVal.toLocaleString('en-IN')}
              </div>
              <div className={styles.reportCardSub}>
                Warehouse Stock: <strong>{reportMetrics.currentStockQty} pcs</strong>
              </div>
            </div>
          </div>

          {/* ════════ ITEM-WISE MOVEMENT TABLE ════════ */}
          <div style={{ marginTop: '10px' }}>
            <h3 className={styles.cardTitle}>
              📊 Item-wise Movement & Audit Statement (
              {reportPeriod === 'monthly' ? `${MONTH_NAMES_EN[selectedMonth - 1]} ${selectedYear}` : reportPeriod === 'yearly' ? `Year ${selectedYear}` : 'All Time'}
              )
            </h3>
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th style={{ textAlign: 'center' }}>Stock In (+)</th>
                    <th style={{ textAlign: 'center' }}>Sales (-)</th>
                    <th style={{ textAlign: 'center' }}>Internal Usage (-)</th>
                    <th style={{ textAlign: 'center' }}>Current Stock</th>
                    <th style={{ textAlign: 'right' }}>Unit Price</th>
                    <th style={{ textAlign: 'right' }}>Period Sales Revenue</th>
                    <th style={{ textAlign: 'right' }}>Current Stock Value</th>
                  </tr>
                </thead>
                <tbody>
                  {itemWiseReport.map((i, idx) => (
                    <tr key={i.id}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                      <td style={{ fontWeight: 800, color: '#0f172a' }}>{i.name}</td>
                      <td style={{ color: '#475569' }}>{i.category}</td>
                      <td style={{ textAlign: 'center', fontWeight: 800, color: '#166534' }}>
                        {i.inQty > 0 ? `+${i.inQty}` : '0'}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 800, color: '#1e40af' }}>
                        {i.saleQty > 0 ? `-${i.saleQty}` : '0'}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 800, color: '#7e22ce' }}>
                        {i.consumeQty > 0 ? `-${i.consumeQty}` : '0'}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 900, background: '#f8fafc' }}>
                        {i.currentQty}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>৳ {i.unitPrice}</td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#1e40af' }}>
                        ৳ {i.saleVal.toLocaleString('en-IN')}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#006a4e' }}>
                        ৳ {i.currentValuation.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                  {itemWiseReport.length === 0 && (
                    <tr>
                      <td colSpan="10" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        No inventory movements recorded in this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ════════ DETAILED TRANSACTION AUDIT LOG ════════ */}
          <div style={{ marginTop: '30px' }}>
            <h3 className={styles.cardTitle}>🕒 Detailed Transaction Audit Register ({filteredReportLogs.length} entries)</h3>
            <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Item</th>
                    <th>Category</th>
                    <th style={{ textAlign: 'center' }}>Quantity</th>
                    <th style={{ textAlign: 'right' }}>Total Amount</th>
                    <th>Recipient / Supplier / Reason</th>
                    <th>Entry By</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReportLogs.map(l => (
                    <tr key={l.id}>
                      <td style={{ fontSize: '13px', color: '#64748b' }}>{l.date || l.createdAt?.split('T')[0]}</td>
                      <td>
                        <span className={`${styles.badge} ${l.type === 'in' ? styles.in : l.type === 'sale' ? styles.sale : l.type === 'consume' ? styles.consume : styles.damage}`}>
                          {l.actionName || (l.type === 'in' ? 'Stock In' : l.type === 'sale' ? 'Sale' : l.type === 'consume' ? 'Issue' : 'Stock Out')}
                        </span>
                      </td>
                      <td style={{ fontWeight: 800 }}>{l.itemName}</td>
                      <td style={{ color: '#475569' }}>{l.category || 'General'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 800 }}>{l.qty} pcs</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>৳ {l.totalAmount?.toLocaleString('en-IN') || 0}</td>
                      <td style={{ fontSize: '13px', color: '#334155' }}>
                        <div><b>{l.recipient || l.supplier || '-'}</b></div>
                        {l.reason && <div style={{ fontSize: '11px', color: '#64748b' }}>{l.reason}</div>}
                      </td>
                      <td style={{ fontSize: '12px', color: '#64748b' }}>{l.entryBy || 'Admin'}</td>
                    </tr>
                  ))}
                  {filteredReportLogs.length === 0 && (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '30px', color: '#64748b' }}>
                        No transaction records found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 4: SETTINGS
          ══════════════════════════════════════════════════════════ */}
      {activeTab === 'settings' && !isRestrictedRole && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>⚙️ Inventory Configuration & Settings</h3>
          <div className={styles.dashboardGrid}>
            {/* Category Management */}
            <div className={styles.settingsCard}>
              <h4>🏷️ Inventory Categories</h4>
              <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '15px' }}>
                Add new categories or remove unused ones according to your school's inventory requirements.
              </p>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={newCat} 
                  onChange={e => setNewCat(e.target.value)} 
                  placeholder="e.g. Sports & Games" 
                />
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleAddCategory}>
                  Add Category
                </button>
              </div>
              <div style={{ maxHeight: '250px', overflowY: 'auto', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                {settings.categories.map(c => (
                  <div key={c} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #e2e8f0', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, color: '#334155' }}>{c}</span>
                    <button 
                      style={{ border: 'none', background: '#fee2e2', color: '#dc2626', cursor: 'pointer', padding: '6px 8px', borderRadius: '6px' }} 
                      onClick={() => handleDeleteCategory(c)}
                      title="Delete category"
                    >
                      <MdDelete size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Threshold Alert Limit */}
            <div className={styles.settingsCard}>
              <h4>⚠️ Low-Stock Alert Threshold</h4>
              <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '15px' }}>
                When any item stock drops below this threshold number, automatic warnings appear on tables and alerts.
              </p>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                <input 
                  type="number" 
                  className={styles.formControl} 
                  value={newThreshold} 
                  onChange={e => setNewThreshold(e.target.value)} 
                  style={{ width: '120px' }}
                />
                <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleUpdateThreshold}>
                  Save Threshold
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════ EDIT ITEM MODAL ════════ */}
      {editingItem && (
        <div className={styles.modalBackdrop} onClick={() => setEditingItem(null)}>
          <div className={styles.modalBox} onClick={e => e.stopPropagation()}>
            <button className={styles.modalClose} onClick={() => setEditingItem(null)}>✕</button>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
              ✏️ Edit Inventory Item
            </h3>
            <form onSubmit={handleSaveEditItem}>
              <div className={styles.formGroup}>
                <label>Item Name *</label>
                <input 
                  type="text" 
                  className={styles.formControl} 
                  value={editForm.name} 
                  onChange={e => setEditForm({ ...editForm, name: e.target.value })} 
                  required 
                />
              </div>

              <div className={styles.formGroup}>
                <label>Category *</label>
                <select 
                  className={styles.formControl} 
                  value={editForm.category} 
                  onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                  required
                >
                  {settings.categories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className={styles.formGroup}>
                  <label>Current Stock Quantity *</label>
                  <input 
                    type="number" 
                    className={styles.formControl} 
                    value={editForm.qty} 
                    onChange={e => setEditForm({ ...editForm, qty: e.target.value })} 
                    required 
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Low-Stock Threshold</label>
                  <input 
                    type="number" 
                    className={styles.formControl} 
                    value={editForm.alertThreshold} 
                    onChange={e => setEditForm({ ...editForm, alertThreshold: e.target.value })} 
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <div className={styles.formGroup}>
                  <label>Purchase / Cost Price (৳)</label>
                  <input 
                    type="number" 
                    className={styles.formControl} 
                    value={editForm.costPrice} 
                    onChange={e => setEditForm({ ...editForm, costPrice: e.target.value })} 
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Selling Price (৳) *</label>
                  <input 
                    type="number" 
                    className={styles.formControl} 
                    value={editForm.unitPrice} 
                    onChange={e => setEditForm({ ...editForm, unitPrice: e.target.value })} 
                    required 
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`} style={{ flex: 1 }}>
                  ✓ Save Changes
                </button>
                <button type="button" className={styles.btn} style={{ background: '#e2e8f0', color: '#334155' }} onClick={() => setEditingItem(null)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryManager;
