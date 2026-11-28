# UpdatePilot Architecture & System Design

This document details the software architecture, process boundaries, security guarantees, execution models, and subsystem designs of UpdatePilot.

---

## 1. High-Level Architecture

UpdatePilot follows Electron's multi-process architecture, separating UI presentation from privileged native operating system interactions:

```mermaid
flowchart TD
    subgraph Renderer["Renderer Process (Chromium Sandbox)"]
        UI["UpdatePilot React App: UpdatePilotApp.tsx"]
        Screens["Screen Router: home | scanning | results | installing | finished | settings | backup | tools | sysinfo"]
        Notifs["Notifications & Routing Drawer"]
        Modals["Zero-Scroll Modals: License | ToolHotfix | Offline | Marketing"]
        ThemeEngine["Cyberpunk Teal Theme Engine"]
        IPCBridge["window.updatePilot Preload Bridge"]
        
        UI --> Screens
        UI --> Notifs
        UI --> Modals
        UI --> ThemeEngine
        Screens --> IPCBridge
        Notifs --> IPCBridge
        Modals --> IPCBridge
    end

    subgraph Preload["Preload Layer (Context Isolated)"]
        Bridge["contextBridge.exposeInMainWorld: preload.cjs"]
        IPCBridge -.-> Bridge
    end

    subgraph Main["Main Process (Node.js & Electron Core)"]
        MainHandler["IPC Controller: main.cjs"]
        WinManager["BrowserWindow Manager"]
        SettingsStore["JSON Storage: settings.json / last-scan.json"]
        BrandSync["White-Label Engine: brand-config.json"]
        
        ScanEngine["Scan & Update Engine: Package Engine & windows-update.cjs"]
        OEMEngine["OEM Multi-Vendor DB Engine: oem-driver-db.cjs"]
        BackupEngine["Backup & Restore Manager: backup-manager.cjs"]
        ToolsEngine["Tools & System Hotfix Suite: tools-fixer.cjs"]
        SysInfoEngine["Hardware Diagnostics: system-info.cjs"]
        Licensing["Licensing & Upgrade Gate: licenseManager"]
        
        Bridge == "IPC Invoke / Send" ==> MainHandler
        MainHandler --> WinManager
        MainHandler --> SettingsStore
        MainHandler --> ScanEngine
        MainHandler --> OEMEngine
        MainHandler --> BackupEngine
        MainHandler --> ToolsEngine
        MainHandler --> SysInfoEngine
        MainHandler --> Licensing
    end

    subgraph OS["Windows OS Subsystems"]
        PkgCLI["Native Application Package Manager CLI"]
        WUCom["Microsoft.Update.Session COM API"]
        OEMCDN["Official OEM Hardware Repositories (HP, Dell, Lenovo, ASUS, Intel, AMD, Realtek)"]
        WHQL["Microsoft WHQL Digital Signature Catalog"]
        PnPManager["PnP Device Hardware & SetupAPI"]
        AudioSrv["Windows Audio Service Architecture (AudioEndpointBuilder, AudioSrv)"]
        NetStack["Winsock Catalog & TCP/IP Network Stack"]
        DISMDriver["DISM Driver Exporter (Export-WindowsDriver)"]
        WmiCim["WMI / CIM Hardware Architecture"]
        
        ScanEngine --> PkgCLI
        ScanEngine --> WUCom
        OEMEngine --> OEMCDN
        OEMEngine --> WHQL
        BackupEngine --> DISMDriver
        ToolsEngine --> PnPManager
        ToolsEngine --> AudioSrv
        ToolsEngine --> NetStack
        SysInfoEngine --> WmiCim
    end
```

---

## 2. Process Separation & Responsibilities

### 2.1. The Renderer Process (`src/`)
* **Framework**: React 19 bootstrapped with Vite 8.
* **Responsibilities**:
  * Rendering the frameless HUD-style user interface in Cyberpunk Cyan/Teal aesthetic.
  * Maintaining UI screen flow:
    * `home`: System Overview with 3 quick-action tiles, hero laptop showcase, real-time protection indicators, and one-click scanner.
    * `scanning`: Interactive circular radar animation with active phase indicators across apps, Windows components, and OEM hardware drivers.
    * `results`: Discovered update tables, category filters (All, Apps, Windows, Drivers), WHQL verification badges, version diffs with ellipsis truncation, and selection toggles.
    * `installing`: Real-time download progress bar, animated status beams, and active package indicator.
    * `finished`: Update summary, success/failure counts, and reboot advisories.
    * `settings`: General, Scan, Drivers, Ignored items, Network proxy, and Scheduler preferences, with verified driver options.
    * `backup`: 3-tab backup suite (Backup Drivers, Create System Restore Point, Rollback Driver Backup).
    * `tools`: Tools & System Hotfix Suite featuring real-time telemetry counters, genuine diagnostics, and zero layout shift.
    * `sysinfo`: Hardware diagnostics viewer with CPU specs, GPU video controllers, network adapters, memory layout, storage volumes, and report export.
  * Interactive Drawers & Modals:
    * `Notifications Drawer`: Universal notification hub where every alert (System Protected, Hardware Issues, Updates Waiting, PRO Deals) routes directly to its target workspace.
    * `LicenseActivationModal`: Zero-scroll modal with 3D laptop graphic, live demo key support, and instant feature unlock.
    * `ToolHotfixModal`: Comprehensive repair dialogue for device cleanup, audio restoration, network renewal, resolution sync, and DLL verification.
    * `OfflineDriverModal`: Two-stage offline profiler allowing hardware manifest export and local installation.

