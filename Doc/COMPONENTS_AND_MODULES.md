# UpdatePilot Components & Module Breakdown

This document provides a comprehensive tour of the codebase, detailing each module, source file, component, and configuration file.

---

## 1. Directory Structure

```
UpdatePilot/
├── .github/
│   └── copilot-instructions.md      # Copilot & agent coding guidelines
├── config/
│   └── brand-config.json            # Single unified config for white-labeling & all URLs
├── electron/                         # Electron Main Process & Native Modules
│   ├── app-updater.cjs              # Dedicated self-updater (manifest / GitHub / CDN)
│   ├── app-urls.cjs                 # External URL manager and browser launcher
│   ├── backup-manager.cjs           # Driver backup (DISM) and restore points manager
│   ├── install-updates.cjs          # Installation logic for Native Package Engine & Windows Update
│   ├── main.cjs                     # Electron entry point, window, IPC & tray controller
│   ├── oem-driver-db.cjs            # Multi-Vendor OEM Driver catalog & hardware matcher
│   ├── preload.cjs                  # Secure context bridge between Main and Renderer
│   ├── promo-toast-preload.cjs      # Secure bridge for Desktop Tray promotional window
│   ├── promo-toast.html             # Sleek dark-mode desktop promotional toast
│   ├── system-info.cjs              # 8-tab hardware diagnostics & report generator
│   ├── toast-preload.cjs            # Secure bridge for update notification toast
│   ├── toast.html                   # Desktop update notification toast window
│   ├── tools-fixer.cjs              # Hardware repair engine (Audio, PnP, Network, GPU, DLLs, Cache)
│   └── windows-update.cjs           # PowerShell COM script for Windows updates & WHQL drivers
├── scripts/
│   ├── after-pack.cjs               # Post-packaging hook pruning unneeded locales
│   ├── build-inno.cjs               # Inno Setup compilation script
│   ├── generate-installer-art.cjs   # Dynamic generation of Inno Setup wizard visuals
│   └── sync-brand.cjs               # Prebuild white-label synchronization hook
├── src/                              # React 19 Frontend (Renderer Process)
│   ├── components/
│   │   ├── BatchUpdateGateModal.tsx # Free edition batch update upgrade gate modal
│   │   ├── CountryFlag.tsx          # SVG country flag renderers for localization
│   │   ├── LanguageDropdown.tsx     # Custom styled multi-language selector
│   │   ├── LicenseActivationModal.tsx# Zero-scroll PRO license activation modal with 3D laptop art
│   │   ├── MarketingModal.tsx       # Feature comparison & checkout promotion modal
│   │   ├── MarketingToast.tsx       # In-app contextual promotional toast
│   │   ├── OfflineDriverModal.tsx   # Offline hardware profile generator & local package installer
│   │   └── ToolHotfixModal.tsx      # Diagnostic & repair dialogue with live PnP inspection
│   ├── i18n/
│   │   └── translations.ts          # Localization dictionaries across 10 languages
│   ├── services/
│   │   └── licenseManager.ts        # Cryptographic license validation & PRO state manager
│   ├── assets/                      # Bundled background waves and laptop mockups
│   ├── brandConfig.ts               # Auto-generated TypeScript branding constants
│   ├── electron.d.ts                # TypeScript interfaces and global window types
│   ├── index.css                    # Global baseline styles & fonts
│   ├── logo.png                     # Window & UI branding icon
│   ├── main.tsx                     # React application entry point
│   ├── UpdatePilotApp.tsx           # Primary application component & state machine
│   └── UpdatePilot.css              # Core styling, themes, animations, & HUD layout
├── installer.iss                     # Inno Setup installer script definition
├── release/
│   └── manifest.json                # Auto-generated release manifest for updates
├── white-label/                      # Complete standalone white-label distribution kit
├── index.html                        # HTML template for Vite
├── package.json                      # Project dependencies, scripts, & build config
├── tsconfig.json                     # TypeScript root configuration
├── vite.config.ts                    # Vite build and dev-server configuration
└── Doc/                              # Project technical documentation
```

---

## 2. Component Hierarchy & Flow

```mermaid
flowchart TD
    App["UpdatePilotApp (Root State Machine)"]
    
    subgraph Navigation["HUD Header & Sidebar Navigation"]
        TopBar["TopBar (Brand, License Pill, Notifications, Window Controls)"]
        Sidebar["Sidebar (Overview, Updates, Backup, Tools, SysInfo, Settings)"]
        NotifDrawer["NotificationsDrawer (Redirects to target screens)"]
    end
    
    subgraph PrimaryScreens["Primary Screen Switcher"]
        ScreenHome["Overview Screen ('home')"]
        ScreenScan["Scanning Radar Screen ('scanning')"]
        ScreenResults["Available Updates Table ('results')"]
        ScreenInstall["Installing Progress Screen ('installing')"]
        ScreenFinish["Update Summary Screen ('finished')"]
        ScreenBackup["Backup & Restore Suite ('backup')"]
        ScreenTools["Tools & Hotfix Suite ('tools')"]
        ScreenSysInfo["System Information ('sysinfo')"]
        ScreenSettings["System Settings Suite ('settings')"]
    end
    
    subgraph Dialogs["Zero-Scroll Modal Ecosystem"]
        LicenseModal["LicenseActivationModal"]
        ToolModal["ToolHotfixModal"]
        OfflineModal["OfflineDriverModal"]
        GateModal["BatchUpdateGateModal"]
        PromoModal["MarketingModal"]
        HelpModal["UserGuideModal"]
    end
    
    App --> TopBar
    App --> Sidebar
    App --> NotifDrawer
    App --> PrimaryScreens
    App --> Dialogs
    
    TopBar -.->|Open Notifications| NotifDrawer
    TopBar -.->|Open License| LicenseModal
    ScreenHome -.->|Scan Now| ScreenScan
    ScreenScan -.->|Scan Complete| ScreenResults
    ScreenResults -.->|Update All| GateModal
    ScreenResults -.->|Install Single| ScreenInstall
    ScreenInstall -.->|Done| ScreenFinish
    ScreenTools -.->|Launch Hotfix| ToolModal
    ScreenTools -.->|Offline Updater| OfflineModal
```

