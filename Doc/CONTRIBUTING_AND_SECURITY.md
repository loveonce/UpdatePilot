# UpdatePilot Contributing & Security Guidelines

This guide details code standards, security principles, architectural constraints, and contribution practices for developers working on UpdatePilot.

---

## 1. Security Architecture & Process Boundaries

```mermaid
flowchart TD
    subgraph SandboxedRenderer["Renderer Process (Chromium Sandbox)"]
        UI["React UI (UpdatePilotApp.tsx, Components)"]
        PreloadAPI["window.updatePilot (contextBridge)"]
        UI --> PreloadAPI
    end

    subgraph SecurityBoundary["Strict Security Boundary"]
        PreloadAPI -->|"IPC Invoke / Event Stream"| IPC_Channel["Electron IPC Bridge"]
    end

    subgraph PrivilegedMain["Main Process (Node.js & Native OS)"]
        IPC_Channel --> Dispatcher["IPC Handler Validation"]
        Dispatcher --> NativeAPIs["Native OS Services"]
        
        NativeAPIs --> COM["Microsoft.Update.Session (COM API)"]
        NativeAPIs --> PnP["PnP Hardware Utilities (pnputil.exe)"]
        NativeAPIs --> WMI["CIM / WMI (Win32_OperatingSystem, etc.)"]
        NativeAPIs --> Net["Windows Network Stack (netsh / ipconfig)"]
    end
```

---

## 2. Core Engineering Principles

When contributing code to UpdatePilot, adhere strictly to these non-negotiable principles:

### 2.1. Zero Mock Data Policy
* **Live System Fidelity**: UpdatePilot must **never** substitute synthetic, demo, placeholder, or mock updates when a scan fails or returns empty results.
* **Transparent Diagnostics**: If a scan encounters an error (e.g., package manager timeout, disabled Windows Update Agent), report clear diagnostics and warnings to the user.
* **Hardware & Tools Realism**: Hardware diagnostics in the Tools and System Information screens must query real operating system APIs (PnP hardware status, CIM/WMI classes, netsh, and audio endpoints). Never fabricate mock error counters or fake device names.

### 2.2. Strict Separation of Scanning & Execution
* **Scanning is Read-Only**: The scan phase must never modify the filesystem, register services, download update payload files, or execute installers.
* **Explicit User Confirmation**: Update execution must be initiated only after explicit user interaction and native confirmation dialogs.

### 2.3. White-Label Configuration Integrity
* **No Hardcoded Brand Strings**: Never hardcode the application name, company name, copyright notice, or support URLs directly into React components or HTML files.
* **Consume Single Source of Truth**: All components must import values from `src/brandConfig.ts`, which is automatically generated from [config/brand-config.json](../config/brand-config.json).

---

## 3. Electron Security Checklist

UpdatePilot enforces Electron's most stringent security recommendations:

* [x] **Context Isolation**: Must remain enabled (`contextIsolation: true`).
* [x] **Node Integration**: Must remain disabled (`nodeIntegration: false`).
* [x] **Renderer Sandbox**: Must remain enabled (`sandbox: true`).
* [x] **Child Window Restrictions**: All new window creation attempts must be intercepted and denied via `setWindowOpenHandler(() => ({ action: 'deny' }))`.
* [x] **No Shell Injection**: Never execute commands by concatenating raw, unsanitized user or package inputs into shell strings. Always pass parameters as arguments via `execFile` or use base64-encoded PowerShell script blocks.

---

## 4. Code Quality & Standards

### 4.1. Static Analysis & Build Verification
All pull requests and code modifications must pass:
```sh
npm run lint
npm run build
```
* **Linter**: Oxlint enforces standard JavaScript/TypeScript practices and prevents common anti-patterns.
* **Type Safety**: TypeScript compiler (`tsc -b`) must pass with 0 errors and 0 warnings.

### 4.2. Architecture Conventions
* **CommonJS for Main Process**: All modules inside `electron/` must use CommonJS (`.cjs` extension) to guarantee compatibility with Electron's Node runtime.
* **ES Modules for Renderer**: Code in `src/` uses modern ES Modules (`.ts`, `.tsx`), bundled via Vite.
* **Atomic I/O**: File writes to disk must use the atomic temporary-file-and-rename pattern provided by `writeJsonFile()`.
