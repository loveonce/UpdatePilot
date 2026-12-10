export interface AvailableUpgrade {
  key: string
  id: string
  name: string
  category: 'apps' | 'windows' | 'drivers'
  details: string
  installedVersion: string
  availableVersion: string
  icon?: string
  whqlCertified?: boolean
  source?: string
  publisher?: string
  isGameDriver?: boolean
  isGameReady?: boolean
  isMissingDriver?: boolean
  hardwareId?: string
  deviceDescription?: string
}

export interface ScanCategories {
  apps: boolean
  windows: boolean
  drivers: boolean
  gameDrivers?: boolean
  missingDrivers?: boolean
}

export interface DriverSettings {
  downloadFolder: string
  backupFolder: string
  maxBackupVersions: number
  autoRestorePointBeforeInstall: boolean
  autoDeleteInstalledPackages: boolean
  autoBackupDriverBeforeInstall: boolean
  accelerateDownload: boolean
  whqlCertifiedOnly?: boolean
}

export interface IgnoredItem {
  id: string
  name: string
  version: string
  dateIgnored: string
  type: 'driver' | 'app' | 'windows'
}

export interface ProxySettings {
  mode: 'none' | 'system' | 'custom'
  host: string
  port: string
  username: string
  password: string
}

export interface SchedulerSettings {
  enabled: boolean
  frequency: 'daily' | 'weekly' | 'monthly'
  time: string
  dayOfWeek: number
  dayOfMonth: number
  silentScan: boolean
  notifyOnUpdate: boolean
  autoInstall: boolean
}

export interface LiveCatalogSettings {
  enabled: boolean
  apiUrl: string
  readKey: string
  writeKey: string
  permissions: {
    read: boolean
    write: boolean
  }
}

export interface AppSettings {
  theme: string
  customColor?: string
  reduceMotion: boolean
  scanCategories: ScanCategories
  updateFeedUrl?: string
  minimizeToTray: boolean
  skipUac: boolean
  language: string
  autoScanOnStartup: boolean
  driverSettings: DriverSettings
  ignoredItems: IgnoredItem[]
  proxy: ProxySettings
  scheduler: SchedulerSettings
  liveCatalog?: LiveCatalogSettings
}

export interface AppUpdateInfo {
  updateAvailable: boolean
  currentVersion: string
  latestVersion: string
  releaseDate?: string
  releaseNotes?: string
  downloadUrl?: string
  sha256?: string
  error?: string
}

export interface AppUpdateProgress {
  status: 'downloading' | 'downloaded' | 'error'
  percent: number
  transferred: number
  total: number
  filePath?: string
  error?: string
}

export interface UpgradeScanResult {
  updates: AvailableUpgrade[]
  warnings: string[]
  scannedAt?: string
  scannedCategories?: ScanCategories
  dbSummary?: {
    appsSource: 'local-db' | 'global-server' | 'none'
    driversSource: 'local-db' | 'global-server' | 'none'
    windowsSource: 'local-db' | 'global-server' | 'none'
    learnedDriversAdded: number
    learnedSoftwareAdded: number
    learnedWindowsAdded: number
    liveOnline?: boolean
  }
  error?: string
  cancelled?: boolean
}

export interface CatalogStats {
  schemaVersion: number
  dbFilePath: string
  updatedAt: string
  lastGlobalSyncAt: string | null
  totalDrivers: number
  totalSoftware: number
  totalWindows: number
  learnedDrivers: number
  learnedSoftware: number
  learnedWindows: number
  pendingQueueCount?: number
  liveStatus?: {
    online: boolean
    endpoint: string
    canRead: boolean
    canWrite: boolean
    lastReadAt: string | null
    lastWriteAt: string | null
    lastError: string | null
    remoteTotals?: { drivers?: number; software?: number; windows?: number } | null
    lastWriteAdded?: number
  }
  liveConfig?: LiveCatalogSettings
  recentLearnedDrivers: Array<{
    id: string
    name: string
    vendor: string
    availableVersion: string
    source: string
    lastUpdatedAt: string
  }>
  recentLearnedSoftware: Array<{
    id: string
    name: string
    publisher: string
    availableVersion: string
    lastUpdatedAt: string
  }>
}

export interface SavedScanResult {
  updates: AvailableUpgrade[]
  warnings: string[]
  scannedAt: string
  scannedCategories?: ScanCategories
  installable?: boolean
}

export interface BackupOperationResult {
  success?: boolean
  cancelled?: boolean
  settings?: AppSettings
  lastScan?: SavedScanResult | null
}

export interface ScanProgress {
  stage: 'apps' | 'windows' | 'drivers' | 'gameDrivers' | 'missingDrivers'
  status: 'started' | 'complete'
  count?: number
}

