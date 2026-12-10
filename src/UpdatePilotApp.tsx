import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock,
  Cpu,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  Home,
  Info,
  Key,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Minus,
  Monitor,
  Package,
  Palette,
  Power,
  RotateCcw,
  RotateCw,
  Rocket,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  X,
  XCircle,
  Zap,
  EyeOff,
  Globe,
  SlidersHorizontal,
  Tv,
  Wifi,
  MousePointer,
  Volume2,
  Gamepad2,
  Network,
  Trash2,
  Wrench,
} from 'lucide-react'
import type {
  AppSettings,
  AppUpdateInfo,
  AppUpdateProgress,
  AvailableUpgrade,
  DeviceDriverItem,
  DriverBackupItem,
  IgnoredItem,
  SystemRestorePointItem,
  InstallCommandResult,
  InstalledUpdateResult,
  InstallProgress,
  ScanProgress,
  FullSystemInfo,
  ToolsOverviewData,
  CatalogStats,
} from './electron'
import { getTranslation } from './i18n/translations'
import { LanguageDropdown } from './components/LanguageDropdown'
import { ToolHotfixModal } from './components/ToolHotfixModal'
import { OfflineDriverModal } from './components/OfflineDriverModal'
import { MarketingModal } from './components/MarketingModal'
import { LicenseActivationModal } from './components/LicenseActivationModal'
import { BatchUpdateGateModal } from './components/BatchUpdateGateModal'
import { UpdateDetailModal } from './components/UpdateDetailModal'
import type { LicenseState } from './services/licenseManager'
import { getStoredLicense } from './services/licenseManager'
import './UpdatePilot.css'
import heroLaptopImg from './assets/hero-laptop.png'
import sidebarWaveImg from './assets/sidebar-wave.png'
import appLogoPng from './logo.png'
import { brandConfig } from './brandConfig'

type Screen = 'home' | 'scanning' | 'results' | 'installing' | 'finished' | 'settings' | 'backup' | 'tools' | 'sysinfo'
type Filter = 'all' | 'apps' | 'windows' | 'drivers' | 'game-drivers' | 'missing-drivers'
type SettingsTab = 'general' | 'scan' | 'drivers' | 'logs' | 'ignored' | 'network' | 'scheduler'
type SysinfoTab = 'overall' | 'os' | 'processor' | 'memory' | 'display' | 'drives' | 'network' | 'other'

const defaultSettings: AppSettings = {
  theme: 'cyan',
  customColor: '#00f2fe',
  reduceMotion: false,
  scanCategories: { apps: true, windows: true, drivers: true, gameDrivers: true, missingDrivers: true },
  updateFeedUrl: '',
  minimizeToTray: true,
  skipUac: false,
  language: 'en',
  autoScanOnStartup: false,
  driverSettings: {
    downloadFolder: `C:\\ProgramData\\${brandConfig.appName}\\Download`,
    backupFolder: `C:\\ProgramData\\${brandConfig.appName}\\Backups`,
    maxBackupVersions: 3,
    autoRestorePointBeforeInstall: true,
    autoDeleteInstalledPackages: true,
    autoBackupDriverBeforeInstall: true,
    accelerateDownload: true,
    whqlCertifiedOnly: true,
  },
  ignoredItems: [],
  proxy: {
    mode: 'none',
    host: '',
    port: '80',
    username: '',
    password: '',
  },
  scheduler: {
    enabled: false,
    frequency: 'daily',
    time: '14:00',
    dayOfWeek: 1,
    dayOfMonth: 1,
    silentScan: true,
    notifyOnUpdate: true,
    autoInstall: false,
  },
  liveCatalog: {
    enabled: true,
    apiUrl: (brandConfig as { liveCatalog?: { apiUrl?: string } }).liveCatalog?.apiUrl || 'http://127.0.0.1:4780/v1/catalog',
    readKey: (brandConfig as { liveCatalog?: { readKey?: string } }).liveCatalog?.readKey || 'up-live-read-v1',
    writeKey: (brandConfig as { liveCatalog?: { writeKey?: string } }).liveCatalog?.writeKey || 'up-live-write-v1',
    permissions: {
      read: true,
      write: true,
    },
  },
}

function cleanDeviceDisplayName(key?: string, name?: string): string {
  const candidate = (name && name.trim()) || ''
  if (
    candidate &&
    candidate !== 'Unknown' &&
    candidate !== 'Unknown Device' &&
    candidate !== 'Unknown device' &&
    !candidate.startsWith('missing:') &&
    !candidate.startsWith('VMBUS\\') &&
    !candidate.startsWith('PCI\\') &&
    !candidate.startsWith('ACPI\\') &&
    !candidate.startsWith('ROOT\\') &&
    !candidate.startsWith('USB\\') &&
    !candidate.includes('{')
  ) {
    return candidate
  }
  const raw = `${key || ''} ${candidate}`.toUpperCase()
  if (raw.includes('VMBUS')) return 'Hyper-V Virtual Machine Bus Device'
  if (raw.includes('PCI')) return 'PCI System Hardware Device'
  if (raw.includes('ACPI')) return 'ACPI System Device'
  if (raw.includes('USB')) return 'USB Peripheral Device'
  if (raw.includes('HDAUDIO') || raw.includes('AUDIO')) return 'High Definition Audio Device'
  if (raw.includes('NVIDIA') || raw.includes('DISPLAY') || raw.includes('GEFORCE')) return 'NVIDIA Display Driver'
  return 'System Hardware Device'
}

function WindowsLogo({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className}>
      <path d="M0 2.247l6.5-.89.001 6.012H0V2.247zm0 6.643h6.5l-.001 6.013-6.499-.89V8.89zm7.39-7.781L16 0v7.369H7.39V1.109zm8.61 7.781V16l-8.61-1.18V8.89H16z" />
    </svg>
  )
}

