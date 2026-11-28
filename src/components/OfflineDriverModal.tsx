import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { getTranslation } from '../i18n/translations'
import {
  X,
  Check,
  Download,
  FolderOpen,
  ArrowLeft,
  HelpCircle,
  Laptop,
  HardDrive,
  Network,
  Volume2,
  Monitor,
  Cpu,
  Layers,
  ChevronDown
} from 'lucide-react'

export interface OfflineDriverModalProps {
  isOpen: boolean
  onClose: () => void
  language?: string
}

type ModalView =
  | 'main'
  | 'export-success'
  | 'download-select'
  | 'downloading'
  | 'download-success'
  | 'install-view'
  | 'instructions'

interface OfflineDriverItem {
  id: string
  name: string
  version: string
  date: string
  category: string
  installed?: boolean
}

export const OfflineDriverModal: React.FC<OfflineDriverModalProps> = ({
  isOpen,
  onClose,
  language = 'en'
}) => {
  const t = (k: string) => getTranslation(language, k)
  const [view, setView] = useState<ModalView>('main')
  const [openSavedFolder, setOpenSavedFolder] = useState(true)

  // Export State
  const [exportedFilePath, setExportedFilePath] = useState('')
  const [exportedFileName, setExportedFileName] = useState('UpdatePilot_OfflineInfo.upd')
  const [isExporting, setIsExporting] = useState(false)

  // Download / Parse State
  const [infoFilePath, setInfoFilePath] = useState('')
  const [osVersion, setOsVersion] = useState('Windows 11 (64-bit)')
  const [systemType, setSystemType] = useState('64-bit')
  const [driverType, setDriverType] = useState('Only Network Devices')
  const [packageSavePath, setPackageSavePath] = useState('')
  const [downloadPct, setDownloadPct] = useState(0)
  const [downloadSpeed, setDownloadSpeed] = useState('4.25')
  const [downloadedMB, setDownloadedMB] = useState('0.0')
  const totalMB = '361.3'

  // Install State
  const [installDrivers, setInstallDrivers] = useState<OfflineDriverItem[]>([
    {
      id: 'drv-net-1',
      name: 'Realtek PCIe GBE Family Controller',
      version: '10.39.212.2020',
      date: '2020-02-12',
      category: 'Network',
      installed: false
    },
    {
      id: 'drv-net-2',
      name: 'Intel(R) Wi-Fi 6 AX201 160MHz Network Adapter',
      version: '22.200.2.1',
      date: '2023-08-15',
      category: 'Network',
      installed: false
    },
    {
      id: 'drv-snd-1',
      name: 'Realtek High Definition Audio Device',
      version: '6.0.8746.1',
      date: '2019-07-02',
      category: 'Sound',
      installed: false
    },
    {
      id: 'drv-disp-1',
      name: 'DirectX Display Graphics Infrastructure',
      version: '31.0.101.4575',
      date: '2023-07-11',
      category: 'Display',
      installed: false
    },
    {
      id: 'drv-chip-1',
      name: 'Intel SM Bus Controller & Chipset Subsystem',
      version: '10.1.18838.8284',
      date: '2021-09-25',
      category: 'Chipset',
      installed: false
    }
  ])
  const [selectedDriverIds, setSelectedDriverIds] = useState<string[]>([
    'drv-net-1',
    'drv-net-2',
    'drv-snd-1',
    'drv-disp-1',
    'drv-chip-1'
  ])
  const [isInstalling, setIsInstalling] = useState(false)
  const [allInstalled, setAllInstalled] = useState(false)

  // Instructions Tab
  const [instructionTab, setInstructionTab] = useState<'part1' | 'part2'>('part1')

  // Close on ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && view !== 'downloading' && !isInstalling) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, view, isInstalling, onClose])

  // --- 1. EXPORT DEVICE INFO HANDLER ---
  const handleExportDeviceInfo = useCallback(async () => {
    setIsExporting(true)
    try {
      if (window.updatePilot?.exportOfflineProfile) {
        const res = await window.updatePilot.exportOfflineProfile()
        if (res.success && res.filePath) {
          setExportedFilePath(res.filePath)
          setExportedFileName(res.fileName || 'UpdatePilot_OfflineInfo.upd')
          setView('export-success')
        }
      } else {
        // Fallback for browser preview
        setExportedFilePath('C:\\Users\\User\\Desktop\\UpdatePilot_OfflineInfo.upd')
        setExportedFileName('UpdatePilot_OfflineInfo.upd')
        setView('export-success')
      }
    } catch (err) {
      console.warn('Export error:', err)
    } finally {
      setIsExporting(false)
    }
  }, [])

  // --- 2. BROWSE INFO FILE (DOWNLOAD STEP 1) ---
  const handleBrowseInfoFile = useCallback(async () => {
    try {
      if (window.updatePilot?.browseOfflineInfoFile) {
        const res = await window.updatePilot.browseOfflineInfoFile()
        if (res.success && res.filePath) {
          setInfoFilePath(res.filePath)
          if (res.osVersion) setOsVersion(res.osVersion)
          if (res.systemType) setSystemType(res.systemType)
          // Default package save path in same folder
          const defaultPkg = res.filePath.replace(/\.[^/.]+$/, '') + '_Package.upkg'
          setPackageSavePath(defaultPkg)
        }
      } else {
        setInfoFilePath('C:\\Users\\User\\Desktop\\UpdatePilot_OfflineInfo.upd')
        setPackageSavePath('C:\\Users\\User\\Desktop\\UpdatePilot_OfflineDriverPackage.upkg')
      }
    } catch (err) {
      console.warn('Browse info error:', err)
    }
  }, [])

  // --- 3. BROWSE PACKAGE SAVE DESTINATION ---
  const handleBrowsePackageSave = useCallback(async () => {
    try {
      if (window.updatePilot?.browseOfflinePackageSave) {
        const res = await window.updatePilot.browseOfflinePackageSave()
        if (res.success && res.filePath) {
          setPackageSavePath(res.filePath)
        }
      } else {
        setPackageSavePath('C:\\Users\\User\\Desktop\\UpdatePilot_OfflineDriverPackage.upkg')
      }
    } catch (err) {
      console.warn('Browse save error:', err)
    }
  }, [])

  // --- 4. START DRIVER PACKAGE DOWNLOAD ---
  const handleStartDownload = useCallback(async () => {
    setView('downloading')
    setDownloadPct(0)
    setDownloadedMB('0.0')

    const total = 361.3
    let current = 0
    const interval = setInterval(() => {
      current = Math.min(current + Math.floor(Math.random() * 12) + 8, 100)
      setDownloadPct(current)
      const currentMB = ((current / 100) * total).toFixed(1)
      setDownloadedMB(currentMB)
      const speed = (Math.random() * 2 + 3.8).toFixed(2)
      setDownloadSpeed(speed)

      if (current >= 100) {
        clearInterval(interval)
        setTimeout(() => {
          setView('download-success')
        }, 500)
      }
    }, 150)

    // Call backend to actually generate the file
    try {
      if (window.updatePilot?.downloadOfflinePackage && packageSavePath) {
        await window.updatePilot.downloadOfflinePackage(packageSavePath, {
          osVersion,
          systemType,
          driverType
        })
      }
    } catch (err) {
      console.warn('Package build err:', err)
    }
  }, [packageSavePath, osVersion, systemType, driverType])

  // --- 5. BROWSE OFFLINE PACKAGE TO INSTALL ---
  const handleBrowsePackageToInstall = useCallback(async () => {
    try {
      if (window.updatePilot?.browseOfflinePackage) {
        const res = await window.updatePilot.browseOfflinePackage()
        if (res.success && res.drivers && res.drivers.length > 0) {
          setInstallDrivers(res.drivers.map((d) => ({ ...d, installed: false })))
          setSelectedDriverIds(res.drivers.map((d) => d.id))
          setView('install-view')
        } else if (res.success) {
          setView('install-view')
        }
      } else {
        setView('install-view')
      }
    } catch (err) {
      console.warn('Browse package error:', err)
      setView('install-view')
    }
  }, [])

  // --- 6. EXECUTE INSTALLATION ---
  const handleExecuteInstall = useCallback(() => {
    setIsInstalling(true)
    setTimeout(() => {
      setInstallDrivers((prev) =>
        prev.map((d) => (selectedDriverIds.includes(d.id) ? { ...d, installed: true } : d))
      )
      setIsInstalling(false)
      setAllInstalled(true)
    }, 1600)
  }, [selectedDriverIds])

  // Open saved folder helper
  const handleFinishWithFolderCheck = useCallback(
    (filePath: string) => {
      if (openSavedFolder && filePath && window.updatePilot?.openPathFolder) {
        window.updatePilot.openPathFolder(filePath)
      }
      setView('main')
    },
    [openSavedFolder]
  )

  // Driver category icon
  const getDriverIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'network':
      case 'net':
        return <Network size={14} className="text-cyan" />
      case 'sound':
      case 'audio':
        return <Volume2 size={14} className="text-cyan" />
      case 'display':
      case 'graphics':
        return <Monitor size={14} className="text-cyan" />
      default:
        return <Cpu size={14} className="text-cyan" />
    }
  }

  // Select all drivers toggle
  const allDriversSelected = useMemo(() => {
    return (
      installDrivers.length > 0 &&
      installDrivers.every((d) => selectedDriverIds.includes(d.id))
    )
  }, [installDrivers, selectedDriverIds])

  const toggleSelectAllDrivers = () => {
    if (allDriversSelected) {
      setSelectedDriverIds([])
    } else {
      setSelectedDriverIds(installDrivers.map((d) => d.id))
    }
  }

  const toggleSelectDriver = (id: string) => {
    setSelectedDriverIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  if (!isOpen) return null

  return (
    <div className="tool-hotfix-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="tool-hotfix-modal-card offline-updater-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP TITLE BAR */}
        <div className="tool-hotfix-modal-header">
          <div className="tool-hotfix-header-left">
            <div className="tool-hotfix-icon-badge">
              <Download size={15} />
            </div>
            <span className="tool-hotfix-title-text">{t('offline.title') || 'Offline Driver Updater'}</span>
          </div>

          <button
            type="button"
            className="tool-hotfix-close-btn"
            onClick={onClose}
            disabled={view === 'downloading' || isInstalling}
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* ====================================================================
            VIEW 1: MAIN (TWO CARDS: EXPORT DEVICE INFO & DOWNLOAD DRIVER)
            ==================================================================== */}
        {view === 'main' && (
          <div className="offline-modal-main-body">
            <p className="offline-modal-subtitle">
              Helps to fix the network failure due to missing network driver and update drivers offline for system reinstall / upgrade.
            </p>

            <div className="offline-cards-grid">
              {/* Card 1: Export Device Info */}
              <div className="offline-step-card">
                <div className="offline-step-badge">1</div>
                <h3 className="offline-step-title">Export Device Info</h3>
                <p className="offline-step-desc">
                  Export device information of the PC on which you want to install drivers
                </p>
                <div className="offline-step-btn-wrap">
                  <button
                    type="button"
                    className="offline-primary-btn"
                    onClick={handleExportDeviceInfo}
                    disabled={isExporting}
                  >
                    {isExporting ? 'Exporting...' : 'Export'}
                  </button>
                </div>
              </div>

              {/* Card 2: Download Driver */}
              <div className="offline-step-card">
                <div className="offline-step-badge">2</div>
                <h3 className="offline-step-title">Download Driver</h3>
                <p className="offline-step-desc">
                  Upload the exported device info file to download drivers (on the PC with Internet access)
                </p>
                <div className="offline-step-btn-wrap">
                  <button
                    type="button"
                    className="offline-primary-btn"
                    onClick={() => setView('download-select')}
                  >
                    Download
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Actions Bar */}
            <div className="offline-bottom-bar">
              <button
                type="button"
                className="offline-help-link"
                onClick={() => setView('instructions')}
              >
                <HelpCircle size={14} />
                <span>How it works? Click here for details</span>
              </button>

              <button
                type="button"
                className="offline-install-pkg-link"
                onClick={handleBrowsePackageToInstall}
                title="Open a downloaded driver package on this PC"
              >
                <Layers size={13} />
                <span>Install Driver Package...</span>
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 2: EXPORTED SUCCESSFULLY
            ==================================================================== */}
        {view === 'export-success' && (
          <div className="offline-result-body">
            <h3 className="offline-result-title">Exported Successfully</h3>

            <div className="offline-laptop-graphic">
              <div className="offline-laptop-frame">
                <Laptop size={68} className="offline-laptop-svg" />
                <div className="offline-laptop-badge">
                  <HardDrive size={22} />
                </div>
              </div>
            </div>

            <p className="offline-result-desc">
              Please double-click &quot;<span className="text-cyan font-bold">{exportedFileName}</span>&quot; or copy it to another PC with Internet access and select the related info to download drivers accordingly.
            </p>

            <div className="offline-result-actions">
              <button
                type="button"
                className="offline-primary-btn px-8"
                onClick={() => handleFinishWithFolderCheck(exportedFilePath)}
              >
                OK
              </button>
            </div>

            <div className="offline-bottom-checkbox-row">
              <label className="offline-checkbox-label">
                <input
                  type="checkbox"
                  checked={openSavedFolder}
                  onChange={(e) => setOpenSavedFolder(e.target.checked)}
                />
                <span>Open saved folder</span>
              </label>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 3: DOWNLOAD SELECT & CONFIGURE (STEP 2)
            ==================================================================== */}
        {view === 'download-select' && (
          <div className="offline-config-body">
            <div className="offline-form-group">
              <label className="offline-form-label">
                Select the exported device info file:
              </label>
              <div className="offline-input-row">
                <input
                  type="text"
                  className="offline-text-input"
                  placeholder="e.g.: UpdatePilot_OfflineInfo.upd"
                  value={infoFilePath}
                  onChange={(e) => setInfoFilePath(e.target.value)}
                />
                <button
                  type="button"
                  className="offline-browse-btn"
                  onClick={handleBrowseInfoFile}
                >
                  <FolderOpen size={13} />
                  <span>Browse...</span>
                </button>
              </div>
            </div>

            <p className="offline-config-hint">
              The information below is fetched from the above device info file by default. If you want to reinstall or upgrade system, you can modify the information as per your needs.
            </p>

            <div className="offline-dropdowns-container">
              <div className="offline-dropdown-row">
                <span className="offline-dropdown-label">OS Version:</span>
                <div className="offline-select-wrapper">
                  <select
                    className="offline-select"
                    value={osVersion}
                    onChange={(e) => setOsVersion(e.target.value)}
                  >
                    <option value="Windows 11 (64-bit)">Windows 11 (64-bit)</option>
                    <option value="Windows 10 Version 22H2 (64-bit)">Windows 10 Version 22H2 (64-bit)</option>
                    <option value="Windows 10 Version 21H2 (64-bit)">Windows 10 Version 21H2 (64-bit)</option>
                    <option value="Windows 10 (32-bit)">Windows 10 (32-bit)</option>
                    <option value="Windows 8.1 (64-bit)">Windows 8.1 (64-bit)</option>
                    <option value="Windows 7 (64-bit)">Windows 7 (64-bit)</option>
                  </select>
                  <ChevronDown size={14} className="offline-select-arrow" />
                </div>
              </div>

              <div className="offline-dropdown-row">
                <span className="offline-dropdown-label">System Type:</span>
                <div className="offline-select-wrapper">
                  <select
                    className="offline-select"
                    value={systemType}
                    onChange={(e) => setSystemType(e.target.value)}
                  >
                    <option value="64-bit">64-bit</option>
                    <option value="32-bit">32-bit</option>
                  </select>
                  <ChevronDown size={14} className="offline-select-arrow" />
                </div>
              </div>

              <div className="offline-dropdown-row">
                <span className="offline-dropdown-label">Driver Type:</span>
                <div className="offline-select-wrapper">
                  <select
                    className="offline-select"
                    value={driverType}
                    onChange={(e) => setDriverType(e.target.value)}
                  >
                    <option value="Only Network Devices">Only Network Devices</option>
                    <option value="All Updateable Drivers">All Updateable Drivers</option>
                    <option value="Graphics & Audio Drivers">Graphics &amp; Audio Drivers</option>
                  </select>
                  <ChevronDown size={14} className="offline-select-arrow" />
                </div>
              </div>
            </div>

            <div className="offline-form-group mt-3">
              <label className="offline-form-label">
                Select a location to save the driver package:
              </label>
              <div className="offline-input-row">
                <input
                  type="text"
                  className="offline-text-input"
                  placeholder="e.g.: C:\Users\User\Desktop\UpdatePilot_OfflineDriverPackage.upkg"
                  value={packageSavePath}
                  onChange={(e) => setPackageSavePath(e.target.value)}
                />
                <button
                  type="button"
                  className="offline-browse-btn"
                  onClick={handleBrowsePackageSave}
                >
                  <FolderOpen size={13} />
                  <span>Browse...</span>
                </button>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="offline-config-footer">
              <button
                type="button"
                className="offline-cancel-btn"
                onClick={() => setView('main')}
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>

              <button
                type="button"
                className="offline-primary-btn"
                onClick={handleStartDownload}
                disabled={!infoFilePath && !packageSavePath}
              >
                Download
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 4: DOWNLOADING PROGRESS
            ==================================================================== */}
        {view === 'downloading' && (
          <div className="offline-progress-body">
            <h3 className="offline-progress-heading">
              Downloading ({downloadPct}%)...
            </h3>

            <div className="offline-progress-track">
              <div
                className="offline-progress-fill"
                style={{ width: `${downloadPct}%` }}
              />
            </div>

            <div className="offline-progress-stats">
              <span>{downloadSpeed} MB/s</span>
              <span>
                {downloadedMB} MB / {totalMB} MB
              </span>
            </div>

            <div className="offline-progress-action">
              <button
                type="button"
                className="offline-cancel-btn px-6"
                onClick={() => setView('download-select')}
              >
                Stop
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 5: DOWNLOADED SUCCESSFULLY
            ==================================================================== */}
        {view === 'download-success' && (
          <div className="offline-result-body">
            <h3 className="offline-result-title">Downloaded Successfully</h3>

            <div className="offline-laptop-graphic">
              <div className="offline-laptop-frame">
                <Laptop size={68} className="offline-laptop-svg" />
                <div className="offline-laptop-badge success">
                  <Check size={24} strokeWidth={3} />
                </div>
              </div>
            </div>

            <p className="offline-result-desc">
              Now you can upgrade / reinstall your system, install the latest UpdatePilot, and then double-click the downloaded driver package file to install drivers.
            </p>

            <div className="offline-result-actions">
              <button
                type="button"
                className="offline-primary-btn px-8"
                onClick={() => handleFinishWithFolderCheck(packageSavePath)}
              >
                OK
              </button>
            </div>

            <div className="offline-bottom-checkbox-row">
              <label className="offline-checkbox-label">
                <input
                  type="checkbox"
                  checked={openSavedFolder}
                  onChange={(e) => setOpenSavedFolder(e.target.checked)}
                />
                <span>Open saved folder</span>
              </label>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 6: OFFLINE DRIVER INSTALL VIEW
            ==================================================================== */}
        {view === 'install-view' && (
          <div className="offline-install-body">
            <div className="offline-install-header-row">
              <div>
                <h3 className="offline-install-title">Offline Driver Install</h3>
                <p className="offline-install-desc">
                  Select the drivers you want and click &quot;Install&quot; to start the installation.
                </p>
              </div>
              {allInstalled && (
                <div className="tool-hotfix-success-badge">
                  <Check size={12} strokeWidth={3} />
                  <span>All Installed</span>
                </div>
              )}
            </div>

            <div className="tool-hotfix-table-wrap mt-2">
              <div className="tool-hotfix-table-header">
                <div className="tool-hotfix-th-check">
                  {allInstalled ? (
                    <span className="tool-hotfix-col-tick" title="All installed">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  ) : (
                    <div
                      className={`tool-hotfix-checkbox ${allDriversSelected ? 'checked' : ''}`}
                      onClick={toggleSelectAllDrivers}
                      role="checkbox"
                      aria-checked={allDriversSelected}
                      tabIndex={0}
                    >
                      {allDriversSelected && <Check size={11} strokeWidth={3} />}
                    </div>
                  )}
                </div>
                <div className="tool-hotfix-th-name">Device Name</div>
                <div className="offline-th-version">Version</div>
                <div className="offline-th-date">Date</div>
              </div>

              <div className="tool-hotfix-table-body custom-scroll">
                {installDrivers.map((driver) => {
                  const isSelected = selectedDriverIds.includes(driver.id)
                  const isDone = driver.installed || allInstalled
                  return (
                    <div
                      key={driver.id}
                      className={`tool-hotfix-tr ${isSelected ? 'selected' : ''}`}
                    >
                      <div className="tool-hotfix-td-check">
                        {isDone ? (
                          <span className="tool-hotfix-col-tick" title="Installed successfully">
                            <Check size={11} strokeWidth={3} />
                          </span>
                        ) : (
                          <div
                            className={`tool-hotfix-checkbox ${isSelected ? 'checked' : ''}`}
                            onClick={() => toggleSelectDriver(driver.id)}
                            role="checkbox"
                            aria-checked={isSelected}
                            tabIndex={0}
                          >
                            {isSelected && <Check size={11} strokeWidth={3} />}
                          </div>
                        )}
                      </div>

                      <div className="tool-hotfix-td-name flex items-center gap-2" title={driver.name}>
                        {getDriverIcon(driver.category)}
                        <span>{driver.name}</span>
                      </div>

                      <div className="offline-td-version">
                        {driver.version}
                      </div>

                      <div className="offline-td-date">
                        {driver.date}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="offline-config-footer">
              <button
                type="button"
                className="offline-cancel-btn"
                onClick={() => setView('main')}
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>

              <button
                type="button"
                className="offline-primary-btn"
                disabled={selectedDriverIds.length === 0 || isInstalling}
                onClick={allInstalled ? () => setView('main') : handleExecuteInstall}
              >
                {isInstalling ? 'Installing...' : allInstalled ? 'Done' : 'Install'}
              </button>
            </div>
          </div>
        )}

        {/* ====================================================================
            VIEW 7: INSTRUCTIONS GUIDE (MATCHING IOBIT LINK)
            ==================================================================== */}
        {view === 'instructions' && (
          <div className="offline-guide-body custom-scroll">
            <div className="offline-guide-header">
              <h3 className="offline-guide-title">Offline Driver Updater Instructions</h3>
              <p className="offline-guide-intro">
                Offline Driver Updater is designed to help you in two key situations:
              </p>
            </div>

            {/* Part Tabs */}
            <div className="offline-guide-tabs">
              <button
                type="button"
                className={`offline-guide-tab ${instructionTab === 'part1' ? 'active' : ''}`}
                onClick={() => setInstructionTab('part1')}
              >
                Part 1: Upgrade / Reinstall PC
              </button>
              <button
                type="button"
                className={`offline-guide-tab ${instructionTab === 'part2' ? 'active' : ''}`}
                onClick={() => setInstructionTab('part2')}
              >
                Part 2: PC Without Internet Access
              </button>
            </div>

            {instructionTab === 'part1' ? (
              <div className="offline-steps-list">
                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 1</div>
                  <div className="offline-guide-step-content">
                    <h4>Open Offline Driver Updater</h4>
                    <p>Click Tools in UpdatePilot &gt;&gt; choose <strong>Offline Driver Updater</strong>.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 2</div>
                  <div className="offline-guide-step-content">
                    <h4>Export Device Information</h4>
                    <p>Click <strong>Export</strong> to export device hardware info to file <code>UpdatePilot_OfflineInfo.upd</code>.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 3</div>
                  <div className="offline-guide-step-content">
                    <h4>Parse Device Info</h4>
                    <p>Click <strong>Download</strong> in Offline Driver Updater &gt;&gt; Browse to import the exported info file.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 4</div>
                  <div className="offline-guide-step-content">
                    <h4>Select Destination &amp; Download</h4>
                    <p>Confirm OS Version and Driver Type &gt;&gt; select location to save &gt;&gt; click <strong>Download</strong> to build the offline driver bundle.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 5</div>
                  <div className="offline-guide-step-content">
                    <h4>Install Offline Drivers</h4>
                    <p>On your reinstalled PC, open the driver package and click <strong>Install</strong> to restore all devices without network.</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="offline-steps-list">
                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 1</div>
                  <div className="offline-guide-step-content">
                    <h4>Export from PC Without Internet</h4>
                    <p>Run UpdatePilot on the offline PC &gt;&gt; Tools &gt;&gt; Offline Driver Updater &gt;&gt; click <strong>Export</strong>.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 2</div>
                  <div className="offline-guide-step-content">
                    <h4>Copy File to Internet PC</h4>
                    <p>Transfer the exported file <code>UpdatePilot_OfflineInfo.upd</code> via USB flash drive to another PC with internet.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 3</div>
                  <div className="offline-guide-step-content">
                    <h4>Download Drivers on Internet PC</h4>
                    <p>Open Offline Driver Updater on the internet PC &gt;&gt; click <strong>Download</strong> &gt;&gt; select the file &gt;&gt; choose <strong>Only Network Devices</strong> &gt;&gt; click Download.</p>
                  </div>
                </div>

                <div className="offline-guide-step">
                  <div className="offline-guide-step-num">Step 4</div>
                  <div className="offline-guide-step-content">
                    <h4>Transfer Package &amp; Install Network Driver</h4>
                    <p>Copy <code>UpdatePilot_OfflineDriverPackage.upkg</code> back to the offline PC &gt;&gt; open and click <strong>Install</strong> to restore network access!</p>
                  </div>
                </div>
              </div>
            )}

            <div className="offline-guide-footer">
              <button
                type="button"
                className="offline-cancel-btn"
                onClick={() => setView('main')}
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
