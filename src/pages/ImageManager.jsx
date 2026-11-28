import React, { useState, useEffect, useRef } from 'react';
import { doc, getDoc, collection, addDoc, getDocs, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { uploadImageSmart } from '../utils/imageUploadHelper';
import styles from './ImageManager.module.css';

const ImageManager = () => {
  const { userProfile } = useAuth();
  const schoolId = userProfile?.schoolId;
  
  const [activeTab, setActiveTab] = useState('upload');
  const [config, setConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  
  const [fileName, setFileName] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [fileSizeInfo, setFileSizeInfo] = useState('');
  
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState({ type: '', msg: '' });
  const [publicUrl, setPublicUrl] = useState('');
  
  const [gallery, setGallery] = useState([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [galleryStatus, setGalleryStatus] = useState({ type: '', msg: '' });
  
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchGlobalConfig();
  }, []);

  const fetchGlobalConfig = async () => {
    setLoadingConfig(true);
    try {
      const docSnap = await getDoc(doc(db, 'schools', schoolId, 'settings', 'global'));
      if (docSnap.exists()) {
        const data = docSnap.data();
        setConfig(data);
      } else {
        console.warn("Global settings not found");
      }
    } catch (error) {
      console.error("Error fetching config:", error);
    }
    setLoadingConfig(false);
  };

  const showStatus = (setter, type, msg) => {
    setter({ type, msg });
    setTimeout(() => setter({ type: '', msg: '' }), 5000);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      alert("✅ URL Copied to clipboard!");
    });
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) { 
      alert("File is too large! Maximum size is 5MB.");
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = function(e) {
      setPreviewSrc(e.target.result);
      setFileSizeInfo(`Size: ${(file.size / 1024).toFixed(2)} KB`);
      if (!fileName) {
        setFileName(file.name.split('.')[0]);
      }
    }
    reader.readAsDataURL(file);
  };

  const processUpload = async () => {
    if (!selectedFile) return alert("Please select an image!");

    setUploading(true);
    setUploadStatus({ type: '', msg: '' });

    const fName = fileName.trim() || selectedFile.name;

    try {
      const result = await uploadImageSmart(selectedFile, {
        schoolId,
        folder: 'gallery',
        fileName: fName,
        schoolConfig: config
      });

      if (result.success) {
        // Save to Firestore
        await addDoc(collection(db, 'schools', schoolId, 'images'), {
          fileName: fName,
          publicUrl: result.url,
          size: `${(result.size / 1024).toFixed(2)} KB`,
          date: new Date().toLocaleDateString(),
          uploadedAt: new Date().toISOString(),
          provider: result.provider || 'cloudinary'
        });

        showStatus(setUploadStatus, 'success', `ছবি সফলভাবে আপলোড হয়েছে! (${result.provider === 'cloudinary' ? 'Cloudinary' : 'ImgBB'})`);
        setPublicUrl(result.url);

        // Reset
        setSelectedFile(null);
        setPreviewSrc(null);
        setFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
      } else {
        showStatus(setUploadStatus, 'error', result.error || "Upload failed");
      }
    } catch (err) {
      console.error(err);
      showStatus(setUploadStatus, 'error', "Network error occurred!");
    }
    setUploading(false);
  };

  const loadGallery = async () => {
    setLoadingGallery(true);
    setGallery([]);
    
    try {
      const q = query(collection(db, 'schools', schoolId, 'images'), orderBy('uploadedAt', 'desc'));
      const querySnapshot = await getDocs(q);
      const images = [];
      querySnapshot.forEach((doc) => {
        images.push({ id: doc.id, ...doc.data() });
      });
      setGallery(images);
    } catch(err) {
      showStatus(setGalleryStatus, 'error', "Error loading gallery from database!");
    }
    setLoadingGallery(false);
  };

  const deleteImage = async (fileId) => {
    if (!confirm("Are you sure you want to delete this image record from the database?")) return;
    
    try {
      await deleteDoc(doc(db, 'schools', schoolId, 'images', fileId));
      setGallery(prev => prev.filter(img => img.id !== fileId));
      showStatus(setGalleryStatus, 'success', 'Image record deleted successfully!');
    } catch(err) {
      alert("Error deleting record!");
    }
  };

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    if (tab === 'gallery') {
      loadGallery();
    }
  };

  if (loadingConfig) return <div style={{padding: '40px', textAlign: 'center'}}>Loading Image Manager...</div>;

  return (
    <div className={styles.container}>
      <div style={{marginTop: '20px'}}></div>
      <div style={{
        background: '#f0fdf4',
        border: '1px solid #86efac',
        padding: '12px 18px',
        borderRadius: '10px',
        marginBottom: '20px',
        fontSize: '13.5px',
        color: '#166534',
        display: 'flex',
        alignItems: 'center',
        gap: '10px'
      }}>
        <span style={{ fontSize: '18px' }}>☁️</span>
        <div>
          <strong>স্মার্ট ক্লাউড স্টোরেজ সক্রিয়:</strong> ছবি স্বয়ংক্রিয়ভাবে WebP ফরম্যাটে অপ্টিমাইজ হয়ে ক্লাউডিনারিতে সেভ হবে। ক্লাউড ফোল্ডার: <code>mahin_erp/{schoolId || 'school'}/gallery</code>
          <span style={{ marginLeft: '10px', fontSize: '11.5px', background: config?.cloudinaryCloudName ? '#dbeafe' : '#dcfce7', color: config?.cloudinaryCloudName ? '#1e40af' : '#15803d', padding: '2px 8px', borderRadius: '12px', fontWeight: 'bold' }}>
            {config?.cloudinaryCloudName ? '🔵 নিজস্ব ক্লাউডিনারি' : '🟢 সেন্ট্রাল ক্লাউডিনারি'}
          </span>
        </div>
      </div>

      <div className={styles.card}>
        <div className={styles.tabs}>
          <button 
            className={`${styles.tab} ${activeTab === 'upload' ? styles.active : ''}`} 
            onClick={() => handleTabSwitch('upload')}
          >
            📤 Upload Image
          </button>
          <button 
            className={`${styles.tab} ${activeTab === 'gallery' ? styles.active : ''}`} 
            onClick={() => handleTabSwitch('gallery')}
          >
            🖼️ Image Gallery
          </button>
        </div>

        {activeTab === 'upload' && (
          <div>
            <div className={styles.formGroup}>
              <label>File Name (Optional)</label>
              <input 
                type="text" 
                className={styles.formControl} 
                placeholder="e.g. school-logo"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
              />
            </div>
            
            <div className={styles.uploadArea} onClick={() => fileInputRef.current?.click()}>
              <div className={styles.uploadIcon}>📁</div>
              <h3 style={{color: '#334155'}}>Click here to select an image</h3>
              <p style={{color: '#64748b', marginTop: '10px'}}>Supported formats: JPG, PNG, WEBP (Max 5MB)</p>
              <input 
                type="file" 
                ref={fileInputRef} 
                accept="image/*" 
                style={{display: 'none'}} 
                onChange={handleFileSelect}
              />
            </div>
            
            {previewSrc && (
              <div style={{textAlign: 'center', marginBottom: '20px'}}>
                <img src={previewSrc} style={{maxWidth: '300px', maxHeight: '300px', borderRadius: '10px', border: '2px solid #6366f1'}} alt="Preview" />
                <p style={{color: '#64748b', marginTop: '5px', fontWeight: '600'}}>{fileSizeInfo}</p>
              </div>
            )}

            <button 
              className={`${styles.btn} ${styles.btnPrimary}`} 
              onClick={processUpload}
              disabled={uploading}
            >
              {uploading ? '⏳ Uploading... Please wait' : '🚀 Upload & Generate URL'}
            </button>
            
            {uploadStatus.msg && (
              <div className={`${styles.statusMsg} ${uploadStatus.type === 'success' ? styles.statusSuccess : styles.statusError}`} style={{display: 'block'}}>
                {uploadStatus.msg}
              </div>
            )}
            
            {publicUrl && (
              <div className={styles.resultArea}>
                <label style={{fontWeight: 'bold', color: '#1e293b'}}>Public Image URL:</label>
                <div style={{display: 'flex', gap: '10px', marginTop: '10px'}}>
                  <input type="text" className={styles.formControl} value={publicUrl} readOnly />
                  <button className={styles.btn} style={{background: '#10b981', color: 'white', width: 'auto'}} onClick={() => copyToClipboard(publicUrl)}>
                    📋 Copy
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'gallery' && (
          <div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
              <h3 style={{color: '#1e293b'}}>Your Uploaded Images</h3>
              <button className={styles.btn} style={{background: '#10b981', color: 'white', width: 'auto'}} onClick={loadGallery}>
                🔄 Refresh
              </button>
            </div>
            
            {galleryStatus.msg && (
              <div className={`${styles.statusMsg} ${galleryStatus.type === 'success' ? styles.statusSuccess : styles.statusError}`} style={{display: 'block'}}>
                {galleryStatus.msg}
              </div>
            )}

            <div className={styles.galleryGrid}>
              {loadingGallery ? (
                <div style={{textAlign: 'center', color: '#6366f1', gridColumn: '1 / -1', padding: '20px', fontWeight: 'bold'}}>
                  ⏳ Loading images...
                </div>
              ) : gallery.length === 0 ? (
                <div style={{textAlign: 'center', color: '#64748b', gridColumn: '1 / -1', padding: '20px'}}>
                  No images found in your collection.
                </div>
              ) : (
                gallery.map(img => (
                  <div key={img.id} className={styles.imageCard}>
                    <img src={img.publicUrl} className={styles.imagePreview} loading="lazy" alt={img.fileName} />
                    <div className={styles.imageInfo}>
                      <div className={styles.imageTitle}>📸 {img.fileName}</div>
                      <div style={{fontSize: '12px', color: '#64748b', marginBottom: '10px'}}>
                        Size: {img.size} | Date: {img.date}
                      </div>
                      <input 
                        type="text" 
                        value={img.publicUrl} 
                        className={styles.imageUrl} 
                        readOnly 
                        onClick={(e) => e.target.select()} 
                      />
                      <div className={styles.actionButtons}>
                        <button className={styles.btnCopy} onClick={() => copyToClipboard(img.publicUrl)}>📋 Copy</button>
                        <button className={styles.btnDanger} onClick={() => deleteImage(img.id)}>🗑️ Delete</button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageManager;
