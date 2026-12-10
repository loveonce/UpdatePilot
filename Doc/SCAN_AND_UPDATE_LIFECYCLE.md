# UpdatePilot Scan & Update Lifecycle

This document explains the full lifecycle of discovering, analyzing, validating, and applying updates across third-party software, Windows OS components, and hardware device drivers.

---

## 1. Live Server & Local Mirror Catalog Architecture

UpdatePilot maintains a centralized **Live Catalog Database Server** (`server/catalog-server.cjs`) paired with a synchronized offline mirror (`electron/local-catalog-db.cjs` stored at `%APPDATA%\updatepilot\updatepilot-catalog.json`). Both client and server share the canonical deduplication engine (`electron/catalog-schema.cjs`).

The desktop client operates with configurable **Read & Write Permissions**:
- **READ (`GET /v1/catalog`)**: Prior to hardware/software evaluation, UpdatePilot reads the latest known outdated driver and software catalog entries from the Live Server Database (falling back seamlessly to the local mirror if offline).
- **WRITE (`POST /v1/catalog/entries`)**: Whenever external Global Servers (WinGet or Microsoft Windows Update COM) discover outdated drivers, software, or Windows patches missing from our database, UpdatePilot writes them to the Live Catalog Server using its write credentials (strictly deduplicated, zero duplicate entries, and auto-queued offline if the server is temporarily unreachable).

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as React UI (Renderer)
    participant Main as Electron Main (main.cjs)
    participant LocalDB as Sync Client (local-catalog-db.cjs)
    participant LiveDB as Live Server DB (catalog-server.cjs)
    participant GlobalSW as Global Software Server (WinGet)
    participant GlobalWU as Global Windows/Driver Server (COM)

    User->>UI: Clicks "Scan for Updates"
    UI->>Main: invoke('update-pilot:scan-available-updates', categories, options)

    Main->>LocalDB: queryLocalCatalogFirst(categories)
    LocalDB->>LiveDB: GET /v1/catalog [Permission: READ]
    LiveDB-->>LocalDB: Live Drivers, Software & Windows Catalog JSON
    LocalDB->>LocalDB: Match Installed Registry Apps & PnP Hardware IDs
    LocalDB-->>Main: Matched Outdated Items from Live/Local DB

    alt Outdated Software Found in UpdatePilot DB (AND !forceGlobalSync)
        Main-->>UI: Serve Software from UpdatePilot Live Database
    else No Software Match in UpdatePilot DB
        Main->>GlobalSW: scanAvailableUpgrades()
        GlobalSW-->>Main: Live Outdated Applications
        Main->>LocalDB: upsertSoftwareToLocalDb(globalApps)
        LocalDB->>LiveDB: POST /v1/catalog/entries [Permission: WRITE]
        LiveDB-->>LocalDB: Added/Updated (Zero Duplicates)
    end

    alt Outdated Drivers / Windows Found in UpdatePilot DB (AND !forceGlobalSync)
        Main-->>UI: Serve Drivers & Windows from UpdatePilot Live Database
    else No Driver / Windows Match in UpdatePilot DB
        Main->>GlobalWU: scanWindowsUpdates()
        GlobalWU-->>Main: Live Outdated Drivers (HWID + Ver) & Windows Updates
        Main->>LocalDB: upsertDriversToLocalDb() & upsertWindowsUpdatesToLocalDb()
        LocalDB->>LiveDB: POST /v1/catalog/entries [Permission: WRITE]
        LiveDB-->>LocalDB: Added/Updated (Zero Duplicates)
    end

    Main->>Main: Cross-engine Deduplication & Icon Enrichment
    Main-->>UI: Return UpgradeScanResult + dbSummary
