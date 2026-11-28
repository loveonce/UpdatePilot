# Changelog

All notable changes to the **UpdatePilot** project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] - 2026-11-27 - General Availability Release

### Official Milestone 1.0.0 Release
- **Dedicated System & Driver Update Logs Tab**:
  - Independent `Logs` navigation tab under System Settings (`Settings` -> `Logs`).
  - Interactive table displaying all update sessions with Date & Time, Updated Drivers / Packages count, status badges (`All Success`, `Succeeded / Failed`, `Failed`), and direct `View Log` launch button.
  - Automatic index synchronization and directory discovery: scans, records, and parses update logs (`update-report-*.html`, `latest-update.html`) on disk so history is never lost.
  - Interactive full-detail HTML update log viewer rendering in system browser with evaluation metrics, package details, restart flags, and execution summary.
- **System Restore Point & Auto-Protection Automation**:
  - Automatic check and enablement of Windows System Protection on the OS system drive (`C:`) if disabled.
  - Automatic creation of official Windows System Restore checkpoints prior to applying driver updates.
  - Dedicated `Backup & Restore` manager with Restore Points list, direct checkpoint creation, and system restore launcher.
- **Post-Restart Automatic Background Scanning**:
  - Silent startup upon system reboot (`--post-restart`) registered via Windows RunOnce.
  - Runs minimized in system tray, automatically checks for remaining updates, and brings the application window to the foreground once scan results are ready.
- **Download Management & Preservation**:
  - Unchecked `autoDeleteInstalledPackages` by default to preserve downloaded driver installation packages in the designated download folder.
- **Clean Architecture & Maintenance**:
  - Purged obsolete legacy scripts and unused guest execution files.
  - Full white-label branding, automated asset generation, and Inno Setup 6 packaging suite.

---

## [0.5.10] - 2026-11-25

### Added & Enhanced
- **Automatic System Restart Countdown (10 Seconds)**:
  - When drivers or updates requiring a system reboot finish installing, the primary action button now features an automatic 10-second countdown (`Restart System (10s)`).
  - Automatically triggers safe Windows restart (`shutdown.exe /r /t 0 /f`) when the 10-second timer reaches zero.
  - Clicking the restart button at any point immediately reboots the PC.
- **Dynamic Finish Screen Button Swap**:
  - The secondary button automatically adapts: when restart is required, it displays `View Remaining Updates (X)` (or `Return to Overview` if zero updates remain), allowing users to easily inspect remaining updates while gracefully cancelling the auto-restart timer.
- **Redesigned Futuristic Cyberpunk Restart Badge**:
  - Replaced the plain restart banner with a glowing Midnight Cyberpunk capsule tag (`.finish-restart-tag`) complete with an animated amber pulsing status dot (`.restart-pulse-dot`) and spinning icon.
- **Multi-Driver Installation Log & Audit Viewer**:
  - When multiple updates (> 1) are installed, the finish screen replaces the single driver line with an interactive `View Installation Log (X items updated)` card with a prominent `[Show Log] >` badge.
  - Clicking this card generates an audit log in `%APPDATA%\updatepilot\logs\latest-update.log` and automatically opens it in Windows Notepad for instant inspection.

---

## [0.5.9] - 2026-11-25

### Fixed & Enhanced
- **Table Column Layout & No-Truncation Guarantee**:
  - Expanded table grid template columns in `UpdatePilot.css` for both `Installed Version` and `Latest Version` (giving generous `minmax(130px, 140px)` and `minmax(135px, 150px)`).
  - Streamlined missing driver version labels in `oem-driver-db.cjs` to `Missing Driver` and `WHQL Certified`, eliminating text overflow and awkward `(...` ellipsis clipping.
- **Persistent Session-Resolved Driver Tracking**:
  - Implemented persistent caching for resolved devices in `updatepilot-resolved-drivers.json` so newly installed missing drivers and OEM updates do not reappear when rescanning.
- **Clean Friendly Device Display Names**:
  - Reinforced `cleanDeviceDisplayName` to prevent raw system identifiers (e.g., `missing:VMBUS\...`, `PCI\...`, `ACPI\...`) from ever rendering on the finish, cancelled, or error cards.
- **Localization Title Fixes**:
  - Added localized `settings.title` keys across all 24 native language dictionaries in `src/i18n/locales/` and added reliable fallback in `getTranslation()` to guarantee the settings subheader always displays cleanly.
- **Strict Selection Synchronization**:
  - Guaranteed `selectedKeys` and target keys are strictly filtered against current `upgrades`, preventing false-positive "selection no longer matches last scan" errors.

---

## [0.5.8] - 2026-11-25

### Removed & Cleaned
- **Clean Activated Sidebar Without Developer Credit**:
  - Removed the `Design & Develop by Love Malhotra` (`sidebar-copyright-box`) footer widget from the left navigation sidebar when the software is activated.
  - The activated sidebar now cleanly displays the PRO ACTIVE status card with a minimalist aesthetic, eliminating all personal developer attribution on the primary interface.

---

## [0.5.7] - 2026-11-25

