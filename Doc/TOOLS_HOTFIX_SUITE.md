# Tools & System Hotfix Suite

The **Tools & System Hotfix Suite** in UpdatePilot is an integrated hardware diagnosis and repair subsystem inspired by the IObit Driver Booster tools suite. Designed with a frameless **Midnight Cyberpunk Teal HUD** interface (1020x720 window, zero outer scrolling), it empowers users to diagnose and resolve common Windows hardware errors, audio dropouts, display glitches, disconnected device ghosts, missing gaming runtimes, and network failures with a single click.

---

## 1. Overview & Architecture

```mermaid
flowchart TD
    subgraph UI["Renderer UI (UpdatePilotApp.tsx)"]
        ToolsScreen["Tools Screen (screen === 'tools')"]
        HeroBanner["Hero Header Banner (tools-hero-open)"]
        HotFixGrid["Section 1: Hot Fix Tools Grid"]
        OtherToolsGrid["Section 2: Other Useful Tools Grid"]
        HotfixModal["Interactive Diagnostic Modal (ToolHotfixModal.tsx)"]
        
        ToolsScreen --> HeroBanner
        ToolsScreen --> HotFixGrid
        ToolsScreen --> OtherToolsGrid
        HotFixGrid --> HotfixModal
        OtherToolsGrid --> HotfixModal
    end

    subgraph Bridge["IPC Bridge (preload.cjs)"]
        BridgeTools["window.updatePilot (Typed Channels)"]
        HotfixModal --> BridgeTools
    end

    subgraph Main["Main Process Engine (tools-fixer.cjs)"]
        OverviewEngine["getToolsOverview(): Real-time Diagnostics"]
        ModuleScanner["scanToolModule(toolKey): Deep Scan"]
        ModuleFixer["fixToolModule(toolKey, selectedIds): Repair Engine"]
        
        BridgeTools --> OverviewEngine
        BridgeTools --> ModuleScanner
        BridgeTools --> ModuleFixer
    end

    subgraph OS["Windows Native Subsystems"]
        WinAudio["Windows Audio Services (AudioEndpointBuilder, AudioSrv)"]
        WinPnP["PnP Hardware Manager (Get-PnpDevice / Disable / Enable)"]
        WinNet["Network Stack (ipconfig, netsh winsock, netsh int ip)"]
        WinGPU["WMI Video Controller (Win32_VideoController)"]
        WinDirectX["DirectX & VC++ Libraries (System32)"]
        WinCache["Driver Staging Cache & Temp Setup Repositories"]
        
        ModuleFixer --> WinAudio
        ModuleFixer --> WinPnP
        ModuleFixer --> WinNet
        ModuleFixer --> WinGPU
        ModuleFixer --> WinDirectX
        ModuleFixer --> WinCache
    end
```

---

## 2. Interactive Hotfix Modal State Machine & Smart Navigation

Every diagnostic utility follows an intelligent state machine tailored to whether issues were already detected on the tile:

```mermaid
stateDiagram-v2
    [*] --> Decision: User Clicks Tool Tile or Button
    
    Decision --> Findings: Issues Detected on Tile (> 0 Count / Degraded State)
    Decision --> Prompt: No Issues Detected (0 Issues / Healthy State)
    
    state Prompt {
        DisplayMetadata: Title, Safety Note & Tool Scope
        ActionScan: User clicks "Scan Now"
    }
    
    Prompt --> Scanning: Trigger Diagnostic Scan
    
    state Scanning {
        AnimateProgress: Real-time progress bar (0% to 100%)
        InspectHardware: Query PnP, Services, Registry & DLLs
    }
    
    Scanning --> Findings: Scan Complete
    
    state Findings {
        DirectResultView: Shows detected items immediately
        TableRender: Render clean Device Name & Status columns
        SelectItems: Individual Checkboxes & Select All
        EmptyState: "All Components Healthy" (0 items detected)
    }
    
    Findings --> Fixing: User clicks "Fix Now" / "Clean"
    
    state Fixing {
        ExecuteNativeFix: Stop/Restart Services, Rebind PnP, Flush Caches
        StatusSpinner: Animated execution indicator
    }
    
    Fixing --> Completed: Fix Successful
    
    state Completed {
        ResolvedBadges: Green "Fixed" / "Cleaned" badges
        SummaryBanner: "{count} items processed successfully!"
        DoneAction: User clicks "OK" / "Done"
    }
    
    Completed --> [*]: Modal Closes & Auto-Refreshes Tools Telemetry
```

### Smart Issue-Driven Flow
1. **When issues are detected on the tile (Count > 0 or Status Alert)**:
   - When the user clicks the card or the "Fix Now" / "Clean" button, the modal skips the initial informational scan prompt and immediately displays the **Findings / Results table** with issues pre-selected for immediate one-click remediation.
2. **When no issues are detected (0 issues / Healthy)**:
   - Clicking the tile presents the **Initial Diagnostic Scan Window** ("Scan Now" button with safety explanation), allowing users to manually perform an ad-hoc routine health check.

---

