# UpdatePilot Storage, Backup & Restore

This document covers local data persistence, file security, atomic write patterns, in-memory caching mechanisms, DISM driver archiving, and Windows System Restore integration.

---

## 1. Subsystem Architecture

```mermaid
flowchart TD
    subgraph UI_Triggers["User & Automated Triggers"]
        ManualBackup["User Clicks 'Backup Drivers'"]
        ManualRestorePoint["User Clicks 'Create Restore Point'"]
        AutoPreUpdate["Pre-Update Safety Trigger (Settings Check)"]
        RestoreAction["User Selects 'Restore Driver Backup'"]
    end

    subgraph BackupEngine["Backup & Checkpoint Subsystem"]
        ManualBackup --> DISM_Export["DISM Engine (Export-WindowsDriver)"]
        AutoPreUpdate -->|"If autoBackup Enabled"| DISM_Export
        
        ManualRestorePoint --> SysRestore["System Restore Engine (Checkpoint-Computer)"]
        AutoPreUpdate -->|"If autoRestorePoint Enabled"| SysRestore
        
        DISM_Export --> ArchiveFolder["%APPDATA%/UpdatePilot/Backups/Drivers/<timestamp>/"]
        SysRestore --> WinCheckpoint["Native Windows Volume Shadow Copy"]
    end

    subgraph RollbackEngine["Rollback & Restoration"]
        RestoreAction --> EnumerateBackups["Enumerate Backups (%APPDATA%/UpdatePilot/Backups)"]
        EnumerateBackups --> InspectInf["Inspect Extracted OEM INF & SYS Files"]
        InspectInf --> NativePnPInstall["pnputil.exe /add-driver *.inf /install"]
        InspectInf --> NativeSysRestoreUI["Launch Native System Restore Wizard (rstrui.exe)"]
    end
```

---

## 2. Storage Locations & Architecture

UpdatePilot stores configuration and cached data within the standard Windows application data directory (`app.getPath('userData')`):

* **Windows Location**: `%APPDATA%\UpdatePilot`
* **File Hierarchy**:
```
%APPDATA%/UpdatePilot/
├── settings.json       # User preferences (Theme, Accent Color, Language, Toggles, Ignored items)
├── last-scan.json      # Snapshot of latest scan results & metadata
└── Backups/
    └── Drivers/        # DISM-exported driver archives partitioned by timestamp
        └── DriverBackup_20261119_180000/
            ├── netwtw08.inf
            ├── netwtw08.sys
            └── netwtw08.cat
```

---

## 3. File Schemas & Defaults

### 3.1. `settings.json`
```json
{
  "theme": "cyan",
  "accentColor": "#2dd4bf",
  "language": "en",
  "minimizeToTray": false,
  "skipUac": false,
  "reduceMotion": false,
  "scanCategories": {
    "apps": true,
    "windows": true,
    "drivers": true
  },
  "driverSettings": {
    "whqlOnly": true,
    "autoRestorePoint": true,
    "autoBackup": true,
    "autoDeletePackages": true,
    "accelerateDownload": true
  },
  "ignoredItems": [
    {
      "id": "Oracle.JDK.21",
      "name": "Java SE Development Kit 21",
      "version": "21.0.5",
      "category": "apps",
      "dateAdded": "2026-11-19T10:00:00.000Z"
    }
  ]
}
```

### 3.2. `last-scan.json`
```json
{
  "scannedAt": "2026-11-19T18:00:00.000Z",
  "installable": true,
  "warnings": [],
  "scannedCategories": {
    "apps": true,
    "windows": true,
    "drivers": true
  },
  "updates": [
    {
      "key": "Git.Git|2.47.0|2.48.1",
      "id": "Git.Git",
      "name": "Git",
      "category": "apps",
      "details": "Software update",
      "installedVersion": "2.47.0",
      "availableVersion": "2.48.1",
      "icon": "data:image/png;base64,..."
    }
  ]
}
```

---

## 4. Atomic Write Pattern

All critical configuration and cache files employ the **Write-to-Temp-and-Rename** pattern to eliminate file corruption during unexpected power losses or process terminations:

```javascript
async function writeJsonFile(filePath, data) {
  const temporaryPath = `${filePath}.tmp`
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(temporaryPath, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(temporaryPath, filePath)
}
```

---

## 5. Driver Backups & DISM Engine

The driver backup subsystem utilizes the Windows Deployment Image Servicing and Management (DISM) tool via PowerShell:

```powershell
Export-WindowsDriver -Online -Destination $backupFolder
```

* **Safety Filter**: Only exports third-party OEM drivers (`oem*.inf`), ignoring built-in core Windows inbox drivers.
* **Storage Partitioning**: Output is grouped into a timestamped directory containing all necessary `.inf`, `.sys`, and `.cat` files.
* **Restoration**: Users can inspect driver folders directly or restore via Device Manager / DISM / PnPutil.

---

## 6. Windows System Restore Integration

UpdatePilot interfaces with the native Windows System Restore infrastructure:
* **Creation**: Invokes `Checkpoint-Computer -Description $desc -RestorePointType "MODIFY_SETTINGS"`.
* **Enumeration**: Queries existing restore points via `Get-CimInstance -Namespace root/default -ClassName SystemRestore`.
* **Wizard Launch**: Spawns the native Windows System Restore UI (`rstrui.exe`).

---

## 7. Offline Hardware Profile Export

Under the Tools suite, users can export an offline hardware profile:
* **Filename**: `UpdatePilot-Hardware-Profile-<timestamp>.json`
* **Contents**: OS caption, architecture, computer model, motherboard, processor, and functional PnP device hardware IDs.
* **Use Case**: Enables downloading drivers on an Internet-connected machine for target PCs without network connectivity.
