/**
 * CampusShare - File Manager & Local Storage Store
 * Manages file categories, metadata formatting, IndexedDB persistence,
 * search filtering, sorting, and UI rendering.
 */

const CampusFilesStore = (function () {
  'use strict';

  const DB_NAME = 'CampusShareDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'uploaded_files';

  let db = null;

  // Initial Seed Demo Files
  const SEED_FILES = [
    {
      id: 'file-doc-1',
      name: 'Data_Structures_Lecture_Notes_Unit_3.pdf',
      type: 'application/pdf',
      category: 'documents',
      size: 4404019, // 4.2 MB
      uploaded_by: 'Prof. Ramesh (CS Dept)',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 2).toISOString(), // 2 hours ago
      is_seed: true,
      preview_url: null
    },
    {
      id: 'file-img-1',
      name: 'Campus_Hackathon_2026_Banner.png',
      type: 'image/png',
      category: 'images',
      size: 3250585, // 3.1 MB
      uploaded_by: 'Aarav Sharma (Hostel 4)',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
      is_seed: true,
      preview_url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%234F46E5"/><stop offset="100%" stop-color="%2306B6D4"/></linearGradient></defs><rect width="600" height="400" fill="url(%23g)"/><circle cx="300" cy="180" r="70" fill="white" opacity="0.15"/><text x="300" y="190" font-family="sans-serif" font-size="28" font-weight="bold" fill="white" text-anchor="middle">CAMPUS HACKATHON 2026</text><text x="300" y="230" font-family="sans-serif" font-size="16" fill="%23E0E7FF" text-anchor="middle">Offline Local File Sharing</text></svg>'
    },
    {
      id: 'file-vid-1',
      name: 'Annual_TechFest_Drone_Footage.mp4',
      type: 'video/mp4',
      category: 'videos',
      size: 19398656, // 18.5 MB
      uploaded_by: 'Media Club (Priya)',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 14).toISOString(),
      is_seed: true,
      preview_url: null
    },
    {
      id: 'file-aud-1',
      name: 'Hostel_Acoustic_Jam_Session.mp3',
      type: 'audio/mpeg',
      category: 'audio',
      size: 6710886, // 6.4 MB
      uploaded_by: 'Karan Patel (Room 302)',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
      is_seed: true,
      preview_url: null
    },
    {
      id: 'file-arc-1',
      name: 'ML_Lab_Assignment_4_Code_and_Datasets.zip',
      type: 'application/zip',
      category: 'archives',
      size: 1887436, // 1.8 MB
      uploaded_by: 'Sneha Reddy',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 36).toISOString(),
      is_seed: true,
      preview_url: null
    },
    {
      id: 'file-doc-2',
      name: 'Semester_6_Exam_Schedule_and_Guidelines.pdf',
      type: 'application/pdf',
      category: 'documents',
      size: 870400, // 850 KB
      uploaded_by: 'Academic Cell',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
      is_seed: true,
      preview_url: null
    },
    {
      id: 'file-oth-1',
      name: 'fastapi_local_server_setup.py',
      type: 'text/x-python',
      category: 'other',
      size: 43008, // 42 KB
      uploaded_by: 'Antigravity Developer',
      uploaded_at: new Date(Date.now() - 3600 * 1000 * 72).toISOString(),
      is_seed: true,
      preview_url: null
    }
  ];

  /**
   * Initializes IndexedDB database for storing uploaded files offline
   */
  function initDB() {
    return new Promise((resolve) => {
      if (!window.indexedDB) {
        console.warn('IndexedDB not supported, falling back to in-memory store');
        resolve(null);
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const database = e.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = (e) => {
        db = e.target.result;
        resolve(db);
      };

      request.onerror = (e) => {
        console.error('IndexedDB init error:', e);
        resolve(null);
      };
    });
  }

  /**
   * Detects category from MIME type or file extension
   */
  function detectCategory(mimeType, filename) {
    const ext = filename.split('.').pop().toLowerCase();
    
    if (mimeType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'bmp'].includes(ext)) {
      return 'images';
    }
    if (mimeType.startsWith('video/') || ['mp4', 'mkv', 'webm', 'mov', 'avi', 'wmv'].includes(ext)) {
      return 'videos';
    }
    if (mimeType.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'].includes(ext)) {
      return 'audio';
    }
    if (
      mimeType.includes('pdf') ||
      mimeType.includes('document') ||
      mimeType.includes('text') ||
      mimeType.includes('sheet') ||
      mimeType.includes('presentation') ||
      ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'ppt', 'pptx', 'xls', 'xlsx', 'csv', 'md'].includes(ext)
    ) {
      return 'documents';
    }
    if (
      mimeType.includes('zip') ||
      mimeType.includes('tar') ||
      mimeType.includes('rar') ||
      mimeType.includes('compressed') ||
      ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso'].includes(ext)
    ) {
      return 'archives';
    }
    return 'other';
  }

  /**
   * Formats raw bytes to human-readable string
   */
  function formatBytes(bytes, decimals = 1) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }

  /**
   * Formats timestamp into relative time string
   */
  function formatRelativeDate(isoDateStr) {
    try {
      const date = new Date(isoDateStr);
      const now = new Date();
      const diffSec = Math.floor((now - date) / 1000);

      if (diffSec < 60) return 'Just now';
      if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
      if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
      if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;

      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return 'Recently';
    }
  }

  /**
   * Returns custom SVG icon based on category and extension
   */
  function getCategorySvg(category, ext = '') {
    switch (category) {
      case 'images':
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
      case 'videos':
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>`;
      case 'documents':
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`;
      case 'audio':
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
      case 'archives':
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>`;
      default:
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>`;
    }
  }

  /**
   * Retrieve all stored files (Seed files + IndexedDB user uploads)
   */
  async function getAllLocalFiles() {
    let userUploads = [];

    if (db) {
      userUploads = await new Promise((resolve) => {
        try {
          const transaction = db.transaction([STORE_NAME], 'readonly');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.getAll();
          request.onsuccess = () => resolve(request.result || []);
          request.onerror = () => resolve([]);
        } catch (e) {
          resolve([]);
        }
      });
    }

    // Merge and filter out any deleted seed files
    const deletedSeedIds = JSON.parse(localStorage.getItem('cs_deleted_seed_ids') || '[]');
    const activeSeedFiles = SEED_FILES.filter(f => !deletedSeedIds.includes(f.id));

    return [...userUploads, ...activeSeedFiles];
  }

  /**
   * Save a real user upload into IndexedDB with Blob storage
   */
  async function saveRealUpload(file, uploaderName) {
    const id = 'file-up-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6);
    const category = detectCategory(file.type, file.name);

    const record = {
      id: id,
      name: file.name,
      type: file.type || 'application/octet-stream',
      category: category,
      size: file.size,
      uploaded_by: uploaderName || 'You (Host)',
      uploaded_at: new Date().toISOString(),
      is_my_upload: true,
      blob: file
    };

    if (db) {
      await new Promise((resolve, reject) => {
        try {
          const transaction = db.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.put(record);
          request.onsuccess = () => resolve(record);
          request.onerror = (e) => reject(e);
        } catch (err) {
          reject(err);
        }
      });
    }

    return record;
  }

  /**
   * Filter and sort files
   */
  async function getFiles(category = 'all', query = '', sort = 'newest') {
    let files = await getAllLocalFiles();

    // Category filter
    if (category === 'my-uploads') {
      const currentUserName = localStorage.getItem('cs_user_name') || 'Campus Student';
      files = files.filter(f => f.is_my_upload || f.uploaded_by.toLowerCase().includes(currentUserName.toLowerCase()) || f.uploaded_by.includes('You'));
    } else if (category && category !== 'all') {
      files = files.filter(f => f.category === category);
    }

    // Search query
    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      files = files.filter(f => 
        f.name.toLowerCase().includes(q) ||
        f.uploaded_by.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
      );
    }

    // Sorting
    files.sort((a, b) => {
      switch (sort) {
        case 'oldest':
          return new Date(a.uploaded_at) - new Date(b.uploaded_at);
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'size-desc':
          return b.size - a.size;
        case 'size-asc':
          return a.size - b.size;
        case 'newest':
        default:
          return new Date(b.uploaded_at) - new Date(a.uploaded_at);
      }
    });

    return files;
  }

  /**
   * Get single file by ID
   */
  async function getFileById(id) {
    const files = await getAllLocalFiles();
    return files.find(f => f.id === id) || null;
  }

  /**
   * Delete file by ID
   */
  async function deleteFile(id) {
    if (id.startsWith('file-up-') && db) {
      await new Promise((resolve) => {
        try {
          const transaction = db.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const req = store.delete(id);
          req.onsuccess = () => resolve(true);
          req.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    } else {
      const deletedSeedIds = JSON.parse(localStorage.getItem('cs_deleted_seed_ids') || '[]');
      if (!deletedSeedIds.includes(id)) {
        deletedSeedIds.push(id);
        localStorage.setItem('cs_deleted_seed_ids', JSON.stringify(deletedSeedIds));
      }
    }
    return { success: true, message: 'File deleted' };
  }

  /**
   * Trigger direct mock download
   */
  async function triggerMockDownload(id) {
    const file = await getFileById(id);
    if (!file) return;

    let downloadUrl;
    if (file.blob) {
      downloadUrl = URL.createObjectURL(file.blob);
    } else if (file.preview_url) {
      downloadUrl = file.preview_url;
    } else {
      // Create a simulated downloadable sample blob
      const sampleText = `CampusShare Local File Download\n\nFilename: ${file.name}\nSize: ${formatBytes(file.size)}\nUploaded By: ${file.uploaded_by}\nUploaded At: ${file.uploaded_at}\n\n[Content transferred over local Wi-Fi without Internet]`;
      const blob = new Blob([sampleText], { type: file.type || 'text/plain' });
      downloadUrl = URL.createObjectURL(blob);
    }

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
  }

  /**
   * Calculate storage and file counts
   */
  async function getStorageStats() {
    const files = await getAllLocalFiles();
    let totalBytes = 0;
    const categoryCounts = {
      all: files.length,
      images: 0,
      videos: 0,
      documents: 0,
      audio: 0,
      archives: 0,
      other: 0,
      'my-uploads': 0
    };

    const currentUserName = localStorage.getItem('cs_user_name') || 'Campus Student';

    files.forEach(f => {
      totalBytes += f.size || 0;
      if (categoryCounts[f.category] !== undefined) {
        categoryCounts[f.category]++;
      } else {
        categoryCounts.other++;
      }
      if (f.is_my_upload || (f.uploaded_by && f.uploaded_by.toLowerCase().includes(currentUserName.toLowerCase()))) {
        categoryCounts['my-uploads']++;
      }
    });

    return {
      totalFiles: files.length,
      totalBytes: totalBytes,
      totalFormatted: formatBytes(totalBytes),
      categoryCounts
    };
  }

  // Initialize DB immediately
  initDB();

  return {
    initDB,
    detectCategory,
    formatBytes,
    formatRelativeDate,
    getCategorySvg,
    getFiles,
    getFileById,
    saveRealUpload,
    deleteFile,
    triggerMockDownload,
    getStorageStats
  };
})();