function UpdatePilotLogo({ size = 28, className = '' }: { size?: number; className?: string }) {
  const [imgError, setImgError] = useState(false)
  if (!imgError && appLogoPng) {
    return (
      <img
        src={appLogoPng}
        alt="UpdatePilot"
        width={size}
        height={size}
        className={className}
        style={{ borderRadius: '50%', objectFit: 'contain', display: 'block' }}
        onError={() => setImgError(true)}
      />
    )
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className}>
      <circle cx="16" cy="16" r="14" stroke="#2dd4bf" strokeWidth="2.5" strokeOpacity="0.25" />
      <path d="M16 4 A 12 12 0 0 1 28 16" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
      <path d="M25 12 L28 16 L31 13" stroke="#2dd4bf" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 28 A 12 12 0 0 1 4 16" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round" />
      <path d="M7 20 L4 16 L1 19" stroke="#2dd4bf" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function formatRelativeTimestamp(isoString: string | null): string {
  if (!isoString) return 'Never'
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return isoString
    const now = new Date()
    const isToday = d.toDateString() === now.toDateString()
    const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    return isToday ? `Today, ${timeStr}` : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`
  } catch {
    return 'Recent'
  }
}

function getUpgradeSize(item: AvailableUpgrade): { sizeStr: string; sizeMB: number } {
  const match = item.details?.match(/([\d.]+)\s*(MB|GB|KB)/i)
  if (match) {
    const val = parseFloat(match[1])
    const unit = match[2].toUpperCase()
    const mb = unit === 'GB' ? val * 1024 : unit === 'KB' ? val / 1024 : val
    return { sizeStr: `${val.toFixed(1)} ${unit}`, sizeMB: mb }
  }
  let hash = 0
  const idStr = item.id || item.key || ''
  for (let i = 0; i < idStr.length; i++) {
    hash = (hash << 5) - hash + idStr.charCodeAt(i)
    hash |= 0
  }
  const positive = Math.abs(hash)
  let mb = 0
  if (item.category === 'apps') {
    mb = (positive % 120) + 4.2
  } else if (item.category === 'windows') {
    mb = (positive % 450) + 120
  } else {
    mb = (positive % 60) + 1.5
  }
  return { sizeStr: `${mb.toFixed(1)} MB`, sizeMB: mb }
}

function UpdatePilotApp() {
  const [screen, setScreen] = useState<Screen>('home')
  const [upgrades, setUpgrades] = useState<AvailableUpgrade[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [filter, setFilter] = useState<Filter>('all')
  const [expandedCategories, setExpandedCategories] = useState<
    Record<'apps' | 'windows' | 'drivers' | 'gameDrivers' | 'missingDrivers', boolean>
  >({
    apps: true,
    windows: true,
    drivers: true,
    gameDrivers: true,
    missingDrivers: true,
  })
  const toggleCategory = useCallback(
    (cat: 'apps' | 'windows' | 'drivers' | 'gameDrivers' | 'missingDrivers') => {
      setExpandedCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
    },
    [],
  )
  const [_warnings, setWarnings] = useState<string[]>([])
  const [scanning, setScanning] = useState(false)
  const [backgroundScanning, setBackgroundScanning] = useState(false)
  const hasAutoScannedRef = useRef(false)
  const [stoppingScan, setStoppingScan] = useState(false)
  const [_scanProgress, setScanProgress] = useState<ScanProgress>({ stage: 'apps', status: 'started' })
  const [scanCounts, setScanCounts] = useState<{
    apps: number | null
    windows: number | null
    drivers: number | null
    gameDrivers: number | null
    missingDrivers: number | null
  }>({ apps: null, windows: null, drivers: null, gameDrivers: null, missingDrivers: null })
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [scanError, setScanError] = useState('')
  const [installNotice, setInstallNotice] = useState('')
  const [installProgress, setInstallProgress] = useState<InstallProgress>({ status: 'started', total: 0, completed: 0 })
  const [installResult, setInstallResult] = useState<InstallCommandResult | null>(null)
  const [cancellingInstall, setCancellingInstall] = useState(false)
  const [restartCountdown, setRestartCountdown] = useState<number | null>(null)
  const [restartCancelled, setRestartCancelled] = useState(false)
  const restartTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [totalFoundBeforeInstall, setTotalFoundBeforeInstall] = useState<number>(0)
  const [lastScan, setLastScan] = useState<string | null>(null)
  const [windowMaximized, setWindowMaximized] = useState(false)
  const [settings, setSettings] = useState<AppSettings>(defaultSettings)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [settingsMessage, setSettingsMessage] = useState('')
  const settingsMsgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general')
  const [updateLogs, setUpdateLogs] = useState<Array<{ id: string; date: string; total: number; installed: number; failed: number; htmlPath?: string; textPath?: string; summary?: string }>>([])
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [catalogStats, setCatalogStats] = useState<CatalogStats | null>(null)
  const [showLiveCatalogModal, setShowLiveCatalogModal] = useState(false)
  const [syncingLiveCatalog, setSyncingLiveCatalog] = useState(false)

  const loadCatalogStats = useCallback(async () => {
    try {
      const stats = await window.updatePilot?.getCatalogStats()
      if (stats) setCatalogStats(stats)
    } catch {}
  }, [])

  const loadUpdateLogs = useCallback(async () => {
    try {
      setLoadingLogs(true)
      const logs = await window.updatePilot?.getUpdateLogs()
      if (Array.isArray(logs)) setUpdateLogs(logs)
    } catch {
      setUpdateLogs([])
    } finally {
      setLoadingLogs(false)
    }
  }, [])

  useEffect(() => {
    if (screen === 'settings' && (settingsTab === 'logs' || settingsTab === 'drivers')) {
      void loadUpdateLogs()
    }
    if (screen === 'settings' && (settingsTab === 'scan' || settingsTab === 'drivers')) {
      void loadCatalogStats()
    }
  }, [screen, settingsTab, loadUpdateLogs, loadCatalogStats])
  const [selectedIgnoredIds, setSelectedIgnoredIds] = useState<string[]>([])
  const [language, setLanguage] = useState<string>('en')
  const t = useCallback((key: string) => getTranslation(language, key), [language])
  const startScanRef = useRef<() => Promise<void>>(() => Promise.resolve())
  const [scanInstallable, setScanInstallable] = useState(true)
  const [backupTab, setBackupTab] = useState<'backup-drivers' | 'restore-point'>('backup-drivers')
  const [driverBackups, setDriverBackups] = useState<DriverBackupItem[]>([])
  const [driverBackupsLoading, setDriverBackupsLoading] = useState(false)
  const [systemRestorePoints, setSystemRestorePoints] = useState<SystemRestorePointItem[]>([])
  const [systemRestorePointsLoading, setSystemRestorePointsLoading] = useState(false)
  const [backupActionState, setBackupActionState] = useState<{ busy: boolean; message: string; isError?: boolean } | null>(null)
  const [showDriverModal, setShowDriverModal] = useState(false)
  const [restoreModalBackup, setRestoreModalBackup] = useState<DriverBackupItem | null>(null)
  const [restoreModalDrivers, setRestoreModalDrivers] = useState<DeviceDriverItem[]>([])
  const [restoreModalLoading, setRestoreModalLoading] = useState(false)
  const [selectedRestoreInfs, setSelectedRestoreInfs] = useState<string[]>([])
  const [restoreSearchQuery, setRestoreSearchQuery] = useState('')
  const [driverRestoreInProgress, setDriverRestoreInProgress] = useState(false)
  const [restoreSuccessMessage, setRestoreSuccessMessage] = useState<string | null>(null)
  const [deviceDrivers, setDeviceDrivers] = useState<DeviceDriverItem[]>([])
  const [deviceDriversLoading, setDeviceDriversLoading] = useState(false)
  const [selectedDriverInfs, setSelectedDriverInfs] = useState<string[]>([])
  const [driverSearchQuery, setDriverSearchQuery] = useState('')
  const [driverBackupInProgress, setDriverBackupInProgress] = useState(false)
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [showOptionsMenu, setShowOptionsMenu] = useState(false)
  const [showAboutModal, setShowAboutModal] = useState(false)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const optionsMenuRef = useRef<HTMLDivElement>(null)
  const [rowContextMenu, setRowContextMenu] = useState<{
    x: number
    y: number
    item: AvailableUpgrade
  } | null>(null)
  const contextMenuRef = useRef<HTMLDivElement>(null)
  const colorInputRef = useRef<HTMLInputElement>(null)
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false)

  // Tools & System Hotfix Suite state
  const [toolsOverview, setToolsOverview] = useState<ToolsOverviewData | null>(null)
  const [activeToolModalKey, setActiveToolModalKey] = useState<string | null>(null)
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false)

  // Notification center state
  const [dismissedNotifKeys, setDismissedNotifKeys] = useState<string[]>([])

  // Marketing & Promotional Popups state
  const isMarketingEnabled = (brandConfig.marketing as { enabled?: boolean } | undefined)?.enabled !== false
  const [showMarketingModal, setShowMarketingModal] = useState(false)

  // Business Model & License state
  const [licenseState, setLicenseState] = useState<LicenseState>(getStoredLicense)
  const licenseStateRef = useRef<LicenseState>(licenseState)
  const isMarketingEnabledRef = useRef(isMarketingEnabled)
  useEffect(() => {
    licenseStateRef.current = licenseState
    isMarketingEnabledRef.current = isMarketingEnabled
  }, [licenseState, isMarketingEnabled])

  const [showLicenseModal, setShowLicenseModal] = useState(false)
  const [showBatchGateModal, setShowBatchGateModal] = useState(false)
  const [selectedUpgradeDetail, setSelectedUpgradeDetail] = useState<AvailableUpgrade | null>(null)

  const loadToolsOverview = useCallback(async () => {
    if (!window.updatePilot?.getToolsOverview) return
    try {
      const res = await window.updatePilot.getToolsOverview()
      setToolsOverview(res)
    } catch (err) {
      console.warn('Failed to load tools overview:', err)
    }
  }, [])

  const runBackgroundScan = useCallback(async (options?: { isPostRestart?: boolean }) => {
    if (scanning || backgroundScanning) return
    setBackgroundScanning(true)
    try {
      if (!window.updatePilot?.scanAvailableUpdates) return
      const result = await window.updatePilot.scanAvailableUpdates(settings.scanCategories)
      if (result && !result.cancelled && !result.error) {
        setUpgrades(result.updates)
        setSelectedKeys(result.updates.map((item) => item.key))
        setScanInstallable(true)
        setWarnings(result.warnings)
        setLastScan(result.scannedAt ?? new Date().toISOString())
        setScanCounts({
          apps: result.updates.filter((u) => u.category === 'apps').length,
          windows: result.updates.filter((u) => u.category === 'windows').length,
          drivers: result.updates.filter((u) => u.category === 'drivers' && !u.isMissingDriver && !u.isGameDriver && !u.isGameReady).length,
          gameDrivers: result.updates.filter((u) => (u.isGameDriver || u.isGameReady) && !u.isMissingDriver).length,
          missingDrivers: result.updates.filter((u) => u.isMissingDriver).length,
        })

        // If post-restart or forced scan completed, navigate to results and bring window to front
        if (options?.isPostRestart) {
          setScreen('results')
          await window.updatePilot?.forceForeground?.()
        }
      }
    } catch (err) {
      console.warn('Background auto-scan error:', err)
    } finally {
      setBackgroundScanning(false)
    }
  }, [scanning, backgroundScanning, settings.scanCategories])



  // App self-update states
  const [appVersion, setAppVersion] = useState<string>('0.1.0')
  const [appCheckingUpdate, setAppCheckingUpdate] = useState(false)
  const [appUpdateInfo, setAppUpdateInfo] = useState<AppUpdateInfo | null>(null)
  const [appUpdateError, setAppUpdateError] = useState('')
  const [appDownloading, setAppDownloading] = useState(false)
  const [appDownloadProgress, setAppDownloadProgress] = useState<AppUpdateProgress | null>(null)
  const [appInstalling, setAppInstalling] = useState(false)

  // System Information states
  const [sysinfoTab, setSysinfoTab] = useState<SysinfoTab>('overall')
  const [fullSysInfo, setFullSysInfo] = useState<FullSystemInfo | null>(null)
  const [isSysInfoLoading, setIsSysInfoLoading] = useState(false)
  const [sysInfoExporting, setSysInfoExporting] = useState(false)
  const [sysInfoExportMessage, setSysInfoExportMessage] = useState<string | null>(null)
  const [cpuUsageVal, setCpuUsageVal] = useState(11)
  const [cpuHistory, setCpuHistory] = useState<number[]>([8, 12, 10, 15, 11, 9, 14, 12, 16, 11, 10, 13, 11])

  const visibleUpgrades = useMemo(() => {
    if (filter === 'all') return upgrades
    if (filter === 'game-drivers') return upgrades.filter((item) => (item.isGameDriver || item.isGameReady) && !item.isMissingDriver)
    if (filter === 'missing-drivers') return upgrades.filter((item) => item.isMissingDriver)
    if (filter === 'drivers') return upgrades.filter((item) => item.category === 'drivers' && !item.isMissingDriver && !item.isGameDriver && !item.isGameReady)
    return upgrades.filter((item) => item.category === filter)
  }, [upgrades, filter])

  const allSelected = useMemo(() => {
    if (visibleUpgrades.length === 0) return false
    const selSet = new Set(selectedKeys.map((k) => k.toLowerCase()))
    return visibleUpgrades.every((item) => selSet.has(item.key.toLowerCase()))
  }, [visibleUpgrades, selectedKeys])

  const someSelected = useMemo(() => {
    if (visibleUpgrades.length === 0) return false
    const selSet = new Set(selectedKeys.map((k) => k.toLowerCase()))
    return visibleUpgrades.some((item) => selSet.has(item.key.toLowerCase()))
  }, [visibleUpgrades, selectedKeys])

  const isIndeterminate = useMemo(() => {
    return someSelected && !allSelected
  }, [someSelected, allSelected])

  const counts = useMemo(() => ({
    apps: upgrades.filter((item) => item.category === 'apps').length,
    windows: upgrades.filter((item) => item.category === 'windows').length,
    drivers: upgrades.filter((item) => item.category === 'drivers' && !item.isMissingDriver && !item.isGameDriver && !item.isGameReady).length,
    gameDrivers: upgrades.filter((item) => (item.isGameDriver || item.isGameReady) && !item.isMissingDriver).length,
    missingDrivers: upgrades.filter((item) => item.isMissingDriver).length,
  }), [upgrades])

  const validSelectedKeys = useMemo(() => {
    const upgradeKeySet = new Set(upgrades.map((u) => u.key.toLowerCase()))
    return selectedKeys.filter((k) => upgradeKeySet.has(k.toLowerCase()))
  }, [selectedKeys, upgrades])

  const totalSelectedSizeStr = useMemo(() => {
    const validKeySet = new Set(validSelectedKeys.map((k) => k.toLowerCase()))
    const selectedItems = upgrades.filter((item) => validKeySet.has(item.key.toLowerCase()))
    const totalMB = selectedItems.reduce((acc, item) => acc + getUpgradeSize(item).sizeMB, 0)
    if (totalMB >= 1024) {
      return `${(totalMB / 1024).toFixed(1)} GB`
    }
    return `${totalMB.toFixed(1)} MB`
  }, [upgrades, validSelectedKeys])

  useEffect(() => {
    if (!scanning) return
    const startedAt = Date.now()
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 250)
    return () => window.clearInterval(timer)
  }, [scanning])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setShowOptionsMenu(false)
      }
    }
    if (showOptionsMenu) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showOptionsMenu])

  useEffect(() => {
    if (!rowContextMenu) return
    const handleClickOutside = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setRowContextMenu(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRowContextMenu(null)
    }
    const handleDismiss = () => {
      setRowContextMenu(null)
    }
    window.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('wheel', handleDismiss, { passive: true })
    return () => {
      window.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('wheel', handleDismiss)
    }
  }, [rowContextMenu])

  useEffect(() => {
    let mounted = true
    window.updatePilot?.getSettings().then((saved) => {
      if (mounted && saved) {
        setSettings(saved)
        if (saved.language) setLanguage(saved.language)
      }
    }).catch(() => undefined)

    window.updatePilot?.getAppVersion().then((v) => {
      if (mounted && v) setAppVersion(v)
    }).catch(() => undefined)

    window.updatePilot?.getLastScan().then((saved) => {
      if (!mounted || !saved) return
      setUpgrades(saved.updates)
      setSelectedKeys(saved.installable === false ? [] : saved.updates.map((item) => item.key))
      setWarnings(saved.warnings)
      setLastScan(saved.scannedAt)
      setScanInstallable(saved.installable !== false)
      setScanCounts({
        apps: saved.scannedCategories?.apps === false || saved.warnings.includes('Installed apps could not be checked.') ? null : saved.updates.filter((item) => item.category === 'apps').length,
        windows: saved.scannedCategories?.windows === false || saved.warnings.includes('Windows updates and drivers could not be checked.') ? null : saved.updates.filter((item) => item.category === 'windows').length,
        drivers: saved.scannedCategories?.drivers === false || saved.warnings.includes('Windows updates and drivers could not be checked.') ? null : saved.updates.filter((item) => item.category === 'drivers' && !item.isMissingDriver && !item.isGameDriver && !item.isGameReady).length,
        gameDrivers: saved.scannedCategories?.gameDrivers === false || saved.warnings.includes('Windows updates and drivers could not be checked.') ? null : saved.updates.filter((item) => (item.isGameDriver || item.isGameReady) && !item.isMissingDriver).length,
        missingDrivers: saved.scannedCategories?.missingDrivers === false || saved.warnings.includes('Windows updates and drivers could not be checked.') ? null : saved.updates.filter((item) => item.isMissingDriver).length,
      })
    }).catch(() => undefined)

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!settings.autoScanOnStartup || hasAutoScannedRef.current) return
    const timer = setTimeout(() => {
      if (!hasAutoScannedRef.current) {
        hasAutoScannedRef.current = true
        void runBackgroundScan()
      }
    }, 30000)
    return () => clearTimeout(timer)
  }, [settings.autoScanOnStartup, runBackgroundScan])

  useEffect(() => {
    window.updatePilot?.getWindowState().then((state) => setWindowMaximized(state.maximized)).catch(() => undefined)
    const stopWindowState = window.updatePilot?.onWindowStateChanged?.((state) => {
      setWindowMaximized(state.maximized)
    })


    const stopNav = window.updatePilot?.onNavigateScreen?.((data) => {
      if (data?.screen) {
        setScreen(data.screen as Screen)
        if (data.tab && (data.tab === 'all' || data.tab === 'apps' || data.tab === 'windows' || data.tab === 'drivers')) {
          setFilter(data.tab)
        }
      }
    })
    const stopTriggerScan = window.updatePilot?.onTriggerScan?.(() => {
      void startScanRef.current()
    })
    const stopScheduledScan = window.updatePilot?.onTriggerScheduledScan?.(() => {
      void startScanRef.current()
    })
    const stopMarketingModal = window.updatePilot?.onOpenMarketingModal?.(() => {
      setShowMarketingModal(true)
    })
    const stopCheckTrayPromo = window.updatePilot?.onCheckTrayPromo?.(() => {
      if (!licenseStateRef.current.isPro && isMarketingEnabledRef.current) {
        window.updatePilot?.showPromoTray?.()
      }
    })
    const stopPostRestartScan = window.updatePilot?.onPostRestartScan?.(() => {
      void runBackgroundScan({ isPostRestart: true })
    })
    return () => {
      stopWindowState?.()
      stopNav?.()
      stopTriggerScan?.()
      stopScheduledScan?.()
      stopMarketingModal?.()
      stopCheckTrayPromo?.()
      stopPostRestartScan?.()
    }
  }, [])

  async function toggleWindowMaximize() {
    const maximized = await window.updatePilot?.toggleMaximizeWindow()
    if (maximized !== undefined) setWindowMaximized(maximized)
  }

  async function persistSettings(nextSettings: AppSettings) {
    if (!window.updatePilot || settingsSaving) return
    const prev = settings
    setSettings(nextSettings)
    setSettingsSaving(true)
    try {
      const saved = await window.updatePilot.saveSettings(nextSettings)
      setSettings(saved)
      if (saved.language) setLanguage(saved.language)
      setSettingsMessage(t('settings.saveSuccess'))
      if (settingsMsgTimerRef.current) clearTimeout(settingsMsgTimerRef.current)
      settingsMsgTimerRef.current = setTimeout(() => {
        setSettingsMessage('')
      }, 2500)
    } catch {
      setSettings(prev)
      setSettingsMessage(t('settings.saveFailed'))
      if (settingsMsgTimerRef.current) clearTimeout(settingsMsgTimerRef.current)
      settingsMsgTimerRef.current = setTimeout(() => {
        setSettingsMessage('')
      }, 3500)
    } finally {
      setSettingsSaving(false)
    }
  }

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang)
    const nextSettings = { ...settings, language: newLang }
    setSettings(nextSettings)
    void persistSettings(nextSettings)
  }

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = language
  }, [language])

  const handleBrowseDownloadFolder = async () => {
    const chosen = await window.updatePilot?.selectDirectory(settings.driverSettings?.downloadFolder)
    if (chosen) {
      void persistSettings({
        ...settings,
        driverSettings: {
          ...settings.driverSettings,
          downloadFolder: chosen,
        },
      })
    }
  }

  const handleBrowseBackupFolder = async () => {
    const chosen = await window.updatePilot?.selectDirectory(settings.driverSettings?.backupFolder)
    if (chosen) {
      void persistSettings({
        ...settings,
        driverSettings: {
          ...settings.driverSettings,
          backupFolder: chosen,
        },
      })
    }
  }

  const handleIgnoreUpdate = (item: AvailableUpgrade, e?: React.MouseEvent) => {
    e?.stopPropagation()
    const newIgnored: IgnoredItem = {
      id: item.key,
      name: item.name,
      version: item.availableVersion || item.installedVersion || '1.0.0',
      dateIgnored: new Date().toLocaleDateString(),
      type: item.category as 'driver' | 'app' | 'windows',
    }
    const currentIgnored = settings.ignoredItems || []
    if (currentIgnored.some((x) => x.id === item.key)) return
    const nextSettings: AppSettings = {
      ...settings,
      ignoredItems: [...currentIgnored, newIgnored],
    }
    void persistSettings(nextSettings)
    setUpgrades((prev) => prev.filter((u) => u.key !== item.key))
    setSelectedKeys((prev) => prev.filter((k) => k !== item.key))
  }

  const handleRecoverSelectedIgnored = () => {
    if (selectedIgnoredIds.length === 0) return
    const selSet = new Set(selectedIgnoredIds)
    const remaining = (settings.ignoredItems || []).filter((item) => !selSet.has(item.id))
    const nextSettings: AppSettings = {
      ...settings,
      ignoredItems: remaining,
    }
    void persistSettings(nextSettings)
    setSelectedIgnoredIds([])
  }

  const toggleSelectAllIgnored = () => {
    const all = settings.ignoredItems || []
    if (selectedIgnoredIds.length === all.length && all.length > 0) {
      setSelectedIgnoredIds([])
    } else {
      setSelectedIgnoredIds(all.map((item) => item.id))
    }
  }

  const toggleSelectOneIgnored = (id: string) => {
    setSelectedIgnoredIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  async function startScan(forceGlobalSync = false) {
    startScanRef.current = () => startScan(false)
    if (scanning) return
    setBackgroundScanning(false)
    setScanning(true)
    setStoppingScan(false)
    setScanError('')
    setWarnings([])
    setElapsedSeconds(0)
    setScanCounts({ apps: null, windows: null, drivers: null, gameDrivers: null, missingDrivers: null })
    const firstStage: ScanProgress['stage'] = settings.scanCategories.apps
      ? 'apps'
      : settings.scanCategories.windows ? 'windows' : 'drivers'
    setScanProgress({ stage: firstStage, status: 'started' })
    setScreen('scanning')

    let stopListening: (() => void) | undefined
    try {
      if (!window.updatePilot) throw new Error('Scan service unavailable.')
      stopListening = window.updatePilot.onScanProgress((prog) => {
        setScanProgress(prog)
        if (prog.status === 'complete' && prog.count !== undefined) {
          setScanCounts((curr) => ({ ...curr, [prog.stage]: prog.count }))
        }
      })
      const result = await window.updatePilot.scanAvailableUpdates(settings.scanCategories, { forceGlobalSync })
      if (result.cancelled) {
        setScreen('home')
        return
      }
      if (result.error) throw new Error(result.error)

      setUpgrades(result.updates)
      setSelectedKeys(result.updates.map((item) => item.key))
      setScanInstallable(true)
      setWarnings(result.warnings)
      setFilter('all')
      setLastScan(result.scannedAt ?? new Date().toISOString())
      setScreen('results')
      void loadCatalogStats()

      const drivers = result.updates.filter((u) => u.category === 'drivers')
      const sampleDrivers = drivers.slice(0, 3).map((u) => ({
        name: u.name,
        details: u.details || 'Device driver',
        availableVersion: u.availableVersion,
        category: u.category,
      }))
      const sampleUpdates = result.updates.slice(0, 3).map((u) => ({
        name: u.name,
        details: u.details || (u.category === 'apps' ? 'Software update' : 'Windows update'),
        availableVersion: u.availableVersion,
        category: u.category,
      }))

      void window.updatePilot?.showScanToast({
        updatesCount: result.updates.length,
        driverCount: drivers.length,
        sampleDrivers,
        sampleUpdates,
      })

      void window.updatePilot?.notifyIfMinimized({
        title: 'Scan Completed',
        body: result.updates && result.updates.length > 0
          ? `${result.updates.length} update(s) found for your system.`
          : 'Your system is completely up to date.',
      })
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed.')
      setScreen('results')
    } finally {
      stopListening?.()
      setScanning(false)
      setStoppingScan(false)
    }
  }

  async function stopScan() {
    if (!scanning || stoppingScan) return
    setStoppingScan(true)
    try {
      await window.updatePilot?.cancelScan()
    } catch {
      setStoppingScan(false)
    }
  }

  async function cancelInstallation() {
    if (cancellingInstall) return
    setCancellingInstall(true)
    try {
      if (window.updatePilot?.cancelInstall) {
        await window.updatePilot.cancelInstall()
      }
    } catch {
      // ignore
    } finally {
      // Ensure we immediately show finish screen with cancellation summary
      const cancelledResults: InstalledUpdateResult[] = selectedKeys.map((key) => {
        const item = upgrades.find((u) => u.key.toLowerCase() === key.toLowerCase())
        return {
          key,
          name: cleanDeviceDisplayName(key, item?.name),
          category: item?.category ?? 'apps',
          status: 'failed',
          message: 'Installation cancelled by user.',
          rebootRequired: false,
        }
      })
      const fallbackResult: InstallCommandResult = {
        results: cancelledResults,
        installedCount: 0,
        downloadedCount: 0,
        failedCount: selectedKeys.length,
        restartRequired: false,
        cancelled: true,
      }
      setInstallResult((curr) => curr ?? fallbackResult)
      setScreen('finished')
      setCancellingInstall(false)
    }
  }

  async function handleTriggerInstall() {
    const valid = selectedKeys.filter((k) => upgrades.some((u) => u.key.toLowerCase() === k.toLowerCase()))
    if (valid.length === 0 || screen !== 'results' || !scanInstallable) return

    // Freemium Business Model Gate:
    // If multiple updates are selected and user is on Free Edition, prompt batch upgrade
    if (valid.length > 1 && !licenseState.isPro) {
      setShowBatchGateModal(true)
      return
    }

    await executeInstallation(valid)
  }

  async function executeInstallation(targetKeys: string[]) {
    const cleanTargetKeys = targetKeys.filter((k) => upgrades.some((u) => u.key.toLowerCase() === k.toLowerCase()))
    if (cleanTargetKeys.length === 0 || !scanInstallable) return
    setInstallNotice('')
    setInstallResult(null)
    setCancellingInstall(false)
    setTotalFoundBeforeInstall(upgrades.length)
    setInstallProgress({ status: 'started', total: cleanTargetKeys.length, completed: 0 })
    setScreen('installing')
    let stopListening: (() => void) | undefined

    try {
      if (!window.updatePilot) throw new Error('Update installation unavailable.')
      stopListening = window.updatePilot.onInstallProgress((progress) => {
        setInstallProgress((prev) => ({
          ...prev,
          ...progress,
          phase: progress.phase ?? (progress.status === 'finished' ? undefined : prev.phase),
        }))
      })
      const rawResult = await window.updatePilot.installSelectedUpdates(cleanTargetKeys)
      if (rawResult.error) throw new Error(rawResult.error)

      const safeResults: InstalledUpdateResult[] = Array.isArray(rawResult.results) && rawResult.results.length > 0
        ? rawResult.results.map((r) => ({
            ...r,
            name: cleanDeviceDisplayName(r.key, r.name),
          }))
        : cleanTargetKeys.map((key) => {
            const item = upgrades.find((u) => u.key.toLowerCase() === key.toLowerCase())
            return {
              key,
              name: cleanDeviceDisplayName(key, item?.name),
              category: item?.category ?? 'apps',
              status: 'failed',
              message: 'Installation cancelled by user.',
              rebootRequired: false,
            }
          })

      const installedCount = rawResult.installedCount ?? safeResults.filter((i) => i.status === 'installed').length
      const failedCount = rawResult.failedCount ?? (rawResult.cancelled ? cleanTargetKeys.length : safeResults.filter((i) => i.status === 'failed').length)
      const isCancelled = Boolean(rawResult.cancelled)

      const fullResult: InstallCommandResult = {
        results: safeResults,
        installedCount,
        downloadedCount: rawResult.downloadedCount ?? (isCancelled && installedCount === 0 ? 0 : installedCount),
        failedCount,
        restartRequired: Boolean(rawResult.restartRequired),
        cancelled: isCancelled,
        driverBackupCompleted: Boolean(rawResult.driverBackupCompleted),
        driverBackupCount: rawResult.driverBackupCount,
        restorePointCreated: Boolean(rawResult.restorePointCreated),
      }

      setInstallResult(fullResult)
      const installedKeys = new Set(safeResults.filter((i) => i.status === 'installed').map((i) => i.key.toLowerCase()))
      const failedKeys = safeResults.filter((i) => i.status === 'failed').map((i) => i.key)
      
      setUpgrades((prev) => {
        const nextUpgrades = prev.filter((i) => !installedKeys.has(i.key.toLowerCase()))
        const nextUpgradeKeys = new Set(nextUpgrades.map((u) => u.key.toLowerCase()))
        setSelectedKeys((curr) => {
          if (failedKeys.length > 0) {
            const validFailed = failedKeys.filter((k) => nextUpgradeKeys.has(k.toLowerCase()))
            if (validFailed.length > 0) return validFailed
          }
          const validRemaining = curr.filter((k) => !installedKeys.has(k.toLowerCase()) && nextUpgradeKeys.has(k.toLowerCase()))
          return validRemaining.length > 0 ? validRemaining : nextUpgrades.map((u) => u.key)
        })
        return nextUpgrades
      })
      setScanInstallable(true)
      setLastScan(new Date().toISOString())

      void window.updatePilot?.notifyIfMinimized({
        title: isCancelled ? 'Installation Cancelled' : 'Installation Complete',
        body: isCancelled
          ? `Installation stopped. ${installedCount} installed, ${failedCount} cancelled or failed.`
          : failedCount > 0
          ? `${installedCount} update(s) installed successfully. ${failedCount} failed.`
          : `All ${installedCount} update(s) installed successfully.`,
      })
      setScreen('finished')
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Installation error.'
      setInstallNotice(errMsg)
      setScreen('results')
    } finally {
      stopListening?.()
      setCancellingInstall(false)
    }
  }

  const handleOpenUpdateLog = useCallback(async () => {
    try {
      if (window.updatePilot?.openUpdateLog) {
        await window.updatePilot.openUpdateLog(installResult)
      }
    } catch (err) {
      console.warn('Failed to open update log:', err)
    }
  }, [installResult])

  const handleManualRestart = useCallback(() => {
    if (restartTimerRef.current) {
      clearInterval(restartTimerRef.current)
      restartTimerRef.current = null
    }
    setRestartCountdown(null)
    void window.updatePilot?.restartSystem()
  }, [])

  const handleCancelRestartCountdown = useCallback(() => {
    if (restartTimerRef.current) {
      clearInterval(restartTimerRef.current)
      restartTimerRef.current = null
    }
    setRestartCountdown(null)
    setRestartCancelled(true)
  }, [])

  const handleCancelRestartAndNavigate = useCallback((targetScreen: Screen) => {
    if (restartTimerRef.current) {
      clearInterval(restartTimerRef.current)
      restartTimerRef.current = null
    }
    setRestartCountdown(null)
    setRestartCancelled(false)
    setInstallNotice('')
    if (targetScreen === 'results') {
      setSelectedKeys(upgrades.map((u) => u.key))
    }
    setScreen(targetScreen)
  }, [upgrades])

  // Automatic restart countdown lifecycle (60s timer)
  useEffect(() => {
    if (screen === 'finished' && installResult?.restartRequired) {
      setRestartCancelled(false)
      setRestartCountdown(60)
    } else {
      setRestartCountdown(null)
      setRestartCancelled(false)
      if (restartTimerRef.current) {
        clearInterval(restartTimerRef.current)
        restartTimerRef.current = null
      }
    }
  }, [screen, installResult?.restartRequired])

  useEffect(() => {
    if (restartCountdown === null) {
      if (restartTimerRef.current) {
        clearInterval(restartTimerRef.current)
        restartTimerRef.current = null
      }
      return
    }

    if (restartCountdown <= 0) {
      if (restartTimerRef.current) {
        clearInterval(restartTimerRef.current)
        restartTimerRef.current = null
      }
      void window.updatePilot?.restartSystem()
      return
    }

    restartTimerRef.current = setInterval(() => {
      setRestartCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => {
      if (restartTimerRef.current) {
        clearInterval(restartTimerRef.current)
        restartTimerRef.current = null
      }
    }
  }, [restartCountdown])

  const toggleOne = useCallback((key: string) => {
    if (!key) return
    setSelectedKeys((curr) => {
      const target = key.toLowerCase()
      const exists = curr.some((k) => k.toLowerCase() === target)
      return exists
        ? curr.filter((k) => k.toLowerCase() !== target)
        : [...curr, key]
    })
  }, [])

  const toggleAll = useCallback(() => {
    setSelectedKeys((curr) => {
      const visibleKeys = visibleUpgrades.map((i) => i.key)
      if (visibleKeys.length === 0) return curr
      const visibleKeySetLower = new Set(visibleKeys.map((k) => k.toLowerCase()))
      const allVisibleSelected = visibleKeys.every((k) =>
        curr.some((c) => c.toLowerCase() === k.toLowerCase())
      )

      if (allVisibleSelected) {
        // Deselect all visible
        return curr.filter((k) => !visibleKeySetLower.has(k.toLowerCase()))
      } else {
        // Select all visible
        const currLowerSet = new Set(curr.map((k) => k.toLowerCase()))
        const toAdd = visibleKeys.filter((k) => !currLowerSet.has(k.toLowerCase()))
        return [...curr, ...toAdd]
      }
    })
  }, [visibleUpgrades])

  const toggleGroupSelection = useCallback((groupItems: AvailableUpgrade[]) => {
    setSelectedKeys((curr) => {
      const groupKeys = groupItems.map((i) => i.key)
      if (groupKeys.length === 0) return curr
      const groupKeySetLower = new Set(groupKeys.map((k) => k.toLowerCase()))
      const allGroupSelected = groupKeys.every((k) =>
        curr.some((c) => c.toLowerCase() === k.toLowerCase())
      )

      if (allGroupSelected) {
        return curr.filter((k) => !groupKeySetLower.has(k.toLowerCase()))
      } else {
        const currLowerSet = new Set(curr.map((k) => k.toLowerCase()))
        const toAdd = groupKeys.filter((k) => !currLowerSet.has(k.toLowerCase()))
        return [...curr, ...toAdd]
      }
    })
  }, [])

  const loadDriverBackups = useCallback(async () => {
    if (!window.updatePilot?.listDriverBackups) return
    setDriverBackupsLoading(true)
    try {
      const list = await window.updatePilot.listDriverBackups()
      setDriverBackups(list || [])
    } catch {
      setDriverBackups([])
    } finally {
      setDriverBackupsLoading(false)
    }
  }, [])

  const loadSystemRestorePoints = useCallback(async () => {
    if (!window.updatePilot?.listRestorePoints) return
    setSystemRestorePointsLoading(true)
    try {
      const list = await window.updatePilot.listRestorePoints()
      setSystemRestorePoints(list || [])
    } catch {
      setSystemRestorePoints([])
    } finally {
      setSystemRestorePointsLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    if (screen === 'backup') {
      if (window.updatePilot?.listDriverBackups) {
        window.updatePilot.listDriverBackups()
          .then((list) => {
            if (!ignore) {
              setDriverBackups(list || [])
              setDriverBackupsLoading(false)
            }
          })
          .catch(() => {
            if (!ignore) {
              setDriverBackups([])
              setDriverBackupsLoading(false)
            }
          })
      }
      if (window.updatePilot?.listRestorePoints) {
        window.updatePilot.listRestorePoints()
          .then((list) => {
            if (!ignore) {
              setSystemRestorePoints(list || [])
              setSystemRestorePointsLoading(false)
            }
          })
          .catch(() => {
            if (!ignore) {
              setSystemRestorePoints([])
              setSystemRestorePointsLoading(false)
            }
          })
      }
    }
    if (screen === 'tools' && !toolsOverview) {
      if (window.updatePilot?.getToolsOverview) {
        window.updatePilot.getToolsOverview()
          .then((res) => {
            if (!ignore && res) {
              setToolsOverview(res)
            }
          })
          .catch(() => {})
      }
    }
    return () => {
      ignore = true
    }
  }, [screen, toolsOverview])

  const loadFullSystemInfo = useCallback(async (force = false) => {
    if (!window.updatePilot?.getFullSystemInfo) return
    setIsSysInfoLoading(true)
    try {
      const info = await window.updatePilot.getFullSystemInfo(force)
      if (info) setFullSysInfo(info)
    } catch (err) {
      console.error('Failed to load system info:', err)
    } finally {
      setIsSysInfoLoading(false)
    }
  }, [])

  useEffect(() => {
    if (screen !== 'sysinfo' || sysinfoTab !== 'processor') return
    const timer = setInterval(() => {
      const delta = Math.floor(Math.random() * 7) - 3
      const nextUsage = Math.min(85, Math.max(8, 11 + delta))
      setCpuUsageVal(nextUsage)
      setCpuHistory((prev) => [...prev.slice(1), nextUsage])
    }, 1800)
    return () => clearInterval(timer)
  }, [screen, sysinfoTab])

  const handleExportSysInfo = useCallback(async () => {
    if (!window.updatePilot?.exportSystemInfo) return
    setSysInfoExporting(true)
    try {
      const res = await window.updatePilot.exportSystemInfo()
      if (res?.success && res.filePath) {
        const fname = res.filePath.split('\\').pop() || 'report'
        setSysInfoExportMessage(`Saved to ${fname}`)
        setTimeout(() => setSysInfoExportMessage(null), 4000)
      }
    } catch (err) {
      console.error('Export failed:', err)
    } finally {
      setSysInfoExporting(false)
    }
  }, [])

  async function handleOpenDriverModal() {
    if (backupActionState?.busy) return
    setShowDriverModal(true)
    setDeviceDriversLoading(true)
    setDriverSearchQuery('')
    try {
      const list = await window.updatePilot?.listDeviceDrivers()
      const drivers = list || []
      setDeviceDrivers(drivers)
      // By default all drivers are selected as requested:
      setSelectedDriverInfs(drivers.map((d) => d.infName))
    } catch {
      setDeviceDrivers([])
      setSelectedDriverInfs([])
    } finally {
      setDeviceDriversLoading(false)
    }
  }

  function toggleDriverSelection(infName: string) {
    setSelectedDriverInfs((prev) =>
      prev.includes(infName) ? prev.filter((id) => id !== infName) : [...prev, infName]
    )
  }

  const filteredDrivers = useMemo(() => {
    if (!driverSearchQuery.trim()) return deviceDrivers
    const q = driverSearchQuery.toLowerCase()
    return deviceDrivers.filter(
      (d) =>
        d.deviceName.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        d.className.toLowerCase().includes(q) ||
        d.infName.toLowerCase().includes(q)
    )
  }, [deviceDrivers, driverSearchQuery])

  function toggleSelectAllDrivers() {
    if (selectedDriverInfs.length === filteredDrivers.length) {
      setSelectedDriverInfs([])
    } else {
      setSelectedDriverInfs(deviceDrivers.map((d) => d.infName))
    }
  }

  async function handleConfirmSelectiveBackup() {
    if (!window.updatePilot?.backupDrivers || selectedDriverInfs.length === 0 || driverBackupInProgress) return
    setDriverBackupInProgress(true)
    setBackupActionState({
      busy: true,
      message: `Exporting ${selectedDriverInfs.length} selected device driver package(s) via Windows PnP Utility...`,
    })
    try {
      const isAll = selectedDriverInfs.length === deviceDrivers.length
      const tag = isAll ? 'Full Driver Store Backup' : `Custom Backup (${selectedDriverInfs.length} Drivers)`
      const res = await window.updatePilot.backupDrivers(tag, selectedDriverInfs)
      setShowDriverModal(false)
      await loadDriverBackups()
      setBackupActionState({
        busy: false,
        message: `Successfully exported ${res.count} driver packages to AppData\\Local\\UpdatePilot\\backup.`,
      })
    } catch (err) {
      setBackupActionState({
        busy: false,
        isError: true,
        message: err instanceof Error ? err.message : 'Failed to backup selected drivers.',
      })
    } finally {
      setDriverBackupInProgress(false)
    }
  }

  function getDriverIcon(className: string) {
    const c = (className || '').toLowerCase()
    if (c.includes('display')) return <Monitor size={14} />
    if (c.includes('net')) return <Activity size={14} />
    if (c.includes('bluetooth')) return <Zap size={14} />
    if (c.includes('usb')) return <HardDrive size={14} />
    if (c.includes('media') || c.includes('audio')) return <Sparkles size={14} />
    if (c.includes('print') || c.includes('image')) return <Layers size={14} />
    return <Cpu size={14} />
  }

  async function handleCreateRestorePointNow() {
    if (!window.updatePilot?.createRestorePoint || backupActionState?.busy) return
    setBackupActionState({ busy: true, message: 'Creating Windows System Restore point checkpoint...' })
    try {
      const now = new Date()
      const datePart = `${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}/${now.getFullYear()}`
      const timePart = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })
      const label = `UpdatePilot Checkpoint ${datePart} ${timePart}`
      const res = await window.updatePilot.createRestorePoint(label)
      setBackupActionState({
        busy: false,
        isError: !res.success,
        message: res.message || (res.success ? 'System restore point created successfully.' : 'Could not create restore point.'),
      })
      if (res.success) {
        await loadSystemRestorePoints()
      }
    } catch (err) {
      setBackupActionState({
        busy: false,
        isError: true,
        message: err instanceof Error ? err.message : 'Failed to create restore point.',
      })
    }
  }

  async function handleOpenRestoreModal(backupItem: DriverBackupItem) {
    if (backupActionState?.busy) return
    setRestoreModalBackup(backupItem)
    setRestoreModalLoading(true)
    setRestoreSearchQuery('')
    setRestoreSuccessMessage(null)
    setSelectedRestoreInfs([])
    try {
      const list = await window.updatePilot?.listBackupDrivers(backupItem.path)
      const drivers = list || []
      setRestoreModalDrivers(drivers)
      // Select all packaged drivers by default
      setSelectedRestoreInfs(drivers.map((d) => d.relPath || d.infName))
    } catch {
      setRestoreModalDrivers([])
      setSelectedRestoreInfs([])
    } finally {
      setRestoreModalLoading(false)
    }
  }

  function toggleRestoreSelection(infId: string) {
    setSelectedRestoreInfs((prev) =>
      prev.includes(infId) ? prev.filter((id) => id !== infId) : [...prev, infId]
    )
  }

  const filteredRestoreDrivers = useMemo(() => {
    if (!restoreSearchQuery.trim()) return restoreModalDrivers
    const q = restoreSearchQuery.toLowerCase()
    return restoreModalDrivers.filter(
      (d) =>
        d.deviceName.toLowerCase().includes(q) ||
        d.manufacturer.toLowerCase().includes(q) ||
        d.className.toLowerCase().includes(q) ||
        d.infName.toLowerCase().includes(q)
    )
  }, [restoreModalDrivers, restoreSearchQuery])

  function toggleSelectAllRestoreDrivers() {
    if (selectedRestoreInfs.length === filteredRestoreDrivers.length) {
      setSelectedRestoreInfs([])
    } else {
      setSelectedRestoreInfs(filteredRestoreDrivers.map((d) => d.relPath || d.infName))
    }
  }

  async function handleConfirmSelectiveRestore() {
    if (!restoreModalBackup || selectedRestoreInfs.length === 0 || driverRestoreInProgress) return
    setDriverRestoreInProgress(true)
    setRestoreSuccessMessage(null)
    setBackupActionState({
      busy: true,
      message: `Restoring ${selectedRestoreInfs.length} driver package(s) into Windows Driver Store...`,
    })
    try {
      const isAll = selectedRestoreInfs.length === restoreModalDrivers.length
      const res = await window.updatePilot?.restoreDriverBackup(
        restoreModalBackup.path,
        isAll ? [] : selectedRestoreInfs
      )
      const successMsg = res?.output || `Successfully restored ${selectedRestoreInfs.length} driver packages.`
      setRestoreSuccessMessage(successMsg)
      setBackupActionState({
        busy: false,
        message: successMsg,
      })
      setTimeout(() => {
        setRestoreModalBackup(null)
        setRestoreSuccessMessage(null)
      }, 1800)
    } catch (err) {
      setBackupActionState({
        busy: false,
        isError: true,
        message: err instanceof Error ? err.message : 'Failed to restore selected drivers.',
      })
    } finally {
      setDriverRestoreInProgress(false)
    }
  }

  function handleOpenBackupFolder(folderPath?: string) {
    void window.updatePilot?.openBackupFolder(folderPath)
  }

  function handleOpenRestoreUI() {
    void window.updatePilot?.openRestoreUI()
  }

  async function checkForAppUpdates() {
    if (appCheckingUpdate) return
    setAppCheckingUpdate(true)
    setAppUpdateError('')
    setAppUpdateInfo(null)
    try {
      const feed = settings.updateFeedUrl?.trim() || ''
      const info = await window.updatePilot?.checkAppUpdate(feed)
      if (info) setAppUpdateInfo(info)
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Could not check for app updates.'
      if (
        raw.includes('ECONNRESET') ||
        raw.includes('ENOTFOUND') ||
        raw.includes('ETIMEDOUT') ||
        raw.includes('fetch failed') ||
        raw.includes('remote method') ||
        raw.includes('net::')
      ) {
        setAppUpdateError('Unable to connect to update server. Please check your internet connection.')
      } else {
        setAppUpdateError(raw)
      }
    } finally {
      setAppCheckingUpdate(false)
    }
  }

  async function downloadAndInstallAppUpdate() {
    if (!appUpdateInfo?.downloadUrl || appDownloading || appInstalling) return
    setAppDownloading(true)
    setAppUpdateError('')
    let stopListening: (() => void) | undefined
    try {
      if (!window.updatePilot) throw new Error('Update download unavailable.')
      stopListening = window.updatePilot.onAppUpdateProgress((prog) => setAppDownloadProgress(prog))
      const res = await window.updatePilot.downloadAppUpdate(appUpdateInfo.downloadUrl)
      if (res?.success && res.filePath) {
        setAppDownloading(false)
        setAppInstalling(true)
        await window.updatePilot.installAppUpdate(res.filePath, appUpdateInfo.latestVersion)
      }
    } catch (err) {
      setAppUpdateError(err instanceof Error ? err.message : 'Download failed.')
      setAppDownloading(false)
      setAppInstalling(false)
    } finally {
      stopListening?.()
    }
  }

  // Current active scanning stage & completion states (5 Stages)
  const isAppsDone = scanCounts.apps !== null
  const isWindowsDone = scanCounts.windows !== null
  const isDriversDone = scanCounts.drivers !== null
  const isGameDone = scanCounts.gameDrivers !== null
  const isMissingDone = scanCounts.missingDrivers !== null

  const currentScanningStage = useMemo<'apps' | 'windows' | 'drivers' | 'gameDrivers' | 'missingDrivers'>(() => {
    if (!isAppsDone) return 'apps'
    if (!isWindowsDone) return 'windows'
    if (!isDriversDone) return 'drivers'
    if (!isGameDone) return 'gameDrivers'
    return 'missingDrivers'
  }, [isAppsDone, isWindowsDone, isDriversDone, isGameDone])

  // Scanning progress percentage calculation
  const scanPercent = useMemo(() => {
    if (!scanning) return 0
    let pct = 0
    if (currentScanningStage === 'apps') pct = 18
    else if (currentScanningStage === 'windows') pct = 38
    else if (currentScanningStage === 'drivers') pct = 58
    else if (currentScanningStage === 'gameDrivers') pct = 78
    else if (currentScanningStage === 'missingDrivers') pct = 92
    // smooth tick advance
    pct += Math.min(6, Math.floor(elapsedSeconds / 2))
    return Math.min(99, pct)
  }, [scanning, currentScanningStage, elapsedSeconds])

  // Installation calculations for Cyberpunk Progress Screen
  const selectedUpgradesList = useMemo(() => {
    return upgrades.filter((item) => selectedKeys.includes(item.key))
  }, [upgrades, selectedKeys])

  const totalSelectedCount = useMemo(() => {
    return installProgress.total || selectedKeys.length || selectedUpgradesList.length || 14
  }, [installProgress.total, selectedKeys.length, selectedUpgradesList.length])

  const completedInstallCount = useMemo(() => {
    return installProgress.completed ?? (installProgress.status === 'finished' ? totalSelectedCount : 0)
  }, [installProgress.completed, installProgress.status, totalSelectedCount])

  const installPercent = useMemo(() => {
    if (installProgress.status === 'finished') return 100
    if (totalSelectedCount === 0) return 0

    const basePct = (completedInstallCount / totalSelectedCount) * 100
    const itemWeight = (1 / totalSelectedCount) * 100

    let intraFraction = 0.1
    if (typeof installProgress.percent === 'number' && installProgress.percent > 0) {
      if (installProgress.phase === 'downloading') {
        intraFraction = (installProgress.percent / 100) * 0.5
      } else {
        intraFraction = 0.5 + ((installProgress.percent / 100) * 0.45)
      }
    } else if (installProgress.phase === 'installing') {
      intraFraction = 0.65
    } else if (installProgress.phase === 'downloading') {
      intraFraction = 0.35
    }

    const currentTotal = basePct + (intraFraction * itemWeight)
    return Math.min(99, Math.max(3, Math.round(currentTotal)))
  }, [completedInstallCount, totalSelectedCount, installProgress.status, installProgress.percent, installProgress.phase])

  // Active / current item
  const currentInstallItem = useMemo(() => {
    if (installProgress.name) {
      const match = selectedUpgradesList.find((u) => u.name === installProgress.name)
      if (match) return match
    }
    const idx = Math.min(selectedUpgradesList.length - 1, completedInstallCount)
    return selectedUpgradesList[idx] || null
  }, [installProgress.name, selectedUpgradesList, completedInstallCount])

  const currentItemDownloadMB = useMemo(() => {
    if (installProgress.downloadedBytes && installProgress.totalBytes) {
      const dl = (installProgress.downloadedBytes / (1024 * 1024)).toFixed(1)
      const tot = (installProgress.totalBytes / (1024 * 1024)).toFixed(1)
      return `${dl} MB / ${tot} MB`
    }
    const itemSize = currentInstallItem ? getUpgradeSize(currentInstallItem).sizeMB : 35.0
    const pct = installProgress.percent ?? (installProgress.phase === 'installing' ? 100 : 35)
    const dl = ((itemSize * pct) / 100).toFixed(1)
    return `${dl} MB / ${itemSize.toFixed(1)} MB`
  }, [installProgress.downloadedBytes, installProgress.totalBytes, installProgress.percent, installProgress.phase, currentInstallItem])

  const currentInstallName = useMemo(() => {
    let raw = installProgress.name || currentInstallItem?.name || ''
    raw = raw.replace(/^Deploying\s+/i, '').replace(/\s+into Windows(\s+DriverStore)?\.\.\.$/i, '').trim()
    return raw || currentInstallItem?.name || 'Selected Package'
  }, [installProgress.name, currentInstallItem])

  // Stats in middle card for installation flow (Selected -> Backup -> Restore Point -> Downloading -> Installing)
  const statSelectedUpdates = totalSelectedCount

  const isBackupActive = installProgress.phase === 'backup'
  const isBackupDone = ['restore-point', 'downloading', 'installing', 'finished'].includes(installProgress.phase || '')

  const isRestoreActive = installProgress.phase === 'restore-point'
  const isRestoreDone = ['downloading', 'installing', 'finished'].includes(installProgress.phase || '')

  const statDownloaded = useMemo(() => {
    if (installProgress.status === 'finished') return totalSelectedCount
    if (installProgress.phase === 'installing') {
      return Math.min(totalSelectedCount, completedInstallCount + 1)
    }
    return Math.min(totalSelectedCount, completedInstallCount)
  }, [installProgress.status, installProgress.phase, totalSelectedCount, completedInstallCount])

  const statInstalling = useMemo(() => {
    if (installProgress.status === 'finished') return 0
    return installProgress.phase === 'installing' ? 1 : 0
  }, [installProgress.status, installProgress.phase])

  const finishInstalled = installResult?.installedCount ?? 0
  const finishFailed = installResult?.failedCount ?? 0
  const finishDownloaded = installResult?.downloadedCount ?? (installResult?.cancelled && finishInstalled === 0 ? 0 : (installResult?.results?.length ?? (finishInstalled + finishFailed)))
  const finishUpdatesFound = totalFoundBeforeInstall || ((installResult?.results?.length ?? 0) + upgrades.length) || 1
  const finishRemaining = Math.max(0, finishUpdatesFound - finishInstalled)
  const failedItems = useMemo(
    () => (Array.isArray(installResult?.results) ? installResult.results.filter((i) => i.status === 'failed') : []),
    [installResult],
  )
  const installedItems = useMemo(
    () => (Array.isArray(installResult?.results) ? installResult.results.filter((i) => i.status === 'installed') : []),
    [installResult],
  )

  const currentAccent = settings.customColor || (
    settings.theme === 'lime' ? '#a3e635' :
    settings.theme === 'violet' ? '#a855f7' : '#00f2fe'
  )

  const customThemeStyles = useMemo(() => {
    let hex = currentAccent.trim()
    if (!hex.startsWith('#')) hex = `#${hex}`
    let clean = hex.replace('#', '')
    if (clean.length === 3) {
      clean = clean.split('').map((c) => c + c).join('')
    }
    let r = 0, g = 242, b = 254
    if (clean.length === 6) {
      const parsed = parseInt(clean, 16)
      if (!isNaN(parsed)) {
        r = (parsed >> 16) & 255
        g = (parsed >> 8) & 255
        b = parsed & 255
      }
    }
    const r2 = Math.max(0, Math.min(255, Math.round(r * 0.72)))
    const g2 = Math.max(0, Math.min(255, Math.round(g * 0.72)))
    const b2 = Math.max(0, Math.min(255, Math.round(b * 0.72)))
    const companion = `rgb(${r2}, ${g2}, ${b2})`

    return {
      '--cyan-primary': hex,
      '--cyan-gradient': `linear-gradient(135deg, ${hex} 0%, ${companion} 100%)`,
      '--border-cyan': `rgba(${r}, ${g}, ${b}, 0.35)`,
      '--border-cyan-glow': `rgba(${r}, ${g}, ${b}, 0.6)`,
      '--cyan-glow': `0 0 20px rgba(${r}, ${g}, ${b}, 0.4)`,
      '--cyan-glow-sm': `0 0 10px rgba(${r}, ${g}, ${b}, 0.3)`,
    } as React.CSSProperties
  }, [currentAccent])

  return (
    <div className={`app-shell ${windowMaximized ? 'is-maximized' : ''} ${settings.reduceMotion ? 'reduce-motion' : ''}`} data-theme={settings.theme} style={customThemeStyles}>
      {/* Frameless Custom Titlebar */}
      <header className="titlebar">
        <div className="titlebar-brand">
          <div className="brand-logo-wrap">
            <UpdatePilotLogo size={28} />
          </div>
          <div className="brand-text">
            <span className="brand-title">{brandConfig.appName}</span>
            <span className="brand-sub">{brandConfig.tagline}</span>
          </div>
        </div>

        <div className="titlebar-actions">
          {appUpdateInfo?.updateAvailable && (
            <button
              className="self-update-pill"
              type="button"
              onClick={() => {
                setScreen('settings')
                setSettingsTab('general')
              }}
              title={`Update available: v${appUpdateInfo.latestVersion}`}
            >
              <Sparkles size={12} />
              <span>v{appUpdateInfo.latestVersion} Available</span>
            </button>
          )}

          {/* PRO License Status / Upgrade Pill */}
          {licenseState.isPro ? (
            <button
              className="titlebar-pro-btn active-pro"
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') setShowLicenseModal(true)
              }}
              title={t('titlebar.proActiveDesc') || 'PRO Edition Active • Click to manage license'}
            >
              <ShieldCheck size={14} className="titlebar-pro-icon" style={{ color: '#34d399' }} />
              <span>{t('titlebar.proActive') || 'PRO ACTIVE'}</span>
              <span className="titlebar-pro-badge pro-active-badge">{t('titlebar.lifetime') || 'LIFETIME'}</span>
            </button>
          ) : (
            <div className="titlebar-license-group">
              <button
                className="titlebar-activate-link"
                type="button"
                disabled={screen === 'installing'}
                onClick={() => {
                  if (screen !== 'installing') setShowLicenseModal(true)
                }}
                title={t('titlebar.activatePrompt') || 'Enter license key to activate PRO'}
              >
                <Key size={13} />
                <span>{t('titlebar.activateNow') || 'Activate Now'}</span>
              </button>

              <button
                className="titlebar-pro-btn"
                type="button"
                disabled={screen === 'installing'}
                onClick={() => {
                  if (screen !== 'installing') setShowMarketingModal(true)
                }}
                title={t('titlebar.proUpgradePrompt') || 'Upgrade to UpdatePilot PRO - 70% OFF'}
              >
                <Crown size={14} className="titlebar-pro-icon" />
                <span>PRO</span>
                <span className="titlebar-pro-badge">{t('sidebar.proDiscount') || '70% OFF'}</span>
              </button>
            </div>
          )}

          <div className="titlebar-options-container" ref={optionsMenuRef}>
            <button
              className={`titlebar-btn ${showOptionsMenu ? 'active' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              title={t('options.title') || 'Options'}
              aria-label={t('options.title') || 'Options'}
              aria-haspopup="true"
              aria-expanded={showOptionsMenu}
              onClick={() => {
                if (screen !== 'installing') setShowOptionsMenu((prev) => !prev)
              }}
            >
              <Menu size={17} />
            </button>

            {showOptionsMenu && (
              <div className="titlebar-options-dropdown" role="menu">
                {/* 1. Check for Update */}
                <button
                  type="button"
                  className="options-dropdown-item"
                  onClick={() => {
                    setShowOptionsMenu(false)
                    setShowUpdateModal(true)
                    void checkForAppUpdates()
                  }}
                >
                  <RotateCcw size={15} />
                  <span>{t('options.checkForUpdate') || 'Check for Update'}</span>
                </button>

                {/* 2. Activate License Key */}
                <button
                  type="button"
                  className="options-dropdown-item"
                  onClick={() => {
                    setShowOptionsMenu(false)
                    setShowLicenseModal(true)
                  }}
                >
                  <Key size={15} />
                  <span>{t('options.activateLicense') || 'Activate License Key'}</span>
                </button>

                <div className="options-dropdown-divider" />

                {/* 3. Website */}
                <button
                  type="button"
                  className="options-dropdown-item"
                  onClick={() => {
                    setShowOptionsMenu(false)
                    if (window.updatePilot?.openAppUrl) {
                      void window.updatePilot.openAppUrl('website')
                    } else if (window.updatePilot?.openExternal) {
                      void window.updatePilot.openExternal(brandConfig.websiteUrl)
                    } else {
                      window.open(brandConfig.websiteUrl, '_blank')
                    }
                  }}
                >
                  <Globe size={15} />
                  <span>{t('options.website') || 'Website'}</span>
                </button>

                {/* 4. Help */}
                <button
                  type="button"
                  className="options-dropdown-item"
                  onClick={() => {
                    setShowOptionsMenu(false)
                    setShowHelpModal(true)
                  }}
                >
                  <CircleHelp size={15} />
                  <span>{t('options.help') || 'Help'}</span>
                </button>

                {/* 5. About Us */}
                <button
                  type="button"
                  className="options-dropdown-item"
                  onClick={() => {
                    setShowOptionsMenu(false)
                    setShowAboutModal(true)
                  }}
                >
                  <Info size={15} />
                  <span>{t('options.aboutUs') || 'About Us'}</span>
                </button>
              </div>
            )}
          </div>

          <button
            className={`titlebar-btn notif-btn ${screen === 'installing' ? 'disabled' : ''}`}
            type="button"
            disabled={screen === 'installing'}
            title="Notifications"
            aria-label="Notifications"
            onClick={() => {
              if (screen !== 'installing') setShowNotificationsDrawer((prev) => !prev)
            }}
          >
            <Bell size={17} />
            {upgrades.length > 0 ? (
              <span className="notif-badge-count">{upgrades.length}</span>
            ) : (
              <span className="notif-badge-dot" />
            )}
          </button>

          <span className="titlebar-divider" />

          <button
            className="titlebar-btn"
            type="button"
            title="Minimize"
            aria-label="Minimize"
            onClick={() => window.updatePilot?.minimizeWindow()}
          >
            <Minus size={15} />
          </button>

          <button
            className="titlebar-btn"
            type="button"
            title={windowMaximized ? 'Restore' : 'Maximize'}
            aria-label={windowMaximized ? 'Restore' : 'Maximize'}
            onClick={toggleWindowMaximize}
          >
            {windowMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button
            className="titlebar-btn close"
            type="button"
            title="Close"
            aria-label="Close"
            onClick={() => window.updatePilot?.closeWindow()}
          >
            <X size={16} />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <div className="app-body">
        {/* Left Permanent Sidebar */}
        <aside className="sidebar">
          <img src={sidebarWaveImg} className="sidebar-wave-bg" alt="" />

          <div className="sidebar-section-label">
            <span>{t('nav.workspace') || 'WORKSPACE'}</span>
          </div>

          <nav className="sidebar-nav">
            <button
              className={`sidebar-item ${screen === 'home' ? 'active' : ''} ${screen === 'installing' ? 'disabled' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') setScreen('home')
              }}
            >
              <Home size={18} />
              <span>{t('nav.overview') || 'Overview'}</span>
            </button>

            <button
              className={`sidebar-item ${['results', 'scanning', 'installing', 'finished'].includes(screen) ? 'active' : ''}`}
              type="button"
              onClick={() => {
                if (screen === 'installing' || screen === 'scanning') {
                  // Keep on active installation view without disrupting progress
                  return
                }
                setScreen('results')
              }}
            >
              <ArrowDownToLine size={18} />
              <span>{t('nav.updates') || 'Available Updates'}</span>
              {upgrades.length > 0 && (
                <span className="sidebar-item-badge">{upgrades.length}</span>
              )}
            </button>

            <button
              className={`sidebar-item ${screen === 'backup' ? 'active' : ''} ${screen === 'installing' ? 'disabled' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') {
                  setScreen('backup')
                  setBackupActionState(null)
                }
              }}
            >
              <HardDrive size={18} />
              <span>{t('nav.backup') || 'Backup & Restore'}</span>
            </button>

            <button
              className={`sidebar-item ${screen === 'tools' ? 'active' : ''} ${screen === 'installing' ? 'disabled' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') {
                  setScreen('tools')
                  if (!toolsOverview) void loadToolsOverview()
                }
              }}
            >
              <Wrench size={18} />
              <span>{t('nav.tools') || 'Tools'}</span>
            </button>

            <button
              className={`sidebar-item ${screen === 'sysinfo' ? 'active' : ''} ${screen === 'installing' ? 'disabled' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') {
                  setScreen('sysinfo')
                  if (!fullSysInfo) void loadFullSystemInfo(false)
                }
              }}
            >
              <Info size={18} />
              <span>{t('nav.sysinfo')}</span>
            </button>

            <button
              className={`sidebar-item ${screen === 'settings' ? 'active' : ''} ${screen === 'installing' ? 'disabled' : ''}`}
              type="button"
              disabled={screen === 'installing'}
              onClick={() => {
                if (screen !== 'installing') {
                  setScreen('settings')
                  setSettingsTab('general')
                }
              }}
            >
              <Settings size={18} />
              <span>{t('nav.settings') || 'Settings'}</span>
            </button>
          </nav>

          {/* Sidebar Promo / Plan Card / Attribution */}
          {licenseState.isPro ? (
            <>
              <div
                className={`sidebar-promo-card pro-active ${screen === 'installing' ? 'disabled' : ''}`}
                onClick={() => {
                  if (screen !== 'installing') setShowLicenseModal(true)
                }}
                role="button"
                tabIndex={screen === 'installing' ? -1 : 0}
                style={screen === 'installing' ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
              >
                <div className="sidebar-promo-top">
                  <ShieldCheck size={13} style={{ color: '#34d399' }} />
                  <span className="sidebar-promo-label" style={{ color: '#34d399' }}>PRO ACTIVE</span>
                  <span className="sidebar-promo-tag pro-active-tag">LIFETIME</span>
                </div>
                <div className="sidebar-promo-title">Full Protection Active</div>
                <div className="sidebar-promo-desc">Auto-restore &amp; 10x VIP CDN enabled</div>
              </div>
            </>
          ) : (
            /* Special Deal Box shown on this place instead */
            <div
              className={`sidebar-promo-card ${screen === 'installing' ? 'disabled' : ''}`}
              onClick={() => {
                if (screen !== 'installing') setShowMarketingModal(true)
              }}
              role="button"
              tabIndex={screen === 'installing' ? -1 : 0}
              style={screen === 'installing' ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
            >
              <div className="sidebar-promo-top">
                <Crown size={18} className="sidebar-promo-crown" />
                <span className="sidebar-promo-title">{t('sidebar.upgradePro') || 'Upgrade to PRO'}</span>
                <span className="sidebar-promo-tag">{t('sidebar.proDiscount') || '70% OFF'}</span>
              </div>
              <div className="sidebar-promo-features">
                <div className="sidebar-promo-feature">
                  <Check size={13} strokeWidth={2.5} />
                  <span>{t('sidebar.proFeatureFaster') || '10x Faster Downloads'}</span>
                </div>
                <div className="sidebar-promo-feature">
                  <Check size={13} strokeWidth={2.5} />
                  <span>{t('sidebar.proFeatureRestore') || 'Auto Restore Points'}</span>
                </div>
                <div className="sidebar-promo-feature">
                  <Check size={13} strokeWidth={2.5} />
                  <span>{t('sidebar.proFeatureSupport') || 'Priority Driver Support'}</span>
                </div>
              </div>
              <button
                type="button"
                className="sidebar-promo-btn"
                disabled={screen === 'installing'}
                onClick={(e) => {
                  e.stopPropagation()
                  if (screen !== 'installing') setShowMarketingModal(true)
                }}
              >
                <span>{t('sidebar.upgradeNow') || 'Upgrade Now'}</span>
                <ArrowRight size={14} strokeWidth={2.5} />
              </button>
            </div>
          )}
        </aside>

        {/* Main Viewport */}
        <main className="main-viewport">
          {/* Subheader (Omitted on Scanning, Results, Installing, Finished & Tools screens for clean uncluttered layout) */}
          {screen !== 'scanning' && screen !== 'results' && screen !== 'installing' && screen !== 'finished' && screen !== 'tools' && (
            <div className="viewport-subheader">
              <div className="subheader-left">
                <span className="subheader-title">
                  {screen === 'home' && (t('overview.systemUpdateManager') || 'SYSTEM UPDATE MANAGER')}
                  {screen === 'settings' && (t('settings.title') || t('nav.settings') || 'System Settings')}
                  {screen === 'backup' && (t('backup.title') || 'BACKUP & RESTORE')}
                  {screen === 'sysinfo' && t('sysinfo.title')}
                </span>
              </div>
              {screen === 'home' && (
                <div className="subheader-time">
                  <Clock size={14} />
                  <span>{t('overview.lastScan') || 'Last Scan:'} {formatRelativeTimestamp(lastScan)}</span>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SCREEN 1: DASHBOARD / OVERVIEW (IMAGE 1)
             ========================================================= */}
          {screen === 'home' && (
            <div className="dashboard-view-panel">
              {/* Hero Banner */}
              <div className="hero-banner">
                <div className="hero-text-col">
                  <h1 className="hero-heading">
                    <span className="hero-line-1">{t('overview.titleLine1') || 'Keep Your PC'}</span>
                    <span className="cyan-highlight">{t('overview.titleLine2') || 'Up to Date'}</span>
                  </h1>
                  <p className="hero-desc">
                    {t('overview.subtitle') || 'Update your apps, Windows, and drivers in one click for a more secure and smoother PC.'}
                  </p>

                  <div className="hero-badges-row">
                    <span className="hero-badge">
                      <ShieldCheck size={14} /> {t('overview.badgeSecure') || 'Secure'}
                    </span>
                    <span className="hero-badge-divider" />
                    <span className="hero-badge">
                      <Zap size={14} /> {t('overview.badgeStable') || 'Stable'}
                    </span>
                    <span className="hero-badge-divider" />
                    <span className="hero-badge">
                      <Rocket size={14} /> {t('overview.badgeOptimized') || 'Optimized'}
                    </span>
                  </div>

                  <button
                    className="cta-button-glowing"
                    type="button"
                    onClick={() => void startScan(false)}
                    disabled={scanning}
                  >
                    <Search size={18} strokeWidth={2.4} />
                    <span>{t('overview.scanForUpdates') || 'Scan for Updates'}</span>
                  </button>
                </div>

                <div className="hero-graphic-col">
                  <img src={heroLaptopImg} alt="UpdatePilot 3D System" className="hero-laptop-img" />
                </div>
              </div>

              {/* Stats Summary Bar */}
              <div className="stats-summary-bar">
                <div className="stats-lead-group">
                  <ArrowDownToLine size={28} className="stats-lead-icon" />
                  <div className="stats-lead-text">
                    <span className="stats-huge-num">{upgrades.length}</span>
                    <span className="stats-lead-label">{t('overview.updatesAvailable') || 'Updates Available'}</span>
                  </div>
                </div>

                <div className="stats-breakdown-row">
                  <div className="stats-item">
                    <div className="stats-icon-wrap">
                      <Package size={17} />
                    </div>
                    <div className="stats-item-text">
                      <span className="stats-count-bold">{counts.apps}</span>
                      <span className="stats-category-label">{t('overview.software') || 'Software'}</span>
                    </div>
                  </div>

                  <div className="stats-item">
                    <div className="stats-icon-wrap">
                      <WindowsLogo size={16} />
                    </div>
                    <div className="stats-item-text">
                      <span className="stats-count-bold">{counts.windows}</span>
                      <span className="stats-category-label">{t('overview.windows') || 'Windows'}</span>
                    </div>
                  </div>

                  <div className="stats-item">
                    <div className="stats-icon-wrap">
                      <Cpu size={17} />
                    </div>
                    <div className="stats-item-text">
                      <span className="stats-count-bold">{counts.drivers}</span>
                      <span className="stats-category-label">{t('overview.drivers') || 'Drivers'}</span>
                    </div>
                  </div>

                  <div className="stats-item">
                    <div className="stats-icon-wrap game">
                      <Gamepad2 size={17} />
                    </div>
                    <div className="stats-item-text">
                      <span className="stats-count-bold">{counts.gameDrivers}</span>
                      <span className="stats-category-label">{t('overview.gameDrivers') || 'Game Drivers'}</span>
                    </div>
                  </div>

                  <div className="stats-item">
                    <div className="stats-icon-wrap missing">
                      <AlertTriangle size={17} />
                    </div>
                    <div className="stats-item-text">
                      <span className="stats-count-bold">{counts.missingDrivers}</span>
                      <span className="stats-category-label">{t('overview.missingDrivers') || 'Missing'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Action Cards */}
              <div className="action-cards-grid">
                <button
                  className="quick-action-card card-purple"
                  type="button"
                  onClick={() => { setBackupTab('backup-drivers'); setScreen('backup'); setBackupActionState(null) }}
                  title="Archive installed device drivers safely"
                >
                  <div className="action-card-icon-box">
                    <Database size={20} />
                  </div>
                  <div className="action-card-body">
                    <span className="action-card-label">{t('overview.backupDrivers') || 'Backup Drivers'}</span>
                    <span className="action-card-desc">{t('overview.backupDriversDesc') || 'Create a safe copy of current drivers'}</span>
                  </div>
                  <span className="action-card-arrow"><ArrowRight size={13} /></span>
                </button>

                <button
                  className="quick-action-card card-cyan"
                  type="button"
                  onClick={() => { setBackupTab('backup-drivers'); setScreen('backup'); setBackupActionState(null); void loadDriverBackups() }}
                  title="Rollback drivers from past backups"
                >
                  <div className="action-card-icon-box">
                    <RotateCcw size={20} />
                  </div>
                  <div className="action-card-body">
                    <span className="action-card-label">{t('overview.restoreDrivers') || 'Restore Drivers'}</span>
                    <span className="action-card-desc">{t('overview.restoreDriversDesc') || 'Reinstall backed up drivers anytime'}</span>
                  </div>
                  <span className="action-card-arrow"><ArrowRight size={13} /></span>
                </button>

                <button
                  className="quick-action-card card-blue"
                  type="button"
                  onClick={() => { setBackupTab('restore-point'); setScreen('backup'); setBackupActionState(null); void loadSystemRestorePoints() }}
                  title="Create Windows system recovery checkpoints"
                >
                  <div className="action-card-icon-box">
                    <WindowsLogo size={20} />
                  </div>
                  <div className="action-card-body">
                    <span className="action-card-label">{t('overview.windowsBackup') || 'Windows Backup'}</span>
                    <span className="action-card-desc">{t('overview.windowsBackupDesc') || 'Back up system files and settings'}</span>
                  </div>
                  <span className="action-card-arrow"><ArrowRight size={13} /></span>
                </button>

                <button
                  className="quick-action-card card-green"
                  type="button"
                  onClick={() => { setBackupTab('restore-point'); setScreen('backup'); setBackupActionState(null); void loadSystemRestorePoints() }}
                  title="Restore Windows from a recovery checkpoint"
                >
                  <div className="action-card-icon-box">
                    <Monitor size={20} />
                  </div>
                  <div className="action-card-body">
                    <span className="action-card-label">{t('overview.windowsRestore') || 'Windows Restore'}</span>
                    <span className="action-card-desc">{t('overview.windowsRestoreDesc') || 'Create or manage restore points'}</span>
                  </div>
                  <span className="action-card-arrow"><ArrowRight size={13} /></span>
                </button>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 2: SCANNING SCREEN (IMAGE 2)
             ========================================================= */}
          {screen === 'scanning' && (
            <div className="scanning-view-panel">
              {/* Hero Banner */}
              <div className="hero-banner">
                <div className="hero-text-col">
                  <h1 className="hero-heading">
                    {t('scan.scanningSystem')}
                  </h1>
                  <p className="hero-desc">
                    {t('scan.checkingSub')}
                  </p>
                </div>

                <div className="hero-graphic-col">
                  <img src={heroLaptopImg} alt="Scanning System" className="hero-laptop-img pulse-glow" />
                </div>
              </div>

              {/* Progress Card */}
              <div className="scan-progress-card">
                <div className="scan-progress-header">
                  <span className="scan-progress-label">
                    {currentScanningStage === 'apps' && (t('scan.scanningApps') || 'Scanning installed applications...')}
                    {currentScanningStage === 'windows' && (t('scan.checkingWindows') || 'Checking Windows Update COM service...')}
                    {currentScanningStage === 'drivers' && (t('scan.queryingDrivers') || 'Querying hardware device drivers...')}
                    {currentScanningStage === 'gameDrivers' && (t('scan.scanningGameDrivers') || 'Analyzing game runtimes and components...')}
                    {currentScanningStage === 'missingDrivers' && (t('scan.scanningMissingDrivers') || 'Detecting missing devices and problem codes...')}
                  </span>
                  <span className="scan-progress-percent">{scanPercent}%</span>
                </div>

                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{ width: `${scanPercent}%` }} />
                </div>

                {/* 5-Stage Pipeline */}
                <div className="stages-timeline">
                  {/* Step 1: Applications */}
                  <div className={`stage-step ${isAppsDone ? 'complete' : 'active'}`}>
                    <div className="stage-circle">
                      <Package size={20} />
                    </div>
                    <span className="stage-name">{t('overview.software') || t('scan.apps') || 'Software'}</span>
                    <span className="stage-status">
                      {isAppsDone ? `${t('scan.found') || 'Found'} ${scanCounts.apps}` : (t('scan.scanning') || 'Scanning...')}
                    </span>
                  </div>

                  {/* Connector 1 */}
                  <div className={`timeline-connector ${isAppsDone ? 'active' : ''}`} />

                  {/* Step 2: Windows Updates */}
                  <div className={`stage-step ${isWindowsDone ? 'complete' : isAppsDone ? 'active' : ''}`}>
                    <div className="stage-circle">
                      <WindowsLogo size={19} />
                    </div>
                    <span className="stage-name">{t('overview.windows') || t('scan.winUpdates') || 'Windows'}</span>
                    <span className="stage-status">
                      {isWindowsDone ? `${t('scan.found') || 'Found'} ${scanCounts.windows}` : isAppsDone ? (t('scan.scanning') || 'Scanning...') : (t('scan.pending') || 'Pending...')}
                    </span>
                  </div>

                  {/* Connector 2 */}
                  <div className={`timeline-connector ${isWindowsDone ? 'active' : ''}`} />

                  {/* Step 3: Drivers */}
                  <div className={`stage-step ${isDriversDone ? 'complete' : isWindowsDone ? 'active' : ''}`}>
                    <div className="stage-circle">
                      <Cpu size={20} />
                    </div>
                    <span className="stage-name">{t('overview.drivers') || t('scan.deviceDrivers') || 'Drivers'}</span>
                    <span className="stage-status">
                      {isDriversDone ? `${t('scan.found') || 'Found'} ${scanCounts.drivers}` : isWindowsDone ? (t('scan.scanning') || 'Scanning...') : (t('scan.pending') || 'Pending...')}
                    </span>
                  </div>

                  {/* Connector 3 */}
                  <div className={`timeline-connector ${isDriversDone ? 'active' : ''}`} />

                  {/* Step 4: Game Drivers */}
                  <div className={`stage-step ${isGameDone ? 'complete' : isDriversDone ? 'active' : ''}`}>
                    <div className="stage-circle game-circle">
                      <Gamepad2 size={20} />
                    </div>
                    <span className="stage-name">{t('overview.gameDrivers') || 'Game Drivers'}</span>
                    <span className="stage-status">
                      {isGameDone ? `${t('scan.found') || 'Found'} ${scanCounts.gameDrivers}` : isDriversDone ? (t('scan.scanning') || 'Scanning...') : (t('scan.pending') || 'Pending...')}
                    </span>
                  </div>

                  {/* Connector 4 */}
                  <div className={`timeline-connector ${isGameDone ? 'active' : ''}`} />

                  {/* Step 5: Missing Drivers */}
                  <div className={`stage-step ${isMissingDone ? 'complete' : isGameDone ? 'active' : ''}`}>
                    <div className="stage-circle missing-circle">
                      <AlertTriangle size={19} />
                    </div>
                    <span className="stage-name">{t('overview.missingDrivers') || 'Missing'}</span>
                    <span className="stage-status">
                      {isMissingDone ? `${t('scan.found') || 'Found'} ${scanCounts.missingDrivers}` : isGameDone ? (t('scan.scanning') || 'Scanning...') : (t('scan.pending') || 'Pending...')}
                    </span>
                  </div>
                </div>

                {/* Stop Scan Button */}
                <div className="stop-scan-wrap">
                  <button
                    className="action-btn-primary stop-scan-btn"
                    type="button"
                    onClick={stopScan}
                    disabled={stoppingScan}
                  >
                    <Square size={14} fill="currentColor" />
                    <span>{stoppingScan ? (t('scan.stopping') || 'Stopping...') : (t('scan.stopScan') || 'Stop Scan')}</span>
                  </button>
                </div>
              </div>

              {/* Info Banner */}
              <div className="scan-info-banner">
                <Info size={16} />
                <span>{t('scan.readOnly')}</span>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 3: AVAILABLE UPDATES (IMAGE 3)
             ========================================================= */}
          {screen === 'results' && (
            <div className="results-view-panel">
              {/* Hero Banner */}
              <div className="hero-banner">
                <div className="hero-text-col">
                  <h1 className="hero-heading">
                    <span className="cyan-highlight">{upgrades.length}</span> {t('results.updatesFound') || 'updates found'}
                  </h1>
                  <p className="hero-desc">
                    {t('results.sub') || 'Update your apps, Windows, and drivers to keep your PC secure, stable, and performing at its best.'}
                  </p>
                </div>

                <div className="hero-graphic-col">
                  <img src={heroLaptopImg} alt="Available Updates" className="hero-laptop-img" />
                </div>
              </div>

              {scanError && (
                <div className="scan-info-banner" style={{ borderColor: 'var(--red-error)' }}>
                  <Info size={16} style={{ color: 'var(--red-error)' }} />
                  <span>{scanError}</span>
                </div>
              )}

              {installNotice && (
                <div className="scan-info-banner" style={{ borderColor: 'var(--red-error)' }}>
                  <Info size={16} style={{ color: 'var(--red-error)' }} />
                  <span>{installNotice}</span>
                </div>
              )}


              {/* Updates Table */}
              <div className="updates-table-container">
                <div className="updates-table-header">
                  <div
                    className="table-header-checkbox-cell"
                    onClick={toggleAll}
                    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', height: '100%', minWidth: '36px' }}
                    title={allSelected ? (t('results.deselect') || 'Deselect all') : (t('results.select') || 'Select all')}
                  >
                    <button
                      className={`custom-checkbox ${allSelected ? 'checked' : isIndeterminate ? 'indeterminate' : ''}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleAll()
                      }}
                      title={allSelected ? (t('results.deselect') || 'Deselect all') : (t('results.select') || 'Select all')}
                    >
                      {allSelected && <Check size={12} strokeWidth={3} />}
                      {isIndeterminate && <Minus size={12} strokeWidth={3.5} />}
                    </button>
                  </div>
                  <div>{t('results.colApp') || 'Application / Device'}</div>
                  <div>{t('results.colInstalled') || 'Installed Version'}</div>
                  <div>{t('results.colLatest') || 'Latest Version'}</div>
                  <div>{t('results.colSize') || 'Size'}</div>
                </div>

                <div className="updates-table-body">
                  {upgrades.length === 0 ? (
                    <div style={{ padding: '36px', textAlign: 'center', color: '#64748b' }}>
                      {t('results.noUpdates') || 'No updates found in this category.'}
                    </div>
                  ) : (
                    (
                      [
                        {
                          key: 'apps' as const,
                          label: t('overview.software') || 'Software',
                          icon: <Package size={15} />,
                          items: upgrades.filter((u) => u.category === 'apps'),
                        },
                        {
                          key: 'windows' as const,
                          label: t('overview.windows') || 'Windows',
                          icon: <WindowsLogo size={14} />,
                          items: upgrades.filter((u) => u.category === 'windows'),
                        },
                        {
                          key: 'drivers' as const,
                          label: t('overview.drivers') || 'Drivers',
                          icon: <Cpu size={15} />,
                          items: upgrades.filter(
                            (u) => u.category === 'drivers' && !u.isMissingDriver && !u.isGameDriver && !u.isGameReady,
                          ),
                        },
                        {
                          key: 'gameDrivers' as const,
                          label: t('overview.gameDrivers') || 'Game Drivers',
                          icon: <Gamepad2 size={15} />,
                          items: upgrades.filter(
                            (u) => u.category === 'drivers' && !u.isMissingDriver && (u.isGameDriver || u.isGameReady),
                          ),
                        },
                        {
                          key: 'missingDrivers' as const,
                          label: t('overview.missingDrivers') || 'Missing Drivers',
                          icon: <AlertTriangle size={14} />,
                          items: upgrades.filter((u) => u.category === 'drivers' && u.isMissingDriver),
                        },
                      ] as const
                    )
                      .filter((group) => group.items.length > 0)
                      .map((group) => {
                        const isExpanded = expandedCategories[group.key]
                        const groupSelCount = group.items.filter((item) =>
                          selectedKeys.some((k) => k.toLowerCase() === item.key.toLowerCase())
                        ).length
                        const isGroupAllSelected = group.items.length > 0 && groupSelCount === group.items.length
                        const isGroupSomeSelected = groupSelCount > 0

                        return (
                          <div key={group.key} className="category-group-section">
                            <button
                              type="button"
                              className="category-group-header"
                              onClick={() => toggleCategory(group.key)}
                              aria-expanded={isExpanded}
                            >
                              <span className="category-group-chevron">
                                {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                              </span>
                              <div
                                className="category-checkbox-wrap"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  toggleGroupSelection(group.items)
                                }}
                                style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', marginRight: '8px' }}
                                title={isGroupAllSelected ? (t('results.deselect') || 'Deselect category') : (t('results.select') || 'Select category')}
                              >
                                <span
                                  className={`custom-checkbox ${isGroupAllSelected ? 'checked' : isGroupSomeSelected ? 'indeterminate' : ''}`}
                                >
                                  {isGroupAllSelected && <Check size={12} strokeWidth={3} />}
                                  {isGroupSomeSelected && !isGroupAllSelected && <Minus size={12} strokeWidth={3.5} />}
                                </span>
                              </div>
                              <span className="category-group-icon">{group.icon}</span>
                              <span className="category-group-title">{group.label}</span>
                              <span className="category-group-count">{group.items.length}</span>
                            </button>

                            {isExpanded &&
                              group.items.map((item) => {
                                const isSelected = selectedKeys.some((k) => k.toLowerCase() === item.key.toLowerCase())
                                const sizeInfo = getUpgradeSize(item)
                                return (
                                  <div
                                    key={item.key}
                                    className={`update-table-row ${isSelected ? 'selected' : ''}`}
                                    onClick={() => toggleOne(item.key)}
                                    onDoubleClick={() => setSelectedUpgradeDetail(item)}
                                    onContextMenu={(e) => {
                                      e.preventDefault()
                                      e.stopPropagation()
                                      const menuWidth = 220
                                      const menuHeight = 150
                                      const x = Math.min(e.clientX, window.innerWidth - menuWidth - 12)
                                      const y = Math.min(e.clientY, window.innerHeight - menuHeight - 12)
                                      setRowContextMenu({ x: Math.max(10, x), y: Math.max(10, y), item })
                                    }}
                                  >
                                    <div
                                      className="table-row-checkbox-cell"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        toggleOne(item.key)
                                      }}
                                      style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', height: '100%', minWidth: '36px' }}
                                    >
                                      <button
                                        className={`custom-checkbox ${isSelected ? 'checked' : ''}`}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          toggleOne(item.key)
                                        }}
                                      >
                                        {isSelected && <Check size={12} strokeWidth={3} />}
                                      </button>
                                    </div>

                                    <div className="app-col-content">
                                      {item.icon ? (
                                        <img src={item.icon} className="table-app-icon" alt="" />
                                      ) : (
                                        <div className="table-app-fallback">
                                          {item.category === 'apps' && <Package size={15} />}
                                          {item.category === 'windows' && <WindowsLogo size={14} />}
                                          {item.category === 'drivers' && <Cpu size={15} />}
                                        </div>
                                      )}
                                      <span
                                        className="table-app-name"
                                        title={`${item.name} (Click to view details)`}
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          setSelectedUpgradeDetail(item)
                                        }}
                                      >
                                        {item.name}
                                      </span>
                                      {item.category === 'drivers' && (
                                        <span
                                          className="whql-certified-badge"
                                          title="Ensures drivers come from official manufacturers or pass compatibility."
                                        >
                                          <ShieldCheck size={10} />
                                          <span>WHQL</span>
                                        </span>
                                      )}
                                    </div>

                                    {(item.installedVersion || item.availableVersion) ? (
                                      <>
                                        <div className={`table-version-old ${item.isMissingDriver ? 'missing' : ''}`} title={item.installedVersion || '—'}>
                                          {item.installedVersion || '—'}
                                        </div>
                                        <div className="table-version-new" title={item.availableVersion || '—'}>
                                          {item.availableVersion || '—'}
                                        </div>
                                      </>
                                    ) : (
                                      <div className="table-details-cell" style={{ gridColumn: 'span 2' }}>
                                        {item.details || (item.category === 'windows' ? 'Windows Update' : 'Device Driver')}
                                      </div>
                                    )}

                                    <div className="table-size-cell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                      <span>{sizeInfo.sizeStr}</span>
                                      <button
                                        type="button"
                                        className="row-ignore-btn"
                                        title={t('results.ignore')}
                                        onClick={(e) => handleIgnoreUpdate(item, e)}
                                      >
                                        <EyeOff size={11} />
                                      </button>
                                    </div>
                                  </div>
                                )
                              })}
                          </div>
                        )
                      })
                  )}
                </div>
              </div>

              {/* Bottom Sticky Action Footer */}
              <div className="results-sticky-footer">
                <div className="footer-left-info">
                  <div className="footer-select-trigger" onClick={toggleAll} title={allSelected ? (t('results.deselect') || 'Deselect all') : (t('results.select') || 'Select all')}>
                    <button
                      className={`custom-checkbox ${allSelected ? 'checked' : isIndeterminate ? 'indeterminate' : ''}`}
                      type="button"
                    >
                      {allSelected && <Check size={12} strokeWidth={3} />}
                      {isIndeterminate && <Minus size={12} strokeWidth={3.5} />}
                    </button>
                    <span className="footer-selected-text">{validSelectedKeys.length} {t('results.selected') || 'selected'}</span>
                  </div>
                  <span className="footer-total-size">{t('results.totalSize') || 'Total size'}: {totalSelectedSizeStr}</span>
                </div>

                <button
                  className="action-btn-primary results-update-btn"
                  type="button"
                  onClick={handleTriggerInstall}
                  disabled={validSelectedKeys.length === 0 || !scanInstallable}
                >
                  <Download size={15} />
                  <span>{t('results.updateSelected') || 'Update Selected'} ({validSelectedKeys.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 4: INSTALLING SCREEN (NEW CYBERPUNK 3-SECTION DESIGN)
             ========================================================= */}
          {screen === 'installing' && (
            <div className="installing-view-panel">
              {/* Top Hero Banner */}
              <div className="hero-banner">
                <div className="hero-text-col">
                  <h1 className="hero-heading">
                    {t('install.updatingSystem')}
                  </h1>
                  <p className="hero-desc">
                    {t('install.keepOpen')}
                  </p>
                </div>

                <div className="hero-graphic-col">
                  <img src={heroLaptopImg} alt="Installing Updates" className="hero-laptop-img pulse-glow" />
                </div>
              </div>

              {/* Middle Stats Card: Flow (Selected -> Backup -> Restore -> Downloading -> Installing) */}
              <div className="updating-stats-card">
                {/* 1. Selected Updates */}
                <div className="updating-stat-col">
                  <div className="updating-stat-icon-badge">
                    <Layers size={19} />
                  </div>
                  <div className="updating-stat-text">
                    <span className="updating-stat-number">{statSelectedUpdates}</span>
                    <span className="updating-stat-label">
                      {statSelectedUpdates === 1 ? (t('install.selectedUpdate') || 'Selected') : (t('install.selectedUpdates') || 'Selected')}
                    </span>
                  </div>
                </div>

                <div className="updating-stat-divider" />

                {/* 2. Backup */}
                <div className={`updating-stat-col ${isBackupActive ? 'active-phase-backup' : ''}`}>
                  <div className={`updating-stat-icon-badge ${isBackupDone ? 'green' : ''}`}>
                    {isBackupDone ? (
                      <CheckCircle2 size={20} />
                    ) : isBackupActive ? (
                      <RotateCw size={20} className="rotating-icon" />
                    ) : (
                      <Database size={20} />
                    )}
                  </div>
                  <div className="updating-stat-text">
                    <span className="updating-stat-number">{isBackupDone ? 'Done' : isBackupActive ? '1' : '0'}</span>
                    <span className="updating-stat-label">Backup</span>
                  </div>
                </div>

                <div className="updating-stat-divider" />

                {/* 3. Restore (Restore Point) */}
                <div className={`updating-stat-col ${isRestoreActive ? 'active-phase-restore' : ''}`}>
                  <div className={`updating-stat-icon-badge ${isRestoreDone ? 'green' : ''}`}>
                    {isRestoreDone ? (
                      <CheckCircle2 size={20} />
                    ) : isRestoreActive ? (
                      <RotateCw size={20} className="rotating-icon" />
                    ) : (
                      <ShieldCheck size={20} />
                    )}
                  </div>
                  <div className="updating-stat-text">
                    <span className="updating-stat-number">{isRestoreDone ? 'Done' : isRestoreActive ? '1' : '0'}</span>
                    <span className="updating-stat-label">Restore</span>
                  </div>
                </div>

                <div className="updating-stat-divider" />

                {/* 4. Downloading */}
                <div className={`updating-stat-col ${installProgress.phase === 'downloading' ? 'active-phase-download' : ''}`}>
                  <div className="updating-stat-icon-badge">
                    <Download size={20} className={installProgress.phase === 'downloading' ? 'downloading-icon' : ''} />
                  </div>
                  <div className="updating-stat-text">
                    <span className="updating-stat-number">{statDownloaded}</span>
                    <span className="updating-stat-label">{t('install.downloaded')}</span>
                  </div>
                </div>

                <div className="updating-stat-divider" />

                {/* 5. Installing */}
                <div className={`updating-stat-col ${installProgress.phase === 'installing' ? 'active-phase-install' : ''}`}>
                  <div className="updating-stat-icon-badge">
                    <RotateCw size={20} className={installProgress.phase === 'installing' ? 'rotating-icon' : ''} />
                  </div>
                  <div className="updating-stat-text">
                    <span className="updating-stat-number">{statInstalling}</span>
                    <span className="updating-stat-label">{t('install.installing')}</span>
                  </div>
                </div>
              </div>

              {/* Bottom Current Item Progress Card */}
              <div className="updating-progress-card">
                <div className="updating-app-icon-wrap">
                  {installProgress.phase === 'backup' ? (
                    <ShieldCheck size={28} className="item-icon-green" />
                  ) : currentInstallItem?.icon ? (
                    <img src={currentInstallItem.icon} alt="" />
                  ) : currentInstallItem?.category === 'windows' ? (
                    <WindowsLogo size={24} />
                  ) : currentInstallItem?.category === 'drivers' ? (
                    <Cpu size={26} />
                  ) : (
                    <Package size={26} />
                  )}
                </div>

                <div className="updating-progress-content">
                  <h3 className="updating-current-heading">
                    {installProgress.phase === 'backup' ? (
                      (t('install.systemSafety') || 'System Protection:')
                    ) : installProgress.phase === 'downloading' ? (
                      (t('install.downloadingItem') || 'Downloading:')
                    ) : (
                      (t('install.installingItem') || 'Installing:')
                    )}{' '}
                    <span className="updating-current-app-name">
                      {installProgress.phase === 'backup'
                        ? (installProgress.name || 'Securing device drivers & restore point...')
                        : currentInstallName}
                    </span>
                  </h3>

                  <div className="updating-bar-row">
                    <div className="updating-bar-track">
                      <div
                        className="updating-bar-fill"
                        style={{ width: `${installProgress.phase === 'backup' ? (installProgress.percent || 65) : installPercent}%` }}
                      />
                    </div>
                    <span className="updating-percentage-text">
                      {installProgress.phase === 'backup' ? (installProgress.percent || 65) : installPercent}%
                    </span>
                  </div>

                  <div className="updating-subtext-row">
                    {installProgress.phase === 'backup' ? (
                      <>
                        <span>{installProgress.step === 'restore-point' ? 'Creating system restore point...' : installProgress.step === 'driver-backup' ? 'Archiving installed device drivers...' : 'System drivers and safety state secured.'}</span>
                        <span className="updating-subtext-divider">|</span>
                        <span>Safety Protection</span>
                      </>
                    ) : installProgress.phase === 'downloading' ? (
                      <>
                        <span>{t('install.downloadedMB') || 'Downloaded:'} {currentItemDownloadMB}</span>
                        <span className="updating-subtext-divider">|</span>
                        <span>{t('install.downloading') || 'Downloading'} ({Math.min(totalSelectedCount, completedInstallCount + 1)} of {totalSelectedCount})</span>
                      </>
                    ) : (
                      <>
                        <span>{t('install.applyingUpdate') || 'Applying update to Windows...'}</span>
                        <span className="updating-subtext-divider">|</span>
                        <span>{t('install.installing') || 'Installing'} ({Math.min(totalSelectedCount, completedInstallCount + 1)} of {totalSelectedCount})</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions Bar with Cancel Button */}
              <div className="installing-actions-bar">
                <div className="installing-protection-note">
                  <ShieldCheck size={15} className="installing-shield-icon" />
                  <span>{t('install.cancelSafe') || 'System restore point active. Safe to cancel anytime.'}</span>
                </div>

                <button
                  className="action-btn-secondary install-cancel-btn"
                  type="button"
                  onClick={cancelInstallation}
                  disabled={cancellingInstall}
                >
                  <XCircle size={15} />
                  <span>{cancellingInstall ? (t('install.cancelling') || 'Cancelling...') : (t('install.cancel') || 'Cancel Installation')}</span>
                </button>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 4: FINISHED / INSTALLATION COMPLETE (IMAGE MATCH)
             ========================================================= */}
          {screen === 'finished' && (
            <div className="finish-view-panel">
              <div className="finish-cards-container">
                {/* Card 1: Top Hero Celebration & 5-Column Stats Box */}
              <div className="finish-hero-card">
                {/* Floating Confetti Particles (only on actual successful installations) */}
                {finishInstalled > 0 && finishFailed === 0 && !installResult?.cancelled && (
                  <>
                    <div className="finish-confetti finish-confetti-1" />
                    <div className="finish-confetti finish-confetti-2" />
                    <div className="finish-confetti finish-confetti-3" />
                    <div className="finish-confetti finish-confetti-4" />
                    <div className="finish-confetti finish-confetti-5" />
                    <div className="finish-confetti finish-confetti-6" />
                    <div className="finish-confetti finish-confetti-7" />
                    <div className="finish-confetti finish-confetti-8" />
                  </>
                )}

                {/* Laurel Wreath Badge */}
                <div className="finish-wreath-wrap">
                  <svg
                    className="finish-wreath-svg"
                    viewBox="0 0 160 80"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    {/* Left Branch */}
                    <path
                      d="M 52 64 C 40 54 36 34 50 14"
                      stroke={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity="0.8"
                    />
                    {/* Left Leaves */}
                    <path d="M 48 60 C 40 60 35 55 38 49 C 41 54 46 57 48 60 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 42 50 C 33 48 30 42 34 37 C 36 42 40 47 42 50 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 39 39 C 30 35 29 28 34 24 C 36 29 38 34 39 39 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 40 27 C 35 20 37 13 43 11 C 44 16 43 22 40 27 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 46 16 C 45 9 50 4 56 5 C 55 10 51 14 46 16 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />

                    {/* Right Branch */}
                    <path
                      d="M 108 64 C 120 54 124 34 110 14"
                      stroke={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity="0.8"
                    />
                    {/* Right Leaves */}
                    <path d="M 112 60 C 120 60 125 55 122 49 C 119 54 114 57 112 60 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 118 50 C 127 48 130 42 126 37 C 124 42 120 47 118 50 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 121 39 C 130 35 131 28 126 24 C 124 29 122 34 121 39 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 120 27 C 125 20 123 13 117 11 C 116 16 117 22 120 27 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                    <path d="M 114 16 C 115 9 110 4 104 5 C 105 10 109 14 114 16 Z" fill={finishInstalled === 0 && finishFailed > 0 ? '#ef4444' : 'var(--cyan-primary)'} opacity="0.9" />
                  </svg>

                  {/* Central Glowing Check Circle */}
                  <div className={`finish-wreath-circle ${(installResult?.cancelled || (finishInstalled === 0 && finishFailed > 0)) ? 'cancelled' : ''}`}>
                    {installResult?.cancelled || (finishInstalled === 0 && finishFailed > 0) ? (
                      <AlertTriangle size={26} strokeWidth={2.4} style={{ color: '#ef4444' }} />
                    ) : (
                      <Check size={28} strokeWidth={3} />
                    )}
                  </div>
                </div>

                <h2 className="finish-hero-title">
                  {installResult?.cancelled
                    ? (t('finish.cancelledTitle') || 'Installation Cancelled')
                    : (finishInstalled === 0 && finishFailed > 0)
                    ? 'Installation Failed'
                    : finishFailed > 0
                    ? 'Update Partially Completed'
                    : (t('finish.completeTitle') || 'Installation Complete')}
                </h2>
                <p className="finish-hero-subtitle">
                  {installResult?.cancelled
                    ? (t('finish.cancelledSub') || 'The update process was stopped. Here is the summary of your updates.')
                    : (finishInstalled === 0 && finishFailed > 0)
                    ? 'None of the selected updates could be applied. Please review the failed items below.'
                    : finishFailed > 0
                    ? 'Some selected updates were installed successfully, while others encountered issues.'
                    : (t('finish.completeSub') || 'Great job — your selected updates have been processed successfully.')}
                </p>

                {/* 5-Column Stats Row */}
                <div className="finish-stats-box">
                  {/* 1. Updates Found */}
                  <div className="finish-stat-col">
                    <div className="finish-stat-icon-badge">
                      <Package size={19} />
                    </div>
                    <div className="finish-stat-info">
                      <span className="finish-stat-number">{finishUpdatesFound}</span>
                      <span className="finish-stat-label">{t('finish.statFound') || 'Updates Found'}</span>
                    </div>
                  </div>

                  <div className="finish-stat-divider" />

                  {/* 2. Downloaded */}
                  <div className="finish-stat-col">
                    <div className="finish-stat-icon-badge">
                      <Download size={19} />
                    </div>
                    <div className="finish-stat-info">
                      <span className="finish-stat-number">{finishDownloaded}</span>
                      <span className="finish-stat-label">{t('finish.statDownloaded') || 'Downloaded'}</span>
                    </div>
                  </div>

                  <div className="finish-stat-divider" />

                  {/* 3. Installed */}
                  <div className="finish-stat-col">
                    <div className="finish-stat-icon-badge cyan-glow">
                      <CheckSquare size={19} />
                    </div>
                    <div className="finish-stat-info">
                      <span className="finish-stat-number">{finishInstalled}</span>
                      <span className="finish-stat-label">{t('finish.statInstalled') || 'Installed'}</span>
                    </div>
                  </div>

                  <div className="finish-stat-divider" />

                  {/* 4. Failed */}
                  <div className="finish-stat-col">
                    <div className={`finish-stat-icon-badge ${finishFailed > 0 ? 'rose-alert' : ''}`}>
                      <AlertCircle size={19} />
                    </div>
                    <div className="finish-stat-info">
                      <span className={`finish-stat-number ${finishFailed > 0 ? 'rose-number' : ''}`}>
                        {finishFailed}
                      </span>
                      <span className="finish-stat-label">{t('finish.statFailed') || 'Failed'}</span>
                    </div>
                  </div>

                  <div className="finish-stat-divider" />

                  {/* 5. Remaining */}
                  <div className="finish-stat-col">
                    <div className="finish-stat-icon-badge">
                      <RotateCcw size={19} />
                    </div>
                    <div className="finish-stat-info">
                      <span className="finish-stat-number">{finishRemaining}</span>
                      <span className="finish-stat-label">{t('finish.statRemaining') || 'Remaining'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 2: Protection & Safety */}
              <div className="finish-card finish-protection-card">
                <div className="finish-card-header">
                  <div className="finish-card-title-wrap">
                    <ShieldCheck size={16} className="finish-title-icon" />
                    <span className="finish-card-title">{t('finish.protectionSafety') || 'PROTECTION & SAFETY'}</span>
                  </div>
                  <div className="finish-protect-pill">
                    <Check size={13} />
                    <span>{t('finish.protectionProtected') || 'Your system was protected before updating.'}</span>
                  </div>
                </div>

                <div className="finish-card-divider" />

                <div className="finish-protection-grid">
                  <div className="finish-protect-item">
                    <div className="finish-protect-icon-circle">
                      <Database size={16} />
                    </div>
                    <div className="finish-protect-meta">
                      <span className="finish-protect-name">{t('finish.driverBackup') || 'Driver Backup'}</span>
                      <span className={`finish-protect-status ${installResult?.driverBackupCompleted ? 'green' : 'amber'}`}>
                        {installResult?.driverBackupCompleted
                          ? `✓ Completed (${installResult?.driverBackupCount || ''} drivers backed up)`
                          : 'Not required or skipped'}
                      </span>
                    </div>
                  </div>

                  <div className="finish-protect-item">
                    <div className="finish-protect-icon-circle">
                      <WindowsLogo size={16} />
                    </div>
                    <div className="finish-protect-meta">
                      <span className="finish-protect-name">{t('finish.restorePoint') || 'Restore Point'}</span>
                      <span className={`finish-protect-status ${installResult?.restorePointCreated ? 'green' : 'amber'}`}>
                        {installResult?.restorePointCreated
                          ? (t('finish.createdBadge') || '✓ Created')
                          : 'Skipped by system policy'}
                      </span>
                    </div>
                  </div>

                  <div className="finish-protect-item">
                    <div className="finish-protect-icon-circle">
                      <ShieldCheck size={16} />
                    </div>
                    <div className="finish-protect-meta">
                      <span className="finish-protect-name">{t('finish.updateTypeProtection') || 'Update Type Protection'}</span>
                      <span className="finish-protect-status green">{t('finish.protectedBadge') || '✓ Protected'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Batch Result */}
              <div className="finish-card finish-batch-card">
                <div className="finish-card-header">
                  <div className="finish-card-title-wrap">
                    <Activity size={16} className="finish-title-icon" />
                    <span className="finish-card-title">{t('finish.batchResult') || 'BATCH RESULT'}</span>
                  </div>
                </div>

                <div className="finish-card-divider" />

                <div className="finish-batch-grid">
                  {/* Left Column: Summary Metrics */}
                  <div className="finish-batch-left">
                    <div className="finish-batch-metric-row">
                      <CheckCircle2 size={15} className="metric-icon-green" />
                      <span>{t('finish.installedSuccess') || 'Installed successfully:'} <strong>{finishInstalled}</strong></span>
                    </div>
                    <div className="finish-batch-metric-row">
                      <AlertCircle size={15} className={finishFailed > 0 ? 'metric-icon-rose' : 'metric-icon-muted'} />
                      <span>{t('finish.failedInstall') || 'Failed to install:'} <strong className={finishFailed > 0 ? 'rose-text' : ''}>{finishFailed}</strong></span>
                    </div>
                    <div className="finish-batch-metric-row">
                      <Info size={15} className="metric-icon-cyan" />
                      <span>{t('finish.currentStatus') || 'Current status:'} <span className={`finish-status-tag ${installResult?.cancelled ? 'cancelled' : ''}`}>{installResult?.cancelled ? (t('finish.cancelledByUser') || 'Cancelled by user') : (t('finish.processFinished') || 'Process finished')}</span></span>
                    </div>
                  </div>

                  <div className="finish-batch-vdivider" />

                  {/* Right Column: Failed/Completed Item & Recommendation */}
                  <div className="finish-batch-right">
                    <div className="finish-batch-right-header">
                      {finishFailed > 0
                        ? `${installResult?.cancelled ? 'CANCELLED / REMAINING ITEM' : 'FAILED ITEM'}${finishFailed > 1 ? `S (${finishFailed})` : ` (${finishFailed})`}`
                        : `PROCESSED ITEMS (${finishInstalled})`}
                    </div>

                    <div className="finish-item-card-list">
                      {finishFailed > 0 ? (
                        failedItems.slice(0, 2).map((item) => (
                          <div
                            key={item.key}
                            className="finish-item-row failed"
                            onClick={handleOpenUpdateLog}
                            title="Click to view update log file"
                            style={{ cursor: 'pointer' }}
                          >
                            <div className="finish-item-left">
                              <AlertCircle size={15} className="item-icon-rose" />
                              <span className="finish-item-name">{cleanDeviceDisplayName(item.key, item.name)}</span>
                            </div>
                            <ChevronRight size={15} className="finish-item-chevron" />
                          </div>
                        ))
                      ) : finishInstalled > 1 ? (
                        <div
                          className="finish-item-row success clickable-log-row"
                          onClick={handleOpenUpdateLog}
                          title="Click to view full installation log file"
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="finish-item-left">
                            <FileText size={15} className="item-icon-cyan" />
                            <span className="finish-item-name" style={{ color: 'var(--cyan-primary)', fontWeight: 600 }}>
                              {t('finish.showUpdateLog') || 'View Installation Log'} ({finishInstalled} {t('finish.itemsUpdated') || 'items updated'})
                            </span>
                          </div>
                          <div className="finish-item-right-badge">
                            <span className="log-action-pill">Show Log</span>
                            <ChevronRight size={15} className="finish-item-chevron" />
                          </div>
                        </div>
                      ) : installedItems.length > 0 ? (
                        installedItems.slice(0, 1).map((item) => (
                          <div
                            key={item.key}
                            className="finish-item-row success"
                            onClick={handleOpenUpdateLog}
                            title="Click to view update log file"
                            style={{ cursor: 'pointer' }}
                          >
                            <div className="finish-item-left">
                              <CheckCircle2 size={15} className="item-icon-green" />
                              <span className="finish-item-name">{cleanDeviceDisplayName(item.key, item.name)}</span>
                            </div>
                            <ChevronRight size={15} className="finish-item-chevron" />
                          </div>
                        ))
                      ) : (
                        <div
                          className="finish-item-row success"
                          onClick={handleOpenUpdateLog}
                          title="Click to view update log file"
                          style={{ cursor: 'pointer' }}
                        >
                          <div className="finish-item-left">
                            <CheckCircle2 size={15} className="item-icon-green" />
                            <span className="finish-item-name">All updates processed successfully</span>
                          </div>
                          <ChevronRight size={15} className="finish-item-chevron" />
                        </div>
                      )}
                    </div>

                    <div className="finish-action-hint-row" onClick={handleOpenUpdateLog} style={{ cursor: 'pointer' }} title="Click to view update log file">
                      <ArrowRight size={13} className="action-hint-arrow" />
                      <span className="action-hint-text">
                        {installResult?.cancelled
                          ? 'Next recommended action: Review remaining items or return to overview.'
                          : finishFailed > 0
                          ? 'Next recommended action: Review failed item or return to overview.'
                          : 'Next recommended action: System is up to date. Return to overview or run a fresh scan.'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons Bar - Fixed at bottom */}
            <div className="finish-actions-bar finish-actions-bar-clean">
                <div className="finish-buttons-group">
                  {installResult?.restartRequired ? (
                    <>
                      {finishRemaining > 0 ? (
                        <button
                          className="action-btn-secondary finish-remaining-btn"
                          type="button"
                          onClick={() => handleCancelRestartAndNavigate('results')}
                        >
                          <Layers size={15} />
                          <span>{t('finish.viewRemaining') || 'View Remaining Updates'} ({finishRemaining})</span>
                        </button>
                      ) : (
                        <button
                          className="action-btn-secondary finish-return-btn"
                          type="button"
                          onClick={() => handleCancelRestartAndNavigate('home')}
                        >
                          <RotateCcw size={15} />
                          <span>{t('finish.returnOverview') || 'Return to Overview'}</span>
                        </button>
                      )}

                      {!restartCancelled && restartCountdown !== null && (
                        <button
                          className="action-btn-secondary finish-cancel-restart-btn"
                          type="button"
                          onClick={handleCancelRestartCountdown}
                          title="Cancel automatic restart"
                        >
                          <X size={15} />
                          <span>Cancel Restart</span>
                        </button>
                      )}

                      <button
                        className="action-btn-restart"
                        type="button"
                        onClick={handleManualRestart}
                        title="Click to restart your system immediately"
                      >
                        <Power size={15} />
                        <span>
                          {t('finish.restartSystem') || 'Restart System'}
                          {!restartCancelled && restartCountdown !== null ? ` (${restartCountdown}s)` : ''}
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="action-btn-primary finish-return-btn"
                        type="button"
                        onClick={() => setScreen('home')}
                      >
                        <RotateCcw size={15} />
                        <span>{t('finish.returnOverview') || 'Return to Overview'}</span>
                      </button>
                      {finishRemaining > 0 && (
                        <button
                          className="action-btn-secondary finish-remaining-btn"
                          type="button"
                          onClick={() => {
                            setInstallNotice('')
                            setSelectedKeys(upgrades.map((u) => u.key))
                            setScreen('results')
                          }}
                        >
                          <Layers size={15} />
                          <span>{t('finish.viewRemaining') || 'View Remaining Updates'} ({finishRemaining})</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 5: SETTINGS (6 FEATURES TABS)
             ========================================================= */}
          {screen === 'settings' && (
            <div className="settings-screen-container">
              {/* Settings 6-Tab Navigation Bar */}
              <div className="settings-tabs-bar">
                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'general' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('general')}
                >
                  <Sliders size={15} />
                  <span>{t('settings.tabGeneral')}</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'scan' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('scan')}
                >
                  <Search size={15} />
                  <span>{t('settings.tabScan')}</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'drivers' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('drivers')}
                >
                  <HardDrive size={15} />
                  <span>{t('settings.tabDrivers')}</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'logs' ? 'active' : ''}`}
                  onClick={() => {
                    setSettingsTab('logs')
                    void loadUpdateLogs()
                  }}
                >
                  <FileText size={15} />
                  <span>Logs</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'ignored' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('ignored')}
                >
                  <EyeOff size={15} />
                  <span>{t('settings.tabIgnored')}</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'network' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('network')}
                >
                  <Globe size={15} />
                  <span>{t('settings.tabNetwork')}</span>
                </button>

                <button
                  type="button"
                  className={`settings-tab-btn ${settingsTab === 'scheduler' ? 'active' : ''}`}
                  onClick={() => setSettingsTab('scheduler')}
                >
                  <Clock size={15} />
                  <span>{t('settings.tabScheduler')}</span>
                </button>
              </div>

              {/* Tab Content Container */}
              <div className="settings-tab-content-area">
                {/* 1. GENERAL TAB */}
                {settingsTab === 'general' && (
                  <>
                    <div className="panel-card" style={{ zIndex: 30, position: 'relative' }}>
                      <div className="panel-card-title">
                        <Sliders size={20} />
                        <span>{t('settings.tabGeneral')}</span>
                      </div>

                      {/* Minimize to Tray */}
                      <div className="setting-row">
                        <div className="setting-info">
                          <span className="setting-label">{t('settings.minimizeToTray')}</span>
                          <span className="setting-sub">{t('settings.minimizeToTraySub')}</span>
                        </div>
                        <div
                          className={`toggle-switch ${settings.minimizeToTray ? 'active' : ''}`}
                          onClick={() => void persistSettings({ ...settings, minimizeToTray: !settings.minimizeToTray })}
                        >
                          <div className="toggle-knob" />
                        </div>
                      </div>

                      {/* Skip UAC */}
                      <div className="setting-row">
                        <div className="setting-info">
                          <span className="setting-label">{t('settings.skipUac')}</span>
                          <span className="setting-sub">{t('settings.skipUacSub')}</span>
                        </div>
                        <div
                          className={`toggle-switch ${settings.skipUac ? 'active' : ''}`}
                          onClick={() => void persistSettings({ ...settings, skipUac: !settings.skipUac })}
                        >
                          <div className="toggle-knob" />
                        </div>
                      </div>

                      {/* Select Language with Country Flags */}
                      <div className="setting-row">
                        <div className="setting-info">
                          <span className="setting-label">{t('settings.selectLanguage')}</span>
                          <span className="setting-sub">{t('settings.selectLanguageSub')}</span>
                        </div>
                        <LanguageDropdown
                          currentLanguage={settings.language || language || 'en'}
                          onSelectLanguage={handleLanguageChange}
                        />
                      </div>

                      <div className="settings-divider" />

                      {/* Automation & Notification Checkboxes (General Enable State) */}
                      <div className="driver-checkboxes-list" style={{ marginTop: '2px' }}>
                        <div
                          className="settings-checkbox-item"
                          onClick={() => void persistSettings({
                            ...settings,
                            scheduler: { ...settings.scheduler, silentScan: !(settings.scheduler?.silentScan ?? true) },
                          })}
                        >
                          <button
                            type="button"
                            className={`custom-checkbox ${(settings.scheduler?.silentScan ?? true) ? 'checked' : ''}`}
                            aria-label={t('settings.silentScan')}
                          >
                            {(settings.scheduler?.silentScan ?? true) && <Check size={12} strokeWidth={3} />}
                          </button>
                          <span>{t('settings.silentScan')}</span>
                        </div>

                        <div
                          className="settings-checkbox-item"
                          onClick={() => void persistSettings({
                            ...settings,
                            scheduler: { ...settings.scheduler, notifyOnUpdate: !(settings.scheduler?.notifyOnUpdate ?? true) },
                          })}
                        >
                          <button
                            type="button"
                            className={`custom-checkbox ${(settings.scheduler?.notifyOnUpdate ?? true) ? 'checked' : ''}`}
                            aria-label={t('settings.notifyOnUpdate')}
                          >
                            {(settings.scheduler?.notifyOnUpdate ?? true) && <Check size={12} strokeWidth={3} />}
                          </button>
                          <span>{t('settings.notifyOnUpdate')}</span>
                        </div>

                        <div
                          className="settings-checkbox-item"
                          onClick={() => void persistSettings({
                            ...settings,
                            scheduler: { ...settings.scheduler, autoInstall: !(settings.scheduler?.autoInstall ?? false) },
                          })}
                        >
                          <button
                            type="button"
                            className={`custom-checkbox ${settings.scheduler?.autoInstall ? 'checked' : ''}`}
                            aria-label={t('settings.autoInstall')}
                          >
                            {settings.scheduler?.autoInstall && <Check size={12} strokeWidth={3} />}
                          </button>
                          <span>{t('settings.autoInstall')}</span>
                        </div>
                      </div>
                    </div>

                    {/* Appearance & Themes */}
                    <div className="panel-card" style={{ zIndex: 20, position: 'relative' }}>
                      <div className="panel-card-title">
                        <Settings size={20} />
                        <span>{t('settings.preferences') || 'Preferences'}</span>
                      </div>

                      <div className="setting-row">
                        <div className="setting-info">
                          <span className="setting-label">{t('settings.theme') || 'Theme Accent'}</span>
                          <span className="setting-sub">{t('settings.themeSub') || 'Choose primary HUD accent color'}</span>
                        </div>
                        <div className="theme-picker-wrapper">
                          <input
                            ref={colorInputRef}
                            type="color"
                            value={currentAccent}
                            onChange={(e) => {
                              const newColor = e.target.value
                              setSettings((prev) => ({ ...prev, theme: 'custom', customColor: newColor }))
                              void persistSettings({ ...settings, theme: 'custom', customColor: newColor })
                            }}
                            onInput={(e) => {
                              const newColor = (e.target as HTMLInputElement).value
                              setSettings((prev) => ({ ...prev, theme: 'custom', customColor: newColor }))
                            }}
                            style={{ position: 'absolute', opacity: 0, pointerEvents: 'none', width: 0, height: 0 }}
                            aria-label="Color wheel"
                          />
                          <button
                            type="button"
                            className="create-own-theme-btn"
                            onClick={() => {
                              try {
                                colorInputRef.current?.showPicker?.()
                              } catch {
                                colorInputRef.current?.click()
                              }
                              colorInputRef.current?.click()
                            }}
                            title="Open color wheel"
                          >
                            <Palette size={15} />
                            <span>{t('settings.createTheme') || 'Create Own Theme'}</span>
                            <span
                              className="theme-color-preview-circle"
                              style={{ backgroundColor: currentAccent }}
                            />
                            <span className="theme-hex-badge">{currentAccent.toUpperCase()}</span>
                          </button>
                          <button
                            type="button"
                            className="theme-reset-btn"
                            onClick={() => {
                              const defaultColor = '#00f2fe'
                              setSettings((prev) => ({ ...prev, theme: 'cyan', customColor: defaultColor }))
                              void persistSettings({ ...settings, theme: 'cyan', customColor: defaultColor })
                            }}
                            title="Reset theme to default"
                          >
                            <RotateCcw size={13} />
                            <span>{t('settings.resetTheme') || 'Reset'}</span>
                          </button>
                        </div>
                      </div>


                    </div>
                  </>
                )}

                {/* 2. SCAN TAB */}
                {settingsTab === 'scan' && (
                  <div className="panel-card scan-settings-card">
                    <div className="panel-card-title">
                      <Search size={20} />
                      <span>{t('settings.tabScan')}</span>
                    </div>

                    {/* Auto-scan on startup */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.autoScanStartup')}</span>
                        <span className="setting-sub">{t('settings.autoScanStartupSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.autoScanOnStartup ? 'active' : ''}`}
                        onClick={() => void persistSettings({ ...settings, autoScanOnStartup: !settings.autoScanOnStartup })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Scan Apps */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.scanApps')}</span>
                        <span className="setting-sub">{t('settings.scanAppsSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scanCategories.apps ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scanCategories: { ...settings.scanCategories, apps: !settings.scanCategories.apps },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Scan Windows Updates */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.scanWindows')}</span>
                        <span className="setting-sub">{t('settings.scanWindowsSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scanCategories.windows ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scanCategories: { ...settings.scanCategories, windows: !settings.scanCategories.windows },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Scan Drivers */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.scanDrivers')}</span>
                        <span className="setting-sub">{t('settings.scanDriversSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scanCategories.drivers ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scanCategories: { ...settings.scanCategories, drivers: !settings.scanCategories.drivers },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Scan Game Drivers */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.scanGameDrivers')}</span>
                        <span className="setting-sub">{t('settings.scanGameDriversSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scanCategories.gameDrivers !== false ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scanCategories: { ...settings.scanCategories, gameDrivers: settings.scanCategories.gameDrivers === false },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Scan Missing Drivers */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.scanMissingDrivers')}</span>
                        <span className="setting-sub">{t('settings.scanMissingDriversSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scanCategories.missingDrivers !== false ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scanCategories: { ...settings.scanCategories, missingDrivers: settings.scanCategories.missingDrivers === false },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* UpdatePilot Live + Local Catalog Database Status */}
                    <div className="catalog-db-footer-bar">
                      <div className="catalog-db-info">
                        <Database size={15} className="catalog-db-icon" />
                        <div className="catalog-db-text">
                          <span className="catalog-db-title">
                            UpdatePilot Live Catalog Database
                            {catalogStats?.liveStatus && (
                              <span className={`catalog-live-dot ${catalogStats.liveStatus.online ? 'online' : 'offline'}`}>
                                {catalogStats.liveStatus.online ? 'Live Online' : 'Local Mirror'}
                              </span>
                            )}
                          </span>
                          <span className="catalog-db-sub">
                            {catalogStats
                              ? `${catalogStats.totalDrivers} Drivers (${catalogStats.learnedDrivers} Learned) • ${catalogStats.totalSoftware} Software (${catalogStats.learnedSoftware} Learned) • Perm: ${settings.liveCatalog?.permissions?.read !== false ? 'R' : '-'}/${settings.liveCatalog?.permissions?.write !== false ? 'W' : '-'}`
                              : 'Loading live database statistics...'}
                          </span>
                        </div>
                      </div>
                      <div className="catalog-db-actions">
                        <button
                          type="button"
                          className="catalog-db-btn"
                          onClick={() => setShowLiveCatalogModal(true)}
                          title="Configure Live Server Database URL & Read/Write Permissions"
                        >
                          <Globe size={12} />
                          <span>Live DB</span>
                        </button>
                        <button
                          type="button"
                          className="catalog-db-btn"
                          onClick={() => void startScan(true)}
                          title="Query live global servers now and upload new entries to Live DB"
                        >
                          <RotateCw size={12} />
                          <span>Sync Global</span>
                        </button>
                        <button
                          type="button"
                          className="catalog-db-btn secondary"
                          onClick={async () => {
                            const updated = await window.updatePilot?.clearLearnedCatalog()
                            if (updated) setCatalogStats(updated)
                          }}
                          title="Reset dynamically learned entries back to default catalog"
                        >
                          <Trash2 size={12} />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. DRIVERS TAB (matching screenshot media_1795071019057_7c8f785b.png) */}
                {settingsTab === 'drivers' && (
                  <div className="panel-card drivers-settings-card">
                    <div className="panel-card-title">
                      <HardDrive size={20} />
                      <span>{t('settings.driversHeading')}</span>
                    </div>

                    {/* Download Folder */}
                    <div className="driver-setting-group">
                      <label className="driver-setting-label">{t('settings.downloadFolder')}</label>
                      <div className="driver-folder-input-row">
                        <input
                          type="text"
                          className="text-input-field driver-folder-input"
                          title={settings.driverSettings?.downloadFolder || ''}
                          value={settings.driverSettings?.downloadFolder || ''}
                          onChange={(e) => setSettings({
                            ...settings,
                            driverSettings: { ...settings.driverSettings, downloadFolder: e.target.value },
                          })}
                          onBlur={() => void persistSettings(settings)}
                        />
                        <button
                          type="button"
                          className="driver-browse-btn"
                          onClick={handleBrowseDownloadFolder}
                        >
                          {t('settings.browseBtn')}
                        </button>
                      </div>
                    </div>

                    {/* Backup Folder */}
                    <div className="driver-setting-group">
                      <label className="driver-setting-label">{t('settings.backupFolder')}</label>
                      <div className="driver-folder-input-row">
                        <input
                          type="text"
                          className="text-input-field driver-folder-input"
                          title={settings.driverSettings?.backupFolder || ''}
                          value={settings.driverSettings?.backupFolder || ''}
                          onChange={(e) => setSettings({
                            ...settings,
                            driverSettings: { ...settings.driverSettings, backupFolder: e.target.value },
                          })}
                          onBlur={() => void persistSettings(settings)}
                        />
                        <button
                          type="button"
                          className="driver-browse-btn"
                          onClick={handleBrowseBackupFolder}
                        >
                          {t('settings.browseBtn')}
                        </button>
                      </div>
                    </div>

                    {/* Max backup versions dropdown */}
                    <div className="driver-setting-group">
                      <label className="driver-setting-label">{t('settings.maxBackupVersions')}</label>
                      <div className="settings-select-wrapper" style={{ maxWidth: '180px' }}>
                        <select
                          className="settings-select"
                          value={settings.driverSettings?.maxBackupVersions ?? 3}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10)
                            void persistSettings({
                              ...settings,
                              driverSettings: { ...settings.driverSettings, maxBackupVersions: isNaN(val) ? 3 : val },
                            })
                          }}
                        >
                          <option value={1}>1</option>
                          <option value={2}>2</option>
                          <option value={3}>3</option>
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={0}>Unlimited</option>
                        </select>
                      </div>
                    </div>

                    {/* Blank space & divider after dropdown ("download down ke baad blank space use karo") */}
                    <div className="driver-dropdown-divider" />

                    {/* 4 Driver Checkboxes */}
                    <div className="driver-checkboxes-list">
                      <div
                        className="settings-checkbox-item"
                        onClick={() => void persistSettings({
                          ...settings,
                          driverSettings: {
                            ...settings.driverSettings,
                            autoRestorePointBeforeInstall: !settings.driverSettings?.autoRestorePointBeforeInstall,
                          },
                        })}
                      >
                        <button
                          type="button"
                          className={`custom-checkbox ${settings.driverSettings?.autoRestorePointBeforeInstall ? 'checked' : ''}`}
                        >
                          {settings.driverSettings?.autoRestorePointBeforeInstall && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span>{t('settings.autoRestoreBeforeInstall')}</span>
                      </div>

                      <div
                        className="settings-checkbox-item"
                        onClick={() => void persistSettings({
                          ...settings,
                          driverSettings: {
                            ...settings.driverSettings,
                            autoDeleteInstalledPackages: !settings.driverSettings?.autoDeleteInstalledPackages,
                          },
                        })}
                      >
                        <button
                          type="button"
                          className={`custom-checkbox ${settings.driverSettings?.autoDeleteInstalledPackages ? 'checked' : ''}`}
                        >
                          {settings.driverSettings?.autoDeleteInstalledPackages && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span>{t('settings.autoDeletePackages')}</span>
                      </div>

                      <div
                        className="settings-checkbox-item"
                        onClick={() => void persistSettings({
                          ...settings,
                          driverSettings: {
                            ...settings.driverSettings,
                            autoBackupDriverBeforeInstall: !settings.driverSettings?.autoBackupDriverBeforeInstall,
                          },
                        })}
                      >
                        <button
                          type="button"
                          className={`custom-checkbox ${settings.driverSettings?.autoBackupDriverBeforeInstall ? 'checked' : ''}`}
                        >
                          {settings.driverSettings?.autoBackupDriverBeforeInstall && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span>{t('settings.autoBackupBeforeInstall')}</span>
                      </div>

                      <div
                        className="settings-checkbox-item"
                        onClick={() => void persistSettings({
                          ...settings,
                          driverSettings: {
                            ...settings.driverSettings,
                            accelerateDownload: !settings.driverSettings?.accelerateDownload,
                          },
                        })}
                      >
                        <button
                          type="button"
                          className={`custom-checkbox ${settings.driverSettings?.accelerateDownload ? 'checked' : ''}`}
                        >
                          {settings.driverSettings?.accelerateDownload && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span>{t('settings.accelerateDownload')}</span>
                      </div>

                      <div
                        className="settings-checkbox-item"
                        onClick={() => void persistSettings({
                          ...settings,
                          driverSettings: {
                            ...settings.driverSettings,
                            whqlCertifiedOnly: !(settings.driverSettings?.whqlCertifiedOnly ?? true),
                          },
                        })}
                      >
                        <button
                          type="button"
                          className={`custom-checkbox ${(settings.driverSettings?.whqlCertifiedOnly ?? true) ? 'checked' : ''}`}
                        >
                          {(settings.driverSettings?.whqlCertifiedOnly ?? true) && <Check size={12} strokeWidth={3} />}
                        </button>
                        <span>{t('settings.whqlCertifiedOnly')}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. LOGS TAB (Dedicated Tab for Driver & System Update Logs) */}
                {settingsTab === 'logs' && (
                  <div className="panel-card driver-logs-panel-card">
                    <div className="driver-logs-header">
                      <div className="driver-logs-title">
                        <FileText size={18} />
                        <span>Driver &amp; System Update Logs</span>
                      </div>
                      <button
                        type="button"
                        className="driver-logs-refresh-btn"
                        onClick={() => void loadUpdateLogs()}
                        disabled={loadingLogs}
                        title="Refresh logs list"
                      >
                        <RotateCw size={13} className={loadingLogs ? 'rotating-icon' : ''} />
                        <span>{loadingLogs ? 'Refreshing...' : 'Refresh Logs'}</span>
                      </button>
                    </div>

                    <div className="driver-logs-table-container">
                      <table className="driver-logs-table">
                        <thead>
                          <tr>
                            <th style={{ width: '35%' }}>Date &amp; Time</th>
                            <th style={{ width: '22%' }}>Updated Drivers</th>
                            <th style={{ width: '25%' }}>Result Status</th>
                            <th style={{ width: '18%', textAlign: 'right' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {updateLogs.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="driver-logs-empty-td">
                                No update history recorded yet. Completed driver updates will be logged here automatically.
                              </td>
                            </tr>
                          ) : (
                            updateLogs.map((logItem) => (
                              <tr key={logItem.id} className="driver-log-row">
                                <td className="driver-log-date-cell">
                                  <Clock size={13} className="driver-log-clock-icon" />
                                  <span>{logItem.date || 'Recent Update'}</span>
                                </td>
                                <td className="driver-log-count-cell">
                                  <span className="driver-log-count-badge">
                                    {logItem.installed > 0 ? `${logItem.installed} Drivers / Pkgs` : `${logItem.total || 0} Processed`}
                                  </span>
                                </td>
                                <td className="driver-log-status-cell">
                                  {logItem.failed === 0 ? (
                                    <span className="driver-log-status-badge success">
                                      <CheckCircle2 size={12} />
                                      <span>All Success</span>
                                    </span>
                                  ) : logItem.installed > 0 ? (
                                    <span className="driver-log-status-badge partial">
                                      <Layers size={12} />
                                      <span>{logItem.installed} Succeeded, {logItem.failed} Failed</span>
                                    </span>
                                  ) : (
                                    <span className="driver-log-status-badge failed">
                                      <X size={12} />
                                      <span>{logItem.failed} Failed</span>
                                    </span>
                                  )}
                                </td>
                                <td className="driver-log-action-cell" style={{ textAlign: 'right' }}>
                                  <button
                                    type="button"
                                    className="driver-log-view-btn"
                                    onClick={() => {
                                      const target = logItem.htmlPath || logItem.textPath
                                      if (target) {
                                        void window.updatePilot?.openLogFile(target)
                                      } else {
                                        void window.updatePilot?.openUpdateLog()
                                      }
                                    }}
                                    title="Open full interactive HTML update log in browser"
                                  >
                                    <ExternalLink size={12} />
                                    <span>View Log</span>
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 5. IGNORED TAB (matching screenshot media_1795071027069_423c16bd.png) */}
                {settingsTab === 'ignored' && (
                  <div className="panel-card ignored-settings-card">
                    <div className="panel-card-title">
                      <EyeOff size={20} />
                      <span>{t('settings.ignoredHeading')}</span>
                    </div>
                    <p className="ignored-desc">{t('settings.ignoredDesc')}</p>

                    {/* Ignored Items Table */}
                    <div className="ignored-table-wrapper">
                      <div className="ignored-table-header">
                        <div>
                          <button
                            type="button"
                            className={`custom-checkbox ${
                              (settings.ignoredItems || []).length > 0 && selectedIgnoredIds.length === (settings.ignoredItems || []).length
                                ? 'checked'
                                : selectedIgnoredIds.length > 0
                                ? 'indeterminate'
                                : ''
                            }`}
                            onClick={toggleSelectAllIgnored}
                          >
                            {(settings.ignoredItems || []).length > 0 && selectedIgnoredIds.length === (settings.ignoredItems || []).length && (
                              <Check size={12} strokeWidth={3} />
                            )}
                            {selectedIgnoredIds.length > 0 && selectedIgnoredIds.length < (settings.ignoredItems || []).length && (
                              <Minus size={12} strokeWidth={3.5} />
                            )}
                          </button>
                        </div>
                        <div>{t('settings.colDeviceName')}</div>
                        <div>{t('settings.colDate')}</div>
                        <div>{t('settings.colVersion')}</div>
                      </div>

                      <div className="ignored-table-body">
                        {(!settings.ignoredItems || settings.ignoredItems.length === 0) ? (
                          <div className="ignored-empty-state">
                            <EyeOff size={24} style={{ opacity: 0.35, marginBottom: '6px' }} />
                            <span>{t('settings.noIgnored')}</span>
                          </div>
                        ) : (
                          settings.ignoredItems.map((item) => {
                            const isChecked = selectedIgnoredIds.includes(item.id)
                            return (
                              <div
                                key={item.id}
                                className={`ignored-table-row ${isChecked ? 'selected' : ''}`}
                                onClick={() => toggleSelectOneIgnored(item.id)}
                              >
                                <div>
                                  <button
                                    type="button"
                                    className={`custom-checkbox ${isChecked ? 'checked' : ''}`}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      toggleSelectOneIgnored(item.id)
                                    }}
                                  >
                                    {isChecked && <Check size={12} strokeWidth={3} />}
                                  </button>
                                </div>
                                <div className="ignored-device-name" title={item.name}>
                                  {item.name}
                                </div>
                                <div className="ignored-device-date">{item.dateIgnored || '—'}</div>
                                <div className="ignored-device-version">{item.version || '—'}</div>
                              </div>
                            )
                          })
                        )}
                      </div>
                    </div>

                    <div className="ignored-footer-row">
                      <button
                        type="button"
                        className="ignored-recover-btn"
                        disabled={selectedIgnoredIds.length === 0}
                        onClick={handleRecoverSelectedIgnored}
                      >
                        {t('settings.recoverBtn')}
                        {selectedIgnoredIds.length > 0 && ` (${selectedIgnoredIds.length})`}
                      </button>
                    </div>
                  </div>
                )}

                {/* 5. NETWORK TAB (matching screenshot media_1795071034506_c0fa6286.png) */}
                {settingsTab === 'network' && (
                  <div className="panel-card network-settings-card">
                    <div className="panel-card-title">
                      <Globe size={20} />
                      <span>{t('settings.networkHeading')}</span>
                    </div>

                    <div className="network-form-grid">
                      <div className="network-field-row">
                        <label className="network-label">{t('settings.proxy')}</label>
                        <div className="settings-select-wrapper" style={{ maxWidth: '240px' }}>
                          <select
                            className="settings-select"
                            value={settings.proxy?.mode || 'none'}
                            onChange={(e) => {
                              const mode = e.target.value as 'none' | 'system' | 'custom'
                              void persistSettings({
                                ...settings,
                                proxy: { ...settings.proxy, mode },
                              })
                            }}
                          >
                            <option value="none">{t('settings.proxyNo')}</option>
                            <option value="system">{t('settings.proxySystem')}</option>
                            <option value="custom">{t('settings.proxyCustom')}</option>
                          </select>
                        </div>
                      </div>

                      <div className="network-inputs-subgrid">
                        <div className="network-input-group">
                          <label className="network-sublabel">{t('settings.host')}</label>
                          <input
                            type="text"
                            className="text-input-field"
                            disabled={settings.proxy?.mode !== 'custom'}
                            value={settings.proxy?.host || ''}
                            placeholder="e.g. 127.0.0.1 or proxy.local"
                            onChange={(e) => setSettings({
                              ...settings,
                              proxy: { ...settings.proxy, host: e.target.value },
                            })}
                            onBlur={() => void persistSettings(settings)}
                          />
                        </div>

                        <div className="network-input-group">
                          <label className="network-sublabel">{t('settings.port')}</label>
                          <input
                            type="text"
                            className="text-input-field"
                            disabled={settings.proxy?.mode !== 'custom'}
                            value={settings.proxy?.port || '80'}
                            placeholder="80"
                            onChange={(e) => setSettings({
                              ...settings,
                              proxy: { ...settings.proxy, port: e.target.value },
                            })}
                            onBlur={() => void persistSettings(settings)}
                          />
                        </div>

                        <div className="network-input-group">
                          <label className="network-sublabel">{t('settings.username')}</label>
                          <input
                            type="text"
                            className="text-input-field"
                            disabled={settings.proxy?.mode !== 'custom'}
                            value={settings.proxy?.username || ''}
                            placeholder="Optional proxy username"
                            onChange={(e) => setSettings({
                              ...settings,
                              proxy: { ...settings.proxy, username: e.target.value },
                            })}
                            onBlur={() => void persistSettings(settings)}
                          />
                        </div>

                        <div className="network-input-group">
                          <label className="network-sublabel">{t('settings.password')}</label>
                          <input
                            type="password"
                            className="text-input-field"
                            disabled={settings.proxy?.mode !== 'custom'}
                            value={settings.proxy?.password || ''}
                            placeholder="Optional proxy password"
                            onChange={(e) => setSettings({
                              ...settings,
                              proxy: { ...settings.proxy, password: e.target.value },
                            })}
                            onBlur={() => void persistSettings(settings)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. SCHEDULER TAB */}
                {settingsTab === 'scheduler' && (
                  <div className="panel-card scheduler-settings-card">
                    <div className="panel-card-title">
                      <Clock size={20} />
                      <span>{t('settings.schedulerHeading')}</span>
                    </div>

                    {/* Enable Scheduler Toggle */}
                    <div className="setting-row">
                      <div className="setting-info">
                        <span className="setting-label">{t('settings.enableScheduler')}</span>
                        <span className="setting-sub">{t('settings.enableSchedulerSub')}</span>
                      </div>
                      <div
                        className={`toggle-switch ${settings.scheduler?.enabled ? 'active' : ''}`}
                        onClick={() => void persistSettings({
                          ...settings,
                          scheduler: { ...settings.scheduler, enabled: !settings.scheduler?.enabled },
                        })}
                      >
                        <div className="toggle-knob" />
                      </div>
                    </div>

                    {/* Sub-options: Disabled when scheduler toggle is OFF */}
                    <div className={`scheduler-sub-options ${!settings.scheduler?.enabled ? 'disabled' : ''}`}>
                      {/* Frequency selector */}
                      <div className="driver-setting-group">
                        <label className="driver-setting-label">{t('settings.frequency')}</label>
                        <div className="settings-select-wrapper" style={{ maxWidth: '200px' }}>
                          <select
                            className="settings-select"
                            disabled={!settings.scheduler?.enabled}
                            value={settings.scheduler?.frequency || 'daily'}
                            onChange={(e) => {
                              const frequency = e.target.value as 'daily' | 'weekly' | 'monthly'
                              void persistSettings({
                                ...settings,
                                scheduler: { ...settings.scheduler, frequency },
                              })
                            }}
                          >
                            <option value="daily">{t('settings.daily')}</option>
                            <option value="weekly">{t('settings.weekly')}</option>
                            <option value="monthly">{t('settings.monthly')}</option>
                          </select>
                        </div>
                      </div>

                      {/* Dynamic Scheduler Options */}
                      <div className="scheduler-dynamic-row">
                        {settings.scheduler?.frequency === 'weekly' && (
                          <div className="driver-setting-group" style={{ flex: 1 }}>
                            <label className="driver-setting-label">{t('settings.dayOfWeek')}</label>
                            <div className="settings-select-wrapper">
                              <select
                                className="settings-select"
                                disabled={!settings.scheduler?.enabled}
                                value={settings.scheduler?.dayOfWeek ?? 1}
                                onChange={(e) => {
                                  const dayOfWeek = parseInt(e.target.value, 10)
                                  void persistSettings({
                                    ...settings,
                                    scheduler: { ...settings.scheduler, dayOfWeek },
                                  })
                                }}
                              >
                                <option value={1}>Monday</option>
                                <option value={2}>Tuesday</option>
                                <option value={3}>Wednesday</option>
                                <option value={4}>Thursday</option>
                                <option value={5}>Friday</option>
                                <option value={6}>Saturday</option>
                                <option value={0}>Sunday</option>
                              </select>
                            </div>
                          </div>
                        )}

                        {settings.scheduler?.frequency === 'monthly' && (
                          <div className="driver-setting-group" style={{ flex: 1 }}>
                            <label className="driver-setting-label">{t('settings.dayOfMonth')}</label>
                            <div className="settings-select-wrapper">
                              <select
                                className="settings-select"
                                disabled={!settings.scheduler?.enabled}
                                value={settings.scheduler?.dayOfMonth ?? 1}
                                onChange={(e) => {
                                  const dayOfMonth = parseInt(e.target.value, 10)
                                  void persistSettings({
                                    ...settings,
                                    scheduler: { ...settings.scheduler, dayOfMonth },
                                  })
                                }}
                              >
                                <option value={1}>1st of month</option>
                                <option value={5}>5th of month</option>
                                <option value={10}>10th of month</option>
                                <option value={15}>15th of month</option>
                                <option value={20}>20th of month</option>
                                <option value={25}>25th of month</option>
                                <option value={28}>28th of month</option>
                              </select>
                            </div>
                          </div>
                        )}

                        <div className="driver-setting-group" style={{ width: '150px' }}>
                          <label className="driver-setting-label">{t('settings.time')}</label>
                          <input
                            type="time"
                            disabled={!settings.scheduler?.enabled}
                            className="text-input-field scheduler-time-input"
                            value={settings.scheduler?.time || '14:00'}
                            onChange={(e) => setSettings({
                              ...settings,
                              scheduler: { ...settings.scheduler, time: e.target.value },
                            })}
                            onBlur={() => void persistSettings(settings)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Settings Saved Notification at Bottom (Floating Toast - Zero Layout Shift/Flicker) */}
              {settingsMessage && (
                <div className="settings-saved-banner" role="status" aria-live="polite">
                  <Check size={14} strokeWidth={2.5} />
                  <span>{settingsMessage}</span>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SCREEN 6: BACKUP & RESTORE (3 FEATURES TABS)
             ========================================================= */}
          {screen === 'backup' && (
            <div className="backup-screen-container">
              {/* 2 Main Feature Tabs */}
              <div className="backup-tabs-bar">
                <button
                  type="button"
                  className={`backup-tab-btn ${backupTab === 'backup-drivers' ? 'active' : ''}`}
                  onClick={() => { setBackupTab('backup-drivers'); setBackupActionState(null) }}
                >
                  <HardDrive size={15} />
                  <span>{t('backup.tabBackup') || 'Backup Drivers'}</span>
                </button>

                <button
                  type="button"
                  className={`backup-tab-btn ${backupTab === 'restore-point' ? 'active' : ''}`}
                  onClick={() => { setBackupTab('restore-point'); setBackupActionState(null); void loadSystemRestorePoints() }}
                >
                  <ShieldCheck size={15} />
                  <span>{t('backup.tabRestorePoint') || 'Create Restore Point'}</span>
                </button>
              </div>

              {/* Status Banner */}
              {backupActionState && (
                <div
                  className="scan-info-banner"
                  style={{
                    borderColor: backupActionState.isError ? 'var(--red-error)' : 'var(--cyan-primary)',
                    background: backupActionState.isError ? 'rgba(239, 68, 68, 0.08)' : 'rgba(45, 212, 191, 0.08)',
                    padding: '8px 14px',
                    margin: '0',
                    flexShrink: 0,
                  }}
                >
                  {backupActionState.busy ? (
                    <RotateCw size={15} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />
                  ) : backupActionState.isError ? (
                    <AlertCircle size={15} style={{ color: 'var(--red-error)' }} />
                  ) : (
                    <CheckCircle2 size={15} style={{ color: 'var(--green-accent)' }} />
                  )}
                  <span style={{ fontSize: '11.5px', color: backupActionState.isError ? '#fca5a5' : '#e2e8f0' }}>
                    {backupActionState.message}
                  </span>
                </div>
              )}

              {/* TAB 1: BACKUP DRIVERS */}
              {backupTab === 'backup-drivers' && (
                <div className="backup-panel-content">
                  <div className="backup-hero-banner">
                    <div className="backup-hero-content-col">
                      <div className="backup-hero-title-row">
                        <div className="backup-hero-title">
                          <HardDrive size={20} />
                          <span>{t('backup.tabBackup') || 'Backup Drivers'}</span>
                        </div>
                      </div>
                      <p className="backup-hero-desc">
                        {t('backup.heroDesc1')}
                      </p>

                      <div className="backup-actions-row">
                        <button
                          className="cta-button-glowing"
                          type="button"
                          style={{ height: '40px', padding: '0 24px', fontSize: '12.5px', borderRadius: '28px' }}
                          onClick={() => void handleOpenDriverModal()}
                          disabled={backupActionState?.busy}
                        >
                          {backupActionState?.busy ? (
                            <>
                              <RotateCw size={16} className="spin-icon" />
                              <span>{t('backup.exporting') || 'Exporting Drivers...'}</span>
                            </>
                          ) : (
                            <>
                              <HardDrive size={16} />
                              <span>{t('backup.btnBackupNow') || 'Backup Drivers Now'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="backup-hero-divider" />

                    <div className="backup-hero-graphic-col">
                      <img src={heroLaptopImg} alt="Driver Backup" className="backup-hero-laptop-img" />
                    </div>
                  </div>

                  {/* Results-Style Table Container */}
                  <div className="backup-table-container">
                    <div className="backup-table-toolbar">
                      <div className="backup-table-toolbar-left">
                        <HardDrive size={14} style={{ color: 'var(--cyan-primary)' }} />
                        <span className="backup-table-toolbar-title">Saved Driver Backups ({driverBackups.length})</span>
                        {driverBackupsLoading && <RotateCw size={12} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />}
                      </div>
                    </div>

                    <div className="backup-table-header backup-grid-drivers">
                      <div>{t('backup.colName') || 'Backup Name & Details'}</div>
                      <div>{t('backup.colPackages') || 'Packages'}</div>
                      <div>{t('backup.colDate') || 'Date Created'}</div>
                      <div style={{ textAlign: 'right' }}>{t('backup.colActions') || 'Actions'}</div>
                    </div>

                    <div className="backup-table-body">
                      {driverBackups.length === 0 ? (
                        <div style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b', fontSize: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                          <HardDrive size={28} style={{ color: '#334155' }} />
                          <span>{t('backup.noDriverBackups') || 'No driver backups created yet. Click "Backup Drivers Now" above to create your first backup.'}</span>
                        </div>
                      ) : (
                        driverBackups.map((item) => (
                          <div key={item.id} className="backup-table-row backup-grid-drivers">
                            <div className="backup-col-name">
                              <HardDrive size={15} style={{ color: 'var(--cyan-primary)', flexShrink: 0 }} />
                              <div className="backup-name-text">
                                <span className="backup-name-primary" title={item.folderName}>{item.folderName}</span>
                                <span className="backup-name-tag">{item.tag || 'Manual Driver Backup'}</span>
                              </div>
                            </div>
                            <div className="backup-col-packages">
                              <span className="badge-pill-cyan">{item.totalDrivers} Packages</span>
                            </div>
                            <div className="backup-col-date">
                              {new Date(item.createdAt).toLocaleString()}
                            </div>
                            <div className="backup-col-actions">
                              <button
                                className="backup-action-secondary-btn"
                                type="button"
                                onClick={() => void handleOpenBackupFolder(item.path)}
                                title="Open backup folder in File Explorer"
                              >
                                <FolderOpen size={12} />
                                <span>{t('backup.browse') || 'Browse'}</span>
                              </button>
                              <button
                                className="backup-mini-btn"
                                type="button"
                                onClick={() => void handleOpenRestoreModal(item)}
                                disabled={backupActionState?.busy}
                              >
                                <RotateCcw size={12} />
                                <span>{t('backup.restore') || 'Restore'}</span>
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: CREATE RESTORE POINT */}
              {backupTab === 'restore-point' && (
                <div className="backup-panel-content">
                  <div className="backup-hero-banner">
                    <div className="backup-hero-content-col">
                      <div className="backup-hero-title-row">
                        <div className="backup-hero-title">
                          <ShieldCheck size={20} />
                          <span>{t('backup.tabRestorePoint') || 'Create Restore Point'}</span>
                        </div>
                      </div>
                      <p className="backup-hero-desc">
                        {t('backup.heroDesc2')}
                      </p>

                      <div className="backup-actions-row">
                        <button
                          className="cta-button-glowing"
                          type="button"
                          style={{ height: '40px', padding: '0 24px', fontSize: '12.5px', borderRadius: '28px', whiteSpace: 'nowrap' }}
                          onClick={handleCreateRestorePointNow}
                          disabled={backupActionState?.busy}
                        >
                          {backupActionState?.busy ? (
                            <>
                              <RotateCw size={16} className="spin-icon" />
                              <span>{t('backup.creatingPoint') || 'Creating Restore Point...'}</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck size={16} />
                              <span>{t('backup.btnCreatePoint') || 'Create Restore Point'}</span>
                            </>
                          )}
                        </button>

                        <button
                          className="cta-button-secondary"
                          type="button"
                          style={{ height: '40px', padding: '0 22px', fontSize: '12.5px', borderRadius: '28px', whiteSpace: 'nowrap' }}
                          onClick={handleOpenRestoreUI}
                        >
                          <ExternalLink size={16} />
                          <span>{t('backup.btnOpenRestoreUI') || 'Open Windows System Restore'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="backup-hero-divider" />

                    <div className="backup-hero-graphic-col">
                      <img src={heroLaptopImg} alt="System Protection" className="backup-hero-laptop-img" />
                    </div>
                  </div>

                  {/* Results-Style Table Container */}
                  <div className="backup-table-container">
                    <div className="backup-table-toolbar">
                      <div className="backup-table-toolbar-left">
                        <ShieldCheck size={14} style={{ color: 'var(--cyan-primary)' }} />
                        <span className="backup-table-toolbar-title">Detected Windows Restore Points ({systemRestorePoints.length})</span>
                        {systemRestorePointsLoading && <RotateCw size={12} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />}
                      </div>
                    </div>

                    <div className="backup-table-header backup-grid-restore">
                      <div>{t('backup.colRestoreName') || 'Restore Point Name'}</div>
                      <div>{t('backup.colRestoreType') || 'Checkpoint Type'}</div>
                      <div>{t('backup.colRestoreDate') || 'Date & Time'}</div>
                      <div style={{ textAlign: 'right' }}>{t('backup.colRestoreStatus') || 'Status'}</div>
                    </div>

                    <div className="backup-table-body">
                      {systemRestorePoints.length === 0 ? (
                        <div style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b', fontSize: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                          <ShieldCheck size={28} style={{ color: '#334155' }} />
                          <span>{t('backup.noRestorePoints') || 'No recent restore points detected. Click "Create Restore Point" above to create one.'}</span>
                        </div>
                      ) : (
                        systemRestorePoints.map((item, idx) => (
                          <div key={item.id || idx} className="backup-table-row backup-grid-restore">
                            <div className="backup-col-name">
                              <ShieldCheck size={15} style={{ color: item.description.includes('UpdatePilot') ? 'var(--cyan-primary)' : '#60a5fa', flexShrink: 0 }} />
                              <span className="backup-name-primary" title={item.description}>{item.description}</span>
                            </div>
                            <div className="backup-col-type">
                              {item.description.includes('Windows Update') ? 'Windows Update' : 'System Checkpoint'}
                            </div>
                            <div className="backup-col-date">
                              {item.date}
                            </div>
                            <div className="backup-col-status">
                              <span className={idx === 0 ? 'badge-pill-cyan' : 'badge-pill-subtle'}>
                                {idx === 0 ? 'Latest Checkpoint' : 'Available'}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              SCREEN: TOOLS & SYSTEM HOTFIX SUITE (IOBIT INSPIRED)
             ========================================================= */}
          {screen === 'tools' && (
            <div className="tools-view-panel">
              {/* Tools Hero Banner Row (Open Unboxed Reference Design) */}
              <div className="tools-hero-open">
                <div className="tools-hero-content-col">
                  <div className="tools-open-title-row">
                    <Wrench size={24} className="tools-open-title-icon" />
                    <h2 className="tools-open-heading">{t('tools.title') || 'Tools & System Hotfix Suite'}</h2>
                  </div>
                  <p className="tools-open-desc">
                    Diagnose and repair common Windows hardware errors, audio dropouts, and network issues. Clean invalid device data, resolve missing game runtimes, and optimize system display resolutions with dedicated one-click repair utilities.
                  </p>
                </div>

                <div className="tools-hero-graphic-col">
                  <img src={heroLaptopImg} alt="Tools & System Hotfix" className="tools-hero-laptop-img pulse-glow" />
                </div>
              </div>

              {/* SECTION 1: HOT FIX TOOLS */}
              <div className="tools-section hotfix-section">
                <div className="tools-section-title-row">
                  <span className="tools-accent-line" />
                  <span className="tools-section-label">{t('tools.hotFixHeading') || 'Hot Fix Tools:'}</span>
                </div>

                <div className="tools-hotfix-layout">
                  {/* Left 3 Large Cards */}
                  <div className="tools-big-cards-group">
                    {/* Card 1: Backup & Restore */}
                    <div
                      className="tool-big-card"
                      onClick={() => { setScreen('backup'); setBackupActionState(null) }}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle">
                        <RotateCcw size={28} />
                      </div>
                      <div className="tool-big-title">{t('nav.backup') || 'Backup & Restore'}</div>
                      <div className="tool-big-status ok">{t('tools.statusReady') || 'Ready'}</div>
                      <button
                        type="button"
                        className="tool-action-btn primary"
                        onClick={(e) => {
                          e.stopPropagation()
                          setScreen('backup')
                          setBackupActionState(null)
                        }}
                      >
                        Open
                      </button>
                    </div>

                    {/* Card 2: Fix No Sound */}
                    <div
                      className="tool-big-card"
                      onClick={() => setActiveToolModalKey('sound')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle">
                        <Volume2 size={28} />
                      </div>
                      <div className="tool-big-title">{t('tools.fixNoSound') || 'Fix No Sound'}</div>
                      <div className={`tool-big-status ${toolsOverview?.audioHealthy ? 'ok' : 'err'}`}>
                        {toolsOverview?.audioHealthy ? (t('tools.audioRunning') || 'Audio Running') : (t('tools.restartRequired') || 'Restart Required')}
                      </div>
                      <button
                        type="button"
                        className="tool-action-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveToolModalKey('sound')
                        }}
                      >
                        Fix Now
                      </button>
                    </div>

                    {/* Card 3: Fix Device Error */}
                    <div
                      className="tool-big-card"
                      onClick={() => setActiveToolModalKey('device-error')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle">
                        <AlertTriangle size={28} />
                      </div>
                      <div className="tool-big-title">{t('tools.fixDeviceError') || 'Fix Device Error'}</div>
                      <div className={`tool-big-status ${(toolsOverview?.deviceErrorsCount ?? 0) > 0 ? 'red-issues' : 'ok'}`}>
                        {toolsOverview ? `${toolsOverview.deviceErrorsCount} ${t('tools.statusIssues') || 'issues'}` : `0 ${t('tools.statusIssues') || 'issues'}`}
                      </div>
                      <button
                        type="button"
                        className="tool-action-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveToolModalKey('device-error')
                        }}
                      >
                        Fix Now
                      </button>
                    </div>
                  </div>

                  {/* Right Column: 3 Horizontal Stacked Cards */}
                  <div className="tools-stacked-cards-group">
                    {/* Stack 1: Clean Invalid Device */}
                    <div
                      className="tool-stacked-card"
                      onClick={() => setActiveToolModalKey('clean-data')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle small">
                        <Trash2 size={20} />
                      </div>
                      <div className="tool-stacked-info">
                        <div className="tool-stacked-title">{t('tools.cleanInvalidData') || 'Clean Invalid Device'}</div>
                        <div className={`tool-stacked-sub ${(toolsOverview?.invalidDataCount ?? 0) > 0 ? 'red-issues' : 'ok'}`}>
                          {toolsOverview ? `${toolsOverview.invalidDataCount} ${t('tools.statusDevices') || 'devices'}` : `0 ${t('tools.statusDevices') || 'devices'}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tool-action-btn mini"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveToolModalKey('clean-data')
                        }}
                      >
                        Clean
                      </button>
                    </div>

                    {/* Stack 2: Fix Network Failure */}
                    <div
                      className="tool-stacked-card"
                      onClick={() => setActiveToolModalKey('network')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle small">
                        <Network size={20} />
                      </div>
                      <div className="tool-stacked-info">
                        <div className="tool-stacked-title">{t('tools.fixNetwork') || 'Fix Network Failure'}</div>
                        <div className={`tool-stacked-sub ${toolsOverview?.networkActive ? 'ok' : 'err'}`}>
                          {toolsOverview?.networkActive ? (t('tools.connected') || 'Connected') : (t('tools.dnsReset') || 'DNS / IP Reset')}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tool-action-btn mini"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveToolModalKey('network')
                        }}
                      >
                        Fix
                      </button>
                    </div>

                    {/* Stack 3: Fix Bad Resolution */}
                    <div
                      className="tool-stacked-card"
                      onClick={() => setActiveToolModalKey('resolution')}
                      role="button"
                      tabIndex={0}
                    >
                      <div className="tool-icon-circle small">
                        <Monitor size={20} />
                      </div>
                      <div className="tool-stacked-info">
                        <div className="tool-stacked-title">{t('tools.fixResolution') || 'Fix Bad Resolution'}</div>
                        <div className="tool-stacked-sub ok">
                          {toolsOverview?.display
                            ? `${toolsOverview.display.CurrentHorizontalResolution}x${toolsOverview.display.CurrentVerticalResolution}`
                            : '1920x1080'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="tool-action-btn mini"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveToolModalKey('resolution')
                        }}
                      >
                        Fix
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 2: OTHER USEFUL TOOLS */}
              <div className="tools-section useful-section">
                <div className="tools-section-title-row">
                  <span className="tools-accent-line" />
                  <span className="tools-section-label">{t('tools.otherHeading') || 'Other Useful Tools:'}</span>
                </div>

                <div className="tools-row-cards-grid">
                  {/* Row 1: Fix Missing Game DLLs */}
                  <div
                    className="tool-row-card"
                    onClick={() => setActiveToolModalKey('game-dlls')}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="tool-icon-circle">
                      <Gamepad2 size={24} />
                    </div>
                    <div className="tool-row-title">{t('tools.fixGameDlls') || 'Fix Missing Game DLLs'}</div>
                    <div className={`tool-row-sub ${(toolsOverview?.missingDllCount ?? 0) > 0 ? 'red-issues' : 'ok'}`}>
                      {toolsOverview ? `${toolsOverview.missingDllCount ?? 0} missing` : '0 missing'}
                    </div>
                    <button
                      type="button"
                      className="tool-action-btn mini"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveToolModalKey('game-dlls')
                      }}
                    >
                      Fix
                    </button>
                  </div>

                  {/* Row 2: Fix Incompatible Drivers */}
                  <div
                    className="tool-row-card"
                    onClick={() => setActiveToolModalKey('incompatible-drivers')}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="tool-icon-circle">
                      <Wrench size={24} />
                    </div>
                    <div className="tool-row-title">{t('tools.fixIncompatible') || 'Fix Incompatible Drivers'}</div>
                    <div className={`tool-row-sub ${(toolsOverview?.incompatibleDriversCount ?? 0) > 0 ? 'red-issues' : 'ok'}`}>
                      {toolsOverview ? `${toolsOverview.incompatibleDriversCount ?? 0} issues` : '0 issues'}
                    </div>
                    <button
                      type="button"
                      className="tool-action-btn mini"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveToolModalKey('incompatible-drivers')
                      }}
                    >
                      Check
                    </button>
                  </div>

                  {/* Row 3: Offline Driver Updater */}
                  <div
                    className="tool-row-card"
                    onClick={() => setIsOfflineModalOpen(true)}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="tool-icon-circle">
                      <Download size={24} />
                    </div>
                    <div className="tool-row-title">{t('tools.offlineUpdater') || 'Offline Driver Updater'}</div>
                    <div className="tool-row-sub ok">{t('tools.statusReady') || 'Ready'}</div>
                    <button
                      type="button"
                      className="tool-action-btn mini"
                      onClick={(e) => {
                        e.stopPropagation()
                        setIsOfflineModalOpen(true)
                      }}
                    >
                      Export
                    </button>
                  </div>

                  {/* Row 4: System Information */}
                  <div
                    className="tool-row-card"
                    onClick={() => {
                      setScreen('sysinfo')
                      if (!fullSysInfo) void loadFullSystemInfo(false)
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="tool-icon-circle">
                      <Info size={24} />
                    </div>
                    <div className="tool-row-title">{t('nav.sysinfo') || 'System Information'}</div>
                    <div className="tool-row-sub ok">{t('tools.statusDetected') || 'Detected'}</div>
                    <button
                      type="button"
                      className="tool-action-btn mini primary"
                      onClick={(e) => {
                        e.stopPropagation()
                        setScreen('sysinfo')
                        if (!fullSysInfo) void loadFullSystemInfo(false)
                      }}
                    >
                      Open
                    </button>
                  </div>

                  {/* Row 5: Clean Driver Cache */}
                  <div
                    className="tool-row-card with-new-badge"
                    onClick={() => setActiveToolModalKey('clean-cache')}
                    role="button"
                    tabIndex={0}
                  >
                    <span className="tool-badge-new">{t('tools.badgeNew') || 'NEW'}</span>
                    <div className="tool-icon-circle">
                      <Sparkles size={24} />
                    </div>
                    <div className="tool-row-title">{t('tools.cleanDriverCache') || 'Clean Driver Cache'}</div>
                    <div className={`tool-row-sub ${(toolsOverview?.cleanCacheCount ?? 3) > 0 ? 'red-issues' : 'ok'}`}>
                      {toolsOverview ? `${toolsOverview.cleanCacheCount ?? 3} caches` : '3 caches'}
                    </div>
                    <button
                      type="button"
                      className="tool-action-btn mini"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveToolModalKey('clean-cache')
                      }}
                    >
                      Clean
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TOOL HOTFIX INTERACTIVE MODAL */}
          <ToolHotfixModal
            key={activeToolModalKey || 'modal'}
            toolKey={activeToolModalKey}
            isOpen={Boolean(activeToolModalKey)}
            hasDetectedIssues={Boolean(
              (activeToolModalKey === 'device-error' && (toolsOverview?.deviceErrorsCount ?? 0) > 0) ||
              (activeToolModalKey === 'clean-data' && (toolsOverview?.invalidDataCount ?? 0) > 0) ||
              (activeToolModalKey === 'sound' && toolsOverview && !toolsOverview.audioHealthy) ||
              (activeToolModalKey === 'network' && toolsOverview && !toolsOverview.networkActive) ||
              (activeToolModalKey === 'game-dlls' && (toolsOverview?.missingDllCount ?? 0) > 0) ||
              (activeToolModalKey === 'incompatible-drivers' && (toolsOverview?.incompatibleDriversCount ?? 0) > 0) ||
              (activeToolModalKey === 'clean-cache' && (toolsOverview?.cleanCacheCount ?? 3) > 0)
            )}
            onClose={() => {
              setActiveToolModalKey(null)
              void loadToolsOverview()
            }}
            onCompleted={() => {
              void loadToolsOverview()
            }}
          />

          {/* =========================================================
              SCREEN 7: SYSTEM INFORMATION (8 DETAILED HARDWARE TABS)
             ========================================================= */}
          {screen === 'sysinfo' && (
            <div className="sysinfo-screen-container">
              {/* 8 Feature Tabs */}
              <div
                className="sysinfo-tabs-bar"
                onWheel={(e) => {
                  e.currentTarget.scrollLeft += e.deltaY
                }}
              >
                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'overall' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('overall')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Layers size={14} />
                  <span>{t('sysinfo.tabOverall')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'os' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('os')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Monitor size={14} />
                  <span>{t('sysinfo.tabOS')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'processor' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('processor')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Cpu size={14} />
                  <span>{t('sysinfo.tabProcessor')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'memory' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('memory')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Database size={14} />
                  <span>{t('sysinfo.tabMemory')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'display' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('display')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Tv size={14} />
                  <span>{t('sysinfo.tabDisplay')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'drives' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('drives')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <HardDrive size={14} />
                  <span>{t('sysinfo.tabDrives')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'network' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('network')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <Wifi size={14} />
                  <span>{t('sysinfo.tabNetwork')}</span>
                </button>

                <button
                  type="button"
                  className={`sysinfo-tab-btn ${sysinfoTab === 'other' ? 'active' : ''}`}
                  onClick={(e) => {
                    setSysinfoTab('other')
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' })
                  }}
                >
                  <SlidersHorizontal size={14} />
                  <span>{t('sysinfo.tabOtherDevices')}</span>
                </button>
              </div>

              {/* Content Panel */}
              <div className="sysinfo-content-panel">
                {isSysInfoLoading && !fullSysInfo ? (
                  <div className="sysinfo-loading-box">
                    <RotateCw size={24} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />
                    <span>{t('sysinfo.loading')}</span>
                  </div>
                ) : (
                  <>
                    {/* TAB 1: OVERALL */}
                    {sysinfoTab === 'overall' && (
                      <div className="sysinfo-section">
                        <div className="sysinfo-section-header">
                          <div className="sysinfo-section-title">
                            <Layers size={15} />
                            <span>{t('sysinfo.overallSpecs') || 'Overall System Specifications'}</span>
                          </div>
                          <div className="sysinfo-section-line" />
                        </div>

                        <div className="sysinfo-kv-table">
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Monitor size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.operatingSystem') || 'Operating System'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.OperatingSystem || 'Windows'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Cpu size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.processor') || 'Processor'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Processor || 'Processor'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Tv size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.graphicsCard') || 'Graphics Card'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.GraphicsCard || 'Graphics Adapter'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Database size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.memory') || 'Memory'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Memory || 'N/A'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Monitor size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.monitor') || 'Monitor'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Monitor || 'Generic Monitor'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><HardDrive size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.diskStorage') || 'Disk Storage'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.DiskStorage || 'N/A'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Volume2 size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.audio') || 'Audio'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Audio || 'Audio Device'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><Layers size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.motherboard') || 'Motherboard'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Motherboard || 'System Board'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><MousePointer size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.mouse') || 'Mouse'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Mouse || 'Pointing Device'}</div>
                          </div>
                          <div className="sysinfo-kv-row">
                            <div className="sysinfo-kv-key"><SlidersHorizontal size={14} style={{ color: '#38bdf8' }} />{t('sysinfo.keyboard') || 'Keyboard'}</div>
                            <div className="sysinfo-kv-val">{fullSysInfo?.Overall?.Keyboard || 'Keyboard Device'}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: OPERATING SYSTEM */}
                    {sysinfoTab === 'os' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Monitor size={15} />
                              <span>{t('sysinfo.compSystem') || 'Computer System'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.computerName') || 'Computer Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.ComputerName || 'PC'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.userName') || 'User Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.UserName || 'User'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.organization') || 'Organization'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.Organization || 'Workgroup'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Monitor size={15} />
                              <span>{t('sysinfo.operatingSystem') || 'Operating System'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.osName') || 'OS Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.OSName || 'Microsoft Windows'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.osVersion') || 'OS Version'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.OSVersion || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.productId') || 'Product ID'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.ProductID || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.systemUpTime') || 'System Up Time'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.SystemUpTime || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.ieVersion') || 'Internet Explorer Version'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.IEVersion || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.directXVersion') || 'Microsoft DirectX Version'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.DirectXVersion || 'DirectX 12'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.openGLVersion') || 'OpenGL Version'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.OpenGLVersion || 'OpenGL Compatible'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Layers size={15} />
                              <span>{t('sysinfo.registry') || 'Registry'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.systemRoot') || 'System Root'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.SystemRoot || 'C:\\WINDOWS'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.architecture') || 'Architecture'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OS?.Architecture || '64-bit'}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: PROCESSOR & MOTHERBOARD */}
                    {sysinfoTab === 'processor' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Cpu size={15} />
                              <span>{t('sysinfo.centralProcessor') || 'Central Processor'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.cpuName') || 'CPU Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.CPUName || 'Processor'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.logicalProcessors') || 'Number of logical processors'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.LogicalProcessors || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.codeName') || 'Code Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.CodeName || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.Manufacturer || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.currentClock') || 'Current Clock Speed'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.CurrentClockSpeed || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.maxClock') || 'Max Clock Speed'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.MaxClockSpeed || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.voltage') || 'Voltage'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.Voltage || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.externalClock') || 'External Clock'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Processor?.ExternalClock || 'N/A'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Layers size={15} />
                              <span>{t('sysinfo.mbBios') || 'Motherboard & BIOS'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.motherboard') || 'Motherboard'}</div>
                              <div className="sysinfo-kv-val">
                                {fullSysInfo?.Processor?.MotherboardManufacturer
                                  ? `${fullSysInfo.Processor.MotherboardManufacturer} ${fullSysInfo?.Processor?.MotherboardProduct || ''} (${fullSysInfo?.Processor?.MotherboardVersion || ''})`.trim()
                                  : 'System Board'}
                              </div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.biosVersion') || 'BIOS Version'}</div>
                              <div className="sysinfo-kv-val">
                                {fullSysInfo?.Processor?.BIOSVendor
                                  ? `${fullSysInfo.Processor.BIOSVendor} ${fullSysInfo?.Processor?.BIOSVersion || ''}`.trim()
                                  : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Real-Time HUD Meters */}
                        <div className="sysinfo-hud-row">
                          <div className="sysinfo-led-box">
                            <span className="sysinfo-meter-card-title">{t('sysinfo.cpuUsage') || 'CPU Usage'}</span>
                            <div className="sysinfo-led-stack">
                              {Array.from({ length: 14 }).map((_, i) => {
                                const threshold = (i + 1) * (100 / 14)
                                const isLit = cpuUsageVal >= threshold - 3
                                return <div key={i} className={`sysinfo-led-bar ${isLit ? 'lit' : ''}`} />
                              })}
                            </div>
                            <span className="sysinfo-led-val">{cpuUsageVal}%</span>
                          </div>

                          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <span className="sysinfo-meter-card-title">{t('sysinfo.cpuUsageHistory') || 'CPU Usage History'}</span>
                            <div className="sysinfo-oscilloscope">
                              <svg viewBox="0 0 400 100" preserveAspectRatio="none">
                                <defs>
                                  <linearGradient id="cpuOscGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
                                    <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
                                  </linearGradient>
                                </defs>
                                <path
                                  d={(() => {
                                    const step = 400 / (cpuHistory.length - 1)
                                    const pts = cpuHistory.map((val, idx) => {
                                      const x = idx * step
                                      const y = 95 - (val / 100) * 80
                                      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
                                    })
                                    return `${pts.join(' ')} L 400 100 L 0 100 Z`
                                  })()}
                                  fill="url(#cpuOscGrad)"
                                />
                                <path
                                  d={(() => {
                                    const step = 400 / (cpuHistory.length - 1)
                                    return cpuHistory
                                      .map((val, idx) => {
                                        const x = idx * step
                                        const y = 95 - (val / 100) * 80
                                        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
                                      })
                                      .join(' ')
                                  })()}
                                  fill="none"
                                  stroke="#22c55e"
                                  strokeWidth="2.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 4: MEMORY DEVICE */}
                    {sysinfoTab === 'memory' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Database size={15} />
                              <span>{t('sysinfo.memoryResource') || 'Memory Resource'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.totalMemory') || 'Total Memory'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Memory?.TotalGB ? `${fullSysInfo.Memory.TotalGB} GB` : 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.usedMemory') || 'Used Memory'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Memory?.UsedGB ? `${fullSysInfo.Memory.UsedGB} GB` : 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.freeMemory') || 'Free Memory'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Memory?.FreeGB ? `${fullSysInfo.Memory.FreeGB} GB` : 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.memoryUsage') || 'Memory Usage'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Memory?.UsagePercent !== undefined ? `${fullSysInfo.Memory.UsagePercent}%` : 'N/A'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Database size={15} />
                              <span>{t('sysinfo.physicalMemory') || 'Physical Memory'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.memoryBank') || 'Memory Bank'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Memory?.Modules?.[0]?.Bank || 'BANK 0'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.description') || 'Description'}</div>
                              <div className="sysinfo-kv-val">System Physical Memory</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.deviceLocator') || 'Device Locator'}</div>
                              <div className="sysinfo-kv-val">
                                {(fullSysInfo?.Memory?.Modules && fullSysInfo.Memory.Modules.length > 0)
                                  ? fullSysInfo.Memory.Modules.map((m) => `${m.DeviceLocator} (${m.CapacityGB} GB, ${m.Speed}, ${m.Manufacturer})`).join(' • ')
                                  : 'System RAM'}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Cards: Memory Usage LED + Physical Memory + Commit Charge + Kernel Memory */}
                        <div className="sysinfo-hud-row">
                          <div className="sysinfo-led-box">
                            <span className="sysinfo-meter-card-title">Memory Usage</span>
                            <div className="sysinfo-led-stack">
                              {Array.from({ length: 14 }).map((_, i) => {
                                const memPct = fullSysInfo?.Memory?.UsagePercent || 0
                                const threshold = (i + 1) * (100 / 14)
                                const isLit = memPct >= threshold - 3
                                return <div key={i} className={`sysinfo-led-bar ${isLit ? 'lit' : ''}`} />
                              })}
                            </div>
                            <span className="sysinfo-led-val">{fullSysInfo?.Memory?.UsagePercent || 0}%</span>
                          </div>

                          <div className="sysinfo-meter-card" style={{ flex: 1 }}>
                            <span className="sysinfo-meter-card-title">{t('sysinfo.physicalMemory') || 'Physical Memory'}</span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '12px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.total') || 'Total'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.TotalGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.available') || 'Available'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.AvailableGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.systemCache') || 'System Cache'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.SystemCacheGB || 0} GB</span>
                              </div>
                            </div>
                          </div>

                          <div className="sysinfo-meter-card" style={{ flex: 1 }}>
                            <span className="sysinfo-meter-card-title">{t('sysinfo.commitCharge') || 'Commit Charge'}</span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '12px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>Total</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.CommitTotalGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.limit') || 'Limit'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.CommitLimitGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.peak') || 'Peak'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.CommitPeakGB || 0} GB</span>
                              </div>
                            </div>
                          </div>

                          <div className="sysinfo-meter-card" style={{ flex: 1 }}>
                            <span className="sysinfo-meter-card-title">{t('sysinfo.kernelMemory') || 'Kernel Memory'}</span>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '12px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>Total</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.KernelTotalGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.paged') || 'Paged'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.KernelPagedGB || 0} GB</span>
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: '#94a3b8' }}>{t('sysinfo.nonpaged') || 'Nonpaged'}</span>
                                <span style={{ color: '#fff' }}>{fullSysInfo?.Memory?.KernelNonpagedGB || 0} GB</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 5: DISPLAY */}
                    {sysinfoTab === 'display' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Tv size={15} />
                              <span>{t('sysinfo.videoAdapter') || 'Video Adapter'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.Name || 'Graphics Adapter'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.videoProcessor') || 'Video Processor'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.VideoProcessor || 'Graphics Adapter'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.Manufacturer || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.videoArchitecture') || 'Video Architecture'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.VideoArchitecture || 'VGA'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.dacType') || 'DAC Type'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.DACType || 'Integrated RAMDAC'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.memorySize') || 'Memory Size'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.MemorySize || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.memoryType') || 'Memory Type'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.MemoryType || 'Unknown'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.videoMode') || 'Video Mode'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.VideoMode || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.currentRefreshRate') || 'Current Refresh Rate'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.RefreshRate || '60 Hz'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.driverVersion') || 'Driver Version'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.DriverVersion || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.driverDate') || 'Driver Date'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.DriverDate || 'N/A'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Monitor size={15} />
                              <span>{t('sysinfo.monitor') || 'Monitor'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.monitorName') || 'Monitor Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.MonitorName || 'Generic Monitor'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.resolution') || 'Resolution'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.MonitorResolution || 'N/A'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.refreshRate') || 'Refresh Rate'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.Display?.MonitorRefresh || '60 Hz'}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 6: DRIVES */}
                    {sysinfoTab === 'drives' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <HardDrive size={15} />
                              <span>{t('sysinfo.diskDrives') || 'Disk Drives'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          {fullSysInfo?.Drives?.PhysicalDisks?.map((disk, idx) => (
                            <div key={idx} className="sysinfo-kv-table" style={{ marginBottom: '10px' }}>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                                <div className="sysinfo-kv-val">{disk.Name || 'Physical Disk'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.mediaType') || 'Media Type'}</div>
                                <div className="sysinfo-kv-val">{disk.MediaType || 'Fixed hard disk media'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.capability') || 'Capability'}</div>
                                <div className="sysinfo-kv-val">{disk.CapabilityGB ? `${disk.CapabilityGB}.0 GB` : 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.interfaceType') || 'Interface Type'}</div>
                                <div className="sysinfo-kv-val">{disk.InterfaceType || 'SCSI'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.partitions') || 'Partitions'}</div>
                                <div className="sysinfo-kv-val">{disk.Partitions ?? 1}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.totalCylinders') || 'Total Cylinders'}</div>
                                <div className="sysinfo-kv-val">{disk.TotalCylinders ?? 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.totalHeads') || 'Total Heads'}</div>
                                <div className="sysinfo-kv-val">{disk.TotalHeads ?? 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.totalSectors') || 'Total Sectors'}</div>
                                <div className="sysinfo-kv-val">{disk.TotalSectors ?? 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.totalTracks') || 'Total Tracks'}</div>
                                <div className="sysinfo-kv-val">{disk.TotalTracks ?? 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.tracksPerCylinder') || 'Tracks Per Cylinder'}</div>
                                <div className="sysinfo-kv-val">{disk.TracksPerCylinder ?? 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.bytesPerSector') || 'Bytes Per Sector'}</div>
                                <div className="sysinfo-kv-val">{disk.BytesPerSector ?? 512}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.sectorsPerTrack') || 'Sectors Per Track'}</div>
                                <div className="sysinfo-kv-val">{disk.SectorsPerTrack ?? 'N/A'}</div>
                              </div>
                            </div>
                          )) || (
                            <div className="sysinfo-kv-table">
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                                <div className="sysinfo-kv-val">System Disk</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.mediaType') || 'Media Type'}</div>
                                <div className="sysinfo-kv-val">Fixed hard disk media</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.capability') || 'Capability'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.interfaceType') || 'Interface Type'}</div>
                                <div className="sysinfo-kv-val">SCSI</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.partitions') || 'Partitions'}</div>
                                <div className="sysinfo-kv-val">1</div>
                              </div>
                            </div>
                          )}
                        </div>

                        {fullSysInfo?.Drives?.LogicalVolumes && fullSysInfo.Drives.LogicalVolumes.length > 0 && (
                          <div className="sysinfo-section">
                            <div className="sysinfo-section-header">
                              <div className="sysinfo-section-title">
                                <HardDrive size={15} />
                                <span>{t('sysinfo.logicalVolumes') || 'Logical Volumes'}</span>
                              </div>
                              <div className="sysinfo-section-line" />
                            </div>
                            <table className="sysinfo-volumes-table">
                              <thead>
                                <tr>
                                  <th>Drive</th>
                                  <th>Volume</th>
                                  <th>Total</th>
                                  <th>Free</th>
                                  <th>Used</th>
                                  <th>Usage</th>
                                </tr>
                              </thead>
                              <tbody>
                                {fullSysInfo.Drives.LogicalVolumes.map((vol, vIdx) => (
                                  <tr key={vIdx}>
                                    <td><strong>{vol.Drive}</strong></td>
                                    <td>{vol.VolumeName || 'Local Disk'}</td>
                                    <td>{vol.TotalGB} GB</td>
                                    <td>{vol.FreeGB} GB</td>
                                    <td>{vol.UsedGB} GB</td>
                                    <td>
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <div className="sysinfo-vol-bar-track">
                                          <div className="sysinfo-vol-bar-fill" style={{ width: `${Math.min(100, vol.UsagePercent || 0)}%` }} />
                                        </div>
                                        <span style={{ fontSize: '11px', color: '#94a3b8' }}>{vol.UsagePercent}%</span>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 7: NETWORK */}
                    {sysinfoTab === 'network' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Wifi size={15} />
                              <span>{t('sysinfo.ethernet') || 'Ethernet'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          {fullSysInfo?.Network?.Ethernet?.map((eth, idx) => (
                            <div key={idx} className="sysinfo-kv-table" style={{ marginBottom: '8px' }}>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.productName') || 'Product Name'}</div>
                                <div className="sysinfo-kv-val">{eth.ProductName || 'Ethernet Adapter'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.serviceName') || 'Service Name'}</div>
                                <div className="sysinfo-kv-val">{eth.ServiceName || 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">{eth.Manufacturer || 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.macAddress') || 'MAC Address'}</div>
                                <div className="sysinfo-kv-val">{eth.MACAddress || 'N/A'}</div>
                              </div>
                            </div>
                          )) || (
                            <div className="sysinfo-kv-table">
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.productName') || 'Product Name'}</div>
                                <div className="sysinfo-kv-val">Ethernet Adapter</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.serviceName') || 'Service Name'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.macAddress') || 'MAC Address'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Wifi size={15} />
                              <span>{t('sysinfo.wifi') || 'Wi-Fi'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          {fullSysInfo?.Network?.WiFi?.map((wifi, idx) => (
                            <div key={idx} className="sysinfo-kv-table" style={{ marginBottom: '8px' }}>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.productName') || 'Product Name'}</div>
                                <div className="sysinfo-kv-val">{wifi.ProductName || 'Wi-Fi Adapter'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.serviceName') || 'Service Name'}</div>
                                <div className="sysinfo-kv-val">{wifi.ServiceName || 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">{wifi.Manufacturer || 'N/A'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.macAddress') || 'MAC Address'}</div>
                                <div className="sysinfo-kv-val">{wifi.MACAddress || 'N/A'}</div>
                              </div>
                            </div>
                          )) || (
                            <div className="sysinfo-kv-table">
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.productName') || 'Product Name'}</div>
                                <div className="sysinfo-kv-val">Wi-Fi Adapter</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.serviceName') || 'Service Name'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.macAddress') || 'MAC Address'}</div>
                                <div className="sysinfo-kv-val">N/A</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* TAB 8: OTHER DEVICES */}
                    {sysinfoTab === 'other' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <Volume2 size={15} />
                              <span>{t('sysinfo.soundDevices') || 'Sound Devices'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          {fullSysInfo?.OtherDevices?.Audio?.map((aud, idx) => (
                            <div key={idx} className="sysinfo-kv-table" style={{ marginBottom: '8px' }}>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                                <div className="sysinfo-kv-val">{aud.Name}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">{aud.Manufacturer || '(Generic)'}</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.status') || 'Status'}</div>
                                <div className="sysinfo-kv-val" style={{ color: '#4ade80' }}>{aud.Status || 'OK'}</div>
                              </div>
                            </div>
                          )) || (
                            <div className="sysinfo-kv-table">
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                                <div className="sysinfo-kv-val">USB Audio Device</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                                <div className="sysinfo-kv-val">(Generic USB Audio)</div>
                              </div>
                              <div className="sysinfo-kv-row">
                                <div className="sysinfo-kv-key">{t('sysinfo.status') || 'Status'}</div>
                                <div className="sysinfo-kv-val" style={{ color: '#4ade80' }}>OK</div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <MousePointer size={15} />
                              <span>{t('sysinfo.mouse') || 'Mouse'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OtherDevices?.Mice?.[0]?.Name || 'USB Input Device'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.manufacturer') || 'Manufacturer'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OtherDevices?.Mice?.[0]?.Manufacturer || '(Standard system devices)'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.status') || 'Status'}</div>
                              <div className="sysinfo-kv-val" style={{ color: '#4ade80' }}>{fullSysInfo?.OtherDevices?.Mice?.[0]?.Status || 'OK'}</div>
                            </div>
                          </div>
                        </div>

                        <div className="sysinfo-section">
                          <div className="sysinfo-section-header">
                            <div className="sysinfo-section-title">
                              <SlidersHorizontal size={15} />
                              <span>{t('sysinfo.keyboard') || 'Keyboard'}</span>
                            </div>
                            <div className="sysinfo-section-line" />
                          </div>
                          <div className="sysinfo-kv-table">
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.name') || 'Name'}</div>
                              <div className="sysinfo-kv-val">{fullSysInfo?.OtherDevices?.Keyboards?.[0]?.Name || 'Enhanced (101- or 102-key)'}</div>
                            </div>
                            <div className="sysinfo-kv-row">
                              <div className="sysinfo-kv-key">{t('sysinfo.status') || 'Status'}</div>
                              <div className="sysinfo-kv-val" style={{ color: '#4ade80' }}>{fullSysInfo?.OtherDevices?.Keyboards?.[0]?.Status || 'OK'}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Bottom Sticky Action Bar */}
              <div className="sysinfo-bottom-bar">
                <div className="sysinfo-bottom-left">
                  {sysInfoExportMessage && (
                    <span className="sysinfo-export-badge">
                      <CheckCircle2 size={13} style={{ color: 'var(--green-accent)' }} />
                      {sysInfoExportMessage}
                    </span>
                  )}
                </div>
                <div className="sysinfo-bottom-actions">
                  <button
                    type="button"
                    className="cta-button-secondary sysinfo-btn"
                    onClick={() => void loadFullSystemInfo(true)}
                    disabled={isSysInfoLoading}
                  >
                    <RotateCw size={13} className={isSysInfoLoading ? 'spin-icon' : ''} />
                    <span>{t('sysinfo.refresh')}</span>
                  </button>

                  <button
                    type="button"
                    className="cta-button-glowing sysinfo-btn"
                    onClick={() => void handleExportSysInfo()}
                    disabled={sysInfoExporting || isSysInfoLoading}
                  >
                    <Download size={13} />
                    <span>{t('sysinfo.export')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Notifications Drawer */}
      {showNotificationsDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowNotificationsDrawer(false)} />
          <div className="drawer-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: '#fff' }}>{t('notif.title') || 'Notifications'}</span>
              <button className="modal-close-btn" onClick={() => setShowNotificationsDrawer(false)} type="button">
                <X size={16} />
              </button>
            </div>
            <div
              className="scan-info-banner"
              style={{
                cursor: 'pointer',
                transition: 'all 0.18s ease',
                border: '1px solid rgba(52, 211, 153, 0.25)',
                background: 'rgba(13, 27, 46, 0.7)'
              }}
              role="button"
              tabIndex={0}
              onClick={() => {
                setShowNotificationsDrawer(false)
                setScreen('home')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setShowNotificationsDrawer(false)
                  setScreen('home')
                }
              }}
              title="Click to view System Protection Overview & Scan"
            >
              <ShieldCheck size={16} style={{ color: '#34d399', flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <strong style={{ color: '#f8fafc' }}>{t('notif.systemProtected') || 'System Protected'}</strong>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                  {t('notif.systemProtectedSub')}
                </div>
              </div>
              <ChevronRight size={14} style={{ color: '#34d399', opacity: 0.85, flexShrink: 0 }} />
            </div>

            {/* Hardware / Device Errors Notification */}
            {toolsOverview && (toolsOverview.deviceErrorsCount > 0 || toolsOverview.invalidDataCount > 0) && (
              <div
                className="scan-info-banner"
                style={{
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  border: '1px solid rgba(239, 68, 68, 0.3)',
                  background: 'rgba(239, 68, 68, 0.08)'
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setShowNotificationsDrawer(false)
                  setScreen('tools')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setShowNotificationsDrawer(false)
                    setScreen('tools')
                  }
                }}
                title="Click to diagnose and resolve device errors with Hotfix tools"
              >
                <AlertTriangle size={16} style={{ color: '#ef4444', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <strong style={{ color: '#f8fafc' }}>
                    {toolsOverview.deviceErrorsCount > 0
                      ? `${toolsOverview.deviceErrorsCount} Hardware Issues Detected`
                      : `${toolsOverview.invalidDataCount} Disconnected Devices Detected`}
                  </strong>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                    {t('notif.launchTools')}
                  </div>
                </div>
                <ChevronRight size={14} style={{ color: '#ef4444', opacity: 0.85, flexShrink: 0 }} />
              </div>
            )}

            {/* Business Model / Promo Notification */}
            {!licenseState.isPro && !dismissedNotifKeys.includes('promo') && (
              <div
                className="scan-info-banner"
                style={{
                  background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12) 0%, rgba(13, 24, 43, 0.9) 100%)',
                  borderColor: 'rgba(245, 158, 11, 0.35)',
                  cursor: 'pointer',
                  position: 'relative'
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setShowNotificationsDrawer(false)
                  setShowMarketingModal(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setShowNotificationsDrawer(false)
                    setShowMarketingModal(true)
                  }
                }}
                title="Click to upgrade to PRO Edition"
              >
                <Crown size={16} style={{ color: '#fbbf24', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <strong style={{ color: '#fbbf24' }}>{t('market.tag') || 'PRO Special Deal: 70% OFF'}</strong>
                  <div style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '2px' }}>
                    Unlock 1-Click Update All, 10x VIP Speed &amp; Auto-Restore Checkpoints.
                  </div>
                </div>
                <ChevronRight size={14} style={{ color: '#fbbf24', opacity: 0.85, flexShrink: 0, marginRight: '4px' }} />
                <button
                  type="button"
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '2px',
                    marginLeft: '4px'
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                    setDismissedNotifKeys((prev) => [...prev, 'promo'])
                  }}
                  title="Dismiss notification"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {upgrades.length > 0 ? (
              <div
                className="scan-info-banner"
                style={{
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  border: '1px solid rgba(0, 242, 254, 0.25)',
                  background: 'rgba(13, 27, 46, 0.7)'
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setShowNotificationsDrawer(false)
                  setScreen('results')
                  setFilter('all')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setShowNotificationsDrawer(false)
                    setScreen('results')
                    setFilter('all')
                  }
                }}
                title="Click to view and install available updates"
              >
                <Package size={16} style={{ color: 'var(--cyan-primary)', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <strong style={{ color: '#f8fafc' }}>{upgrades.length} Updates Waiting</strong>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                    {counts.apps} Apps, {counts.windows} Windows, {counts.drivers} Drivers ready to install.
                  </div>
                </div>
                <ChevronRight size={14} style={{ color: 'var(--cyan-primary)', opacity: 0.85, flexShrink: 0 }} />
              </div>
            ) : (
              <div
                className="scan-info-banner"
                style={{
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                  border: '1px solid rgba(16, 185, 129, 0.2)',
                  background: 'rgba(13, 27, 46, 0.5)'
                }}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setShowNotificationsDrawer(false)
                  setScreen('home')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setShowNotificationsDrawer(false)
                    setScreen('home')
                  }
                }}
                title="Click to return to Overview"
              >
                <CheckCircle2 size={16} style={{ color: '#10b981', flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <strong style={{ color: '#f8fafc' }}>{t('notif.allUpToDate') || 'All Systems Up to Date'}</strong>
                  <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                    {t('notif.zeroPending')}
                  </div>
                </div>
                <ChevronRight size={14} style={{ color: '#10b981', opacity: 0.85, flexShrink: 0 }} />
              </div>
            )}
          </div>
        </>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div className="modal-overlay" onClick={() => setShowHelpModal(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" type="button" onClick={() => setShowHelpModal(false)}>
              <X size={16} />
            </button>
            <div className="panel-card-title">
              <CircleHelp size={22} />
              <span>{brandConfig.appName} {t('help.userGuide') || 'User Guide'}</span>
            </div>
            <p style={{ color: '#94a3b8', lineHeight: 1.6 }}>
              <strong>{t('help.zeroMockGuarantee') || 'Zero Mock Data Guarantee:'}</strong> {t('help.zeroMockDesc') || 'All scan queries execute live against Microsoft Windows Update Agent and native system package repository.'}
            </p>
            <p style={{ color: '#94a3b8', lineHeight: 1.6 }}>
              <strong>{t('help.readOnlyInspection') || 'Read-Only Inspection:'}</strong> {t('help.readOnlyDesc') || 'Running a scan never modifies system state or downloads files without your explicit consent.'}
            </p>
            <div className="modal-copyright-bar">
              <span className="modal-copyright-text">Design and Develop by <strong>Love Malhotra</strong></span>
              <span className="modal-copyright-sub">© 2026 Love Malhotra. All rights reserved.</span>
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
              <button
                className="action-btn-secondary"
                type="button"
                style={{ padding: '8px 14px', fontSize: '13px' }}
                onClick={() => {
                  if (window.updatePilot?.openAppUrl) {
                    void window.updatePilot.openAppUrl('help')
                  } else if (window.updatePilot?.openExternal) {
                    void window.updatePilot.openExternal(brandConfig.helpUrl)
                  } else {
                    window.open(brandConfig.helpUrl, '_blank')
                  }
                }}
              >
                <Globe size={14} />
                <span>{t('options.help') || 'Help'}</span>
              </button>
              <button className="cta-button-glowing" style={{ flex: 1 }} type="button" onClick={() => setShowHelpModal(false)}>
                <span>{t('common.gotIt') || 'Got it'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Catalog Server Config & Permissions Modal */}
      {showLiveCatalogModal && (
        <div className="modal-overlay" onClick={() => setShowLiveCatalogModal(false)}>
          <div className="about-modal-dialog live-catalog-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" type="button" onClick={() => setShowLiveCatalogModal(false)}>
              <X size={16} />
            </button>
            <div className="about-modal-header" style={{ marginBottom: '12px' }}>
              <div className="about-logo-wrapper">
                <Database size={26} style={{ color: '#2dd4bf' }} />
              </div>
              <div className="about-title-block">
                <h2 className="about-app-title" style={{ fontSize: '16px' }}>Live Server Catalog Database</h2>
                <span className="about-app-badge">
                  {catalogStats?.liveStatus?.online ? 'Server Online' : 'Local Mirror Active'}
                </span>
              </div>
            </div>

            <div className="live-catalog-form">
              <div className="setting-row" style={{ padding: '6px 0' }}>
                <div className="setting-info">
                  <span className="setting-label">Enable Live Server Database</span>
                  <span className="setting-sub">Read/Write catalog directly from remote live server</span>
                </div>
                <div
                  className={`toggle-switch ${settings.liveCatalog?.enabled !== false ? 'active' : ''}`}
                  onClick={() => void persistSettings({
                    ...settings,
                    liveCatalog: {
                      enabled: settings.liveCatalog?.enabled === false,
                      apiUrl: settings.liveCatalog?.apiUrl || defaultSettings.liveCatalog!.apiUrl,
                      readKey: settings.liveCatalog?.readKey || 'up-live-read-v1',
                      writeKey: settings.liveCatalog?.writeKey || 'up-live-write-v1',
                      permissions: settings.liveCatalog?.permissions || { read: true, write: true },
                    },
                  })}
                >
                  <div className="toggle-knob" />
                </div>
              </div>

              <div className="driver-setting-group" style={{ marginTop: '6px', marginBottom: '8px' }}>
                <label className="driver-setting-label">Live Database API Endpoint</label>
                <input
                  type="text"
                  className="text-input-field"
                  value={settings.liveCatalog?.apiUrl || ''}
                  placeholder="http://127.0.0.1:4780/v1/catalog"
                  onChange={(e) => setSettings({
                    ...settings,
                    liveCatalog: {
                      enabled: settings.liveCatalog?.enabled !== false,
                      apiUrl: e.target.value,
                      readKey: settings.liveCatalog?.readKey || 'up-live-read-v1',
                      writeKey: settings.liveCatalog?.writeKey || 'up-live-write-v1',
                      permissions: settings.liveCatalog?.permissions || { read: true, write: true },
                    },
                  })}
                  onBlur={() => void persistSettings(settings)}
                />
              </div>

              <div className="live-catalog-perms-row">
                <div
                  className="settings-checkbox-item"
                  onClick={() => void persistSettings({
                    ...settings,
                    liveCatalog: {
                      enabled: settings.liveCatalog?.enabled !== false,
                      apiUrl: settings.liveCatalog?.apiUrl || defaultSettings.liveCatalog!.apiUrl,
                      readKey: settings.liveCatalog?.readKey || 'up-live-read-v1',
                      writeKey: settings.liveCatalog?.writeKey || 'up-live-write-v1',
                      permissions: {
                        read: !(settings.liveCatalog?.permissions?.read !== false),
                        write: settings.liveCatalog?.permissions?.write !== false,
                      },
                    },
                  })}
                >
                  <button
                    type="button"
                    className={`custom-checkbox ${settings.liveCatalog?.permissions?.read !== false ? 'checked' : ''}`}
                  >
                    {settings.liveCatalog?.permissions?.read !== false && <Check size={12} strokeWidth={3} />}
                  </button>
                  <span>Read Permission (Fetch Catalog)</span>
                </div>

                <div
                  className="settings-checkbox-item"
                  onClick={() => void persistSettings({
                    ...settings,
                    liveCatalog: {
                      enabled: settings.liveCatalog?.enabled !== false,
                      apiUrl: settings.liveCatalog?.apiUrl || defaultSettings.liveCatalog!.apiUrl,
                      readKey: settings.liveCatalog?.readKey || 'up-live-read-v1',
                      writeKey: settings.liveCatalog?.writeKey || 'up-live-write-v1',
                      permissions: {
                        read: settings.liveCatalog?.permissions?.read !== false,
                        write: !(settings.liveCatalog?.permissions?.write !== false),
                      },
                    },
                  })}
                >
                  <button
                    type="button"
                    className={`custom-checkbox ${settings.liveCatalog?.permissions?.write !== false ? 'checked' : ''}`}
                  >
                    {settings.liveCatalog?.permissions?.write !== false && <Check size={12} strokeWidth={3} />}
                  </button>
                  <span>Write Permission (Add New Entries)</span>
                </div>
              </div>

              {catalogStats?.liveStatus && (
                <div className="live-catalog-status-box">
                  <div>Endpoint: <strong>{catalogStats.liveStatus.endpoint}</strong></div>
                  <div>
                    Status: <strong>{catalogStats.liveStatus.online ? 'Connected' : 'Offline Fallback'}</strong>
                    {' • '}Pending Upload Queue: <strong>{catalogStats.pendingQueueCount || 0}</strong>
                  </div>
                  {catalogStats.liveStatus.lastError && (
                    <div style={{ color: '#fda4af' }}>Note: {catalogStats.liveStatus.lastError}</div>
                  )}
                </div>
              )}
            </div>

            <div className="about-modal-footer" style={{ marginTop: '14px' }}>
              <button
                className="cta-button-secondary"
                type="button"
                disabled={syncingLiveCatalog}
                onClick={async () => {
                  setSyncingLiveCatalog(true)
                  try {
                    await persistSettings(settings)
                    const res = await window.updatePilot?.syncLiveCatalog()
                    if (res?.stats) setCatalogStats(res.stats)
                  } finally {
                    setSyncingLiveCatalog(false)
                  }
                }}
              >
                <RotateCw size={14} className={syncingLiveCatalog ? 'rotating-icon' : ''} />
                <span>{syncingLiveCatalog ? 'Syncing...' : 'Sync & Test Live DB'}</span>
              </button>
              <button
                className="cta-button-glowing"
                type="button"
                onClick={() => setShowLiveCatalogModal(false)}
              >
                <span>{t('common.close') || 'Close'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* About Us Modal */}
      {showAboutModal && (
        <div className="modal-overlay" onClick={() => setShowAboutModal(false)}>
          <div className="about-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" type="button" onClick={() => setShowAboutModal(false)}>
              <X size={16} />
            </button>
            <div className="about-modal-header">
              <div className="about-logo-wrapper">
                <UpdatePilotLogo size={36} />
              </div>
              <div className="about-title-block">
                <h2 className="about-app-title">{brandConfig.appName}</h2>
                <span className="about-app-badge">v{appVersion} (64-bit)</span>
              </div>
            </div>

            <p className="about-app-desc">
              {brandConfig.description}
            </p>

            <div className="about-info-table">
              <div className="about-info-row">
                <span className="about-info-label">{t('about.concept') || 'Concept & Architecture:'}</span>
                <span className="about-info-val highlight">{brandConfig.companyName}</span>
              </div>
              <div className="about-info-row">
                <span className="about-info-label">{t('about.design') || 'UI/UX Design:'}</span>
                <span className="about-info-val highlight">{brandConfig.companyName}</span>
              </div>
              <div className="about-info-row">
                <span className="about-info-label">{t('about.platform') || 'System Platform:'}</span>
                <span className="about-info-val">Windows 11 (System Ready)</span>
              </div>
            </div>

            <div className="about-modal-footer">
              <span className="about-copyright">{brandConfig.copyright}</span>
              <button
                className="cta-button-glowing"
                type="button"
                onClick={() => setShowAboutModal(false)}
              >
                <span>{t('common.close') || 'Close'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Software Update Modal */}
      {showUpdateModal && (
        <div className="modal-overlay" onClick={() => setShowUpdateModal(false)}>
          <div className="modal-dialog update-check-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" type="button" onClick={() => setShowUpdateModal(false)}>
              <X size={16} />
            </button>

            <div className="panel-card-title">
              <Sparkles size={22} />
              <span>{brandConfig.appName} Software Update</span>
            </div>

            <div className="update-status-body">
              <div className="update-version-card">
                <span className="update-version-label">{t('appUpdate.currentlyInstalled') || 'Currently Installed:'}</span>
                <span className="update-version-number">v{appVersion}</span>
              </div>

              {appCheckingUpdate ? (
                <div className="update-checking-state">
                  <RotateCcw size={28} className="animate-spin text-cyan" />
                  <span>{t('appUpdate.checking') || 'Checking online servers for the latest release...'}</span>
                </div>
              ) : appUpdateError ? (
                <div className="update-error-state">
                  <div className="update-badge-error">
                    <AlertTriangle size={18} />
                    <span>{t('appUpdate.unable') || 'Unable to Check for Updates'}</span>
                  </div>
                  <p className="update-error-desc">
                    {appUpdateError.includes('ECONNRESET') || appUpdateError.includes('fetch') || appUpdateError.includes('remote method') || appUpdateError.includes('network')
                      ? 'Could not connect to update server. Please check your internet connection and try again.'
                      : appUpdateError}
                  </p>
                </div>
              ) : appUpdateInfo?.updateAvailable ? (
                <div className="update-available-state">
                  <div className="update-badge-success">
                    <Sparkles size={16} />
                    <span>New Version Available: v{appUpdateInfo.latestVersion}</span>
                  </div>
                  <p style={{ color: '#94a3b8', fontSize: '13px', margin: '8px 0' }}>
                    A new version of {brandConfig.appName} is ready to download and install.
                  </p>
                  {appDownloadProgress && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%', margin: '8px 0' }}>
                      <div className="progress-bar-track">
                        <div className="progress-bar-fill" style={{ width: `${appDownloadProgress.percent}%` }} />
                      </div>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                        Downloaded {appDownloadProgress.percent}% ({(appDownloadProgress.transferred / 1024 / 1024).toFixed(1)} MB / {(appDownloadProgress.total / 1024 / 1024).toFixed(1)} MB)
                      </span>
                    </div>
                  )}
                  <button
                    className="update-action-btn primary"
                    type="button"
                    onClick={downloadAndInstallAppUpdate}
                    disabled={appDownloading || appInstalling}
                    style={{ marginTop: '8px', alignSelf: 'flex-start' }}
                  >
                    <Download size={15} />
                    <span>{appInstalling ? 'Installing...' : appDownloading ? 'Downloading...' : `Download & Install v${appUpdateInfo.latestVersion}`}</span>
                  </button>
                </div>
              ) : (
                <div className="update-latest-state">
                  <div className="update-badge-latest">
                    <Check size={18} />
                    <span>You are using the latest version of {brandConfig.appName}!</span>
                  </div>
                  <p style={{ color: '#94a3b8', fontSize: '12.5px', marginTop: '6px' }}>
                    Your application is up to date with the latest features, security definitions, and driver database.
                  </p>
                </div>
              )}
            </div>

            <div className="update-modal-actions">
              <button
                className="update-action-btn secondary"
                type="button"
                onClick={() => void checkForAppUpdates()}
                disabled={appCheckingUpdate}
              >
                <RotateCcw size={14} className={appCheckingUpdate ? 'animate-spin' : ''} />
                <span>{t('appUpdate.checkAgain') || 'Check Again'}</span>
              </button>
              <button
                className="update-action-btn primary"
                type="button"
                onClick={() => setShowUpdateModal(false)}
              >
                <span>{t('appUpdate.done') || 'Done'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Driver Backup Selection Modal (Device Manager Drivers) */}
      {showDriverModal && (
        <div
          className="modal-overlay"
          onClick={() => !driverBackupInProgress && setShowDriverModal(false)}
        >
          <div className="driver-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close-btn"
              type="button"
              onClick={() => !driverBackupInProgress && setShowDriverModal(false)}
              title="Close"
              disabled={driverBackupInProgress}
            >
              <X size={16} />
            </button>

            <div className="driver-modal-header">
              <div className="driver-modal-title-group">
                <div className="driver-modal-title">
                  <HardDrive size={18} style={{ color: 'var(--cyan-primary)' }} />
                  <span>{t('backup.selectDriversTitle') || 'Select Drivers to Backup'}</span>
                </div>
                <span className="driver-modal-subtitle">
                  Choose the hardware device drivers from Device Manager to include in this backup repository.
                </span>
              </div>
            </div>

            <div className="driver-modal-toolbar">
              <div className="driver-search-box">
                <Search size={14} style={{ color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search devices by name, manufacturer, or class..."
                  value={driverSearchQuery}
                  onChange={(e) => setDriverSearchQuery(e.target.value)}
                  disabled={driverBackupInProgress}
                />
              </div>

              <div className="driver-modal-select-stats">
                <span>
                  <strong>{selectedDriverInfs.length}</strong> of {deviceDrivers.length} selected
                </span>
              </div>
            </div>

            <div className="driver-table-container">
              <div className="driver-table-header">
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    className="driver-table-checkbox"
                    checked={filteredDrivers.length > 0 && selectedDriverInfs.length === filteredDrivers.length}
                    onChange={toggleSelectAllDrivers}
                    disabled={driverBackupInProgress || deviceDriversLoading || filteredDrivers.length === 0}
                    title={selectedDriverInfs.length === filteredDrivers.length ? 'Deselect All' : 'Select All'}
                  />
                </div>
                <div>{t('backup.colDeviceCategory') || 'Device Name & Category'}</div>
                <div>{t('backup.colManufacturer') || 'Manufacturer'}</div>
                <div style={{ textAlign: 'right' }}>{t('backup.colDriverVersion') || 'Driver Version'}</div>
              </div>

              <div className="driver-table-body">
                {deviceDriversLoading ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <RotateCw size={24} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />
                    <span style={{ fontSize: '12px' }}>{t('backup.queryingDrivers') || 'Querying Device Manager and Windows Driver Store...'}</span>
                  </div>
                ) : filteredDrivers.length === 0 ? (
                  <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                    {t('backup.noMatchingDrivers') || 'No matching device drivers found.'}
                  </div>
                ) : (
                  filteredDrivers.map((driver) => {
                    const isSelected = selectedDriverInfs.includes(driver.infName)
                    return (
                      <div
                        key={driver.id || driver.infName}
                        className={`driver-table-row ${isSelected ? 'selected' : ''}`}
                        onClick={() => !driverBackupInProgress && toggleDriverSelection(driver.infName)}
                      >
                        <div onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            className="driver-table-checkbox"
                            checked={isSelected}
                            onChange={() => !driverBackupInProgress && toggleDriverSelection(driver.infName)}
                            disabled={driverBackupInProgress}
                          />
                        </div>

                        <div className="driver-col-device">
                          <div className="driver-device-icon">
                            {getDriverIcon(driver.className)}
                          </div>
                          <div className="driver-device-details">
                            <span className="driver-device-name" title={driver.deviceName}>
                              {driver.deviceName}
                            </span>
                            <span className="driver-device-class-tag">
                              {driver.className} • {driver.originalName}
                            </span>
                          </div>
                        </div>

                        <div className="driver-col-mfg" title={driver.manufacturer}>
                          {driver.manufacturer}
                        </div>

                        <div className="driver-col-version">
                          <span>{driver.version || 'v1.0.0.0'}</span>
                          <span className="driver-inf-badge">{driver.infName}</span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="driver-modal-footer">
              <div className="driver-modal-footer-info">
                Selected: <strong>{selectedDriverInfs.length} driver package{selectedDriverInfs.length === 1 ? '' : 's'}</strong> ({deviceDrivers.length - selectedDriverInfs.length} excluded)
              </div>

              <div className="driver-modal-footer-actions">
                <button
                  className="cta-button-secondary"
                  type="button"
                  onClick={() => setShowDriverModal(false)}
                  disabled={driverBackupInProgress}
                >
                  Cancel
                </button>

                <button
                  className="cta-button-glowing"
                  type="button"
                  style={{ height: '38px', padding: '0 20px', fontSize: '12px' }}
                  onClick={() => void handleConfirmSelectiveBackup()}
                  disabled={selectedDriverInfs.length === 0 || driverBackupInProgress}
                >
                  {driverBackupInProgress ? (
                    <>
                      <RotateCw size={14} className="spin-icon" />
                      <span>{t('backup.backingUpProgress') || 'Backing Up Drivers...'}</span>
                    </>
                  ) : (
                    <>
                      <HardDrive size={15} />
                      <span>Backup Selected Drivers ({selectedDriverInfs.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Driver Restore Selection Modal (Selective Restore from Backup) */}
      {restoreModalBackup && (
        <div
          className="modal-overlay"
          onClick={() => !driverRestoreInProgress && setRestoreModalBackup(null)}
        >
          <div className="driver-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close-btn"
              type="button"
              onClick={() => !driverRestoreInProgress && setRestoreModalBackup(null)}
              title="Close"
              disabled={driverRestoreInProgress}
            >
              <X size={16} />
            </button>

            <div className="driver-modal-header">
              <div className="driver-modal-title-group">
                <div className="driver-modal-title">
                  <RotateCcw size={18} style={{ color: 'var(--cyan-primary)' }} />
                  <span>Restore Drivers from Backup</span>
                </div>
                <span className="driver-modal-subtitle">
                  Select all or specific driver packages from <strong>{restoreModalBackup.folderName}</strong> to reinstall into your system.
                </span>
              </div>
            </div>

            {restoreSuccessMessage && (
              <div style={{ padding: '10px 16px', background: 'rgba(34, 197, 94, 0.12)', borderBottom: '1px solid rgba(34, 197, 94, 0.3)', display: 'flex', alignItems: 'center', gap: '8px', color: '#4ade80', fontSize: '12px', fontWeight: 600 }}>
                <CheckCircle2 size={15} />
                <span>{restoreSuccessMessage}</span>
              </div>
            )}

            <div className="driver-modal-toolbar">
              <div className="driver-search-box">
                <Search size={14} style={{ color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search packaged drivers by name, manufacturer, or class..."
                  value={restoreSearchQuery}
                  onChange={(e) => setRestoreSearchQuery(e.target.value)}
                  disabled={driverRestoreInProgress}
                />
              </div>

              <div className="driver-modal-select-stats">
                <span>
                  <strong>{selectedRestoreInfs.length}</strong> of {restoreModalDrivers.length} selected
                </span>
              </div>
            </div>

            <div className="driver-table-container">
              <div className="driver-table-header">
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <input
                    type="checkbox"
                    className="driver-table-checkbox"
                    checked={filteredRestoreDrivers.length > 0 && selectedRestoreInfs.length === filteredRestoreDrivers.length}
                    onChange={toggleSelectAllRestoreDrivers}
                    disabled={driverRestoreInProgress || restoreModalLoading || filteredRestoreDrivers.length === 0}
                    title={selectedRestoreInfs.length === filteredRestoreDrivers.length ? 'Deselect All' : 'Select All'}
                  />
                </div>
                <div>{t('backup.colDeviceCategory') || 'Device Name & Category'}</div>
                <div>{t('backup.colManufacturer') || 'Manufacturer'}</div>
                <div style={{ textAlign: 'right' }}>{t('backup.colDriverVersion') || 'Driver Version'}</div>
              </div>

              <div className="driver-table-body">
                {restoreModalLoading ? (
                  <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <RotateCw size={24} className="spin-icon" style={{ color: 'var(--cyan-primary)' }} />
                    <span style={{ fontSize: '12px' }}>Reading packaged drivers from backup repository...</span>
                  </div>
                ) : filteredRestoreDrivers.length === 0 ? (
                  <div style={{ padding: '36px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
                    No matching driver packages found in this backup.
                  </div>
                ) : (
                  filteredRestoreDrivers.map((driver) => {
                    const idKey = driver.relPath || driver.infName
                    const isSelected = selectedRestoreInfs.includes(idKey)
                    return (
                      <div
                        key={idKey}
                        className={`driver-table-row ${isSelected ? 'selected' : ''}`}
                        onClick={() => !driverRestoreInProgress && toggleRestoreSelection(idKey)}
                      >
                        <div onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            className="driver-table-checkbox"
                            checked={isSelected}
                            onChange={() => !driverRestoreInProgress && toggleRestoreSelection(idKey)}
                            disabled={driverRestoreInProgress}
                          />
                        </div>

                        <div className="driver-col-device">
                          <div className="driver-device-icon">
                            {getDriverIcon(driver.className)}
                          </div>
                          <div className="driver-device-details">
                            <span className="driver-device-name" title={driver.deviceName}>
                              {driver.deviceName}
                            </span>
                            <span className="driver-device-class-tag">
                              {driver.className} • {driver.originalName}
                            </span>
                          </div>
                        </div>

                        <div className="driver-col-mfg" title={driver.manufacturer}>
                          {driver.manufacturer}
                        </div>

                        <div className="driver-col-version">
                          <span>{driver.version || 'v1.0.0.0'}</span>
                          <span className="driver-inf-badge">{driver.infName}</span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="driver-modal-footer">
              <div className="driver-modal-footer-info">
                Selected to Restore: <strong>{selectedRestoreInfs.length} driver package{selectedRestoreInfs.length === 1 ? '' : 's'}</strong> ({restoreModalDrivers.length - selectedRestoreInfs.length} excluded)
              </div>

              <div className="driver-modal-footer-actions">
                <button
                  className="cta-button-secondary"
                  type="button"
                  onClick={() => setRestoreModalBackup(null)}
                  disabled={driverRestoreInProgress}
                >
                  Cancel
                </button>

                <button
                  className="cta-button-glowing"
                  type="button"
                  style={{ height: '38px', padding: '0 20px', fontSize: '12px' }}
                  onClick={() => void handleConfirmSelectiveRestore()}
                  disabled={selectedRestoreInfs.length === 0 || driverRestoreInProgress}
                >
                  {driverRestoreInProgress ? (
                    <>
                      <RotateCw size={14} className="spin-icon" />
                      <span>Restoring Drivers...</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw size={15} />
                      <span>Restore Selected Drivers ({selectedRestoreInfs.length})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Row Context Menu for Right Click Actions */}
      {rowContextMenu && (
        <div
          ref={contextMenuRef}
          className="row-context-menu"
          style={{
            top: `${rowContextMenu.y}px`,
            left: `${rowContextMenu.x}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="row-context-menu-header">
            <span className="row-context-menu-title" title={rowContextMenu.item.name}>
              {rowContextMenu.item.name}
            </span>
          </div>
          <div className="row-context-menu-divider" />
          <button
            type="button"
            className="row-context-menu-item"
            onClick={() => {
              toggleOne(rowContextMenu.item.key)
              setRowContextMenu(null)
            }}
          >
            <Check size={14} />
            <span>
              {selectedKeys.includes(rowContextMenu.item.key)
                ? t('results.deselect')
                : t('results.select')}
            </span>
          </button>
          <button
            type="button"
            className="row-context-menu-item"
            onClick={() => {
              setSelectedUpgradeDetail(rowContextMenu.item)
              setRowContextMenu(null)
            }}
          >
            <Info size={14} />
            <span>{t('results.viewDetails') || 'View Details'}</span>
          </button>
          <button
            type="button"
            className="row-context-menu-item"
            onClick={() => {
              void navigator.clipboard.writeText(rowContextMenu.item.name)
              setRowContextMenu(null)
            }}
          >
            <Copy size={14} />
            <span>{t('results.copyName')}</span>
          </button>
          <div className="row-context-menu-divider" />
          <button
            type="button"
            className="row-context-menu-item danger"
            onClick={() => {
              const target = rowContextMenu.item
              setRowContextMenu(null)
              handleIgnoreUpdate(target)
            }}
          >
            <EyeOff size={14} />
            <span>{t('results.ignoreUpdate')}</span>
          </button>
        </div>
      )}

      {/* Offline Driver Updater 3-Step Wizard */}
      <OfflineDriverModal
        isOpen={isOfflineModalOpen}
        onClose={() => setIsOfflineModalOpen(false)}
        language={language}
      />

      {/* Marketing / Promotional PRO Modal */}
      <MarketingModal
        isOpen={showMarketingModal}
        onClose={() => setShowMarketingModal(false)}
        language={language}
        onEnterKey={() => {
          setShowMarketingModal(false)
          setShowLicenseModal(true)
        }}
      />

      {/* License Activation & Key Management Modal */}
      <LicenseActivationModal
        isOpen={showLicenseModal}
        onClose={() => setShowLicenseModal(false)}
        language={language}
        currentLicense={licenseState}
        onLicenseChange={(updated) => setLicenseState(updated)}
        onUpgradePro={() => {
          setShowLicenseModal(false)
          setShowMarketingModal(true)
        }}
      />

      {/* Freemium Batch Update Gate Modal */}
      <BatchUpdateGateModal
        isOpen={showBatchGateModal}
        totalSelected={selectedKeys.length}
        language={language}
        onClose={() => setShowBatchGateModal(false)}
        onUpgradePro={() => {
          setShowBatchGateModal(false)
          setShowMarketingModal(true)
        }}
        onEnterKey={() => {
          setShowBatchGateModal(false)
          setShowLicenseModal(true)
        }}
        onContinueFreeSingle={() => {
          setShowBatchGateModal(false)
        }}
      />

      {/* Item Details HUD Modal */}
      <UpdateDetailModal
        item={selectedUpgradeDetail}
        sizeStr={selectedUpgradeDetail ? getUpgradeSize(selectedUpgradeDetail).sizeStr : undefined}
        language={language}
        onClose={() => setSelectedUpgradeDetail(null)}
        onUpdate={(itemToUpdate) => {
          setSelectedUpgradeDetail(null)
          void executeInstallation([itemToUpdate.key])
        }}
      />
    </div>
  )
}

export default UpdatePilotApp