---

## 3. Backend Modules (`electron/`)

### 3.1. `electron/main.cjs`
* **Entry Point**: Configured as `"main"` in `package.json`.
* **Key Functions**:
  * `createWindow()`: Spawns the frameless, dark-mode window with context isolation and sandboxing.
  * IPC handler registration for all subsystems: scans, installs, tools, backups, sysinfo, settings, licensing, and tray notifications.
  * Tray integration with contextual promo toasts and minimized notifications.
  * Desktop notifications with active routing back into the renderer via `update-pilot:navigate-screen`.

### 3.2. `electron/oem-driver-db.cjs`
* **Core Role**: Multi-Vendor OEM Driver catalog & hardware matcher.
* **Capabilities**:
  * Detects system manufacturer via WMI (`Win32_BaseBoard`, `Win32_ComputerSystem`).
  * Cross-references device PnP hardware IDs against manufacturer databases (ASUS, Dell, HP, Lenovo, Toshiba, Acer, MSI, Intel, AMD, Realtek, NVIDIA).
  * Direct downloads from official OEM CDN repositories with strict Microsoft WHQL digital signature validation.

### 3.3. `electron/tools-fixer.cjs`
* **Core Role**: Engine behind the **Tools & System Hotfix Suite**.
* **Exports**:
  * `getToolsOverview()`: Fast aggregate status query for audio services, problem PnP devices, ghost PnP instances, network interfaces, GPU resolution, missing DLLs, and driver cache size.
  * `fixNoSound()`: Recycles Windows Audio services (`AudioEndpointBuilder`, `AudioSrv`) and reinitializes audio endpoints.
  * `fixDeviceError(id)`: Disables and re-enables problem PnP devices (Code 10/28/43).
  * `cleanInvalidDeviceData()`: Purges obsolete phantom device records.
  * `fixNetworkFailure()`: Flushes DNS, resets Winsock catalog, and resets TCP/IP stack.
  * `fixBadResolution()`: Synchronizes GPU controller with optimal native resolution modes.
  * `fixGameDlls()`: Verifies DirectX and Visual C++ 2015–2022 runtimes in `System32`.
  * `cleanDriverCache()`: Purges temporary driver setup staging archives and extraction logs.
  * `exportOfflineProfile(dest)`: Generates structured JSON hardware profile for offline driver updates.

### 3.4. `electron/system-info.cjs`
* **Core Role**: Query engine for the **System Information** screen.
* **Exports**:
  * `getFullSystemInfo(forceRefresh)`: Queries OS, Processor, Memory, Display, Drives, Network, and Audio details via CIM/WMI with in-memory caching.
  * `generateSystemInfoTextReport(info)`: Formats hardware specs into an exportable plain-text document.

### 3.5. `electron/backup-manager.cjs`
* **Core Role**: Driver export and system recovery manager.
* **Exports**:
  * `backupAllDrivers()`: Uses DISM (`Export-WindowsDriver`) to export third-party drivers to disk.
  * `listDriverBackups()`: Reads and enumerates archived driver directories.
  * `createRestorePoint(desc)`: Creates a Windows System Restore point via `Checkpoint-Computer`.
  * `listSystemRestorePoints()`: Queries existing restore points via WMI.
  * `openRestoreUI()`: Launches the native Windows System Restore wizard (`rstrui.exe`).

### 3.6. `electron/preload.cjs`
* **Role**: Exposes the `window.updatePilot` bridge with strict context isolation.
* **Security**: Exposes only whitelisted asynchronous methods and progress listeners.

---

## 4. Frontend Component Breakdown (`src/components/`)

| Component | Responsibility | Zero-Scroll & Design Guarantee |
| :--- | :--- | :--- |
| `ToolHotfixModal.tsx` | 5-phase interactive hardware repair dialogue (Scan $\rightarrow$ Findings Table $\rightarrow$ Progress $\rightarrow$ Complete). | Fixed viewport height, internal custom scrolling on item table, clean action buttons. |
| `LicenseActivationModal.tsx` | PRO feature comparison, 3D laptop graphic, live demo key support, and instant license activation. | Zero scrollbar guarantee (605px height fits completely inside 680px window), Skia-optimized CSS. |
| `OfflineDriverModal.tsx` | 2-step offline updater for generating hardware profiles or importing driver packs. | Tabbed zero-scroll container with file picker integration. |
| `BatchUpdateGateModal.tsx` | Freemium business model gate for 1-click batch updating vs 1-by-1 manual install. | Minimalist dark modal with upgrade triggers. |
| `MarketingModal.tsx` | Full edition comparison matrix highlighting 10x VIP download speeds and automatic restore points. | Zero-scroll feature grid with direct checkout action. |
| `MarketingToast.tsx` | Discrete in-app notification offering limited-time promotional upgrade discounts. | Non-blocking bottom-right slide-in toast. |
| `LanguageDropdown.tsx` | Multi-language dropdown supporting 10 global locales with country flag icons. | Smooth animated dropdown with active checkmark indicators. |
