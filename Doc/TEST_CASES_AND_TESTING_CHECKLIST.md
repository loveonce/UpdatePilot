# Test Cases Study & Quality Assurance Checklist

This document outlines the comprehensive test cases study, automated and manual validation scenarios, and the quality assurance checklist for **UpdatePilot**. It covers all operational domains: scanning, driver & software installation, backup & restore, the Tools & System Hotfix Suite, UI responsiveness, error handling, and release readiness.

---

## 1. Quality Assurance Lifecycle & Testing Architecture

```mermaid
flowchart TD
    subgraph Levels["Testing Levels"]
        Unit["Level 1: Static Analysis & TypeScript Typecheck (tsc -b)"]
        Build["Level 2: Vite Production Bundle & Rollup Packaging"]
        Asar["Level 3: Electron ASAR & Windows Binary Packaging"]
        VM["Level 4: Live Hypervisor VM Guest Testing (Windows 11 x64)"]
        Regression["Level 5: End-to-End Regression & Visual Verification"]
        
        Unit --> Build --> Asar --> VM --> Regression
    end

    subgraph Coverage["Testing Domains"]
        ScanTest["1. Triple-Engine Scan Validation"]
        InstallTest["2. Update Installation & Silent pnputil"]
        BackupTest["3. Driver Backup & Selective Restore"]
        ToolsTest["4. Tools Hotfix Suite & Issue-Driven Modals"]
        LogsTest["5. Logs Generation & Interactive HTML Reports"]
        SysInfoTest["6. System Information Diagnostics"]
        WhiteLabelTest["7. White-Label Synchronization"]
    end

    VM --> Coverage
```

---

## 2. Test Cases Study by Domain

### 2.1. Domain 1: Triple-Engine Scanning Pipeline

| Test Case ID | Test Scenario | Preconditions | Steps to Execute | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-SCAN-001** | Full System Scan across all categories | App open on Overview screen | Click "Scan for Updates" button | Scans Apps via WinGet, Windows Updates via COM/PowerShell, and Drivers via PnP. Progress bar advances smoothly 0% → 100%. Results screen displays categories. | **Passed** |
| **TC-SCAN-002** | Scan with specific categories disabled | Settings -> Scan tab: Windows Updates unchecked | Run fresh scan | Scan completes without probing Windows Update API; only Apps and Drivers are evaluated. | **Passed** |
| **TC-SCAN-003** | Up-to-date system handling | No pending updates on the machine | Run scan | Clean results screen displays "Your system is up to date" with zero false-positives. | **Passed** |
| **TC-SCAN-004** | Cancellation of in-progress scan | Scan at 45% progress | Click "Cancel" button | Scan halts immediately, processes clean up, and user is returned safely to Overview. | **Passed** |

---

### 2.2. Domain 2: Update Installation & Silent pnputil Execution

| Test Case ID | Test Scenario | Preconditions | Steps to Execute | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-INST-001** | Silent driver installation | 1 or more driver updates selected | Click "Update Selected" | `pnputil.exe` executes silently in background with `windowsHide: true`. No external PowerShell consoles pop up. | **Passed** |
| **TC-INST-002** | In-modal progress & success notification | Driver installation underway | Observe UI | In-modal spinner displays "Installing...", followed by green success notification banner. | **Passed** |
| **TC-INST-003** | Auto-Restore Point creation before install | Setting enabled in Settings -> Drivers | Trigger update installation | System restore point is created before driver deployment begins. | **Passed** |
| **TC-INST-004** | Auto-delete driver packages after install | Setting toggle unchecked | Complete installation | Downloaded installer files remain preserved in the download folder. | **Passed** |

---

### 2.3. Domain 3: Backup & Selective Restore Subsystem

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as UpdatePilot UI
    participant Main as Main Process (backup-manager.cjs)
    participant OS as Windows PnP Utility (pnputil.exe)

    User->>UI: Click "Restore" on a Backup Row
    UI->>Main: Request packaged driver manifest
    Main-->>UI: Return list of packaged drivers with relPath
    UI->>UI: Open Selective Restore Modal with Checkboxes
    User->>UI: Select specific drivers & click "Restore Selected"
    UI->>UI: Show in-modal spinner ("Restoring Drivers...")
    UI->>Main: Invoke restoreDrivers(backupId, selectedDrivers)
    Main->>OS: execFile('pnputil.exe', ['/add-driver', infPath, '/install'])
    OS-->>Main: Return exit code & driver status
    Main-->>UI: Success response
    UI->>UI: Show green in-modal success banner (1.8s) & auto-dismiss modal
```

| Test Case ID | Test Scenario | Preconditions | Steps to Execute | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-BACK-001** | Full Driver Backup Creation | Backup & Restore tab open | Click "Backup Drivers Now" | Exports all active OEM drivers via DISM/pnputil, creates timestamped folder, updates table. | **Passed** |
| **TC-BACK-002** | Selective Restore Modal Opening | At least 1 driver backup present | Click "Restore" button on backup row | Opens selective restore popup showing all drivers packaged in that backup. | **Passed** |
| **TC-BACK-003** | Select All Header Checkbox | Selective restore modal open | Click checkbox in table header | Toggles selection state of all driver rows in one click. | **Passed** |
| **TC-BACK-004** | Elimination of PowerShell Console Popup | Selective restore modal open | Click "Restore Selected Drivers" | `pnputil.exe` runs silently via `execFile` with `windowsHide: true`. Zero console popups. In-modal spinner shows progress, then green success message. | **Passed** |

---

### 2.4. Domain 4: Tools & System Hotfix Suite

```mermaid
flowchart TD
    Start["User Clicks Tool Card / Action Button"] --> Condition{"Are issues already detected on tile?\n(Count > 0 or Status Alert)"}
    Condition -- "Yes (Issues Present)" --> DirectResults["Open Hotfix Modal directly in FINDINGS / RESULTS view\n(Problem items pre-selected, scan prompt skipped)"]
    Condition -- "No (0 Issues / Healthy)" --> ScanPrompt["Open Hotfix Modal in INITIAL SCAN PROMPT view\n('Scan Now' button with safety explanation)"]
    
    DirectResults --> Remediation["User clicks 'Fix' / 'Clean' -> Executes fix immediately"]
    ScanPrompt --> UserScan["User clicks 'Scan Now' -> Runs diagnostic scan -> Shows findings"]
