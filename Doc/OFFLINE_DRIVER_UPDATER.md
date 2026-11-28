# Offline Driver Updater

The **Offline Driver Updater** subsystem (`src/components/OfflineDriverModal.tsx` & `electron/oem-driver-db.cjs`) is designed for machines without active Internet connectivity—such as freshly formatted computers missing Ethernet/Wi-Fi drivers or air-gapped workstations.

---

## 1. Subsystem Workflow Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User as Technician / User
    participant OfflinePC as Offline Target PC
    participant USB as External Drive (USB / LAN)
    participant OnlinePC as Connected Online PC
    participant VendorCDN as Official OEM CDNs

    Note over OfflinePC: Phase 1: Hardware Export
    User->>OfflinePC: Launch UpdatePilot -> Tools -> Offline Driver Updater
    OfflinePC->>OfflinePC: Query PnP Devices, HWIDs, Baseboard & OS Version
    OfflinePC->>USB: Export Hardware Profile (UpdatePilot-Hardware-Profile-*.json)

    Note over OnlinePC: Phase 2: Package Creation
    User->>OnlinePC: Open UpdatePilot -> Tools -> Offline Driver Updater
    User->>OnlinePC: Select 'Download Drivers for Another PC'
    OnlinePC->>USB: Load Hardware Profile JSON
    OnlinePC->>VendorCDN: Resolve & Download Matching WHQL Network & Chipset Drivers
    OnlinePC->>USB: Save Self-Contained Offline Driver Pack (.pack / Folder)

    Note over OfflinePC: Phase 3: Offline Deployment
    User->>OfflinePC: Select 'Install Offline Driver Package'
    OfflinePC->>USB: Load Offline Driver Pack
    OfflinePC->>OfflinePC: Validate Driver Authenticode & Signatures
    OfflinePC->>OfflinePC: Execute pnputil.exe /add-driver *.inf /install
    OfflinePC-->>User: Network & Hardware Drivers Active!
```

---

## 2. Phase Breakdown

### Phase 1: Hardware Profile Export (Target Machine)
On the machine lacking drivers:
1. Open **Tools** $\rightarrow$ **Offline Driver Updater**.
2. Select **Step 1: Export Device Information**.
3. UpdatePilot queries:
   * System Manufacturer & Model (`Win32_ComputerSystem`).
   * Motherboard identifier (`Win32_BaseBoard`).
   * OS Edition, Architecture (x64/ARM64), and Build number.
   * All active and unknown PnP hardware IDs (`PCI\VEN_*`, `ACPI\*`, `USB\*`).
4. Generates a lightweight JSON manifest: `UpdatePilot-Hardware-Profile-<timestamp>.json`.
5. User saves this file to a removable USB flash drive.

### Phase 2: Driver Package Retrieval (Connected Machine)
On any computer connected to the Internet:
1. Open **Tools** $\rightarrow$ **Offline Driver Updater**.
2. Select **Step 2: Download Driver Package**.
3. Browse and select the exported `.json` hardware profile from the USB drive.
4. UpdatePilot matches the profile against official OEM repositories (Intel, Realtek, Broadcom, Atheros, HP, Dell, Lenovo, ASUS).
5. Downloads verified WHQL driver archives and bundles them into an offline repository directory on the USB drive.

### Phase 3: Offline Installation (Target Machine)
Back on the original offline machine:
1. Open **Tools** $\rightarrow$ **Offline Driver Updater**.
2. Select **Step 3: Install Driver Package**.
3. Select the driver directory on the USB drive.
4. UpdatePilot stages and installs the drivers silently using native Windows driver servicing:
   ```cmd
   pnputil.exe /add-driver "D:\UpdatePilot-Drivers\*.inf" /subdirs /install
   ```
5. Hardware initializes immediately without requiring an OS reinstallation.

---

## 3. UI Implementation & Zero-Scroll Layout

* **Modal Component**: `src/components/OfflineDriverModal.tsx`
* **Navigation**: 3 clearly stepped interactive cards.
* **Layout**: Fixed cybernetic card layout fitting inside the standard 680x420 viewport with `overflow: hidden`.
* **Real-time Status**: Displays file paths, detected hardware count, and download byte progress indicators.