export interface InstalledUpdateResult {
  key: string
  name: string
  category: AvailableUpgrade['category']
  status: 'installed' | 'failed'
  message: string
  rebootRequired: boolean
}

export interface InstallProgress {
  status: 'started' | 'phase' | 'item-started' | 'item-complete' | 'warning' | 'finished'
  total?: number
  completed?: number
  phase?: string
  step?: string
  category?: AvailableUpgrade['category']
  name?: string
  result?: InstalledUpdateResult
  installedCount?: number
  failedCount?: number
  restartRequired?: boolean
  message?: string
  percent?: number
  downloadedBytes?: number
  totalBytes?: number
}

export interface InstallCommandResult {
  results: InstalledUpdateResult[]
  installedCount: number
  downloadedCount?: number
  failedCount: number
  restartRequired: boolean
  cancelled?: boolean
  driverBackupCompleted?: boolean
  driverBackupCount?: number
  restorePointCreated?: boolean
  error?: string
}

export interface ScanToastItem {
  name: string
  details?: string
  availableVersion?: string
  category?: string
}

export interface ScanToastPayload {
  updatesCount: number
  driverCount: number
  sampleDrivers: ScanToastItem[]
  sampleUpdates: ScanToastItem[]
}

export interface SystemSpecs {
  cpu: string
  ram: string
  storage: string
  gpu: string
}

export interface DeviceDriverItem {
  id: string
  infName: string
  deviceName: string
  originalName: string
  manufacturer: string
  className: string
  version: string
  status: string
  isOem: boolean
  relPath?: string
  fullPath?: string
}

export interface DriverBackupItem {
  id: string
  tag: string
  createdAt: string
  totalDrivers: number
  folderName: string
  path: string
}

export interface DriverBackupResult {
  success: boolean
  backupPath: string
  folderName: string
  count: number
  createdAt: string
}

export interface DriverRestoreResult {
  success: boolean
  output: string
}

export interface RestorePointResult {
  success: boolean
  message: string
}

export interface SystemRestorePointItem {
  id: string
  date: string
  description: string
}

export interface AppUrls {
  websiteUrl: string
  helpUrl: string
  updateCheckUrl: string
  updateDownloadUrl: string
}

export interface OverallSystemInfo {
  OperatingSystem: string
  Processor: string
  GraphicsCard: string
  Memory: string
  Monitor: string
  DiskStorage: string
  Audio: string
  Motherboard: string
  Mouse: string
  Keyboard: string
}

export interface OSSystemInfo {
  ComputerName: string
  UserName: string
  Organization: string
  OSName: string
  OSVersion: string
  ProductID: string
  SystemUpTime: string
  IEVersion: string
  DirectXVersion: string
  OpenGLVersion: string
  SystemRoot: string
  Architecture: string
}

export interface ProcessorSystemInfo {
  CPUName: string
  LogicalProcessors: number
  Cores: number
  CodeName: string
  Manufacturer: string
  CurrentClockSpeed: string
  MaxClockSpeed: string
  Voltage: string
  ExternalClock: string
  MotherboardManufacturer: string
  MotherboardProduct: string
  MotherboardVersion: string
  BIOSVendor: string
  BIOSVersion: string
}

export interface MemoryModuleItem {
  Bank: string
  DeviceLocator: string
  CapacityGB: number
  Speed: string
  Manufacturer: string
  PartNumber: string
}

export interface MemorySystemInfo {
  TotalGB: number
  UsedGB: number
  FreeGB: number
  UsagePercent: number
  AvailableGB: number
  SystemCacheGB: number
  CommitTotalGB: number
  CommitLimitGB: number
  CommitPeakGB: number
  KernelTotalGB: number
  KernelPagedGB: number
  KernelNonpagedGB: number
  Modules: MemoryModuleItem[]
}

export interface DisplaySystemInfo {
  Name: string
  VideoProcessor: string
  Manufacturer: string
  VideoArchitecture: string
  DACType: string
  MemorySize: string
  MemoryType: string
  VideoMode: string
  RefreshRate: string
  DriverVersion: string
  DriverDate: string
  MonitorName: string
  MonitorResolution: string
  MonitorRefresh: string
}

export interface PhysicalDiskItem {
  Name: string
  MediaType: string
  CapabilityGB: number
  InterfaceType: string
  Partitions: number
  TotalCylinders: number
  TotalHeads: number
  TotalSectors: number
  TotalTracks: number
  TracksPerCylinder: number
  BytesPerSector: number
  SectorsPerTrack: number
}

export interface LogicalVolumeItem {
  Drive: string
  VolumeName: string
  TotalGB: number
  FreeGB: number
  UsedGB: number
  UsagePercent: number
}