```

---

## 2. Update Engine Pipeline

```mermaid
stateDiagram-v2
    [*] --> Idle: Application Launch
    Idle --> Scanning: User triggers Scan or Auto-Scan on Launch
    
    state Scanning {
        [*] --> ScanApps: Native Package Catalog Query
        [*] --> ScanWindows: Microsoft.Update.Session COM
        [*] --> ScanDrivers: OEM Multi-Vendor DB Matching
        
        ScanApps --> Consolidate: App Manifests Received
        ScanWindows --> Consolidate: OS Updates Received
        ScanDrivers --> Consolidate: WHQL Certified OEM Drivers Matched
        
        Consolidate --> IconEnrichment: Query Registry & Extract App Icons
    }
    
    Scanning --> Results: Discovered Updates Table
    
    state Results {
        FilterView: Category Filters (All, Software, Windows, Drivers)
        SelectionToggle: Select All / Deselect All
        WHQLBadges: Digital Signature Tooltips
    }
    
    Results --> GateCheck: User clicks "Update Selected"
    
    state GateCheck {
        CheckLicense: Is User PRO Edition?
        CheckSelectionCount: Selected Items Count > 1?
    }
    
    GateCheck --> BatchGateModal: Free Edition + Multi-Select
    GateCheck --> Installing: PRO Edition OR Single Update
    BatchGateModal --> Installing: User Upgrades to PRO or Updates 1-by-1
    
    state Installing {
        PreBackup: Auto-Backup Drivers & Restore Point
        DownloadPhase: High-Bandwidth VIP Download
        ExecutionPhase: Silent Background Installation
    }
    
    Installing --> Finished: Installation Complete
    Finished --> Idle: Return to Overview or Reboot
```

---

## 3. Software Scanning (Native Package Subsystem)

The application update integration runs in the background with zero user interruption:

### 3.1. CLI Execution
The process executes the Native Windows Package Manager CLI:
```powershell
package-engine.exe upgrade --disable-interactivity --accept-source-agreements
```
* **Flags**:
  * `--disable-interactivity`: Prevents blocking prompts in background execution.
  * `--accept-source-agreements`: Suppresses interactive acceptance for package sources.
* **Execution Guard**: Run via `execFile` with an 8 MB buffer limit, a 120-second timeout, and an `AbortSignal` for user-initiated cancellation.

### 3.2. Table Parsing Algorithm
The package engine outputs fixed-width formatted tables. Dynamic column position detection ensures accuracy across all system configurations:
1. **Header Identification**: Scans line-by-line for required column names: `Name`, `Id`, `Version`, `Available`, `Source`.
2. **Column Boundaries**: Calculates the start character index of each column header.
3. **Line Slicing**: Slices each row line according to detected column indices:
   ```javascript
   line.slice(start, starts[index + 1] ?? undefined).trim()
   ```
4. **Key Formation**: Creates a unique composite key for tracking:
   ```
   key = `${id}|${installedVersion}|${availableVersion}`
   ```
5. **No Update Scenarios**: Handled gracefully using regex patterns for `"no applicable upgrade found"` or `"0 upgrades available"`.

---

## 4. Windows Update & WHQL Drivers Scanning

The Windows Update integration is handled by [electron/windows-update.cjs](../electron/windows-update.cjs) and [electron/oem-driver-db.cjs](../electron/oem-driver-db.cjs).

### 4.1. PowerShell COM Interoperability
UpdatePilot uses PowerShell to interface directly with the native Windows Update Agent COM objects:
```powershell
$session = New-Object -ComObject Microsoft.Update.Session
$searcher = $session.CreateUpdateSearcher()
$result = $searcher.Search('IsInstalled=0 and IsHidden=0')
```

### 4.2. Categorization & Metadata Extraction
Each update object returned by `Microsoft.Update.Session` is evaluated:
* **Category Discrimination**:
  * `[int]$update.Type -eq 2` $\rightarrow$ **Drivers** (`category: 'drivers'`).
  * Other types $\rightarrow$ **Windows System Updates** (`category: 'windows'`).
* **KB Article Resolution**: Extracts `KBArticleIDs` from the COM object. If present, formats them as `KB123456`.
* **Unique Identification**: Generates a composite key using the update GUID and revision number:
  ```
  key = "wu:" + $update.Identity.UpdateID + ":" + $update.Identity.RevisionNumber
  ```

### 4.3. OEM Multi-Vendor Driver Database Matching
When scanning hardware drivers, `oem-driver-db.cjs` inspects the machine's motherboard, chipset, and hardware IDs:
1. Identifies system vendor via `Win32_BaseBoard.Manufacturer` (e.g., ASUSTeK, Dell Inc., HP, Lenovo).
2. Reads PCI/VEN/DEV device hardware IDs from PnP devices.
3. Cross-references detected hardware against official manufacturer catalogs (Intel, NVIDIA, Realtek, AMD, Dell, HP, Lenovo).
4. Verifies that every driver package is cryptographically certified by Microsoft WHQL (Windows Hardware Quality Labs).
5. Displays driver rows with an emerald `[WHQL]` badge and version diffs with clean ellipsis truncation.

---

## 5. Application Icon Resolution Pipeline

UpdatePilot enriches software entries with real desktop executable icons:

```mermaid
flowchart LR
    A["Package App Name"] --> B["Query Windows Registry"]
    B --> C{"Match Found?"}
    C -- Yes --> D["Extract DisplayIcon Path"]
    C -- No --> E["Fallback Package SVG"]
    D --> F["Sanitize & Expand %ProgramFiles%"]
    F --> G["Electron app.getFileIcon"]
    G --> H["Convert to DataURL & In-Memory Cache"]
