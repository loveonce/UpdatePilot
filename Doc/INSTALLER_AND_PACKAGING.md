# Installer & Packaging Pipeline

This document details UpdatePilot's production build, distribution packaging, and the modern **Inno Setup Cyber-Teal Wizard** architecture.

---

## 1. Packaging Pipeline Flowchart

```mermaid
flowchart TD
    subgraph SourceCode["Source Code & Brand Configuration"]
        BrandConfig["config/brand-config.json"]
        SrcCode["React 19 + TypeScript (src/)"]
        ElectronCJS["Electron Main Runtime (electron/)"]
    end

    subgraph PrebuildStage["Prebuild & Synchronization Hook"]
        BrandConfig --> SyncScript["scripts/sync-brand.cjs"]
        SyncScript --> GenBrandTS["src/brandConfig.ts"]
        SyncScript --> UpdatePkg["package.json"]
        SyncScript --> UpdateIss["installer.iss"]
        SyncScript --> UpdateHtml["index.html"]
        SyncScript --> UpdateManifest["release/manifest.json"]
    end

    subgraph CompileStage["Compilation & Asset Bundling"]
        SrcCode --> ViteBuild["Vite 8 Bundler (npm run build)"]
        GenBrandTS --> ViteBuild
        ViteBuild --> DistFolder["dist/ (HTML, JS, CSS, Assets)"]
    end

    subgraph PackStage["Electron Binary Staging"]
        DistFolder --> ElectronBuilder["electron-builder (dir target)"]
        ElectronCJS --> ElectronBuilder
        ElectronBuilder --> WinUnpacked["release/win-unpacked/ (Executables & DLLs)"]
    end

    subgraph InstallerStage["Inno Setup Wizard Generation"]
        WinUnpacked --> InnoCompiler["Inno Setup 6 (ISCC.exe)"]
        UpdateIss --> InnoCompiler
        ArtGen["scripts/generate-installer-art.cjs"] --> BgPng["build/installer-bg.png (Cyber-Teal Canvas Art)"]
        BgPng --> InnoCompiler
        
        InnoCompiler --> FinalExe["release/UpdatePilot-0.1.0-InnoSetup-x64.exe"]
    end
```

---

## 2. Inno Setup Modern Cyber-Teal Wizard

UpdatePilot uses an optimized Inno Setup script ([installer.iss](../installer.iss)) to deliver a lightweight, single-executable installer with custom branding:

### 2.1. Key Configuration Attributes
* **Compression**: High-ratio LZMA2 compression (`Compression=lzma2/ultra64`, `SolidCompression=yes`) yielding an installer under 80MB.
* **Modern Wizard Style**: Configured with `WizardStyle=modern`, `WizardResizable=no`, and custom cyber-teal background banners.
* **Privilege Elevation**: `PrivilegesRequired=admin` ensures proper registration of system services, PnP driver tools, and UAC elevation.
* **Custom Background Graphic**: `build/installer-bg.png` is dynamically rendered with dark radial gradients and cyan circuit vectors via `scripts/generate-installer-art.cjs`.

### 2.2. Command-Line Installation Switches
The installer supports standard automated deployment parameters for system administrators and MSPs:

| Flag | Function |
| :--- | :--- |
| **`/SILENT`** | Installs with background progress bar without user wizard prompts. |
| **`/VERYSILENT`** | Completely hidden headless installation (ideal for remote deployment). |
| **`/SUPPRESSMSGBOXES`** | Suppresses reboot or confirmation dialogs. |
| **`/NORESTART`** | Prevents automatic machine reboot if a driver demands a restart. |
| **`/DIR="C:\Path"`** | Overrides default installation directory (`%ProgramFiles%\UpdatePilot`). |

---

## 3. Build Scripts & Execution

| Script Command | Purpose |
| :--- | :--- |
| **`npm run prebuild`** | Runs `scripts/sync-brand.cjs` to synchronize brand configuration across all project files. |
| **`npm run build`** | Runs `tsc -b` and `vite build` to bundle frontend assets to `dist/`. |
| **`npm run build:pack`** | Stages the Electron binaries in `release/win-unpacked/` using `electron-builder --dir`. |
| **`npm run build:inno`** | Invokes Inno Setup (`ISCC.exe`) to compile the final `.exe` installer. *(Run only when explicitly requested by user).* |
| **`npm run build:art`** | Executes `scripts/generate-installer-art.cjs` to re-generate the modern installer background graphics. |
