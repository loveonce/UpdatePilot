# UpdatePilot IPC API Reference

This document provides the complete API specification for the Inter-Process Communication (IPC) layer connecting the sandboxed Renderer process to the privileged Electron Main process.

---

## 1. Subsystem Architecture

```mermaid
flowchart TD
    subgraph RendererContext["Sandboxed Renderer Process"]
        ReactApp["React UI Components (UpdatePilotApp.tsx, Modals)"]
        GlobalAPI["window.updatePilot (Exposed via contextBridge)"]
        ReactApp --> GlobalAPI
    end

    subgraph PreloadBridge["Context-Isolated Preload (electron/preload.cjs)"]
        GlobalAPI --> PreloadBridgeLayer["contextBridge.exposeInMainWorld('updatePilot', ...)"]
    end

    subgraph IPC_Mechanism["Electron IPC Transport"]
        PreloadBridgeLayer -->|"ipcRenderer.invoke(channel, args)"| IPCMainInvoke["ipcMain.handle(channel)"]
        IPCMainSend["mainWindow.webContents.send(event, payload)"] -->|"ipcRenderer.on(event)"| PreloadBridgeLayer
    end

    subgraph MainModules["Main Process Native Subsystems"]
        IPCMainInvoke --> WinUpdateModule["windows-update.cjs (COM Agent)"]
        IPCMainInvoke --> PkgModule["Native Package Engine (Application Catalog)"]
        IPCMainInvoke --> OemDbModule["oem-driver-db.cjs (OEM CDNs)"]
        IPCMainInvoke --> ToolsFixerModule["tools-fixer.cjs (PnP / Audio / Network)"]
        IPCMainInvoke --> SysInfoModule["system-info.cjs (WMI / CIM Engine)"]
    end
```

---

## 2. Window Management Channels

| Channel | Method | Returns | Description |
| :--- | :--- | :--- | :--- |
| `update-pilot:window-state` | `invoke` | `Promise<{ isMaximized: boolean }>` | Queries whether the window is currently maximized. |
| `update-pilot:minimize-window` | `invoke` | `Promise<void>` | Minimizes the application window to the taskbar. |
| `update-pilot:toggle-maximize-window` | `invoke` | `Promise<boolean>` | Toggles between maximized and restored window states. |
| `update-pilot:close-window` | `invoke` | `Promise<void>` | Closes or minimizes to tray based on user settings. |

---

## 3. Settings & Configuration Channels

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:get-settings` | `invoke` | None | `Promise<AppSettings>` | Retrieves user settings from `settings.json`. |
| `update-pilot:save-settings` | `invoke` | `settings: AppSettings` | `Promise<AppSettings>` | Atomically writes updated settings to disk. |
| `update-pilot:get-last-scan` | `invoke` | None | `Promise<UpgradeScanResult \| null>` | Reads cached results from `last-scan.json`. |

---

## 4. Scan & Installation Channels

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:scan-available-updates` | `invoke` | `categories: ScanCategories, options?: { forceGlobalSync?: boolean }` | `Promise<UpgradeScanResult>` | Runs local-first catalog DB scan, falling back to live global servers and auto-learning new entries without duplicates. |
| `update-pilot:get-catalog-stats` | `invoke` | None | `Promise<CatalogStats>` | Returns total/learned counts, pending upload queue count, live server connection status, and Read/Write permissions. |
| `update-pilot:sync-live-catalog` | `invoke` | None | `Promise<{ success: boolean; online?: boolean; fetched?: any; stats?: CatalogStats; error?: string }>` | Triggers immediate READ sync and queued WRITE flush against the configured Live Catalog Server. |
| `update-pilot:clear-learned-catalog` | `invoke` | None | `Promise<CatalogStats>` | Clears dynamically learned catalog entries while keeping curated defaults. |
| `update-pilot:cancel-scan` | `invoke` | None | `Promise<boolean>` | Cancels any currently executing scan operations. |
| `update-pilot:install-selected` | `invoke` | `updates: AvailableUpgrade[]` | `Promise<InstallResult>` | Dispatches sequential background installation. |
| `update-pilot:cancel-install` | `invoke` | None | `Promise<boolean>` | Requests graceful termination of active installers. |

---