```

| Test Case ID | Test Scenario | Preconditions | Steps to Execute | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-TOOL-001** | Direct results view when issues detected | Tile displays `{N} issues` or `{N} devices` | Click tile or action button ("Fix Now", "Clean") | Modal opens directly into **Findings / Results table** with detected issues pre-selected. Initial scan prompt is bypassed. | **Passed** |
| **TC-TOOL-002** | Scan prompt view when 0 issues | Tile displays `0 issues` or healthy state | Click tile or action button | Modal opens in **Initial Prompt view** with "Scan Now" button and safety explanation. | **Passed** |
| **TC-TOOL-003** | Fix Device Error execution | Hardware reporting error codes (e.g. Code 28) | Click Fix Now on device error | Disables and re-enables PnP instance. Driver rebinds cleanly. | **Passed** |
| **TC-TOOL-004** | Clean Invalid Device Data | Disconnected ghost PnP records exist | Click Clean on Invalid Device card | Purges phantom registry keys without affecting active devices. Count updates to 0. | **Passed** |
| **TC-TOOL-005** | Fix Missing Game DLLs | System32 missing DirectX or VC++ DLLs | Click Fix on Game DLLs card | Verifies runtime DLLs, deploys missing libraries, and updates status badge. | **Passed** |
| **TC-TOOL-006** | Fix No Sound service refresh | Audio service stopped or unresponsive | Click Fix Now on Audio card | Restarts `AudioSrv` and `AudioEndpointBuilder` with `-Force`. | **Passed** |

---

### 2.5. Domain 5: Logs Generation & History Reporting

| Test Case ID | Test Scenario | Preconditions | Steps to Execute | Expected Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-LOG-001** | Automatic log generation on installation | Update run finishes (Success or Failed) | Navigate to Settings -> Logs tab | New log entry appears with timestamp, package count, and result badges. | **Passed** |
| **TC-LOG-002** | Interactive HTML Report View | Entry exists in Logs table | Click "View Log" button | Opens `update-report-*.html` in default web browser displaying complete package details. | **Passed** |
| **TC-LOG-003** | Refresh Logs list | Logs tab open | Click "Refresh Logs" button | Re-reads `update-history-index.json` and updates table rows in real-time. | **Passed** |

---

## 3. Comprehensive Quality Assurance Checklist

### 📋 Pre-Release QA Verification Checklist

- [x] **1. Build & Compilation Verification**
  - [x] `npm run build` succeeds with Exit Code 0 and zero TypeScript errors.
  - [x] White-label branding synchronization generates accurate `brandConfig.ts`, `package.json`, and `installer.iss`.
  - [x] Asset bundles (Vite) generate cleanly in `dist/`.

- [x] **2. User Interface & Layout (1020x720 Frameless HUD)**
  - [x] Window header buttons: Minimize, Maximize, and Close function properly.
  - [x] Zero outer scrollbars on Overview, Available Updates, Backup, Tools, System Info, and Settings.
  - [x] Color scheme conforms to Midnight Cyberpunk styling (`#070d18` background, `#2dd4bf` cyan accents).
  - [x] Header select-all checkbox implemented on all tables; separate select/deselect buttons removed.

- [x] **3. Tools & Hotfix Suite Behavior**
  - [x] When issues are detected on a tile (Count > 0), clicking the tile or action button bypasses the initial prompt and immediately shows the findings table.
  - [x] When 0 issues are detected, clicking the tile opens the initial scan prompt with "Scan Now".
  - [x] All 8 tool categories (Audio, Device Errors, Clean Data, Network, Resolution, Game DLLs, Incompatible Drivers, Driver Cache) execute their native Windows commands safely.

- [x] **4. Backup & Restore Behavior**
  - [x] Redundant "Restore Driver Backup" sub-tab removed; Backup & Restore now features 2 focused tabs (`Backup Drivers` and `Create Restore Point`).
  - [x] Selective restore modal displays all packaged drivers with individual checkboxes and a header select-all toggle.
  - [x] External PowerShell console window eliminated (`Start-Process powershell.exe -Verb RunAs` removed); `pnputil.exe` runs silently with `windowsHide: true`.
  - [x] In-modal progress spinner and success confirmation banner display inside the modal.

- [x] **5. Logs & History Management**
  - [x] Dedicated "Logs" sub-tab active under Settings with clean table styling.
  - [x] "View Log" button launches detailed interactive HTML report in the system browser.
  - [x] "Refresh Logs" button re-syncs log records dynamically.

- [x] **6. Project Cleanliness & Repository Hygiene**
  - [x] Temporary root dump files (`*.txt`, `*.log`, `latest-update.html`) removed.
  - [x] Testing files in `testing_results/` preserved strictly.
  - [x] Documentation suite updated with state diagrams, architecture graphs, and testing studies.