```

### 5.1. Registry Harvesting
`getInstalledAppInventory()` executes a one-time cached PowerShell query against three uninstall registry roots:
1. `HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*` (64-bit machine-wide)
2. `HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*` (32-bit machine-wide)
3. `HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*` (Per-user installations)

### 5.2. Matching & Extraction
1. **Name Normalization**: Strips whitespace and non-alphanumeric characters.
2. **Matching Strategy**: Performs exact match; if not found, checks for strong bidirectional substring prefixes ($\ge 4$ characters).
3. **Path Parsing**: Handles quoted paths, unquoted paths, and strips resource indices (e.g., `"path/to/app.exe",0`).
4. **Environment Expansion**: Expands embedded variables like `%ProgramFiles%` or `%LocalAppData%`.
5. **Icon Extraction**: Invokes Electron's `app.getFileIcon(iconPath, { size: 'small' })`.
6. **In-Memory Caching**: Caches the generated Base64 `data:image/png;base64,...` in `appIconCache` to avoid redundant file I/O.

---

## 6. Installation Lifecycle

Installation is governed by [electron/install-updates.cjs](../electron/install-updates.cjs).

### 6.1. Safety Pre-Conditions
Before any installation starts, the Main process verifies:
1. **No Concurrent Installs**: Checks `activeInstalls`.
2. **Auto-Restore Point**: If enabled in Settings, automatically invokes `Checkpoint-Computer` before touching drivers.
3. **Auto-Driver Backup**: If enabled in Settings, creates a DISM driver backup snapshot to rollback if needed.
4. **Selection Verification**: Confirms that selected keys match the saved snapshot.

### 6.2. Installation Execution
* **Software Updates**: Executed sequentially using silent non-interactive flags.
* **Windows & Driver Updates**: Grouped and passed as a JSON array in an environment variable `UPDATEPILOT_SELECTED` to an elevated PowerShell script:
  1. **EULA Acceptance**: Calls `$update.AcceptEula()` automatically if required.
  2. **Download Phase**: Uses `Microsoft.Update.UpdateDownloader` to download items in batch.
  3. **Installation Phase**: Uses `Microsoft.Update.UpdateInstaller` to install all successful downloads.
  4. **Result Extraction**: Reads the HResult status code and `RebootRequired` property for each update.

### 6.3. Post-Install Reconciliation
1. Updates that succeeded (`status === 'installed'`) are purged from `last-scan.json`.
2. The UI transitions to the **Update process finished** screen (`screen: 'finished'`), displaying:
   * Installed vs. Failed summary counts.
   * Specific per-item status indicators and failure reasons.
   * Prominent **Restart Required** badge if any update indicated a reboot is pending.
