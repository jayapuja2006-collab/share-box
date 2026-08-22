# CampusShare 📡
> **"Share files. No Internet required."**

CampusShare is a high-performance, Internet-independent local file-sharing web platform built for college campuses, hostels, labs, and hackathons.

Students connect their phones, laptops, or tablets to the same Wi-Fi router or mobile hotspot. One computer runs the Python backend, and anyone on the local network can open the server's IP in their standard web browser (e.g. `http://192.168.1.10:8000`) to upload, download, search, and preview files without consuming mobile data or installing any apps.

---

## 🚀 Key Features

- **100% Offline & Zero Dependencies**: Built strictly with semantic **HTML5**, **CSS3**, and **Vanilla JavaScript**. No frameworks, no external CDNs, and zero cloud services.
- **Dual Operation Modes**:
  - **Standalone Mock Mode**: Automatically works out of the box with `IndexedDB` persistence, realistic campus demo files, live uploads, and instant media previews without requiring a backend server.
  - **Live FastAPI Mode**: Auto-detects and connects to a Python FastAPI backend at `http://localhost:8000` or custom local IP.
- **Multi-File Upload System**: Drag-and-drop dropzone, live upload progress bars, transfer speeds, and cancelable queues.
- **Rich Media Previews**: In-browser preview modals for images, HTML5 video player, audio playback, PDF documents, and archives.
- **Local Sharing & Offline QR Code**: Pure vanilla JavaScript canvas QR code generator for instant phone camera scanning + one-click link copying.
- **Local Network Dashboard**: Real-time server IP display, Wi-Fi SSID status, connected peer device counter, ping metrics, and error state simulation.
- **Mobile-First & Desktop UI**: Sleek desktop sidebar layout and mobile bottom navigation with dark and light mode themes.

---

## 📁 Project Structure

```
CampusShare/
│
├── index.html                  # Semantic single-page HTML5 structure
│
├── css/
│   ├── style.css               # Core design tokens, CSS variables, light/dark themes, components
│   └── responsive.css          # Mobile-first navigation, bottom sheet modals, breakpoints
│
├── js/
│   ├── app.js                  # Master application orchestrator, SPA routing, theme & state management
│   ├── api.js                  # FastAPI API client with automatic offline mock fallback
│   ├── files.js                # File categories, metadata formatting, and IndexedDB local store
│   ├── upload.js               # Multi-file drag-and-drop, upload queue, and progress tracking
│   ├── preview.js              # Media preview viewers (Images, Video, Audio, Docs) and Share modal
│   ├── network.js              # Local network card, connected devices list, and simulation controls
│   └── qrcode.js               # Self-contained, pure vanilla JS QR-Code generator (zero CDN)
│
└── assets/
    └── icons/                  # Local SVG icons and vector assets
```

---

## 💻 How to Run

### Option 1: Open Directly in Browser
Simply double-click or open `CampusShare/index.html` in Chrome, Safari, Firefox, or Edge.

### Option 2: Local HTTP Server (Python)
From the project folder, run:
```bash
python3 -m http.server 8000
```
Then visit `http://localhost:8000/CampusShare/` or `http://<your-local-ip>:8000/` from any phone or laptop connected to your Wi-Fi or hotspot.

---

## 🐍 Connecting to Python FastAPI Backend

`api.js` is structured and ready for the following FastAPI REST endpoints:

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/files` | Get list of shared files (supports `?category=`, `?q=`, `?sort=`) |
| `GET` | `/api/files/{id}` | Get metadata for a specific file |
| `POST` | `/api/files/upload` | Upload a new file (`multipart/form-data`) |
| `GET` | `/api/files/{id}/download` | Stream / download file |
| `DELETE` | `/api/files/{id}` | Remove a file |
| `GET` | `/api/network/status` | Get network health and IP details |
| `GET` | `/api/network/devices` | Get list of connected peers |

When your FastAPI server is started at `http://localhost:8000` with CORS enabled, `CampusShare` will automatically switch from local mock storage to live API calls!
