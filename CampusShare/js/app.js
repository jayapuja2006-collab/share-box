/**
 * CampusShare - Main Application Controller
 * Handles SPA navigation, theme switching, search/filter binding,
 * file grid/table rendering, settings, and toast notifications.
 */

const CampusApp = (function () {
  'use strict';

  let currentView = 'dashboard';
  let currentCategory = 'all';
  let currentSearchQuery = '';
  let currentSort = 'newest';
  let currentViewMode = 'grid'; // 'grid' | 'list'

  /**
   * Application Bootstrapper
   */
  async function init() {
    initTheme();
    bindNavigation();
    bindSearchAndFilters();
    bindSettings();
    bindHeaderActions();

    // Initialize submodules
    CampusUpload.init();
    CampusPreview.init();
    CampusNetwork.init();

    // Load initial data
    await refreshAllData();

    // Check backend connection in background
    CampusAPI.checkBackendHealth().then((isLive) => {
      if (isLive) {
        showToast('Connected to live Python FastAPI backend!', 'success');
      } else {
        console.log('[CampusShare] Running in offline standalone mock mode (Ready for FastAPI)');
      }
    });
  }

  /**
   * Theme Management (Light / Dark / Auto)
   */
  function initTheme() {
    const savedTheme = localStorage.getItem('cs_theme') || 'dark';
    setTheme(savedTheme);

    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        setTheme(next);
      });
    }

    // Theme pills in settings
    const themePills = document.querySelectorAll('.theme-pill');
    themePills.forEach(pill => {
      pill.addEventListener('click', () => {
        const theme = pill.getAttribute('data-theme-val');
        setTheme(theme);
      });
    });
  }

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cs_theme', theme);

    // Update icons and setting active pills
    const themePills = document.querySelectorAll('.theme-pill');
    themePills.forEach(pill => {
      if (pill.getAttribute('data-theme-val') === theme) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) {
      if (theme === 'light') {
        themeToggleBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
        themeToggleBtn.title = 'Switch to Dark Mode';
      } else {
        themeToggleBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`;
        themeToggleBtn.title = 'Switch to Light Mode';
      }
    }
  }

  /**
   * SPA Navigation & View Routing
   */
  function bindNavigation() {
    // Desktop sidebar nav links
    const sidebarNavItems = document.querySelectorAll('.sidebar-nav .nav-item');
    sidebarNavItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = item.getAttribute('data-view');
        const targetCategory = item.getAttribute('data-category');
        navigateTo(targetView, targetCategory);
        closeMobileSidebar();
      });
    });

    // Mobile bottom nav buttons
    const mobileNavBtns = document.querySelectorAll('.mobile-nav-btn[data-view]');
    mobileNavBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetView = btn.getAttribute('data-view');
        const targetCategory = btn.getAttribute('data-category') || 'all';
        navigateTo(targetView, targetCategory);
      });
    });

    // Category Grid tiles on dashboard
    const categoryCards = document.querySelectorAll('.category-card');
    categoryCards.forEach(card => {
      card.addEventListener('click', () => {
        const cat = card.getAttribute('data-cat');
        navigateTo('all-files', cat);
      });
    });

    // View All links on dashboard
    const viewAllFilesLink = document.getElementById('view-all-files-link');
    if (viewAllFilesLink) {
      viewAllFilesLink.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo('all-files', 'all');
      });
    }

    // Sidebar Network Card click
    const sidebarNetCard = document.getElementById('sidebar-network-card');
    if (sidebarNetCard) {
      sidebarNetCard.addEventListener('click', () => navigateTo('network'));
    }

    // Header Network Badge click
    const headerNetBadge = document.getElementById('header-network-badge');
    if (headerNetBadge) {
      headerNetBadge.addEventListener('click', () => navigateTo('network'));
    }

    // Mobile hamburger button
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    if (mobileMenuBtn && sidebar) {
      mobileMenuBtn.addEventListener('click', () => {
        sidebar.classList.toggle('mobile-open');
      });
    }

    // Hero QR Button
    const heroQrBtn = document.getElementById('hero-qr-btn');
    if (heroQrBtn) {
      heroQrBtn.addEventListener('click', () => {
        // Open share modal with campus network link
        CampusPreview.openShareModal({
          id: 'campus-share-root',
          name: 'CampusShare Portal Root'
        });
      });
    }

    // Hero Copy Button
    const heroCopyBtn = document.getElementById('hero-copy-ip-btn');
    if (heroCopyBtn) {
      heroCopyBtn.addEventListener('click', () => {
        const ip = document.getElementById('hero-ip-address')?.textContent || '192.168.1.10:8000';
        navigator.clipboard.writeText(`http://${ip}`).then(() => {
          showToast('Server IP copied to clipboard!', 'success');
        });
      });
    }
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) sidebar.classList.remove('mobile-open');
  }

  /**
   * Switch between pages/views smoothly
   */
  function navigateTo(viewName, category = 'all') {
    currentView = viewName;
    currentCategory = category || 'all';

    // Update page view containers
    const pages = document.querySelectorAll('.page-view');
    pages.forEach(p => p.classList.remove('active'));

    const targetPage = document.getElementById(`view-${viewName}`);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    // Update Desktop Nav Active States
    const sidebarNavItems = document.querySelectorAll('.sidebar-nav .nav-item');
    sidebarNavItems.forEach(item => {
      const v = item.getAttribute('data-view');
      const c = item.getAttribute('data-category');
      if (v === viewName && (!c || c === category)) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Update Mobile Nav Active States
    const mobileNavBtns = document.querySelectorAll('.mobile-nav-btn[data-view]');
    mobileNavBtns.forEach(btn => {
      const v = btn.getAttribute('data-view');
      if (v === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update Category Filter Tabs on Files View
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      if (tab.getAttribute('data-category') === currentCategory) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    });

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Refresh content if switching to files or dashboard
    if (viewName === 'all-files' || viewName === 'dashboard') {
      renderFilesList();
    }
  }

  /**
   * Search and Filter Controls
   */
  function bindSearchAndFilters() {
    const searchInput = document.getElementById('global-search-input');
    const clearSearchBtn = document.getElementById('search-clear-btn');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        currentSearchQuery = e.target.value;
        if (currentSearchQuery.length > 0) {
          clearSearchBtn?.classList.add('visible');
        } else {
          clearSearchBtn?.classList.remove('visible');
        }

        // If user is on dashboard and starts searching, jump to all files!
        if (currentView === 'dashboard' && currentSearchQuery.trim()) {
          navigateTo('all-files', 'all');
        }

        renderFilesList();
      });
    }

    if (clearSearchBtn && searchInput) {
      clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        currentSearchQuery = '';
        clearSearchBtn.classList.remove('visible');
        renderFilesList();
      });
    }

    // Category Tabs in file manager
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentCategory = tab.getAttribute('data-category') || 'all';
        renderFilesList();
      });
    });

    // Sort Dropdown
    const sortSelect = document.getElementById('files-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderFilesList();
      });
    }

    // Grid vs List Mode Toggle
    const btnGrid = document.getElementById('view-mode-grid-btn');
    const btnList = document.getElementById('view-mode-list-btn');

    if (btnGrid && btnList) {
      btnGrid.addEventListener('click', () => {
        currentViewMode = 'grid';
        btnGrid.classList.add('active');
        btnList.classList.remove('active');
        renderFilesList();
      });

      btnList.addEventListener('click', () => {
        currentViewMode = 'list';
        btnList.classList.add('active');
        btnGrid.classList.remove('active');
        renderFilesList();
      });
    }
  }

  /**
   * Render Files on Dashboard and File Manager
   */
  async function renderFilesList() {
    const files = await CampusAPI.getFiles(currentCategory, currentSearchQuery, currentSort);

    // Render Recent Files on Dashboard (top 6 files)
    const dashboardRecentContainer = document.getElementById('dashboard-recent-grid');
    if (dashboardRecentContainer) {
      const recentFiles = files.slice(0, 6);
      if (recentFiles.length === 0) {
        dashboardRecentContainer.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <div class="empty-state-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="9" x2="15" y2="15"/><line x1="15" y1="9" x2="9" y2="15"/></svg>
            </div>
            <div class="empty-state-title">No files shared yet</div>
            <div class="empty-state-desc">Drag and drop files above to share instantly with everyone on this Wi-Fi.</div>
          </div>
        `;
      } else {
        dashboardRecentContainer.innerHTML = recentFiles.map(file => renderFileCardHtml(file)).join('');
        attachFileActionListeners(dashboardRecentContainer);
      }
    }

    // Render File Manager Container
    const filesManagerContainer = document.getElementById('files-manager-container');
    if (filesManagerContainer) {
      if (files.length === 0) {
        filesManagerContainer.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </div>
            <div class="empty-state-title">No matching files found</div>
            <div class="empty-state-desc">${currentSearchQuery ? `No results for "${escapeHtml(currentSearchQuery)}"` : 'Upload your first file to get started.'}</div>
          </div>
        `;
      } else if (currentViewMode === 'grid') {
        filesManagerContainer.innerHTML = `
          <div class="files-grid-container">
            ${files.map(file => renderFileCardHtml(file)).join('')}
          </div>
        `;
        attachFileActionListeners(filesManagerContainer);
      } else {
        // Table list mode
        filesManagerContainer.innerHTML = `
          <div class="files-table-wrapper">
            <table class="files-table">
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Category</th>
                  <th>Size</th>
                  <th>Uploaded By</th>
                  <th>Date</th>
                  <th style="text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${files.map(file => renderFileTableRowHtml(file)).join('')}
              </tbody>
            </table>
          </div>
        `;
        attachFileActionListeners(filesManagerContainer);
      }
    }
  }

  /**
   * HTML Template for File Card (Grid)
   */
  function renderFileCardHtml(file) {
    const iconSvg = CampusFilesStore.getCategorySvg(file.category);
    const sizeStr = CampusFilesStore.formatBytes(file.size);
    const dateStr = CampusFilesStore.formatRelativeDate(file.uploaded_at);
    const ext = file.name.split('.').pop().toUpperCase();

    let previewContent = '';
    if (file.category === 'images' && (file.preview_url || file.blob)) {
      const src = file.blob ? URL.createObjectURL(file.blob) : file.preview_url;
      previewContent = `<img src="${src}" alt="${escapeHtml(file.name)}" loading="lazy">`;
    } else {
      previewContent = `<div class="category-icon ${file.category}">${iconSvg}</div>`;
    }

    return `
      <div class="file-card" data-id="${file.id}">
        <div class="file-card-preview action-preview" data-id="${file.id}">
          <span class="preview-badge-type">${ext}</span>
          ${previewContent}
        </div>
        <div class="file-card-meta">
          <div class="file-card-name action-preview" data-id="${file.id}" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</div>
          <div class="file-card-details">
            <span>${sizeStr}</span>
            <span>${dateStr}</span>
          </div>
          <div class="file-card-uploader">
            <div class="uploader-avatar">${escapeHtml(file.uploaded_by.charAt(0).toUpperCase())}</div>
            <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(file.uploaded_by)}</span>
          </div>
        </div>
        <div class="file-card-actions">
          <button type="button" class="card-action-btn primary action-download" data-id="${file.id}" title="Download">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download
          </button>
          <button type="button" class="card-action-btn icon-only action-share" data-id="${file.id}" title="Share / QR">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </button>
          <button type="button" class="card-action-btn icon-only danger action-delete" data-id="${file.id}" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * HTML Template for File Table Row (List)
   */
  function renderFileTableRowHtml(file) {
    const iconSvg = CampusFilesStore.getCategorySvg(file.category);
    const sizeStr = CampusFilesStore.formatBytes(file.size);
    const dateStr = CampusFilesStore.formatRelativeDate(file.uploaded_at);

    return `
      <tr data-id="${file.id}">
        <td>
          <div class="table-file-cell">
            <div class="table-file-icon category-icon ${file.category}">
              ${iconSvg}
            </div>
            <div class="table-file-title action-preview" data-id="${file.id}">
              ${escapeHtml(file.name)}
            </div>
          </div>
        </td>
        <td><span class="format-pill" style="text-transform: capitalize;">${file.category}</span></td>
        <td style="font-family: var(--font-mono); font-size: 0.82rem;">${sizeStr}</td>
        <td>${escapeHtml(file.uploaded_by)}</td>
        <td style="color: var(--text-muted);">${dateStr}</td>
        <td style="text-align: right;">
          <div class="table-file-actions" style="justify-content: flex-end;">
            <button type="button" class="card-action-btn primary action-download" data-id="${file.id}">Download</button>
            <button type="button" class="card-action-btn icon-only action-preview" data-id="${file.id}" title="Preview">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            <button type="button" class="card-action-btn icon-only action-share" data-id="${file.id}" title="Share / QR">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
            </button>
            <button type="button" class="card-action-btn icon-only danger action-delete" data-id="${file.id}" title="Delete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
  }

  /**
   * Bind event listeners to dynamic file action buttons
   */
  function attachFileActionListeners(parentContainer) {
    // Preview
    parentContainer.querySelectorAll('.action-preview').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-id');
        CampusPreview.openPreviewModal(id);
      });
    });

    // Download
    parentContainer.querySelectorAll('.action-download').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-id');
        CampusAPI.downloadFile(id);
        showToast('Download started', 'info');
      });
    });

    // Share
    parentContainer.querySelectorAll('.action-share').forEach(el => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-id');
        CampusPreview.openShareModal(id);
      });
    });

    // Delete
    parentContainer.querySelectorAll('.action-delete').forEach(el => {
      el.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = el.getAttribute('data-id');
        if (confirm('Are you sure you want to remove this file from CampusShare?')) {
          await CampusAPI.deleteFile(id);
          showToast('File removed successfully', 'success');
          refreshAllData();
        }
      });
    });
  }

  /**
   * Settings Form & Controls
   */
  function bindSettings() {
    const nameInput = document.getElementById('settings-display-name');
    const ipInput = document.getElementById('settings-server-ip');
    const portInput = document.getElementById('settings-server-port');
    const ssidInput = document.getElementById('settings-wifi-ssid');
    const saveSettingsBtn = document.getElementById('save-settings-btn');
    const clearStorageBtn = document.getElementById('clear-storage-btn');

    if (nameInput) nameInput.value = localStorage.getItem('cs_user_name') || 'Campus Student';
    if (ipInput) ipInput.value = localStorage.getItem('cs_server_ip') || '192.168.1.10';
    if (portInput) portInput.value = localStorage.getItem('cs_server_port') || '8000';
    if (ssidInput) ssidInput.value = localStorage.getItem('cs_network_ssid') || 'Campus_Hostel_5G';

    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener('click', () => {
        if (nameInput) localStorage.setItem('cs_user_name', nameInput.value.trim());
        if (ipInput && portInput && ssidInput) {
          CampusNetwork.updateServerConfig(ipInput.value.trim(), portInput.value.trim(), ssidInput.value.trim());
          CampusAPI.setBaseUrl(`http://${ipInput.value.trim()}:${portInput.value.trim()}`);
        }
        showToast('Settings updated successfully!', 'success');
        refreshAllData();
      });
    }

    if (clearStorageBtn) {
      clearStorageBtn.addEventListener('click', () => {
        if (confirm('Clear all uploaded files and restore factory demo data?')) {
          localStorage.removeItem('cs_deleted_seed_ids');
          if (window.indexedDB) {
            indexedDB.deleteDatabase('CampusShareDB');
          }
          showToast('Storage reset to default seed state', 'info');
          setTimeout(() => window.location.reload(), 800);
        }
      });
    }
  }

  function bindHeaderActions() {
    // Refresh button
    const refreshBtn = document.getElementById('app-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        refreshBtn.style.transform = 'rotate(180deg)';
        await refreshAllData();
        setTimeout(() => { refreshBtn.style.transform = ''; }, 300);
        showToast('Files and network status updated', 'info');
      });
    }
  }

  /**
   * Refreshes stats, badge counts, and file lists
   */
  async function refreshAllData() {
    const stats = await CampusFilesStore.getStorageStats();

    // Update Dashboard Stat Cards
    const totalFilesVal = document.getElementById('stat-total-files');
    const storageUsedVal = document.getElementById('stat-storage-used');
    if (totalFilesVal) totalFilesVal.textContent = stats.totalFiles;
    if (storageUsedVal) storageUsedVal.textContent = stats.totalFormatted;

    // Update Sidebar Badges
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => {
      const cat = item.getAttribute('data-category');
      const countEl = item.querySelector('.nav-count');
      if (countEl && cat && stats.categoryCounts[cat] !== undefined) {
        countEl.textContent = stats.categoryCounts[cat];
      }
    });

    // Update Category Tiles on Dashboard
    document.querySelectorAll('.category-card').forEach(card => {
      const cat = card.getAttribute('data-cat');
      const countEl = card.querySelector('.category-count');
      if (countEl && cat && stats.categoryCounts[cat] !== undefined) {
        const count = stats.categoryCounts[cat];
        countEl.textContent = `${count} ${count === 1 ? 'file' : 'files'}`;
      }
    });

    // Re-render active view
    await renderFilesList();
    CampusNetwork.renderNetworkStatus();
  }

  /**
   * Display modern toast alerts
   */
  function showToast(message, type = 'info', duration = 3200) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '';
    switch (type) {
      case 'success':
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
        break;
      case 'error':
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
        break;
      case 'warning':
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
        break;
      default:
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
    }

    toast.innerHTML = `
      ${icon}
      <span style="flex: 1;">${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  // Auto-init on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    init,
    navigateTo,
    showToast,
    refreshAllData
  };
})();
