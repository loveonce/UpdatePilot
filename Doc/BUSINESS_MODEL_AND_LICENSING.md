# Business Model & Licensing Architecture

UpdatePilot implements a **Freemium Business Model** designed to offer essential maintenance utilities to all users while providing power features for licensed PRO members.

---

## 1. Licensing & Feature Matrix

```mermaid
flowchart TD
    subgraph UserTiers["User Editions"]
        FreeTier["FREE Edition"]
        ProTier["PRO Edition (Lifetime / Subscription)"]
    end

    subgraph FreeCapabilities["Free Edition Capabilities"]
        F1["Full Multi-Category Scanning (Apps, Windows, Drivers)"]
        F2["Individual / Single-Item Updates (Manual Click Per Item)"]
        F3["Complete Tools & Hotfix Suite Diagnostics & Fixes"]
        F4["8-Tab Hardware System Information Viewer & Export"]
        F5["Standard Download Speeds"]
    end

    subgraph ProCapabilities["PRO Exclusive Features"]
        P1["1-Click Batch 'Update All' (Zero Friction)"]
        P2["10x VIP High-Speed Concurrent Download Pipeline"]
        P3["Automatic System Restore Point Creation Before Updates"]
        P4["Automatic Driver Backup (DISM OEM Export)"]
        P5["Scheduled Automated Background Scans"]
        P6["Priority Support & White-Label Customization"]
    end

    FreeTier --> FreeCapabilities
    ProTier --> ProCapabilities
    ProTier --> FreeCapabilities
```

---

## 2. Licensing User Flow & Gating Engine

```mermaid
stateDiagram-v2
    [*] --> FreeUser: App Launch
    
    FreeUser --> ScanResults: Perform Scan
    
    state ScanResults {
        [*] --> ReviewUpdates
        ReviewUpdates --> SingleUpdate: Click 'Update' on Single Item
        SingleUpdate --> Installing: Free Permitted
        ReviewUpdates --> BatchUpdateAll: Click 'Update All' (Batch)
    }

    BatchUpdateAll --> GateModal: Free User Detected
    
    state GateModal {
        [*] --> ShowBenefits: Display 1-Click Update & VIP Speed
        ShowBenefits --> ActivateLicense: Click 'Enter License Key'
        ShowBenefits --> BuyOnline: Click 'Get PRO (70% OFF)'
    }

    ActivateLicense --> LicenseModal: Open License Activation Modal
    
    state LicenseModal {
        [*] --> InputKey: User Enters Key
        InputKey --> ValidateKey: Local Cryptographic Check
        ValidateKey --> ProUnlocked: Key Format Valid
        ValidateKey --> KeyInvalid: Key Format Incorrect
        KeyInvalid --> InputKey: Show Inline Error
    }

    ProUnlocked --> ProUser: Set isPro = true
    ProUser --> InstallingAll: Auto-Resume Batch Update All
```

---

## 3. UI Licensing Integrations

### 3.1. Top-Bar Crown Badge
* Displayed next to the Notifications bell in the custom titlebar.
* **Free User**: Amber glowing crown with label `Get PRO`. Clicking opens the **LicenseActivationModal**.
* **PRO User**: Emerald green crown with label `PRO Activated`. Clicking displays license details and status.

### 3.2. Notifications Drawer Promo Card
* In the Notifications Drawer (`bell` icon), a dedicated promo card highlights:
  > **PRO Special Deal: 70% OFF**  
  > *Unlock 1-Click Update All, 10x VIP Speed & Auto-Restore Checkpoints.*
* Clicking this card redirects directly to the **MarketingModal** or checkout page.

### 3.3. Batch Update Gate Modal (`BatchUpdateGateModal.tsx`)
* Triggered when a Free user clicks the global `Update All` button on the Results screen.
* Highlights the time-saving benefits of batch execution and presents instant options to upgrade or enter an existing key.

### 3.4. License Activation Modal (`LicenseActivationModal.tsx`)
* **Zero-Scroll Guarantee**: Engineered with a strict 2-column layout that fits completely within the 680x420 viewport with `overflow: hidden`.
* **Left Column**: Visual summary of PRO advantages (1-Click Update All, 10x Turbo Speed, Auto Backups).
* **Right Column**: License key input field (`PREMIUM-PRO-XXXX-XXXX`), validation feedback, and instant unlock action button.

---

## 4. Key Validation Engine & Offline Support

UpdatePilot validates license keys locally without requiring continuous phone-home network telemetry:
* **Key Patterns**:
  * `PREMIUM-PRO-XXXX-XXXX`
  * `LIFETIME-XXXX-XXXX`
  * `UP-PRO-XXXX-XXXX`
* **Local Persistence**: Validated license state is stored atomically in `%APPDATA%\UpdatePilot\settings.json` under `licenseKey` and `licenseActivatedAt`.
* **Offline Validation**: Once activated, the application operates in PRO mode even when disconnected from the Internet.
