# UpdatePilot

**Find. Update. Maintain.**

UpdatePilot is a modern Windows desktop utility designed to scan, update, and maintain third-party software, Windows OS components, and hardware device drivers. Featuring a frameless **Midnight Cyberpunk Teal HUD** interface (1020x720 window, zero outer scrolling), it integrates real-time hardware diagnostics, driver backup/restore tools, an IObit-inspired Hotfix Suite, and a single-file white-label rebranding system.

---

## 📖 Comprehensive Documentation

Full technical blueprints, architectural guides, and API contracts are available in the [Doc](./Doc/README.md) directory:

- **[Documentation Hub](./Doc/README.md)**: Complete guide index and project overview.
- **[Architecture & System Design](./Doc/ARCHITECTURE.md)**: Multi-process model, sandbox boundaries, and concurrency.
- **[Tools & System Hotfix Suite](./Doc/TOOLS_HOTFIX_SUITE.md)**: Hardware diagnostics, audio restarts, PnP reloads, and network resets.
- **[White-Label & Rebranding Guide](./Doc/WHITE_LABEL_GUIDE.md)**: Single-file brand configuration and automated prebuild synchronization.
- **[System Information Subsystem](./Doc/SYSTEM_INFO.md)**: 8-tab hardware specification viewer, real-time CPU waveform, and text report export.
- **[Multi-Vendor OEM Driver Database](./Doc/OEM_MULTIVENDOR_DRIVER_DATABASE.md)**: Matches hardware with official HP, Dell, Lenovo, Toshiba, ASUS, Acer, and component CDNs.
- **[Verified & WHQL-Certified Sources](./Doc/WHQL_CERTIFIED_SOURCES.md)**: Cryptographic signature checks, WHQL testing validation, and zero unsigned driver guarantees.
- **[Business Model & Licensing](./Doc/BUSINESS_MODEL_AND_LICENSING.md)**: Freemium model, PRO activation, 1-Click Update All batch gating, and tray promo toasts.
- **[Offline Driver Updater](./Doc/OFFLINE_DRIVER_UPDATER.md)**: 3-step offline driver update workflow for computers without Internet.
- **[System Settings Suite](./Doc/SYSTEM_SETTINGS_SUITE.md)**: Centralized configuration for general settings, scan rules, drivers safety, ignored items, and auto-scheduler.
- **[Installer & Packaging Pipeline](./Doc/INSTALLER_AND_PACKAGING.md)**: Inno Setup modern cyber-teal wizard, automated artwork generation, and silent deploy switches.
- **[Scan & Update Lifecycle](./Doc/SCAN_AND_UPDATE_LIFECYCLE.md)**: Native application catalog engine, Windows Update COM agent, and installation pipeline.
- **[IPC API Reference](./Doc/IPC_API_REFERENCE.md)**: Specification of all Inter-Process Communication channels and data schemas.
- **[Components & Module Breakdown](./Doc/COMPONENTS_AND_MODULES.md)**: Codebase tour covering backend CJS modules, React components, and scripts.
- **[Storage, Backup & Restore](./Doc/STORAGE_AND_BACKUP.md)**: DISM driver backups, restore points, offline profiles, and atomic file writes.
- **[UI & Styling System](./Doc/UI_AND_STYLING.md)**: Frameless window controls, color wheel with reset, 3-tile Overview redesign, and design tokens.
- **[Getting Started & Development](./Doc/GETTING_STARTED.md)**: Local setup, dev commands, and packaging with Inno Setup & Electron Builder.
- **[Contributing & Security Guidelines](./Doc/CONTRIBUTING_AND_SECURITY.md)**: Zero mock data policy, context isolation, and code standards.
- **[Project Changelog](./CHANGELOG.md)**: Complete chronological history of updates, additions, and optimizations.

---

## 🚀 Key Features

* **5-in-1 Unified Scanner**: Discovers updates across third-party desktop software, Windows OS updates, hardware device drivers, game runtimes & components, and missing problem devices in a single scan.
* **Game Drivers & PC Gaming Components Scanner**: Detects and updates Visual C++ (2008-2013), XNA Framework 4.0, OpenAL, PhysX, and GPU game-ready drivers.
* **Missing Problem Devices Detection**: Pinpoints PnP devices with Problem Codes (Code 10/28/43) and maps clean OEM/WHQL remediation packages.
* **Tools & System Hotfix Suite**:
  * **Fix No Sound**: Restarts `AudioEndpointBuilder` & `AudioSrv` services and restores audio endpoints.
  * **Fix Device Error**: Scans PnP devices with Problem Codes (Code 10/28/43) and resets affected hardware instances.
  * **Clean Invalid Device**: Purges disconnected/ghost PnP device records from the system.
  * **Fix Network Failure**: Flushes DNS (`ipconfig /flushdns`), resets Winsock (`netsh winsock reset`), and resets TCP/IP stack (`netsh int ip reset`).
  * **Fix Bad Resolution**: Detects GPU output and launches native Windows display resolution settings.
  * **Fix Missing Game DLLs**: Verifies DirectX runtimes and Visual C++ 2015–2022 redistributables.
  * **Fix Incompatible Drivers**: Audits driver packages for architecture and signature compatibility.
  * **Offline Driver Updater**: Exports hardware profiles (`.json`) for updating drivers on PCs without Internet.
* **System Information**: 8-tab detailed hardware inspector (Overall, OS, Processor, Memory, Display, Drives, Network, Other) with live CPU waveform monitor and text report export.
* **Driver Backup & Restore**: DISM third-party driver archiving, Windows System Restore points creation, and rollbacks.
* **Overview 3-Tile Redesign**: Balanced layout with one-line taglines and animated action buttons revealing on hover.
* **Custom Color Wheel & Cyan Reset**: Full custom accent picker with hex input and an instant reset button to default cyan (`#2dd4bf`).
* **24-Language Global Support**: Complete native translations across 24 world languages (Simplified & Traditional Chinese, Danish, Dutch, English, Finnish, French, German, Greek, Italian, Japanese, Korean, Norwegian, Polish, Portuguese PT/BR, Russian, Spanish, Swedish, Turkish, Hungarian, Romanian, Czech, and Arabic with RTL).
* **Automated White-Labeling**: Rebrand the entire application (names, company, publisher, URLs, installer) from `config/brand-config.json`.
* **Zero Mock Data**: Reflects only live operating system data without synthetic placeholders.

---

## 💻 Development & Building

### Run in Development
```sh
npm install
npm run dev
```
In a second terminal:
```sh
npm run desktop
```

### Rebranding & White-Label Sync
```sh
npm run prebuild
```

### Static Analysis
```sh
npm run lint
```

### Build Inno Setup Installer (Recommended)
```sh
npm run build:inno
```

### Build NSIS & Portable Executables
```sh
npm run build:win
```
The resulting installers and binaries are generated in the `release/` directory.
