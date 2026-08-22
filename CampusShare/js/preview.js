/**
 * CampusShare - Preview & Sharing System
 * Media preview modals (Images, Videos, Audio, PDFs, Documents, Archives),
 * local file sharing, offline QR code generation, and Web Share API.
 */

const CampusPreview = (function () {
  'use strict';

  let currentActiveFile = null;

  /**
   * Initialize modal listeners
   */
  function init() {
    // Preview modal close buttons
    const previewCloseBtn = document.getElementById('preview-modal-close');
    const previewModalOverlay = document.getElementById('preview-modal');
    if (previewCloseBtn && previewModalOverlay) {
      previewCloseBtn.addEventListener('click', closePreviewModal);
      previewModalOverlay.addEventListener('click', (e) => {
        if (e.target === previewModalOverlay) closePreviewModal();
      });
    }

    // Share modal close buttons
    const shareCloseBtn = document.getElementById('share-modal-close');
    const shareModalOverlay = document.getElementById('share-modal');
    if (shareCloseBtn && shareModalOverlay) {
      shareCloseBtn.addEventListener('click', closeShareModal);
      shareModalOverlay.addEventListener('click', (e) => {
        if (e.target === shareModalOverlay) closeShareModal();
      });
    }

    // Copy Share Link button
    const copyShareUrlBtn = document.getElementById('copy-share-url-btn');
    const shareUrlInput = document.getElementById('share-url-input');
    if (copyShareUrlBtn && shareUrlInput) {
      copyShareUrlBtn.addEventListener('click', () => {
        shareUrlInput.select();
        navigator.clipboard.writeText(shareUrlInput.value).then(() => {
          CampusApp.showToast('Local file link copied to clipboard!', 'success');
          copyShareUrlBtn.innerHTML = `✓ Copied!`;
          setTimeout(() => {
            copyShareUrlBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy`;
          }, 2000);
        }).catch(() => {
          document.execCommand('copy');
          CampusApp.showToast('Link copied!', 'success');
        });
      });
    }

    // Native Web Share API button
    const nativeShareBtn = document.getElementById('native-share-btn');
    if (nativeShareBtn) {
      if (navigator.share) {
        nativeShareBtn.style.display = 'inline-flex';
        nativeShareBtn.addEventListener('click', async () => {
          if (!currentActiveFile) return;
          try {
            const shareUrl = getFileShareUrl(currentActiveFile.id);
            await navigator.share({
              title: `CampusShare: ${currentActiveFile.name}`,
              text: `Download ${currentActiveFile.name} over campus local Wi-Fi without Internet:`,
              url: shareUrl
            });
          } catch (e) {
            console.log('Share dismissed or failed:', e);
          }
        });
      } else {
        nativeShareBtn.style.display = 'none';
      }
    }

    // Download button inside preview modal
    const previewDownloadBtn = document.getElementById('preview-download-btn');
    if (previewDownloadBtn) {
      previewDownloadBtn.addEventListener('click', () => {
        if (currentActiveFile) {
          CampusAPI.downloadFile(currentActiveFile.id);
          CampusApp.showToast(`Downloading "${currentActiveFile.name}"...`, 'info');
        }
      });
    }

    // Share button inside preview modal
    const previewShareBtn = document.getElementById('preview-share-btn');
    if (previewShareBtn) {
      previewShareBtn.addEventListener('click', () => {
        if (currentActiveFile) {
          closePreviewModal();
          openShareModal(currentActiveFile);
        }
      });
    }

    // Close on Escape key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closePreviewModal();
        closeShareModal();
      }
    });
  }

  /**
   * Opens the rich media preview modal for any file
   */
  async function openPreviewModal(fileId) {
    const file = await CampusFilesStore.getFileById(fileId);
    if (!file) return;

    currentActiveFile = file;

    const modal = document.getElementById('preview-modal');
    const titleEl = document.getElementById('preview-modal-title');
    const bodyEl = document.getElementById('preview-modal-body');
    const metaSizeEl = document.getElementById('preview-file-size');
    const metaDateEl = document.getElementById('preview-file-date');
    const metaUploaderEl = document.getElementById('preview-file-uploader');

    if (!modal || !titleEl || !bodyEl) return;

    titleEl.textContent = file.name;
    if (metaSizeEl) metaSizeEl.textContent = CampusFilesStore.formatBytes(file.size);
    if (metaDateEl) metaDateEl.textContent = CampusFilesStore.formatRelativeDate(file.uploaded_at);
    if (metaUploaderEl) metaUploaderEl.textContent = file.uploaded_by;

    // Generate preview viewer based on type
    bodyEl.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'media-preview-container';

    let mediaUrl = null;
    if (file.blob) {
      mediaUrl = URL.createObjectURL(file.blob);
    } else if (file.preview_url) {
      mediaUrl = file.preview_url;
    }

    if (file.category === 'images') {
      const img = document.createElement('img');
      img.src = mediaUrl || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%234F46E5"/><text x="300" y="200" fill="white" font-size="24" font-family="sans-serif" text-anchor="middle">Campus Photo Preview</text></svg>';
      img.alt = file.name;
      container.appendChild(img);
    } else if (file.category === 'videos') {
      const video = document.createElement('video');
      video.controls = true;
      video.autoplay = true;
      if (mediaUrl) video.src = mediaUrl;
      video.innerHTML = 'Your browser does not support HTML5 video.';
      container.appendChild(video);
    } else if (file.category === 'audio') {
      const audioBox = document.createElement('div');
      audioBox.className = 'audio-preview-box';
      audioBox.innerHTML = `
        <div class="audio-artwork">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </div>
        <div style="font-weight: 700; font-size: 1rem; color: var(--text-primary); text-align: center;">${escapeHtml(file.name)}</div>
        <audio controls ${mediaUrl ? `src="${mediaUrl}"` : ''} style="width: 100%; margin-top: 10px;">Your browser does not support audio playback.</audio>
      `;
      container.appendChild(audioBox);
    } else if (file.category === 'documents') {
      const docBox = document.createElement('div');
      docBox.style.padding = '40px 20px';
      docBox.style.textAlign = 'center';
      docBox.innerHTML = `
        <div style="width: 70px; height: 70px; margin: 0 auto 16px; background: rgba(16, 185, 129, 0.12); color: #10b981; border-radius: 16px; display: flex; align-items: center; justify-content: center;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        </div>
        <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 6px;">${escapeHtml(file.name)}</h3>
        <p style="font-size: 0.85rem; color: var(--text-secondary); max-width: 400px; margin: 0 auto 16px;">
          Document ready for offline reading or download over the campus network.
        </p>
        <button type="button" class="primary-btn" id="open-doc-direct-btn">Download & Open</button>
      `;
      container.appendChild(docBox);
      const openBtn = docBox.querySelector('#open-doc-direct-btn');
      if (openBtn) openBtn.addEventListener('click', () => CampusAPI.downloadFile(file.id));
    } else {
      const genericBox = document.createElement('div');
      genericBox.style.padding = '40px 20px';
      genericBox.style.textAlign = 'center';
      genericBox.innerHTML = `
        <div style="width: 70px; height: 70px; margin: 0 auto 16px; background: rgba(139, 92, 246, 0.12); color: #8b5cf6; border-radius: 16px; display: flex; align-items: center; justify-content: center;">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/></svg>
        </div>
        <h3 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 6px;">${escapeHtml(file.name)}</h3>
        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 16px;">
          ${CampusFilesStore.formatBytes(file.size)} • ${file.type || 'File'}
        </p>
      `;
      container.appendChild(genericBox);
    }

    bodyEl.appendChild(container);
    modal.classList.add('visible');
  }

  function closePreviewModal() {
    const modal = document.getElementById('preview-modal');
    if (modal) modal.classList.remove('visible');
    currentActiveFile = null;
  }

  /**
   * Helper to construct local download/share URL
   */
  function getFileShareUrl(fileId) {
    const currentHost = (window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') ? window.location.hostname : '192.168.145.83';
    const currentPort = window.location.port || '8080';
    const hostIp = localStorage.getItem('cs_server_ip') || currentHost;
    const hostPort = localStorage.getItem('cs_server_port') || currentPort;
    return `http://${hostIp}:${hostPort}/api/files/${fileId}/download`;
  }

  /**
   * Opens the local sharing & QR code modal
   */
  async function openShareModal(fileOrId) {
    let file = fileOrId;
    if (typeof fileOrId === 'string') {
      file = await CampusFilesStore.getFileById(fileOrId);
    }
    if (!file) return;

    currentActiveFile = file;

    const modal = document.getElementById('share-modal');
    const titleEl = document.getElementById('share-modal-title');
    const urlInput = document.getElementById('share-url-input');
    const qrCanvas = document.getElementById('share-qr-canvas');
    const fileNameDisplay = document.getElementById('share-file-name-display');

    if (!modal || !urlInput || !qrCanvas) return;

    if (titleEl) titleEl.textContent = 'Share via Local Wi-Fi';
    if (fileNameDisplay) fileNameDisplay.textContent = file.name;

    const shareUrl = getFileShareUrl(file.id);
    urlInput.value = shareUrl;

    // Render pure offline QR Code onto HTML5 canvas
    if (window.CampusQRCode) {
      CampusQRCode.render(qrCanvas, shareUrl, {
        size: 200,
        darkColor: '#1E1B4B',
        lightColor: '#FFFFFF',
        logoText: 'CS'
      });
    }

    modal.classList.add('visible');
  }

  function closeShareModal() {
    const modal = document.getElementById('share-modal');
    if (modal) modal.classList.remove('visible');
    currentActiveFile = null;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  return {
    init,
    openPreviewModal,
    closePreviewModal,
    openShareModal,
    closeShareModal,
    getFileShareUrl
  };
})();
