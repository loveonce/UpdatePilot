# UpdatePilot Getting Started & Development Guide

This guide walks you through setting up your development environment, running UpdatePilot locally, synchronizing white-label configuration, building production installers, and troubleshooting common issues.

---

## 1. Development Lifecycle Flowchart

```mermaid
flowchart TD
    CloneRepo["git clone <repo> && npm install"]
    Prebuild["npm run prebuild (Sync Brand Config)"]
    
    CloneRepo --> Prebuild
    
    subgraph LocalDev["Development Iteration"]
        Term1["Terminal 1: npm run dev (Vite Dev Server)"]
        Term2["Terminal 2: npm run desktop (Electron Shell)"]
        Term1 <--> Term2
    end
    
    Prebuild --> LocalDev
    
    subgraph QualityCheck["Quality Assurance"]
        Lint["npm run lint (Oxlint Static Analysis)"]
        Typecheck["npm run build (TypeScript tsc -b)"]
        Lint --> Typecheck
    end
    
    LocalDev --> QualityCheck
    
    subgraph Packaging["Packaging & Release"]
        PackBinaries["npm run build:pack (Stage release/win-unpacked)"]
        InnoBuild["npm run build:inno (Compile Inno Setup Installer)"]
        PackBinaries --> InnoBuild
    end
    
    QualityCheck --> Packaging
```

---

## 2. Prerequisites

Before running or building UpdatePilot, ensure your development machine meets the following requirements:

* **Operating System**: Windows 10 (Version 1809 / Build 17763 or newer) or Windows 11.
* **Node.js**: Node.js 20 LTS or later (with `npm` v10+).
* **Native Windows Package Manager / App Installer**: Included by default on modern Windows 10 and 11.
* **PowerShell**: PowerShell 5.1 or PowerShell 7+ (used for native Windows Update COM and PnP hardware queries).
* **Inno Setup (Optional for Inno Installer)**: Inno Setup 6+ installed at `C:\Program Files (x86)\Inno Setup 6\ISCC.exe` for compiling production installers.

---

## 3. Installation & Setup

Clone the repository and install all dependencies:

```sh
# Clone repository
git clone <repository-url>
cd SoftwareUpdater

# Install dependencies
npm install
```

---

## 4. Running in Development Mode

Running UpdatePilot in development requires two terminal instances:

### Terminal 1: Start the Vite Dev Server
```sh
npm run dev
```
* Starts the Vite local development server at `http://localhost:5173`.
* Supports Hot Module Replacement (HMR) for rapid UI iteration.

### Terminal 2: Launch the Electron Shell
```sh
npm run desktop
```
* Spawns the Electron application window connecting directly to the local Vite dev server.

---

## 5. White-Label Synchronization & Static Analysis

### White-Label Prebuild Hook
```sh
npm run prebuild
```
Executes `scripts/sync-brand.cjs`, reading [config/brand-config.json](../config/brand-config.json) and automatically updating `src/brandConfig.ts`, `package.json`, `installer.iss`, `index.html`, and `release/manifest.json`.

### Static Analysis with Oxlint
```sh
npm run lint
```
Runs [Oxlint](https://oxc.rs/), providing sub-second static analysis and linting across JavaScript and TypeScript files.

### TypeScript Compiler & Bundling
```sh
npm run build
```
Runs `tsc -b` to typecheck all code against `src/electron.d.ts` and bundles production assets via Vite.

---

## 6. Packaging Windows Executables & Installers

### Inno Setup 1-Click Modern Installer
```sh
npm run build:inno
```
* Compiles the high-ratio compressed standalone installer `release/UpdatePilot-0.1.0-InnoSetup-x64.exe` using Inno Setup 6.
* *Note: Run only when you intend to produce the release installer.*