## 3. Tools Breakdown & Technical Operation

### 3.1. Hot Fix Tools (Top Section)

| Tool | Icon | Status Logic | Underlying Windows Subsystem & Action |
| :--- | :--- | :--- | :--- |
| **Backup & Restore** | `RotateCcw` | `Ready` (Cyan) | Deep-links directly to the `backup` screen in UpdatePilot. |
| **Fix No Sound** | `Volume2` | `Audio Running` (Green) / `Restart Required` (Amber) | Recycles Windows Audio services (`AudioEndpointBuilder`, `AudioSrv`) cleanly with `-Force`, reinitializes audio endpoints, and restores Windows Core Audio engine. |
| **Fix Device Error** | `AlertTriangle` | `0 issues` (Green) / `{N} issues` (Red Alert) | Detects PnP hardware reporting `Status: Error` or problem codes (Code 10, Code 28, Code 43). Disables and re-enables hardware instances via `Disable-PnpDevice` and `Enable-PnpDevice` to reload driver software without a reboot. |
| **Clean Invalid Device** | `Trash2` | `0 devices` (Green) / `{N} devices` (Red Alert) | Queries disconnected and phantom PnP records (`Get-PnpDevice -PresentOnly:$false`). Purges ghost device entries, freeing device allocation tables and stale registry associations. |
| **Fix Network Failure** | `Network` | `Connected` (Green) / `DNS / IP Reset` (Amber) | Flushes DNS cache (`ipconfig /flushdns`), resets Winsock catalog (`netsh winsock reset`), and re-initializes the TCP/IP stack (`netsh int ip reset`). |
| **Fix Bad Resolution** | `Monitor` | e.g. `1920x1080` (Cyan) | Inspects active GPU controllers via `Win32_VideoController`, verifies optimal native display timings, and synchronizes desktop buffers. |

---

### 3.2. Other Useful Tools (Bottom Section)

All bottom tools now feature real-time dynamic count indicators matching the upper hotfix section:

```mermaid
flowchart LR
    A["Telemetry Provider: getToolsOverview()"] --> B["Missing Game DLLs: {count} missing"]
    A --> C["Incompatible Drivers: {count} issues"]
    A --> D["Offline Driver Updater: Ready"]
    A --> E["System Information: Detected"]
    A --> F["Clean Driver Cache: {count} caches"]
```

| Tool | Icon | Dynamic Count Badge | Technical Operation |
| :--- | :--- | :--- | :--- |
| **Fix Missing Game DLLs** | `Gamepad2` | `{count} missing` (Red) / `0 missing` (Green) | Audits essential DirectX runtimes (`d3dx9_43.dll`, `d3dcompiler_47.dll`, `dxgi.dll`, `xinput1_4.dll`), Vulkan, and Visual C++ 2015–2022 runtimes directly in `System32`. Deploys missing runtimes. |
| **Fix Incompatible Drivers** | `Wrench` | `{count} issues` (Red) / `0 issues` (Green) | Scans installed OEM driver packages via `pnputil /enum-drivers`, checking architecture compatibility, WHQL digital signature verification, and kernel compliance. |
| **Offline Driver Updater** | `Download` | `Ready` (Green) | Generates a structured JSON hardware manifest (`UpdatePilot-Hardware-Profile.json`) containing system architecture, motherboard, and all PnP hardware IDs for offline driver deployment. |
| **System Information** | `Info` | `Detected` (Green) | Deep-links to the full 8-tab hardware diagnostics viewer (`sysinfo`). |
| **Clean Driver Cache** | `Sparkles` | `{count} caches` (Red) / `0 caches` (Green) | Scans obsolete staging driver packages in `%TEMP%`, Windows temporary extraction repositories, and superseded driver archives. Purges safe temporary logs and cached installers without touching active drivers. |

---

## 4. UI/UX & Interactive Design

* **Frameless HUD Layout**: Optimized for 1020x720 window dimensions with zero outer scrollbar.
* **Card Lift & Hover Glow**: Cards smoothly lift (`translateY(-3px)`) on hover with glowing borders (`box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), 0 0 16px rgba(45, 212, 191, 0.15)`).
* **Consistent Status Colors**:
  - `ok` class: Bright Emerald Green (`#10b981`) for `0 issues`, `0 devices`, `0 missing`, `0 caches`, `Audio Running`, `Connected`, `Ready`.
  - `red-issues` class: Bright Red (`#ef4444`) when genuine hardware or cache issues are detected.
  - `err` class: Amber (`#f59e0b`) when service restart or network reset is advised.
* **Clean Table Layout in Modal**:
  - The redundant `OPERATION` header and column have been removed.
  - The table header cleanly displays `[✓] DEVICE NAME ⇅` and `STATUS`.
  - Checkboxes allow selecting individual devices or using "Select All" with one click.
* **Automatic Background Diagnostic Scan**: Runs silently on app launch and automatically refreshes after repairs without requiring manual status scan buttons.
* **Localization**: Fully localized across all 10 supported languages in `src/i18n/translations.ts`.
