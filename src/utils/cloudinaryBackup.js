/**
 * ==============================================================================
 * MAHIN ERP - CLOUDINARY PERMANENT CLOUD BACKUP UTILITY
 * ==============================================================================
 * Automates school tenant backups to Cloudinary Raw Storage with zero expiration,
 * zero OAuth popups, and permanent downloadable URLs.
 */

export const DEFAULT_CLOUDINARY_BACKUP_CONFIG = {
  cloudName: 'jekaqst5',
  uploadPreset: 'school_preset',
  folder: 'MahinERP_Backups'
};

/**
 * Tests Cloudinary upload connection using raw storage endpoint.
 */
export async function testCloudinaryBackupAccess(cloudName, uploadPreset, folder = 'MahinERP_Backups') {
  const cName = (cloudName || DEFAULT_CLOUDINARY_BACKUP_CONFIG.cloudName).trim();
  const cPreset = (uploadPreset || DEFAULT_CLOUDINARY_BACKUP_CONFIG.uploadPreset).trim();
  const cFolder = (folder || DEFAULT_CLOUDINARY_BACKUP_CONFIG.folder).trim();

  if (!cName || !cPreset) {
    throw new Error("Cloudinary Cloud Name এবং Upload Preset প্রদান করুন!");
  }

  const pingData = JSON.stringify({
    ping: true,
    service: 'MahinERP Cloudinary Backup Test',
    timestamp: new Date().toISOString()
  });

  const blob = new Blob([pingData], { type: 'application/json' });
  const formData = new FormData();
  formData.append('file', blob, `ping_test_${Date.now()}.json`);
  formData.append('upload_preset', cPreset);
  formData.append('folder', cFolder);
  formData.append('asset_folder', cFolder);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cName}/raw/upload`, {
    method: 'POST',
    body: formData
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Cloudinary কানেকশন ব্যর্থ হয়েছে। Cloud Name ও Upload Preset চেক করুন।');
  }

  return {
    success: true,
    url: data.secure_url,
    message: `✅ সফল! Cloudinary (${cName}) ব্যাকআপ স্টোরেজ সম্পূর্ণ সচল ও প্রস্তুত।`
  };
}

/**
 * Uploads a school tenant JSON data directly to Cloudinary Raw Storage.
 */
export async function backupSchoolToCloudinary(schoolId, schoolName, customConfig = {}) {
  // 1. Export school data using tenant manager
  const { exportTenantData } = await import('./tenantManager');
  const tenantData = await exportTenantData(schoolId);

  // 2. Format timestamped filename
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-');
  const cleanSchoolId = String(schoolId).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `${cleanSchoolId}_backup_${dateStr}_${timeStr}.json`;

  // 3. Resolve Cloudinary config
  const cName = (customConfig.cloudName || DEFAULT_CLOUDINARY_BACKUP_CONFIG.cloudName).trim();
  const cPreset = (customConfig.uploadPreset || DEFAULT_CLOUDINARY_BACKUP_CONFIG.uploadPreset).trim();
  const cFolder = (customConfig.folder || DEFAULT_CLOUDINARY_BACKUP_CONFIG.folder).trim();

  if (!cName || !cPreset) {
    throw new Error("Cloudinary Cloud Name এবং Upload Preset কনফিগার করা নেই!");
  }

  // 4. Create Blob and FormData
  const jsonContent = JSON.stringify(tenantData, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json' });
  
  const formData = new FormData();
  formData.append('file', blob, fileName);
  formData.append('upload_preset', cPreset);
  formData.append('folder', cFolder);
  formData.append('asset_folder', cFolder);
  formData.append('public_id', `${cleanSchoolId}_${dateStr}_${timeStr}`);

  // 5. Upload to Cloudinary Raw Storage
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cName}/raw/upload`, {
    method: 'POST',
    body: formData
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Cloudinary-তে ব্যাকআপ ফাইল আপলোড ব্যর্থ হয়েছে।');
  }

  const fileUrl = data.secure_url || data.url;
  const fileSize = data.bytes || blob.size;

  // 6. Record metadata in Firestore
  try {
    const { doc, updateDoc } = await import('firebase/firestore');
    const { db } = await import('../firebase/config');
    
    await updateDoc(doc(db, 'schools', schoolId), {
      lastBackupDate: new Date().toISOString(),
      lastBackupFileId: data.public_id || data.asset_id,
      lastBackupFileUrl: fileUrl,
      lastBackupStorage: 'Cloudinary',
      lastBackupSize: fileSize,
      lastBackupStatus: 'Success'
    });
  } catch (err) {
    console.warn("Could not save Cloudinary backup record to Firestore:", err);
  }

  return {
    success: true,
    fileId: data.public_id || data.asset_id,
    fileName: fileName,
    fileUrl: fileUrl,
    size: fileSize,
    storage: 'Cloudinary'
  };
}
