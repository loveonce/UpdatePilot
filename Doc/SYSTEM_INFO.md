# System Information Subsystem

The **System Information** subsystem in UpdatePilot provides an in-depth, 8-tab hardware and operating system specification viewer. Designed with a cybernetic HUD layout, it delivers detailed diagnostics natively without relying on external utilities like Speccy or CPU-Z.

---

## 1. Subsystem Architecture

```mermaid
graph TD
    subgraph RendererUI["Renderer UI (UpdatePilotApp.tsx)"]
        SysInfoScreen["System Information Screen (screen === 'sysinfo')"]
        TabsBar["8-Tab Navigation Bar (sysinfoTab)"]
        LiveCpuMeter["Real-time CPU Usage Meter & History Wave"]
        ExportBtn["Export Diagnostic Report Button"]
        
        SysInfoScreen --> TabsBar
        SysInfoScreen --> LiveCpuMeter
        SysInfoScreen --> ExportBtn
    end

    subgraph IPCBridge["IPC Bridge (preload.cjs)"]
        BridgeSysInfo["window.updatePilot.getFullSystemInfo()"]
        BridgeExport["window.updatePilot.exportSystemInfo()"]
    end

    subgraph MainEngine["Main Process Engine (system-info.cjs)"]
        SysInfoEngine["getFullSystemInfo(forceRefresh)"]
        ReportGenerator["generateSystemInfoTextReport()"]
        SpecsCache["In-Memory Hardware Cache"]
        
        BridgeSysInfo --> SysInfoEngine
        BridgeExport --> ReportGenerator
        SysInfoEngine --> SpecsCache
    end

    subgraph NativeCIM["Windows Native CIM / WMI Query Layer"]
        WmiOS["Win32_OperatingSystem"]
        WmiCPU["Win32_Processor"]
        WmiRAM["Win32_PhysicalMemory & Win32_OperatingSystem (Total/Free)"]
        WmiGPU["Win32_VideoController"]
        WmiDisk["Win32_DiskDrive & Win32_Volume"]
        WmiNet["Win32_NetworkAdapterConfiguration & Get-NetAdapter"]
        WmiAudio["Win32_SoundDevice"]
        
        SysInfoEngine --> WmiOS
        SysInfoEngine --> WmiCPU
        SysInfoEngine --> WmiRAM
        SysInfoEngine --> WmiGPU
        SysInfoEngine --> WmiDisk
        SysInfoEngine --> WmiNet
        SysInfoEngine --> WmiAudio
    end
```

---

## 2. Hardware Diagnostic Tabs

| Tab ID | Tab Name | Icon | Metrics & Information Displayed |
| :--- | :--- | :--- | :--- |
| **`overall`** | **Overall** | `Layers` | System model, manufacturer, BIOS version/date, motherboard model, OS edition, OS architecture, and install timestamp. |
| **`os`** | **Operating System** | `Tv` | Windows version, build number, UBR, install date, serial number, registered user, system directory, and uptime. |
| **`processor`**| **Processor** | `Cpu` | Processor name, physical core count, logical threads, base clock frequency, L2/L3 cache sizes, socket type, and **real-time CPU utilization graph**. |
| **`memory`** | **Memory** | `MemoryStick`| Total physical RAM, available RAM, memory usage percentage, memory speed (MHz), memory type (DDR4/DDR5), and per-slot capacity. |
| **`display`** | **Display** | `Monitor` | GPU name, video processor, VRAM capacity, driver version, driver date, current horizontal/vertical resolution, and refresh rate. |
| **`drives`** | **Drives** | `HardDrive` | Physical disk model, interface type (NVMe/SATA), partition count, volume letters, file system (NTFS), and visual storage gauge bars. |
| **`network`** | **Network** | `Wifi` | Active Ethernet and Wi-Fi adapters, link speeds, IPv4 addresses, subnet masks, default gateways, and MAC hardware addresses. |
| **`other`** | **Other** | `Sliders` | Sound controllers, audio codecs, optical drives, and connected battery parameters (for laptops). |

---

## 3. Real-Time CPU Monitor & Live Waveform

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as UpdatePilotApp (sysinfoTab === 'processor')
    participant Main as system-info.cjs (CPU Monitor)
    participant WMI as Win32_PerfFormattedData_PerfOS_Processor

    User->>UI: Select 'Processor' Tab
    UI->>Main: Start CPU Polling Timer (Interval: 1000ms)
    loop Every 1 Second
        Main->>WMI: Query PercentProcessorTime (_Total)
        WMI-->>Main: Return CPU Load Percentage (0-100%)
        Main-->>UI: IPC Stream 'update-pilot:system-specs-updated'
        UI->>UI: Append Load % to Sliding Array (cpuHistory)
        UI->>UI: Re-render Neon Cyan Waveform Gauge
    end
    User->>UI: Switch to Another Tab / Screen
    UI->>Main: Stop CPU Polling Timer (Save CPU Cycles)
```

---

## 4. Text Diagnostic Report Export

Users can export a complete hardware specification report via the **Export** button in the bottom action bar:
1. Calls `window.updatePilot.exportSystemInfo()`.
2. Formats all hardware attributes into an organized text report (`UpdatePilot-System-Specs-<timestamp>.txt`).
3. Prompts the user with a native file-save dialog to save the report to their Desktop or Documents folder.

---

## 5. Real-Time Hardware Detection & Host Isolation (v0.5.1)

UpdatePilot guarantees **100% Genuine Local Hardware Telemetry**:
1. **Piped PowerShell Execution (`-Command -`)**: Bypasses Electron `app.asar` archive limitations by streaming the PowerShell script via `stdin`, guaranteeing seamless execution on any host machine without path resolution failures.
2. **Auto-Scan on Launch**: Automatically initiates an asynchronous hardware scan on `app.whenReady()`.
3. **Host Persistence (`userData/system-info.json`)**: Telemetry is persisted per-machine in the local user's application data directory and loaded instantly on subsequent launches.
4. **Dynamic Node.js Host Telemetry Fallback**: If PowerShell execution is restricted by corporate group policies, UpdatePilot utilizes native Node.js `os` APIs (`os.hostname()`, `os.userInfo()`, `os.cpus()`, `os.totalmem()`, `os.freemem()`) to query the actual local host, strictly preventing any foreign or developer mock data.
