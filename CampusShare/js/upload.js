/**
 * CampusShare - Upload System
 * Drag-and-drop zone, file picker, multi-file queue, progress tracking,
 * cancel handlers, and live drawer feedback.
 */

const CampusUpload = (function () {
  'use strict';

  const uploadQueue = new Map(); // id -> { file, controller, status, progress }

  /**
   * Initialize Drag & Drop and File Picker event bindings
   */
  function init() {
    const dropzone = document.getElementById('upload-dropzone');
    const fileInput = document.getElementById('file-picker-input');
    const quickUploadBtn = document.getElementById('quick-upload-btn');
    const mobileUploadBtn = document.getElementById('mobile-upload-btn');

    if (dropzone && fileInput) {
      // Click on dropzone triggers hidden file input
      dropzone.addEventListener('click', () => fileInput.click());

      // File picker input change
      fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          handleFiles(Array.from(e.target.files));
          fileInput.value = ''; // reset
        }
      });

      // Drag & drop events on dropzone
      ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.add('drag-active');
        }, false);
      });

      ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          dropzone.classList.remove('drag-active');
        }, false);
      });

      dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        if (dt && dt.files && dt.files.length > 0) {
          handleFiles(Array.from(dt.files));
        }
      });
    }

    // Global dragover indicator for anywhere on the screen
    window.addEventListener('dragover', (e) => e.preventDefault(), false);
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      // If dropped outside the dropzone, still accept the files!
      if (e.target !== dropzone && !dropzone?.contains(e.target)) {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleFiles(Array.from(e.dataTransfer.files));
        }
      }
    }, false);

    // Quick header button & mobile button
    if (quickUploadBtn && fileInput) {
      quickUploadBtn.addEventListener('click', () => fileInput.click());
    }
    if (mobileUploadBtn && fileInput) {
      mobileUploadBtn.addEventListener('click', () => fileInput.click());
    }

    // Drawer close button
    const drawerCloseBtn = document.getElementById('upload-drawer-close');
    if (drawerCloseBtn) {
      drawerCloseBtn.addEventListener('click', () => {
        const drawer = document.getElementById('upload-drawer');
        if (drawer) drawer.classList.remove('visible');
      });
    }
  }

  /**
   * Process and queue array of files
   */
  function handleFiles(files) {
    if (!files || files.length === 0) return;

    const drawer = document.getElementById('upload-drawer');
    if (drawer) drawer.classList.add('visible');

    files.forEach(file => {
      const uploadId = 'up-' + Math.random().toString(36).substr(2, 9);
      const controller = new AbortController();

      uploadQueue.set(uploadId, {
        id: uploadId,
        file: file,
        controller: controller,
        status: 'uploading',
        progress: 0,
        speed: 0
      });

      renderUploadItem(uploadId, file);
      startFileUpload(uploadId, file, controller);
    });

    CampusApp.showToast(`Starting upload for ${files.length} file(s)...`, 'info');
  }

  /**
   * Render individual progress item in the drawer
   */
  function renderUploadItem(uploadId, file) {
    const list = document.getElementById('upload-drawer-list');
    if (!list) return;

    const itemEl = document.createElement('div');
    itemEl.className = 'upload-item';
    itemEl.id = `upload-item-${uploadId}`;

    itemEl.innerHTML = `
      <div class="upload-item-header">
        <span class="upload-item-name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</span>
        <span class="upload-item-status" id="status-${uploadId}">0%</span>
      </div>
      <div class="progress-bar-track">
        <div class="progress-bar-fill" id="fill-${uploadId}" style="width: 0%;"></div>
      </div>
      <div class="upload-item-footer">
        <span id="speed-${uploadId}">0 KB/s • ${CampusFilesStore.formatBytes(file.size)}</span>
        <button type="button" class="danger-btn" style="padding: 2px 8px; font-size: 0.7rem;" id="cancel-${uploadId}">Cancel</button>
      </div>
    `;

    list.prepend(itemEl);

    // Cancel button click
    const cancelBtn = itemEl.querySelector(`#cancel-${uploadId}`);
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        const item = uploadQueue.get(uploadId);
        if (item && item.controller) {
          item.controller.abort();
          item.status = 'cancelled';
          const fill = document.getElementById(`fill-${uploadId}`);
          const status = document.getElementById(`status-${uploadId}`);
          if (fill) fill.classList.add('error');
          if (status) status.textContent = 'Cancelled';
          cancelBtn.remove();
        }
      });
    }
  }

  /**
   * Execute upload via CampusAPI with progress callbacks
   */
  async function startFileUpload(uploadId, file, controller) {
    const fillEl = document.getElementById(`fill-${uploadId}`);
    const statusEl = document.getElementById(`status-${uploadId}`);
    const speedEl = document.getElementById(`speed-${uploadId}`);
    const cancelBtn = document.getElementById(`cancel-${uploadId}`);

    try {
      await CampusAPI.uploadFile(
        file,
        (percent, speed, loaded, total) => {
          if (fillEl) fillEl.style.width = `${percent}%`;
          if (statusEl) statusEl.textContent = `${percent}%`;
          if (speedEl) {
            const formattedSpeed = CampusFilesStore.formatBytes(speed) + '/s';
            const formattedLoaded = CampusFilesStore.formatBytes(loaded);
            const formattedTotal = CampusFilesStore.formatBytes(total);
            speedEl.textContent = `${formattedSpeed} • ${formattedLoaded} / ${formattedTotal}`;
          }
        },
        controller.signal
      );

      // Upload Successful
      if (fillEl) {
        fillEl.style.width = '100%';
        fillEl.classList.add('success');
      }
      if (statusEl) {
        statusEl.innerHTML = `<span style="color: var(--accent-emerald); font-weight: 700;">✓ Done</span>`;
      }
      if (cancelBtn) cancelBtn.remove();

      CampusApp.showToast(`"${file.name}" uploaded successfully!`, 'success');
      CampusApp.refreshAllData();

    } catch (err) {
      if (err.message === 'Upload cancelled') {
        if (statusEl) statusEl.textContent = 'Cancelled';
      } else {
        console.error('Upload error:', err);
        if (fillEl) fillEl.classList.add('error');
        if (statusEl) {
          statusEl.innerHTML = `<span style="color: var(--accent-rose); font-weight: 700;">Failed</span>`;
        }
        CampusApp.showToast(`Upload failed for "${file.name}"`, 'error');
      }
      if (cancelBtn) cancelBtn.remove();
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return {
    init,
    handleFiles
  };
})();