## 5. System Specs & Hardware Diagnostics

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:get-system-specs` | `invoke` | None | `Promise<SystemSpecs>` | Fetches high-level specs for Overview hero. |
| `update-pilot:get-full-system-info` | `invoke` | `forceRefresh?: boolean` | `Promise<FullSystemInfo>` | Fetches detailed 8-tab diagnostic specifications. |
| `update-pilot:export-system-info` | `invoke` | None | `Promise<{ success: boolean; filePath?: string }>` | Exports formatted hardware specs text report. |

---

## 6. Tools & System Hotfix Channels

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:get-tools-overview` | `invoke` | None | `Promise<ToolsOverviewResult>` | Queries real-time hardware error counts. |
| `update-pilot:fix-no-sound` | `invoke` | None | `Promise<FixResult>` | Restarts Windows Audio and AudioEndpointBuilder. |
| `update-pilot:fix-device-error` | `invoke` | None | `Promise<FixResult>` | Scans and restarts failing PnP hardware devices. |
| `update-pilot:clean-invalid-data` | `invoke` | None | `Promise<FixResult>` | Purges disconnected/ghost PnP registry entries. |
| `update-pilot:fix-network` | `invoke` | None | `Promise<FixResult>` | Renews DHCP, flushes DNS, and resets TCP/IP stack. |
| `update-pilot:fix-resolution` | `invoke` | None | `Promise<FixResult>` | Queries GPU controllers and applies native resolution. |
| `update-pilot:fix-game-dlls` | `invoke` | None | `Promise<FixResult>` | Verifies DirectX runtime and VC++ redistributables. |
| `update-pilot:scan-tool-module` | `invoke` | `moduleId: string` | `Promise<ToolScanResult>` | Performs isolated diagnostic scan on a module. |
| `update-pilot:fix-tool-module` | `invoke` | `moduleId: string, items?: any[]` | `Promise<ToolFixResult>` | Executes remediation on targeted hardware items. |

---

## 7. Storage, Backup & Restore Channels

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:backup-drivers` | `invoke` | `destination?: string` | `Promise<BackupResult>` | Exports OEM drivers via DISM to disk archive. |
| `update-pilot:list-driver-backups` | `invoke` | None | `Promise<BackupItem[]>` | Lists available driver backup timestamp archives. |
| `update-pilot:restore-driver-backup` | `invoke` | `folderPath: string` | `Promise<RestoreResult>` | Re-stages backed-up OEM drivers using PnPutil. |
| `update-pilot:create-restore-point` | `invoke` | `description?: string` | `Promise<RestorePointResult>` | Creates native Windows System Restore checkpoint. |
| `update-pilot:list-restore-points` | `invoke` | None | `Promise<RestorePointItem[]>` | Queries native Windows SystemRestore instances. |
| `update-pilot:open-restore-ui` | `invoke` | None | `Promise<void>` | Spawns native Windows System Restore UI (`rstrui.exe`). |
| `update-pilot:open-backup-folder` | `invoke` | None | `Promise<void>` | Opens `%APPDATA%\UpdatePilot\Backups` in Explorer. |

---

## 8. Offline Driver Updater Channels

| Channel | Method | Parameters | Returns | Description |
| :--- | :--- | :--- | :--- | :--- |
| `update-pilot:export-offline-profile` | `invoke` | None | `Promise<{ success: boolean; filePath?: string }>` | Exports local hardware profile to JSON file. |
| `update-pilot:offline-browse-info-file` | `invoke` | None | `Promise<string \| null>` | Prompts user to select offline profile JSON. |
| `update-pilot:offline-download-package` | `invoke` | `profilePath: string, destFolder: string` | `Promise<OfflinePackageResult>` | Downloads verified WHQL driver pack for target PC. |
| `update-pilot:offline-browse-package` | `invoke` | None | `Promise<string \| null>` | Prompts user to select offline driver folder. |

---

## 9. Real-Time Event Streams

| Event Channel | Payload | Description |
| :--- | :--- | :--- |
| `update-pilot:scan-progress` | `{ stage: string, status: string, count?: number }` | Real-time progress updates during scanning. |
| `update-pilot:install-progress` | `{ current: number, total: number, activeUpdate?: string, phase: string }` | Stream of installation status and percentage. |
| `update-pilot:system-specs-updated` | `FullSystemInfo` | Real-time stream of CPU utilization percentages. |
| `update-pilot:navigate-screen` | `screenName: string` | Directs the UI to navigate to a specific screen (e.g., from tray balloon). |
| `update-pilot:open-marketing-modal` | None | Triggers the promotional upgrade modal. |
