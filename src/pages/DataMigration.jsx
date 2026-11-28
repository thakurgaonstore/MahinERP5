import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import { doc, getDoc, collection, getDocs, writeBatch, setDoc } from 'firebase/firestore';
import { MdBackup, MdDownload, MdUpload, MdWarning } from 'react-icons/md';
import styles from './DataMigration.module.css';

const COLLECTIONS = [
  'students', 'staff', 'employees', 'subjects', 'attendance', 'staff_attendance',
  'homeworks', 'marks', 'exams', 'exam_routines', 'admit_cards', 'seat_plans',
  'notices', 'invoices', 'transactions', 'fee_collections', 'admission_sales',
  'inventory', 'inventory_categories', 'inventory_logs',
  'library_books', 'library_issues',
  'transport_routes', 'transport_vehicles',
  'hostel_buildings', 'hostel_rooms', 'hostel_students', 'hostel_invoices',
  'certificates', 'leave_applications', 'direct_messages', 'images',
  'website_cms', 'online_admissions', 'sms_logs', 'activity_logs',
  'student_inventory_dues', 'student_library_dues'
];

const SETTINGS_DOCS = [
  'academic', 'branding', 'fees', 'hr', 'sms', 'hostel',
  'global', 'website', 'accounts', 'notification', 'admission'
];

