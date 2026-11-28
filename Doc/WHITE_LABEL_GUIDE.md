# UpdatePilot White-Label & Rebranding Guide

UpdatePilot includes a turnkey **White-Label Automation Subsystem** that allows software vendors, MSPs, and enterprises to rebrand the entire application (name, company, author, support URLs, updater manifests, installer scripts, and logos) from a single configuration file without writing or editing source code.

---

## 1. Single Source of Truth: `config/brand-config.json`

All branding properties are defined in [config/brand-config.json](../config/brand-config.json):

```json
{
  "appName": "UpdatePilot",
  "appSlug": "updatepilot",
  "companyName": "Love Malhotra",
  "tagline": "Find. Update. Maintain.",
  "supportEmail": "support@updatepilot.app",
  "appVersion": "0.1.0",
  "urls": {
    "officialWebsite": "https://updatepilot.app",
    "documentation": "https://updatepilot.app/docs",
    "support": "https://updatepilot.app/support",
    "privacyPolicy": "https://updatepilot.app/privacy",
    "termsOfService": "https://updatepilot.app/terms",
    "releaseNotes": "https://updatepilot.app/releases",
    "updateFeedUrl": "https://updatepilot.app/api/update-manifest.json",
    "contact": "https://updatepilot.app/contact",
    "buyPro": "https://updatepilot.app/pro"
  },
  "installer": {
    "appId": "{{E3D062C9-4C4F-4C8E-8C4D-2B2E9D4C0E1A}}",
    "outputExeName": "UpdatePilot-Setup",
    "defaultDirName": "UpdatePilot"
  }
}
```

---

## 2. Automated Synchronization Engine

```mermaid
flowchart TD
    Config["config/brand-config.json (Single Source of Truth)"]
    SyncScript["scripts/sync-brand.cjs (Prebuild Hook)"]
    
    Config --> SyncScript
    
    SyncScript --> BrandTS["src/brandConfig.ts (Strongly-Typed React Module)"]
    SyncScript --> PackageJson["package.json (Electron Metadata)"]
    SyncScript --> InnoSetup["installer.iss (Inno Setup Script Variables)"]
    SyncScript --> IndexHtml["index.html (Document Title & Meta Tags)"]
    SyncScript --> ManifestJson["release/manifest.json (Self-Update Feed)"]
    
    subgraph WhiteLabelTooling["White-Label Packaging Tooling"]
        BatchScript["white-label/compile-whitelabel.bat"]
        PowerShellScript["white-label/compile-whitelabel.ps1"]
        BatchScript --> PowerShellScript
        PowerShellScript --> SyncScript
    end
```

### Files Automatically Synchronized:

| Target File | Injected / Updated Properties |
| :--- | :--- |
| **`src/brandConfig.ts`** | Strongly-typed TypeScript configuration object imported directly by React UI components. |
| **`package.json`** | `name`, `productName`, `description`, `author`, `build.appId`, and `build.productName`. |
| **`installer.iss`** | `#define MyAppName`, `#define MyAppPublisher`, `#define MyAppURL`, `#define MyAppExeName`, and `#define OutputBaseFilename`. |
| **`index.html`** | Document `<title>`, `<meta name="description">`, and `<meta name="author">`. |
| **`release/manifest.json`** | Release metadata, product title, and download release URLs. |

---

## 3. Logo & Visual Asset Replacement

To customize the visual branding, replace the default asset files:

| Asset Path | Resolution / Format | Usage |
| :--- | :--- | :--- |
| **`public/logo.png`** | 512x512 PNG | High-resolution logo loaded by the application window. |
| **`src/logo.png`** | 256x256 PNG | Bundled UI logo rendered in the top titlebar and About modal. |
| **`build/icon.ico`** | Multi-size ICO (16x16 to 256x256) | Windows taskbar icon, desktop shortcut, and installer executable icon. |

---

## 4. White-Label Automation Script

For standalone distributors, the `white-label/` directory provides independent automation scripts:
* **`white-label/compile-whitelabel.ps1`**: Reads `white-label/brand-config.json`, copies assets from `white-label/assets/`, runs the prebuild synchronizer, and builds the standalone installer.
* **`white-label/compile-whitelabel.bat`**: Double-clickable Windows batch script that invokes PowerShell with execution bypass for seamless execution.
