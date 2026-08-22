/**
 * CampusShare - API Client Layer
 * Pre-configured for Python FastAPI backend endpoints:
 * - GET    /api/files
 * - GET    /api/files/{id}
 * - POST   /api/files/upload
 * - GET    /api/files/{id}/download
 * - DELETE /api/files/{id}
 * - GET    /api/network/status
 * - GET    /api/network/devices
 * 
 * Includes intelligent mock-mode fallback for 100% offline functionality.
 */

const API_BASE_URL = "http://localhost:8000";

const CampusAPI = (function () {
  'use strict';

  let isBackendOnline = false;
  let hasCheckedBackend = false;
  let customBaseUrl = localStorage.getItem('cs_server_url') || API_BASE_URL;

  /**
   * Probes backend health with a quick timeout.
   */
  async function checkBackendHealth() {
    if (window.CampusNetwork && window.CampusNetwork.isSimulatedOffline()) {
      isBackendOnline = false;
      hasCheckedBackend = true;
      return false;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);
      const res = await fetch(`${customBaseUrl}/api/network/status`, {
        signal: controller.signal,
        headers: { 'Accept': 'application/json' }
      });
      clearTimeout(timeoutId);
      isBackendOnline = res.ok;
    } catch (e) {
      isBackendOnline = false;
    }
    hasCheckedBackend = true;
    return isBackendOnline;
  }

  /**
   * Set custom server URL
   */
  function setBaseUrl(url) {
    customBaseUrl = url.replace(/\/+$/, '');
    localStorage.setItem('cs_server_url', customBaseUrl);
    hasCheckedBackend = false;
  }

  function getBaseUrl() {
    return customBaseUrl;
  }

  function isLiveMode() {
    return isBackendOnline;
  }

  /**
   * GET /api/files - Retrieve file catalog
   */
  async function getFiles(category = 'all', query = '', sort = 'newest') {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      try {
        const params = new URLSearchParams();
        if (category && category !== 'all') params.append('category', category);
        if (query) params.append('q', query);
        if (sort) params.append('sort', sort);

        const res = await fetch(`${customBaseUrl}/api/files?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        console.warn('[CampusAPI] Live API call failed, falling back to local store:', err);
        return CampusFilesStore.getFiles(category, query, sort);
      }
    } else {
      return CampusFilesStore.getFiles(category, query, sort);
    }
  }

  /**
   * GET /api/files/{id} - Get single file details
   */
  async function getFileDetails(id) {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      try {
        const res = await fetch(`${customBaseUrl}/api/files/${id}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        return CampusFilesStore.getFileById(id);
      }
    } else {
      return CampusFilesStore.getFileById(id);
    }
  }

  /**
   * POST /api/files/upload - Upload file(s) with live progress tracking
   * @param {File} file - Browser File object
   * @param {Function} onProgress - (percent, speed, loaded, total) => void
   * @param {AbortSignal} signal - Optional abort signal
   */
  function uploadFile(file, onProgress, signal) {
    return new Promise(async (resolve, reject) => {
      if (!hasCheckedBackend) await checkBackendHealth();

      const uploaderName = localStorage.getItem('cs_user_name') || 'Campus Student';

      if (isBackendOnline) {
        const xhr = new XMLHttpRequest();
        const startTime = Date.now();

        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable && onProgress) {
            const percent = Math.round((e.loaded / e.total) * 100);
            const elapsed = (Date.now() - startTime) / 1000;
            const speed = elapsed > 0 ? (e.loaded / elapsed) : 0;
            onProgress(percent, speed, e.loaded, e.total);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              resolve(JSON.parse(xhr.responseText));
            } catch (e) {
              resolve({ success: true, message: 'Upload complete' });
            }
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
        xhr.addEventListener('abort', () => reject(new Error('Upload cancelled')));

        if (signal) {
          signal.addEventListener('abort', () => xhr.abort());
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('uploaded_by', uploaderName);

        xhr.open('POST', `${customBaseUrl}/api/files/upload`);
        xhr.send(formData);
      } else {
        // Standalone offline mock simulation with real IndexedDB persistence!
        const totalSize = file.size;
        let loaded = 0;
        const chunkSize = Math.max(1024 * 64, Math.floor(totalSize / 20));
        const intervalTime = 60;
        const startTime = Date.now();

        const timer = setInterval(async () => {
          if (signal && signal.aborted) {
            clearInterval(timer);
            reject(new Error('Upload cancelled'));
            return;
          }

          loaded = Math.min(loaded + chunkSize, totalSize);
          const percent = Math.round((loaded / totalSize) * 100);
          const elapsed = (Date.now() - startTime) / 1000;
          const speed = elapsed > 0 ? (loaded / elapsed) : 2.5 * 1024 * 1024;

          if (onProgress) onProgress(percent, speed, loaded, totalSize);

          if (loaded >= totalSize) {
            clearInterval(timer);
            try {
              const savedRecord = await CampusFilesStore.saveRealUpload(file, uploaderName);
              resolve(savedRecord);
            } catch (err) {
              reject(err);
            }
          }
        }, intervalTime);
      }
    });
  }

  /**
   * GET /api/files/{id}/download - Download file
   */
  async function downloadFile(id) {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      window.location.href = `${customBaseUrl}/api/files/${id}/download`;
    } else {
      CampusFilesStore.triggerMockDownload(id);
    }
  }

  /**
   * DELETE /api/files/{id} - Delete file
   */
  async function deleteFile(id) {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      try {
        const res = await fetch(`${customBaseUrl}/api/files/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        return CampusFilesStore.deleteFile(id);
      }
    } else {
      return CampusFilesStore.deleteFile(id);
    }
  }

  /**
   * GET /api/network/status - Get network info
   */
  async function getNetworkStatus() {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      try {
        const res = await fetch(`${customBaseUrl}/api/network/status`);
        if (res.ok) return await res.json();
      } catch (err) {}
    }
    return CampusNetwork.getMockStatus();
  }

  /**
   * GET /api/network/devices - Get connected devices list
   */
  async function getConnectedDevices() {
    if (!hasCheckedBackend) await checkBackendHealth();

    if (isBackendOnline) {
      try {
        const res = await fetch(`${customBaseUrl}/api/network/devices`);
        if (res.ok) return await res.json();
      } catch (err) {}
    }
    return CampusNetwork.getMockDevices();
  }

  return {
    checkBackendHealth,
    setBaseUrl,
    getBaseUrl,
    isLiveMode,
    getFiles,
    getFileDetails,
    uploadFile,
    downloadFile,
    deleteFile,
    getNetworkStatus,
    getConnectedDevices
  };
})();
