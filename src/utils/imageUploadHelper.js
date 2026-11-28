import { doc, getDoc } from 'firebase/firestore';
import { db, defaultDb } from '../firebase/config';

// System fallback Cloudinary configuration
// Can be overridden per school in School Settings or globally in SuperAdmin Settings (platform/settings)
export const DEFAULT_CLOUDINARY_CONFIG = {
  cloudName: 'jekaqst5',
  uploadPreset: 'school_preset'
};

// In-memory cache for SuperAdmin Central Cloudinary config (60s TTL)
let cachedGlobalCloudinary = null;
let lastGlobalCloudinaryFetch = 0;
const CACHE_TTL_MS = 60 * 1000;

export function invalidateCloudinaryCache() {
  cachedGlobalCloudinary = null;
  lastGlobalCloudinaryFetch = 0;
}

/**
 * Compresses an image in the browser using HTML5 Canvas.
 * Reduces 5MB-10MB mobile phone photos to ~25KB-50KB WebP images with high sharpness.
 * 
 * @param {File|Blob} file 
 * @param {Object} options 
 * @param {number} options.maxWidth 
 * @param {number} options.maxHeight 
 * @param {number} options.quality 
 * @returns {Promise<File>}
 */
export async function compressImage(file, { maxWidth = 800, maxHeight = 800, quality = 0.82 } = {}) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    return file;
  }
  // SVG doesn't need pixel compression
  if (file.type === 'image/svg+xml') {
    return file;
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target.result;

      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calculate scaled dimensions
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        // Enable high quality image downscaling
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Try WebP first, fallback to JPEG
        const mimeType = 'image/webp';
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const cleanName = (file.name || 'image').replace(/\.[^/.]+$/, '');
            const compressedFile = new File([blob], `${cleanName}.webp`, {
              type: mimeType,
              lastModified: Date.now()
            });
            resolve(compressedFile);
          },
          mimeType,
          quality
        );
      };

      img.onerror = () => resolve(file);
    };

    reader.onerror = () => resolve(file);
  });
}

/**
 * Resolves Cloudinary credentials.
 * Priority:
 * 1. Custom school configuration (cloudinaryCloudName & cloudinaryUploadPreset in school settings)
 * 2. SuperAdmin Master Global Cloudinary in platform/settings (defaultDb)
 * 3. Default constant (jekaqst5 / school_preset)
 */
export async function resolveCloudinaryConfig(schoolConfig, schoolId) {
  // 1. If schoolConfig has custom Cloudinary credentials provided
  if (schoolConfig?.cloudinaryCloudName?.trim() && schoolConfig?.cloudinaryUploadPreset?.trim()) {
    return {
      cloudName: schoolConfig.cloudinaryCloudName.trim(),
      uploadPreset: schoolConfig.cloudinaryUploadPreset.trim(),
      isCustom: true
    };
  }

  // 2. If schoolId is provided and schoolConfig was not passed or didn't have custom keys,
  // check if this school has custom Cloudinary in schools/{schoolId}/settings/global
  const currentSchoolId = schoolId || (typeof localStorage !== 'undefined' ? localStorage.getItem('schoolId') : null);
  if (currentSchoolId && (!schoolConfig || !schoolConfig.cloudinaryCloudName)) {
    try {
      const schoolSnap = await getDoc(doc(db, 'schools', currentSchoolId, 'settings', 'global'));
      if (schoolSnap.exists()) {
        const sData = schoolSnap.data();
        if (sData.cloudinaryCloudName?.trim() && sData.cloudinaryUploadPreset?.trim()) {
          return {
            cloudName: sData.cloudinaryCloudName.trim(),
            uploadPreset: sData.cloudinaryUploadPreset.trim(),
            isCustom: true
          };
        }
      }
    } catch (e) {
      // ignore
    }
  }

  // 3. Fallback to SuperAdmin Master Global Cloudinary in platform/settings (defaultDb)
  const now = Date.now();
  if (cachedGlobalCloudinary && (now - lastGlobalCloudinaryFetch < CACHE_TTL_MS)) {
    return cachedGlobalCloudinary;
  }

  try {
    const centralDb = defaultDb || db;
    const platSnap = await getDoc(doc(centralDb, 'platform', 'settings'));
    if (platSnap.exists()) {
      const d = platSnap.data();
      if (d.cloudinaryCloudName?.trim() && d.cloudinaryUploadPreset?.trim()) {
        const resolved = {
          cloudName: d.cloudinaryCloudName.trim(),
          uploadPreset: d.cloudinaryUploadPreset.trim(),
          isCustom: false
        };
        cachedGlobalCloudinary = resolved;
        lastGlobalCloudinaryFetch = now;
        return resolved;
      }
    }
  } catch (e) {
    // ignore
  }

  return {
    cloudName: DEFAULT_CLOUDINARY_CONFIG.cloudName,
    uploadPreset: DEFAULT_CLOUDINARY_CONFIG.uploadPreset,
    isCustom: false
  };
}