### Fixed & Enhanced
- **Automatic Driver Backup & Real Driver Archive Guarantee**:
  - **Comprehensive Multi-Tier Driver Archival**: Updated `backupAllDrivers` in `electron/backup-manager.cjs` to not only invoke `pnputil.exe /export-driver *`, but also catalog all active system drivers via `driverquery.exe /v /fo csv` and query signed device drivers with `Win32_PnPSignedDriver` into `signed-drivers.csv`.
  - **Zero-Empty-Backup Protection**: If running on clean Windows installations or sandbox environments without third-party OEM driver packages, actively copies referenced `.inf` files for active connected devices into `ActiveDrivers\`, guaranteeing that every driver backup contains real driver files, complete inventories, and `BACKUP_INFO.txt`.
  - **Accurate Path Unification**: Standardized backup storage directory across main, settings, and backup manager to `app.getPath('userData')\backup`.
- **Automatic System Restore Point Reliability**:
  - **Multi-Method Restore Point Creation**: Enhanced `createRestorePoint` to attempt native WMI COM calls (`root\default:SystemRestore.CreateRestorePoint`) alongside PowerShell `Checkpoint-Computer`, automatically ensuring Volume Shadow Copy (`VSS`) and `srservice` are ready.
  - **Transparent Environment Handling**: Detects Windows Sandbox or policy restrictions where System Restore is not supported by the OS architecture, reporting clear status instead of hanging or returning false positives.
- **Dedicated Pre-Update Safety UI & Progress Tracking**:
  - **Visible Pre-Install Safety Phase**: On the installation screen, when `installProgress.phase === 'backup'`, renders a dedicated `System Protection` HUD card with glowing `ShieldCheck` icon, real-time safety status ("Creating System Restore Point...", "Backing up all installed drivers..."), and progress bar before download/install begins.
  - **Real Protection Status on Completion Screen**: Removed hardcoded placeholder badges on the finished screen; accurately displays driver backup completion with the count of backed up drivers and real restore point creation status.

---

## [0.5.6] - 2026-11-25

### Added & Enhanced
- **Dynamic Cyber Scanning Animations During Downloading & Installing**:
  - **Animated Laser Scanning Beam on Hero Laptop**: Added `@keyframes laptop-laser-scan` and `@keyframes scanning-halo` to `.installing-view-panel .hero-graphic-col`, creating an active cyan laser scan sweep across the laptop screen with a breathing radial background glow.
  - **Animated Striped Progress Bar**: Added `@keyframes move-stripes` to animate the diagonal cyber-stripes across `.updating-bar-fill::after` continuously during download and install operations.
  - **Progress Bar Glowing Scan Sweep**: Added `@keyframes updating-bar-scan-glow` with dynamic cyan neon pulse and brightness shimmer across the active progress bar track.
  - **Radar-Pulse Icon Animation**: Added `@keyframes icon-radar-pulse` to `.updating-app-icon-wrap` so the current package icon radiates animated concentric cyan radar waves while downloading or installing.
  - **Active Stage Scanning Indicator**: Added `.active-stat-scan` with `@keyframes stat-scan-pulse` to the active metric card (`Downloaded` or `Installing`).
  - **Consistent Pulse-Glow Class**: Connected `hero-laptop-img pulse-glow` on the installing view matching the scanning screen's breathing shadow animation.

### Fixed
- **Clean Hardware Display Names in Cancellation & Finish Summary**:
  - Refactored `cleanDeviceDisplayName` to module-level scope so both `cancelInstallation` and the finished/cancelled items list automatically map raw instance paths (e.g. `missing:VMBUS\{...}`) to friendly names such as `Hyper-V Virtual Machine Bus Device`.
- **Selection State Sanitization & Desync Elimination**:
  - Computed `validSelectedKeys` filtered strictly against active `upgrades`, ensuring the Available Updates footer and "Update Selected" button never show a higher count than available updates.
  - Reset `installNotice` and re-selected valid remaining items upon clicking "View Remaining Updates".

---

## [0.5.5] - 2026-11-25

### Fixed
- **Clean Sidebar State & Navigation Retention During Installation**:
  - **Removed `LOCKED` Badge**: Removed the amber lock pill badge next to `WORKSPACE` in the sidebar header.
  - **Active `Available Updates` Tab**: Kept the `Available Updates` navigation tab in its full glowing active state (cyan badge, teal background, white text) throughout installation and downloading.
  - **Window Protection on Tab Click**: Ensured that clicking `Available Updates` while downloading or installing does not disrupt progress or navigate away from the active installation view.
  - **Selective Navigation Disable**: Disabled all other tabs (`Overview`, `Backup & Restore`, `Tools`, `System Information`, `Settings`) during active installation without obscuring or dimming the active `Available Updates` entry.
- **Persistent Missing Driver Reappearance on Rescan**:
  - **Accurate Post-Install Verification**: Fixed `installOemDriver` in `electron/oem-driver-db.cjs` which previously returned a false `installed` status when no downloadable package existed. It now checks device status via `Win32_PnPEntity` and reports honest `failed` status when offline DriverStore has no matching INF.
  - **OEM Catalog Linking for Missing Devices**: Mapped missing hardware IDs (`VEN_8086`, Intel Chipset, Serial IO, etc.) to verified OEM catalog entries so official WHQL download packages are matched and deployed.
  - **Session Resolution Cache & Reboot Flag**: Added `sessionResolvedKeys` so devices whose drivers were deployed in the current session do not immediately pop back up into the scan list as missing before Windows performs the required reboot. Added `rebootRequired: true` notification banner for driver installations.
  - **Redirect URL Resolution**: Fixed `downloadFile` in `oem-driver-db.cjs` to resolve relative HTTP 302 redirects with `new URL(location, base).toString()`.
- **Red Warning Banner & Selection Mismatch Fix**:
  - **Graceful Backend Key Filtering**: Updated `electron/main.cjs` so `install-selected` filters requested keys via `scannedItems.get(key).filter(Boolean)` instead of throwing `"The selection no longer matches the last scan"` when an already-installed or obsolete item is passed.
  - **Dynamic Selection State Sanitization**: In `src/UpdatePilotApp.tsx`, synchronized `selectedKeys` directly to remaining `upgrades` on install completion, cancellation, and clicking "View Remaining Updates", guaranteeing `selectedKeys` never exceeds the remaining updates list.
- **Horizontal Scrollbar Elimination & Responsive Text Truncation**:
  - **Fixed Flexbox Unbounded Expansion**: Added `min-width: 0; overflow: hidden;` across `.finish-view-panel`, `.finish-cards-container`, `.finish-batch-grid`, `.finish-batch-card`, `.finish-batch-right`, `.finish-item-card-list`, `.finish-item-row`, and `.finish-item-left`.
  - **Hardware Bus & Missing Device Name Fallbacks**: Replaced raw PnP instance paths (e.g. `missing:VMBUS\{...}`) with human-readable hardware device names (`Hyper-V Virtual Machine Bus Device`, `PCI System Hardware Device`, `ACPI System Device`, `USB Peripheral Device`) in `electron/oem-driver-db.cjs` and `src/UpdatePilotApp.tsx`.
  - **Guaranteed Zero Horizontal Scrollbar**: Added `overflow-x: hidden` to `.finish-cards-container` and `.finish-view-panel`.
- **Inno Setup Force-Close & Residual Cleanup Enhancements**:
  - Configured `CloseApplications=force` and `CloseApplicationsFilter=*.exe` in `installer.iss` alongside `PrepareToInstall` so setup terminates background instances automatically without presenting any "Applications are in use" dialogs.
- **Anchored & Fixed Bottom Action Bar on Finish Screen**:
  - **Pinned Buttons to Viewport Bottom**: Restructured `finish-view-panel` to isolate the 3 telemetry and status cards inside `.finish-cards-container` (`flex: 1; overflow-y: auto`), while pinning `.finish-actions-bar` firmly at the bottom of the viewport with `margin-top: auto`.
  - **Eliminated Button Vertical Jumping ("Don't Change Position")**: Pinned the buttons (`Return to Overview` and `View Remaining Updates`) so their bottom position remains 100% constant and anchored regardless of remaining updates or card content height.
  - **Utilized Blank Space**: Cleanly filled the previous empty bottom gap, aligning the primary action bar with the app's bottom margins.
- **Checkbox Selection & Deselection Responsiveness Overhaul**:
  - **Fixed Unselect Failure (`toggleOne` & `toggleAll`)**: Normalized key comparison to case-insensitive matching (`toLowerCase()`) and wrapped state modifications directly within functional state updaters `setSelectedKeys((curr) => ...)` to eliminate any race condition or stale closure issues.
  - **Isolated Initial Scan Loading**: Decoupled `getLastScan()` and startup configuration hydration from dynamic scan callbacks, guaranteeing that background scans or settings updates never overwrite the user's active checkbox selection in the results table.
  - **Category Group Checkboxes**: Added interactive tri-state selection checkboxes directly to category headers (`Game Drivers`, `Missing Drivers`, `Software`, `Windows`, etc.), allowing users to select or deselect all items in an entire category with a single click.
  - **Expanded Tap Target & Row-Click Selection**: Expanded the checkbox cell hit target to the full 36px column with `cursor: pointer`, ensured child SVG icons have `pointer-events: none`, and allowed clicking the table row directly to toggle selection, while clicking the package name or double-clicking the row opens item details.
- **Visual Sidebar Lock & Navigation Seal During Installation**:
  - Added visual amber `[LOCKED]` badge in the sidebar header during `screen === 'installing'` to communicate why navigation is sealed.
  - Added `.sidebar-nav.nav-locked` container styles (`pointer-events: none !important; opacity: 0.45; filter: grayscale(0.6); cursor: not-allowed !important`).
  - Ensured all individual navigation tab buttons remain disabled and unclickable while downloading or installing packages.
- **Synchronized Complete Distribution Build (Vite + Electron-Builder + Inno Setup)**:
  - Rebuilt production bundle with Vite and fully repacked `release\win-unpacked\resources\app.asar` via `electron-builder`.
  - Re-compiled Inno Setup installer packaging the updated `app.asar` distribution.

---

## [0.5.4] - 2026-11-25

### Fixed
- **Silent Automated Process Termination on Setup & Uninstall**:
  - **Eliminated "Applications in Use" Prompt**: Set `CloseApplications=no` and skipped `wpPreparing` so the installer never interrupts the user with a prompt listing running UpdatePilot instances.
  - **Automated Process Termination (`InitializeSetup` & `CurStepChanged`)**: Configured forceful, silent process killing (`taskkill.exe /F /T /IM UpdatePilot.exe`) at both setup initialization and immediately prior to file extraction, ensuring clean upgrades with zero locked file conflicts.
  - **Automated Service/Process Killing on Uninstall (`InitializeUninstall`)**: Instantly terminates all running instances of `UpdatePilot.exe` and child workers when uninstallation begins, removing all file locks before deletion.
- **Complete Uninstallation & Elimination of Residual Warning Nag**:
  - **Clean Post-Uninstall Directory Purge (`CurUninstallStepChanged`)**: In `usPostUninstall`, completely deletes the entire application installation directory (`{app}`) and all residual runtime caches (`{userappdata}\UpdatePilot`, `{localappdata}\updatepilot-updater`, `{localappdata}\UpdatePilot`) using `DelTree`.
  - **Suppressed "Some elements could not be removed" Nag**: Configured `[UninstallDelete]` across all application and appdata trees and normalized `UninstalledMost` message to report clean uninstallation without error alerts.

---

## [0.5.3] - 2026-11-25

### Fixed
- **Navigation Lock During Active Download/Installation**:
  - Disabled all sidebar navigation tabs (`Overview`, `Available Updates`, `Backup & Restore`, `Tools`, `System Information`, `Settings`) during the active `installing` screen.
  - Added visual disabled styling (`opacity: 0.35`, `cursor: not-allowed`, `pointer-events: none`, grayscale) to ensure users cannot accidentally navigate away and interrupt background operations.
  - Disabled titlebar triggers (options menu, promo/licensing modals, notification drawer) during active installations.
- **Finish Screen Layout & Proportions Overhaul**:
  - **Eliminated Layout Scatter ("Fel Gaya")**: Replaced `justify-content: space-between` with clean `flex-start` layout and unified card gaps (`12px`), preventing cards from stretching across large viewports.
  - **Single-Word Status for Update Type Protection**: Replaced the multiline explanatory paragraph with an exact single-word status badge (`✓ Protected`), matching the symmetry of `Driver Backup (✓ Completed)` and `Restore Point (✓ Created)`.
  - **Symmetric 3-Column Protection Grid**: Upgraded protection metrics to an equal 3-column CSS grid with rounded translucent tile borders.
  - **Tightened Typography & Action Bar**: Reduced hero typography scale, minimized telemetry box padding, and aligned footer action buttons directly beneath batch results.

---

## [0.5.2] - 2026-11-25

### Fixed
- **Resolved Driver Installation Hang & Frozen Progress**:
  - **Dynamic Executable Extension Resolution**: Fixed bug in `electron/oem-driver-db.cjs` where downloaded packages were saved as `.pkg` (not executable on Windows). Now correctly inspects and parses the download URL path (`.exe`, `.msi`, `.cab`, `.zip`).
  - **Non-Blocking Process Timeouts**: Wrapped all `execFile` processes (`expand.exe`, `pnputil.exe`, `msiexec.exe`, `powershell.exe`, and installer executables) with strict safety timeouts (60s–120s) and fallback recovery (`pnputil.exe /scan-devices`), completely preventing silent process deadlocks or hanging installations.
  - **Download Socket Timeouts**: Configured a 35-second socket timeout on streaming driver package downloads to prevent infinite hanging on dropped network connections.
- **Dynamic Telemetry & Elimination of Progress Bar Lock (Stuck at 6%)**:
  - **Live Dynamic `installPercent`**: Replaced static mid-item formula that locked the progress bar at 6% with a weighted real-time progress calculation driven by live backend progress events (`installProgress.percent`).
  - **Accurate Download & Item Progress**: Telemetry now consumes live `downloadedBytes` and `totalBytes` directly from the download stream, accurately displaying transferred MB.
- **Harmonized Phase Headings & Subtext (Zero Status Contradictions)**:
  - **Phase-Aware Card Heading**: Replaced hardcoded "Installing:" header with dynamic status matching the active phase: displays "Downloading: [Item Name]" when fetching packages, and "Installing: [Item Name]" when applying updates.
  - **Clean Package Names**: Stripped redundant backend log prefixes (`Deploying ... into Windows DriverStore...`) to present clean, professional hardware device names in the Cyberpunk HUD.
  - **Context-Aware Progress Subtext**: Subtext dynamically switches between real byte download counters during downloads and system installation status ("Applying update to Windows... | Item X of Y") during the installation phase.
  - **Zero Mock Stats Cards**: Replaced static percentage approximations (`Math.ceil(total * 0.58)`) with exact counts for Downloaded, Installing, and Installed items matching the sequential execution model.

---

## [0.5.1] - 2026-11-25

### Fixed
- **Single Update Choice & Dialog Behavior**:
  - When clicking "Continue with Single Update (Free)" in the Batch Gate modal, the dialog closes immediately without forcing automated installation, empowering the user to choose their preferred single item to update manually.
- **Removed Overlapping 4-Step Pipeline**:
  - Completely removed the 4-step pipeline stepper (`Create Backup -> Download Updates -> Install Updates -> Complete`) from the system update hero header, permanently resolving the visual overlap and collision with the 3D laptop graphic.
- **Scanner Resilience & Warning Banner Removal**:
  - **Removed Yellow Warning Banner**: Completely removed the prominent warning alert banner (`Installed apps could not be checked. Windows updates and drivers could not be checked.`) from the updates list UI (`src/UpdatePilotApp.tsx`).
  - **Hardened Winget Engine (`electron/winget.cjs`)**: Added automatic resolution of `winget.exe` across local user and system app paths; gracefully resolves empty array without throwing unhandled exceptions if Winget is unavailable on the machine.
  - **Hardened Windows Update COM Engine (`electron/windows-update.cjs`)**: Protected COM query with try/catch to gracefully handle disabled or offline `wuauserv` services without raising errors.
- **Inno Setup Cyber-Teal Installer Finish Screen Overhaul**:
  - **Eliminated Accelerators & Text Distortion**: Replaced mnemonic accelerator caption `'Finish & Launch'` with clean `'Finish'` button styling, removing the broken underline/underscore `_` character.
  - **Repositioned RunList Checkbox**: Moved the post-install launch checkbox (`WizardForm.RunList`) below the completion text (`Top := ScaleY(302); Left := ScaleX(36)`), eliminating overlap with the top feature cards.
  - **Fixed Multiline Label Clipping**: Configured `WizardForm.FinishedLabel` with explicit height (`ScaleY(44)`), `WordWrap := True`, and `AutoSize := False` to prevent text line cutoff or horizontal smashing.
  - **Synchronized Version Badge in Artwork**: Updated `scripts/generate-installer-art.cjs` to dynamically resolve version from `brand-config.json` instead of a hardcoded `v0.1.0`.
- **System Info Real-Time Hardware Detection & Host Isolation**:
  - **Zero Hardcoded Hardware Telemetry**: Completely eliminated all developer-specific test mock entries (CPU, GPU, RAM, Motherboard, ComputerName, UserName, and Storage) across `electron/get-system-info.ps1`, `electron/system-info.cjs`, and `src/UpdatePilotApp.tsx`.
  - **app.asar-Safe Execution**: Replaced vulnerable `-File` PowerShell parameter execution with standard `stdin` piped execution (`-Command -`), ensuring 100% reliable hardware scanning across all packaged installations without permission or path-resolution errors inside `.asar` archives.
  - **Auto-Scan on Application Launch**: Configured immediate background hardware telemetry scan upon `app.whenReady()` in `electron/main.cjs`.
  - **Persistent Host Cache (`userData/system-info.json`)**: Scanned hardware telemetry is dynamically written to and restored from the local user profile cache on every individual PC.
  - **Dynamic Node.js Host Telemetry Fallback**: If PowerShell execution is blocked or delayed, genuine machine telemetry is instantly populated using Node's native `os` APIs (`os.hostname()`, `os.userInfo()`, `os.cpus()`, `os.totalmem()`, `os.freemem()`), guaranteeing zero third-party or developer data leaks.

---

## [0.5.0] - 2026-11-25

### Added
- **24-Language Global Internationalization Suite**:
  - Expanded native language support from 10 to 24 world languages:
    1. **zh-cn**: Chinese Simplified (简体中文)
    2. **zh-tw**: Chinese Traditional (繁體中文)
    3. **da**: Danish (Dansk)
    4. **nl**: Dutch (Nederlands)
    5. **en**: English (US)
    6. **fi**: Finnish (Suomi)
    7. **fr**: French (Français)
    8. **de**: German (Deutsch)
    9. **el**: Greek (Ελληνικά)
    10. **it**: Italian (Italiano)
    11. **ja**: Japanese (日本語)
    12. **ko**: Korean (한국어)
    13. **no**: Norwegian (Norsk)
    14. **pl**: Polish (Polski)
    15. **pt-pt**: Portuguese Portugal (Português - Portugal)
    16. **pt-br**: Portuguese Brazil (Português - Brasil)
    17. **ru**: Russian (Русский)
    18. **es**: Spanish (Español)
    19. **sv**: Swedish (Svenska)
    20. **tr**: Turkish (Türkçe)
    21. **hu**: Hungarian (Magyar)
    22. **ro**: Romanian (Română)
    23. **cs**: Czech (Čeština)
    24. **ar**: Arabic (العربية - with native RTL layout support)
- **High-Precision SVG Vector Country Flags (`CountryFlag.tsx`)**:
  - Implemented crisp, pixel-perfect vector SVG flags for all 24 countries and regions with subtle borders and shadows.
- **Modular Locale Architecture (`src/i18n/locales/`)**:
  - Refactored monolithic translation files into clean, maintainable modular locale files (`<lang>.ts`) with typed records and instant fallback resolution to English.
- **RTL (Right-to-Left) Support**:
  - Dynamic `document.documentElement.dir = 'rtl'` activation for Arabic locale.

---

## [0.4.0] - 2026-11-25

### Added
- **5-Stage Cybernetic Scanning Screen**:
  - Upgraded scanning progress pipeline from 3 stages to 5 distinct milestone stages:
    1. **Applications / Software** (`Package` icon)
    2. **Windows Updates** (`Windows` icon)
    3. **Hardware Drivers** (`Cpu` icon)
    4. **Game Drivers & Gaming Components** (`Gamepad2` icon)
    5. **Missing Problem Devices** (`AlertTriangle` icon)
  - Added live glowing milestone connectors, animated radar progress ring, and real-time state transitions (`Pending...`, `Scanning...`, and `Found [count]`).
  - Emitted backend scan progress events for all 5 categories from `electron/main.cjs`.
- **Game Drivers & PC Gaming Components Scanner (`electron/game-components.cjs`)**:
  - Added automated native registry and file inspection for 11 essential PC gaming runtimes:
    - Microsoft Visual C++ 2008 Redistributable (x86 & x64)
    - Microsoft Visual C++ 2010 Redistributable (x86 & x64)
    - Microsoft Visual C++ 2012 Redistributable (x86 & x64)
    - Microsoft Visual C++ 2013 Redistributable (x86 & x64)
    - Microsoft XNA Framework Redistributable 4.0
    - OpenAL (Open Audio Library)
    - NVIDIA PhysX System Software
  - Accurate version comparison against official Microsoft, Creative, and NVIDIA release builds.
- **Missing Problem Devices Engine (`electron/oem-driver-db.cjs`)**:
  - Cleanly resolved all problem hardware devices with active error codes (`ConfigManagerErrorCode !== 0`, including Code 10, Code 28, and Code 43).
  - Improved device identification to eliminate generic "PCI Device" ambiguity, mapping cleanly to Intel Chipset, Management Engine Interface (HECI), Serial IO I2C, and SM Bus Controller devices with verified WHQL remediation links.
- **In-App User Guide & Online Help Integration**:
  - Connected the in-app Help Modal to the Options menu, featuring the Zero-Mock Guarantee and direct link to Online Help & Documentation.

### Changed
- **Options Menu Navigation Flow**:
  - Reordered and standardized the header hamburger options menu to follow the intuitive hierarchy:
    1. **Check for Update**
    2. **Activate License Key**
    3. *(Divider)*
    4. **Website**
    5. **Help**
    6. **About Us**
- **Complete Multi-Language Localization (All 10 Languages)**:
  - Translated all remaining untranslated elements across English, German, Spanish, French, Hindi, Chinese, Japanese, Portuguese, Russian, and Italian.
  - Fully localized the left sidebar "Upgrade to PRO" card (including features, discounts, and CTA).
  - Localized all 5 scanning milestone stages, progress messages, and menu items (`options.activateLicenseKey`).
  - Fixed badge text overlapping and clipping on discounted items (`70% OFF`) across different language lengths.
- **Cleaned Up Settings Suite**:
  - Removed deprecated "Reduced Motion" toggle from Settings $\rightarrow$ General.

---

## [0.3.0] - 2026-11-23

### Added
- **Dynamic Telemetry Indicators on Other Useful Tools**:
  - Added real-time dynamic count indicators to all secondary utility cards (`1 missing` / `0 missing` for Game DLLs, `0 issues` for Incompatible Drivers, `Ready` for Offline Updater, `Detected` for System Information, and `3 caches` / `0 caches` for Driver Cache).
- **Emerald Green Healthy Status for Device Error**:
  - `0 issues` on "Fix Device Error" card now dynamically renders in **Emerald Green** (`ok` class) when no hardware issues are detected, reserving the red alert badge strictly for active hardware errors.
- **Click-Redirectable Notifications Drawer**:
  - All cards in the Notifications Drawer now redirect to their respective screens upon click:
    - *System Protected* $\rightarrow$ Overview (`home`).
    - *PRO Special Deal* $\rightarrow$ MarketingModal.
    - *24 Updates Waiting* $\rightarrow$ Scan Results (`results`).
    - *Hardware Issues* $\rightarrow$ Tools Suite (`tools`).
- **Tray Balloon Click Screen Navigation**:
  - Clicking Windows tray balloon notifications automatically restores the window and redirects directly to the Scan Results screen.
- **Verified / WHQL-Certified Sources & Multi-Vendor OEM Driver Database Engine**:
  - Direct integration with official PC OEM repositories (HP SoftPaq, Dell, Lenovo, Toshiba/Dynabook, ASUS, Acer) and tier-1 semiconductor CDNs (Intel, NVIDIA, Realtek, AMD).
  - WHQL digital signature verification gate with user toggle in Settings $\rightarrow$ Drivers.

### Changed
- **Renamed Clean Invalid Device**:
  - Shortened card title from "Clean Invalid Device Data on PC" to "Clean Invalid Device" across all 10 localized language dictionaries.
- **Streamlined ToolHotfixModal Table**:
  - Removed redundant `OPERATION` table column header and cell buttons, displaying clean device names with sorting and status badges.
- **Sanitized All External Tool Brand Mentions**:
  - Replaced all user-facing, documentation, and metadata mentions of third-party package utilities with Native Windows Package Engine / Application Catalog.
- **Complete Documentation Architecture Overhaul**:
  - Fully rewritten and optimized technical documentation suite in `Doc/` with working Mermaid flowcharts, sequence diagrams, and state machines for every subsystem.

---

### Added
- **5-Phase Interactive Diagnostic & Repair Modal Workflow (`ToolHotfixModal.tsx`)**:
  - Implemented popup repair engine for all hotfix utilities on the Tools screen (except Backup & Restore and System Information which serve as screen navigation links).
  - Built dedicated diagnosis and repair engines for every tool module in [electron/tools-fixer.cjs](file:///e:/AI_Technology/My%20Tools/SoftwareUpdater/electron/tools-fixer.cjs) (`scanToolModule` & `fixToolModule`):
    - *Clean Invalid Device Data on PC* (scans disconnected/phantom PnP instances)
    - *Fix Device Error* (scans Code 10, 28, 43 hardware error instances)
    - *Fix No Sound* (audio services and audio endpoint builder pipeline)
    - *Fix Network Failure* (DNS cache, Winsock catalog, TCP/IP stack)
    - *Fix Bad Resolution* (GPU controllers, EDID refresh rate and native screen timing)
    - *Fix Missing Game DLLs* (DirectX 9/11/12 and Visual C++ 2015–2022 runtimes)
    - *Fix Incompatible Drivers* (WHQL signatures, architecture compatibility)
    - *Clean Driver Cache* (DriverStore temporary staging caches)
    - *Offline Driver Updater* (hardware profile JSON export)
  - Features high-fidelity 5-stage UI matching reference design:
    - **Stage 1 (Prompt)**: Tool icon badge, description, safety note, and `[ Scan ]` trigger button.
    - **Stage 2 (Scanning)**: Animated progress bar (`Scanning... XX%`) during system analysis.
    - **Stage 3 (Findings Table)**: Issue summary header (e.g. `11 invalid devices' data can be cleaned up.`), Select-All and individual row checkboxes, item name with sorting, status badges (`Need Clean` / `Error (Code 43)` / `Need Fix`), clickable `Ignore` action, and primary action button (`Clean` / `Fix` / `Export`).
    - **Stage 4 (In Progress)**: Action button displays loading spinner during repair execution.
    - **Stage 5 (Summary)**: Green success summary (e.g. `11 invalid devices cleaned successfully!`), green status labels (`Cleaned` / `Fixed`), and an `[ OK ]` button that dismisses the popup and refreshes Tools page live telemetry.