export interface DrivesSystemInfo {
  PhysicalDisks: PhysicalDiskItem[]
  LogicalVolumes: LogicalVolumeItem[]
}

export interface NetworkAdapterItem {
  ProductName: string
  ServiceName: string
  Manufacturer: string
  MACAddress: string
  AdapterType?: string
}

export interface NetworkSystemInfo {
  Ethernet: NetworkAdapterItem[]
  WiFi: NetworkAdapterItem[]
  AllAdapters?: NetworkAdapterItem[]
}

export interface SoundDeviceItem {
  Name: string
  Manufacturer: string
  Status: string
}

export interface MouseDeviceItem {
  Name: string
  Manufacturer?: string
  Status: string
}

export interface KeyboardDeviceItem {
  Name: string
  Status: string
}

export interface OtherDevicesSystemInfo {
  Audio: SoundDeviceItem[]
  Mice: MouseDeviceItem[]
  Keyboards: KeyboardDeviceItem[]
}

export interface FullSystemInfo {
  Overall: OverallSystemInfo
  OS: OSSystemInfo
  Processor: ProcessorSystemInfo
  Memory: MemorySystemInfo
  Display: DisplaySystemInfo
  Drives: DrivesSystemInfo
  Network: NetworkSystemInfo
  OtherDevices: OtherDevicesSystemInfo
}

export interface ToolModuleItem {
  id: string
  name: string
  status: string
  instanceId?: string
}

export interface ToolModuleScanResult {
  success: boolean
  toolKey: string
  title: string
  actionLabel: string
  initialDescription: string
  noteText: string
  findingTemplate: string
  summaryTemplate: string
  statusLabel: string
  fixedStatusLabel: string
  items: ToolModuleItem[]
  error?: string
}

export interface ToolModuleFixResult {
  success: boolean
  toolKey: string
  fixedCount: number
  summaryMessage: string
  fixedStatusLabel: string
  fixedIds: string[]
  error?: string
}

export interface ToolsOverviewData {
  success: boolean
  audioHealthy: boolean
  deviceErrorsCount: number
  deviceErrors: Array<{
    FriendlyName?: string
    InstanceId?: string
    Status?: string
    Problem?: number
    Class?: string
  }>
  invalidDataCount: number
  cleanableDevicesCount?: number
  cleanCacheMB?: number
  cleanCacheCount?: number
  missingDllCount?: number
  incompatibleDriversCount?: number
  audioRunning?: boolean
  networkActive: boolean
  display?: {
    Name?: string
    CurrentHorizontalResolution?: number
    CurrentVerticalResolution?: number
    CurrentRefreshRate?: number
    DriverVersion?: string
  } | null
}

export interface ToolActionResult {
  success: boolean
  message?: string
  details?: any
  cleanedCount?: number
  filePath?: string
  cancelled?: boolean
}