/**
 * Uploads an image smartly:
 * 1. Compresses the image on the client side (WebP ~30-50KB).
 * 2. Uploads to Cloudinary with isolated tenant folder `${schoolId}/${folder}`.
 * 3. Falls back to ImgBB if Cloudinary is not configured but ImgBB API key exists.
 * 
 * @param {File} file 
 * @param {Object} options 
 * @param {string} options.schoolId 
 * @param {string} options.folder - e.g. 'students', 'staff', 'gallery', 'signatures'
 * @param {string} options.fileName - optional custom name
 * @param {Object} options.schoolConfig - global settings object for this school
 * @returns {Promise<{ success: boolean, url?: string, size?: number, publicId?: string, provider?: string, error?: string }>}
 */
export async function uploadImageSmart(file, { schoolId, folder = 'general', fileName = '', schoolConfig = {} } = {}) {
  if (!file) {
    return { success: false, error: 'কোনো ফাইল নির্বাচন করা হয়নি।' };
  }

  try {
    // 1. Client-side compression
    const compressedFile = await compressImage(file);

    // 2. Resolve Cloudinary credentials (checking schoolConfig, school settings, or platform/settings)
    const cloudCfg = await resolveCloudinaryConfig(schoolConfig, schoolId);

    if (cloudCfg?.cloudName && cloudCfg?.uploadPreset) {
      // Ensure strict school ID folder isolation under master mahin_erp folder
      const safeSchoolId = (schoolId || localStorage.getItem('schoolId') || 'general_school').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const targetFolder = `mahin_erp/${safeSchoolId}/${folder || 'general'}`;

      const formData = new FormData();
      formData.append('file', compressedFile);
      formData.append('upload_preset', cloudCfg.uploadPreset);
      // 'folder' sets the public_id path prefix
      formData.append('folder', targetFolder);
      // 'asset_folder' sets the visual folder in modern Cloudinary Media Library
      formData.append('asset_folder', targetFolder);

      if (fileName) {
        const cleanBase = fileName.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
        if (cleanBase) {
          formData.append('public_id', `${cleanBase}_${Date.now()}`);
        }
      }

      let resourceType = (file.type && file.type.startsWith('image/')) ? 'image' : 'auto';
      let res = await fetch(`https://api.cloudinary.com/v1_1/${cloudCfg.cloudName}/${resourceType}/upload`, {
        method: 'POST',
        body: formData
      });

      let data = await res.json();

      // If 'auto' failed, try 'image' (Cloudinary natively processes PDFs as images) or 'raw'
      if (!res.ok && resourceType === 'auto') {
        try {
          const imgRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudCfg.cloudName}/image/upload`, {
            method: 'POST',
            body: formData
          });
          const imgData = await imgRes.json();
          if (imgRes.ok && imgData.secure_url) {
            res = imgRes;
            data = imgData;
            resourceType = 'image';
          } else {
            const rawRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudCfg.cloudName}/raw/upload`, {
              method: 'POST',
              body: formData
            });
            const rawData = await rawRes.json();
            if (rawRes.ok && rawData.secure_url) {
              res = rawRes;
              data = rawData;
              resourceType = 'raw';
            }
          }
        } catch (e) {
          // ignore retry error
        }
      }

      if (res.ok && data.secure_url) {
        return {
          success: true,
          url: data.secure_url,
          size: data.bytes || compressedFile.size,
          width: data.width,
          height: data.height,
          format: data.format,
          publicId: data.public_id,
          resourceType: data.resource_type || resourceType,
          provider: 'cloudinary',
          isCustom: cloudCfg.isCustom
        };
      } else {
        // If Cloudinary failed, try ImgBB fallback if available
        if (schoolConfig?.imgbbApiKey) {
          return await uploadToImgbb(compressedFile, schoolConfig.imgbbApiKey, fileName);
        }
        return {
          success: false,
          error: data.error?.message || 'Cloudinary আপলোড ব্যর্থ হয়েছে। Cloud Name ও Upload Preset সঠিক কিনা চেক করুন।'
        };
      }
    }

    // 3. Fallback to ImgBB if no Cloudinary configured
    if (schoolConfig?.imgbbApiKey) {
      return await uploadToImgbb(compressedFile, schoolConfig.imgbbApiKey, fileName);
    }

    return {
      success: false,
      error: 'ইমেজ আপলোড করার জন্য Cloudinary বা ImgBB কোনোটিই কনফিগার করা নেই। অনুগ্রহ করে School Settings-এ গিয়ে কনফিগার করুন।'
    };
  } catch (err) {
    console.error('Smart upload error:', err);
    return {
      success: false,
      error: err.message || 'ইমেজ আপলোডের সময় নেটওয়ার্ক ত্রুটি ঘটেছে।'
    };
  }
}

async function uploadToImgbb(file, apiKey, fileName) {
  try {
    const formData = new FormData();
    formData.append('image', file);
    if (fileName) formData.append('name', fileName);

    const res = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      return {
        success: true,
        url: data.data.url,
        size: data.data.size,
        provider: 'imgbb'
      };
    }
    return {
      success: false,
      error: data.error?.message || 'ImgBB upload failed'
    };
  } catch (e) {
    return {
      success: false,
      error: 'ImgBB নেটওয়ার্ক এরর।'
    };
  }
}
