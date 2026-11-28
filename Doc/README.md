# UpdatePilot Documentation Suite

Welcome to the **UpdatePilot** technical documentation repository. This directory provides comprehensive architectural blueprints, subsystem deep-dives, IPC contracts, hardware diagnostic workflows, and operational guides.

---

## 📖 Master Documentation Index

| Module / Guide | Description | Working Diagrams |
| :--- | :--- | :--- |
| **[Architecture & Design](./ARCHITECTURE.md)** | Multi-process system architecture, Electron IPC bridge, security boundaries, and concurrency management. | Multi-Process Architecture Flowchart, IPC Sequence Diagram |
| **[Components & Modules](./COMPONENTS_AND_MODULES.md)** | Comprehensive directory tree, frontend React component hierarchy, and backend CJS module breakdown. | Component Hierarchy & Navigation Flowchart |
| **[Scan & Update Lifecycle](./SCAN_AND_UPDATE_LIFECYCLE.md)** | Triple-Engine scanning pipeline (Applications, Windows Updates, Hardware Drivers), state machine, and icon resolution. | Triple-Engine Sequence Diagram, Update State Machine |
| **[Tools & System Hotfix Suite](./TOOLS_HOTFIX_SUITE.md)** | Real-time diagnostic and repair suite: Audio dropouts, PnP device errors, invalid ghost hardware cleanup, network resets, resolution fixes, game DLLs, and driver cache staging purge. | Hotfix Engine Architecture, 5-Phase Modal State Machine |
| **[Multi-Vendor OEM Driver Database](./OEM_MULTIVENDOR_DRIVER_DATABASE.md)** | Multi-vendor OEM driver engine matching HP SoftPaq, Dell, Lenovo, Toshiba/Dynabook, ASUS, Acer, Intel, NVIDIA, Realtek, and AMD CDNs. | OEM Discovery & Matching Flowchart |
| **[Verified & WHQL-Certified Sources](./WHQL_CERTIFIED_SOURCES.md)** | Microsoft WHQL testing criteria, Authenticode signature verification, catalog `.cat` integrity, and zero unsigned driver safety policies. | WHQL Verification & Safety Gate Flowchart |
| **[Business Model & Licensing](./BUSINESS_MODEL_AND_LICENSING.md)** | Freemium architecture, PRO activation, 1-Click Update All batch gating, notifications drawer deal card, zero-scroll modal dialogs, and offline license validation. | Feature Matrix Flowchart, Licensing User State Machine |
| **[Offline Driver Updater](./OFFLINE_DRIVER_UPDATER.md)** | 3-step offline driver update workflow for air-gapped target computers or fresh Windows installations without network drivers. | 3-Phase Offline Sequence Diagram |
| **[System Settings Suite](./SYSTEM_SETTINGS_SUITE.md)** | Centralized configuration for General, Scan Filters, Drivers Safety, Ignored Items, Network Proxy, Scheduler, and Accent Color Picker with Reset. | Settings State & Persistence Architecture Flowchart |
| **[Storage, Backup & Restore](./STORAGE_AND_BACKUP.md)** | Persistent storage schemas (`settings.json`, `last-scan.json`), DISM driver backups (`Export-WindowsDriver`), Windows System Restore checkpoints, and atomic writes. | Backup & Rollback Subsystem Flowchart |
| **[System Information Subsystem](./SYSTEM_INFO.md)** | In-depth 8-tab hardware diagnostics viewer, real-time animated CPU usage waveform gauge, and text report exporter. | System Info Architecture Graph, Live CPU Polling Sequence |
| **[UI & Styling System](./UI_AND_STYLING.md)** | Frameless window controls, Midnight Cyberpunk Teal HUD tokens, zero-scroll guarantee, real-time dynamic count indicators, and custom scrollbars. | UI Layout & Modal Hierarchy Flowchart |
| **[Installer & Packaging Pipeline](./INSTALLER_AND_PACKAGING.md)** | Modern Inno Setup Cyber-Teal wizard, automated asset generation (`scripts/generate-installer-art.cjs`), compression, and silent install switches. | Production Packaging Pipeline Flowchart |
| **[White-Label & Rebranding Guide](./WHITE_LABEL_GUIDE.md)** | Single-file branding automation (`config/brand-config.json` & `scripts/sync-brand.cjs`) to customize app name, company, URLs, and icons. | White-Label Synchronization Pipeline |
| **[IPC API Reference](./IPC_API_REFERENCE.md)** | Complete specification of all 51 Inter-Process Communication channels, schemas, and 9 real-time event streams. | IPC Bridge Architecture Diagram |
| **[Getting Started & Development](./GETTING_STARTED.md)** | Environment setup, dual-terminal development, linting, TypeScript compilation, and distribution packaging. | Development Lifecycle Flowchart |
| **[Test Cases Study & Testing Checklist](./TEST_CASES_AND_TESTING_CHECKLIST.md)** | Exhaustive quality assurance test cases study across all 5 domains, live VM validation scenarios, and pre-release QA checklist. | QA Lifecycle Architecture, Selective Restore Sequence, Issue-Driven Modal Flowchart |
| **[Contributing & Security Guidelines](./CONTRIBUTING_AND_SECURITY.md)** | Development principles, Zero-Mock-Data policy, strict read-only scanning, Electron sandboxing, and code standards. | Security Boundary Flowchart |
| **[Project Changelog](../CHANGELOG.md)** | Chronological history of all releases, features, optimizations, hotfixes, and bug fixes. | Version Release History |

---

## 🚀 Architectural Pillars

1. **Strictly Read-Only Scanning**:
   Scanning the system never mutates files, alters registry entries, or triggers unintended installations.
2. **Zero Mock Data Policy**:
   UpdatePilot reflects exclusively real, live operating system telemetry queried directly from native APIs and WMI/CIM providers.
3. **Verified WHQL Drivers Only**:
   Driver updates are sourced strictly from verified PC manufacturer CDNs and Microsoft-certified WHQL catalogs.
4. **Zero-Scroll Frameless UI**:
   Every modal dialogue and screen view is engineered with proportional layouts that fit completely inside the 1020x720 shell with no disruptive vertical scrollbars.
5. **Instant White-Labeling**:
   Rebrand the entire application, updater feeds, and installer metadata from a single `config/brand-config.json` file.
