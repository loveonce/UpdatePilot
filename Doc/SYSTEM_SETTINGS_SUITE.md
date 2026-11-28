# System Settings Suite

UpdatePilot provides a centralized **System Settings Suite** allowing users to configure update scanning rules, hardware safety barriers, automated background schedules, network proxies, and theme appearance.

---

## 1. Subsystem Architecture

```mermaid
flowchart TD
    subgraph UI["Settings UI (UpdatePilotApp.tsx)"]
        Sidebar["Settings Navigation Tabs"]
        Sidebar --> TabGeneral["General Tab"]
        Sidebar --> TabScan["Scan Categories Tab"]
        Sidebar --> TabDrivers["Drivers Safety Tab"]
        Sidebar --> TabIgnored["Ignored Items Manager Tab"]
        Sidebar --> TabProxy["Network Proxy Tab"]
        Sidebar --> TabSchedule["Auto-Scan Scheduler Tab"]
        Sidebar --> TabTheme["Theme & Accent Color Tab"]
    end

    subgraph StateBridge["Settings State Management"]
        TabGeneral --> SettingsState["React State (appSettings)"]
        TabScan --> SettingsState
        TabDrivers --> SettingsState
        TabIgnored --> SettingsState
        TabProxy --> SettingsState
        TabSchedule --> SettingsState
        TabTheme --> SettingsState
        
        SettingsState --> PreloadIPC["window.updatePilot.saveSettings()"]
    end

    subgraph Persistence["Main Process & Disk Persistence"]
        PreloadIPC --> MainHandler["ipcMain.handle('update-pilot:save-settings')"]
        MainHandler --> AtomicWrite["Atomic Write (settings.json.tmp -> settings.json)"]
        AtomicWrite --> DiskStore["%APPDATA%/UpdatePilot/settings.json"]
    end

    subgraph Engines["Consumer Engines"]
        DiskStore --> ScanEngine["Triple-Engine Update Scanner"]
        DiskStore --> DriverEngine["OEM Driver & WHQL Subsystem"]
        DiskStore --> SchedulerEngine["Windows Task / Background Timer"]
        DiskStore --> ThemeEngine["CSS Variables (--pilot-accent, --accent-glow)"]
    end
```

---

## 2. Settings Tabs & Configuration Options

### 2.1. General Settings
* **Language Dropdown**: Choice of 10 localized interfaces (English, Spanish, French, German, Japanese, Chinese, Russian, Portuguese, Italian, Korean).
* **Minimize to Tray**: Closes the main window to the Windows notification tray instead of terminating.
* **Skip UAC Prompt**: Configures elevated task scheduling to bypass User Account Control elevation warnings.
* **Reduce Motion**: Disables backdrop particle animations and UI transitions for lower-spec GPUs.

### 2.2. Scan Categories
* **Third-Party Applications**: Toggles package catalog inspection for desktop apps.
* **Windows Updates**: Toggles Microsoft Update COM scanning for operating system rollups and security patches.
* **Device Drivers**: Toggles hardware PnP driver matching.

### 2.3. Drivers Safety Policies
* **Verified / WHQL-Certified Sources**: Enforces that candidate drivers are officially signed by Microsoft Windows Hardware Compatibility Publisher or verified manufacturer CDNs.
* **Automatically create a system restore point**: Executes `Checkpoint-Computer` prior to installing any driver.
* **Automatically back up a driver**: Invokes DISM `Export-WindowsDriver` targeting OEM drivers.
* **Automatically delete installed driver packages**: Cleans up staged temp files after successful installation.
* **Accelerate download**: Enables concurrent chunk streaming for driver packages.

### 2.4. Ignored Items Manager
* Lists all applications and drivers that the user has chosen to exclude from scanning.
* Users can view package version and date ignored, with a 1-click **Remove** action to resume monitoring.

### 2.5. Network & Proxy Configuration
* **Direct Connection**: Uses native Windows system proxy settings.
* **Manual Proxy**: Configurable HTTP/HTTPS proxy host, port, username, and password for enterprise firewalls.

### 2.6. Auto-Scan Scheduler
* Configure periodic scans: **Daily**, **Weekly**, or **At System Startup**.
* Background notifications alert the user via Windows balloon tray notifications when new updates are detected.

### 2.7. Theme & Accent Customizer
* **Interactive Color Wheel**: Allows picking any custom 24-bit RGB accent color.
* **HEX Input**: Direct entry of brand or personal color codes (`#2dd4bf`, `#3b82f6`, `#a855f7`).
* **Instant Reset**: Dedicated **Reset** button that restores the standard Midnight Cyberpunk Cyan (`#2dd4bf`).
* Dynamic CSS variable propagation updates buttons, glows, and card highlights immediately without an app restart.
