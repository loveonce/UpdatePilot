# Multi-Vendor OEM Driver Database Engine

UpdatePilot features a dedicated **Multi-Vendor OEM Driver Database Subsystem** (`electron/oem-driver-db.cjs`) designed to accurately match, verify, and source device drivers directly from official PC manufacturer repositories and tier-1 component semiconductor CDNs.

---

## 1. Subsystem Architecture

```mermaid
flowchart TD
    subgraph SystemQuery["Hardware Discovery Layer"]
        WMI_BaseBoard["Win32_BaseBoard (Motherboard / Maker)"]
        WMI_Sys["Win32_ComputerSystem (OEM Model & Vendor)"]
        PnP_Util["pnputil.exe /enum-devices /drivers"]
        WMI_BaseBoard --> DetectOEM["detectSystemOem()"]
        WMI_Sys --> DetectOEM
        PnP_Util --> ScanPnP["Enumerate PnP Hardware IDs"]
    end

    subgraph MatcherEngine["Multi-Vendor OEM Matcher Engine"]
        DetectOEM --> MatchVendor{"Match Vendor Signature"}
        ScanPnP --> MatchVendor
        
        MatchVendor -->|"HP / Hewlett-Packard"| HP_DB["HP SoftPaq Database (ftp.hp.com)"]
        MatchVendor -->|"Dell / Alienware"| Dell_DB["Dell Support Repository (downloads.dell.com)"]
        MatchVendor -->|"Lenovo / ThinkPad"| Lenovo_DB["Lenovo Portal (download.lenovo.com)"]
        MatchVendor -->|"Toshiba / Dynabook"| Toshiba_DB["Dynabook Support Portal (support.dynabook.com)"]
        MatchVendor -->|"ASUS / ASUSTeK"| Asus_DB["ASUS Global CDN (dlcdnets.asus.com)"]
        MatchVendor -->|"Acer / Predator"| Acer_DB["Acer Support CDN (global-download.acer.com)"]
        MatchVendor -->|"Intel / NVIDIA / Realtek / AMD"| Silicon_DB["Tier-1 Component CDN Catalogs"]
    end

    subgraph Verification["Certification & Safety Gate"]
        HP_DB --> WHQL_Gate["Microsoft WHQL & Authenticode Validator"]
        Dell_DB --> WHQL_Gate
        Lenovo_DB --> WHQL_Gate
        Toshiba_DB --> WHQL_Gate
        Asus_DB --> WHQL_Gate
        Acer_DB --> WHQL_Gate
        Silicon_DB --> WHQL_Gate
        WHQL_Gate --> SafePackage["Verified Driver Candidate"]
    end

    subgraph Presentation["UI Presentation & Installation"]
        SafePackage --> UI_List["Driver Update Card in Results Screen"]
        UI_List --> Badge1["[WHQL] Certified Badge"]
        UI_List --> Badge2["Official Manufacturer Tag"]
        UI_List --> DirectInstall["Native Background PnPutil Deployment"]
    end
```

---

## 2. Supported OEM Manufacturer Repositories

### 2.1. Hewlett-Packard (HP)
* **Official Endpoint**: `ftp.hp.com/pub/softpaq/`
* **Driver Packages Matched**:
  * *HP Application Enabling Software & System Service Driver* (`HPSystemEventUtilityHost.inf`, `ACPI\HPIC0003`, `ACPI\HPQ6007`)
  * *HP Wireless Button & Hotkey Support Driver* (`hpqkbfiltr.inf`, `ACPI\HPQ6001`)
* **Detection Rule**: Queries `Win32_ComputerSystem.Manufacturer` matching `/HP/i` or `/Hewlett-Packard/i`.

### 2.2. Dell Inc. / Alienware
* **Official Endpoint**: `downloads.dell.com`
* **Driver Packages Matched**:
  * *Dell Integrated System Hub & Power Management Driver* (`dwhub.inf`, `ACPI\DELL0966`, `ACPI\DELL07A0`)
  * *Dell Precision Touchpad & ControlVault Sensor Driver* (`cvusb.inf`, `ACPI\DELL0828`, `ACPI\DELL0901`)
* **Detection Rule**: Queries `Win32_ComputerSystem.Manufacturer` matching `/Dell/i` or `/Alienware/i`.

