# Verified & WHQL-Certified Driver Sources

This document details UpdatePilot's **WHQL (Windows Hardware Quality Labs) Certification Pipeline**, digital signature validation layer, and the strict safety criteria enforced before any driver update is presented or installed.

---

## 1. WHQL Pipeline Architecture

```mermaid
flowchart TD
    subgraph CandidateStage["Driver Candidate Discovery"]
        OEM_Source["Official Manufacturer DB (HP, Dell, ASUS, Lenovo, Intel, etc.)"]
        WU_Source["Microsoft Update COM Catalog"]
        OEM_Source --> DownloadDriver["Fetch Driver Package (CAB / ZIP / INF)"]
        WU_Source --> DownloadDriver
    end

    subgraph ValidationEngine["Cryptographic & WHQL Verification Engine"]
        DownloadDriver --> ExtractCat["Locate Driver Catalog File (.cat)"]
        ExtractCat --> VerifySign["WinVerifyTrust / Authenticode Check"]
        
        VerifySign --> CheckWHQL{"Is WHQL Certified?"}
        CheckWHQL -->|"Yes (Signed by Microsoft Windows Hardware Compatibility Publisher)"| PassGate["WHQL Grade Verified"]
        CheckWHQL -->|"No (Self-signed or unsigned)"| CheckSetting{"Check User WHQL-Only Toggle"}
        
        CheckSetting -->|"WHQL Only (Default: Enabled)"| BlockDriver["Block Candidate (Do Not Display / Install)"]
        CheckSetting -->|"Permit Unverified"| WarnUser["Display Uncertified Warning Flag"]
    end

    subgraph Execution["Deployment & System Protection"]
        PassGate --> RestorePoint["Auto-Create System Restore Checkpoint"]
        PassGate --> DriverBackup["Auto-Backup Existing Driver via DISM"]
        RestorePoint --> DeployDriver["Stage & Commit via pnputil /add-driver /install"]
        DriverBackup --> DeployDriver
    end
```

---

## 2. What is WHQL Certification?

**WHQL (Windows Hardware Quality Labs)** is Microsoft's testing and certification standard for third-party hardware drivers:
* **Hardware Stability**: Drivers undergo rigorous stress testing in the Windows Hardware Lab Kit (HLK).
* **Kernel Security**: Validates that kernel-mode drivers do not induce blue screens (BSODs), memory corruption, or memory leaks.
* **Cryptographic Signing**: Microsoft signs the approved driver catalog (`.cat`) with the **Microsoft Windows Hardware Compatibility Publisher** digital certificate.

---

## 3. Digital Signature Verification Protocol

Before any driver package is added to the available updates list, UpdatePilot verifies:

1. **Digital Certificate Chain**:
   * Evaluates the certificate chain up to a trusted Microsoft Root Authority.
   * Checks timestamping to verify certificate validity at signing time.
   * Confirms certificate revocation status via CRL/OCSP endpoints.

2. **Catalog Integrity Check**:
   ```powershell
   Get-AuthenticodeSignature -FilePath "C:\StagedDriver\driver.cat"
   ```
   * Verifies that the `.cat` file hash matches the associated `.inf` and `.sys` binary hashes.

3. **Vendor Match**:
   * Cross-references the vendor signature against known OEM certificates (e.g., `Intel Corporation`, `NVIDIA Corporation`, `Realtek Semiconductor Corp.`, `ASUSTeK Computer Inc.`, `Dell Inc.`, `HP Inc.`).

---

## 4. Settings Configuration & Safety Toggles

In **Settings $\rightarrow$ Drivers**, users have complete control over driver safety policies:

| Setting Option | Default | Description |
| :--- | :--- | :--- |
| **Verified / WHQL-Certified Sources** | `Checked (true)` | Restricts all driver updates exclusively to official manufacturer sources and WHQL-certified packages. |
| **Automatically create a system restore point** | `Checked (true)` | Triggers a Windows System Restore point (`MODIFY_SETTINGS`) before initiating any driver installation. |
| **Automatically back up a driver** | `Checked (true)` | Executes DISM `Export-WindowsDriver` targeting third-party OEM drivers prior to driver replacement. |
| **Automatically delete installed driver packages** | `Checked (true)` | Purges staging folders and installation temporary archives after successful installation. |
| **Accelerate download when you update drivers** | `Checked (true)` | Uses concurrent chunk streaming for official driver CDN downloads. |

---

## 5. Zero Unsigned Drivers Guarantee

UpdatePilot strictly guarantees:
* **No Unsigned Kernel Drivers**: The application will never deploy an unsigned driver (`.sys`) into the Windows driver store.
* **Driver Rollback Support**: If an updated driver causes unexpected behavior, users can roll back immediately using the **Backup & Restore** module or the **Windows System Restore** checkpoint created prior to installation.