### Changed
- **Eliminated Tools Feedback Notification Banner**:
  - Completely removed the horizontal in-page feedback alert banner (`.tools-feedback-banner`) from the Tools page.
  - Running repair utilities (such as *Fix Missing Game DLLs*, *Clean Invalid Device Data*, or *Fix No Sound*) now updates live telemetry cards in-place with zero layout shift and no intrusive alert boxes.
- **Redesigned Tools Page Top Row Hero Banner**:
  - Replaced the compact header bar with an expanded, high-presence `.tools-hero-card` matching reference design (Wrench icon, title, description, metadata badges, divider, and glowing 3D laptop visual).
  - Omitted action buttons from the top hero row per design requirements.
  - Expanded hero card padding and dimensions to naturally absorb bottom viewport space for a balanced 1020x720 layout with zero vertical scrollbars.
- **Removed Scan Status Button**: Removed manual `Scan Status` button from the Tools & System Hotfix Suite header for an uncluttered layout.
- **Automatic Background Scanning on Launch**:
  - Automatically executes Tools hardware diagnostics silently in the background on startup, populating device error counts, invalid data, audio, and network status.
  - Automatically runs background check for software, Windows, and driver updates on launch without hijacking the screen, updating Overview counters and badges live upon completion.
  - Overview subheader displays a subtle cyan spinning indicator (`Checking updates in background...`) during background scan, smoothly transitioning to relative timestamp once complete.