### 2.3. Lenovo / ThinkPad
* **Official Endpoint**: `download.lenovo.com`
* **Driver Packages Matched**:
  * *Lenovo Yoga Mode Control & Thermal Solution Driver* (`ymc.inf`, `ACPI\VPC2004`, `ACPI\LEN0068`)
  * *Lenovo Fn and Function Hotkeys Driver* (`lenovo_fn.inf`, `ACPI\LEN0068`, `ACPI\LEN0071`)
* **Detection Rule**: Queries `Win32_ComputerSystem.Manufacturer` matching `/Lenovo/i` or `/ThinkPad/i`.

### 2.4. Toshiba / Dynabook
* **Official Endpoint**: `support.dynabook.com`
* **Driver Packages Matched**:
  * *Toshiba / Dynabook System Driver & Eco Utility* (`TOSHIBA_SystemDriver.inf`, `ACPI\TOS6205`, `ACPI\TOS1900`, `ACPI\TOS0001`)
* **Detection Rule**: Queries `Win32_ComputerSystem.Manufacturer` matching `/Toshiba/i` or `/Dynabook/i`.

### 2.5. ASUS (ASUSTeK Computer Inc.)
* **Official Endpoint**: `dlcdnets.asus.com`
* **Driver Packages Matched**:
  * *ASUS System Control Interface v3 (Power & Thermal Management)* (`AsusPTPFilter.inf`, `ACPI\ASUS010`, `ACPI\ASUS0100`, `ACPI\PNP0C14\ATK`, `AsusMbSwInterface`, `AsusLedControlWmi`)
* **Detection Rule**: Queries `Win32_BaseBoard.Manufacturer` matching `/ASUS/i` or `/ASUSTeK/i`.

### 2.6. Acer Inc. / Predator
* **Official Endpoint**: `global-download.acer.com`
* **Driver Packages Matched**:
  * *Acer Quick Access & Care Center Thermal Driver* (`acerthermal.inf`, `ACPI\ACR0101`)
* **Detection Rule**: Queries `Win32_ComputerSystem.Manufacturer` matching `/Acer/i` or `/Predator/i`.

---

## 3. Tier-1 Semiconductor Component Databases

| Semiconductor Vendor | Component Families Covered | Download Sources |
| :--- | :--- | :--- |
| **Intel Corporation** | Wi-Fi 6/6E/7 (AX200, AX201, AX210, BE200), Bluetooth adapters, Arc & Iris Xe Graphics, Management Engine (ME) Interface, Serial IO controllers. | `downloadmirror.intel.com` |
| **NVIDIA Corporation** | GeForce Game Ready Drivers (RTX 40/30/20 series, GTX 16 series), High Definition Audio drivers. | `international.download.nvidia.com` |
| **Realtek Semiconductor** | High Definition Audio Drivers (ALC897, ALC892, ALC1220, ALC282, ALC295), 2.5GbE / GbE Family LAN controllers, Wi-Fi 6 (RTL8852AE/BE). | `realtek.com` official CDN |
| **AMD (Advanced Micro Devices)** | Radeon Software Adrenalin Edition, Ryzen Chipset drivers (GPIO, I2C, PSP, SMBus). | `drivers.amd.com` |

---

## 4. Hardware ID & Version Matching Logic

```
1. Enumerate active PnP hardware devices:
   - Extract Hardware IDs (HWID) like PCI\VEN_8086&DEV_2723 or ACPI\ASUS0100
   - Extract current driver version and driver provider from registry/PnP

2. Cross-reference device against Vendor Catalog:
   - If device provider is generic fallback (e.g. "Microsoft" for Realtek High Definition Audio), flag for manufacturer OEM upgrade
   - Compare SemVer / dotted version numbers (e.g. 10.0.26100.9818 -> 6.0.9655.1 WHQL)

3. Format UI payload:
   - name: "ASUS System Control Interface v3"
   - category: "drivers"
   - installedVersion: "3.1.20.0"
   - availableVersion: "3.1.32.0 (WHQL)"
   - details: "ASUS OEM System Service • Official dlcdnets.asus.com CDN"
```

---

## 5. Security & Integrity Guarantees

* **HTTPS & Signed CDNs Only**: Driver archives are fetched solely from official, encrypted vendor endpoints.
* **Authenticode Validation**: Downloaded CAB/ZIP/EXE payloads undergo digital signature verification before staging.
* **No Third-Party Mirrors**: UpdatePilot never connects to unverified driver repositories, driver repackagers, or third-party scraper hosts.
