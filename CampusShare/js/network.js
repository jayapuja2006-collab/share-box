/**
 * CampusShare - Local Network Status & Device Management
 * Tracks Wi-Fi SSID, host IP, port, connected devices, and provides
 * testing controls for disconnected/error states and retry mechanisms.
 */

const CampusNetwork = (function () {
  'use strict';

  const currentHost = (window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') ? window.location.hostname : '192.168.145.83';
  const currentPort = window.location.port || '8080';

  let simulatedState = {
    isServerDown: false,
    isWifiDisconnected: false,
    ssid: localStorage.getItem('cs_network_ssid') || 'Campus_Hostel_5G',
    serverIp: localStorage.getItem('cs_server_ip') || currentHost,
    port: localStorage.getItem('cs_server_port') || currentPort,
    speed: '120 Mbps (Local Wi-Fi)'
  };

  const MOCK_DEVICES = [
    {
      id: 'dev-1',
      name: 'MacBook Pro (Host Server)',
      type: 'laptop',
      ip: '192.168.1.10',
      ping: '1 ms',
      isSelf: true,
      os: 'macOS'
    },
    {
      id: 'dev-2',
      name: "Rohit's iPhone 14 Pro",
      type: 'mobile',
      ip: '192.168.1.14',
      ping: '4 ms',
      isSelf: false,
      os: 'iOS'
    },
    {
      id: 'dev-3',
      name: "Ananya's Galaxy S23",
      type: 'mobile',
      ip: '192.168.1.22',
      ping: '6 ms',
      isSelf: false,
      os: 'Android'
    },
    {
      id: 'dev-4',
      name: 'CS Lab Windows PC #4',
      type: 'desktop',
      ip: '192.168.1.35',
      ping: '2 ms',
      isSelf: false,
      os: 'Windows'
    },
    {
      id: 'dev-5',
      name: 'iPad Air (Study Group)',
      type: 'tablet',
      ip: '192.168.1.41',
      ping: '5 ms',
      isSelf: false,
      os: 'iPadOS'
    }
  ];

  /**
   * Initialize network module
   */
  function init() {
    renderNetworkStatus();
    renderConnectedDevices();
    bindSimulationControls();
  }

  function isSimulatedOffline() {
    return simulatedState.isServerDown || simulatedState.isWifiDisconnected;
  }

  function getMockStatus() {
    if (simulatedState.isWifiDisconnected) {
      return {
        connected: false,
        status: 'disconnected',
        message: 'Wi-Fi connection lost'
      };
    }
    if (simulatedState.isServerDown) {
      return {
        connected: false,
        status: 'server_down',
        message: 'Server unreachable at local IP'
      };
    }
    return {
      connected: true,
      ssid: simulatedState.ssid,
      ip: simulatedState.serverIp,
      port: simulatedState.port,
      speed: simulatedState.speed,
      connected_devices_count: MOCK_DEVICES.length,
      internet_required: false
    };
  }

  function getMockDevices() {
    if (simulatedState.isWifiDisconnected) return [];
    return MOCK_DEVICES;
  }

  /**
   * Render network details on both Dashboard and Network page
   */
  function renderNetworkStatus() {
    const status = getMockStatus();

    // Pulse dots on headers & sidebars
    const pulseDots = document.querySelectorAll('.pulse-dot');
    pulseDots.forEach(dot => {
      dot.className = 'pulse-dot ' + (status.connected ? 'online' : 'offline');
    });

    // Network text in sidebar
    const sidebarIpEl = document.getElementById('sidebar-network-ip');
    if (sidebarIpEl) {
      sidebarIpEl.textContent = status.connected ? `${simulatedState.serverIp}:${simulatedState.port}` : 'Disconnected';
    }

    // Hero banner in dashboard
    const heroIpEl = document.getElementById('hero-ip-address');
    if (heroIpEl) {
      heroIpEl.textContent = `${simulatedState.serverIp}:${simulatedState.port}`;
    }

    // Network page full cards
    const statusPill = document.getElementById('net-status-pill');
    const netSsid = document.getElementById('net-ssid-display');
    const netIp = document.getElementById('net-ip-display');
    const netPort = document.getElementById('net-port-display');
    const netSpeed = document.getElementById('net-speed-display');
    const netDevicesCount = document.getElementById('net-devices-count');
    const netDeviceBadge = document.getElementById('stat-devices-count');

    if (statusPill) {
      if (status.connected) {
        statusPill.textContent = 'Active • Internet Not Required';
        statusPill.className = 'brand-badge';
      } else if (simulatedState.isWifiDisconnected) {
        statusPill.textContent = 'Wi-Fi Disconnected';
        statusPill.className = 'brand-badge';
        statusPill.style.backgroundColor = 'var(--accent-rose-light)';
        statusPill.style.color = 'var(--accent-rose)';
      } else {
        statusPill.textContent = 'Server Unavailable';
        statusPill.className = 'brand-badge';
        statusPill.style.backgroundColor = 'var(--accent-amber-light)';
        statusPill.style.color = 'var(--accent-amber)';
      }
    }

    if (netSsid) netSsid.textContent = simulatedState.ssid;
    if (netIp) netIp.textContent = simulatedState.serverIp;
    if (netPort) netPort.textContent = simulatedState.port;
    if (netSpeed) netSpeed.textContent = status.connected ? simulatedState.speed : '0 Mbps';
    if (netDevicesCount) netDevicesCount.textContent = status.connected ? `${MOCK_DEVICES.length} Devices Online` : '0 Devices';
    if (netDeviceBadge) netDeviceBadge.textContent = status.connected ? MOCK_DEVICES.length : '0';
  }

  /**
   * Render connected device cards
   */
  function renderConnectedDevices() {
    const list = document.getElementById('connected-devices-list');
    if (!list) return;

    if (simulatedState.isWifiDisconnected) {
      list.innerHTML = `
        <div style="text-align: center; padding: 24px; color: var(--text-muted);">
          No devices connected. Reconnect to Wi-Fi.
        </div>
      `;
      return;
    }

    list.innerHTML = MOCK_DEVICES.map(device => `
      <div class="device-item">
        <div class="device-icon-box">
          ${getDeviceIcon(device.type)}
        </div>
        <div class="device-info">
          <div class="device-name">${escapeHtml(device.name)}</div>
          <div class="device-meta">${device.ip} • ${device.os} • ${device.ping}</div>
        </div>
        <span class="device-badge ${device.isSelf ? 'self' : ''}">
          ${device.isSelf ? 'This Device' : 'Connected'}
        </span>
      </div>
    `).join('');
  }

  function getDeviceIcon(type) {
    switch (type) {
      case 'mobile':
        return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
      case 'tablet':
        return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
      case 'desktop':
        return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`;
      case 'laptop':
      default:
        return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="12" rx="2" ry="2"/><line x1="2" y1="20" x2="22" y2="20"/></svg>`;
    }
  }

  /**
   * Bind edge-case simulation buttons
   */
  function bindSimulationControls() {
    const btnToggleServer = document.getElementById('sim-toggle-server');
    const btnToggleWifi = document.getElementById('sim-toggle-wifi');
    const btnResetNet = document.getElementById('sim-reset-net');
    const btnRetryConn = document.getElementById('net-retry-btn');

    if (btnToggleServer) {
      btnToggleServer.addEventListener('click', () => {
        simulatedState.isServerDown = !simulatedState.isServerDown;
        renderNetworkStatus();
        renderConnectedDevices();
        if (simulatedState.isServerDown) {
          CampusApp.showToast('Simulated: Server Unavailable (FastAPI down)', 'error');
        } else {
          CampusApp.showToast('Simulated: Server Connected', 'success');
        }
      });
    }

    if (btnToggleWifi) {
      btnToggleWifi.addEventListener('click', () => {
        simulatedState.isWifiDisconnected = !simulatedState.isWifiDisconnected;
        renderNetworkStatus();
        renderConnectedDevices();
        if (simulatedState.isWifiDisconnected) {
          CampusApp.showToast('Simulated: Wi-Fi Disconnected', 'error');
        } else {
          CampusApp.showToast('Simulated: Reconnected to Campus Wi-Fi', 'success');
        }
      });
    }

    if (btnResetNet) {
      btnResetNet.addEventListener('click', () => {
        simulatedState.isServerDown = false;
        simulatedState.isWifiDisconnected = false;
        renderNetworkStatus();
        renderConnectedDevices();
        CampusApp.showToast('Network restored to normal online state', 'success');
      });
    }

    if (btnRetryConn) {
      btnRetryConn.addEventListener('click', () => {
        btnRetryConn.innerHTML = 'Connecting...';
        setTimeout(() => {
          simulatedState.isServerDown = false;
          simulatedState.isWifiDisconnected = false;
          renderNetworkStatus();
          renderConnectedDevices();
          btnRetryConn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Retry Connection`;
          CampusApp.showToast('Connection verified! Active and ready.', 'success');
        }, 600);
      });
    }
  }

  function updateServerConfig(ip, port, ssid) {
    if (ip) {
      simulatedState.serverIp = ip;
      localStorage.setItem('cs_server_ip', ip);
    }
    if (port) {
      simulatedState.port = port;
      localStorage.setItem('cs_server_port', port);
    }
    if (ssid) {
      simulatedState.ssid = ssid;
      localStorage.setItem('cs_network_ssid', ssid);
    }
    renderNetworkStatus();
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str || '';
    return div.innerHTML;
  }

  return {
    init,
    getMockStatus,
    getMockDevices,
    isSimulatedOffline,
    updateServerConfig,
    renderNetworkStatus
  };
})();