* **Isolation & Sandboxing**:
  * Operates inside a restricted Chromium sandbox (`sandbox: true`).
  * Has **no direct access** to Node.js built-ins (`fs`, `child_process`, `os`, `path`).
  * Can only interact with the system via methods explicitly exposed on `window.updatePilot`.

### 2.2. The Preload Script (`electron/preload.cjs`)
* **Role**: The secure interface boundary between the isolated renderer and the main process.
* **Mechanism**: Uses Electron's `contextBridge.exposeInMainWorld('updatePilot', { ... })`.
* **Guarantees**:
  * Prevents the renderer from directly accessing `ipcRenderer` or sending arbitrary event channels.
  * Only whitelisted methods and event subscription handlers (`onScanProgress`, `onInstallProgress`, `onNavigateScreen`) are made available.
  * Cleanup functions are returned for listener teardown to prevent memory leaks.

### 2.3. The Main Process (`electron/main.cjs`)
* **Runtime**: Full privileged Node.js environment running inside Electron.
* **Responsibilities**:
  * Creating and managing the frameless `BrowserWindow`.
  * Coordinating update scans across the Native Application Package Manager, Windows Update COM, and the Multi-Vendor OEM Driver Catalog.
  * Coordinating hardware hotfix actions in `electron/tools-fixer.cjs`.
  * Querying detailed hardware and system metrics in `electron/system-info.cjs`.
  * Managing driver backups and system restore points in `electron/backup-manager.cjs`.
  * Reading and writing user configuration (`settings.json`) and scan caches (`last-scan.json`).
  * Presenting native OS dialogs (file picker for export/restore, confirmation message boxes).

---

## 3. Communication & Data Flow

```mermaid
sequenceDiagram
    autonumber
    participant UI as Renderer (React UI)
    participant Preload as Preload Bridge (preload.cjs)
    participant Main as Main Process (main.cjs)
    participant OEM as OEM Driver DB (oem-driver-db.cjs)
    participant WU as Windows Update COM
    participant Pkg as Native Package Manager
    participant OS as Windows Kernel & PnP

    UI->>Preload: window.updatePilot.scanAvailableUpdates()
    Preload->>Main: ipcRenderer.invoke('update-pilot:scan-available-updates')
    
    par Scan Application Catalog
        Main->>Pkg: Query installed app versions & manifest updates
        Pkg-->>Main: Discovered software updates
    and Scan Windows Updates & Hardware
        Main->>WU: Query Microsoft.Update.Session (Type = 2)
        WU-->>Main: Discovered OS & WHQL drivers
    and Scan Multi-Vendor OEM Databases
        Main->>OEM: Query hardware IDs against OEM catalog (HP, Dell, Lenovo, ASUS, etc.)
        OEM->>OS: Inspect Win32_BaseBoard & PnP Device IDs
        OS-->>OEM: System manufacturer & device hardware IDs
        OEM-->>Main: Compatible OEM driver upgrades
    end

    Main->>Main: Deduplicate & merge packages with WHQL verification
    Main-->>Preload: Return unified updates array
    Preload-->>UI: Update React state (setScreen('results'))
```

---

## 4. Security & Sandboxing Policies

UpdatePilot follows strict defensive engineering practices:

| Policy | Implementation | Purpose |
| :--- | :--- | :--- |
| **Context Isolation** | `webPreferences.contextIsolation = true` | Ensures preload scripts and website scripts execute in separate contexts to avoid prototype pollution attacks. |
| **Node Integration Disabled** | `webPreferences.nodeIntegration = false` | Completely disables Node.js APIs within the renderer window. |
| **Sandbox Enabled** | `webPreferences.sandbox = true` | Runs the renderer in a Chromium sandbox with OS-level restrictions. |
| **Navigation Hardening** | `setWindowOpenHandler(() => ({ action: 'deny' }))` | Rejects any attempt by the renderer to spawn auxiliary windows or navigate away. |
| **Strict Input Validation** | `validateSettings()`, `validateBackupScan()`, Regex checks | Validates all incoming arguments from IPC calls and backup files before processing. |
| **Command Injection Defense** | Encoded PowerShell buffers & array arguments | Never executes concatenated strings in shell prompts; scripts use base64 encoded command blocks or strict argument arrays. |

---

## 5. Concurrency & Cancellation Model

### 5.1. Scan Cancellation
* Active scans are registered per `senderId` in an `activeScans = new Map<number, AbortController>()`.
* When the user clicks **Stop scan** in the UI, an IPC call invokes `update-pilot:cancel-scan`.
* The `AbortController` triggers an abort signal:
  * In the application package engine, the signal cancels the `execFile` call.
  * In `electron/windows-update.cjs`, an abort event listener terminates the spawned PowerShell child process (`child.kill()`).
* Resources and event listeners are promptly cleaned up in `finally` blocks.

### 5.2. Single-Instance Operations
* **Scans**: An ongoing scan per window is tracked and prevented from concurrent re-triggering.
* **Installs**: `activeInstalls = new Set<number>()` guarantees that only one installation batch can execute per window at any time.
* **Tools Actions**: `toolBusy` lock in the frontend prevents concurrent invocation of multiple hardware repair scripts.