declare global {
  interface Window {
    updatePilot?: {
      getWindowState: () => Promise<{ maximized: boolean }>
      onWindowStateChanged?: (callback: (state: { maximized: boolean }) => void) => () => void
      minimizeWindow: () => Promise<void>
      toggleMaximizeWindow: () => Promise<boolean>
      closeWindow: () => Promise<void>
      getSettings: () => Promise<AppSettings>
      saveSettings: (settings: AppSettings) => Promise<AppSettings>
      getLastScan: () => Promise<SavedScanResult | null>
      exportBackup: () => Promise<BackupOperationResult>
      restoreBackup: () => Promise<BackupOperationResult>
      backupDrivers: (tag?: string, selectedInfs?: string[]) => Promise<DriverBackupResult>
      listDeviceDrivers: () => Promise<DeviceDriverItem[]>
      listDriverBackups: () => Promise<DriverBackupItem[]>
      listBackupDrivers: (backupPath: string) => Promise<DeviceDriverItem[]>
      restoreDriverBackup: (backupPath: string, selectedInfs?: string[]) => Promise<DriverRestoreResult>
      createRestorePoint: (description?: string) => Promise<RestorePointResult>
      listRestorePoints: () => Promise<SystemRestorePointItem[]>
      openRestoreUI: () => Promise<boolean>
      openExternal: (url: string) => Promise<void>
      getAppUrls: () => Promise<AppUrls>
      saveAppUrls: (urls: Partial<AppUrls>) => Promise<AppUrls>
      openAppUrl: (keyOrUrl: 'website' | 'help' | 'check' | 'download' | string) => Promise<{ success: boolean; url: string }>
      openBackupFolder: (targetPath?: string) => Promise<boolean>
      selectDirectory: (defaultPath?: string) => Promise<string | null>
      getSystemSpecs: () => Promise<SystemSpecs>
      onSystemSpecsUpdated?: (callback: (specs: SystemSpecs) => void) => () => void
      getFullSystemInfo: (forceRefresh?: boolean) => Promise<FullSystemInfo>
      exportSystemInfo: () => Promise<{ success: boolean; filePath?: string; cancelled?: boolean; error?: string }>
      getToolsOverview: () => Promise<ToolsOverviewData>
      fixNoSound: () => Promise<ToolActionResult>
      fixDeviceError: (instanceId?: string) => Promise<ToolActionResult>
      cleanInvalidData: () => Promise<ToolActionResult>
      fixNetwork: () => Promise<ToolActionResult>
      fixResolution: () => Promise<ToolActionResult>
      fixGameDlls: () => Promise<ToolActionResult>
      exportOfflineProfile: () => Promise<ToolActionResult & { fileName?: string; folderPath?: string; deviceCount?: number }>
      browseOfflineInfoFile: () => Promise<{ success: boolean; cancelled?: boolean; filePath?: string; fileName?: string; folderPath?: string; osCaption?: string; osVersion?: string; systemType?: string; devicesCount?: number; networkDevicesCount?: number; computerModel?: string; motherboard?: string; processor?: string; error?: string }>
      browseOfflinePackageSave: () => Promise<{ success: boolean; cancelled?: boolean; filePath?: string; fileName?: string; folderPath?: string }>
      downloadOfflinePackage: (destinationPath: string, options?: { osVersion?: string; systemType?: string; driverType?: string }) => Promise<{ success: boolean; filePath?: string; fileName?: string; folderPath?: string; totalMB?: number; driversCount?: number; message?: string; error?: string }>
      browseOfflinePackage: () => Promise<{ success: boolean; cancelled?: boolean; filePath?: string; fileName?: string; targetOS?: string; drivers?: Array<{ id: string; name: string; version: string; date: string; category: string; status: string }>; error?: string }>
      openPathFolder: (targetPath: string) => Promise<{ success: boolean }>
      scanToolModule: (toolKey: string) => Promise<ToolModuleScanResult>
      fixToolModule: (toolKey: string, selectedIds: string[]) => Promise<ToolModuleFixResult>
      notifyIfMinimized: (payload: { title?: string; body?: string }) => Promise<boolean>
      showScanToast: (payload: ScanToastPayload) => Promise<boolean>
      showPromoTray: (payload?: { title?: string; discountTag?: string; message?: string; dealPrice?: string }) => Promise<boolean>
      closePromoTray: () => void
      onOpenMarketingModal: (callback: () => void) => () => void
      onCheckTrayPromo: (callback: () => void) => () => void
      onNavigateScreen: (callback: (data: { screen: string; tab?: string }) => void) => () => void
      scanAvailableUpdates: (categories: ScanCategories, options?: { forceGlobalSync?: boolean }) => Promise<UpgradeScanResult>
      getCatalogStats: () => Promise<CatalogStats>
      syncLiveCatalog: () => Promise<{ success: boolean; online?: boolean; fetched?: { drivers: number; software: number; windows: number }; stats?: CatalogStats; error?: string }>
      clearLearnedCatalog: () => Promise<CatalogStats>
      cancelScan: () => Promise<boolean>
      onScanProgress: (callback: (progress: ScanProgress) => void) => () => void
      installSelectedUpdates: (keys: string[]) => Promise<InstallCommandResult>
      cancelInstall: () => Promise<boolean>
      openUpdateLog: (customResults?: unknown) => Promise<{ success: boolean; filePath?: string; error?: string }>
      getUpdateLogs: () => Promise<Array<{ id: string; date: string; total: number; installed: number; failed: number; htmlPath?: string; textPath?: string; summary?: string }>>
      openLogFile: (filePath: string) => Promise<{ success: boolean; error?: string }>
      restartSystem: () => Promise<{ success: boolean; error?: string }>
      forceForeground: () => Promise<boolean>
      onPostRestartScan: (callback: () => void) => () => void
      onInstallProgress: (callback: (progress: InstallProgress) => void) => () => void
      getAppVersion: () => Promise<string>
      checkAppUpdate: (feedUrl?: string) => Promise<AppUpdateInfo>
      downloadAppUpdate: (downloadUrl: string) => Promise<{ success: boolean; filePath: string; totalBytes: number }>
      installAppUpdate: (installerPath: string, targetVersion?: string) => Promise<{ success: boolean }>
      onAppUpdateProgress: (callback: (progress: AppUpdateProgress) => void) => () => void
      onTriggerScan: (callback: () => void) => () => void
      onTriggerScheduledScan: (callback: (options: { silent?: boolean; notify?: boolean; autoInstall?: boolean }) => void) => () => void
    }
  }
}
