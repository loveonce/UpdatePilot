# UpdatePilot UI & Styling System

This document outlines the user interface design philosophy, HUD aesthetics, theme engine, frameless window mechanics, zero-scroll layout architecture, and screen views.

---

## 1. Design Philosophy & Aesthetic Foundation

UpdatePilot features a **Midnight Cyberpunk Teal & Glassmorphic HUD** aesthetic engineered for Windows 10 and Windows 11:
* **Deep Radial Dark Background**: High-contrast radial gradient (`#0c2035` to `#070d18`) providing visual focus, depth, and reduced eye fatigue.
* **Cyan Neon Accents**: Vibrant primary glowing accents (`#2dd4bf` to `#06b6d4`), subtle neon border glows, and clean status indicators.
* **Balanced Zero-Scroll Layout**: Proportional spacing, controlled card paddings, and strict typography within a fixed 1020x720 frameless shell (`overflow: hidden`).
* **Hardware & Data Immersion**: 3D laptop system visualization, live category status breakdown, multi-stage update pipelines, and real-time hardware error counters.

---

## 2. UI Layout Hierarchy

```mermaid
flowchart TD
    subgraph WindowChrome["Frameless App Window (1020x720, overflow: hidden)"]
        Titlebar["Titlebar (-webkit-app-region: drag)"]
        Sidebar["Sidebar Navigation (Overview, Updates, Backup, Tools, SysInfo, Settings)"]
        MainStage["Main Viewport Stage (Zero-Scroll Container)"]
        
        Titlebar --> BrandLogo["App Logo & Title"]
        Titlebar --> ProCrown["PRO Crown Upgrade Button"]
        Titlebar --> NotifBell["Notifications Drawer Bell"]
        Titlebar --> WinControls["Minimize / Maximize / Close"]
    end

    subgraph Screens["Screen Views"]
        MainStage --> ScreenHome["Overview Screen (3-Tile Hero & 3D Laptop)"]
        MainStage --> ScreenScanning["Scanning Screen (Multi-Stage Live Radar)"]
        MainStage --> ScreenResults["Results Screen (Apps, Windows, Drivers)"]
        MainStage --> ScreenTools["Tools Screen (Hotfix Suite & Other Tools)"]
        MainStage --> ScreenSysInfo["System Information Screen (8 Hardware Tabs)"]
        MainStage --> ScreenBackup["Backup & Restore Screen (DISM & Checkpoints)"]
        MainStage --> ScreenSettings["Settings Suite (7 Preference Tabs)"]
    end

    subgraph Modals["Zero-Scroll Modal Dialogs"]
        ScreenTools --> ModalHotfix["ToolHotfixModal (Audio, Device, Clean, Game DLLs)"]
        ScreenTools --> ModalOffline["OfflineDriverModal (3-Step Offline Packaging)"]
        ScreenResults --> ModalGate["BatchUpdateGateModal (1-Click PRO Gating)"]
        Titlebar --> ModalLicense["LicenseActivationModal (2-Column Key Unlock)"]
        NotifBell --> ModalMarketing["MarketingModal (PRO Lifetime Deal)"]
    end
```

---

## 3. Frameless Window Architecture

UpdatePilot runs without native OS window chrome (`frame: false`), providing a bespoke application shell:

* **Draggable Area**: The title bar (`.pilot-titlebar`) specifies `-webkit-app-region: drag`.
* **Interactive Controls**: Buttons, menus, and help icons inside the title bar declare `-webkit-app-region: no-drag` to capture clicks and hover animations cleanly.
* **Dynamic Maximize Icon**: The window listens to maximize events via `update-pilot:window-state` and toggles between `Maximize2` and `Minimize2` icons.

---

## 4. Theme & Color Wheel Engine

UpdatePilot features a flexible accent color customization system:
* **Custom Color Wheel & Hex Input**: Users can select any custom RGB/HEX color using an interactive color wheel picker in Settings $\rightarrow$ Theme.
* **Instant Reset Button**: A dedicated **Reset** button restores the default brand cyan (`#2dd4bf`) with a single click.
* **Dynamic CSS Variables**: Custom accent selections update `--pilot-accent` and `--accent-glow` in real time without requiring an application restart.

```css
:root {
  --cyan-primary: #2dd4bf;
  --cyan-glow: rgba(45, 212, 191, 0.35);
  --bg-dark-base: #070d18;
  --bg-panel: rgba(13, 24, 41, 0.7);
  --border-subtle: rgba(255, 255, 255, 0.08);
}
```

---

## 5. Screen Breakdown & Zero-Scroll Layouts

### 5.1. Overview Screen (`home`)
* **Top Hero**: 3D laptop hardware visualization, last scan timestamp, and big circular cyan `[ Scan Now ]` radar button.
* **Bottom 3-Tile Row**: Balanced 3-card layout (Backup Drivers, Create Restore Point, Restore Driver Backup) with smooth hover button actions.

### 5.2. Tools & System Hotfix Suite Screen (`tools`)
* **Hot Fix Tools (Top Grid)**:
  * 3 square cards on the left:
    * **Backup & Restore**: Status `Ready`, Action `[ Open ]`.
    * **Fix No Sound**: Status `Audio Running`, Action `[ Fix Now ]`.
    * **Fix Device Error**: Status displays emerald green `0 issues` (or red alert if errors exist), Action `[ Fix Now ]`.
  * 3 stacked horizontal cards on the right:
    * **Clean Invalid Device**: Real-time counter badge (e.g. `0 devices`), Action `[ Clean ]`.
    * **Fix Network Failure**: Real-time status (e.g. `Connected`), Action `[ Fix ]`.
    * **Fix Bad Resolution**: Real-time resolution (e.g. `1920x1080`), Action `[ Fix ]`.
* **Other Useful Tools (Bottom Grid)**:
  * 5 cards with dynamic telemetry counters:
    * **Fix Missing Game DLLs**: Badge `1 missing` / `0 missing`, Action `[ Fix ]`.
    * **Fix Incompatible Drivers**: Badge `0 issues`, Action `[ Check ]`.
    * **Offline Driver Updater**: Badge `Ready`, Action `[ Export ]`.
    * **System Information**: Badge `Detected`, Action `[ Open ]`.
    * **Clean Driver Cache**: Badge `3 caches` / `0 caches` with a bright green **NEW** diagonal ribbon, Action `[ Clean ]`.

### 5.3. Notifications Drawer
* Located via the `bell` icon in the titlebar.
* **All cards are interactive and redirect**:
  * *System Protected* $\rightarrow$ Overview (`home`).
  * *PRO Special Deal* $\rightarrow$ MarketingModal.
  * *Updates Waiting* $\rightarrow$ Scan Results (`results`).
  * *Hardware Issues* $\rightarrow$ Tools (`tools`).

### 5.4. ToolHotfixModal (`ToolHotfixModal.tsx`)
* Clean table without confusing operation columns:
  * Header displays `[✓] DEVICE NAME ⇅` and `STATUS`.
  * Status badges display `Normal`, `Missing`, `Cleaning...`, or `Cleaned`.
  * Action buttons: `[ Cancel ]` and `[ OK ]` / `[ Fix ]`.