const DataMigration = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;

  const [exportStatus, setExportStatus] = useState({ state: 'idle', message: '' }); // idle, loading, success, error
  const [importStatus, setImportStatus] = useState({ state: 'idle', message: '', progress: 0 }); 

  // ============== EXPORT LOGIC ==============
  const handleExport = async () => {
    if (!window.confirm("Are you sure you want to export all data? This may take a few moments depending on the data size.")) return;
    
    setExportStatus({ state: 'loading', message: 'Gathering data... Please wait.' });
    try {
      const exportData = {
        meta: {
          schoolId,
          exportedAt: new Date().toISOString(),
          version: '2.0'
        },
        rootDoc: null,
        settings: {},
        collections: {}
      };

      // 0. Fetch School Root Doc (Name, customDomain, logo, phone, sms balance, etc.)
      const rootSnap = await getDoc(doc(db, 'schools', schoolId));
      if (rootSnap.exists()) {
        exportData.rootDoc = rootSnap.data();
      }

      // 1. Fetch Settings
      for (const settingName of SETTINGS_DOCS) {
        const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', settingName));
        if (docSnap.exists()) {
          exportData.settings[settingName] = docSnap.data();
        }
      }

      // 2. Fetch Collections
      for (const colName of COLLECTIONS) {
        exportData.collections[colName] = [];
        const qSnap = await getDocs(collection(db, 'schools', schoolId, colName));
        qSnap.forEach(docSnap => {
          exportData.collections[colName].push({
            id: docSnap.id,
            ...docSnap.data()
          });
        });
      }

      // 3. Generate JSON and trigger download
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `mahinerp_backup_${schoolId}_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode); // required for firefox
      downloadAnchorNode.click();
      downloadAnchorNode.remove();

      setExportStatus({ state: 'success', message: 'Data exported successfully!' });
      setTimeout(() => setExportStatus({ state: 'idle', message: '' }), 5000);

    } catch (error) {
      console.error("Export failed:", error);
      setExportStatus({ state: 'error', message: 'Export failed: ' + error.message });
    }
  };

  // ============== IMPORT LOGIC ==============
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.type !== "application/json" && !file.name.endsWith('.json')) {
      alert("Please select a valid JSON file.");
      return;
    }

    if (!window.confirm("WARNING: Importing data will OVERWRITE existing data with matching IDs. This action cannot be undone. Do you want to proceed?")) {
      e.target.value = ''; // clear input
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target.result);
        await processImport(json);
      } catch (error) {
        console.error("Parse error:", error);
        setImportStatus({ state: 'error', message: 'Invalid JSON file structure.', progress: 0 });
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // clear input so same file can be selected again if needed
  };

  const processImport = async (importData) => {
    setImportStatus({ state: 'loading', message: 'Validating data...', progress: 0 });

    if (!importData.meta || !importData.settings || !importData.collections) {
      setImportStatus({ state: 'error', message: 'The uploaded file is not a valid MahinERP backup file.', progress: 0 });
      return;
    }

    try {
      // Calculate total documents to import for progress bar
      let totalDocs = Object.keys(importData.settings).length;
      Object.keys(importData.collections).forEach(colName => {
        totalDocs += importData.collections[colName].length;
      });

      if (totalDocs === 0) {
        setImportStatus({ state: 'error', message: 'The backup file is empty.', progress: 0 });
        return;
      }

      setImportStatus({ state: 'loading', message: `Importing ${totalDocs} records...`, progress: 0 });
      let processedDocs = 0;

      // Firestore Batch limit is 500 operations
      let batch = writeBatch(db);
      let operationCount = 0;

      const commitBatch = async () => {
        if (operationCount > 0) {
          await batch.commit();
          batch = writeBatch(db);
          operationCount = 0;
          setImportStatus(prev => ({ ...prev, progress: Math.round((processedDocs / totalDocs) * 100) }));
        }
      };

      // 0. Import Root School Doc (creates the school if it does not exist)
      if (importData.rootDoc) {
        const rootRef = doc(db, 'schools', schoolId);
        const cleanRoot = { ...importData.rootDoc };
        if (cleanRoot.logoUrl && (cleanRoot.logoUrl.startsWith('/photos/') || cleanRoot.logoUrl.startsWith('file:') || !cleanRoot.logoUrl.startsWith('http'))) {
          delete cleanRoot.logoUrl;
        }
        batch.set(rootRef, cleanRoot, { merge: true });
        operationCount++;
        processedDocs++;
      }

      // 1. Import Settings
      for (const [settingName, data] of Object.entries(importData.settings)) {
        const docRef = doc(db, 'schools', schoolId, 'settings', settingName);
        const cleanData = { ...data };
        // If logoUrl is a local offline path, do not overwrite online cloud image
        if (cleanData.logoUrl && (cleanData.logoUrl.startsWith('/photos/') || cleanData.logoUrl.startsWith('file:') || !cleanData.logoUrl.startsWith('http'))) {
          delete cleanData.logoUrl;
        }
        batch.set(docRef, cleanData, { merge: true });
        operationCount++;
        processedDocs++;
        if (operationCount >= 450) await commitBatch();
      }

      // 2. Import Collections
      for (const [colName, docsArray] of Object.entries(importData.collections)) {
        for (const docData of docsArray) {
          // Destructure ID out of data
          const { id, ...data } = docData;
          if (id) {
            const cleanDoc = { ...data };
            // For student / staff photos: if it's a local offline path, don't overwrite online cloud URL
            if (cleanDoc.aPhotoUrl && (cleanDoc.aPhotoUrl.startsWith('/photos/') || cleanDoc.aPhotoUrl.startsWith('file:') || !cleanDoc.aPhotoUrl.startsWith('http'))) {
              delete cleanDoc.aPhotoUrl;
            }
            if (cleanDoc.photoUrl && (cleanDoc.photoUrl.startsWith('/photos/') || cleanDoc.photoUrl.startsWith('file:') || !cleanDoc.photoUrl.startsWith('http'))) {
              delete cleanDoc.photoUrl;
            }
            const docRef = doc(db, 'schools', schoolId, colName, id);
            batch.set(docRef, cleanDoc, { merge: true }); // Use merge to overwrite safely
            operationCount++;
            processedDocs++;
            if (operationCount >= 450) await commitBatch();
          }
        }
      }

      // Commit any remaining operations
      await commitBatch();

      setImportStatus({ state: 'success', message: 'Data imported successfully! Please refresh the page.', progress: 100 });
      setTimeout(() => setImportStatus({ state: 'idle', message: '', progress: 0 }), 8000);

    } catch (error) {
      console.error("Import failed:", error);
      setImportStatus({ state: 'error', message: 'Import failed: ' + error.message, progress: 0 });
    }
  };


  return (
    <div className={styles.container}>
      <h2 className={styles.pageTitle}>
        <MdBackup size={28} color="#2563eb" />
        Data Migration (Export/Import)
      </h2>

      <div className={styles.grid}>
        
        {/* Export Card */}
        <div className={styles.card}>
          <div className={`${styles.iconWrap} ${styles.export}`}>
            <MdDownload />
          </div>
          <h3 className={styles.cardTitle}>Export School Data</h3>
          <p className={styles.cardDesc}>
            Download a complete backup of all students, staff, attendance, marks, invoices, and settings as a JSON file.
          </p>
          
          <button 
            className={styles.primaryBtn} 
            onClick={handleExport}
            disabled={exportStatus.state === 'loading' || importStatus.state === 'loading'}
          >
            <MdDownload size={20} />
            {exportStatus.state === 'loading' ? 'Exporting...' : 'Export Data'}
          </button>

          {exportStatus.state !== 'idle' && (
            <div className={`${styles.statusMessage} ${styles[exportStatus.state]}`}>
              {exportStatus.message}
            </div>
          )}
        </div>

        {/* Import Card */}
        <div className={styles.card}>
          <div className={`${styles.iconWrap} ${styles.import}`}>
            <MdUpload />
          </div>
          <h3 className={styles.cardTitle}>Import School Data</h3>
          <p className={styles.cardDesc}>
            Restore your school data from a previously downloaded JSON backup file. <br/>
            <strong>Warning: Matching records will be overwritten.</strong>
          </p>

          <label className={`${styles.uploadLabel} ${(importStatus.state === 'loading' || exportStatus.state === 'loading') ? styles.disabled : ''}`}>
            <MdUpload size={20} />
            {importStatus.state === 'loading' ? 'Importing...' : 'Select JSON File'}
            <input 
              type="file" 
              accept=".json,application/json" 
              style={{ display: 'none' }} 
              onChange={handleFileChange}
              disabled={importStatus.state === 'loading' || exportStatus.state === 'loading'}
            />
          </label>

          {importStatus.state !== 'idle' && (
            <div style={{width: '100%'}}>
              <div className={`${styles.statusMessage} ${styles[importStatus.state]}`}>
                {importStatus.message}
              </div>
              {importStatus.state === 'loading' && (
                <div className={styles.progressBar}>
                  <div className={styles.progressFill} style={{ width: `${importStatus.progress}%` }}></div>
                </div>
              )}
            </div>
          )}

        </div>

      </div>
    </div>
  );
};

export default DataMigration;