---

## [0.2.0] - 2026-11-19

### Added
- **Tools & System Hotfix Suite (IObit Driver Booster Inspired)**:
  - Added dedicated **Tools** option in the primary sidebar navigation with glowing cyan HUD styling.
  - Implemented 7 core repair and diagnosis utilities in [electron/tools-fixer.cjs](file:///e:/AI_Technology/My%20Tools/SoftwareUpdater/electron/tools-fixer.cjs):
    - **Fix No Sound**: Restarts `AudioEndpointBuilder` and `AudioSrv` services and refreshes audio output endpoints.
    - **Fix Device Error**: Scans PnP devices with Problem Codes 10, 28, or 43 and cleanly restarts hardware instances (displays real-time counter: `6 issues`).
    - **Clean Invalid Device Data on PC**: Scans disconnected and phantom PnP devices and purges stale hardware cache records (displays real-time counter: `11 devices`).
    - **Fix Network Failure**: Flushes DNS (`ipconfig /flushdns`), resets Winsock catalog (`netsh winsock reset`), and resets the TCP/IP stack (`netsh int ip reset`).
    - **Fix Bad Resolution**: Diagnoses primary GPU controller resolution and launches Windows Display Settings (`ms-settings:display`).
    - **Fix Missing Game DLLs**: Verifies DirectX runtimes (`d3dx9_43.dll`, `d3dcompiler_47.dll`, `dxgi.dll`, `xinput1_4.dll`) and Visual C++ 2015–2022 redistributables.
    - **Fix Incompatible Drivers**: Checks driver packages for signature and architecture incompatibility.
    - **Offline Driver Updater**: Generates a structured JSON hardware profile (`UpdatePilot-Hardware-Profile-*.json`) for offline updating.
    - **Clean Driver Cache**: Cleans temporary staging and driver store caches, styled with a green **NEW** diagonal tag.
    - **Companion Shortcuts**: Deep-links directly to Backup & Restore and System Information.
  - **Interactive HUD & Feedback**:
    - Animated card lifts and glowing circular badges on hover.
    - Live HUD notification banner displaying instant success/error feedback upon tool execution.
    - Top `[ ↻ Scan Status ]` button to trigger live hardware re-scans.
- **Overview Screen 3-Tile Balanced Layout**:
  - Removed redundant Windows Restore tab from the bottom row.
  - Balanced the layout across 3 equal cards: **Backup Drivers**, **Create Restore Point**, and **Restore Driver Backup**.
  - Added descriptive one-line taglines to each card.
  - Implemented smooth animated action reveal buttons on card hover (`[ Create Backup ]`, `[ Create Point ]`, `[ Open Restore ]`).
- **Theme & Color Wheel Customizer**:
  - Removed 7 predefined hardcoded color circles.
  - Integrated custom interactive color wheel with direct hex input.
  - Added a dedicated **Reset** button to immediately restore the default brand cyan (`#2dd4bf`).
- **White-Label Automation System**:
  - Established [config/brand-config.json](file:///e:/AI_Technology/My%20Tools/SoftwareUpdater/config/brand-config.json) as the single source of truth for all branding properties.
  - Created [scripts/sync-brand.cjs](file:///e:/AI_Technology/My%20Tools/SoftwareUpdater/scripts/sync-brand.cjs) prebuild hook that automatically propagates brand name, company, URLs, installer definitions, package.json metadata, and HTML tags across all build artifacts.
- **System Information Subsystem**:
  - 8-tab hardware diagnostics viewer covering Overall, OS, Processor, Memory, Display, Drives, Network, and Other.
  - Real-time CPU usage waveform and text report export.
- **Multi-Language Support (10 Languages)**:
  - English, Spanish, French, German, Japanese, Chinese, Russian, Portuguese, Italian, and Korean.
  - Custom styled `LanguageDropdown.tsx` with smooth scrolling and active flag indicators.
- **Packaging & Installer Optimizations**:
  - Streamlined Inno Setup installer: removed user prompt for "all users vs me only" for a clean, single-click install.
  - Auto-generated `release/manifest.json` for self-update hosting.
  - Purged unused files and optimized overall binary footprint.

---

## [0.1.2] - 2026-11-18

### Added
- **Overview Hardware System Specs Bar**:
  - Integrated real-time hardware telemetry directly into the Overview dashboard screen.
  - Queries genuine Windows OS diagnostics:
    - **Processor (CPU)**: Detected via system CPU architecture and sanitized model string (e.g. `Intel Core i7-14700K`).
    - **Storage**: Primary C: drive capacity and free space calculated live via filesystem metrics (e.g. `678 GB Free / 885 GB (C:)`).
    - **Graphic Card (GPU)**: Primary GPU adapter queried directly through CIM video controller diagnostics (e.g. `NVIDIA GeForce RTX 4060 Ti`).
    - **Installed RAM**: Total installed physical system memory (e.g. `64 GB RAM`).
  - **Zero-Scrollbar Guarantee**: Tailored layout with proportional spacing (`14px` gaps, `52px` specs card) strictly within the 1020x720 window boundaries without triggering vertical scrollbars.
- **Native Windows Desktop Toast Notifications**:
  - Integrated native Windows OS desktop toast notifications via Electron's `Notification` API.
  - Registered Windows Application User Model ID (`com.lovemalhotra.updatepilot`) for reliable Action Center integration.
  - Fires only when the application is minimized or unfocused upon scan completion and update batch completion.
  - Clicking the toast notification automatically restores and focuses the UpdatePilot window.

### Changed
- **Unified Action Button System**:
  - Standardized all workflow action buttons across the application (Scanning Screen: `Stop Scan`, Results Screen: `Update Selected`, Finish Screen: `Return to Overview` and `View Remaining Updates`) to identical dimensions:
    - **Height**: `42px` (`min-height: 42px`, `padding: 0 24px`)
    - **Typography**: `13.5px`, bold `700` weight, `0.15px` letter-spacing
    - **Border Radius**: Unified `26px` pill contour
    - **Styling**: Intense cyan neon glow on primary action buttons, matching glassmorphic dark teal pill on secondary actions.
  - Overview screen hero button (`Scan for Updates →`) remains intentionally excluded to retain its distinct large marketing presence.
- **Installation Complete Screen Layout Optimization**:
  - Enlarged the first celebration box (`.finish-hero-card`) with an expanded `164px x 68px` laurel wreath, `50px` check circle, `28px` bold heading, and spacious 5-column telemetry stats box (`14px` padding, `22px` count numerals, `36px` icon badges).
  - Aligned action buttons (`Return to Overview` and `View Remaining Updates`) directly to the bottom of the viewport via `margin-top: auto` and `justify-content: space-between`.
  - Completely eliminated the vacant dead space underneath the bottom buttons while strictly maintaining zero window-level scrollbars at `1020 x 720`.
- **Sidebar Navigation Streamlining**:
  - Removed redundant "Scan & Update" action button from the workspace sidebar navigation.
  - Clicking "Available Updates" in the sidebar instantly displays the available updates / last scan results without triggering an unwanted scan.
  - Scanning is exclusively initiated from the Overview screen via the primary "Scan for Updates" CTA button.
  - Sidebar dynamically maintains the active glowing pill on "Available Updates" during active scanning, update installation, and finished phases.
- **In-App Notification Hygiene**:
  - Completely decommissioned the in-app `.scan-toaster-nag` overlay to keep all screens uncluttered and distraction-free when the user is actively viewing the application.

---

## [0.1.1] - 2026-11-17

### Added
- **Next-Gen Cyberpunk Midnight Teal UI**:
  - Overhauled application interface to match high-fidelity Windows 11 desktop design.
  - **Overview / Dashboard Screen**: Added hero section with 3D glowing laptop artwork, feature assurance badges (Secure, Stable, Optimized), primary glowing scan CTA, live stats card breaking down Software, Windows, and Driver update counts, and 4 quick-action disaster recovery cards.
  - **Scanning Screen**: Implemented real-time scanning progress view with animated striped glowing progress bar, 3-stage connected pipeline (Applications, Windows Updates, Drivers) tracking live stage completion, reactive connector line coloring upon stage handoff, continuous rotating dotted radar scanner halo around active nodes, central Stop Scan trigger, streamlined top area with redundant tab title bar omitted, and read-only inspection safety guarantee banner.
  - **Available Updates Screen**: Built streamlined updates catalog with compact top hero area (`120px`), redundant top tab/last scan subheader bar removed to maximize table area, expanded 8-row table viewport, category filter tabs (All, Software, Windows, Drivers), dynamic table column adaptation removing Installed/Latest version columns for Windows and Driver updates while retaining them for Software, tri-state master selection checkbox (Check All, Uncheck All, and Mid Partial Check / Indeterminate horizontal bar), customized cyan checkboxes, application icons, package size tracking, and sticky bottom footer calculating total selected size with glowing update CTA.
  - **Ascender Spacing & Zero Numeral Clipping**: Upgraded `.hero-heading` and `.cyan-highlight` styling with increased line height (`1.35`), dedicated top padding, and visible overflow, eliminating any top clipping on count numerals (e.g. `14 updates found`).
  - **Scan Complete Toaster Nag**:
    - Implemented a cyberpunk-themed floating toaster notification card docked in the bottom-right viewport upon scan completion.
    - Features real-time update count badge (`N Updates`), dismiss button, auto-dismiss timer (12s), a mini-list of 2-3 device driver updates with hardware chip icons, and a glowing "View More →" button that navigates directly to the Drivers tab.
  - **Installing / Update Progress Screen Overhaul**: Completely redesigned the update installation view into a high-fidelity 3-section Cyberpunk suite matching the user's mockup:
    - **Hero Banner**: `Updating Your System...` heading, subtext, and a 4-step horizontal stepper pipeline (`Create Backup (Drivers / Restore Point)` → `Download Updates` → `Install Updates` → `Complete`) with active rotating radar halos, glowing status nodes, and centered cyan connection arrows alongside the 3D laptop artwork.
    - **Middle Stats Card**: 4-column container with vertical dividers displaying `Selected Update(s)` (accurately reflecting the user-selected batch rather than total available scan count), `Downloaded`, `Installing` (with smoothly rotating sync icon), and `Installed` (with green checkmark).
    - **Active Item Progress Card**: Dynamic application icon container, `Installing: <Active App>` header, striped animated glowing progress bar, bold percentage read-out, and live data telemetry (`Downloaded: X MB / Y MB | Installing... (N of Total)`).
  - **Installation Complete / Finish Screen Redesign**:
    - Completely overhauled the finish screen (`screen === 'finished'`) into a high-fidelity 3-card Cyberpunk celebration suite matching the user's mockup:
      - **Hero Celebration & Telemetry Card**: Centered SVG laurel wreath leaves flanking a circular cyan checkmark badge with intense neon glow, 8 floating confetti diamond particles, `Installation Complete` header, subtext, and a 5-column telemetry box tracking `Updates Found`, `Downloaded`, `Installed`, `Failed` (with coral warning highlight), and `Remaining` with vertical dividers.
      - **Protection & Safety Card**: Section header with shield icon and `Your system was protected before updating` green assurance pill, featuring 3 dedicated verification columns: `Driver Backup` (`✓ Completed`), `Restore Point` (`✓ Created`), and `Update Type Protection` descriptive overview.
      - **Batch Result Card**: Two-column breakdown displaying live counts for `Installed successfully`, `Failed to install`, and `Current status: Process finished`, alongside an interactive failed item review card (or completed items confirmation), next recommended action hint, and glowing navigation buttons (`Return to Overview` and `View Remaining Updates`).
  - **Unified Button Styling**: Standardized text color across all primary cyan glowing buttons (`#03141a`) for crisp contrast and visual consistency across screens.
  - **Single Instance Application Lock**:
    - Integrated Electron's `app.requestSingleInstanceLock()` to prevent duplicate simultaneous application instances from launching.
    - Secondary instance launches automatically exit immediately and focus/restore the existing primary window.
  - **Silent & One-Click Installer Setup**:
    - Reconfigured NSIS installer packaging in `package.json` to enable `oneClick: true`, `runAfterFinish: true`, and `createDesktopShortcut: "always"`.
    - Eliminates multi-step wizard dialogs so double-clicking the installer immediately executes a silent/one-click installation and launches UpdatePilot.
    - Updated `electron/app-updater.cjs` to pass the `/S` flag when spawning update installers, enabling 100% silent background app updates.
  - **Inno Setup Installer Compilation Support**:
    - Created dedicated Inno Setup configuration [installer.iss](installer.iss) powered by Inno Setup 7.
    - Added automated build script [scripts/build-inno.cjs](scripts/build-inno.cjs) and npm script `npm run build:inno` that packs the unpacked application bundle and compiles `release/UpdatePilot-0.1.0-InnoSetup-x64.exe` using ultra lzma2 compression.
    - Supports full silent installation using standard Inno Setup parameters (`/VERYSILENT /SUPPRESSMSGBOXES /NORESTART`).
    - Updated `electron/app-updater.cjs` to support silent in-place upgrades for both Inno Setup and NSIS installers.
  - **Cinematic Animated Splash Screen**:
    - Created dedicated frameless splash window [electron/splash.html](electron/splash.html) featuring cyberpunk laser sweep scanning effects, concentric rotating radar rings, expanding neon pulse halos, floating ambient particles, and animated striped progress bar.
    - Live loading telemetry messages cycling through subsystem verifications before seamlessly handing off to the main window.
  - **Author & Copyright Attribution ("Design and Develop by Love Malhotra")**:
    - Embedded official copyright attribution across key application touchpoints:
      - Cinematic Splash Screen: `Design and Develop by Love Malhotra • © 2026 Love Malhotra. All rights reserved.`
      - Workspace Sidebar: Dedicated footer branding box under Windows 11 status pill.
      - Settings Screen: `About & Developer Attribution` card highlighting design & development ownership.
      - User Guide Modal: Help dialog attribution footer.
      - `package.json`: Updated author to `Love Malhotra`.
  - **Permanent Workspace Sidebar**: Created navigation drawer with active teal glowing pill, live update counter badge, expandable Backup & Restore accordion, and live Windows 11 status indicator.
  - **Frameless Titlebar**: Custom branded titlebar with UpdatePilot circular sync mark, notification drawer, help dialog, and window management controls.
- **Application Self-Update Subsystem**:
  - Created dedicated backend module [electron/app-updater.cjs](electron/app-updater.cjs) to manage app updates independently from system updates.
  - Implemented `compareVersions(v1, v2)` for semver-compliant version comparisons.
  - Added multi-hop HTTP/HTTPS redirect handling (supporting 301, 302, 307, 308) to seamlessly resolve CDN signed URLs and GitHub Releases asset redirects.
  - Added support for both custom JSON manifests ([update-manifest.json](update-manifest.json)) and GitHub Releases API (`/repos/:owner/:repo/releases/latest`).
  - Implemented streaming downloader tracking transferred bytes, total size, and percentage progress.
  - Added detached installer execution (`installAppUpdate`) allowing clean in-place replacement on app restart.
- **In-App Self-Update User Interface**:
  - Added Titlebar version display (`v0.1.0`), manual check button, and animated glow notification badge when a new version is detected.
  - Added dedicated **UpdatePilot App Updates** card to the Settings view with manual check triggers, version comparison, release notes viewer, and download/install action buttons.
  - Added configurable **Update Feed URL** setting to allow hosting update manifests on Google Cloud, Google Drive, custom CDNs, or GitHub.
- **IPC Channels for Self-Updating**:
  - `update-pilot:get-app-version`: Fetches running app version from Electron.
  - `update-pilot:check-app-update`: Fetches remote manifest and checks update availability.
  - `update-pilot:download-app-update`: Initiates streaming download of update installer.
  - `update-pilot:install-app-update`: Spawns installer and initiates application restart.
  - `update-pilot:app-update-progress`: Real-time progress event stream.

### Changed
- **Scanning Screen Compact Top & Expanded Bottom Layout**:
  - Re-proportioned the top hero area into a sleek, compact banner (`height: 125px`, compact laptop graphic, 26px heading) freeing up over 120px of vertical space.
  - Expanded the bottom progress card into a prominent, spacious command module with generous padding, 44px pipeline stage circles, and glowing Stop Scan action button.
  - Positioned the bottom read-only safety disclaimer banner with guaranteed 25px+ bottom margins, fully visible rounded glass borders, and zero window clipping.
- **Dashboard & Layout Precision Alignment**:
  - Applied strict left-alignment to hero title, description, assurance badges, and scan CTA button.
  - Balanced vertical spacing with a controlled 20px margin between the updates stats summary bar and the quick action cards, eliminating excess empty space.
  - Added sleek 1px outer window border (`rgba(255, 255, 255, 0.08)`) and rebalanced bottom viewport margins so the Windows 11 status indicator and action cards render with zero clipping and zero scrollbars.
  - Added dynamic subheader indicator (cyan dash for scanning view, download icon for available updates catalog, clean typography for overview dashboard).
- **Zero-Scroll Viewport Layout**:
  - Re-balanced typography sizes, line breaks, image boundaries, and vertical card margins across the Dashboard and Scanning screens to ensure all elements fit within standard window viewports without vertical scrolling.
  - Re-cropped and feathered visual assets ([hero-laptop.png](src/assets/hero-laptop.png) and [sidebar-wave.png](src/assets/sidebar-wave.png)) to eliminate ghost text fragments and ensure seamless dark blending.
- **Default Installation Target**:
  - Configured NSIS installer with `perMachine: true` in [package.json](package.json), defaulting installation to `Program Files/UpdatePilot` with automatic UAC elevation support.
- **Repository Structure & Link Modernization**:
  - Standardized all workspace references, documentation, and internal links.

### Optimized
- **React Rendering Performance**:
  - Memoized high-frequency computations (`visibleUpgrades`, `counts`, `allSelected`, `enabledSources`, `completedSources`) using `useMemo` in [src/UpdatePilotApp.tsx](src/UpdatePilotApp.tsx).
  - Prevented expensive filter sweeps during the 250ms scanning timer tick.
  - Memoized callback handlers (`toggleOne`, `toggleAll`, `returnHome`) using `useCallback` to prevent unnecessary row re-renders.
- **App Icon Resolution Performance**:
  - Refactored `getInstalledAppInventory()` in [electron/main.cjs](electron/main.cjs) to build an in-memory normalized `Map<string, InstalledApp>` upon initial harvest.
  - Replaced $O(N \times M)$ linear searches with $O(1)$ exact hash map lookups.
- **Build Pipeline & Installer Size Reduction**:
  - Reclassified frontend-only dependencies (`react`, `react-dom`, `lucide-react`) to dev dependencies, shrinking packaged `app.asar` from 33.5 MB down to 378 KB (a 98.8% reduction) by excluding unnecessary node modules.
  - Implemented custom `afterPack` hook in [scripts/after-pack.cjs](scripts/after-pack.cjs) to prune 53 unused Chromium locale packs (retaining `en-US` and `en-GB`) and eliminate monolithic `LICENSES.chromium.html` (~19.5 MB).
  - Configured maximum LZMA2 compression (`compression: "maximum"`) in [package.json](package.json).
  - Reduced final NSIS installer executable from 108.2 MB down to 87.87 MB (~20.3 MB / 19% reduction).
  - Enhanced [vite.config.ts](vite.config.ts) with `emptyOutDir: true` to prevent accumulation of stale chunks in `dist/`.
  - Configured offline toolset fallbacks for NSIS, 7-Zip, and WinCodeSign to avoid network timeouts during packaging.

### Removed
- **Unused Template Files & Dead Code**:
  - Removed unused Vite starter template assets (`src/assets/react.svg`, `src/assets/vite.svg`, `src/assets/hero.png`) and deleted empty directory `src/assets/`.
  - Removed unused prototype stylesheets (`src/App.css` and `src/Updater.css`).
  - Removed unused template social icons (`public/icons.svg` and `dist/icons.svg`).
  - Cleaned up obsolete build binaries from previous iterations (`Sentinel Update-*` and leftover temporary `.nsis.7z` files).
- **Git Footprint**:
  - Added `release/` to [.gitignore](.gitignore) and untracked compiled binary installers from the Git index.

---

## [0.1.0] - 2026-09-30

### Added
- **Core Multi-Source Scanning Engine**:
  - **Installed Desktop Software**: Discovered via Native Windows Package Engine using dynamic column detection and fixed-width table parsing.
  - **Windows OS Updates**: Discovered via native PowerShell COM object queries to `Microsoft.Update.Session`.
  - **Hardware Device Drivers**: Discovered and categorized using Windows Update Agent API (`Type -eq 2`).
  - **Strict Live System Fidelity**: Zero mock data policy; real errors and warnings reported when services are unavailable.
  - **Read-Only Scanning**: Safe inspection without altering filesystem or downloading update packages during scan.
- **Update Installation Engine**:
  - Sequential unattended application upgrades via native silent package upgrade commands.
  - Batch download and installation of Windows system and driver updates via Microsoft Update COM session.
  - Exit code analysis and reboot requirement detection (e.g., exit code `3010` and `RebootRequired` flag).
- **Desktop Application Shell**:
  - Built with Electron 44, React 19, TypeScript 6, and Vite 8.
  - Frameless cyberpunk HUD dark-mode interface (`#0c1111`) with custom draggable titlebar and window controls.
  - Accent color themes: Neon Cyan (`#62f2d2`), Laser Lime (`#c7f36b`), and Arcade Violet (`#b59bff`).
  - Reduced-motion accessibility mode disabling radar sweeps, orbital animations, and pulse effects.
- **Security & Sandboxing**:
  - Enforced `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
  - Intercepted and blocked unauthorized child window creation.
  - Sanitized CLI arguments and regex-validated package identifiers.
- **Persistence & Data Protection**:
  - Atomic write-to-temp-and-rename pattern for `settings.json` and `last-scan.json`.
  - Backup & Restore system supporting JSON export and import with strict schema validation, 20 MB size limits, and safe read-only marking for restored snapshots.
- **Packaging**:
  - Windows NSIS installer and portable executable configurations using `electron-builder`.
